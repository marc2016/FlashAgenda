import i18n from '../i18n';

export interface ILeaderboardEntry {
  userId?: string;
  userName: string;
  avatarUrl?: string;
  count: number;
  rank: number;
  isCurrentUser?: boolean;
  unlocked?: boolean;
}

export interface IEvaluatedAchievement {
  id: string;
  title: string;
  description: string;
  category: 'creation' | 'contributions' | 'community' | 'identity' | 'team_milestone' | 'session_personal' | 'dynamic_leader';
  icon: string;
  target: number;
  xp: number;
  current: number;
  unlocked: boolean;
  progressPercent: number;
  isDynamic?: boolean;
  leader?: {
    userId?: string;
    userName: string;
    avatarUrl?: string;
    count: number;
  } | null;
  gapToLeader?: number;
  isCurrentUserLeader?: boolean;
  leaderboard?: ILeaderboardEntry[];
}

export interface IGlobalAchievementsResult {
  achievements: IEvaluatedAchievement[];
  unlockedCount: number;
  totalCount: number;
  totalXp: number;
  rank: string;
  level: number;
  nextRankAt: number;
  pinnedAchievements: string[];
}

export interface IAgendaAchievementsResult {
  agendaId: string;
  teamMilestones: IEvaluatedAchievement[];
  personalAchievements: IEvaluatedAchievement[];
  dynamicLeaders: IEvaluatedAchievement[];
  milestonesUnlocked: number;
  totalMilestones: number;
}

/**
 * Icons, categories and XP of the global achievements (used for pinned badges).
 * Titles and descriptions live in the dictionary under `achievements.items.<id>`.
 */
export const GLOBAL_ACHIEVEMENT_CATALOG: Record<string, { icon: string; category: string; xp: number }> = {
  creator_first: { icon: 'mdi-flash', category: 'creation', xp: 50 },
  creator_3: { icon: 'mdi-domain', category: 'creation', xp: 150 },
  creator_10: { icon: 'mdi-crown', category: 'creation', xp: 300 },
  items_1: { icon: 'mdi-pencil-plus', category: 'contributions', xp: 30 },
  items_10: { icon: 'mdi-rocket-launch', category: 'contributions', xp: 100 },
  items_25: { icon: 'mdi-clipboard-text', category: 'contributions', xp: 250 },
  items_50: { icon: 'mdi-factory', category: 'contributions', xp: 500 },
  items_100: { icon: 'mdi-trophy-award', category: 'contributions', xp: 1000 },
  items_done_5: { icon: 'mdi-check-decagram', category: 'contributions', xp: 120 },
  agendas_joined_3: { icon: 'mdi-earth', category: 'community', xp: 100 },
  comments_10: { icon: 'mdi-forum', category: 'community', xp: 150 },
  reactions_10: { icon: 'mdi-heart-multiple', category: 'community', xp: 80 },
  transfers_1: { icon: 'mdi-handshake', category: 'community', xp: 75 },
  color_custom: { icon: 'mdi-palette', category: 'identity', xp: 50 },
  avatar_custom: { icon: 'mdi-camera', category: 'identity', xp: 50 },
  security_totp: { icon: 'mdi-shield-lock', category: 'identity', xp: 100 }
};

export const ACHIEVEMENT_CATEGORY_COLORS: Record<string, string> = {
  creation: '#b45309',       // Warm Amber / Gold
  contributions: '#1d4ed8',  // Vibrant Royal Blue
  community: '#0d9488',      // Teal / Emerald
  identity: '#7c3aed'        // Electric Purple
};

/*
 * Achievement texts are translated by id: `achievements.items.<id>.title|description`.
 * The backend sends fixed ids without generated parts; every id of the frontend and backend
 * catalogs has a dictionary entry. If an id is unknown (e.g. added by a newer backend), the
 * text the backend sent is shown instead. Should an id ever carry a generated suffix
 * (`<baseId>:<x>` or `<baseId>_<x>`), the longest known base id is used, so it still translates.
 */
const itemKey = (id: string, field: string): string | null => {
  if (!id) return null;
  let candidate = id;
  while (candidate) {
    const key = `achievements.items.${candidate}.${field}`;
    if (i18n.exists(key)) return key;
    const cut = Math.max(candidate.lastIndexOf('_'), candidate.lastIndexOf(':'));
    if (cut <= 0) break;
    candidate = candidate.slice(0, cut);
  }
  return null;
};

/** Translated title of an achievement; falls back to the backend-provided title. */
export function achievementTitle(ach: { id: string; title?: string }): string {
  const key = itemKey(ach.id, 'title');
  return key ? i18n.t(key) : ach.title || ach.id;
}

/** Translated description of an achievement; falls back to the backend-provided description. */
export function achievementDescription(ach: { id: string; description?: string }): string {
  const key = itemKey(ach.id, 'description');
  return key ? i18n.t(key) : ach.description || '';
}

/** Copy of an achievement with title and description in the current UI language. */
export function localizeAchievement<T extends { id: string; title: string; description: string }>(ach: T): T {
  return { ...ach, title: achievementTitle(ach), description: achievementDescription(ach) };
}

/** Translated category name (`team_milestone` -> `achievements.categories.teamMilestone`). */
export function achievementCategoryLabel(category: string): string {
  const camel = category.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  const key = `achievements.categories.${camel}`;
  return i18n.exists(key) ? i18n.t(key) : category;
}

/** Translated rank name by level; falls back to the backend-provided rank text. */
export function achievementRankLabel(level: number | undefined, fallback: string): string {
  const key = `achievements.ranks.level${level}`;
  return level && i18n.exists(key) ? i18n.t(key) : fallback;
}

/** Global catalog entry with title/description translated at call time (undefined for unknown ids). */
export function getAchievementDefinition(id: string) {
  const def = GLOBAL_ACHIEVEMENT_CATALOG[id];
  if (!def) return undefined;
  const badgeKey = `achievements.items.${id}.badgeDescription`;
  return {
    ...def,
    title: achievementTitle({ id }),
    description: i18n.exists(badgeKey) ? i18n.t(badgeKey) : achievementDescription({ id }),
  };
}

export async function fetchGlobalAchievements(
  userId?: string,
  userName?: string,
  profile?: { cardColor?: string; avatarUrl?: string; securityCode?: string; secretGuid?: string }
): Promise<IGlobalAchievementsResult | null> {
  try {
    const params = new URLSearchParams();
    if (userId) params.set('user', userId);
    if (userName) params.set('name', userName);
    if (profile?.cardColor) params.set('cardColor', profile.cardColor);
    if (profile?.avatarUrl) {
      if (profile.avatarUrl.startsWith('data:') || profile.avatarUrl.length > 500) {
        params.set('hasAvatar', 'true');
      } else {
        params.set('avatarUrl', profile.avatarUrl);
      }
    }
    if (profile?.securityCode) params.set('securityCode', profile.securityCode);
    if (profile?.secretGuid) params.set('secretGuid', profile.secretGuid);

    const res = await fetch(`/api/agendas/user-achievements?${params.toString()}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Failed to fetch global achievements:', err);
    return null;
  }
}

export async function fetchAgendaAchievements(
  agendaId: string,
  userId?: string,
  userName?: string
): Promise<IAgendaAchievementsResult | null> {
  if (!agendaId) return null;
  try {
    const params = new URLSearchParams();
    if (userId) params.set('user', userId);
    if (userName) params.set('name', userName);

    const res = await fetch(`/api/agendas/${agendaId}/achievements?${params.toString()}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Failed to fetch agenda achievements:', err);
    return null;
  }
}

// LocalStorage helpers for newly unlocked notifications
export function getSeenAchievementKey(userId?: string, agendaId?: string): string {
  const user = (userId || 'anon').trim().toLowerCase();
  if (agendaId) {
    return `flashagenda_seen_${user}_${agendaId}`;
  }
  return `flashagenda_seen_${user}_global`;
}

export function getSeenAchievementIds(userId?: string, agendaId?: string): Set<string> {
  try {
    const key = getSeenAchievementKey(userId, agendaId);
    const raw = localStorage.getItem(key);
    const set = new Set<string>();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(id => set.add(id));
      }
    }
    // Also include legacy global key if applicable
    const legacyRaw = localStorage.getItem('flashagenda_seen_achievements');
    if (legacyRaw) {
      try {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          legacyParsed.forEach(id => set.add(id));
        }
      } catch { }
    }
    return set;
  } catch {
    return new Set();
  }
}

export function markAchievementsAsSeen(achievementIds: string[], userId?: string, agendaId?: string) {
  try {
    const key = getSeenAchievementKey(userId, agendaId);
    const seen = getSeenAchievementIds(userId, agendaId);
    achievementIds.forEach(id => seen.add(id));
    localStorage.setItem(key, JSON.stringify(Array.from(seen)));
  } catch (err) {
    console.error('Failed to save seen achievements:', err);
  }
}

export function detectNewlyUnlocked(
  achievements: IEvaluatedAchievement[],
  userId?: string,
  agendaId?: string
): IEvaluatedAchievement[] {
  if (!Array.isArray(achievements)) {
    return [];
  }
  const seen = getSeenAchievementIds(userId, agendaId);
  const newUnlocks: IEvaluatedAchievement[] = [];

  for (const ach of achievements) {
    // Both standard unlocked achievements AND won dynamic leaders trigger unlock toasts
    const isEarned = ach.unlocked || !!ach.isCurrentUserLeader;
    if (isEarned && !seen.has(ach.id)) {
      newUnlocks.push(ach);
    }
  }

  return newUnlocks;
}
