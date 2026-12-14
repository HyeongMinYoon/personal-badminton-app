package com.badmintonjournal.app

import kotlin.math.roundToInt

internal const val MINUTE = 60_000L

internal data class Pulse(val time: Long, val bpm: Long)
internal data class WorkoutWindow(val start: Long, val end: Long)
internal data class GymWindow(val id: String, val start: Long, val end: Long) {
    fun contains(workout: WorkoutWindow) = workout.start >= start && workout.end <= end && workout.end > workout.start
}

internal fun belongsToVisit(visit: GymWindow, workout: WorkoutWindow, visits: List<GymWindow>) =
    visit.contains(workout) && visits.count { it.contains(workout) } == 1

// This only counts plausible sustained bouts separated by measured recovery.
// Missing samples, isolated spikes, or a long undifferentiated stretch are not game boundaries.
internal fun estimateIntervals(workout: WorkoutWindow, pulses: List<Pulse>): Int? {
    val minutes = ((workout.end - workout.start + MINUTE - 1) / MINUTE).toInt()
    if (minutes !in 16..240) return null
    val buckets = pulses.asSequence()
        .filter { it.time in workout.start until workout.end && it.bpm in 45..220 }
        .distinctBy { it.time }
        .groupBy { ((it.time - workout.start) / MINUTE).toInt() }
        .mapValues { (_, samples) -> samples.map { it.bpm }.average().roundToInt() }
    if (buckets.size * 5 < minutes * 4) return null

    val sorted = buckets.values.sorted()
    val floor = sorted[sorted.size / 5]
    val ceiling = sorted[sorted.size * 4 / 5]
    if (ceiling - floor < 16) return null
    val activeThreshold = floor + (ceiling - floor) * 3 / 5
    val recoveryThreshold = floor + (ceiling - floor) / 4

    var activeMinutes = 0
    var start = -1
    var lastActive = -1
    var recovery = 0
    var games = 0
    var sustainedWork = false
    fun finishBout() {
        if (activeMinutes >= 5) {
            val span = lastActive - start + 1
            if (span in 6..32 && activeMinutes * 4 >= span * 3) games++
            else sustainedWork = true
        }
        activeMinutes = 0
        start = -1
        lastActive = -1
    }

    for (minute in 0 until minutes) {
        val pulse = buckets[minute]
        if (pulse == null) {
            recovery = 0
            if (start >= 0 && minute - lastActive >= 3) return null
        } else if (pulse >= activeThreshold) {
            if (start == -1) start = minute
            lastActive = minute
            activeMinutes++
            recovery = 0
        } else {
            recovery = if (pulse <= recoveryThreshold) recovery + 1 else 0
            if (recovery >= 2 && start >= 0) finishBout()
        }
    }
    finishBout()
    return games.takeIf { !sustainedWork && it >= 2 }
}
