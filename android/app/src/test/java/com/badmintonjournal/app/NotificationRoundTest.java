package com.badmintonjournal.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class NotificationRoundTest {
    @Test
    public void eachActionReplacesTheButtonsAndOlderActionsAreIgnored() throws Exception {
        var current = new NotificationRound("first", 0, 0);
        var first = current.accept("first", "win", "second", 1000);
        assertEquals("first", first.outcome().getString("id"));
        assertEquals("win", first.outcome().getString("result"));
        assertEquals(1000, first.outcome().getLong("time"));

        var restored = NotificationRound.read(first.next().json().toString());
        assertNull(restored.accept("first", "loss", "third", 2000));
        assertNull(restored.accept("second", "draw", "third", 2000));
        var second = restored.accept("second", "win", "third", 2000);
        assertEquals("second", second.outcome().getString("id"));
        assertEquals(2, second.next().wins());
        assertEquals(0, second.next().losses());
        assertEquals(1, second.next().accept("third", "loss", "fourth", 3000).next().losses());
    }

    @Test
    public void enteringAnEnabledVenueStartsPresenceBeforeTheDwellThreshold() throws Exception {
        var venues = new JSONObject()
            .put("home", new JSONObject().put("enabled", false))
            .put("court", new JSONObject().put("enabled", true));
        var active = new JSONObject()
            .put("home", new JSONObject().put("startedAt", 5_000))
            .put("other", new JSONObject().put("startedAt", 5_000));
        assertFalse(WatchNotificationReceiver.insideEnabledVenue(venues, active));
        active.put("court", new JSONObject().put("startedAt", 10_000));
        assertTrue(WatchNotificationReceiver.insideEnabledVenue(venues, active));
        active.put("court", new JSONObject().put("exitedAt", 20_000));
        assertFalse(WatchNotificationReceiver.insideEnabledVenue(venues, active));
        active.put("court", new JSONObject().put("startedAt", 30_000));
        assertTrue(WatchNotificationReceiver.insideEnabledVenue(venues, active));
    }
}
