import { store } from '../store.js';
import { icon } from '../icons.js';
import { sound } from '../sound.js';

function liveElapsedForMember(m) {
  if (m.status !== 'studying' || !m.startedAtMs) return 0;
  return Math.max(0, Math.floor((Date.now() - m.startedAtMs) / 1000));
}

export function getLeaderboardEntries(group, period) {
  const meStudying = store.state.timer.running && store.state.timer.phase === 'focus';
  const subj = store.getSubject(store.state.timer.selectedSubjectId);
  const rawName = store.state.profile.name || 'You';

  const me = {
    id: 'me',
    isMe: true,
    name: rawName,
    status: meStudying ? 'studying' : 'idle',
    subject: meStudying ? subj.name : '',
    startedAtMs: meStudying ? store.state.timer.startedAtMs : 0,
    todayMin: store.getTodayMinutes(),
    weekMin: store.getWeekMinutes(),
    allMin: store.getAllMinutes(),
    streak: store.getStreakDays(),
    reelsBlocked: store.state.blocker.blockedToday,
    cheers: 0
  };

  const entries = [...group.members.map((m) => ({ ...m, isMe: false })), me];
  const key = period === 'today' ? 'todayMin' : period === 'all' ? 'allMin' : 'weekMin';
  entries.sort((a, b) => (b[key] || 0) - (a[key] || 0));
  return { entries, key };
}

export function renderGroups(container, actions) {
  const st = store.state;
  const rt = store.runtime;
  const group = store.getActiveGroup();

  if (!group) {
    container.innerHTML = `<div class="panel panel-pad"><p>No groups yet.</p></div>`;
    return;
  }

  const period = rt.leaderboardPeriod;
  const { entries, key } = getLeaderboardEntries(group, period);
  const topVal = Math.max(1, entries[0]?.[key] || 1);
  const groupWeekTotal = entries.reduce((acc, m) => acc + (m.weekMin || 0), 0);
  const challengePct = Math.min(100, Math.round((groupWeekTotal / Math.max(1, group.challengeGoalMin)) * 100));
  const studyingCount = entries.filter((e) => e.status === 'studying').length;

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <h1 class="page-title">Groups</h1>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary btn-sm" id="joinGroupBtn" type="button">Join code</button>
          <button class="btn btn-primary btn-sm" id="createGroupBtn" type="button">${icon('plus')} New group</button>
        </div>
      </div>

      <div class="group-toolbar">
        <div class="group-tabs">
          ${st.groups.map((g) => `
            <button class="group-tab ${g.id === group.id ? 'active' : ''}" data-group-id="${g.id}" type="button">
              <span>${esc(g.name)}</span>
              <span style="color:var(--text-3); font-size:11px;">${g.members.length + 1}</span>
            </button>
          `).join('')}
        </div>

        <button class="btn btn-secondary btn-sm mono" id="copyInviteBtn" type="button" title="Copy invite code">
          ${esc(group.code)} ${icon('copy')}
        </button>
      </div>

      <div class="groups-layout">
        <div class="blocker-stack">
          <!-- Presence -->
          <section class="panel panel-pad">
            <div class="section-label">
              <span>Active room · ${studyingCount} studying</span>
              <button class="btn btn-ghost btn-sm" id="groupQuickStudyBtn" type="button" style="height:24px; padding:0 8px;">
                ${st.timer.running ? 'Back to timer' : 'Start session'}
              </button>
            </div>
            <div class="presence-row">
              ${entries.map((m) => `
                <div class="presence-card ${m.status === 'studying' ? 'studying' : ''}">
                  <div class="presence-name">
                    <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(m.name)}</span>
                    <span class="status-dot" style="background:${m.status === 'studying' ? 'var(--live)' : 'var(--text-3)'}"></span>
                  </div>
                  <div style="font-size:11.5px; color:var(--text-3);">
                    ${m.status === 'studying' ? esc(m.subject || 'Focusing') : m.status === 'break' ? 'Break' : 'Idle'}
                  </div>
                  <div class="mono" style="font-size:12px; color:${m.status === 'studying' ? 'var(--live)' : 'var(--text-2)'};" ${m.status === 'studying' ? `data-live-member="${m.id}"` : ''}>
                    ${m.status === 'studying' ? store.formatClock(m.isMe ? store.getElapsedSec() : liveElapsedForMember(m)) : store.formatDuration(m.todayMin)}
                  </div>
                </div>
              `).join('')}
            </div>
          </section>

          <!-- Leaderboard Table -->
          <section class="panel">
            <div style="display:flex; align-items:center; justify-content:space-between; padding:14px 16px; border-bottom:1px solid var(--border); flex-wrap:wrap; gap:10px;">
              <span style="font-size:13px; font-weight:500;">Leaderboard</span>
              <div class="tabs">
                ${[
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'Week' },
                  { id: 'all', label: 'All' }
                ].map((p) => `
                  <button class="tab-btn ${period === p.id ? 'active' : ''}" data-lb-period="${p.id}" type="button">${p.label}</button>
                `).join('')}
              </div>
            </div>

            <div class="lb-table">
              <div class="lb-row head">
                <span>#</span>
                <span>Member</span>
                <span class="lb-blocked-col" style="text-align:right;">Blocked</span>
                <span style="text-align:right;">Time</span>
                <span></span>
              </div>
              ${entries.map((m, idx) => {
                const val = m[key] || 0;
                const pct = Math.max(3, Math.round((val / topVal) * 100));
                return `
                  <div class="lb-row ${m.isMe ? 'me' : ''}">
                    <span class="mono" style="color:var(--text-3); font-size:12px;">${idx + 1}</span>
                    <div class="lb-name-wrap">
                      <span style="font-weight:${m.isMe ? '600' : '500'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ${esc(m.name)}${m.isMe ? ' (you)' : ''}
                      </span>
                      <div class="lb-bar"><div class="lb-bar-fill" style="width:${pct}%;"></div></div>
                    </div>
                    <span class="lb-blocked-col mono" style="text-align:right; color:var(--text-3); font-size:12px;">${m.reelsBlocked}</span>
                    <span class="mono" style="text-align:right; font-size:12.5px;">${store.formatDuration(val)}</span>
                    <div style="text-align:right;">
                      ${!m.isMe ? `
                        <button class="cheer-btn" data-cheer-id="${m.id}" type="button" title="Cheer">+1 · ${m.cheers || 0}</button>
                      ` : `<span class="mono" style="font-size:11px; color:var(--text-3);">${m.streak}d</span>`}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        </div>

        <!-- Right Side -->
        <aside class="focus-side">
          <section class="panel panel-pad">
            <div class="section-label" style="margin-bottom:6px;">
              <span>Weekly goal</span>
              <span class="mono">${challengePct}%</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:12.5px;">
              <span class="mono">${store.formatDuration(groupWeekTotal)}</span>
              <span style="color:var(--text-3);">of ${store.formatDuration(group.challengeGoalMin)}</span>
            </div>
            <div class="progress-line">
              <div class="progress-line-fill" style="width:${challengePct}%;"></div>
            </div>
            <p style="font-size:12px; color:var(--text-3); margin-top:10px;">${esc(group.description)}</p>
          </section>

          <section class="panel panel-pad">
            <div class="section-label">
              <span>Activity</span>
              <span>${st.sync.enabled ? 'synced' : 'local'}</span>
            </div>
            <div>
              ${group.feed.slice(0, 6).map((f) => `
                <div class="feed-item">
                  <strong>${esc(f.actor)}</strong> ${esc(f.text)}
                  <span class="mono" style="color:var(--text-3); font-size:11px; margin-left:4px;">${store.timeAgo(f.ts)}</span>
                </div>
              `).join('')}
            </div>
          </section>
        </aside>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-group-id]').forEach((b) =>
    b.addEventListener('click', () => {
      st.activeGroupId = b.getAttribute('data-group-id');
      store.emit('group');
      store.syncActiveGroup();
    })
  );

  container.querySelectorAll('[data-lb-period]').forEach((b) =>
    b.addEventListener('click', () => {
      rt.leaderboardPeriod = b.getAttribute('data-lb-period');
      store.emit('lb-period');
    })
  );

  container.querySelector('#copyInviteBtn')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(group.code); } catch {}
    actions.toast(`Copied ${group.code}`);
  });

  container.querySelector('#createGroupBtn')?.addEventListener('click', () => actions.openCreateGroupModal());
  container.querySelector('#joinGroupBtn')?.addEventListener('click', () => actions.openJoinGroupModal());
  container.querySelector('#groupQuickStudyBtn')?.addEventListener('click', () => {
    actions.navigate('focus');
    if (!st.timer.running) actions.toggleTimer();
  });

  container.querySelectorAll('[data-cheer-id]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cheer-id');
      const member = group.members.find((m) => m.id === id);
      if (member) {
        member.cheers = (member.cheers || 0) + 1;
        group.feed.unshift({ id: `f-${Date.now()}`, actor: st.profile.name, text: `cheered ${member.name}`, ts: Date.now() });
        sound.chime('cheer');
        actions.toast(`Cheered ${member.name}`);
        store.emit('cheer');
      }
    })
  );
}

export function patchLivePeerTimers() {
  const group = store.getActiveGroup();
  if (!group) return;
  group.members.forEach((m) => {
    if (m.status === 'studying') {
      const el = document.querySelector(`[data-live-member="${m.id}"]`);
      if (el) el.textContent = store.formatClock(liveElapsedForMember(m));
    }
  });
  const meEl = document.querySelector('[data-live-member="me"]');
  if (meEl && store.state.timer.running) {
    meEl.textContent = store.formatClock(store.getElapsedSec());
  }
}

function esc(s) {
  return String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
