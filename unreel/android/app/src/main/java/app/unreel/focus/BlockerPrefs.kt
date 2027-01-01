package app.unreel.focus

import android.content.Context
import android.content.SharedPreferences
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

object BlockerPrefs {
    private const val PREF_NAME = "unreel_blocker_prefs"

    private fun prefs(ctx: Context): SharedPreferences =
        ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    private fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun saveRules(
        ctx: Context,
        masterEnabled: Boolean,
        blockInstagramReels: Boolean,
        allowDmReels: Boolean,
        blockExploreGrid: Boolean,
        blockYoutubeShorts: Boolean,
        strictDuringStudy: Boolean,
        isStudyingNow: Boolean,
        scheduleEnabled: Boolean,
        scheduleStart: String,
        scheduleEnd: String,
        scheduleDaysCsv: String
    ) {
        prefs(ctx).edit()
            .putBoolean("masterEnabled", masterEnabled)
            .putBoolean("blockInstagramReels", blockInstagramReels)
            .putBoolean("allowDmReels", allowDmReels)
            .putBoolean("blockExploreGrid", blockExploreGrid)
            .putBoolean("blockYoutubeShorts", blockYoutubeShorts)
            .putBoolean("strictDuringStudy", strictDuringStudy)
            .putBoolean("isStudyingNow", isStudyingNow)
            .putBoolean("scheduleEnabled", scheduleEnabled)
            .putString("scheduleStart", scheduleStart)
            .putString("scheduleEnd", scheduleEnd)
            .putString("scheduleDaysCsv", scheduleDaysCsv)
            .apply()
    }

    fun isMasterEnabled(ctx: Context) = prefs(ctx).getBoolean("masterEnabled", true)
    fun blockInstagramReels(ctx: Context) = prefs(ctx).getBoolean("blockInstagramReels", true)
    fun allowDmReels(ctx: Context) = prefs(ctx).getBoolean("allowDmReels", true)
    fun blockExploreGrid(ctx: Context) = prefs(ctx).getBoolean("blockExploreGrid", false)
    fun blockYoutubeShorts(ctx: Context) = prefs(ctx).getBoolean("blockYoutubeShorts", true)
    fun strictDuringStudy(ctx: Context) = prefs(ctx).getBoolean("strictDuringStudy", true)
    fun isStudyingNow(ctx: Context) = prefs(ctx).getBoolean("isStudyingNow", false)

    fun isScheduleActiveNow(ctx: Context): Boolean {
        val p = prefs(ctx)
        if (!p.getBoolean("scheduleEnabled", true)) return true
        val cal = Calendar.getInstance()
        // Convert Calendar.DAY_OF_WEEK (1=Sun..7=Sat) -> JS day (0=Sun..6=Sat)
        val jsDay = cal.get(Calendar.DAY_OF_WEEK) - 1
        val daysCsv = p.getString("scheduleDaysCsv", "0,1,2,3,4,5,6") ?: "0,1,2,3,4,5,6"
        val allowedDays = daysCsv.split(",").mapNotNull { it.trim().toIntOrNull() }.toSet()
        if (!allowedDays.contains(jsDay)) return false

        val nowMin = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val startMin = parseHhMm(p.getString("scheduleStart", "08:00") ?: "08:00")
        val endMin = parseHhMm(p.getString("scheduleEnd", "23:00") ?: "23:00")
        return if (startMin <= endMin) {
            nowMin in startMin..endMin
        } else {
            nowMin >= startMin || nowMin <= endMin
        }
    }

    fun shouldBlockNow(ctx: Context): Boolean {
        if (!isMasterEnabled(ctx)) return false
        if (isStudyingNow(ctx) && strictDuringStudy(ctx)) return true
        return isScheduleActiveNow(ctx)
    }

    fun incrementBlocked(ctx: Context) {
        val p = prefs(ctx)
        val tk = todayKey()
        val lastDate = p.getString("lastResetDate", tk)
        val todayCount = if (lastDate == tk) p.getInt("blockedToday", 0) else 0
        val totalCount = p.getInt("blockedTotal", 0)
        p.edit()
            .putString("lastResetDate", tk)
            .putInt("blockedToday", todayCount + 1)
            .putInt("blockedTotal", totalCount + 1)
            .apply()
    }

    fun getBlockedToday(ctx: Context): Int {
        val p = prefs(ctx)
        return if (p.getString("lastResetDate", "") == todayKey()) p.getInt("blockedToday", 0) else 0
    }

    fun getBlockedTotal(ctx: Context): Int = prefs(ctx).getInt("blockedTotal", 0)

    private fun parseHhMm(raw: String): Int {
        val parts = raw.split(":")
        val h = parts.getOrNull(0)?.toIntOrNull() ?: 0
        val m = parts.getOrNull(1)?.toIntOrNull() ?: 0
        return h * 60 + m
    }
}
