package com.badmintonjournal.app

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.TimeUnit

internal object HealthGameSync {
    private const val JOB = "health-game-counts"
    private const val AFTER_VISIT = "health-game-counts-after-visit"
    private val samsung = setOf(DataOrigin("com.sec.android.app.shealth"))
    private val mutex = Mutex()
    val readPermissions = setOf(
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
    )
    const val background = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"

    fun linked(context: Context) = settings(context).getBoolean("linked", false)
    fun setLinked(context: Context, linked: Boolean) = settings(context).edit().putBoolean("linked", linked).apply()
    private fun settings(context: Context) = context.getSharedPreferences("health-game-settings", Context.MODE_PRIVATE)

    fun client(context: Context): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE)
            HealthConnectClient.getOrCreate(context) else null

    fun supportsBackground(client: HealthConnectClient) =
        client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) ==
            HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    fun configureWorker(context: Context, enabled: Boolean) {
        val work = WorkManager.getInstance(context)
        if (enabled) {
            work.enqueueUniquePeriodicWork(JOB, ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<HealthGameWorker>(15, TimeUnit.MINUTES).build())
        } else {
            work.cancelUniqueWork(JOB)
            work.cancelUniqueWork(AFTER_VISIT)
        }
    }

    @JvmStatic
    fun enqueueAfterVisit(context: Context) {
        if (!linked(context)) return
        WorkManager.getInstance(context).enqueueUniqueWork(AFTER_VISIT, ExistingWorkPolicy.KEEP,
            OneTimeWorkRequestBuilder<HealthGameWorker>().setInitialDelay(2, TimeUnit.MINUTES).build())
    }

    suspend fun scan(context: Context, backgroundRead: Boolean = false) = mutex.withLock {
        if (!linked(context)) return@withLock
        val client = client(context) ?: return@withLock
        val permissions = client.permissionController.getGrantedPermissions()
        if (!permissions.containsAll(readPermissions) || (backgroundRead && background !in permissions)) return@withLock

        val store = VenueStore(context)
        val completed = synchronized(VenueReceiver.LOCK) { store.read("completed") }
        val now = System.currentTimeMillis()
        val visits = completed.keys().asSequence().map { id ->
            val item = completed.getJSONObject(id)
            GymWindow(id, item.getLong("start"), item.getLong("end"))
        }.filter { it.end in (now - 3 * 86_400_000L)..now && it.start < it.end }.toList()

        val estimates = JSONObject()
        for (visit in visits) {
            val duringVisit = range(visit.start, visit.end)
            val sessions = client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, duringVisit,
                dataOriginFilter = samsung, pageSize = 100))
            // An unexpected volume is ambiguous. Never choose an arbitrary subset.
            if (sessions.pageToken != null) continue
            val workouts = sessions.records.mapNotNull { session ->
                val type = session.exerciseType
                if (type != ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON &&
                    type != ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT) return@mapNotNull null
                val window = WorkoutWindow(session.startTime.toEpochMilli(), session.endTime.toEpochMilli())
                if (!belongsToVisit(visit, window, visits)) return@mapNotNull null
                window to (type == ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON)
            }.distinct().sortedBy { it.first.start }
            if (workouts.isEmpty()) continue
            if (workouts.zipWithNext().any { (a, b) -> a.first.end > b.first.start }) continue
            val otherExercise = sessions.records.filter { session ->
                session.exerciseType != ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON &&
                    session.exerciseType != ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
            }
            if (workouts.any { (window, _) -> otherExercise.any { other ->
                    other.startTime.toEpochMilli() < window.end && other.endTime.toEpochMilli() > window.start
                } }) continue

            // A visit containing a mixture of typed and generic workouts needs review.
            // Partial counts are not used when any included workout is inconclusive.
            var total = 0
            var hasUnclearWorkout = false
            for ((workout, _) in workouts) {
                val estimate = estimateIntervals(workout, readPulse(client, workout))
                if (estimate == null) {
                    hasUnclearWorkout = true
                    break
                }
                total += estimate
            }
            if (!hasUnclearWorkout && total in 2..99) {
                estimates.put(visit.id, JSONObject().put("count", total).put(
                    "kind", if (workouts.all { it.second }) "health" else "review"
                ))
            }
        }

        if (linked(context)) synchronized(VenueReceiver.LOCK) {
            // Do not erase a previous estimate merely because Samsung Health is still syncing.
            val old = store.read("healthCounts")
            for (id in old.keys().asSequence().toList()) {
                if (visits.none { it.id == id }) old.remove(id)
            }
            for (id in estimates.keys()) old.put(id, estimates.getJSONObject(id))
            store.write("healthCounts", old)
        }
    }

    private fun range(start: Long, end: Long) = TimeRangeFilter.between(Instant.ofEpochMilli(start), Instant.ofEpochMilli(end))

    private suspend fun readPulse(client: HealthConnectClient, workout: WorkoutWindow): List<Pulse> {
        val pulses = mutableListOf<Pulse>()
        var page: String? = null
        do {
            val response = client.readRecords(ReadRecordsRequest(HeartRateRecord::class, range(workout.start, workout.end),
                dataOriginFilter = samsung, pageSize = 1000, pageToken = page))
            response.records.flatMapTo(pulses) { heart ->
                heart.samples.map { Pulse(it.time.toEpochMilli(), it.beatsPerMinute) }
            }
            page = response.pageToken
        } while (page != null && pulses.size < 30_000)
        return pulses
    }
}

class HealthGameWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = try {
        HealthGameSync.scan(applicationContext, backgroundRead = true)
        Result.success()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        Result.retry()
    }
}
