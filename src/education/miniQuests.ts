export type MiniQuestKind =
  | 'harvest_wheat'
  | 'milk_cow'
  | 'catch_fish'
  | 'climb_peak'
  | 'plant_seeds'
  | 'feed_animal';

export interface MiniQuestDef {
  id: MiniQuestKind;
  title: string;
  description: string;
  target: number;
  icon: 'wheat' | 'milk' | 'fish' | 'mountain' | 'sprout' | 'heart';
}

export interface ActiveMiniQuest {
  def: MiniQuestDef;
  progress: number;
  completed: boolean;
  completedAt?: number;
}

export const MINI_QUEST_POOL: MiniQuestDef[] = [
  {
    id: 'harvest_wheat',
    title: 'Tarladan 3 buğday hasat et',
    description: 'Sarı olmuş olgun buğdayları topla ve ödülü kap!',
    target: 3,
    icon: 'wheat',
  },
  {
    id: 'milk_cow',
    title: 'İnekten 1 kova süt sağ',
    description: 'Boş Kova ile çayırda gezen bir ineğe dokun.',
    target: 1,
    icon: 'milk',
  },
  {
    id: 'catch_fish',
    title: 'Denizden 2 balık tut',
    description: 'Oltanı eline al ve deniz suyuna at!',
    target: 2,
    icon: 'fish',
  },
  {
    id: 'climb_peak',
    title: 'Yeni bir yüksek tepe keşfet',
    description: 'Evinden uzaklaşıp yüksek bir tepeye veya falez zirvesine tırman!',
    target: 1,
    icon: 'mountain',
  },
  {
    id: 'plant_seeds',
    title: 'Tarlaya 3 tohum ek',
    description: 'Çapa ile sürdüğün toprağa tohum, havuç veya patates ek.',
    target: 3,
    icon: 'sprout',
  },
  {
    id: 'feed_animal',
    title: 'Bir çiftlik hayvanını besle',
    description: 'İneğe/koyuna buğday veya domuza havuç ver!',
    target: 1,
    icon: 'heart',
  },
];

interface StoredMiniQuestState {
  questId: MiniQuestKind;
  progress: number;
  completedCount: number;
  discoveredPeakZones: string[];
}

const STORAGE_KEY = 'ezgi_ada_mini_quest_v1';

function loadStoredState(): StoredMiniQuestState {
  const fallback: StoredMiniQuestState = {
    questId: MINI_QUEST_POOL[0].id,
    progress: 0,
    completedCount: 0,
    discoveredPeakZones: [],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredMiniQuestState>;
    const valid = MINI_QUEST_POOL.some((q) => q.id === parsed.questId);
    return {
      questId: valid ? (parsed.questId as MiniQuestKind) : fallback.questId,
      progress: typeof parsed.progress === 'number' ? Math.max(0, parsed.progress) : 0,
      completedCount: typeof parsed.completedCount === 'number' ? Math.max(0, parsed.completedCount) : 0,
      discoveredPeakZones: Array.isArray(parsed.discoveredPeakZones) ? parsed.discoveredPeakZones : [],
    };
  } catch {
    return fallback;
  }
}

function saveStoredState(state: StoredMiniQuestState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function getActiveMiniQuest(): ActiveMiniQuest {
  const st = loadStoredState();
  const def = MINI_QUEST_POOL.find((q) => q.id === st.questId) ?? MINI_QUEST_POOL[0];
  const progress = Math.min(def.target, st.progress);
  return {
    def,
    progress,
    completed: progress >= def.target,
  };
}

export function resetMiniQuests(): ActiveMiniQuest {
  const fresh: StoredMiniQuestState = {
    questId: MINI_QUEST_POOL[0].id,
    progress: 0,
    completedCount: 0,
    discoveredPeakZones: [],
  };
  saveStoredState(fresh);
  return getActiveMiniQuest();
}

export function recordMiniQuestProgress(
  kind: MiniQuestKind,
  amount = 1,
  peakZoneKey?: string
): { updated: boolean; justCompleted: boolean; quest: ActiveMiniQuest; nextQuest: ActiveMiniQuest } {
  const st = loadStoredState();
  const def = MINI_QUEST_POOL.find((q) => q.id === st.questId) ?? MINI_QUEST_POOL[0];
  if (def.id !== kind) {
    return {
      updated: false,
      justCompleted: false,
      quest: getActiveMiniQuest(),
      nextQuest: getActiveMiniQuest(),
    };
  }

  if (kind === 'climb_peak' && peakZoneKey) {
    if (st.discoveredPeakZones.includes(peakZoneKey)) {
      return {
        updated: false,
        justCompleted: false,
        quest: getActiveMiniQuest(),
        nextQuest: getActiveMiniQuest(),
      };
    }
    st.discoveredPeakZones.push(peakZoneKey);
    if (st.discoveredPeakZones.length > 24) {
      st.discoveredPeakZones = st.discoveredPeakZones.slice(-24);
    }
  }

  const prev = st.progress;
  st.progress = Math.min(def.target, prev + Math.max(1, amount));
  const justCompleted = prev < def.target && st.progress >= def.target;

  const completedQuestSnapshot: ActiveMiniQuest = {
    def,
    progress: st.progress,
    completed: justCompleted,
    completedAt: justCompleted ? Date.now() : undefined,
  };

  if (justCompleted) {
    st.completedCount += 1;
    const currentIdx = MINI_QUEST_POOL.findIndex((q) => q.id === def.id);
    const nextDef = MINI_QUEST_POOL[(currentIdx + 1) % MINI_QUEST_POOL.length];
    st.questId = nextDef.id;
    st.progress = 0;
  }

  saveStoredState(st);
  const nextQuest = getActiveMiniQuest();
  return {
    updated: true,
    justCompleted,
    quest: completedQuestSnapshot,
    nextQuest,
  };
}
