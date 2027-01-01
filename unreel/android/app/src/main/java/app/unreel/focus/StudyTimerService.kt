package app.unreel.focus

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * Quiet Android Foreground Service keeping active study timers visible
 * and resilient when the screen locks or the user switches apps.
 */
class StudyTimerService : Service() {

    companion object {
        const val CHANNEL_ID = "unreel_timer_channel"
        const val NOTIFICATION_ID = 4101
        const val ACTION_START = "app.unreel.focus.TIMER_START"
        const val ACTION_STOP = "app.unreel.focus.TIMER_STOP"
        const val EXTRA_LABEL = "label"
        const val EXTRA_END_AT = "endAtMs"
        const val EXTRA_STOPWATCH = "isStopwatch"
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        ensureChannel()
        val label = intent?.getStringExtra(EXTRA_LABEL) ?: "Focus session"
        val endAtMs = intent?.getLongExtra(EXTRA_END_AT, 0L) ?: 0L
        val isStopwatch = intent?.getBooleanExtra(EXTRA_STOPWATCH, false) ?: false

        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(label)
            .setContentText("Reels locked while studying")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(pendingIntent)

        if (!isStopwatch && endAtMs > System.currentTimeMillis()) {
            builder.setWhen(endAtMs)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
                .setShowWhen(true)
        } else {
            builder.setWhen(System.currentTimeMillis())
                .setUsesChronometer(true)
                .setShowWhen(true)
        }

        val notification: Notification = builder.build()
        startForeground(NOTIFICATION_ID, notification)
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Focus Timer",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows your active Unreel focus session"
                setShowBadge(false)
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }
    }
}
