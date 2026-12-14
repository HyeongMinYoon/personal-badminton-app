package com.badmintonjournal.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.os.Build;
import android.util.Log;
import androidx.core.content.ContextCompat;
import com.google.android.gms.location.Geofence;
import com.google.android.gms.location.GeofencingEvent;
import com.google.android.gms.location.GeofencingRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

public final class VenueReceiver extends BroadcastReceiver {
    static final int DWELL_MS = 60 * 60 * 1000;
    static final Object LOCK = new Object();

    static boolean hasPrecision(Context context) {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    static boolean canMonitor(Context context) {
        return hasPrecision(context) && (Build.VERSION.SDK_INT < 29
            || ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                == PackageManager.PERMISSION_GRANTED);
    }

    static PendingIntent eventIntent(Context context) {
        Intent intent = new Intent(context, VenueReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        return PendingIntent.getBroadcast(context, 0, intent, flags);
    }

    @SuppressLint("MissingPermission")
    static Task<Void> register(Context context, JSONObject venues) throws JSONException {
        GeofencingRequest.Builder request = new GeofencingRequest.Builder()
            .setInitialTrigger(GeofencingRequest.INITIAL_TRIGGER_ENTER | GeofencingRequest.INITIAL_TRIGGER_DWELL);
        Iterator<String> keys = venues.keys();
        while (keys.hasNext()) {
            String id = keys.next();
            JSONObject venue = venues.getJSONObject(id);
            request.addGeofence(new Geofence.Builder().setRequestId(id)
                .setCircularRegion(venue.getDouble("latitude"), venue.getDouble("longitude"), (float) venue.getDouble("radius"))
                .setExpirationDuration(Geofence.NEVER_EXPIRE).setLoiteringDelay(DWELL_MS)
                .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER | Geofence.GEOFENCE_TRANSITION_DWELL | Geofence.GEOFENCE_TRANSITION_EXIT)
                .build());
        }
        return venues.length() == 0 ? Tasks.forResult(null)
            : LocationServices.getGeofencingClient(context).addGeofences(request.build(), eventIntent(context));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!canMonitor(context)) return;
        try {
            VenueStore store = new VenueStore(context);
            if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) {
                synchronized (LOCK) {
                    if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) store.write("active", new JSONObject());
                    JSONObject venues = store.read("venues");
                    Iterator<String> ids = venues.keys();
                    while (ids.hasNext()) {
                        if (!venues.getJSONObject(ids.next()).optBoolean("enabled")) ids.remove();
                    }
                    PendingResult result = goAsync();
                    try {
                        register(context, venues).addOnCompleteListener(task -> {
                            try {
                                synchronized (LOCK) {
                                    store.write("status", new JSONObject().put("error", !task.isSuccessful()));
                                }
                            } catch (RuntimeException | JSONException exception) {
                                Log.w("VenueVisits", "Unable to store geofence registration status");
                            } finally {
                                result.finish();
                            }
                        });
                    } catch (RuntimeException | JSONException exception) {
                        result.finish();
                        throw exception;
                    }
                }
                WatchNotificationReceiver.onVenueChanged(context);
                return;
            }
            GeofencingEvent event = GeofencingEvent.fromIntent(intent);
            if (event == null) return;
            if (event.hasError()) {
                synchronized (LOCK) {
                    store.write("status", new JSONObject().put("error", true));
                }
                return;
            }
            if (event.getTriggeringGeofences() == null) return;
            boolean completedNewVisit;
            synchronized (LOCK) {
                JSONObject venues = store.read("venues");
                JSONObject active = store.read("active");
                JSONObject pending = store.read("pending");
                JSONObject completed = store.read("completed");
                long now = System.currentTimeMillis();
                for (Iterator<String> ids = completed.keys(); ids.hasNext();) {
                    if (completed.getJSONObject(ids.next()).optLong("end") < now - 3 * 86_400_000L) ids.remove();
                }
                int previousSize = completed.length();
                Location fix = event.getTriggeringLocation();
                long eventTime = fix != null && fix.getTime() > 0 && fix.getTime() <= now ? fix.getTime() : now;
                for (Geofence geofence : event.getTriggeringGeofences()) {
                    applyEvent(venues, active, pending, completed, geofence.getRequestId(), event.getGeofenceTransition(), eventTime);
                }
                store.writeVisit(active, pending, completed);
                completedNewVisit = completed.length() > previousSize;
            }
            WatchNotificationReceiver.onVenueChanged(context);
            if (completedNewVisit) HealthGameSync.enqueueAfterVisit(context);
        } catch (JSONException | RuntimeException exception) {
            Log.w("VenueVisits", "Unable to process a venue event");
        }
    }

    static void applyEvent(JSONObject venues, JSONObject active, JSONObject pending, JSONObject completed, String id, int transition, long time)
        throws JSONException {
        JSONObject venue = venues.optJSONObject(id);
        if (venue == null || !venue.optBoolean("enabled")) return;
        JSONObject visit = active.optJSONObject(id);
        if (transition == Geofence.GEOFENCE_TRANSITION_EXIT) {
            if (visit == null || time >= Math.max(visit.optLong("startedAt"), visit.optLong("exitedAt"))) {
                active.put(id, new JSONObject().put("exitedAt", time));
                if (visit != null && visit.has("receipt")) {
                    String receipt = visit.getString("receipt");
                    long start = visit.getLong("recordedStart");
                    boolean stillVisiting = false;
                    for (Iterator<String> ids = active.keys(); ids.hasNext();) {
                        JSONObject other = active.getJSONObject(ids.next());
                        if (receipt.equals(other.optString("receipt"))) stillVisiting = true;
                    }
                    if (!stillVisiting && time - start >= DWELL_MS) {
                        completed.put(receipt, new JSONObject().put("start", start).put("end", time));
                    }
                }
            }
            return;
        }
        if (transition != Geofence.GEOFENCE_TRANSITION_ENTER && transition != Geofence.GEOFENCE_TRANSITION_DWELL) return;
        boolean dwelling = transition == Geofence.GEOFENCE_TRANSITION_DWELL;
        if (visit != null && visit.has("exitedAt") && time <= visit.getLong("exitedAt")) return;
        if (visit == null || visit.has("exitedAt")) {
            visit = new JSONObject().put("startedAt", dwelling ? time - DWELL_MS : time);
            active.put(id, visit);
        }
        if (visit.optBoolean("recorded") || time < visit.optLong("startedAt")) return;
        boolean alreadyRecorded = false;
        JSONObject linked = null;
        ArrayList<JSONObject> overlapping = new ArrayList<>();
        Iterator<String> keys = active.keys();
        while (keys.hasNext()) {
            String otherId = keys.next();
            JSONObject other = active.getJSONObject(otherId);
            if (!otherId.equals(id) && !other.has("exitedAt") && overlaps(venue, venues.optJSONObject(otherId))) {
                overlapping.add(other);
                alreadyRecorded |= other.optBoolean("recorded");
                if (other.has("receipt")) linked = other;
            }
        }
        if (alreadyRecorded) {
            visit.put("recorded", true);
            if (linked != null) tagVisit(visit, linked.getString("receipt"), linked.getLong("recordedStart"));
        } else if (dwelling) {
            String receipt = UUID.randomUUID().toString();
            long start = visit.getLong("startedAt");
            pending.put(receipt, new JSONObject().put("id", receipt).put("club", venue.getString("club"))
                .put("startedAt", start));
            tagVisit(visit, receipt, start);
            for (JSONObject other : overlapping) tagVisit(other, receipt, start);
        }
    }

    private static void tagVisit(JSONObject visit, String receipt, long start) throws JSONException {
        visit.put("recorded", true).put("receipt", receipt).put("recordedStart", start);
    }

    private static boolean overlaps(JSONObject first, JSONObject second) throws JSONException {
        if (second == null || !second.optBoolean("enabled") || !first.getString("club").equals(second.getString("club"))) return false;
        double startLat = Math.toRadians(first.getDouble("latitude"));
        double endLat = Math.toRadians(second.getDouble("latitude"));
        double halfLon = Math.toRadians(second.getDouble("longitude") - first.getDouble("longitude")) / 2;
        double sin = Math.sin((endLat - startLat) / 2);
        double longitude = Math.sin(halfLon);
        double fraction = sin * sin + Math.cos(startLat) * Math.cos(endLat) * longitude * longitude;
        double meters = 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, fraction)));
        return meters <= first.getDouble("radius") + second.getDouble("radius");
    }
}
