package com.badmintonjournal.app;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.concurrent.TimeUnit;
import org.json.JSONObject;
import org.junit.Test;

public class VenueMonitorWorkerTest {
    @Test
    public void recoversAnUnregisteredOrFailedMonitor() throws Exception {
        assertTrue(VenueReceiver.registrationNeeded(new JSONObject()));
        JSONObject status = new JSONObject().put("registeredAt", 1L);
        assertFalse(VenueReceiver.registrationNeeded(status));
        assertTrue(VenueReceiver.registrationNeeded(status.put("error", true)));
    }

    @Test
    public void foregroundCheckDoesNotRefreshRecentRegistrationsOrRecentDetections() throws Exception {
        long day = TimeUnit.DAYS.toMillis(1);
        long now = 3 * day;
        JSONObject status = new JSONObject().put("registeredAt", now - day / 2);
        JSONObject lastEvents = new JSONObject();
        assertFalse(VenueMonitorWorker.hasGoneQuiet(status, lastEvents, now));

        status.put("registeredAt", now - 2 * day);
        assertTrue(VenueMonitorWorker.hasGoneQuiet(status, lastEvents, now));
        lastEvents.put("gym", new JSONObject().put("time", now - day / 2));
        assertFalse(VenueMonitorWorker.hasGoneQuiet(status, lastEvents, now));
    }
}
