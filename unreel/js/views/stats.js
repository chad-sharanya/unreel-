import { store } from '../store.js';

export function renderStats(container) {
  const st = store.state;
  const weekMin = store.getWeekMinutes();
  const allMin = store.getAllMinutes();
  const streak = store.getStreakDays();
  const savedMin = st.blocker.blockedTotal * st.blocker.minutesSavedPerBlock;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = store.getTodayKey(-i);
    const d = new Date();
    d.setDate(d.getDate() - i);
    const lbl = d.toLocaleDateString('en', { weekday: 'short' }).slice(0, 2);
    const total = st.sessions.filter((s) => s.date === key).reduce((a, b) => a + b.durationMin, 0);
    days.push({ lbl, total, today: i === 0 });
  }
  const maxDay = Math.max(60, ...days.map((d) => d.total));

  const subjMap = new Map();
  st.subjects.forEach((s) => subjMap.set(s.id, { ...s, min: 0 }));
  st.sessions.forEach((s) => {
    const e = subjMap.get(s.subjectId);
    if (e) e.min += s.durationMin;
  });
  const subjList = Array.from(subjMap.values()).sort((a, b) => b.min - a.min);
  const subjTotal = Math.max(1, subjList.reduce((a, s) => a + s.min, 0));

  const cells = [];
  for (let i = 27; i >= 0; i--) {
    const key = store.getTodayKey(-i);
    const min = st.sessions.filter((s) => s.date === key).reduce((a, b) => a + b.durationMin, 0);
    const lvl = min === 0 ? 0 : min < 35 ? 1 : min < 65 ? 2 : min < 95 ? 3 : 4;
    cells.push({ key, min, lvl });
  }

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <h1 class="page-title">Stats</h1>
        <div class="page-meta">
          <span>${st.sessions.length} total blocks</span>
          <span>${st.blocker.blockedTotal} reels blocked</span>
        </div>
      </div>

      <div class="stats-strip">
        <div class="metric-cell">
          <div class="metric-k">This week</div>
          <div class="metric-v">${store.formatDuration(weekMin)}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-k">All-time</div>
          <div class="metric-v">${store.formatDuration(allMin)}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-k">Streak</div>
          <div class="metric-v">${streak}d</div>
        </div>
        <div class="metric-cell">
          <div class="metric-k">Est. saved</div>
          <div class="metric-v">${store.formatDuration(savedMin)}</div>
        </div>
      </div>

      <div class="stats-grid">
        <section class="panel panel-pad">
          <div class="section-label">
            <span>Last 7 days</span>
            <span class="mono">avg ${store.formatDuration(Math.round(weekMin / 7))}</span>
          </div>
          <div class="bar-chart">
            ${days.map((d) => {
              const h = Math.round((d.total / maxDay) * 100);
              return `
                <div class="bar-col ${d.today ? 'today' : ''}">
                  <span class="bar-val">${d.total > 0 ? store.formatDuration(d.total) : ''}</span>
                  <div class="bar-track">
                    <div class="bar-fill" style="height:${d.total > 0 ? Math.max(6, h) : 0}%;"></div>
                  </div>
                  <span class="bar-lbl">${d.lbl}</span>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section class="panel panel-pad">
          <div class="section-label">
            <span>By subject</span>
            <span>share</span>
          </div>
          ${subjList.map((s) => {
            const pct = Math.round((s.min / subjTotal) * 100);
            return `
              <div class="subj-row">
                <div class="subj-top">
                  <span>${s.name}</span>
                  <span class="mono" style="color:var(--text-3);">${store.formatDuration(s.min)} · ${pct}%</span>
                </div>
                <div class="subj-track"><div class="subj-fill" style="width:${pct}%;"></div></div>
              </div>
            `;
          }).join('')}
        </section>
      </div>

      <section class="panel panel-pad">
        <div class="section-label">
          <span>28-day consistency</span>
          <span>less → more</span>
        </div>
        <div class="heatmap">
          ${cells.map((c) => `
            <div class="heat-cell ${c.lvl > 0 ? `heat-${c.lvl}` : ''}" title="${c.key}: ${store.formatDuration(c.min)}"></div>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}
