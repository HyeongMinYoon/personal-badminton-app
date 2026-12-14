package com.badmintonjournal.transport;

import java.util.regex.Pattern;

public final class WatchPacket {
    public static final String PREFIX = "/badminton/results/";
    public static final String RESULT = "result";
    public static final String TIME = "time";
    public static final String WIN = "win";
    public static final String LOSS = "loss";
    private static final Pattern ID = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    private WatchPacket() {}

    public static boolean validId(String id) {
        return id != null && ID.matcher(id).matches();
    }

    public static boolean validResult(String result) {
        return WIN.equals(result) || LOSS.equals(result);
    }
}
