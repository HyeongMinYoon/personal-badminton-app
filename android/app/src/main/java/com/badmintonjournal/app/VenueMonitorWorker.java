package com.badmintonjournal.app;

import android.content.Context;
import android.util.Log;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.Operation;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.google.android.gms.tasks.Tasks;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.json.JSONException;
import org.json.JSONObject;

public final class VenueMonitorWorker extends Worker {
    private static final String WORK_NAME = "restore-venue-monitor";
    private static final long REGISTRATION_IDLE_MS = TimeUnit.DAYS.toMillis(1);

    public VenueMonitorWorker(Context context, WorkerParameters parameters) {
        super(context, parameters);
    }

    static Operation schedule(Context context) {
        return WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME, ExistingWorkPolicy.KEEP,
            new OneTimeWorkRequest.Builder(VenueMonitorWorker.class).build());
    }

    static void onAppResume(Context context) {
        try {
            synchronized (VenueReceiver.LOCK) {
                VenueStore store = new VenueStore(context);
                if (VenueReceiver.enabledVenues(store).length() == 0) return;
                boolean permitted = VenueReceiver.canMonitor(context);
                JSONObject status = store.read("status");
                if (!status.optBoolean("error") && (!permitted || !VenueReceiver.locationEnabled(context)
                    || hasGoneQuiet(status, store.read("lastEvents"), System.currentTimeMillis()))) {
                    VenueReceiver.markRegistrationLost(store, 0);
                    status.put("error", true);
                }
                if (permitted && VenueReceiver.registrationNeeded(status)) {
                    schedule(context);
                }
            }
        } catch (RuntimeException | JSONException exception) {
            Log.w("VenueVisits", "Unable to check venue registration");
        }
    }

    static boolean hasGoneQuiet(JSONObject status, JSONObject lastEvents, long now) {
        long lastRegisteredAt = status.optLong("registeredAt");
        if (lastRegisteredAt == 0 || now - lastRegisteredAt < REGISTRATION_IDLE_MS) return false;
        for (var ids = lastEvents.keys(); ids.hasNext();) {
            JSONObject event = lastEvents.optJSONObject(ids.next());
            if (event != null && now - event.optLong("time") < REGISTRATION_IDLE_MS) return false;
        }
        return true;
    }

    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        if (!VenueReceiver.canMonitor(context)) return Result.success();
        try {
            synchronized (VenueReceiver.LOCK) {
                VenueStore store = new VenueStore(context);
                if (VenueReceiver.enabledVenues(store).length() == 0
                    || !VenueReceiver.registrationNeeded(store.read("status"))) return Result.success();
                if (!VenueReceiver.locationEnabled(context)) return Result.retry();
            }
            Tasks.await(VenueReceiver.restoreRegistration(context, false), 20, TimeUnit.SECONDS);
            return Result.success();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return Result.retry();
        } catch (ExecutionException | TimeoutException | RuntimeException | JSONException exception) {
            return Result.retry();
        }
    }
}
