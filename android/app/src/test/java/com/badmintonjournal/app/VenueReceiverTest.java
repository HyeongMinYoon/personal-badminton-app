package com.badmintonjournal.app;

import static com.google.android.gms.location.Geofence.GEOFENCE_TRANSITION_DWELL;
import static com.google.android.gms.location.Geofence.GEOFENCE_TRANSITION_ENTER;
import static com.google.android.gms.location.Geofence.GEOFENCE_TRANSITION_EXIT;
import static org.junit.Assert.assertEquals;

import org.json.JSONObject;
import org.junit.Test;

public class VenueReceiverTest {
    private final JSONObject venues = new JSONObject();
    private JSONObject active = new JSONObject();
    private JSONObject pending = new JSONObject();
    private final JSONObject completed = new JSONObject();
    private final long hour = VenueReceiver.DWELL_MS;
    private final long start = 10 * hour;

    private void venue(String id, double latitude) throws Exception {
        venues.put(id, new JSONObject().put("club", "Test club").put("enabled", true).put("latitude", latitude)
            .put("longitude", 127).put("radius", 150));
    }

    private void transition(String id, int type, long time) throws Exception {
        VenueReceiver.applyEvent(venues, active, pending, completed, id, type, time);
    }

    @Test
    public void shortVisitsAtDifferentVenuesDoNotCombine() throws Exception {
        venue("first", 37.5);
        venue("second", 37.6);
        transition("first", GEOFENCE_TRANSITION_ENTER, start);
        transition("first", GEOFENCE_TRANSITION_EXIT, start + hour / 2);
        transition("second", GEOFENCE_TRANSITION_ENTER, start + hour / 2);
        transition("second", GEOFENCE_TRANSITION_EXIT, start + hour);
        assertEquals(0, pending.length());
        assertEquals(0, completed.length());
    }

    @Test
    public void onlyOneActivityPerVisitAcrossRedeliveryAndRestart() throws Exception {
        venue("first", 37.5);
        transition("first", GEOFENCE_TRANSITION_ENTER, start);
        transition("first", GEOFENCE_TRANSITION_DWELL, start + hour);
        assertEquals(1, pending.length());
        String first = pending.keys().next();
        assertEquals(start, pending.getJSONObject(first).getLong("startedAt"));
        assertEquals("Test club", pending.getJSONObject(first).getString("club"));
        active = new JSONObject(active.toString());
        pending = new JSONObject(pending.toString());
        transition("first", GEOFENCE_TRANSITION_DWELL, start + hour + 1);
        transition("first", GEOFENCE_TRANSITION_EXIT, start + hour + 2);
        transition("first", GEOFENCE_TRANSITION_DWELL, start + hour + 1);
        assertEquals(1, pending.length());
        transition("first", GEOFENCE_TRANSITION_ENTER, start + 2 * hour);
        transition("first", GEOFENCE_TRANSITION_DWELL, start + 3 * hour);
        assertEquals(2, pending.length());
    }

    @Test
    public void overlappingGeofencesOfSameClubOnlyRecordOnce() throws Exception {
        venue("first", 37.5);
        venue("second", 37.501);
        transition("first", GEOFENCE_TRANSITION_ENTER, start);
        transition("second", GEOFENCE_TRANSITION_ENTER, start + 1);
        transition("first", GEOFENCE_TRANSITION_DWELL, start + hour);
        transition("first", GEOFENCE_TRANSITION_EXIT, start + hour + 1);
        transition("second", GEOFENCE_TRANSITION_DWELL, start + hour + 2);
        assertEquals(1, pending.length());
        assertEquals(0, completed.length());
        transition("second", GEOFENCE_TRANSITION_EXIT, start + hour + 10);
        JSONObject visit = completed.getJSONObject(pending.keys().next());
        assertEquals(start, visit.getLong("start"));
        assertEquals(start + hour + 10, visit.getLong("end"));
    }

    @Test
    public void qualifyingVisitAtEachVenueRecordsUnderTheSameClub() throws Exception {
        venue("first", 37.5);
        venue("second", 37.6);
        transition("first", GEOFENCE_TRANSITION_DWELL, start + hour);
        transition("second", GEOFENCE_TRANSITION_DWELL, start + 3 * hour);
        assertEquals(2, pending.length());
        for (var keys = pending.keys(); keys.hasNext();) {
            assertEquals("Test club", pending.getJSONObject(keys.next()).getString("club"));
        }
    }
}
