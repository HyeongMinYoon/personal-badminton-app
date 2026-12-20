package com.badmintonjournal.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONException;
import org.json.JSONObject;

final class VenueStore {
    private final SharedPreferences preferences;

    VenueStore(Context context) {
        preferences = context.getSharedPreferences("venue-visits", Context.MODE_PRIVATE);
    }

    JSONObject read(String key) throws JSONException {
        return new JSONObject(preferences.getString(key, "{}"));
    }

    void write(String key, JSONObject value) {
        if (!preferences.edit().putString(key, value.toString()).commit()) {
            throw new IllegalStateException("Unable to store venue data");
        }
    }

    void writeVisit(JSONObject active, JSONObject pending, JSONObject completed, JSONObject lastEvents) {
        // A recorded visit and its queued activity must be committed together.
        if (!preferences.edit().putString("active", active.toString())
            .putString("pending", pending.toString()).putString("completed", completed.toString())
            .putString("lastEvents", lastEvents.toString()).commit()) {
            throw new IllegalStateException("Unable to store automatic activity");
        }
    }
}
