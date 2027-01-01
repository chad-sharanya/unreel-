// Lightweight zero-dependency Supabase REST client (works in browser & Capacitor)
// Paste your project URL & anon key in Sync Settings to enable real multiplayer groups.

class SupabaseSync {
  constructor() {
    this.url = '';
    this.anonKey = '';
    this.token = '';
    this.userId = '';
  }

  configure({ url, anonKey, token = '', userId = '' }) {
    this.url = (url || '').trim().replace(/\/+$/, '');
    this.anonKey = (anonKey || '').trim();
    this.token = token || '';
    this.userId = userId || '';
  }

  isConfigured() {
    return Boolean(this.url && this.anonKey);
  }

  headers(extra = {}) {
    return {
      apikey: this.anonKey,
      Authorization: `Bearer ${this.token || this.anonKey}`,
      'Content-Type': 'application/json',
      ...extra
    };
  }

  async request(path, options = {}) {
    if (!this.isConfigured()) throw new Error('Supabase not configured');
    const res = await fetch(`${this.url}${path}`, {
      ...options,
      headers: this.headers(options.headers || {})
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(txt || `HTTP ${res.status}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async testConnection() {
    await this.request('/rest/v1/study_groups?select=id&limit=1', { method: 'GET' });
    return true;
  }

  async pushSession({ memberId, displayName, subjectName, durationMin, task, studiedDate }) {
    return this.request('/rest/v1/focus_sessions', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        member_id: memberId,
        display_name: displayName,
        subject_name: subjectName,
        duration_min: durationMin,
        task,
        studied_date: studiedDate
      })
    });
  }

  async upsertGroup(group) {
    return this.request('/rest/v1/study_groups?on_conflict=invite_code', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        invite_code: group.code,
        name: group.name,
        description: group.description,
        challenge_goal_min: group.challengeGoalMin
      })
    });
  }

  async upsertPresence({ memberId, groupCode, displayName, status, subjectName, startedAtMs, todayMin, weekMin, streak, reelsBlocked }) {
    return this.request('/rest/v1/group_presence?on_conflict=member_id,group_code', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        member_id: memberId,
        group_code: groupCode,
        display_name: displayName,
        status,
        subject_name: subjectName,
        started_at_ms: startedAtMs || 0,
        today_min: todayMin,
        week_min: weekMin,
        streak_days: streak,
        reels_blocked: reelsBlocked,
        updated_at: new Date().toISOString()
      })
    });
  }

  async fetchGroupMembers(groupCode) {
    return this.request(
      `/rest/v1/group_presence?group_code=eq.${encodeURIComponent(groupCode)}&order=week_min.desc`,
      { method: 'GET' }
    );
  }
}

export const supabaseSync = new SupabaseSync();
