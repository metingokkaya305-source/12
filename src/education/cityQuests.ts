export type CityQuestId =
  | 'board_merchant_ship'
  | 'trade_harbor_fisherman'
  | 'ride_crystal_minecart'
  | 'mine_three_diamonds';

export interface CityQuestDef {
  id: CityQuestId;
  title: string;
  description: string;
  target: number;
  badge: string;
  category: 'Liman Şehri' | 'Kristal Şehir';
  rewardId: string;
  rewardType: 'hat' | 'back';
  rewardName: string;
  rewardDescription: string;
}

export const CITY_QUEST_DEFS: CityQuestDef[] = [
  {
    id: 'board_merchant_ship',
    title: "Deniz Şehri'ndeki Büyük Yelkenli Gemiye Çık",
    description: "Liman iskelesine yanaşmış dev ahşap yelkenli ticaret gemisinin güvertesine çık ve açık denizi izle.",
    target: 1,
    badge: '⚓',
    category: 'Liman Şehri',
    rewardId: 'ocean_princess_crown',
    rewardType: 'hat',
    rewardName: 'İnci & Denizyıldızı Prenses Tacı',
    rewardDescription: 'Okyanus sedefi ve parıldayan deniz incileriyle süslü zarif prenses tacı.',
  },
  {
    id: 'trade_harbor_fisherman',
    title: 'Liman Balıkçısıyla Takas Yap',
    description: 'İskelede olta atan usta balıkçılar veya liman tüccarlarıyla en az bir takas gerçekleştir.',
    target: 1,
    badge: '🐟',
    category: 'Liman Şehri',
    rewardId: 'princess_cape',
    rewardType: 'back',
    rewardName: 'Kraliyet Liman Pelerini',
    rewardDescription: 'Altın tokalı, rüzgârda dalgalanan ipeksi prenses pelerini.',
  },
  {
    id: 'ride_crystal_minecart',
    title: 'Kristal Şehri Madeninde Vagonla Gez',
    description: "Şehrin altındaki Büyük Maden Ocağı'nda raylı vagonlara binip parlayan kristal tünellerinde yolculuk yap.",
    target: 1,
    badge: '🛒',
    category: 'Kristal Şehir',
    rewardId: 'crystal_queen_crown',
    rewardType: 'hat',
    rewardName: 'Ametist Kristal Kraliçe Tacı',
    rewardDescription: 'Parlayan mor ve mavi kristal prizmalarıyla süslü görkemli kraliçe tacı.',
  },
  {
    id: 'mine_three_diamonds',
    title: '3 Elmas Çıkar',
    description: "Büyük Maden Ocağı'ndaki zengin yeraltı galerilerinden veya dünyadan 3 adet elmas çıkar.",
    target: 3,
    badge: '💎',
    category: 'Kristal Şehir',
    rewardId: 'crystal_royal_cape',
    rewardType: 'back',
    rewardName: 'Kristal Kraliyet Pelerini',
    rewardDescription: 'Altın omuzluklu, parıltılı mor ve mavi kristal ışıltılı uzun kraliyet pelerini.',
  },
];

export interface CityQuestState {
  progress: Record<CityQuestId, number>;
  completed: Record<CityQuestId, boolean>;
  claimedRewards: Record<CityQuestId, boolean>;
  lastUpdated: number;
}

const STORAGE_KEY = 'ezgi_ada_city_quests_v1';

export function loadCityQuestState(): CityQuestState {
  const fallback: CityQuestState = {
    progress: {
      board_merchant_ship: 0,
      trade_harbor_fisherman: 0,
      ride_crystal_minecart: 0,
      mine_three_diamonds: 0,
    },
    completed: {
      board_merchant_ship: false,
      trade_harbor_fisherman: false,
      ride_crystal_minecart: false,
      mine_three_diamonds: false,
    },
    claimedRewards: {
      board_merchant_ship: false,
      trade_harbor_fisherman: false,
      ride_crystal_minecart: false,
      mine_three_diamonds: false,
    },
    lastUpdated: Date.now(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      progress: { ...fallback.progress, ...(parsed.progress || {}) },
      completed: { ...fallback.completed, ...(parsed.completed || {}) },
      claimedRewards: { ...fallback.claimedRewards, ...(parsed.claimedRewards || {}) },
      lastUpdated: parsed.lastUpdated || Date.now(),
    };
  } catch {
    return fallback;
  }
}

export function saveCityQuestState(state: CityQuestState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function advanceCityQuest(
  questId: CityQuestId,
  amount = 1
): { state: CityQuestState; justCompleted: boolean } {
  const state = loadCityQuestState();
  const def = CITY_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) return { state, justCompleted: false };

  const prev = state.progress[questId] || 0;
  const next = Math.min(def.target, prev + amount);
  state.progress[questId] = next;

  let justCompleted = false;
  if (next >= def.target && !state.completed[questId]) {
    state.completed[questId] = true;
    justCompleted = true;
  }
  state.lastUpdated = Date.now();
  saveCityQuestState(state);
  return { state, justCompleted };
}

export function claimCityQuestReward(questId: CityQuestId): CityQuestState {
  const state = loadCityQuestState();
  if (state.completed[questId]) {
    state.claimedRewards[questId] = true;
    state.lastUpdated = Date.now();
    saveCityQuestState(state);
  }
  return state;
}
