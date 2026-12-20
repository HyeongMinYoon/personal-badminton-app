package com.badmintonjournal.wear;

/** Conservative wrist-motion hint. A quiet period is never saved as a result on its own. */
final class CourtMotionDetector {
    private static final long WINDOW = 2_000;
    private static final long MIN_PLAY_PERIOD = 4 * 60_000;
    private static final long QUIET_PERIOD = 45_000;
    private static final long MAX_PLAY_GAP = 100_000;
    private static final long SENSOR_GAP = 10_000;
    private static final int MIN_ACTIVE_WINDOWS = 30;

    private long window = -1;
    private long firstMovement;
    private long lastMovement;
    private long lastSample = -1;
    private long lastImpulse;
    private int impulses;
    private int activeWindows;
    private boolean countedWindow;

    boolean sample(long time, double accelerationFromGravity) {
        if (lastSample >= 0 && (time < lastSample || time - lastSample >= SENSOR_GAP)) reset();
        lastSample = time;

        long bucket = time / WINDOW;
        if (bucket != window) {
            window = bucket;
            impulses = 0;
            countedWindow = false;
        }
        if (accelerationFromGravity >= 2.6 && time - lastImpulse >= 120) {
            lastImpulse = time;
            if (++impulses >= 4 && !countedWindow) {
                countedWindow = true;
                if (activeWindows == 0 || time - lastMovement > MAX_PLAY_GAP) {
                    firstMovement = time;
                    activeWindows = 0;
                }
                activeWindows++;
                lastMovement = time;
            }
        }
        if (activeWindows >= MIN_ACTIVE_WINDOWS && lastMovement - firstMovement >= MIN_PLAY_PERIOD
            && time - lastMovement >= QUIET_PERIOD) {
            reset();
            return true;
        }
        return false;
    }

    void reset() {
        window = -1;
        lastSample = -1;
        lastImpulse = 0;
        impulses = 0;
        countedWindow = false;
        activeWindows = 0;
        firstMovement = 0;
        lastMovement = 0;
    }
}
