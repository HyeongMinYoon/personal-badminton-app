package com.badmintonjournal.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.location.CurrentLocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.android.gms.tasks.CancellationTokenSource;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Iterator;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "VenueVisits", permissions = @Permission(
    alias = "position", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }
))
public class VenueVisitsPlugin extends Plugin {
    private boolean changingVenue;

    @PluginMethod
    public void state(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            try {
                VenueStore store = new VenueStore(getContext());
                JSObject data = permissions();
                data.put("venues", values(store.read("venues")));
                JSONObject status = store.read("status");
                data.put("monitorError", status.optBoolean("error"));
                data.put("monitorErrorCode", status.optInt("errorCode"));
                data.put("locationEnabled", VenueReceiver.locationEnabled(getContext()));
                data.put("registeredAt", status.optLong("registeredAt"));
                data.put("lastEvents", store.read("lastEvents"));
                data.put("preset", VenuePreset.read(getContext()));
                call.resolve(data);
            } catch (IOException | JSONException exception) {
                call.reject("체육관 설정을 읽지 못했어요.");
            }
        }
    }

    private JSObject permissions() {
        return new JSObject().put("precise", VenueReceiver.hasPrecision(getContext()))
            .put("background", VenueReceiver.canMonitor(getContext()));
    }

    @PluginMethod
    public void requestPosition(PluginCall call) {
        if (VenueReceiver.hasPrecision(getContext())) call.resolve(permissions());
        else requestPermissionForAlias("position", call, "positionResult");
    }

    @PermissionCallback
    private void positionResult(PluginCall call) {
        call.resolve(permissions());
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
        call.resolve();
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    public void currentPosition(PluginCall call) {
        if (!VenueReceiver.hasPrecision(getContext())) {
            call.reject("정확한 위치 사용을 허용해 주세요.");
            return;
        }
        CurrentLocationRequest request = new CurrentLocationRequest.Builder().setPriority(Priority.PRIORITY_HIGH_ACCURACY)
            .setMaxUpdateAgeMillis(10_000).setDurationMillis(20_000).build();
        try {
            LocationServices.getFusedLocationProviderClient(getContext())
                .getCurrentLocation(request, new CancellationTokenSource().getToken())
                .addOnSuccessListener(location -> {
                    if (location == null || !location.hasAccuracy() || location.getAccuracy() > 100) {
                        call.reject("위치가 충분히 정확하지 않아요. 탁 트인 곳에서 다시 시도해 주세요.");
                    } else {
                        call.resolve(new JSObject().put("latitude", location.getLatitude()).put("longitude", location.getLongitude()));
                    }
                })
                .addOnFailureListener(exception -> call.reject("현재 위치를 읽지 못했어요."));
        } catch (SecurityException exception) {
            call.reject("정확한 위치 사용을 허용해 주세요.");
        }
    }

    @PluginMethod
    public void saveVenue(PluginCall call) {
        String oldId = call.getString("id");
        String club = call.getString("club", "").trim();
        String name = call.getString("name", "").trim();
        Double latitude = call.getDouble("latitude");
        Double longitude = call.getDouble("longitude");
        Double radius = call.getDouble("radius");
        boolean enabled = call.getBoolean("enabled", false);
        if (club.isEmpty() || club.length() > 50 || name.isEmpty() || name.length() > 60
            || !within(latitude, -90, 90) || !within(longitude, -180, 180) || !within(radius, 100, 500)) {
            call.reject("체육관 이름과 좌표, 반경을 확인해 주세요.");
            return;
        }
        if (enabled && !VenueReceiver.canMonitor(getContext())) {
            call.reject("자동 기록을 켜려면 정확한 위치와 항상 허용 권한이 필요해요.");
            return;
        }

        synchronized (VenueReceiver.LOCK) {
            if (changingVenue) {
                call.reject("체육관 설정을 저장하고 있어요.");
                return;
            }
            try {
                VenueStore store = new VenueStore(getContext());
                JSONObject venues = store.read("venues");
                if ((oldId != null && !venues.has(oldId)) || (oldId == null && venues.length() >= VenuePreset.MAX_VENUES)) {
                    call.reject("체육관 목록을 다시 열고 시도해 주세요.");
                    return;
                }
                String id = UUID.randomUUID().toString();
                JSONObject venue = new JSONObject().put("id", id).put("club", club).put("name", name)
                    .put("latitude", latitude).put("longitude", longitude).put("radius", radius).put("enabled", enabled);
                JSONObject request = new JSONObject().put(id, venue);
                changingVenue = true;
                if (enabled) {
                    VenueReceiver.register(getContext(), request)
                        .addOnSuccessListener(ignored -> finishSave(call, store, venues, oldId, id, venue))
                        .addOnFailureListener(exception -> {
                            synchronized (VenueReceiver.LOCK) {
                                changingVenue = false;
                                call.reject("체류 감지를 등록하지 못했어요. 위치 서비스와 Google Play 서비스를 확인해 주세요.");
                            }
                        });
                } else {
                    finishSave(call, store, venues, oldId, id, venue);
                }
            } catch (RuntimeException | JSONException exception) {
                changingVenue = false;
                call.reject("체육관 설정을 저장하지 못했어요.");
            }
        }
    }

    @PluginMethod
    public void enablePreset(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            if (changingVenue || !VenueReceiver.canMonitor(getContext())) {
                call.reject("위치 권한과 체육관 설정을 확인해 주세요.");
                return;
            }
            try {
                var preset = VenuePreset.read(getContext());
                if (preset.length() == 0) {
                    call.reject("이 앱에 포함된 체육관 목록이 없어요.");
                    return;
                }
                VenueStore store = new VenueStore(getContext());
                VenuePreset.Plan plan = VenuePreset.plan(store.read("venues"), preset);
                if (plan.registrations().length() == 0) {
                    call.resolve();
                    return;
                }
                changingVenue = true;
                VenueReceiver.register(getContext(), plan.registrations()).addOnCompleteListener(task -> {
                    synchronized (VenueReceiver.LOCK) {
                        try {
                            if (!task.isSuccessful()) {
                                discardPresetRegistrations(plan);
                                call.reject("체류 감지를 등록하지 못했어요. 위치 서비스와 Google Play 서비스를 확인해 주세요.");
                                return;
                            }
                            store.write("venues", plan.venues());
                            call.resolve();
                        } catch (RuntimeException exception) {
                            discardPresetRegistrations(plan);
                            call.reject("체육관 설정을 저장하지 못했어요.");
                        } finally {
                            changingVenue = false;
                        }
                    }
                });
            } catch (IOException | JSONException | RuntimeException exception) {
                changingVenue = false;
                call.reject("체육관 목록을 등록하지 못했어요.");
            }
        }
    }

    private void discardPresetRegistrations(VenuePreset.Plan plan) {
        plan.registrations().keys().forEachRemaining(this::removeFence);
    }

    private void finishSave(PluginCall call, VenueStore store, JSONObject venues, String oldId, String id, JSONObject venue) {
        synchronized (VenueReceiver.LOCK) {
            try {
                venues.put(id, venue);
                if (oldId != null) venues.remove(oldId);
                store.write("venues", venues);
            } catch (RuntimeException | JSONException exception) {
                if (venue.optBoolean("enabled")) removeFence(id);
                changingVenue = false;
                call.reject("체육관 설정을 저장하지 못했어요.");
                return;
            }
            if (oldId != null) removeFence(oldId);
            changingVenue = false;
            WatchNotificationReceiver.onVenueChanged(getContext());
            call.resolve();
        }
    }

    @PluginMethod
    public void deleteVenue(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            if (changingVenue) {
                call.reject("체육관 설정을 저장하고 있어요.");
                return;
            }
            try {
                VenueStore store = new VenueStore(getContext());
                JSONObject venues = store.read("venues");
                String id = call.getString("id");
                if (id != null && venues.remove(id) != null) {
                    store.write("venues", venues);
                    removeFence(id);
                    WatchNotificationReceiver.onVenueChanged(getContext());
                }
                call.resolve();
            } catch (JSONException | RuntimeException exception) {
                call.reject("체육관을 삭제하지 못했어요.");
            }
        }
    }

    private void removeFence(String id) {
        // An undeliverable removal is safe: subsequent broadcasts ignore unknown IDs.
        try {
            LocationServices.getGeofencingClient(getContext()).removeGeofences(Collections.singletonList(id));
        } catch (RuntimeException ignored) {
        }
    }

    @PluginMethod
    public void restartMonitoring(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            if (!VenueReceiver.canMonitor(getContext()) || changingVenue) {
                call.reject("위치 권한과 체육관 설정을 확인해 주세요.");
                return;
            }
            changingVenue = true;
            try {
                VenueReceiver.restoreRegistration(getContext(), true).addOnCompleteListener(task -> {
                    synchronized (VenueReceiver.LOCK) {
                        changingVenue = false;
                        if (task.isSuccessful()) {
                            call.resolve();
                        } else {
                            VenueMonitorWorker.schedule(getContext());
                            call.reject("체류 감지를 다시 시작하지 못했어요.");
                        }
                    }
                });
            } catch (JSONException | RuntimeException exception) {
                changingVenue = false;
                call.reject("체류 감지를 다시 시작하지 못했어요.");
            }
        }
    }

    @PluginMethod
    public void pendingVisits(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            try {
                call.resolve(new JSObject().put("visits", values(new VenueStore(getContext()).read("pending"))));
            } catch (JSONException exception) {
                call.reject("자동 활동을 읽지 못했어요.");
            }
        }
    }

    @PluginMethod
    public void acknowledgeVisits(PluginCall call) {
        synchronized (VenueReceiver.LOCK) {
            try {
                VenueStore store = new VenueStore(getContext());
                JSONObject pending = store.read("pending");
                JSArray ids = call.getArray("ids", new JSArray());
                for (int index = 0; index < ids.length(); index++) pending.remove(ids.getString(index));
                store.write("pending", pending);
                call.resolve();
            } catch (RuntimeException | JSONException exception) {
                call.reject("자동 활동의 저장 상태를 확인하지 못했어요.");
            }
        }
    }

    @PluginMethod
    public void saveBackupFile(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE, call.getString("name", "badminton-backup.json"));
            startActivityForResult(call, intent, "backupResult");
        } catch (RuntimeException exception) {
            call.reject("백업 파일을 저장할 위치를 열지 못했어요.");
        }
    }

    @ActivityCallback
    private void backupResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            if (output == null) throw new IOException();
            output.write(call.getString("contents", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException exception) {
            call.reject("백업 파일을 저장하지 못했어요.");
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }

    private static boolean within(Double value, double min, double max) {
        return value != null && value >= min && value <= max;
    }

    private static JSArray values(JSONObject object) throws JSONException {
        JSArray list = new JSArray();
        Iterator<String> keys = object.keys();
        while (keys.hasNext()) list.put(object.getJSONObject(keys.next()));
        return list;
    }
}
