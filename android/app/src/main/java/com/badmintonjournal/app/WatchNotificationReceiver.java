package com.badmintonjournal.app;

import android.annotation.SuppressLint;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.badmintonjournal.transport.WatchPacket;
import java.util.Set;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

public final class WatchNotificationReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "watch-game-results";
    private static final String SESSION_KEY = "notification-round";
    private static final String ENABLED_KEY = "notifications-enabled";
    private static final String ACTION = "com.badmintonjournal.app.RECORD_NOTIFICATION_RESULT";
    private static final int NOTIFICATION_ID = 230;
    /** Lesson-only clubs never ask for match results. Keep in step with LESSON_PLACES in activities.ts. */
    private static final Set<String> LESSON_CLUBS = Set.of("에이원", "에이원민턴");

    static boolean allowed(Context context) {
        return NotificationManagerCompat.from(context).areNotificationsEnabled()
            && channel(context).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static NotificationChannel channel(Context context) {
        var manager = context.getSystemService(NotificationManager.class);
        var existing = manager.getNotificationChannel(CHANNEL);
        if (existing != null) return existing;
        var channel = new NotificationChannel(CHANNEL, "워치 승패 기록", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("워치의 알림에서 배드민턴 경기 승패를 기록해요.");
        manager.createNotificationChannel(channel);
        return channel;
    }

    static boolean enabled(Context context) {
        synchronized (WatchResultReceiver.LOCK) {
            return WatchResultReceiver.inbox(context).getBoolean(ENABLED_KEY, false);
        }
    }

    static boolean visible(Context context) {
        for (var notification : context.getSystemService(NotificationManager.class).getActiveNotifications()) {
            if (notification.getId() == NOTIFICATION_ID) return true;
        }
        return false;
    }

    static void enable(Context context) throws JSONException {
        if (!allowed(context)) throw new IllegalStateException("Notifications disabled");
        synchronized (WatchResultReceiver.LOCK) {
            var inbox = WatchResultReceiver.inbox(context);
            if (!inbox.getBoolean(ENABLED_KEY, false) && !inbox.edit().putBoolean(ENABLED_KEY, true).commit()) {
                inbox.edit().remove(ENABLED_KEY).commit();
                throw new IllegalStateException("Cannot enable notifications");
            }
        }
        refresh(context, true, false);
    }

    static void disable(Context context) {
        synchronized (WatchResultReceiver.LOCK) {
            var inbox = WatchResultReceiver.inbox(context);
            String raw = inbox.getString(SESSION_KEY, null);
            boolean wasEnabled = inbox.getBoolean(ENABLED_KEY, false);
            if (!inbox.edit().remove(SESSION_KEY).remove(ENABLED_KEY).commit()) {
                inbox.edit().putString(SESSION_KEY, raw).putBoolean(ENABLED_KEY, wasEnabled).commit();
                throw new IllegalStateException("Cannot stop notification session");
            }
            NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
        }
    }

    static boolean insideGameVenue(JSONObject venues, JSONObject active) {
        long lastGameArrival = 0;
        long lastLesson = 0;
        for (var keys = active.keys(); keys.hasNext();) {
            String id = keys.next();
            var venue = venues.optJSONObject(id);
            var visit = active.optJSONObject(id);
            if (venue == null || !venue.optBoolean("enabled") || visit == null) continue;
            if (LESSON_CLUBS.contains(venue.optString("club").trim())) {
                lastLesson = Math.max(lastLesson, visit.optLong("exitedAt", visit.optLong("startedAt")));
            } else if (!visit.has("exitedAt")) {
                lastGameArrival = Math.max(lastGameArrival, visit.optLong("startedAt"));
            }
        }
        // Being at a lesson venue later than a game arrival means that the game venue's exit was missed.
        return lastGameArrival > lastLesson;
    }

    static boolean insideGameVenue(Context context) throws JSONException {
        if (!VenueReceiver.canMonitor(context)) return false;
        synchronized (VenueReceiver.LOCK) {
            var store = new VenueStore(context);
            return insideGameVenue(store.read("venues"), store.read("active"));
        }
    }

    private static void refresh(Context context, boolean showAgain, boolean renewedVisit) throws JSONException {
        synchronized (VenueReceiver.LOCK) {
            boolean inside = insideGameVenue(context);
            synchronized (WatchResultReceiver.LOCK) {
                var inbox = WatchResultReceiver.inbox(context);
                if (!inside || !inbox.getBoolean(ENABLED_KEY, false) || !allowed(context)) {
                    if (inbox.contains(SESSION_KEY)) {
                        if (!inbox.edit().remove(SESSION_KEY).commit()) throw new IllegalStateException("Cannot clear notification session");
                        NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
                    }
                    return;
                }
                String previous = inbox.getString(SESSION_KEY, null);
                var round = renewedVisit ? null : NotificationRound.read(previous);
                if (round != null && !showAgain) return;
                if (round == null) {
                    round = new NotificationRound(UUID.randomUUID().toString(), 0, 0);
                    if (!inbox.edit().putString(SESSION_KEY, round.json().toString()).commit()) {
                        inbox.edit().putString(SESSION_KEY, previous).commit();
                        throw new IllegalStateException("Cannot store notification session");
                    }
                    if (renewedVisit) NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
                }
                show(context, round);
            }
        }
    }

    static void onVenueChanged(Context context) {
        onVenueChanged(context, false);
    }

    static void onVenueChanged(Context context, boolean renewedVisit) {
        if (!enabled(context)) return;
        try {
            refresh(context, false, renewedVisit);
        } catch (RuntimeException | JSONException exception) {
            Log.w("WatchNotification", "Unable to refresh venue notification");
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION.equals(intent.getAction())) return;
        onVenueChanged(context);
        synchronized (WatchResultReceiver.LOCK) {
            try {
                var inbox = WatchResultReceiver.inbox(context);
                if (!inbox.getBoolean(ENABLED_KEY, false)) return;
                String raw = inbox.getString(SESSION_KEY, null);
                var round = NotificationRound.read(raw);
                if (round == null) return;
                var saved = round.accept(intent.getStringExtra("round"), intent.getStringExtra("result"),
                    UUID.randomUUID().toString(), System.currentTimeMillis());
                if (saved == null) return;
                // Advance the button token and durably queue the match in the same write.
                if (!inbox.edit().putString(round.id(), saved.outcome().toString())
                    .putString(SESSION_KEY, saved.next().json().toString()).commit()) {
                    inbox.edit().remove(round.id()).putString(SESSION_KEY, raw).commit();
                    return;
                }
                if (allowed(context)) show(context, saved.next());
            } catch (JSONException | RuntimeException exception) {
                Log.w("WatchNotification", "Unable to record the notification action");
            }
        }
    }

    private static NotificationCompat.Action action(Context context, NotificationRound round, String result, String label, int icon) {
        var intent = new Intent(context, WatchNotificationReceiver.class)
            .setAction(ACTION)
            .setData(Uri.parse("badminton://notification/" + round.id() + "/" + result))
            .putExtra("round", round.id()).putExtra("result", result);
        var pending = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Action.Builder(icon, label, pending).setShowsUserInterface(false)
            .extend(new NotificationCompat.Action.WearableExtender().setAvailableOffline(true)).build();
    }

    @SuppressLint("MissingPermission") // Called only after checking the notification permission and channel.
    private static void show(Context context, NotificationRound round) {
        var open = PendingIntent.getActivity(context, NOTIFICATION_ID, new Intent(context, MainActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        var win = action(context, round, WatchPacket.WIN, "승", android.R.drawable.checkbox_on_background);
        var loss = action(context, round, WatchPacket.LOSS, "패", android.R.drawable.ic_menu_close_clear_cancel);
        int next = round.wins() + round.losses() + 1;
        var notification = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_watch_score)
            .setContentTitle("배드민턴 " + next + "번째 경기")
            .setContentText(next == 1 ? "경기가 끝나면 승 또는 패를 눌러요." : round.wins() + "승 " + round.losses() + "패 · 다음 경기")
            .setContentIntent(open)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setAutoCancel(false)
            .setLocalOnly(false)
            .addAction(win)
            .addAction(loss)
            .extend(new NotificationCompat.WearableExtender().addAction(win).addAction(loss))
            .build();
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification);
    }
}
