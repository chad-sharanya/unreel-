package app.unreel.focus

import android.accessibilityservice.AccessibilityService
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Selectively intercepts Instagram Reels (and optional Explore / YouTube Shorts)
 * while leaving Instagram Home, DMs, Stories, and Profile usable.
 *
 * Note: Instagram occasionally renames internal view IDs. If detection drifts
 * after an Instagram app update, inspect the current view hierarchy with Layout
 * Inspector and update IG_REELS_VIEW_IDS below.
 */
class ReelsBlockerService : AccessibilityService() {

    private var lastBackAtMs = 0L
    private var lastDmSeenAtMs = 0L
    private var wasInReelFromDm = false

    companion object {
        private const val PKG_INSTAGRAM = "com.instagram.android"
        private const val PKG_YOUTUBE = "com.google.android.youtube"

        private const val BACK_DEBOUNCE_MS = 650L
        private const val DM_ENTRY_WINDOW_MS = 3500L

        private val IG_REELS_VIEW_IDS = listOf(
            "com.instagram.android:id/clips_viewer_view_pager",
            "com.instagram.android:id/clips_viewer_video_layout",
            "com.instagram.android:id/clips_swipe_refresh_container"
        )

        private val IG_DM_VIEW_IDS = listOf(
            "com.instagram.android:id/direct_thread_header",
            "com.instagram.android:id/message_list",
            "com.instagram.android:id/direct_inbox_list"
        )

        private val IG_EXPLORE_VIEW_IDS = listOf(
            "com.instagram.android:id/explore_action_bar",
            "com.instagram.android:id/layout_container_explore"
        )

        private val YT_SHORTS_VIEW_IDS = listOf(
            "com.google.android.youtube:id/reel_player_page_container",
            "com.google.android.youtube:id/reel_recycler"
        )
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString() ?: return
        if (!BlockerPrefs.shouldBlockNow(this)) return

        val root = rootInActiveWindow ?: return

        when (pkg) {
            PKG_INSTAGRAM -> handleInstagram(root, event)
            PKG_YOUTUBE -> handleYouTube(root)
        }
    }

    private fun handleInstagram(root: AccessibilityNodeInfo, event: AccessibilityEvent) {
        val now = SystemClock.elapsedRealtime()

        // Track if user was just inside DMs so a single shared clip can play
        if (hasAnyViewId(root, IG_DM_VIEW_IDS)) {
            lastDmSeenAtMs = now
            wasInReelFromDm = false
        }

        if (BlockerPrefs.blockInstagramReels(this) && hasAnyViewId(root, IG_REELS_VIEW_IDS)) {
            val enteredFromDm = (now - lastDmSeenAtMs) <= DM_ENTRY_WINDOW_MS || wasInReelFromDm

            if (BlockerPrefs.allowDmReels(this) && enteredFromDm) {
                // Allow watching the single DM reel, but block scrolling into next reel
                if (event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) {
                    wasInReelFromDm = false
                    bounceBack()
                } else {
                    wasInReelFromDm = true
                }
                return
            }

            wasInReelFromDm = false
            bounceBack()
            return
        }

        if (BlockerPrefs.blockExploreGrid(this) && hasAnyViewId(root, IG_EXPLORE_VIEW_IDS)) {
            bounceBack()
        }
    }

    private fun handleYouTube(root: AccessibilityNodeInfo) {
        if (BlockerPrefs.blockYoutubeShorts(this) && hasAnyViewId(root, YT_SHORTS_VIEW_IDS)) {
            bounceBack()
        }
    }

    private fun hasAnyViewId(root: AccessibilityNodeInfo, ids: List<String>): Boolean {
        for (id in ids) {
            val found = root.findAccessibilityNodeInfosByViewId(id)
            if (!found.isNullOrEmpty()) return true
        }
        return false
    }

    private fun bounceBack() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastBackAtMs < BACK_DEBOUNCE_MS) return
        lastBackAtMs = now
        BlockerPrefs.incrementBlocked(this)
        performGlobalAction(GLOBAL_ACTION_BACK)
    }

    override fun onInterrupt() {
        // No persistent resources to release
    }
}
