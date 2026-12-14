package com.badmintonjournal.app;

import com.badmintonjournal.transport.WatchPacket;
import org.json.JSONException;
import org.json.JSONObject;

record NotificationRound(String id, int wins, int losses) {
    record Saved(JSONObject outcome, NotificationRound next) {}

    static NotificationRound read(String raw) throws JSONException {
        if (raw == null) return null;
        var value = new JSONObject(raw);
        return new NotificationRound(value.getString("id"), value.getInt("wins"), value.getInt("losses"));
    }

    JSONObject json() throws JSONException {
        return new JSONObject().put("id", id).put("wins", wins).put("losses", losses);
    }

    Saved accept(String actionId, String result, String nextId, long time) throws JSONException {
        if (!id.equals(actionId) || !WatchPacket.validResult(result)) return null;
        var outcome = new JSONObject().put("id", id).put("result", result).put("time", time);
        boolean win = WatchPacket.WIN.equals(result);
        return new Saved(outcome, new NotificationRound(nextId, wins + (win ? 1 : 0), losses + (win ? 0 : 1)));
    }
}
