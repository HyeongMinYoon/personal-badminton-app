package com.badmintonjournal.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.badmintonjournal.transport.WatchPacket;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.wearable.DataClient;
import com.google.android.gms.wearable.Wearable;
import java.util.HashSet;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "WatchResults", permissions = @Permission(
    alias = "notifications", strings = Manifest.permission.POST_NOTIFICATIONS
))
public class WatchResultsPlugin extends Plugin {
    @PluginMethod
    public void notificationState(PluginCall call) {
        try {
            WatchNotificationReceiver.onVenueChanged(getContext());
            resolveNotificationState(call);
        } catch (JSONException | RuntimeException exception) {
            call.reject("워치 알림 설정을 읽지 못했어요.");
        }
    }

    @PluginMethod
    public void enableNotification(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationPermissionResult");
        } else {
            notificationPermissionResult(call);
        }
    }

    @PermissionCallback
    private void notificationPermissionResult(PluginCall call) {
        try {
            if (WatchNotificationReceiver.allowed(getContext())) WatchNotificationReceiver.enable(getContext());
            resolveNotificationState(call);
        } catch (JSONException | RuntimeException exception) {
            call.reject("워치 승패 알림을 켜지 못했어요.");
        }
    }

    @PluginMethod
    public void disableNotification(PluginCall call) {
        try {
            WatchNotificationReceiver.disable(getContext());
            resolveNotificationState(call);
        } catch (JSONException | RuntimeException exception) {
            call.reject("워치 승패 알림을 끄지 못했어요.");
        }
    }

    @PluginMethod
    public void notificationSettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
            call.resolve();
        } catch (RuntimeException exception) {
            call.reject("휴대폰 알림 설정을 열지 못했어요.");
        }
    }

    private void resolveNotificationState(PluginCall call) throws JSONException {
        var context = getContext();
        call.resolve(new JSObject()
            .put("enabled", WatchNotificationReceiver.enabled(context))
            .put("allowed", WatchNotificationReceiver.allowed(context))
            .put("inside", WatchNotificationReceiver.insideEnabledVenue(context))
            .put("visible", WatchNotificationReceiver.visible(context)));
    }

    @PluginMethod
    public void pending(PluginCall call) {
        try {
            Wearable.getDataClient(getContext())
                .getDataItems(Uri.parse("wear://*" + WatchPacket.PREFIX), DataClient.FILTER_PREFIX)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful() && task.getResult() != null) {
                        var items = task.getResult();
                        try {
                            for (var item : items) WatchResultReceiver.receive(getContext(), item);
                        } finally {
                            items.release();
                        }
                    }
                    respond(call);
                });
        } catch (RuntimeException exception) {
            respond(call);
        }
    }

    private void respond(PluginCall call) {
        JSArray results = new JSArray();
        try {
            JSONObject active;
            JSONObject completed;
            synchronized (VenueReceiver.LOCK) {
                var venues = new VenueStore(getContext());
                active = venues.read("active");
                completed = venues.read("completed");
            }
            for (var raw : WatchResultReceiver.snapshot(getContext()).values()) {
                if (!(raw instanceof String json)) continue;
                var outcome = new JSONObject(json);
                String visit = matchingVisit(outcome.getLong("time"), active, completed);
                if (visit != null) outcome.put("activityId", "venue-" + visit);
                results.put(outcome);
            }
            call.resolve(new JSObject().put("results", results));
        } catch (JSONException | RuntimeException exception) {
            call.reject("워치 기록을 읽지 못했어요.");
        }
    }

    static String matchingVisit(long time, JSONObject active, JSONObject completed) throws JSONException {
        var matches = new HashSet<String>();
        for (var ids = completed.keys(); ids.hasNext();) {
            String id = ids.next();
            var visit = completed.getJSONObject(id);
            if (time >= visit.getLong("start") && time <= visit.getLong("end")) matches.add(id);
        }
        for (var ids = active.keys(); ids.hasNext();) {
            var visit = active.getJSONObject(ids.next());
            long start = visit.optLong("recordedStart");
            if (visit.has("receipt") && start > 0 && time >= start && time - start <= 8 * 60 * 60 * 1000L) {
                matches.add(visit.getString("receipt"));
            }
        }
        return matches.size() == 1 ? matches.iterator().next() : null;
    }

    @PluginMethod
    public void acknowledge(PluginCall call) {
        try {
            synchronized (WatchResultReceiver.LOCK) {
                var edit = WatchResultReceiver.inbox(getContext()).edit();
                var ids = call.getArray("ids", new JSArray());
                for (int i = 0; i < ids.length(); i++) {
                    String id = ids.getString(i);
                    if (WatchPacket.validId(id)) edit.remove(id);
                }
                if (!edit.commit()) {
                    call.reject("워치 기록을 처리한 상태를 저장하지 못했어요.");
                    return;
                }
            }
            call.resolve();
        } catch (JSONException | RuntimeException exception) {
            call.reject("워치 기록을 처리하지 못했어요.");
        }
    }
}
