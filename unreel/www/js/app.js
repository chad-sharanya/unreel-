import { store } from './store.js';
import { icon, hydrateIcons } from './icons.js';
import { sound } from './sound.js';
import { supabaseSync } from './supabase-client.js';
import {
  getNativeStatus,
  syncBlockerRules,
  setTimerNotification,
  pullNativeStats
} from './native/blocker-bridge.js';
import { renderFocus, patchFocusTick } from './views/focus.js';
import { renderBlocker } from './views/blocker.js';
import { renderGroups, patchLivePeerTimers } from './views/groups.js';
import { renderStats } from './views/stats.js';

const ROUTES = ['focus', 'blocker', 'groups', 'stats'];
let tickHandle = null;
let peerTickHandle = null;

const mainView = document.getElementById('mainView');
const desktopNav = document.getElementById('desktopNav');
const desktopPill = document.getElementById('desktopNavPill');
const mobilePill = document.getElementById('mobileNavPill');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalCard = document.getElementById('modalCard');
const toastStack = document.getElementById('toastStack');

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastStack.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function openModal(html, wide = false) {
  modalCard.className = wide ? 'modal-card wide' : 'modal-card';
  modalCard.innerHTML = html;
  modalBackdrop.classList.remove('hidden');
  hydrateIcons(modalCard);
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  modalCard.innerHTML = '';
}

modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modalBackdrop.classList.contains('hidden')) closeModal();
});

// Timestamp-accurate timer loop (resumes cleanly after lock / tab hide)
function startTickLoop() {
  if (tickHandle) return;
  tickHandle = setInterval(() => {
    const t = store.state.timer;
    if (!t.running) return;

    if (store.runtime.route === 'focus') patchFocusTick();
    updateHeaderChrome();

    if (t.mode !== 'stopwatch' && store.getRemainingSec() <= 0) {
      completeSession();
    }
  }, 1000);
}

function completeSession() {
  const t = store.state.timer;
  const elapsedMin = Math.max(1, Math.round(store.getElapsedSec() / 60));
  store.resetTimerState();
  setTimerNotification(false, '', 0, false);
  sound.chime('complete');

  if (t.phase === 'focus' || t.mode === 'countdown') {
    store.logSession(elapsedMin);
    toast(`Logged ${elapsedMin}m focus session`);
    if (t.mode === 'pomodoro') {
      t.phase = 'break';
      if (t.autoStartBreak) {
        store.startTimer();
        setTimerNotification(true, 'Break', t.endAtMs, false);
      }
    }
  } else {
    toast('Break finished');
    t.phase = 'focus';
  }
  syncBlockerRules(store.state.blocker, t.running && t.phase === 'focus');
  store.emit('timer-complete');
}

function startPeerLoop() {
  if (peerTickHandle) return;
  peerTickHandle = setInterval(() => {
    if (store.runtime.route === 'groups') patchLivePeerTimers();
  }, 1000);
}

function positionNavPills() {
  const route = store.runtime.route;
  const btn = desktopNav.querySelector(`[data-route="${route}"]`);
  if (btn && desktopPill) {
    desktopPill.style.width = `${btn.offsetWidth}px`;
    desktopPill.style.transform = `translateX(${btn.offsetLeft - 3}px)`;
  }
  const idx = Math.max(0, ROUTES.indexOf(route));
  if (mobilePill) mobilePill.style.transform = `translateX(${idx * 100}%)`;
}

function updateHeaderChrome() {
  const rt = store.runtime;
  const t = store.state.timer;
  const b = store.state.blocker;

  document.querySelectorAll('[data-route]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-route') === rt.route)
  );
  positionNavPills();

  const miniChip = document.getElementById('miniTimerChip');
  const miniText = document.getElementById('miniTimerText');
  if (t.running && rt.route !== 'focus') {
    miniChip.classList.remove('hidden');
    miniText.textContent = store.formatClock(store.getDisplaySec());
  } else {
    miniChip.classList.add('hidden');
  }

  const shieldChip = document.getElementById('headerShieldChip');
  const shieldLabel = document.getElementById('headerShieldLabel');
  const strictNow = t.running && t.phase === 'focus' && b.strictDuringStudy;
  shieldChip.classList.toggle('off', !b.masterEnabled);
  shieldChip.classList.toggle('strict', Boolean(b.masterEnabled && strictNow));
  shieldLabel.textContent = !b.masterEnabled ? 'Shield off' : strictNow ? 'Strict lock' : 'Shield on';

  document.getElementById('headerAvatar').textContent = (store.state.profile.name || 'Y')[0].toUpperCase();
  document.getElementById('themeIcon').innerHTML = store.state.theme === 'dark' ? icon('sun') : icon('moon');
}

function applyTheme(theme) {
  store.state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E0E10' : '#FAFAFA');
  store.save();
  updateHeaderChrome();
}

const actions = {
  toast,
  navigate(route) {
    if (!ROUTES.includes(route)) return;
    store.runtime.route = route;
    renderCurrentView();
    updateHeaderChrome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  toggleTimer() {
    const t = store.state.timer;
    if (t.running) {
      store.pauseTimer();
      setTimerNotification(false, '', 0, false);
    } else {
      store.startTimer();
      const subj = store.getSubject(t.selectedSubjectId).name;
      setTimerNotification(true, t.phase === 'break' ? 'Break' : subj, t.endAtMs, t.mode === 'stopwatch');
    }
    syncBlockerRules(store.state.blocker, t.running && t.phase === 'focus');
    store.emit('timer-toggle');
  },
  resetTimer() {
    store.resetTimerState();
    setTimerNotification(false, '', 0, false);
    syncBlockerRules(store.state.blocker, false);
    store.emit('timer-reset');
  },
  finishTimerEarly() {
    const mins = Math.max(1, Math.round(store.getElapsedSec() / 60));
    store.resetTimerState();
    setTimerNotification(false, '', 0, false);
    syncBlockerRules(store.state.blocker, false);
    store.logSession(mins);
    sound.chime('complete');
    toast(`Saved ${mins}m session`);
    store.emit('timer-finish');
  },
  setTimerMode(mode) {
    store.resetTimerState();
    setTimerNotification(false, '', 0, false);
    store.state.timer.mode = mode;
    store.state.timer.phase = 'focus';
    store.emit('timer-mode');
  },
  setTimerPhase(phase) {
    store.resetTimerState();
    setTimerNotification(false, '', 0, false);
    store.state.timer.phase = phase;
    store.emit('timer-phase');
  },
  setFocusDuration(min) {
    store.resetTimerState();
    setTimerNotification(false, '', 0, false);
    store.state.timer.focusDurationMin = min;
    store.emit('timer-dur');
  },
  openGoalModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Daily goal</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <form class="form-stack" id="goalForm">
        <div>
          <label class="label" for="goalMin">Target minutes per day</label>
          <input class="input mono" id="goalMin" type="number" min="15" max="720" step="15" value="${store.state.profile.dailyGoalMin}" />
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="mCancel">Cancel</button>
          <button class="btn btn-primary btn-sm" type="submit">Save</button>
        </div>
      </form>
    `);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mCancel').onclick = closeModal;
    modalCard.querySelector('#goalForm').onsubmit = (e) => {
      e.preventDefault();
      store.state.profile.dailyGoalMin = Math.max(15, Math.min(720, Number(modalCard.querySelector('#goalMin').value) || 180));
      closeModal();
      toast('Goal updated');
      store.emit('goal');
    };
  },
  openProfileModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Profile</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <form class="form-stack" id="profForm">
        <div>
          <label class="label" for="profName">Display name</label>
          <input class="input" id="profName" type="text" maxlength="20" value="${esc(store.state.profile.name)}" required />
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="mCancel">Cancel</button>
          <button class="btn btn-primary btn-sm" type="submit">Save</button>
        </div>
      </form>
    `);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mCancel').onclick = closeModal;
    modalCard.querySelector('#profForm').onsubmit = (e) => {
      e.preventDefault();
      store.state.profile.name = modalCard.querySelector('#profName').value.trim() || 'You';
      closeModal();
      toast('Profile updated');
      store.emit('profile');
    };
  },
  openSyncModal() {
    const s = store.state.sync;
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Cloud sync (Supabase)</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <form class="form-stack" id="syncForm">
        <p style="font-size:12.5px; color:var(--text-2); line-height:1.5;">
          Optional. Run <code>supabase/schema.sql</code> in a free Supabase project and paste your keys here to sync real study groups across phones.
        </p>
        <div>
          <label class="label" for="sbUrl">Project URL</label>
          <input class="input mono" id="sbUrl" type="url" placeholder="https://xxxx.supabase.co" value="${esc(s.url)}" />
        </div>
        <div>
          <label class="label" for="sbKey">Anon public key</label>
          <input class="input mono" id="sbKey" type="text" placeholder="eyJhbGci..." value="${esc(s.anonKey)}" />
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between;">
          <span class="row-title" style="font-size:12.5px;">Enable live sync</span>
          <label class="switch">
            <input type="checkbox" id="sbEnabled" ${s.enabled ? 'checked' : ''} />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="mTest">Test</button>
          <button class="btn btn-primary btn-sm" type="submit">Save</button>
        </div>
      </form>
    `);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mTest').onclick = async () => {
      const url = modalCard.querySelector('#sbUrl').value.trim();
      const anonKey = modalCard.querySelector('#sbKey').value.trim();
      supabaseSync.configure({ url, anonKey });
      try {
        await supabaseSync.testConnection();
        toast('Connection OK');
      } catch (err) {
        toast(`Failed: ${err.message.slice(0, 48)}`);
      }
    };
    modalCard.querySelector('#syncForm').onsubmit = async (e) => {
      e.preventDefault();
      s.url = modalCard.querySelector('#sbUrl').value.trim();
      s.anonKey = modalCard.querySelector('#sbKey').value.trim();
      s.enabled = modalCard.querySelector('#sbEnabled').checked && Boolean(s.url && s.anonKey);
      supabaseSync.configure(s);
      closeModal();
      store.emit('sync-update');
      if (s.enabled) {
        const ok = await store.syncActiveGroup();
        toast(ok ? 'Synced with Supabase' : 'Saved — check schema/keys');
      } else {
        toast('Using local storage');
      }
    };
  },
  openCreateGroupModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">New group</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <form class="form-stack" id="createGrpForm">
        <div>
          <label class="label" for="grpName">Name</label>
          <input class="input" id="grpName" type="text" maxlength="28" placeholder="Morning Study" required />
        </div>
        <div>
          <label class="label" for="grpDesc">Description</label>
          <input class="input" id="grpDesc" type="text" maxlength="64" placeholder="Daily 3h target, no Reels." />
        </div>
        <div>
          <label class="label" for="grpGoal">Weekly goal (hours)</label>
          <input class="input mono" id="grpGoal" type="number" min="5" max="300" value="40" />
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="mCancel">Cancel</button>
          <button class="btn btn-primary btn-sm" type="submit">Create</button>
        </div>
      </form>
    `);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mCancel').onclick = closeModal;
    modalCard.querySelector('#createGrpForm').onsubmit = (e) => {
      e.preventDefault();
      const name = modalCard.querySelector('#grpName').value.trim();
      const desc = modalCard.querySelector('#grpDesc').value.trim() || 'Shared weekly focus goal.';
      const hrs = Math.max(5, Number(modalCard.querySelector('#grpGoal').value) || 40);
      const code = `${name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'U')}-${Math.floor(100 + Math.random() * 899)}`;
      store.state.groups.push({
        id: `grp-${Date.now()}`,
        name,
        code,
        description: desc,
        challengeGoalMin: hrs * 60,
        members: [],
        feed: [{ id: `f-${Date.now()}`, actor: store.state.profile.name, text: `created ${name}`, ts: Date.now() }]
      });
      store.state.activeGroupId = store.state.groups[store.state.groups.length - 1].id;
      closeModal();
      store.syncActiveGroup();
      toast(`Created · code ${code}`);
      store.emit('group-created');
    };
  },
  openJoinGroupModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Join group</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <form class="form-stack" id="joinGrpForm">
        <div>
          <label class="label" for="joinCode">Invite code</label>
          <input class="input mono" id="joinCode" type="text" placeholder="OWL-492" required style="text-transform:uppercase;" />
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="mCancel">Cancel</button>
          <button class="btn btn-primary btn-sm" type="submit">Join</button>
        </div>
      </form>
    `);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mCancel').onclick = closeModal;
    modalCard.querySelector('#joinGrpForm').onsubmit = async (e) => {
      e.preventDefault();
      const raw = modalCard.querySelector('#joinCode').value.trim().toUpperCase();
      const existing = store.state.groups.find((g) => g.code.toUpperCase() === raw);
      if (existing) {
        store.state.activeGroupId = existing.id;
        closeModal();
        toast(`Switched to ${existing.name}`);
        store.emit('group-joined');
        return;
      }
      store.state.groups.push({
        id: `grp-${Date.now()}`,
        name: `Group ${raw}`,
        code: raw,
        description: 'Joined via invite code.',
        challengeGoalMin: 3000,
        members: [],
        feed: [{ id: `f-${Date.now()}`, actor: store.state.profile.name, text: `joined via ${raw}`, ts: Date.now() }]
      });
      store.state.activeGroupId = store.state.groups[store.state.groups.length - 1].id;
      closeModal();
      await store.syncActiveGroup();
      toast(`Joined ${raw}`);
      store.emit('group-joined');
    };
  },
  openAndroidModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Android APK setup</h3>
        <button class="icon-btn" id="mClose" type="button">${icon('close')}</button>
      </div>
      <p style="font-size:12.5px; color:var(--text-2); line-height:1.55; margin-bottom:12px;">
        The native Kotlin <code>ReelsBlockerService</code>, <code>StudyTimerService</code> foreground timer, Capacitor plugin, and GitHub Actions APK workflow are already included inside this project folder.
      </p>
      <pre class="code-box"># Build locally (needs Node.js + Android Studio)
npm install
npx cap sync android
npx cap open android

# Or push to GitHub — Actions builds app-debug.apk automatically:
# .github/workflows/build-apk.yml</pre>
      <div style="font-size:12px; color:var(--text-3); margin-top:12px; line-height:1.5;">
        Key files: <code>android/.../ReelsBlockerService.kt</code>, <code>UnreelBlockerPlugin.kt</code>, <code>StudyTimerService.kt</code>, and <code>capacitor.config.json</code>.
      </div>
      <div class="form-actions" style="margin-top:14px;">
        <button class="btn btn-primary btn-sm" id="mDone" type="button">Done</button>
      </div>
    `, true);
    modalCard.querySelector('#mClose').onclick = closeModal;
    modalCard.querySelector('#mDone').onclick = closeModal;
  }
};

function renderCurrentView() {
  const route = store.runtime.route;
  if (route === 'focus') renderFocus(mainView, actions);
  else if (route === 'blocker') renderBlocker(mainView, actions);
  else if (route === 'groups') renderGroups(mainView, actions);
  else if (route === 'stats') renderStats(mainView, actions);
}

// Refresh native Android state when returning to foreground
async function refreshNativeStatus() {
  const ns = await getNativeStatus();
  store.runtime.nativeStatus = ns;
  if (ns.isNative) {
    const stats = await pullNativeStats();
    if (stats && typeof stats.blockedToday === 'number') {
      store.state.blocker.blockedToday = stats.blockedToday;
      store.state.blocker.blockedTotal = Math.max(store.state.blocker.blockedTotal, stats.blockedTotal || 0);
    }
    syncBlockerRules(store.state.blocker, store.state.timer.running && store.state.timer.phase === 'focus');
  }
  updateHeaderChrome();
  if (store.runtime.route === 'blocker') renderCurrentView();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (store.state.timer.running && store.state.timer.mode !== 'stopwatch' && store.getRemainingSec() <= 0) {
      completeSession();
    } else if (store.runtime.route === 'focus') {
      patchFocusTick();
    }
    refreshNativeStatus();
  }
});

store.subscribe(() => {
  renderCurrentView();
  updateHeaderChrome();
});

hydrateIcons(document);
applyTheme(store.state.theme);

document.querySelectorAll('[data-route]').forEach((btn) =>
  btn.addEventListener('click', () => actions.navigate(btn.getAttribute('data-route')))
);
document.getElementById('brandHome').addEventListener('click', () => actions.navigate('focus'));
document.getElementById('miniTimerChip').addEventListener('click', () => actions.navigate('focus'));
document.getElementById('headerShieldChip').addEventListener('click', () => actions.navigate('blocker'));
document.getElementById('syncBtn').addEventListener('click', () => actions.openSyncModal());
document.getElementById('profileBtn').addEventListener('click', () => actions.openProfileModal());
document.getElementById('themeToggle').addEventListener('click', () =>
  applyTheme(store.state.theme === 'dark' ? 'light' : 'dark')
);
window.addEventListener('resize', positionNavPills);

renderCurrentView();
updateHeaderChrome();
requestAnimationFrame(positionNavPills);
document.fonts?.ready?.then(positionNavPills);
startTickLoop();
startPeerLoop();
refreshNativeStatus();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

function esc(s) {
  return String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
