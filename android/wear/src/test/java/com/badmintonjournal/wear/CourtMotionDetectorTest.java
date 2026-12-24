package com.badmintonjournal.wear;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import org.junit.Test;

public class CourtMotionDetectorTest {
    @Test
    public void oneHintAfterSustainedMovementFollowedByQuietSamples() {
        var detector = new CourtMotionDetector();
        int alerts = 0;
        for (long time = 1_000; time < 400_000; time += 140) {
            boolean moving = time < 260_000;
            if (detector.sample(time, moving ? 3.5 : 0.2)) alerts++;
        }
        assertEquals(1, alerts);
    }

    @Test
    public void shortMotionOrOngoingPlayDoesNotTriggerAnAlert() {
        var shortMotion = new CourtMotionDetector();
        var ongoing = new CourtMotionDetector();
        for (long time = 1_000; time < 400_000; time += 140) {
            assertFalse(shortMotion.sample(time, time < 85_000 ? 3.5 : 0.2));
            assertFalse(ongoing.sample(time, 3.5));
        }
    }

    @Test
    public void missingSensorDataIsNotMistakenForObservedQuiet() {
        var detector = new CourtMotionDetector();
        for (long time = 1_000; time < 260_000; time += 140) {
            assertFalse(detector.sample(time, 3.5));
        }
        assertFalse(detector.sample(400_000, 0.2));
    }
}
