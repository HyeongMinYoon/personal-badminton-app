package com.badmintonjournal.wear;

import android.content.Context;
import android.content.SharedPreferences;
import com.badmintonjournal.transport.WatchPacket;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

final class WatchOutbox {
    private static final Set<String> sending = new HashSet<>();

    enum Saved { YES, ALREADY_SAVED, ERROR }

    private WatchOutbox() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("watch-outcomes", Context.MODE_PRIVATE);
    }

    static Saved save(Context context, String id, String result) {
        if (!WatchPacket.validId(id) || !WatchPacket.validResult(result)) return Saved.ERROR;
        var store = prefs(context);
        long now = System.currentTimeMillis();
        long last = store.getLong("lastTime", 0);
        if (store.contains(id) || id.equals(store.getString("lastId", ""))
            || (now >= last && now - last < 15_000)) return Saved.ALREADY_SAVED;
        try {
            String item = new JSONObject().put(WatchPacket.RESULT, result).put(WatchPacket.TIME, now).toString();
            if (!store.edit().putString(id, item).putString("lastId", id).putLong("lastTime", now)
                .putString("lastResult", result).commit()) return Saved.ERROR;
        } catch (JSONException | RuntimeException exception) {
            return Saved.ERROR;
        }
        flush(context);
        return Saved.YES;
    }

    static String lastResult(Context context) {
        return prefs(context).getString("lastResult", "");
    }

    static void flush(Context context) {
        var store = prefs(context);
        for (var pending : store.getAll().entrySet()) {
            String id = pending.getKey();
            if (!WatchPacket.validId(id) || !(pending.getValue() instanceof String raw) || !sending.add(id)) continue;
            try {
                JSONObject item = new JSONObject(raw);
                var request = PutDataMapRequest.create(WatchPacket.PREFIX + id);
                request.getDataMap().putString(WatchPacket.RESULT, item.getString(WatchPacket.RESULT));
                request.getDataMap().putLong(WatchPacket.TIME, item.getLong(WatchPacket.TIME));
                Wearable.getDataClient(context).putDataItem(request.asPutDataRequest().setUrgent())
                    .addOnCompleteListener(task -> {
                        if (task.isSuccessful()) store.edit().remove(id).apply();
                        sending.remove(id);
                    });
            } catch (JSONException | RuntimeException exception) {
                sending.remove(id);
            }
        }
    }
}
