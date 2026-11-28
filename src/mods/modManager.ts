import { BLOCKS } from '../engine/constants';

export type ModId =
  | 'pets'
  | 'kuromi_decor'
  | 'magic_items'
  | 'dinosaurs'
  | 'space_rocket'
  | 'underwater_mermaid'
  | 'super_vehicles'
  | 'castle_kingdom';

export type EnabledMods = Record<ModId, boolean>;

export interface ModDefinition {
  id: ModId;
  name: string;
  tagline: string;
  description: string;
  accentColor: string;
  badgeText: string;
  features: string[];
}

export const DEFAULT_ENABLED_MODS: EnabledMods = {
  pets: false,
  kuromi_decor: true,
  magic_items: true,
  dinosaurs: true,
  space_rocket: true,
  underwater_mermaid: true,
  super_vehicles: true,
  castle_kingdom: true,
};

export const MOD_CATALOG: ModDefinition[] = [
  {
    id: 'pets',
    name: 'Evcil Dostlar Modu',
    tagline: 'Kedi, Köpek ve Binilebilir Unicorn',
    description:
      'Çayır ve ev çevrende seni takip eden sevimli 3D voxel Yavru Kedi ve Yavru Köpek ile üzerine binip hızla gezebileceğin Unicorn ekler.',
    accentColor: '#f472b6',
    badgeText: 'Canlı Dostlar',
    features: [
      'Seni takip eden sevimli Yavru Kedi ve Yavru Köpek',
      'Üzerine binip hızlı koşabildiğin Gökkuşağı Unicorn',
      'Dokununca sevgi kalpleri ve özel ses efektleri',
    ],
  },
  {
    id: 'kuromi_decor',
    name: 'Kuromi & Rüya Dekor Modu',
    tagline: 'Pastel Mor/Pembe 3D Ev Eşyaları',
    description:
      'Evini süslemen için Kalpli Yatak, Neon Yıldız Lamba, Dev Kuromi Peluşu, Pasta Standı ve melodi çalan Müzik Kutusu ekler.',
    accentColor: '#c084fc',
    badgeText: '5 Özel Eşya',
    features: [
      'Kalpli Yatak (Uyu ve başlangıç noktası kaydet)',
      'Neon Yıldız Lamba & Dev Peluş Oyuncak',
      'Pasta Standı (+Can) ve melodi çalan Müzik Kutusu',
    ],
  },
  {
    id: 'magic_items',
    name: 'Sihirli Eşyalar Modu',
    tagline: 'İksirler & Eve Işınlanma Taşı',
    description:
      'Envanterine 45 saniye süren Yüksek Zıplama İksiri, Hız İksiri ve seni tek tıkla başlangıç evine götüren Işınlanma Taşı ekler.',
    accentColor: '#38bdf8',
    badgeText: '3 Sihirli Güç',
    features: [
      'Yüksek Zıplama İksiri (45 sn süper zıplama)',
      'Hız İksiri (45 sn süper hızlı koşu)',
      'Eve Işınlanma Taşı (Anında evine ışınlan)',
    ],
  },
  {
    id: 'dinosaurs',
    name: 'Sevimli Dinozorlar Modu',
    tagline: 'Barışçıl Voxel Dinozorlar',
    description:
      'Ormanlarda ve uzak adalarda dolaşan barışçıl uzun boyunlu Brachiosaurus ve üç boynuzlu Triceratops yavruları ekler.',
    accentColor: '#4ade80',
    badgeText: 'Keşif Modu',
    features: [
      'Orman ve Mercan Adasında sevimli Brachiosaurus',
      'Çayır ve tapınak çevresinde yavru Triceratops',
      'Dokunduğunda neşeli kükreme ve kalpler',
    ],
  },
  {
    id: 'space_rocket',
    name: 'Uzay ve Roket Modu',
    tagline: 'Gökyüzü Roketi, Kask & Yıldız Blokları',
    description:
      'Gökyüzüne doğru yükselip bulutların üzerine uçabileceğin Uzay Roketi, Astronot Kaskı ve parlayan Yıldız Blokları ekler.',
    accentColor: '#fbbf24',
    badgeText: 'Uzay Macerası',
    features: [
      'Gökyüzüne yükselen binilebilir Uzay Roketi',
      'Kafana takabileceğin parlayan Astronot Kaskı',
      'Evini aydınlatan parlayan Yıldız Blokları',
    ],
  },
  {
    id: 'underwater_mermaid',
    name: 'Okyanus Mercanları Modu',
    tagline: 'Renkli Mercan Blokları & Deniz Dekoru',
    description:
      'Envanterine renkli Pembe ve Mavi Mercan blokları ekler. Derin okyanus, Batık Gemi, dost yunuslar ve Sihirli Deniz Kızı Kolyesi tüm oyuncular için doğrudan açıktır!',
    accentColor: '#22d3ee',
    badgeText: 'Okyanus Dekoru',
    features: [
      'Pembe ve Mavi Mercan Blokları ile su altı dekoru',
      'Sihirli Deniz Kızı Kolyeleri herkese doğrudan açık',
      'Derin okyanusta dost yunuslar ve Batık Gemi keşfi',
    ],
  },
  {
    id: 'super_vehicles',
    name: 'Süper Araçlar Modu',
    tagline: 'Mini Yarış Arabası & Uçan Kaykay',
    description:
      'Çayırlarda ve köy yollarında hızla sürebileceğin Mini Yarış Arabası ile suyun üzerinden bile kayabilen Uçan Kaykay ekler.',
    accentColor: '#fb7185',
    badgeText: 'Sürüş Modu',
    features: [
      'Yüksek hızlı sürülebilen Mini Yarış Arabası',
      'Hem karada hem su yüzeyinde süzülen Uçan Kaykay',
      'Tüm arkadaşların seni aracınla birlikte görür',
    ],
  },
  {
    id: 'castle_kingdom',
    name: 'Şato ve Krallık Modu',
    tagline: 'Kale Burçları, Taht, Bayrak & Avize',
    description:
      'Kendi krallığını kurman için Kale Burçları, oturulabilen Kraliyet Tahtı, Şato Bayrağı, Asma Köprü ve Kraliyet Avizesi ekler.',
    accentColor: '#a78bfa',
    badgeText: '5 Krallık Yapısı',
    features: [
      'Kale Burçları ve Asma Köprü blokları',
      'Oturulabilen Kraliyet Tahtı & Şato Bayrağı',
      'Tavana veya duvara asılan parlayan Kraliyet Avizesi',
    ],
  },
];

export const MOD_BLOCK_MAP: Record<number, ModId> = {
  [BLOCKS.HEART_BED]: 'kuromi_decor',
  [BLOCKS.STAR_LAMP]: 'kuromi_decor',
  [BLOCKS.GIANT_PLUSH]: 'kuromi_decor',
  [BLOCKS.CAKE_STAND]: 'kuromi_decor',
  [BLOCKS.MUSIC_BOX]: 'kuromi_decor',
  [BLOCKS.JUMP_POTION]: 'magic_items',
  [BLOCKS.SPEED_POTION]: 'magic_items',
  [BLOCKS.HOME_TELEPORT_STONE]: 'magic_items',
  [BLOCKS.SPACE_ROCKET_ITEM]: 'space_rocket',
  [BLOCKS.ASTRONAUT_HELMET]: 'space_rocket',
  [BLOCKS.STAR_BLOCK]: 'space_rocket',
  [BLOCKS.CORAL_PINK]: 'underwater_mermaid',
  [BLOCKS.CORAL_BLUE]: 'underwater_mermaid',
  [BLOCKS.MINI_RACE_CAR]: 'super_vehicles',
  [BLOCKS.HOVERBOARD]: 'super_vehicles',
  [BLOCKS.CASTLE_BATTLEMENT]: 'castle_kingdom',
  [BLOCKS.ROYAL_THRONE]: 'castle_kingdom',
  [BLOCKS.CASTLE_FLAG]: 'castle_kingdom',
  [BLOCKS.DRAWBRIDGE]: 'castle_kingdom',
  [BLOCKS.ROYAL_CHANDELIER]: 'castle_kingdom',
};

const MOD_STORAGE_KEY = 'voxel_mod_packs_v1';

export function normalizeEnabledMods(raw?: Partial<Record<string, unknown>> | null): EnabledMods {
  return {
    pets: Boolean(raw?.pets),
    kuromi_decor: Boolean(raw?.kuromi_decor),
    magic_items: Boolean(raw?.magic_items),
    dinosaurs: Boolean(raw?.dinosaurs),
    space_rocket: Boolean(raw?.space_rocket),
    underwater_mermaid: Boolean(raw?.underwater_mermaid),
    super_vehicles: Boolean(raw?.super_vehicles),
    castle_kingdom: Boolean(raw?.castle_kingdom),
  };
}

export function loadEnabledMods(): EnabledMods {
  if (typeof window === 'undefined') return { ...DEFAULT_ENABLED_MODS };
  try {
    const raw = localStorage.getItem(MOD_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ENABLED_MODS };
    const parsed = JSON.parse(raw) as Partial<Record<ModId, unknown>>;
    return normalizeEnabledMods(parsed);
  } catch {
    return { ...DEFAULT_ENABLED_MODS };
  }
}

export function saveEnabledMods(mods: EnabledMods): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MOD_STORAGE_KEY, JSON.stringify(mods));
  } catch {
    // ignore storage quota errors
  }
}

export function countEnabledMods(mods: EnabledMods): number {
  return Object.values(mods).filter(Boolean).length;
}
