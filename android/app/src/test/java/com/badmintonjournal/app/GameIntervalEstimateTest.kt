package com.badmintonjournal.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GameIntervalEstimateTest {
    private val workout = WorkoutWindow(0L, 25 * MINUTE)

    @Test
    fun onlyUnambiguousCompletedVenueWindowsCanSupplyWorkouts() {
        val venue = GymWindow("one", 20 * MINUTE, 100 * MINUTE)
        val second = GymWindow("two", 110 * MINUTE, 180 * MINUTE)
        assertTrue(belongsToVisit(venue, WorkoutWindow(25 * MINUTE, 90 * MINUTE), listOf(venue, second)))
        assertFalse(belongsToVisit(venue, WorkoutWindow(10 * MINUTE, 40 * MINUTE), listOf(venue, second)))
        assertFalse(belongsToVisit(venue, WorkoutWindow(30 * MINUTE, 112 * MINUTE), listOf(venue, second)))
        assertFalse(belongsToVisit(venue, WorkoutWindow(40 * MINUTE, 60 * MINUTE),
            listOf(venue, GymWindow("overlap", 30 * MINUTE, 70 * MINUTE))))
    }

    @Test
    fun twoSustainedBoutsSeparatedByRecoveryAreEstimateable() {
        val pulses = (0 until 25).map { minute ->
            Pulse(minute * MINUTE, if (minute in 2..9 || minute in 13..21) 145 else 103)
        }
        assertEquals(2, estimateIntervals(workout, pulses))
    }

    @Test
    fun isolatedSpikesAndSparseSamplesDoNotBecomeGames() {
        val spikes = (0 until 25).map { minute -> Pulse(minute * MINUTE, if (minute % 3 == 0) 149 else 103) }
        assertNull(estimateIntervals(workout, spikes))
        assertNull(estimateIntervals(workout, spikes.filterIndexed { minute, _ -> minute % 2 == 0 }))
    }

    @Test
    fun uninterruptedWorkoutIsNotDividedByAnAssumedGameDuration() {
        val longWorkout = WorkoutWindow(0, 65 * MINUTE)
        val pulses = (0 until 65).map { minute -> Pulse(minute * MINUTE, if (minute in 8..50) 145 else 103) }
        assertNull(estimateIntervals(longWorkout, pulses))
    }
}
