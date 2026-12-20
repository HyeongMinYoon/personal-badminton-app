package com.badmintonjournal.app;

import android.content.Context;
import java.io.BufferedReader;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class VenuePreset {
    static final int MAX_VENUES = 90;
    private static final int DEFAULT_RADIUS = 150;

    record Plan(JSONObject venues, JSONObject registrations) {}

    static JSONArray read(Context context) throws IOException, JSONException {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
            context.getAssets().open("public/venue-preset.json"), StandardCharsets.UTF_8
        ))) {
            return new JSONArray(reader.lines().collect(Collectors.joining()));
        } catch (FileNotFoundException exception) {
            return new JSONArray();
        }
    }

    static Plan plan(JSONObject existing, JSONArray preset) throws JSONException {
        JSONObject updated = new JSONObject(existing.toString());
        JSONObject registrations = new JSONObject();
        for (int index = 0; index < preset.length(); index++) {
            JSONObject item = preset.getJSONObject(index);
            String club = item.getString("club").trim();
            String name = item.getString("name").trim();
            double latitude = item.getDouble("latitude");
            double longitude = item.getDouble("longitude");
            if (club.isEmpty() || club.length() > 50 || name.isEmpty() || name.length() > 60
                || Math.abs(latitude) > 90 || Math.abs(longitude) > 180
                || !Double.isFinite(latitude) || !Double.isFinite(longitude)) {
                throw new JSONException("Invalid venue preset");
            }

            String id = existingId(updated, club, name);
            JSONObject venue;
            if (id == null) {
                if (updated.length() >= MAX_VENUES) throw new JSONException("Too many saved venues");
                id = UUID.randomUUID().toString();
                venue = new JSONObject().put("id", id).put("club", club).put("name", name)
                    .put("latitude", latitude).put("longitude", longitude).put("radius", DEFAULT_RADIUS);
                updated.put(id, venue);
            } else {
                venue = updated.getJSONObject(id);
            }
            if (venue.optBoolean("enabled")) continue;
            venue.put("enabled", true);
            registrations.put(id, venue);
        }
        return new Plan(updated, registrations);
    }

    private static String existingId(JSONObject venues, String club, String name) throws JSONException {
        for (Iterator<String> ids = venues.keys(); ids.hasNext();) {
            String id = ids.next();
            JSONObject venue = venues.getJSONObject(id);
            if (normalize(venue.optString("club")).equals(normalize(club))
                && normalize(venue.optString("name")).equals(normalize(name))) return id;
        }
        return null;
    }

    private static String normalize(String value) {
        return value.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
    }
}
