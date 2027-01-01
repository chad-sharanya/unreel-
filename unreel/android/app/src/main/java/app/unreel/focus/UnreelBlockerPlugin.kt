package app.unreel.focus

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.text.TextUtils
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "UnreelBlocker")
class UnreelBlockerPlugin : Plugin() {

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val ctx = context
        val res = JSObject()
        res.put("accessibilityEnabled", isAccessibilityServiceEnabled(ctx))
        res.put("batteryOptimized", isBatteryOptimized(ctx))
        res.put("blockedToday", BlockerPrefs.getBlockedToday(ctx))
        res.put("blockedTotal", BlockerPrefs.getBlockedTotal(ctx))
        call.resolve(res)
    }

    @PluginMethod
    fun updateRules(call: PluginCall) {
        val daysArr = call.getArray("scheduleDays")
        val daysList = mutableListOf<String>()
        if (daysArr != null) {
            for (i in 0 until daysArr.length()) {
                daysList.add(daysArr.optInt(i).toString())
            }
        }
        val daysCsv = if (daysList.isEmpty()) "0,1,2,3,4,5,6" else daysList.joinToString(",")

        BlockerPrefs.saveRules(
            ctx = context,
            masterEnabled = call.getBoolean("masterEnabled", true) ?: true,
            blockInstagramReels = call.getBoolean("blockInstagramReels", true) ?: true,
            allowDmReels = call.getBoolean("allowDmReels", true) ?: true,
            blockExploreGrid = call.getBoolean("blockExploreGrid", false) ?: false,
            blockYoutubeShorts = call.getBoolean("blockYoutubeShorts", true) ?: true,
            strictDuringStudy = call.getBoolean("strictDuringStudy", true) ?: true,
            isStudyingNow = call.getBoolean("isStudyingNow", false) ?: false,
            scheduleEnabled = call.getBoolean("scheduleEnabled", true) ?: true,
            scheduleStart = call.getString("scheduleStart", "08:00") ?: "08:00",
            scheduleEnd = call.getString("scheduleEnd", "23:00") ?: "23:00",
            scheduleDaysCsv = daysCsv
        )
        call.resolve(JSObject().put("ok", true))
    }

    @PluginMethod
    fun getBlockedStats(call: PluginCall) {
        val res = JSObject()
        res.put("blockedToday", BlockerPrefs.getBlockedToday(context))
        res.put("blockedTotal", BlockerPrefs.getBlockedTotal(context))
        call.resolve(res)
    }

    @PluginMethod
    fun openAccessibilitySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openBatterySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun setTimerNotification(call: PluginCall) {
        val active = call.getBoolean("active", false) ?: false
        val intent = Intent(context, StudyTimerService::class.java)
        if (active) {
            intent.action = StudyTimerService.ACTION_START
            intent.putExtra(StudyTimerService.EXTRA_LABEL, call.getString("label", "Focus session"))
            intent.putExtra(StudyTimerService.EXTRA_END_AT, (call.getDouble("endAtMs", 0.0) ?: 0.0).toLong())
            intent.putExtra(StudyTimerService.EXTRA_STOPWATCH, call.getBoolean("isStopwatch", false) ?: false)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        } else {
            intent.action = StudyTimerService.ACTION_STOP
            context.startService(intent)
        }
        call.resolve()
    }

    private fun isAccessibilityServiceEnabled(ctx: Context): Boolean {
        val expected = ComponentName(ctx, ReelsBlockerService::class.java).flattenToString()
        val enabled = Settings.Secure.getString(
            ctx.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabled)
        while (splitter.hasNext()) {
            if (splitter.next().equals(expected, ignoreCase = true)) return true
        }
        return false
    }

    private fun isBatteryOptimized(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        return !pm.isIgnoringBatteryOptimizations(ctx.packageName)
    }
}
