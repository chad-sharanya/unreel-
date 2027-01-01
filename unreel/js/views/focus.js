import { store } from '../store.js';
import { icon } from '../icons.js';
import { sound } from '../sound.js';

const R = 122;
const CIRC = 2 * Math.PI * R;

export function getRingOffset() {
  const target = store.getTimerTargetSec();
  let progress = 0;
  if (store.state.timer.mode === 'stopwatch') {
    progress = (store.getElapsedSec() % target) / target;
  } else {
    progress = target > 0 ? (target - store.getRemainingSec()) / target : 0;
  }
  progress = Math.max(0, Math.min(1, progress));
  return CIRC * (1 - progress);
}

export function renderFocus(container, actions) {
  const st = store.state;
  const t = st.timer;
  const isBreak = t.mode === 'pomodoro' && t.phase === 'break';
  const subj = store.getSubject(t.selectedSubjectId);
  const todayMin = store.getTodayMinutes();
  const goalPct = Math.min(100, Math.round((todayMin / Math.max(1, st.profile.dailyGoalMin)) * 100));
  const recentToday = st.sessions.filter((s) => s.date === store.getTodayKey(0)).slice(0, 5);
  const elapsed = store.getElapsedSec();

  const phaseText = t.mode === 'stopwatch'
    ? (t.running ? 'focusing' : 'stopwatch')
    : isBreak
      ? 'break'
      : (t.running ? 'focusing' : 'ready');

  const presets = t.mode === 'pomodoro' ? [15, 25, 45, 50, 60] : [10, 20, 30, 45, 90];

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <h1 class="page-title">Focus</h1>
        <div class="page-meta">
          <span>Today <strong>${store.formatDuration(todayMin)}</strong></span>
          <span>Streak <strong>${store.getStreakDays()}d</strong></span>
          <span>Blocked <strong>${st.blocker.blockedToday}</strong></span>
        </div>
      </div>

      <div class="focus-layout">
        <!-- Main Timer Stage -->
        <section class="panel timer-stage ${t.running ? 'is-running' : ''} ${isBreak ? 'is-break' : ''}">
          <div style="display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap;">
            <div class="tabs" role="tablist" aria-label="Mode">
              ${['pomodoro', 'countdown', 'stopwatch'].map((m) => `
                <button class="tab-btn ${t.mode === m ? 'active' : ''}" data-mode="${m}" type="button">
                  ${m === 'pomodoro' ? 'Pomodoro' : m === 'countdown' ? 'Timer' : 'Stopwatch'}
                </button>
              `).join('')}
            </div>

            ${t.mode === 'pomodoro' ? `
              <div class="tabs">
                <button class="tab-btn ${t.phase === 'focus' ? 'active' : ''}" data-phase="focus" type="button">Focus</button>
                <button class="tab-btn ${t.phase === 'break' ? 'active' : ''}" data-phase="break" type="button">Break</button>
              </div>
            ` : ''}
          </div>

          <div class="timer-ring-box">
            <svg class="timer-svg" viewBox="0 0 264 264">
              <circle class="ring-track" cx="132" cy="132" r="${R}" />
              <circle
                class="ring-progress"
                id="timerRingProgress"
                cx="132"
                cy="132"
                r="${R}"
                stroke-dasharray="${CIRC}"
                stroke-dashoffset="${getRingOffset()}"
              />
            </svg>
            <div class="timer-readout">
              <span class="timer-phase" id="timerPhaseText">${phaseText}</span>
              <span class="timer-digits" id="timerDisplay">${store.formatClock(store.getDisplaySec())}</span>
              <span class="timer-sub" id="timerTaskPreview">${esc(t.task || subj.name)}</span>
            </div>
          </div>

          <div class="chip-row">
            ${st.subjects.map((s) => `
              <button class="chip ${s.id === t.selectedSubjectId ? 'active' : ''}" data-subject="${s.id}" type="button">
                ${esc(s.name)}
              </button>
            `).join('')}
          </div>

          <div class="timer-controls">
            <button class="btn btn-secondary" id="timerResetBtn" type="button" aria-label="Reset">
              ${icon('reset')}
              <span>Reset</span>
            </button>

            <button class="btn btn-primary btn-lg" id="timerToggleBtn" type="button" style="min-width:136px;">
              ${t.running ? `${icon('pause')} <span>Pause</span>` : `${icon('play')} <span>${elapsed > 0 ? 'Resume' : 'Start'}</span>`}
            </button>

            <button class="btn btn-secondary" id="timerFinishBtn" type="button" ${elapsed < 30 ? 'disabled' : ''}>
              ${icon('check')}
              <span>Save</span>
            </button>
          </div>

          ${t.mode !== 'stopwatch' && t.phase === 'focus' ? `
            <div class="preset-row">
              ${presets.map((p) => `
                <button class="preset-btn ${t.focusDurationMin === p ? 'active' : ''}" data-preset="${p}" type="button">${p}m</button>
              `).join('')}
            </div>
          ` : ''}

          <div style="width:100%; max-width:280px; margin-top:20px;">
            <input class="input" id="timerTaskInput" type="text" placeholder="Task label" value="${esc(t.task)}" style="text-align:center;" />
          </div>
        </section>

        <!-- Minimal Right Column -->
        <aside class="focus-side">
          <div class="panel panel-pad">
            <div class="section-label" style="margin-bottom:6px;">
              <span>Daily goal</span>
              <button class="btn-ghost" id="editGoalBtn" type="button" style="font-size:11.5px; color:var(--text-2); padding:2px 4px;">Edit</button>
            </div>
            <div style="display:flex; align-items:baseline; justify-content:space-between;">
              <span class="mono" style="font-size:18px; font-weight:500;">${store.formatDuration(todayMin)}</span>
              <span style="font-size:12px; color:var(--text-3);">of ${store.formatDuration(st.profile.dailyGoalMin)} · ${goalPct}%</span>
            </div>
            <div class="progress-line">
              <div class="progress-line-fill" style="width:${goalPct}%;"></div>
            </div>
          </div>

          <div class="panel">
            <div class="row-list">
              <div class="row-item">
                <div>
                  <div class="row-title">Lock Reels during timer</div>
                  <div class="row-desc">Blocks Reels while a focus block runs</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="focusStrictToggle" ${t.strictMode ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Auto-start break</div>
                  <div class="row-desc">Begin rest after Pomodoro ends</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="focusAutoBreak" ${t.autoStartBreak ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item" style="flex-direction:column; align-items:stretch; gap:10px;">
                <div style="display:flex; justify-content:space-between;">
                  <span class="row-title">Ambient audio</span>
                  <span style="font-size:11.5px; color:var(--text-3);">${t.ambientSound === 'off' ? 'off' : t.ambientSound}</span>
                </div>
                <div class="sound-row">
                  ${[
                    { id: 'off', label: 'Off' },
                    { id: 'rain', label: 'Rain' },
                    { id: 'brown', label: 'Noise' },
                    { id: 'hum', label: 'Hum' }
                  ].map((s) => `
                    <button class="sound-btn ${t.ambientSound === s.id ? 'active' : ''}" data-sound="${s.id}" type="button">${s.label}</button>
                  `).join('')}
                </div>
                ${t.ambientSound !== 'off' ? `
                  <input class="range" id="ambientVol" type="range" min="0" max="1" step="0.05" value="${t.ambientVolume}" aria-label="Volume" />
                ` : ''}
              </div>
            </div>
          </div>

          <div class="panel panel-pad">
            <div class="section-label">
              <span>Today's sessions</span>
              <span>${recentToday.length}</span>
            </div>
            ${recentToday.length === 0 ? `
              <p style="font-size:12.5px; color:var(--text-3);">No sessions logged yet.</p>
            ` : `
              <div class="compact-log">
                ${recentToday.map((s) => {
                  const sInfo = store.getSubject(s.subjectId);
                  return `
                    <div class="log-row">
                      <div style="min-width:0;">
                        <div style="font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(s.task)}</div>
                        <div class="log-meta">${esc(sInfo.name)} · ${store.timeAgo(s.ts)}</div>
                      </div>
                      <span class="mono" style="font-size:12px; color:var(--text-2);">${s.durationMin}m</span>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </aside>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => actions.setTimerMode(b.getAttribute('data-mode')))
  );
  container.querySelectorAll('[data-phase]').forEach((b) =>
    b.addEventListener('click', () => actions.setTimerPhase(b.getAttribute('data-phase')))
  );
  container.querySelectorAll('[data-subject]').forEach((b) =>
    b.addEventListener('click', () => {
      st.timer.selectedSubjectId = b.getAttribute('data-subject');
      store.emit('subject');
    })
  );
  container.querySelectorAll('[data-preset]').forEach((b) =>
    b.addEventListener('click', () => actions.setFocusDuration(Number(b.getAttribute('data-preset'))))
  );

  container.querySelector('#timerToggleBtn')?.addEventListener('click', () => actions.toggleTimer());
  container.querySelector('#timerResetBtn')?.addEventListener('click', () => actions.resetTimer());
  container.querySelector('#timerFinishBtn')?.addEventListener('click', () => actions.finishTimerEarly());

  container.querySelector('#timerTaskInput')?.addEventListener('input', (e) => {
    st.timer.task = e.target.value;
    const prev = container.querySelector('#timerTaskPreview');
    if (prev) prev.textContent = e.target.value || store.getSubject(st.timer.selectedSubjectId).name;
    store.save();
  });

  container.querySelector('#focusStrictToggle')?.addEventListener('change', (e) => {
    st.timer.strictMode = e.target.checked;
    store.emit('strict');
    actions.toast(e.target.checked ? 'Reels locked during focus blocks' : 'Strict lock disabled');
  });

  container.querySelector('#focusAutoBreak')?.addEventListener('change', (e) => {
    st.timer.autoStartBreak = e.target.checked;
    store.save();
  });

  container.querySelectorAll('[data-sound]').forEach((b) =>
    b.addEventListener('click', () => {
      const mode = b.getAttribute('data-sound');
      st.timer.ambientSound = mode;
      sound.setVolume(st.timer.ambientVolume);
      sound.playAmbient(mode);
      store.emit('sound');
    })
  );

  container.querySelector('#ambientVol')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    st.timer.ambientVolume = v;
    sound.setVolume(v);
    store.save();
  });

  container.querySelector('#editGoalBtn')?.addEventListener('click', () => actions.openGoalModal());
}

export function patchFocusTick() {
  const display = document.getElementById('timerDisplay');
  const ring = document.getElementById('timerRingProgress');
  const finishBtn = document.getElementById('timerFinishBtn');
  if (display) display.textContent = store.formatClock(store.getDisplaySec());
  if (ring) ring.style.strokeDashoffset = String(getRingOffset());
  if (finishBtn) finishBtn.disabled = store.getElapsedSec() < 30;
}

function esc(s) {
  return String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
