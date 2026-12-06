import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  GLOBAL_ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_CATEGORY_COLORS,
  getAchievementDefinition,
  fetchGlobalAchievements,
  fetchAgendaAchievements,
  getSeenAchievementKey,
  getSeenAchievementIds,
  markAchievementsAsSeen,
  detectNewlyUnlocked,
  type IEvaluatedAchievement,
} from '../../src/services/achievementService';

const ach = (id: string, extra: Partial<IEvaluatedAchievement> = {}) => ({ id, unlocked: false, ...extra }) as IEvaluatedAchievement;

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('catalog', () => {
  it('has a colour for every category in use', () => {
    for (const def of Object.values(GLOBAL_ACHIEVEMENT_CATALOG)) {
      expect(ACHIEVEMENT_CATEGORY_COLORS[def.category], def.title).toBeTruthy();
    }
  });

  it('looks up definitions by id', () => {
    const [id, def] = Object.entries(GLOBAL_ACHIEVEMENT_CATALOG)[0];
    expect(getAchievementDefinition(id)).toBe(def);
    expect(getAchievementDefinition('gibt-es-nicht')).toBeUndefined();
  });
});

describe('fetchGlobalAchievements', () => {
  it('passes identity and profile hints as query parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ achievements: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchGlobalAchievements('u1', 'Erika', { cardColor: '#fff', avatarUrl: 'a.png', securityCode: '1234', secretGuid: 'g' });
    expect(result).toEqual({ achievements: [] });
    const url = new URL(fetchMock.mock.calls[0][0], 'http://x');
    expect(url.pathname).toBe('/api/agendas/user-achievements');
    expect(Object.fromEntries(url.searchParams)).toEqual({ user: 'u1', name: 'Erika', cardColor: '#fff', avatarUrl: 'a.png', securityCode: '1234', secretGuid: 'g' });
  });

  it('sends only a flag for data-URI or very long avatars', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);
    await fetchGlobalAchievements(undefined, undefined, { avatarUrl: 'data:image/png;base64,AAAA' });
    await fetchGlobalAchievements(undefined, undefined, { avatarUrl: 'https://x/' + 'a'.repeat(600) });
    for (const [u] of fetchMock.mock.calls) {
      const params = new URL(u, 'http://x').searchParams;
      expect(params.get('hasAvatar')).toBe('true');
      expect(params.has('avatarUrl')).toBe(false);
    }
  });

  it('returns null on HTTP and network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await fetchGlobalAchievements('u1')).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchGlobalAchievements('u1')).toBeNull();
  });
});

describe('fetchAgendaAchievements', () => {
  it('returns null without agenda id', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchAgendaAchievements('')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches agenda achievements for a user', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ milestones: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchAgendaAchievements('ag1', 'u1', 'Erika')).toEqual({ milestones: [] });
    expect(fetchMock).toHaveBeenCalledWith('/api/agendas/ag1/achievements?user=u1&name=Erika');
  });

  it('returns null on HTTP and network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await fetchAgendaAchievements('ag1')).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchAgendaAchievements('ag1')).toBeNull();
  });
});

describe('seen achievements', () => {
  it('builds per-user, per-agenda storage keys', () => {
    expect(getSeenAchievementKey()).toBe('flashagenda_seen_anon_global');
    expect(getSeenAchievementKey(' Erika ', 'ag1')).toBe('flashagenda_seen_erika_ag1');
  });

  it('stores seen ids and merges the legacy key', () => {
    localStorage.setItem('flashagenda_seen_achievements', JSON.stringify(['legacy']));
    markAchievementsAsSeen(['a', 'b'], 'u1');
    markAchievementsAsSeen(['b', 'c'], 'u1');
    expect([...getSeenAchievementIds('u1')].sort()).toEqual(['a', 'b', 'c', 'legacy']);
    expect(getSeenAchievementIds('u1', 'ag1').has('a')).toBe(false);
  });

  it('tolerates corrupt storage', () => {
    localStorage.setItem('flashagenda_seen_u1_global', '{');
    expect(getSeenAchievementIds('u1').size).toBe(0);
    localStorage.setItem('flashagenda_seen_u1_global', JSON.stringify({ not: 'an array' }));
    localStorage.setItem('flashagenda_seen_achievements', '{');
    expect(getSeenAchievementIds('u1').size).toBe(0);
  });

  it('logs when storing fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    markAchievementsAsSeen(['a']);
    expect(console.error).toHaveBeenCalled();
  });
});

describe('detectNewlyUnlocked', () => {
  it('returns earned achievements and won leader trophies not seen yet', () => {
    markAchievementsAsSeen(['seen'], 'u1', 'ag1');
    const result = detectNewlyUnlocked([
      ach('seen', { unlocked: true }),
      ach('new', { unlocked: true }),
      ach('locked'),
      ach('leader', { isCurrentUserLeader: true } as any),
    ], 'u1', 'ag1');
    expect(result.map(a => a.id)).toEqual(['new', 'leader']);
  });

  it('handles non-array input', () => {
    expect(detectNewlyUnlocked(null as any)).toEqual([]);
  });
});
