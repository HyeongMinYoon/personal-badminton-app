package com.badmintonjournal.wear;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.badmintonjournal.transport.WatchPacket;
import java.util.ArrayList;

public final class WatchActivity extends Activity {
    private static final int PERMISSION_REQUEST = 10;
    private Button monitoringButton;
    private TextView status;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        var scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        var root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(16), dp(18), dp(16), dp(18));
        scroll.addView(root);
        setContentView(scroll);

        var title = new TextView(this);
        title.setText(R.string.app_name);
        title.setTextSize(16);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        var results = new LinearLayout(this);
        results.setGravity(Gravity.CENTER);
        root.addView(results);
        addOutcome(results, "승", WatchPacket.WIN);
        addOutcome(results, "패", WatchPacket.LOSS);

        status = new TextView(this);
        status.setTextSize(12);
        status.setGravity(Gravity.CENTER);
        root.addView(status);
        monitoringButton = new Button(this);
        monitoringButton.setAllCaps(false);
        monitoringButton.setTextSize(13);
        monitoringButton.setOnClickListener(view -> {
            if (CourtMonitoringService.monitoring()) {
                stopService(new Intent(this, CourtMonitoringService.class));
                monitoringButton.postDelayed(this::refreshMonitoring, 400);
            } else requestMonitoring();
        });
        root.addView(monitoringButton);
    }

    @Override
    public void onResume() {
        super.onResume();
        WatchOutbox.flush(this);
        refreshMonitoring();
        String previous = WatchOutbox.lastResult(this);
        status.setText(previous.isEmpty() ? "경기 결과를 눌러요" : (WatchPacket.WIN.equals(previous) ? "마지막 결과: 승" : "마지막 결과: 패"));
    }

    private void refreshMonitoring() {
        monitoringButton.setText(CourtMonitoringService.monitoring() ? "종료 알림 끄기" : "종료 알림 켜기");
    }

    private void addOutcome(LinearLayout row, String label, String outcome) {
        var button = new Button(this);
        button.setText(label);
        button.setTextSize(20);
        button.setTextColor(Color.WHITE);
        button.setContentDescription(label.equals("승") ? "승리 기록" : "패배 기록");
        button.setMinWidth(0);
        row.addView(button, new LinearLayout.LayoutParams(dp(68), dp(52)));
        button.setOnClickListener(view -> {
            var saved = CourtMonitoringService.record(this, outcome);
            switch (saved) {
                case YES -> status.setText(label + " 저장됨");
                case ALREADY_SAVED -> status.setText("방금 결과를 저장했어요");
                case ERROR -> status.setText("저장하지 못했어요");
            }
        });
    }

    private void requestMonitoring() {
        var permissions = new ArrayList<String>();
        if (checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(Manifest.permission.ACTIVITY_RECOGNITION);
        }
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (!permissions.isEmpty()) requestPermissions(permissions.toArray(new String[0]), PERMISSION_REQUEST);
        else startMonitoring();
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(request, permissions, grants);
        if (request == PERMISSION_REQUEST) startMonitoring();
    }

    private void startMonitoring() {
        if (checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED ||
            (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)) {
            status.setText("알림에는 활동·알림 권한이 필요해요");
            return;
        }
        try {
            startForegroundService(new Intent(this, CourtMonitoringService.class).setAction(CourtMonitoringService.START));
            monitoringButton.postDelayed(() -> {
                refreshMonitoring();
                if (!CourtMonitoringService.monitoring()) status.setText("종료 감지를 시작할 수 없어요");
            }, 400);
        } catch (RuntimeException exception) {
            status.setText("종료 감지를 시작할 수 없어요");
        }
    }

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }
}
