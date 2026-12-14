package com.badmintonjournal.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import com.badmintonjournal.transport.WatchPacket;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

public final class WatchResultReceiver extends WearableListenerService {
    static final Object LOCK = new Object();

    static SharedPreferences inbox(Context context) {
        return context.getSharedPreferences("watch-results", Context.MODE_PRIVATE);
    }

    @Override
    public void onDataChanged(DataEventBuffer events) {
        for (DataEvent event : events) {
            if (event.getType() == DataEvent.TYPE_CHANGED) receive(this, event.getDataItem());
        }
    }

    static void receive(Context context, DataItem item) {
        Uri uri = item.getUri();
        String path = uri.getPath();
        if (path == null || !path.startsWith(WatchPacket.PREFIX)) return;
        String id = path.substring(WatchPacket.PREFIX.length());
        if (!WatchPacket.validId(id)) return;
        try {
            var values = DataMapItem.fromDataItem(item).getDataMap();
            String result = values.getString(WatchPacket.RESULT);
            long time = values.getLong(WatchPacket.TIME);
            if (!WatchPacket.validResult(result) || time <= 0 || time > System.currentTimeMillis() + 300_000) return;
            JSONObject outcome = new JSONObject().put("id", id).put("result", result).put("time", time);
            synchronized (LOCK) {
                var storage = inbox(context);
                if (!storage.contains(id) && !storage.edit().putString(id, outcome.toString()).commit()) return;
            }
            // Remove the transport copy only after the phone has its own durable copy.
            Wearable.getDataClient(context).deleteDataItems(uri);
        } catch (RuntimeException | JSONException ignored) {
            // Leave the Data Item available for the next sync.
        }
    }

    static Map<String, ?> snapshot(Context context) {
        synchronized (LOCK) {
            var results = new HashMap<>(inbox(context).getAll());
            results.keySet().removeIf(id -> !WatchPacket.validId(id));
            return results;
        }
    }
}
