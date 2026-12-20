package com.badmintonjournal.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import org.json.JSONObject;
import org.junit.Test;

public class WatchResultsPluginTest {
    @Test
    public void attachesOnlyInsideOneConfirmedVisit() throws Exception {
        var active = new JSONObject().put("gym-a", new JSONObject().put("receipt", "visit-a").put("recordedStart", 5_000));
        var completed = new JSONObject().put("visit-b", new JSONObject().put("start", 1_000).put("end", 2_000));
        assertEquals("visit-b", WatchResultsPlugin.matchingVisit(1_500, active, completed));
        assertNull(WatchResultsPlugin.matchingVisit(3_500, active, completed));
        assertEquals("visit-a", WatchResultsPlugin.matchingVisit(5_500, active, completed));
        completed.put("overlap", new JSONObject().put("start", 1_450).put("end", 1_550));
        assertNull(WatchResultsPlugin.matchingVisit(1_500, active, completed));
    }
}
