// Local-first state store with timestamp-accurate timer persistence & optional Supabase sync.
import { supabaseSync } from './supabase-client.js';

const STORAGE_KEY = 'unreel_state_v2';

const SUBJECTS = [
  { id: 'math', name: 'Maths' },
  { id: 'cs', name: 'Coding' },
  { id: 'physics', name: 'Physics' },
  { id: 'reading', name: 'Reading' },
  { id: 'deep', name: 'Deep Work' }
];

function todayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeDeviceMemberId() {
  return `u-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function buildSeedState() {
  const seedSessions = [
    { id: 's1', subjectId: 'cs', task: 'Graph algorithms', durationMin: 50, date: todayKey(0), ts: Date.now() - 1000 * 60 * 95 },
    { id: 's2', subjectId: 'math', task: 'Linear algebra set', durationMin: 25, date: todayKey(0), ts: Date.now() - 1000 * 60 * 240 },
    { id: 's3', subjectId: 'physics', task: 'Optics practice', durationMin: 45, date: todayKey(-1), ts: Date.now() - 1000 * 60 * 60 * 22 },
    { id: 's4', subjectId: 'cs', task: 'Systems notes', durationMin: 60, date: todayKey(-1), ts: Date.now() - 1000 * 60 * 60 * 26 },
    { id: 's5', subjectId: 'reading', task: 'Chapter 4 summary', durationMin: 30, date: todayKey(-2), ts: Date.now() - 1000 * 60 * 60 * 50 },
    { id: 's6', subjectId: 'math', task: 'Calculus drill', durationMin: 75, date: todayKey(-2), ts: Date.now() - 1000 * 60 * 60 * 53 },
    { id: 's7', subjectId: 'deep', task: 'Mock review', durationMin: 55, date: todayKey(-3), ts: Date.now() - 1000 * 60 * 60 * 74 },
    { id: 's8', subjectId: 'cs', task: 'API lab build', durationMin: 90, date: todayKey(-4), ts: Date.now() - 1000 * 60 * 60 * 98 },
    { id: 's9', subjectId: 'physics', task: 'Thermo revision', durationMin: 40, date: todayKey(-5), ts: Date.now() - 1000 * 60 * 60 * 124 },
    { id: 's10', subjectId: 'math', task: 'Probability set', durationMin: 65, date: todayKey(-6), ts: Date.now() - 1000 * 60 * 60 * 148 }
  ];

  const extra = [
    [-7, 45, 'cs'], [-8, 80, 'math'], [-9, 25, 'reading'], [-10, 110, 'deep'],
    [-12, 60, 'physics'], [-13, 50, 'cs'], [-14, 95, 'math'], [-15, 35, 'reading'],
    [-16, 70, 'cs'], [-17, 40, 'physics'], [-18, 120, 'deep'], [-20, 55, 'math'],
    [-21, 60, 'cs'], [-22, 30, 'reading'], [-23, 85, 'math'], [-24, 50, 'physics'],
    [-25, 45, 'cs'], [-26, 100, 'deep'], [-27, 25, 'reading']
  ];
  extra.forEach(([offset, min, subj], i) => {
    seedSessions.push({
      id: `eh-${i}`,
      subjectId: subj,
      task: 'Focus block',
      durationMin: min,
      date: todayKey(offset),
      ts: Date.now() + offset * 86400000
    });
  });

  return {
    theme: 'dark',
    memberId: makeDeviceMemberId(),
    profile: {
      name: 'You',
      dailyGoalMin: 180
    },
    sync: {
      enabled: false,
      url: '',
      anonKey: '',
      lastSyncedAt: 0
    },
    subjects: SUBJECTS,
    timer: {
      mode: 'pomodoro',        // pomodoro | countdown | stopwatch
      phase: 'focus',          // focus | break
      selectedSubjectId: 'cs',
      task: 'Algorithms',
      focusDurationMin: 25,
      breakDurationMin: 5,
      strictMode: true,
      autoStartBreak: false,
      ambientSound: 'off',
      ambientVolume: 0.35,
      // Persisted timestamp-accurate runtime state (survives tab close / lock)
      running: false,
      startedAtMs: 0,
      endAtMs: 0,
      accumulatedSec: 0
    },
    blocker: {
      masterEnabled: true,
      blockInstagramReels: true,
      allowDmReels: true,
      keepHomeAndStories: true,
      blockExploreGrid: false,
      blockYoutubeShorts: true,
      strictDuringStudy: true,
      redirectTarget: 'dms',   // dms | home | unreel
      dailyReelQuota: 3,
      reelsUsedToday: 0,
      quotaEnabled: false,
      scheduleEnabled: true,
      scheduleStart: '08:00',
      scheduleEnd: '23:00',
      scheduleDays: [1, 2, 3, 4, 5, 6, 0],
      blockedToday: 11,
      blockedTotal: 148,
      minutesSavedPerBlock: 6,
      lastResetDate: todayKey(0),
      blockLog: [
        { id: 'bl1', surface: 'Instagram Reels', action: 'Sent back to DMs', ts: Date.now() - 1000 * 60 * 18 },
        { id: 'bl2', surface: 'Instagram Reels', action: 'Sent back to DMs', ts: Date.now() - 1000 * 60 * 62 },
        { id: 'bl3', surface: 'YouTube Shorts', action: 'Blocked feed', ts: Date.now() - 1000 * 60 * 140 }
      ]
    },
    sessions: seedSessions,
    activeGroupId: 'grp-midnight',
    groups: [
      {
        id: 'grp-midnight',
        name: 'Night Owls',
        code: 'OWL-492',
        description: 'No Reels after 8 PM. 3h daily target.',
        challengeGoalMin: 3600,
        members: [
          { id: 'm-aarav', name: 'Aarav', status: 'studying', subject: 'DSA', startedAtMs: Date.now() - 1842 * 1000, todayMin: 145, weekMin: 890, allMin: 4210, streak: 14, reelsBlocked: 19, cheers: 8 },
          { id: 'm-meera', name: 'Meera', status: 'studying', subject: 'Physics', startedAtMs: Date.now() - 915 * 1000, todayMin: 120, weekMin: 760, allMin: 3890, streak: 9, reelsBlocked: 12, cheers: 6 },
          { id: 'm-kabir', name: 'Kabir', status: 'break', subject: 'Break', startedAtMs: 0, todayMin: 60, weekMin: 540, allMin: 2940, streak: 5, reelsBlocked: 7, cheers: 3 },
          { id: 'm-zoya', name: 'Zoya', status: 'idle', subject: '', startedAtMs: 0, todayMin: 45, weekMin: 420, allMin: 2150, streak: 4, reelsBlocked: 9, cheers: 2 }
        ],
        feed: [
          { id: 'f1', actor: 'Aarav', text: 'finished a 50m DSA block', ts: Date.now() - 1000 * 60 * 14 },
          { id: 'f2', actor: 'Meera', text: 'blocked 12 Reels today', ts: Date.now() - 1000 * 60 * 48 },
          { id: 'f3', actor: 'Kabir', text: 'joined the room', ts: Date.now() - 1000 * 60 * 95 }
        ]
      },
      {
        id: 'grp-finals',
        name: 'Finals Prep',
        code: 'FIN-208',
        description: 'Weekly leaderboard sprint.',
        challengeGoalMin: 2400,
        members: [
          { id: 'm-rohan', name: 'Rohan', status: 'studying', subject: 'Calculus', startedAtMs: Date.now() - 2410 * 1000, todayMin: 165, weekMin: 980, allMin: 5120, streak: 18, reelsBlocked: 24, cheers: 11 },
          { id: 'm-ananya', name: 'Ananya', status: 'studying', subject: 'Chemistry', startedAtMs: Date.now() - 630 * 1000, todayMin: 90, weekMin: 615, allMin: 3420, streak: 7, reelsBlocked: 15, cheers: 5 },
          { id: 'm-dev', name: 'Dev', status: 'idle', subject: '', startedAtMs: 0, todayMin: 30, weekMin: 380, allMin: 1920, streak: 2, reelsBlocked: 6, cheers: 2 }
        ],
        feed: [
          { id: 'f4', actor: 'Rohan', text: 'reached an 18-day streak', ts: Date.now() - 1000 * 60 * 28 },
          { id: 'f5', actor: 'Ananya', text: 'started a 45m Chemistry block', ts: Date.now() - 1000 * 60 * 11 }
        ]
      }
    ]
  };
}

class Store {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
    this.runtime = {
      route: 'focus',
      simTab: 'home',
      simShieldVisible: false,
      simShieldReason: 'reels',
      leaderboardPeriod: 'week',
      nativeStatus: {
        isNative: false,
        accessibilityEnabled: false,
        batteryOptimized: true
      }
    };
    if (this.state.sync?.url && this.state.sync?.anonKey) {
      supabaseSync.configure(this.state.sync);
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('unreel_state_v1');
      if (!raw) return buildSeedState();
      const parsed = JSON.parse(raw);
      const seed = buildSeedState();
      const merged = {
        ...seed,
        ...parsed,
        profile: { ...seed.profile, ...(parsed.profile || {}) },
        sync: { ...seed.sync, ...(parsed.sync || {}) },
        timer: { ...seed.timer, ...(parsed.timer || {}) },
        blocker: { ...seed.blocker, ...(parsed.blocker || {}) }
      };
      const tk = todayKey(0);
      if (merged.blocker.lastResetDate !== tk) {
        merged.blocker.blockedToday = 0;
        merged.blocker.reelsUsedToday = 0;
        merged.blocker.lastResetDate = tk;
      }
      // Migrate v1 group members (liveSec -> startedAtMs)
      if (Array.isArray(merged.groups)) {
        merged.groups.forEach((g) => {
          if (Array.isArray(g.members)) {
            g.members.forEach((m) => {
              if (m.status === 'studying' && !m.startedAtMs) {
                const seedSec = m.liveSec || 900;
                m.startedAtMs = Date.now() - seedSec * 1000;
              }
            });
          }
        });
      }
      return merged;
    } catch {
      return buildSeedState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = 'change') {
    this.save();
    this.listeners.forEach((fn) => fn(this.state, this.runtime, event));
  }

  // ---- Timestamp-Accurate Timer Helpers ----
  getTimerTargetSec() {
    const t = this.state.timer;
    if (t.mode === 'stopwatch') return 3600;
    return (t.phase === 'break' ? t.breakDurationMin : t.focusDurationMin) * 60;
  }

  getElapsedSec() {
    const t = this.state.timer;
    if (!t.running || !t.startedAtMs) return t.accumulatedSec || 0;
    return (t.accumulatedSec || 0) + Math.max(0, Math.floor((Date.now() - t.startedAtMs) / 1000));
  }

  getRemainingSec() {
    const t = this.state.timer;
    if (t.mode === 'stopwatch') return 0;
    const target = this.getTimerTargetSec();
    if (t.running && t.endAtMs) {
      return Math.max(0, Math.ceil((t.endAtMs - Date.now()) / 1000));
    }
    return Math.max(0, target - (t.accumulatedSec || 0));
  }

  getDisplaySec() {
    return this.state.timer.mode === 'stopwatch' ? this.getElapsedSec() : this.getRemainingSec();
  }

  startTimer() {
    const t = this.state.timer;
    if (t.running) return;
    const now = Date.now();
    t.running = true;
    t.startedAtMs = now;
    if (t.mode !== 'stopwatch') {
      const rem = Math.max(1, this.getTimerTargetSec() - (t.accumulatedSec || 0));
      t.endAtMs = now + rem * 1000;
    } else {
      t.endAtMs = 0;
    }
    this.save();
  }

  pauseTimer() {
    const t = this.state.timer;
    if (!t.running) return;
    t.accumulatedSec = this.getElapsedSec();
    t.running = false;
    t.startedAtMs = 0;
    t.endAtMs = 0;
    this.save();
  }

  resetTimerState() {
    const t = this.state.timer;
    t.running = false;
    t.startedAtMs = 0;
    t.endAtMs = 0;
    t.accumulatedSec = 0;
    this.save();
  }

  // ---- Stats & Groups ----
  getTodayKey(offset = 0) { return todayKey(offset); }
  getSubject(id) { return this.state.subjects.find((s) => s.id === id) || this.state.subjects[0]; }
  getTodayMinutes() {
    const tk = todayKey(0);
    return this.state.sessions.filter((s) => s.date === tk).reduce((a, b) => a + b.durationMin, 0);
  }
  getWeekMinutes() {
    const keys = new Set(Array.from({ length: 7 }, (_, i) => todayKey(-i)));
    return this.state.sessions.filter((s) => keys.has(s.date)).reduce((a, b) => a + b.durationMin, 0);
  }
  getAllMinutes() {
    return this.state.sessions.reduce((a, b) => a + b.durationMin, 0);
  }
  getStreakDays() {
    const days = new Set(this.state.sessions.map((s) => s.date));
    let streak = 0;
    let offset = 0;
    if (!days.has(todayKey(0)) && days.has(todayKey(-1))) offset = -1;
    while (days.has(todayKey(offset))) { streak++; offset--; }
    return streak;
  }
  getActiveGroup() {
    return this.state.groups.find((g) => g.id === this.state.activeGroupId) || this.state.groups[0];
  }

  isScheduleActive() {
    const b = this.state.blocker;
    if (!b.scheduleEnabled) return true;
    const now = new Date();
    if (!b.scheduleDays.includes(now.getDay())) return false;
    const cur = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = b.scheduleStart.split(':').map(Number);
    const [eh, em] = b.scheduleEnd.split(':').map(Number);
    const s = sh * 60 + sm;
    const e = eh * 60 + em;
    return s <= e ? (cur >= s && cur <= e) : (cur >= s || cur <= e);
  }

  shouldBlockReelsNow() {
    const b = this.state.blocker;
    if (!b.masterEnabled || !b.blockInstagramReels) return false;
    if (this.state.timer.running && this.state.timer.phase === 'focus' && b.strictDuringStudy) return true;
    return this.isScheduleActive();
  }

  logSession(durationMin) {
    const min = Math.max(1, Math.round(durationMin));
    const subj = this.getSubject(this.state.timer.selectedSubjectId);
    const entry = {
      id: `s-${Date.now()}`,
      subjectId: subj.id,
      task: this.state.timer.task?.trim() || `${subj.name} session`,
      durationMin: min,
      date: todayKey(0),
      ts: Date.now()
    };
    this.state.sessions.unshift(entry);

    const g = this.getActiveGroup();
    if (g) {
      g.feed.unshift({
        id: `f-${Date.now()}`,
        actor: this.state.profile.name,
        text: `completed ${min}m of ${subj.name}`,
        ts: Date.now()
      });
      g.feed = g.feed.slice(0, 12);
    }

    if (this.state.sync.enabled && supabaseSync.isConfigured()) {
      supabaseSync.pushSession({
        memberId: this.state.memberId,
        displayName: this.state.profile.name,
        subjectName: subj.name,
        durationMin: min,
        task: entry.task,
        studiedDate: entry.date
      }).catch(() => {});
    }

    this.emit('session-logged');
    return entry;
  }

  recordBlock(surface = 'Instagram Reels', action = 'Sent back to DMs') {
    this.state.blocker.blockedToday += 1;
    this.state.blocker.blockedTotal += 1;
    this.state.blocker.blockLog.unshift({ id: `bl-${Date.now()}`, surface, action, ts: Date.now() });
    this.state.blocker.blockLog = this.state.blocker.blockLog.slice(0, 10);
    this.emit('block-recorded');
  }

  async syncActiveGroup() {
    if (!this.state.sync.enabled || !supabaseSync.isConfigured()) return false;
    const g = this.getActiveGroup();
    if (!g) return false;
    try {
      await supabaseSync.upsertGroup(g);
      const t = this.state.timer;
      const studying = t.running && t.phase === 'focus';
      await supabaseSync.upsertPresence({
        memberId: this.state.memberId,
        groupCode: g.code,
        displayName: this.state.profile.name,
        status: studying ? 'studying' : t.running ? 'break' : 'idle',
        subjectName: this.getSubject(t.selectedSubjectId).name,
        startedAtMs: studying ? t.startedAtMs : 0,
        todayMin: this.getTodayMinutes(),
        weekMin: this.getWeekMinutes(),
        streak: this.getStreakDays(),
        reelsBlocked: this.state.blocker.blockedToday
      });
      const rows = await supabaseSync.fetchGroupMembers(g.code);
      if (Array.isArray(rows) && rows.length > 0) {
        g.members = rows
          .filter((r) => r.member_id !== this.state.memberId)
          .map((r) => ({
            id: r.member_id,
            name: r.display_name,
            status: r.status,
            subject: r.subject_name || '',
            startedAtMs: Number(r.started_at_ms || 0),
            todayMin: r.today_min || 0,
            weekMin: r.week_min || 0,
            allMin: r.all_min || r.week_min || 0,
            streak: r.streak_days || 0,
            reelsBlocked: r.reels_blocked || 0,
            cheers: r.cheers || 0
          }));
      }
      this.state.sync.lastSyncedAt = Date.now();
      this.emit('cloud-synced');
      return true;
    } catch {
      return false;
    }
  }

  formatDuration(min) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  formatClock(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(sec).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  timeAgo(ts) {
    const diff = Math.floor((Date.now() - ts) / 60000);
    if (diff < 1) return 'now';
    if (diff < 60) return `${diff}m`;
    const h = Math.floor(diff / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  }
}

export const store = new Store();
