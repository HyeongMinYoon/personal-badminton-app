package com.badmintonjournal.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VenueVisitsPlugin.class);
        registerPlugin(HealthGamesPlugin.class);
        registerPlugin(WatchResultsPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        VenueMonitorWorker.onAppResume(this);
    }
}
