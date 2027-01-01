// Native Android bridge for Capacitor plugin: UnreelBlocker
// Gracefully falls back to web state + simulator when not inside an APK.

export function getNativePlugin() {
  return window?.Capacitor?.Plugins?.UnreelBlocker || null;
}

export function isNativeAndroid() {
  return Boolean(getNativePlugin());
}

export async function getNativeStatus() {
  const plugin = getNativePlugin();
  if (!plugin) {
    return {
      isNative: false,
      accessibilityEnabled: false,
      batteryOptimized: true,
      blockedToday: null,
      blockedTotal: null
    };
  }
  try {
    const res = await plugin.getStatus();
    return { isNative: true, ...res };
  } catch {
    return { isNative: true, accessibilityEnabled: false, batteryOptimized: true };
  }
}

export async function syncBlockerRules(rules, isStudyingNow = false) {
  const plugin = getNativePlugin();
  if (!plugin) return { mode: 'web', synced: true };
  try {
    await plugin.updateRules({
      masterEnabled: Boolean(rules.masterEnabled),
      blockInstagramReels: Boolean(rules.blockInstagramReels),
      allowDmReels: Boolean(rules.allowDmReels),
      blockExploreGrid: Boolean(rules.blockExploreGrid),
      blockYoutubeShorts: Boolean(rules.blockYoutubeShorts),
      strictDuringStudy: Boolean(rules.strictDuringStudy),
      isStudyingNow: Boolean(isStudyingNow),
      scheduleEnabled: Boolean(rules.scheduleEnabled),
      scheduleStart: rules.scheduleStart || '08:00',
      scheduleEnd: rules.scheduleEnd || '23:00',
      scheduleDays: rules.scheduleDays || [0, 1, 2, 3, 4, 5, 6]
    });
    return { mode: 'native', synced: true };
  } catch {
    return { mode: 'native', synced: false };
  }
}

export async function openAccessibilitySettings() {
  const plugin = getNativePlugin();
  if (!plugin) return false;
  await plugin.openAccessibilitySettings();
  return true;
}

export async function openBatterySettings() {
  const plugin = getNativePlugin();
  if (!plugin) return false;
  await plugin.openBatterySettings();
  return true;
}

export async function setTimerNotification(active, label, endAtMs = 0, isStopwatch = false) {
  const plugin = getNativePlugin();
  if (!plugin) return false;
  try {
    await plugin.setTimerNotification({ active, label, endAtMs, isStopwatch });
    return true;
  } catch {
    return false;
  }
}

export async function pullNativeStats() {
  const plugin = getNativePlugin();
  if (!plugin) return null;
  try {
    return await plugin.getBlockedStats();
  } catch {
    return null;
  }
}
