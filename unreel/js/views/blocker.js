import { store } from '../store.js';
import { icon } from '../icons.js';
import { sound } from '../sound.js';
import {
  syncBlockerRules,
  openAccessibilitySettings,
  openBatterySettings
} from '../native/blocker-bridge.js';

const DAYS = [
  { d: 1, l: 'M' }, { d: 2, l: 'T' }, { d: 3, l: 'W' },
  { d: 4, l: 'T' }, { d: 5, l: 'F' }, { d: 6, l: 'S' }, { d: 0, l: 'S' }
];

export function renderBlocker(container, actions) {
  const b = store.state.blocker;
  const rt = store.runtime;
  const ns = rt.nativeStatus;
  const isBlockingNow = store.shouldBlockReelsNow();
  const savedMin = b.blockedToday * b.minutesSavedPerBlock;

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <h1 class="page-title">Blocker</h1>
        <div class="page-meta">
          <span class="tag ${isBlockingNow ? 'tag-danger' : ''}">${isBlockingNow ? 'Blocking Reels' : 'Paused'}</span>
          <button class="btn btn-secondary btn-sm" id="openBlueprintBtn" type="button">
            ${icon('code')}
            <span>Android setup</span>
          </button>
        </div>
      </div>

      ${ns.isNative ? `
        <div class="native-banner">
          <div>
            <div class="row-title">Android Accessibility Service</div>
            <div class="row-desc">
              ${ns.accessibilityEnabled
                ? 'Active — blocking Instagram Reels in real time.'
                : 'Required so Unreel can detect and close only the Reels tab.'}
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            ${ns.batteryOptimized ? `
              <button class="btn btn-secondary btn-sm" id="nativeBatteryBtn" type="button">Battery exemption</button>
            ` : ''}
            <button class="btn ${ns.accessibilityEnabled ? 'btn-secondary' : 'btn-primary'} btn-sm" id="nativeAccBtn" type="button">
              ${ns.accessibilityEnabled ? 'Manage' : 'Enable service'}
            </button>
          </div>
        </div>
      ` : ''}

      <div class="blocker-layout">
        <div class="blocker-stack">
          <!-- Compact Metrics -->
          <div class="metrics-bar">
            <div class="metric-cell">
              <div class="metric-k">Blocked today</div>
              <div class="metric-v">${b.blockedToday}</div>
            </div>
            <div class="metric-cell">
              <div class="metric-k">Time saved</div>
              <div class="metric-v">${store.formatDuration(savedMin)}</div>
            </div>
            <div class="metric-cell">
              <div class="metric-k">All-time</div>
              <div class="metric-v">${b.blockedTotal}</div>
            </div>
          </div>

          <!-- Instagram Precision Rules -->
          <div class="panel">
            <div class="row-list">
              <div class="row-item">
                <div>
                  <div class="row-title">Enable shield</div>
                  <div class="row-desc">Master toggle for all blocking rules</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="masterShieldToggle" ${b.masterEnabled ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Block Instagram Reels tab</div>
                  <div class="row-desc">Intercepts <code>clips_viewer_view_pager</code> via Accessibility Service</div>
                </div>
                <label class="switch danger">
                  <input type="checkbox" id="ruleIgReels" ${b.blockInstagramReels ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Allow single reels from DMs</div>
                  <div class="row-desc">Open a clip a friend sent, block swiping to the feed</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="ruleAllowDmReels" ${b.allowDmReels ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Block Explore grid</div>
                  <div class="row-desc">Lock discovery grid while keeping search usable</div>
                </div>
                <label class="switch danger">
                  <input type="checkbox" id="ruleExplore" ${b.blockExploreGrid ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Block YouTube Shorts</div>
                  <div class="row-desc">Apply the same back-out rule to Shorts</div>
                </div>
                <label class="switch danger">
                  <input type="checkbox" id="ruleYtShorts" ${b.blockYoutubeShorts ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Return destination</div>
                  <div class="row-desc">Where you land after Reels are intercepted</div>
                </div>
                <div class="tabs">
                  ${[
                    { id: 'dms', label: 'DMs' },
                    { id: 'home', label: 'Home' },
                    { id: 'unreel', label: 'Focus' }
                  ].map((o) => `
                    <button class="tab-btn ${b.redirectTarget === o.id ? 'active' : ''}" data-redirect="${o.id}" type="button">${o.label}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <!-- Schedule & Strict Mode -->
          <div class="panel">
            <div class="row-list">
              <div class="row-item">
                <div>
                  <div class="row-title">Strict lock during focus</div>
                  <div class="row-desc">Overrides schedule and peeks while studying</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="ruleStrictStudy" ${b.strictDuringStudy ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              <div class="row-item">
                <div>
                  <div class="row-title">Schedule</div>
                  <div class="row-desc">${b.scheduleEnabled ? `${b.scheduleStart} – ${b.scheduleEnd}` : 'Always active'}</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="ruleScheduleEnabled" ${b.scheduleEnabled ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              ${b.scheduleEnabled ? `
                <div class="row-item" style="flex-direction:column; align-items:stretch; gap:12px;">
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div>
                      <label class="label" for="schedStart">From</label>
                      <input class="input mono" id="schedStart" type="time" value="${b.scheduleStart}" />
                    </div>
                    <div>
                      <label class="label" for="schedEnd">Until</label>
                      <input class="input mono" id="schedEnd" type="time" value="${b.scheduleEnd}" />
                    </div>
                  </div>
                  <div class="day-chips">
                    ${DAYS.map((item) => `
                      <button class="day-chip ${b.scheduleDays.includes(item.d) ? 'active' : ''}" data-day="${item.d}" type="button">${item.l}</button>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
              <div class="row-item">
                <div>
                  <div class="row-title">Daily peeks</div>
                  <div class="row-desc">${b.quotaEnabled ? `${b.reelsUsedToday} of ${b.dailyReelQuota} used today` : 'Zero tolerance'}</div>
                </div>
                <label class="switch">
                  <input type="checkbox" id="ruleQuotaEnabled" ${b.quotaEnabled ? 'checked' : ''} />
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                </label>
              </div>
              ${b.quotaEnabled ? `
                <div class="row-item" style="gap:14px;">
                  <input class="range" id="ruleQuotaSlider" type="range" min="1" max="10" value="${b.dailyReelQuota}" />
                  <span class="mono" id="ruleQuotaBadge" style="font-size:12px; color:var(--text-2); min-width:38px; text-align:right;">${b.dailyReelQuota}/d</span>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Recent Log -->
          <div class="panel panel-pad">
            <div class="section-label">
              <span>Recent intercepts</span>
              <span>${b.blockLog.length}</span>
            </div>
            <div class="compact-log">
              ${b.blockLog.slice(0, 5).map((item) => `
                <div class="log-row">
                  <div>
                    <div style="font-weight:500;">${esc(item.surface)}</div>
                    <div class="log-meta">${esc(item.action)}</div>
                  </div>
                  <span class="log-meta mono">${store.timeAgo(item.ts)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Minimal Interactive Simulator -->
        <aside class="sim-wrap">
          <div class="phone-frame" id="simPhoneFrame">
            <div class="phone-status">
              <span>9:41</span>
              <span>preview</span>
            </div>

            <div class="phone-screen">
              ${renderPhoneContent()}
            </div>

            ${rt.simShieldVisible ? renderShieldOverlay() : ''}

            <div class="phone-tabs">
              <button class="phone-tab ${rt.simTab === 'home' ? 'active' : ''}" data-sim-tab="home" type="button">
                ${icon('home')}<span>Home</span>
              </button>
              <button class="phone-tab ${rt.simTab === 'search' ? 'active' : ''} ${b.masterEnabled && b.blockExploreGrid ? 'locked' : ''}" data-sim-tab="search" type="button">
                ${icon('search')}<span>Search</span>
              </button>
              <button class="phone-tab ${rt.simTab === 'dms' || rt.simTab === 'dm-reel' ? 'active' : ''}" data-sim-tab="dms" type="button">
                ${icon('dm')}<span>DMs</span>
              </button>
              <button class="phone-tab ${rt.simTab === 'reels' ? 'active' : ''} ${isBlockingNow ? 'locked' : ''}" data-sim-tab="reels" type="button">
                ${icon('reel')}<span>Reels</span>
              </button>
              <button class="phone-tab ${rt.simTab === 'profile' ? 'active' : ''}" data-sim-tab="profile" type="button">
                ${icon('user')}<span>Profile</span>
              </button>
            </div>
          </div>
          <p class="sim-caption">Interactive preview — tap Reels or DMs to test your rules.</p>
        </aside>
      </div>
    </div>
  `;

  const sync = () => {
    const studying = store.state.timer.running && store.state.timer.phase === 'focus';
    syncBlockerRules(store.state.blocker, studying);
    store.emit('blocker');
  };

  container.querySelector('#nativeAccBtn')?.addEventListener('click', () => openAccessibilitySettings());
  container.querySelector('#nativeBatteryBtn')?.addEventListener('click', () => openBatterySettings());

  container.querySelector('#masterShieldToggle')?.addEventListener('change', (e) => {
    b.masterEnabled = e.target.checked;
    rt.simShieldVisible = false;
    actions.toast(b.masterEnabled ? 'Shield enabled' : 'Shield paused');
    sync();
  });
  container.querySelector('#ruleIgReels')?.addEventListener('change', (e) => {
    b.blockInstagramReels = e.target.checked;
    rt.simShieldVisible = false;
    sync();
  });
  container.querySelector('#ruleAllowDmReels')?.addEventListener('change', (e) => {
    b.allowDmReels = e.target.checked;
    sync();
  });
  container.querySelector('#ruleExplore')?.addEventListener('change', (e) => {
    b.blockExploreGrid = e.target.checked;
    sync();
  });
  container.querySelector('#ruleYtShorts')?.addEventListener('change', (e) => {
    b.blockYoutubeShorts = e.target.checked;
    sync();
  });
  container.querySelectorAll('[data-redirect]').forEach((btn) =>
    btn.addEventListener('click', () => {
      b.redirectTarget = btn.getAttribute('data-redirect');
      sync();
    })
  );
  container.querySelector('#ruleStrictStudy')?.addEventListener('change', (e) => {
    b.strictDuringStudy = e.target.checked;
    sync();
  });
  container.querySelector('#ruleScheduleEnabled')?.addEventListener('change', (e) => {
    b.scheduleEnabled = e.target.checked;
    sync();
  });
  container.querySelector('#schedStart')?.addEventListener('change', (e) => {
    b.scheduleStart = e.target.value;
    sync();
  });
  container.querySelector('#schedEnd')?.addEventListener('change', (e) => {
    b.scheduleEnd = e.target.value;
    sync();
  });
  container.querySelectorAll('[data-day]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const d = Number(btn.getAttribute('data-day'));
      if (b.scheduleDays.includes(d)) {
        if (b.scheduleDays.length > 1) b.scheduleDays = b.scheduleDays.filter((x) => x !== d);
      } else {
        b.scheduleDays.push(d);
      }
      sync();
    })
  );
  container.querySelector('#ruleQuotaEnabled')?.addEventListener('change', (e) => {
    b.quotaEnabled = e.target.checked;
    sync();
  });
  container.querySelector('#ruleQuotaSlider')?.addEventListener('input', (e) => {
    b.dailyReelQuota = Number(e.target.value);
    const badge = container.querySelector('#ruleQuotaBadge');
    if (badge) badge.textContent = `${b.dailyReelQuota}/d`;
    store.save();
  });
  container.querySelector('#ruleQuotaSlider')?.addEventListener('change', sync);

  container.querySelector('#openBlueprintBtn')?.addEventListener('click', () => actions.openAndroidModal());

  // Phone simulator
  container.querySelectorAll('[data-sim-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-sim-tab');
      if (tab === 'reels' && store.shouldBlockReelsNow()) {
        const dest = b.redirectTarget === 'home' ? 'Home' : b.redirectTarget === 'unreel' ? 'Focus' : 'DMs';
        intercept('reels', `Sent back to ${dest}`);
        return;
      }
      if (tab === 'search' && b.masterEnabled && b.blockExploreGrid) {
        intercept('explore', 'Blocked Explore grid');
        return;
      }
      rt.simTab = tab;
      rt.simShieldVisible = false;
      store.emit('sim');
    })
  );

  container.querySelector('#simOpenDmReel')?.addEventListener('click', () => {
    if (!b.allowDmReels && store.shouldBlockReelsNow()) {
      intercept('reels', 'DM reel blocked');
    } else {
      rt.simTab = 'dm-reel';
      rt.simShieldVisible = false;
      store.emit('sim');
    }
  });

  container.querySelector('#simSwipeNextReel')?.addEventListener('click', () => {
    if (store.shouldBlockReelsNow()) {
      intercept('swipe', 'Blocked swipe to feed');
    } else {
      actions.toast('Shield is off');
    }
  });

  container.querySelector('#simShieldBackBtn')?.addEventListener('click', () => {
    rt.simShieldVisible = false;
    if (b.redirectTarget === 'unreel') {
      actions.navigate('focus');
      return;
    }
    rt.simTab = b.redirectTarget === 'home' ? 'home' : 'dms';
    store.emit('sim');
  });

  container.querySelector('#simShieldFocusBtn')?.addEventListener('click', () => {
    rt.simShieldVisible = false;
    actions.navigate('focus');
    if (!store.state.timer.running) actions.toggleTimer();
  });

  container.querySelector('#simUsePeekBtn')?.addEventListener('click', () => {
    b.reelsUsedToday += 1;
    rt.simShieldVisible = false;
    rt.simTab = 'reels';
    actions.toast(`Peek ${b.reelsUsedToday}/${b.dailyReelQuota}`);
    store.emit('sim');
  });
}

function intercept(reason, action) {
  store.runtime.simShieldVisible = true;
  store.runtime.simShieldReason = reason;
  sound.chime('block');
  store.recordBlock(reason === 'explore' ? 'Instagram Explore' : 'Instagram Reels', action);
  requestAnimationFrame(() => {
    const f = document.getElementById('simPhoneFrame');
    if (f) {
      f.classList.remove('shake');
      void f.offsetWidth;
      f.classList.add('shake');
    }
  });
}

function renderPhoneContent() {
  const tab = store.runtime.simTab;
  const b = store.state.blocker;

  if (tab === 'home') {
    return `
      <div class="ig-head"><span>Instagram</span><span style="font-size:10px; color:#4ADE80;">open</span></div>
      <div class="ig-post-box">
        <div style="font-size:11px; font-weight:600;">aarav</div>
        <div class="ig-media-ph">Feed post</div>
        <div style="font-size:10.5px; color:#8A8A93;">Posts & stories stay accessible.</div>
      </div>
      <div class="ig-post-box">
        <div style="font-size:11px; font-weight:600;">meera</div>
        <div style="font-size:10.5px; color:#8A8A93; margin-top:4px;">Finished 2h of Physics notes.</div>
      </div>
    `;
  }
  if (tab === 'dms') {
    return `
      <div class="ig-head"><span>Messages</span><span style="font-size:10px; color:#4ADE80;">allowed</span></div>
      <div class="ig-dm-row">
        <div style="flex:1;">
          <div style="font-size:11.5px; font-weight:600;">Meera</div>
          <div style="font-size:10px; color:#63636B;">Sent lecture notes</div>
        </div>
        <span style="font-size:9px; color:#63636B;">2m</span>
      </div>
      <div class="ig-dm-row">
        <div style="flex:1;">
          <div style="font-size:11.5px; font-weight:600;">Aarav</div>
          <div style="font-size:10px; color:#63636B;">Shared a reel</div>
        </div>
        <span style="width:6px; height:6px; border-radius:50%; background:#4ADE80;"></span>
      </div>
      <button class="ig-clip-btn" id="simOpenDmReel" type="button">
        <span style="width:28px; height:36px; border-radius:5px; background:#25252A; display:grid; place-items:center; flex-shrink:0;">${icon('play')}</span>
        <div>
          <div style="font-size:11px; font-weight:600;">Clip from Aarav</div>
          <div style="font-size:10px; color:#63636B;">${b.allowDmReels ? 'Single clip only' : 'Blocked by rule'}</div>
        </div>
      </button>
    `;
  }
  if (tab === 'dm-reel') {
    return `
      <div class="ig-reel-view">
        <span style="font-size:10px; color:#8A8A93;">Single DM clip · feed locked</span>
        <div>
          <div style="font-size:13px; font-weight:600;">Shared clip</div>
          <div style="font-size:10.5px; color:#63636B; margin-top:4px;">Sent by Aarav in DMs</div>
        </div>
        <button class="btn btn-danger btn-sm" id="simSwipeNextReel" type="button" style="width:100%;">Swipe to next reel</button>
      </div>
    `;
  }
  if (tab === 'reels') {
    return `
      <div class="ig-reel-view">
        <span style="font-size:10px; color:#E56B6F;">Shield paused</span>
        <div style="font-size:12.5px; color:#9A9AA2;">Reels feed open</div>
        <span style="font-size:10px; color:#63636B;">Enable shield to block</span>
      </div>
    `;
  }
  if (tab === 'search') {
    return `
      <div class="ig-head"><span>Search</span></div>
      <div style="background:#141417; border:1px solid #202026; border-radius:7px; padding:7px 9px; font-size:10.5px; color:#63636B; margin-bottom:10px;">Search accounts…</div>
      <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:4px;">
        ${Array.from({ length: 9 }, () => `<div style="aspect-ratio:1; border-radius:4px; background:#19191E;"></div>`).join('')}
      </div>
    `;
  }
  return `
    <div class="ig-head"><span>${esc(store.state.profile.name.toLowerCase())}</span></div>
    <div style="font-size:11px; color:#8A8A93; line-height:1.5;">Profile and saved posts remain accessible while Reels stay blocked.</div>
  `;
}

function renderShieldOverlay() {
  const b = store.state.blocker;
  const reason = store.runtime.simShieldReason;
  const studying = store.state.timer.running && store.state.timer.phase === 'focus' && b.strictDuringStudy;
  const canPeek = b.quotaEnabled && !studying && b.reelsUsedToday < b.dailyReelQuota && reason === 'reels';

  const title = reason === 'explore' ? 'Explore blocked' : reason === 'swipe' ? 'Feed blocked' : 'Reels blocked';
  const desc = reason === 'explore'
    ? 'Discovery grid is turned off.'
    : reason === 'swipe'
      ? 'Only the shared DM clip is allowed.'
      : studying
        ? 'Focus timer is running under strict lock.'
        : 'Messages and stories are still open.';

  return `
    <div class="phone-overlay">
      <div style="color:#E56B6F;">${icon('shield')}</div>
      <h4>${title}</h4>
      <p>${desc}</p>
      <div style="width:100%; display:flex; flex-direction:column; gap:7px; margin-top:8px;">
        <button class="btn btn-primary btn-sm" id="simShieldBackBtn" type="button" style="width:100%; background:#EDEDEF; color:#0E0E10;">
          Back to ${b.redirectTarget === 'home' ? 'Home' : b.redirectTarget === 'unreel' ? 'Focus' : 'DMs'}
        </button>
        <button class="btn btn-secondary btn-sm" id="simShieldFocusBtn" type="button" style="width:100%; background:#1C1C20; color:#EDEDEF; border-color:#2D2D34;">
          Start focus
        </button>
        ${canPeek ? `
          <button class="btn btn-ghost btn-sm" id="simUsePeekBtn" type="button" style="color:#8A8A93;">
            Use peek (${b.reelsUsedToday}/${b.dailyReelQuota})
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

function esc(s) {
  return String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
