package com.badmintonjournal.wear;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import com.badmintonjournal.transport.WatchPacket;
import java.util.UUID;

public final class CourtMonitoringService extends Service implements SensorEventListener {
    static final String START = "com.badmintonjournal.wear.START";
    static final String STOP = "com.badmintonjournal.wear.STOP";
    private static final String RECORD = "com.badmintonjournal.wear.RECORD";
    private static final String MONITOR_CHANNEL = "court-monitor";
    private static final String PROMPT_CHANNEL = "court-prompt";
    private static final int MONITOR_ID = 101;
    private static final int PROMPT_ID = 102;
    private static final long SESSION_LIMIT = 4 * 60 * 60_000L;
    private static CourtMonitoringService running;

    private final CourtMotionDetector detector = new CourtMotionDetector();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SensorManager sensors;
    private PowerManager.WakeLock wakeLock;
    private String openPrompt;
    private long promptUntil;
    private final Runnable expirePrompt = () -> {
        openPrompt = null;
        promptUntil = 0;
        getSystemService(NotificationManager.class).cancel(PROMPT_ID);
    };

    static boolean monitoring() {
        return running != null;
    }

    static WatchOutbox.Saved record(Context context, String result) {
        if (running != null) return running.saveResult(result);
        return WatchOutbox.save(context, UUID.randomUUID().toString(), result);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (START.equals(action) && running == null) {
            begin();
        } else if (STOP.equals(action)) {
            stopSelf();
        } else if (RECORD.equals(action)) {
            if (running == this && openPrompt != null && openPrompt.equals(intent.getStringExtra("prompt"))
                && System.currentTimeMillis() <= promptUntil) saveResult(intent.getStringExtra(WatchPacket.RESULT));
            else if (running == null) stopSelf();
        } else if (running == null) stopSelf();
        return START_NOT_STICKY;
    }

    @SuppressLint("WakelockTimeout")
    private void begin() {
        if (checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
            stopSelf();
            return;
        }
        sensors = getSystemService(SensorManager.class);
        Sensor accelerometer = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER, true);
        if (accelerometer == null) accelerometer = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (accelerometer == null) {
            stopSelf();
            return;
        }
        try {
            channels();
            startForeground(MONITOR_ID, new Notification.Builder(this, MONITOR_CHANNEL)
                .setSmallIcon(android.R.drawable.ic_menu_agenda)
                .setContentTitle("배드민턴 종료 감지 중")
                .setContentText("열어서 승패를 기록할 수 있어요.")
                .setContentIntent(openApp())
                .setOngoing(true)
                .build());
            if (!sensors.registerListener(this, accelerometer, 50_000)) {
                stopSelf();
                return;
            }
            // Some watches only expose a non-wakeup accelerometer. Keep that sensor available in this timed session.
            if (!accelerometer.isWakeUpSensor()) {
                var power = getSystemService(PowerManager.class);
                wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, getPackageName() + ":court");
                wakeLock.acquire(SESSION_LIMIT);
            }
            running = this;
            handler.postDelayed(this::stopSelf, SESSION_LIMIT);
        } catch (RuntimeException exception) {
            stopSelf();
        }
    }

    private void channels() {
        var manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(MONITOR_CHANNEL, "배드민턴 감지 상태", NotificationManager.IMPORTANCE_LOW));
        var alert = new NotificationChannel(PROMPT_CHANNEL, "경기 종료 확인", NotificationManager.IMPORTANCE_HIGH);
        alert.enableVibration(true);
        alert.setVibrationPattern(new long[] { 0, 180 });
        alert.setSound(null, null);
        manager.createNotificationChannel(alert);
    }

    private PendingIntent openApp() {
        return PendingIntent.getActivity(this, 0, new Intent(this, WatchActivity.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent recordAction(String outcome, int requestId) {
        var intent = new Intent(this, CourtMonitoringService.class).setAction(RECORD)
            .putExtra("prompt", openPrompt).putExtra(WatchPacket.RESULT, outcome);
        return PendingIntent.getService(this, requestId, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressLint("MissingPermission")
    private void prompt() {
        if (android.os.Build.VERSION.SDK_INT >= 33
            && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        openPrompt = UUID.randomUUID().toString();
        promptUntil = System.currentTimeMillis() + 120_000;
        handler.removeCallbacks(expirePrompt);
        handler.postDelayed(expirePrompt, 120_000);
        var alert = new Notification.Builder(this, PROMPT_CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_agenda)
            .setContentTitle("방금 경기 끝났나요?")
            .setContentText("승패를 누르면 저장돼요.")
            .setContentIntent(openApp())
            .setTimeoutAfter(120_000)
            .setAutoCancel(true)
            .addAction(new Notification.Action.Builder(null, "승", recordAction(WatchPacket.WIN, 1)).build())
            .addAction(new Notification.Action.Builder(null, "패", recordAction(WatchPacket.LOSS, 2)).build())
            .build();
        getSystemService(NotificationManager.class).notify(PROMPT_ID, alert);
    }

    private WatchOutbox.Saved saveResult(String result) {
        String id = openPrompt == null ? UUID.randomUUID().toString() : openPrompt;
        var saved = WatchOutbox.save(this, id, result);
        if (saved != WatchOutbox.Saved.ERROR) {
            handler.removeCallbacks(expirePrompt);
            expirePrompt.run();
            detector.reset();
        }
        return saved;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        float[] v = event.values;
        double deviation = Math.abs(Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) - SensorManager.GRAVITY_EARTH);
        if (detector.sample(event.timestamp / 1_000_000L, deviation)) prompt();
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public void onDestroy() {
        if (running == this) running = null;
        if (sensors != null) sensors.unregisterListener(this);
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        handler.removeCallbacksAndMessages(null);
        expirePrompt.run();
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
