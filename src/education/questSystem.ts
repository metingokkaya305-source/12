export interface EnglishWordItem {
  id: string;
  word: string;
  tr: string;
  accentBg: string;
  sentenceBefore: string;
  sentenceAfter: string;
  sentenceTr: string;
}

export interface EnglishQuizQuestion {
  target: EnglishWordItem;
  options: EnglishWordItem[];
}

export type LiquidVisualKind =
  | 'two_jugs_add'
  | 'two_buckets_add'
  | 'two_bottles_add'
  | 'jug_plus_cups_add'
  | 'bottle_drink_sub'
  | 'bucket_water_sub'
  | 'jug_share_sub';

export type MathTopic = 'liquid' | 'money' | 'time' | 'length' | 'geometry';

export interface ClockChoiceOption {
  value: number;
  hour: number;
  minute: 0 | 30;
  label: string;
}

export interface MathProblem {
  id: string;
  topic: MathTopic;
  topicLabel: string;
  story: string;
  operation: 'add' | 'sub' | 'read' | 'count';
  a: number;
  b: number;
  answer: number;
  choices: number[];
  choiceLabels?: string[];
  unit: string;
  hint: string;
  // Liquid topic visuals
  liquidName?: string;
  liquidColor?: string;
  visualKind?: LiquidVisualKind;
  // Money topic visuals (TL banknotes & 1 TL coins)
  moneyGroupA?: number[];
  moneyGroupB?: number[];
  // Time topic visuals
  timeVisual?: {
    mode: 'read' | 'pick_clock';
    hour: number;
    minute: 0 | 30;
    clockChoices?: ClockChoiceOption[];
  };
  // Length topic visuals
  lengthVisual?: {
    kind: 'karis' | 'ruler';
    labelA: string;
    labelB: string;
    valA: number;
    valB: number;
    unit: string;
  };
  // Geometry topic visuals
  geometryVisual?: {
    shape: 'triangle' | 'square' | 'rectangle' | 'circle';
    shapeName: string;
    askType: 'corner' | 'edge';
  };
}

export type LiquidMathProblem = MathProblem;

export interface DailyQuestProgress {
  date: string;
  englishDone: number;
  mathDone: number;
  learnedWordIds: string[];
  droneUnlocked: boolean;
  rewardClaimed: boolean;
  englishMapAwarded?: boolean;
  mathMapAwarded?: boolean;
}

export const DAILY_ENGLISH_GOAL = 10;
export const DAILY_MATH_GOAL = 5;

export const ENGLISH_WORD_POOL: EnglishWordItem[] = [
  {
    id: 'hungry',
    word: 'hungry',
    tr: 'Aç',
    accentBg: '#fef3c7',
    sentenceBefore: 'I am ',
    sentenceAfter: '.',
    sentenceTr: 'Ben açım.',
  },
  {
    id: 'thirsty',
    word: 'thirsty',
    tr: 'Susamış',
    accentBg: '#e0f2fe',
    sentenceBefore: 'I am ',
    sentenceAfter: '.',
    sentenceTr: 'Ben susadım.',
  },
  {
    id: 'bright',
    word: 'bright',
    tr: 'Parlak',
    accentBg: '#fef9c3',
    sentenceBefore: 'The sun is ',
    sentenceAfter: '.',
    sentenceTr: 'Güneş parlak.',
  },
  {
    id: 'heavy',
    word: 'heavy',
    tr: 'Ağır',
    accentBg: '#e2e8f0',
    sentenceBefore: 'This stone is ',
    sentenceAfter: '.',
    sentenceTr: 'Bu taş ağır.',
  },
  {
    id: 'climb',
    word: 'climb',
    tr: 'Tırmanmak',
    accentBg: '#dcfce7',
    sentenceBefore: 'We ',
    sentenceAfter: ' the hill.',
    sentenceTr: 'Tepeye tırmanıyoruz.',
  },
  {
    id: 'plant',
    word: 'plant',
    tr: 'Ekmek / Dikmek',
    accentBg: '#dcfce7',
    sentenceBefore: 'I ',
    sentenceAfter: ' a seed.',
    sentenceTr: 'Bir tohum ekiyorum.',
  },
  {
    id: 'harvest',
    word: 'harvest',
    tr: 'Hasat Etmek',
    accentBg: '#fef3c7',
    sentenceBefore: 'We ',
    sentenceAfter: ' yellow wheat.',
    sentenceTr: 'Sarı buğdayı hasat ediyoruz.',
  },
  {
    id: 'swim',
    word: 'swim',
    tr: 'Yüzmek',
    accentBg: '#cffafe',
    sentenceBefore: 'I can ',
    sentenceAfter: '.',
    sentenceTr: 'Ben yüzebilirim.',
  },
  {
    id: 'build',
    word: 'build',
    tr: 'İnşa Etmek',
    accentBg: '#ffedd5',
    sentenceBefore: 'We ',
    sentenceAfter: ' a house.',
    sentenceTr: 'Bir ev inşa ediyoruz.',
  },
  {
    id: 'bridge',
    word: 'bridge',
    tr: 'Köprü',
    accentBg: '#e0e7ff',
    sentenceBefore: 'It is a ',
    sentenceAfter: '.',
    sentenceTr: 'Bu bir köprü.',
  },
  {
    id: 'forest',
    word: 'forest',
    tr: 'Orman',
    accentBg: '#dcfce7',
    sentenceBefore: 'The ',
    sentenceAfter: ' is green.',
    sentenceTr: 'Orman yeşildir.',
  },
  {
    id: 'mountain',
    word: 'mountain',
    tr: 'Dağ',
    accentBg: '#f1f5f9',
    sentenceBefore: 'I see a ',
    sentenceAfter: '.',
    sentenceTr: 'Bir dağ görüyorum.',
  },
  {
    id: 'island',
    word: 'island',
    tr: 'Ada',
    accentBg: '#fef9c3',
    sentenceBefore: 'Look at the ',
    sentenceAfter: '.',
    sentenceTr: 'Adaya bak.',
  },
  {
    id: 'cloud',
    word: 'cloud',
    tr: 'Bulut',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Look at the ',
    sentenceAfter: '.',
    sentenceTr: 'Buluta bak.',
  },
  {
    id: 'windy',
    word: 'windy',
    tr: 'Rüzgarlı',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Today is very ',
    sentenceAfter: '.',
    sentenceTr: 'Bugün hava çok rüzgarlı.',
  },
  {
    id: 'river',
    word: 'river',
    tr: 'Nehir',
    accentBg: '#cffafe',
    sentenceBefore: 'Look at the ',
    sentenceAfter: '.',
    sentenceTr: 'Nehre bak.',
  },
  {
    id: 'basket',
    word: 'basket',
    tr: 'Sepet',
    accentBg: '#ffedd5',
    sentenceBefore: 'Open the ',
    sentenceAfter: '.',
    sentenceTr: 'Sepeti aç.',
  },
  {
    id: 'lantern',
    word: 'lantern',
    tr: 'Fener',
    accentBg: '#fef3c7',
    sentenceBefore: 'The ',
    sentenceAfter: ' is bright.',
    sentenceTr: 'Fener parlak.',
  },
  {
    id: 'treasure',
    word: 'treasure',
    tr: 'Hazine',
    accentBg: '#cffafe',
    sentenceBefore: 'I found the ',
    sentenceAfter: '.',
    sentenceTr: 'Hazineyi buldum.',
  },
  {
    id: 'friendly',
    word: 'friendly',
    tr: 'Arkadaş Canlısı',
    accentBg: '#fce7f3',
    sentenceBefore: 'My dog is ',
    sentenceAfter: '.',
    sentenceTr: 'Köpeğim arkadaş canlısı.',
  },
  {
    id: 'seed',
    word: 'seed',
    tr: 'Tohum',
    accentBg: '#fef3c7',
    sentenceBefore: 'Plant the tiny ',
    sentenceAfter: '.',
    sentenceTr: 'Minik tohumu ek.',
  },
  {
    id: 'farmer',
    word: 'farmer',
    tr: 'Çiftçi',
    accentBg: '#dcfce7',
    sentenceBefore: 'The ',
    sentenceAfter: ' works hard.',
    sentenceTr: 'Çiftçi çok çalışır.',
  },
  {
    id: 'village',
    word: 'village',
    tr: 'Köy',
    accentBg: '#ffedd5',
    sentenceBefore: 'Our ',
    sentenceAfter: ' is quiet.',
    sentenceTr: 'Köyümüz sakindir.',
  },
  {
    id: 'kitchen',
    word: 'kitchen',
    tr: 'Mutfak',
    accentBg: '#fef9c3',
    sentenceBefore: 'Come to the ',
    sentenceAfter: '.',
    sentenceTr: 'Mutfağa gel.',
  },
  {
    id: 'oven',
    word: 'oven',
    tr: 'Fırın',
    accentBg: '#ffedd5',
    sentenceBefore: 'The ',
    sentenceAfter: ' is hot.',
    sentenceTr: 'Fırın sıcaktır.',
  },
  {
    id: 'golden',
    word: 'golden',
    tr: 'Altın Rengi',
    accentBg: '#fef3c7',
    sentenceBefore: 'Find the ',
    sentenceAfter: ' coin.',
    sentenceTr: 'Altın parayı bul.',
  },
  {
    id: 'bucket',
    word: 'bucket',
    tr: 'Kova',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Fill the blue ',
    sentenceAfter: '.',
    sentenceTr: 'Mavi kovayı doldur.',
  },
  {
    id: 'rainbow',
    word: 'rainbow',
    tr: 'Gökkuşağı',
    accentBg: '#fce7f3',
    sentenceBefore: 'Look at the ',
    sentenceAfter: '.',
    sentenceTr: 'Gökkuşağına bak.',
  },
  {
    id: 'sunny',
    word: 'sunny',
    tr: 'Güneşli',
    accentBg: '#fef9c3',
    sentenceBefore: 'Today is very ',
    sentenceAfter: '.',
    sentenceTr: 'Bugün çok güneşli.',
  },
  {
    id: 'rainy',
    word: 'rainy',
    tr: 'Yağmurlu',
    accentBg: '#e0f2fe',
    sentenceBefore: 'It is a ',
    sentenceAfter: ' day.',
    sentenceTr: 'Yağmurlu bir gün.',
  },
  {
    id: 'shadow',
    word: 'shadow',
    tr: 'Gölge',
    accentBg: '#e2e8f0',
    sentenceBefore: 'Sit in the ',
    sentenceAfter: '.',
    sentenceTr: 'Gölgede otur.',
  },
  {
    id: 'ladder',
    word: 'ladder',
    tr: 'Merdiven',
    accentBg: '#ffedd5',
    sentenceBefore: 'Climb the ',
    sentenceAfter: '.',
    sentenceTr: 'Merdivene tırman.',
  },
  {
    id: 'window',
    word: 'window',
    tr: 'Pencere',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Open the ',
    sentenceAfter: '.',
    sentenceTr: 'Pencereyi aç.',
  },
  {
    id: 'wooden',
    word: 'wooden',
    tr: 'Ahşap',
    accentBg: '#ffedd5',
    sentenceBefore: 'A small ',
    sentenceAfter: ' chair.',
    sentenceTr: 'Küçük ahşap bir sandalye.',
  },
  {
    id: 'pillow',
    word: 'pillow',
    tr: 'Yastık',
    accentBg: '#e0e7ff',
    sentenceBefore: 'My ',
    sentenceAfter: ' is soft.',
    sentenceTr: 'Yastığım yumuşak.',
  },
  {
    id: 'blanket',
    word: 'blanket',
    tr: 'Battaniye',
    accentBg: '#fce7f3',
    sentenceBefore: 'Take the warm ',
    sentenceAfter: '.',
    sentenceTr: 'Sıcak battaniyeyi al.',
  },
  {
    id: 'sleepy',
    word: 'sleepy',
    tr: 'Uykulu',
    accentBg: '#e0e7ff',
    sentenceBefore: 'The cat is ',
    sentenceAfter: '.',
    sentenceTr: 'Kedi uykulu.',
  },
  {
    id: 'brave',
    word: 'brave',
    tr: 'Cesur',
    accentBg: '#fef3c7',
    sentenceBefore: 'You are very ',
    sentenceAfter: '.',
    sentenceTr: 'Sen çok cesursun.',
  },
  {
    id: 'explore',
    word: 'explore',
    tr: 'Keşfetmek',
    accentBg: '#cffafe',
    sentenceBefore: 'Let us ',
    sentenceAfter: ' together.',
    sentenceTr: 'Birlikte keşfedelim.',
  },
  {
    id: 'discover',
    word: 'discover',
    tr: 'Keşfetmek / Bulmak',
    accentBg: '#e0f2fe',
    sentenceBefore: 'We ',
    sentenceAfter: ' new islands.',
    sentenceTr: 'Yeni adalar keşfediyoruz.',
  },
  {
    id: 'dig',
    word: 'dig',
    tr: 'Kazmak',
    accentBg: '#e2e8f0',
    sentenceBefore: 'Miners ',
    sentenceAfter: ' deep caves.',
    sentenceTr: 'Madenciler derin mağaralar kazar.',
  },
  {
    id: 'grow',
    word: 'grow',
    tr: 'Büyümek',
    accentBg: '#fef9c3',
    sentenceBefore: 'Green plants ',
    sentenceAfter: ' fast.',
    sentenceTr: 'Yeşil bitkiler hızlı büyür.',
  },
  {
    id: 'cook',
    word: 'cook',
    tr: 'Pişirmek',
    accentBg: '#ffedd5',
    sentenceBefore: 'I ',
    sentenceAfter: ' warm soup.',
    sentenceTr: 'Sıcak çorba pişiriyorum.',
  },
  {
    id: 'share',
    word: 'share',
    tr: 'Paylaşmak',
    accentBg: '#fee2e2',
    sentenceBefore: 'Friends ',
    sentenceAfter: ' sweet apples.',
    sentenceTr: 'Arkadaşlar tatlı elmaları paylaşır.',
  },
  {
    id: 'trade',
    word: 'trade',
    tr: 'Takas Yapmak',
    accentBg: '#dcfce7',
    sentenceBefore: 'We ',
    sentenceAfter: ' wheat.',
    sentenceTr: 'Buğday takas ediyoruz.',
  },
  {
    id: 'smile',
    word: 'smile',
    tr: 'Gülümsemek',
    accentBg: '#fef9c3',
    sentenceBefore: 'I see your ',
    sentenceAfter: '.',
    sentenceTr: 'Gülümsemeni görüyorum.',
  },
  {
    id: 'jump',
    word: 'jump',
    tr: 'Zıplamak',
    accentBg: '#dcfce7',
    sentenceBefore: 'Can you ',
    sentenceAfter: ' high?',
    sentenceTr: 'Yükseğe zıplayabilir misin?',
  },
  {
    id: 'fly',
    word: 'fly',
    tr: 'Uçmak',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Watch the drone ',
    sentenceAfter: '.',
    sentenceTr: 'Dronun uçuşunu izle.',
  },
  {
    id: 'ocean',
    word: 'ocean',
    tr: 'Okyanus',
    accentBg: '#cffafe',
    sentenceBefore: 'The ',
    sentenceAfter: ' is blue.',
    sentenceTr: 'Okyanus mavidir.',
  },
  {
    id: 'beach',
    word: 'beach',
    tr: 'Kumsal',
    accentBg: '#fef3c7',
    sentenceBefore: 'Walk on the ',
    sentenceAfter: '.',
    sentenceTr: 'Kumsalda yürü.',
  },
  {
    id: 'cave',
    word: 'cave',
    tr: 'Mağara',
    accentBg: '#e2e8f0',
    sentenceBefore: 'Look inside the ',
    sentenceAfter: '.',
    sentenceTr: 'Mağaranın içine bak.',
  },
  {
    id: 'compass',
    word: 'compass',
    tr: 'Pusula',
    accentBg: '#ffedd5',
    sentenceBefore: 'Use your ',
    sentenceAfter: '.',
    sentenceTr: 'Pusulanı kullan.',
  },
  {
    id: 'garden',
    word: 'garden',
    tr: 'Bahçe',
    accentBg: '#fce7f3',
    sentenceBefore: 'Look at my ',
    sentenceAfter: '.',
    sentenceTr: 'Bahçeme bak.',
  },
  {
    id: 'carrot',
    word: 'carrot',
    tr: 'Havuç',
    accentBg: '#ffedd5',
    sentenceBefore: 'Eat a crunchy ',
    sentenceAfter: '.',
    sentenceTr: 'Çıtır bir havuç ye.',
  },
  {
    id: 'bread',
    word: 'bread',
    tr: 'Ekmek',
    accentBg: '#fef3c7',
    sentenceBefore: 'I like warm ',
    sentenceAfter: '.',
    sentenceTr: 'Sıcak ekmeği severim.',
  },
  {
    id: 'milk',
    word: 'milk',
    tr: 'Süt',
    accentBg: '#f1f5f9',
    sentenceBefore: 'I drink cold ',
    sentenceAfter: '.',
    sentenceTr: 'Soğuk süt içerim.',
  },
  {
    id: 'bottle',
    word: 'bottle',
    tr: 'Şişe',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Fill the water ',
    sentenceAfter: '.',
    sentenceTr: 'Su şişesini doldur.',
  },
  {
    id: 'glass',
    word: 'glass',
    tr: 'Bardak',
    accentBg: '#cffafe',
    sentenceBefore: 'Drink a ',
    sentenceAfter: ' of milk.',
    sentenceTr: 'Bir bardak süt iç.',
  },
  {
    id: 'pour',
    word: 'pour',
    tr: 'Dökmek',
    accentBg: '#e0f2fe',
    sentenceBefore: 'Please ',
    sentenceAfter: ' fresh water.',
    sentenceTr: 'Lütfen taze su dök.',
  },
  {
    id: 'clean',
    word: 'clean',
    tr: 'Temiz',
    accentBg: '#dcfce7',
    sentenceBefore: 'Keep your hands ',
    sentenceAfter: '.',
    sentenceTr: 'Ellerini temiz tut.',
  },
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dailyStorageKey(dateKey: string): string {
  return `ezgi_ada_daily_quest_${dateKey}`;
}

const SUPER_EXPLORER_STORAGE_KEY = 'ezgi_ada_super_explorer_unlocked';

export function isSuperExplorerUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SUPER_EXPLORER_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function unlockSuperExplorerForever(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SUPER_EXPLORER_STORAGE_KEY, 'true');
  } catch {
    // ignore
  }
}

export function loadDailyQuestProgress(dateKey = getTodayDateKey()): DailyQuestProgress {
  const empty: DailyQuestProgress = {
    date: dateKey,
    englishDone: 0,
    mathDone: 0,
    learnedWordIds: [],
    droneUnlocked: false,
    rewardClaimed: false,
    englishMapAwarded: false,
    mathMapAwarded: false,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(dailyStorageKey(dateKey));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyQuestProgress>;
    if (parsed.date !== dateKey) return empty;
    return {
      date: dateKey,
      englishDone: typeof parsed.englishDone === 'number' ? Math.max(0, parsed.englishDone) : 0,
      mathDone: typeof parsed.mathDone === 'number' ? Math.max(0, parsed.mathDone) : 0,
      learnedWordIds: Array.isArray(parsed.learnedWordIds) ? parsed.learnedWordIds : [],
      droneUnlocked: Boolean(parsed.droneUnlocked),
      rewardClaimed: Boolean(parsed.rewardClaimed),
      englishMapAwarded: Boolean(parsed.englishMapAwarded),
      mathMapAwarded: Boolean(parsed.mathMapAwarded),
    };
  } catch {
    return empty;
  }
}

export function saveDailyQuestProgress(progress: DailyQuestProgress): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(dailyStorageKey(progress.date), JSON.stringify(progress));
  } catch {
    // ignore
  }
}

export function isDailyGoalComplete(p: DailyQuestProgress): boolean {
  return p.englishDone >= DAILY_ENGLISH_GOAL && p.mathDone >= DAILY_MATH_GOAL;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getDailyWordsForDate(dateKey = getTodayDateKey()): EnglishWordItem[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) | 0;
  }
  const rng = seededRandom(Math.abs(hash) + 17);
  const copy = [...ENGLISH_WORD_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, DAILY_ENGLISH_GOAL);
}

export function pickNextEnglishQuestion(progress: DailyQuestProgress): EnglishQuizQuestion {
  const dailyTen = getDailyWordsForDate(progress.date);
  const learnedSet = new Set(progress.learnedWordIds);
  const remaining = dailyTen.filter((w) => !learnedSet.has(w.id));
  const poolToPick = remaining.length > 0 ? remaining : ENGLISH_WORD_POOL;
  const target = poolToPick[Math.floor(Math.random() * poolToPick.length)];

  const distractors: EnglishWordItem[] = [];
  const shuffledPool = [...ENGLISH_WORD_POOL].sort(() => Math.random() - 0.5);
  for (const item of shuffledPool) {
    if (item.id !== target.id && distractors.length < 2) {
      distractors.push(item);
    }
  }
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates a pair (a, b) for 2nd-grade addition WITHOUT carrying (eldesiz toplama).
 * Invariant: (a % 10) + (b % 10) <= 9 AND a + b < 100.
 */
function pickNoCarryAdditionPair(
  minA: number,
  maxA: number,
  minB: number,
  maxB: number
): [number, number] {
  for (let tries = 0; tries < 90; tries++) {
    const a = randInt(minA, maxA);
    const b = randInt(minB, maxB);
    if (
      (a % 10) + (b % 10) <= 9 &&
      a + b < 100 &&
      Math.floor(a / 10) + Math.floor(b / 10) <= 9
    ) {
      return [a, b];
    }
  }
  return [13, 15];
}

/**
 * Generates a pair (a, b) for 2nd-grade subtraction WITHOUT borrowing (onluk bozmadan çıkarma).
 * Invariant: a > b AND (a % 10) >= (b % 10).
 */
function pickNoBorrowSubtractionPair(
  minA: number,
  maxA: number,
  minB: number
): [number, number] {
  for (let tries = 0; tries < 90; tries++) {
    const a = randInt(minA, maxA);
    const b = randInt(minB, a - 1);
    if (a > b && (a % 10) >= (b % 10) && a - b >= 2) {
      return [a, b];
    }
  }
  return [26, 12];
}

function buildMathChoices(answer: number, allowZero = false, maxVal = 99): number[] {
  const minAllowed = allowZero ? 0 : 1;
  const candidates = new Set<number>([answer]);
  const offsets = [1, -1, 2, -2, 3, -3, 10, -10, 4];
  const shuffledOffsets = [...offsets].sort(() => Math.random() - 0.5);
  for (const off of shuffledOffsets) {
    if (candidates.size >= 3) break;
    const val = answer + off;
    if (val >= minAllowed && val <= maxVal && !candidates.has(val)) {
      candidates.add(val);
    }
  }
  let fallback = 1;
  while (candidates.size < 3) {
    const up = answer + fallback;
    const down = answer - fallback;
    if (up <= maxVal && !candidates.has(up)) {
      candidates.add(up);
    } else if (down >= minAllowed && !candidates.has(down)) {
      candidates.add(down);
    }
    fallback++;
  }
  return Array.from(candidates).sort(() => Math.random() - 0.5);
}

function splitIntoTLNotes(amount: number): number[] {
  const denoms = [20, 10, 5, 1];
  const result: number[] = [];
  let rem = Math.max(1, Math.floor(amount));
  for (const d of denoms) {
    while (rem >= d) {
      result.push(d);
      rem -= d;
    }
  }
  return result;
}

function generateLiquidProblem(): MathProblem {
  const templateIdx = randInt(0, 6);

  if (templateIdx === 0) {
    const a = randInt(2, 4);
    const b = a;
    const answer = a + b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Bir sürahi ${a} bardak su alıyor. İki sürahiyi doldurmak için kaç bardak su gerekir?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'bardak',
      liquidName: 'Su',
      liquidColor: '#38bdf8',
      visualKind: 'two_jugs_add',
      hint: `İki sürahi için ${a} bardak ile ${b} bardağı toplayabilirsin!`,
    };
  }

  if (templateIdx === 1) {
    const [a, b] = pickNoCarryAdditionPair(11, 44, 11, 44);
    const answer = a + b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Çiçekleri sulamak için kovaya önce ${a} litre, sonra ${b} litre su koyduk. Kovada toplam kaç litre su oldu?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'litre',
      liquidName: 'Su',
      liquidColor: '#0ea5e9',
      visualKind: 'two_buckets_add',
      hint: `Önce birlikleri (${a % 10} + ${b % 10}), sonra onlukları topla!`,
    };
  }

  if (templateIdx === 2) {
    const [a, b] = pickNoCarryAdditionPair(11, 35, 11, 34);
    const answer = a + b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Ezgi Ada piknik için ${a} şişe süt ve ${b} şişe meyve suyu hazırladı. Toplam kaç şişe içecek oldu?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'şişe',
      liquidName: 'Süt & Meyve Suyu',
      liquidColor: '#fb923c',
      visualKind: 'two_bottles_add',
      hint: `${a} ile ${b} sayısını birliklerden başlayarak topla!`,
    };
  }

  if (templateIdx === 3) {
    const [a, b] = pickNoCarryAdditionPair(12, 34, 3, 6);
    const answer = a + b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Sürahide ${a} bardak limonata vardı. Üzerine ${b} bardak daha limonata ekledik. Sürahide toplam kaç bardak limonata oldu?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'bardak',
      liquidName: 'Limonata',
      liquidColor: '#facc15',
      visualKind: 'jug_plus_cups_add',
      hint: `${a} bardağın üzerine ${b} bardak daha say!`,
    };
  }

  if (templateIdx === 4) {
    const [a, b] = pickNoBorrowSubtractionPair(23, 49, 11);
    const answer = a - b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Buzdolabındaki büyük şişede ${a} bardak süt vardı. ${b} bardağını içtik. Geriye kaç bardak süt kaldı?`,
      operation: 'sub',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'bardak',
      liquidName: 'Süt',
      liquidColor: '#e2e8f0',
      visualKind: 'bottle_drink_sub',
      hint: `Önce birlikleri çıkar (${a % 10} - ${b % 10}), sonra onlukları çıkar!`,
    };
  }

  if (templateIdx === 5) {
    const [a, b] = pickNoBorrowSubtractionPair(24, 58, 12);
    const answer = a - b;
    return {
      id: `math-liq-${Date.now()}-${Math.random()}`,
      topic: 'liquid',
      topicLabel: 'Sıvı Ölçme Problemi',
      story: `Bahçe kovasında ${a} litre su vardı. Tarladaki ekinleri sulamak için ${b} litresini kullandık. Kovada kaç litre su kaldı?`,
      operation: 'sub',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'litre',
      liquidName: 'Su',
      liquidColor: '#38bdf8',
      visualKind: 'bucket_water_sub',
      hint: `${a} litreden ${b} litreyi çıkararak kalanı bulabilirsin!`,
    };
  }

  const [a, b] = pickNoBorrowSubtractionPair(16, 39, 4);
  const answer = a - b;
  return {
    id: `math-liq-${Date.now()}-${Math.random()}`,
    topic: 'liquid',
    topicLabel: 'Sıvı Ölçme Problemi',
    story: `Büyük sürahide ${a} bardak ayran vardı. Köylülere ${b} bardak ayran ikram ettik. Sürahide kaç bardak ayran kaldı?`,
    operation: 'sub',
    a,
    b,
    answer,
    choices: buildMathChoices(answer),
    unit: 'bardak',
    liquidName: 'Ayran',
    liquidColor: '#f8fafc',
    visualKind: 'jug_share_sub',
    hint: `Birliklerden ${a % 10} - ${b % 10} işlemini yaparak başla!`,
  };
}

function generateMoneyProblem(): MathProblem {
  const templateIdx = randInt(0, 3);

  if (templateIdx === 0) {
    const [a, b] = pickNoCarryAdditionPair(12, 34, 11, 25);
    const answer = a + b;
    return {
      id: `math-money-${Date.now()}-${Math.random()}`,
      topic: 'money',
      topicLabel: 'Paralarımız (TL)',
      story: `Kumbaramda ${a} TL vardı, babam ${b} TL daha verdi. Toplam kaç TL oldu?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'TL',
      moneyGroupA: splitIntoTLNotes(a),
      moneyGroupB: splitIntoTLNotes(b),
      hint: `Önce birlikleri (${a % 10} + ${b % 10}), sonra onlukları topla!`,
    };
  }

  if (templateIdx === 1) {
    const [a, b] = pickNoCarryAdditionPair(11, 35, 11, 24);
    const answer = a + b;
    return {
      id: `math-money-${Date.now()}-${Math.random()}`,
      topic: 'money',
      topicLabel: 'Paralarımız (TL)',
      story: `Kırtasiyeden ${a} TL'ye boya kalemi ve ${b} TL'ye resim defteri aldım. Toplam kaç TL ödedim?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'TL',
      moneyGroupA: splitIntoTLNotes(a),
      moneyGroupB: splitIntoTLNotes(b),
      hint: `${a} TL ile ${b} TL'yi eldesiz olarak topla!`,
    };
  }

  if (templateIdx === 2) {
    const [a, b] = pickNoBorrowSubtractionPair(25, 49, 11);
    const answer = a - b;
    return {
      id: `math-money-${Date.now()}-${Math.random()}`,
      topic: 'money',
      topicLabel: 'Paralarımız (TL)',
      story: `${a} TL paramın ${b} TL'si ile hikaye kitabı aldım. Geriye kaç TL kaldı?`,
      operation: 'sub',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'TL',
      moneyGroupA: splitIntoTLNotes(a),
      moneyGroupB: splitIntoTLNotes(b),
      hint: `Önce birlikleri çıkar (${a % 10} - ${b % 10}), sonra onlukları çıkar!`,
    };
  }

  const [a, b] = pickNoBorrowSubtractionPair(23, 48, 11);
  const answer = a - b;
  return {
    id: `math-money-${Date.now()}-${Math.random()}`,
    topic: 'money',
    topicLabel: 'Paralarımız (TL)',
    story: `Cüzdanımda ${a} TL vardı. Marketten ${b} TL'lik meyve aldım. Cüzdanımda kaç TL kaldı?`,
    operation: 'sub',
    a,
    b,
    answer,
    choices: buildMathChoices(answer),
    unit: 'TL',
    moneyGroupA: splitIntoTLNotes(a),
    moneyGroupB: splitIntoTLNotes(b),
    hint: `${a} liradan ${b} lirayı çıkararak kalanı bul!`,
  };
}

function generateTimeProblem(): MathProblem {
  const mode: 'read' | 'pick_clock' = Math.random() < 0.55 ? 'read' : 'pick_clock';
  const targetHour = randInt(1, 11);
  const targetMinute: 0 | 30 = Math.random() < 0.5 ? 0 : 30;
  const nextHour = targetHour === 12 ? 1 : targetHour + 1;

  if (mode === 'read') {
    const choices = buildMathChoices(targetHour, false, 12);
    const choiceLabels = choices.map((h) =>
      targetMinute === 30 ? `${h} buçuk` : `Saat ${h}`
    );
    return {
      id: `math-time-${Date.now()}-${Math.random()}`,
      topic: 'time',
      topicLabel: 'Zaman Ölçme (Saatler)',
      story:
        targetMinute === 30
          ? `Yelkovan 6'nın üzerinde, akrep ${targetHour} ile ${nextHour}'ün arasında. Saat kaçtır?`
          : `Yelkovan 12'nin üzerinde, akrep ${targetHour}'ün üzerinde. Saat kaçtır?`,
      operation: 'read',
      a: targetHour,
      b: targetMinute,
      answer: targetHour,
      choices,
      choiceLabels,
      unit: '',
      timeVisual: {
        mode: 'read',
        hour: targetHour,
        minute: targetMinute,
      },
      hint:
        targetMinute === 30
          ? 'Yelkovan 6 üzerinde olduğunda buçuk olur, küçük sayıya bakarız!'
          : 'Yelkovan 12 üzerinde olduğunda tam saattir, akrep hangi sayıyı gösteriyorsa saat odur!',
    };
  }

  // Pick the matching clock among 3 analog clocks
  const distractorHours = buildMathChoices(targetHour, false, 12).filter(
    (h) => h !== targetHour
  );
  const altMinute: 0 | 30 = targetMinute === 30 ? 0 : 30;
  const rawPool: ClockChoiceOption[] = [
    {
      value: targetHour,
      hour: targetHour,
      minute: targetMinute,
      label: targetMinute === 30 ? `${targetHour} buçuk` : `Saat ${targetHour}`,
    },
    {
      value: distractorHours[0],
      hour: distractorHours[0],
      minute: targetMinute,
      label: targetMinute === 30 ? `${distractorHours[0]} buçuk` : `Saat ${distractorHours[0]}`,
    },
    {
      value: distractorHours[1],
      hour: distractorHours[1],
      minute: altMinute,
      label:
        targetMinute === 30
          ? `Saat ${distractorHours[1]}`
          : `${distractorHours[1]} buçuk`,
    },
  ];
  const clockPool = rawPool.sort(() => Math.random() - 0.5);

  return {
    id: `math-time-${Date.now()}-${Math.random()}`,
    topic: 'time',
    topicLabel: 'Zaman Ölçme (Saatler)',
    story:
      targetMinute === 30
        ? `Aşağıdaki saatlerden hangisi saat ${targetHour} buçuğu gösteriyor?`
        : `Aşağıdaki saatlerden hangisi saat ${targetHour}'ü gösteriyor?`,
    operation: 'read',
    a: targetHour,
    b: targetMinute,
    answer: targetHour,
    choices: clockPool.map((c) => c.value),
    unit: '',
    timeVisual: {
      mode: 'pick_clock',
      hour: targetHour,
      minute: targetMinute,
      clockChoices: clockPool,
    },
    hint:
      targetMinute === 30
        ? `Uzun kol (yelkovan) 6'da, kısa kol (akrep) ${targetHour} ile ${nextHour} arasında olmalı!`
        : `Uzun kol (yelkovan) 12'de, kısa kol (akrep) ${targetHour} üzerinde olmalı!`,
  };
}

function generateLengthProblem(): MathProblem {
  const templateIdx = randInt(0, 2);

  if (templateIdx === 0) {
    const [a, b] = pickNoCarryAdditionPair(5, 14, 2, 5);
    const answer = a + b;
    return {
      id: `math-len-${Date.now()}-${Math.random()}`,
      topic: 'length',
      topicLabel: 'Uzunluk Ölçme',
      story: `Masanın boyu ${a} karış, kitabın boyu ${b} karış. İkisi toplam kaç karıştır?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'karış',
      lengthVisual: {
        kind: 'karis',
        labelA: 'Masa',
        labelB: 'Kitap',
        valA: a,
        valB: b,
        unit: 'karış',
      },
      hint: `${a} karışın üzerine ${b} karış daha ekleyerek toplayabilirsin!`,
    };
  }

  if (templateIdx === 1) {
    const [a, b] = pickNoCarryAdditionPair(12, 34, 11, 24);
    const answer = a + b;
    return {
      id: `math-len-${Date.now()}-${Math.random()}`,
      topic: 'length',
      topicLabel: 'Uzunluk Ölçme',
      story: `Mavi kurdele ${a} cm, pembe kurdele ${b} cm uzunluğundadır. İkisinin toplam uzunluğu kaç cm'dir?`,
      operation: 'add',
      a,
      b,
      answer,
      choices: buildMathChoices(answer),
      unit: 'cm',
      lengthVisual: {
        kind: 'ruler',
        labelA: 'Mavi Kurdele',
        labelB: 'Pembe Kurdele',
        valA: a,
        valB: b,
        unit: 'cm',
      },
      hint: `Önce birlikleri (${a % 10} + ${b % 10}), sonra onlukları topla!`,
    };
  }

  const [a, b] = pickNoBorrowSubtractionPair(24, 48, 11);
  const answer = a - b;
  return {
    id: `math-len-${Date.now()}-${Math.random()}`,
    topic: 'length',
    topicLabel: 'Uzunluk Ölçme',
    story: `${a} metre uzunluğundaki bahçe yolunun ${b} metresini yürüdük. Geriye kaç metre yolumuz kaldı?`,
    operation: 'sub',
    a,
    b,
    answer,
    choices: buildMathChoices(answer),
    unit: 'metre',
    lengthVisual: {
      kind: 'ruler',
      labelA: 'Toplam Yol',
      labelB: 'Yürünen',
      valA: a,
      valB: b,
      unit: 'm',
    },
    hint: `${a} metreden ${b} metreyi çıkararak kalan yolu bul!`,
  };
}

function generateGeometryProblem(): MathProblem {
  const shapes: Array<{
    shape: 'triangle' | 'square' | 'rectangle' | 'circle';
    shapeName: string;
    corners: number;
    edges: number;
  }> = [
    { shape: 'triangle', shapeName: 'Üçgen', corners: 3, edges: 3 },
    { shape: 'square', shapeName: 'Kare', corners: 4, edges: 4 },
    { shape: 'rectangle', shapeName: 'Dikdörtgen', corners: 4, edges: 4 },
    { shape: 'circle', shapeName: 'Çember', corners: 0, edges: 0 },
  ];

  const picked = shapes[randInt(0, shapes.length - 1)];
  const askType: 'corner' | 'edge' = Math.random() < 0.5 ? 'corner' : 'edge';
  const answer = askType === 'corner' ? picked.corners : picked.edges;
  const unit = askType === 'corner' ? 'köşe' : 'kenar';

  return {
    id: `math-geo-${Date.now()}-${Math.random()}`,
    topic: 'geometry',
    topicLabel: 'Geometrik Şekiller',
    story:
      askType === 'corner'
        ? `Resimdeki ${picked.shapeName} şeklinin kaç köşesi vardır?`
        : `Resimdeki ${picked.shapeName} şeklinin kaç kenarı vardır?`,
    operation: 'count',
    a: answer,
    b: 0,
    answer,
    choices: buildMathChoices(answer, true, 8),
    unit,
    geometryVisual: {
      shape: picked.shape,
      shapeName: picked.shapeName,
      askType,
    },
    hint:
      picked.shape === 'circle'
        ? 'Çember yuvarlaktır; hiç düz kenarı ve köşesi yoktur!'
        : `Şeklin ${askType === 'corner' ? 'sivri köşe noktalarını' : 'düz kenar çizgilerini'} tek tek say!`,
  };
}

export function generateMathProblem(): MathProblem {
  const topics: MathTopic[] = ['liquid', 'money', 'time', 'length', 'geometry'];
  const picked = topics[randInt(0, topics.length - 1)];
  switch (picked) {
    case 'money':
      return generateMoneyProblem();
    case 'time':
      return generateTimeProblem();
    case 'length':
      return generateLengthProblem();
    case 'geometry':
      return generateGeometryProblem();
    case 'liquid':
    default:
      return generateLiquidProblem();
  }
}

export const generateLiquidMathProblem = generateMathProblem;

export function speakEnglishWordAndSentence(word: string, sentence: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = synth.getVoices();
    const enVoice =
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
      null;

    const u1 = new SpeechSynthesisUtterance(word);
    u1.lang = 'en-US';
    if (enVoice) u1.voice = enVoice;
    u1.rate = 0.78;
    u1.pitch = 1.08;

    const u2 = new SpeechSynthesisUtterance(sentence);
    u2.lang = 'en-US';
    if (enVoice) u2.voice = enVoice;
    u2.rate = 0.84;
    u2.pitch = 1.04;

    synth.speak(u1);
    synth.speak(u2);
  } catch {
    // ignore speech synthesis errors
  }
}

export function speakEnglishTextOnly(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = synth.getVoices();
    const enVoice =
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
      null;

    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (enVoice) u.voice = enVoice;
    u.rate = 0.82;
    u.pitch = 1.06;
    synth.speak(u);
  } catch {
    // ignore
  }
}

interface CumulativeLearningData {
  learnedWordIds: string[];
  solvedMathTopics: Record<MathTopic, number>;
  lastExamTimestamp: number;
  bigExamCompletedToday: boolean;
  examDateKey: string;
}

const CUMULATIVE_STORAGE_KEY = 'ezgi_ada_cumulative_learning_v1';
const RAINBOW_LEGEND_STORAGE_KEY = 'ezgi_ada_rainbow_legend_unlocked_v1';

export function loadCumulativeLearning(): CumulativeLearningData {
  const defaultVal: CumulativeLearningData = {
    learnedWordIds: [],
    solvedMathTopics: { liquid: 0, money: 0, time: 0, length: 0, geometry: 0 },
    lastExamTimestamp: 0,
    bigExamCompletedToday: false,
    examDateKey: getTodayDateKey(),
  };
  if (typeof window === 'undefined') return defaultVal;
  try {
    const raw = localStorage.getItem(CUMULATIVE_STORAGE_KEY);
    if (!raw) return defaultVal;
    const parsed = JSON.parse(raw) as Partial<CumulativeLearningData>;
    const today = getTodayDateKey();
    return {
      learnedWordIds: Array.isArray(parsed.learnedWordIds) ? parsed.learnedWordIds : [],
      solvedMathTopics: {
        liquid: Number(parsed.solvedMathTopics?.liquid) || 0,
        money: Number(parsed.solvedMathTopics?.money) || 0,
        time: Number(parsed.solvedMathTopics?.time) || 0,
        length: Number(parsed.solvedMathTopics?.length) || 0,
        geometry: Number(parsed.solvedMathTopics?.geometry) || 0,
      },
      lastExamTimestamp: Number(parsed.lastExamTimestamp) || 0,
      bigExamCompletedToday: parsed.examDateKey === today ? Boolean(parsed.bigExamCompletedToday) : false,
      examDateKey: today,
    };
  } catch {
    return defaultVal;
  }
}

export function saveCumulativeLearning(data: CumulativeLearningData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUMULATIVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function recordLearnedWordCumulative(wordId: string): void {
  const data = loadCumulativeLearning();
  if (!data.learnedWordIds.includes(wordId)) {
    data.learnedWordIds.push(wordId);
    saveCumulativeLearning(data);
  }
}

export function recordSolvedMathCumulative(topic: MathTopic): void {
  const data = loadCumulativeLearning();
  data.solvedMathTopics[topic] = (data.solvedMathTopics[topic] || 0) + 1;
  saveCumulativeLearning(data);
}

export function getCumulativeLearningStats() {
  const data = loadCumulativeLearning();
  const totalMath = Object.values(data.solvedMathTopics).reduce((acc, v) => acc + v, 0);
  return {
    learnedWordsCount: data.learnedWordIds.length,
    mathTopicsCount: totalMath,
  };
}

export function isBigExamReady(): boolean {
  const data = loadCumulativeLearning();
  if (data.bigExamCompletedToday) return false;
  const totalMath = Object.values(data.solvedMathTopics).reduce((acc, v) => acc + v, 0);
  const daysSinceLastExam = (Date.now() - data.lastExamTimestamp) / (1000 * 60 * 60 * 24);
  const enoughContent = data.learnedWordIds.length >= 20 && totalMath >= 10;
  const enoughTime = data.lastExamTimestamp === 0 || daysSinceLastExam >= 3;
  return enoughContent || (enoughTime && data.learnedWordIds.length >= 5);
}

export function getBigExamProgress() {
  const data = loadCumulativeLearning();
  const totalMath = Object.values(data.solvedMathTopics).reduce((acc, v) => acc + v, 0);
  return {
    wordsCount: data.learnedWordIds.length,
    mathCount: totalMath,
    ready: isBigExamReady(),
  };
}

export function generateBigExamQuestions(): Array<{ type: 'english'; question: EnglishQuizQuestion } | { type: 'math'; problem: MathProblem }> {
  const list: Array<{ type: 'english'; question: EnglishQuizQuestion } | { type: 'math'; problem: MathProblem }> = [];
  const data = loadCumulativeLearning();
  const pool = data.learnedWordIds.length >= 5
    ? ENGLISH_WORD_POOL.filter((w) => data.learnedWordIds.includes(w.id))
    : ENGLISH_WORD_POOL;

  // 5 English questions
  for (let i = 0; i < 5; i++) {
    const target = pool[Math.floor(Math.random() * pool.length)] || ENGLISH_WORD_POOL[0];
    const distractors = ENGLISH_WORD_POOL.filter((w) => w.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 2);
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    list.push({ type: 'english', question: { target, options } });
  }

  // 5 Math questions (spanning liquid, money, time, length, geometry)
  const mathTopics: MathTopic[] = ['liquid', 'money', 'time', 'length', 'geometry'];
  for (let i = 0; i < 5; i++) {
    const topic = mathTopics[i % mathTopics.length];
    let prob = generateMathProblem();
    // force topic match
    if (topic === 'liquid') prob = generateLiquidMathProblem();
    else if (topic === 'money') {
      // generate money
      const [a, b] = pickNoCarryAdditionPair(12, 34, 11, 25);
      prob = {
        id: `big-exam-money-${i}`,
        topic: 'money',
        topicLabel: 'Paralarımız (TL)',
        story: `Kumbaramda ${a} TL vardı, ${b} TL daha kazandım. Toplam kaç TL oldu?`,
        operation: 'add',
        a, b, answer: a + b, choices: buildMathChoices(a + b), unit: 'TL',
        moneyGroupA: splitIntoTLNotes(a), moneyGroupB: splitIntoTLNotes(b), hint: 'TL leri topla!',
      };
    } else if (topic === 'time') {
      prob = generateTimeProblem();
    } else if (topic === 'length') {
      prob = generateLengthProblem();
    } else {
      prob = generateGeometryProblem();
    }
    list.push({ type: 'math', problem: prob });
  }

  return list.sort(() => Math.random() - 0.5);
}

export function isRainbowLegendUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(RAINBOW_LEGEND_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function unlockRainbowLegendForever(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RAINBOW_LEGEND_STORAGE_KEY, 'true');
  } catch {
    // ignore
  }
}

export function markBigExamCompleted(): void {
  const data = loadCumulativeLearning();
  data.bigExamCompletedToday = true;
  data.lastExamTimestamp = Date.now();
  saveCumulativeLearning(data);
  unlockRainbowLegendForever();
}

