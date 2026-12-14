package com.badmintonjournal.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

public class VenuePresetTest {
    @Test
    public void addsFiveVenuesAndRetryDoesNotReplaceOrDuplicateAny() throws Exception {
        JSONArray preset = new JSONArray();
        for (int i = 0; i < 5; i++) preset.put(item("club", "venue " + i, 37.5 + i / 100.0));
        JSONObject existing = new JSONObject().put("other", item("different club", "different venue", 37.5).put("enabled", true));
        String original = existing.toString();

        VenuePreset.Plan plan = VenuePreset.plan(existing, preset);
        assertEquals(original, existing.toString());
        assertEquals(6, plan.venues().length());
        assertEquals(5, plan.registrations().length());
        assertEquals(existing.getJSONObject("other").toString(), plan.venues().getJSONObject("other").toString());
        for (var ids = plan.registrations().keys(); ids.hasNext();) {
            var venue = plan.registrations().getJSONObject(ids.next());
            assertTrue(venue.getBoolean("enabled"));
            assertEquals(150, venue.getInt("radius"));
        }

        VenuePreset.Plan retry = VenuePreset.plan(plan.venues(), preset);
        assertEquals(plan.venues().toString(), retry.venues().toString());
        assertEquals(0, retry.registrations().length());
    }

    @Test
    public void enablesAnExistingVenueWithoutChangingItsCoordinatesOrRadius() throws Exception {
        JSONObject existing = new JSONObject()
            .put("venue-1", item("club", "old venue", 37.1).put("radius", 200).put("enabled", false));
        VenuePreset.Plan plan = VenuePreset.plan(existing, new JSONArray().put(item("club", "oldvenue", 37.9)));
        assertFalse(existing.getJSONObject("venue-1").getBoolean("enabled"));
        assertEquals(1, plan.venues().length());
        JSONObject venue = plan.registrations().getJSONObject("venue-1");
        assertTrue(venue.getBoolean("enabled"));
        assertEquals(37.1, venue.getDouble("latitude"), 0.001);
        assertEquals(200, venue.getInt("radius"));
    }

    @Test(expected = JSONException.class)
    public void rejectsAnInvalidCoordinate() throws Exception {
        VenuePreset.plan(new JSONObject(), new JSONArray().put(item("club", "venue", 91.0)));
    }

    private static JSONObject item(String club, String name, double latitude) throws JSONException {
        return new JSONObject().put("club", club).put("name", name).put("latitude", latitude).put("longitude", 127);
    }
}
