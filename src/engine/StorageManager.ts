import { AvatarAppearance, DEFAULT_APPEARANCE } from './RemotePlayer';

export interface PlayerProfile {
  playerId: string;
  playerName: string;
  isOwner: boolean;
  appearance: AvatarAppearance;
}

const PROFILE_KEY = 'voxel_player_profile_v2';

export function isBabosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';

  // 1. Explicit Xiaomi Mi 10T models in User-Agent
  // Xiaomi Mi 10T 5G models: M2007J3SY, M2007J3SG, M2007J3SI, "10T", "Mi 10T"
  const isMi10T = /10T|M2007J3SY|M2007J3SG|M2007J3SI|Mi\s*10T/i.test(ua);
  if (isMi10T) return true;

  // 2. URL query override for instant testing: ?user=babos or ?babo=1 or ?device=10t
  const params = new URLSearchParams(window.location.search);
  const u = (params.get('user') || params.get('player') || '').toLowerCase();
  if (u === 'babos' || u === 'babo' || params.get('babo') === '1' || params.get('device') === '10t') {
    return true;
  }

  // 3. Screen and GPU signature for Xiaomi Mi 10T (1080x2400 / 20:9 ratio, Adreno 650)
  const w = window.innerWidth || document.documentElement.clientWidth || screen.width;
  const h = window.innerHeight || document.documentElement.clientHeight || screen.height;
  const maxDim = Math.max(w, h);
  const minDim = Math.min(w, h);
  const aspect = maxDim / (minDim || 1);
  const isAspect20_9 = Math.abs(aspect - (2400 / 1080)) < 0.12;

  let isAdreno650 = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) as string) || '';
        if (/Adreno.*650/i.test(renderer)) {
          isAdreno650 = true;
        }
      }
    }
  } catch {
    // ignore
  }

  if (isAdreno650 && /Android/i.test(ua)) return true;
  if (/Xiaomi|Redmi/i.test(ua) && isAspect20_9) return true;

  return false;
}

export function isGalaxyTabA9(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isSamTab = /SM-X110|SM-X115|Galaxy Tab/i.test(ua);
  const w = window.innerWidth || document.documentElement.clientWidth || screen.width;
  const h = window.innerHeight || document.documentElement.clientHeight || screen.height;
  const isResMatch = (w === 1340 && h === 800) || (w === 800 && h === 1340) || (screen.width === 1340 && screen.height === 800) || (screen.width === 800 && screen.height === 1340);
  
  let isMali = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) as string) || '';
        if (/Mali-G52|Mali/i.test(renderer)) {
          isMali = true;
        }
      }
    }
  } catch {
    // ignore
  }

  const params = new URLSearchParams(window.location.search);
  const u = (params.get('user') || params.get('player') || '').toLowerCase();
  if (u === 'ezgi' || u === 'ezgiada' || params.get('owner') === '1') return true;

  return isSamTab || (isResMatch && (/Android/i.test(ua) || isMali));
}

export function getDetectedDeviceLabel(): string {
  if (isBabosDevice()) return 'Xiaomi Mi 10T (Baboş)';
  if (isGalaxyTabA9()) return 'Samsung Galaxy Tab A9 (Ezgi Ada)';
  return 'Standart Cihaz';
}

export const BABOS_APPEARANCE: AvatarAppearance = {
  ...DEFAULT_APPEARANCE,
  hairStyle: 'short',
  hairColor: '#1e293b',
  skinColor: '#f3c59a',
  faceStyle: 'cool',
  eyeColor: '#0284c7',
  mouthStyle: 'smile',
  blush: false,
  shirtColor: '#0f172a',
  pantsColor: '#1e293b',
  dressStyle: 'pants',
  backAccessory: 'none',
  shoeColor: '#0f172a',
  outfitId: 'casual',
  ownerCrown: false,
};

export const EZGI_APPEARANCE: AvatarAppearance = {
  ...DEFAULT_APPEARANCE,
  hairStyle: 'bangs',
  hairColor: '#4c1d95',
  skinColor: '#f6d0b1',
  faceStyle: 'starry',
  eyeColor: '#4c1d95',
  mouthStyle: 'cat_w',
  blush: true,
  blushColor: '#f472b6',
  hatAccessory: 'kuromi_jester',
  hatColor: '#4c1d95',
  hatAccentColor: '#f472b6',
  shirtColor: '#f472b6',
  pantsColor: '#4c1d95',
  dressStyle: 'frilly_skirt',
  backAccessory: 'cute_backpack',
  shoeColor: '#4c1d95',
  outfitId: 'casual',
  ownerCrown: true,
};

export const ELA_APPEARANCE: AvatarAppearance = {
  ...DEFAULT_APPEARANCE,
  hairStyle: 'twin_tails',
  hairColor: '#78350f',
  skinColor: '#fde2c4',
  faceStyle: 'heart',
  eyeColor: '#0284c7',
  mouthStyle: 'happy',
  blush: true,
  blushColor: '#fda4af',
  hatAccessory: 'big_bow',
  hatColor: '#ec4899',
  hatAccentColor: '#fde047',
  shirtColor: '#a855f7',
  pantsColor: '#ec4899',
  dressStyle: 'frilly_skirt',
  backAccessory: 'cute_backpack',
  shoeColor: '#7c3aed',
  outfitId: 'casual',
  ownerCrown: false,
};

export function getSavedAppearanceForPlayer(playerName: string): AvatarAppearance {
  const clean = playerName.toLowerCase().trim();
  const key = `voxel_player_appearance_${clean}`;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_APPEARANCE, ...parsed };
        }
      }
    } catch {
      // ignore
    }
  }
  if (clean.includes('babo')) return { ...BABOS_APPEARANCE };
  if (clean.includes('ela')) return { ...ELA_APPEARANCE };
  return { ...EZGI_APPEARANCE };
}

export function saveAppearanceForPlayer(playerName: string, appearance: AvatarAppearance): void {
  const clean = playerName.toLowerCase().trim();
  const key = `voxel_player_appearance_${clean}`;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(appearance));
    } catch {
      // ignore
    }
  }
}

export function getDefaultPlayerProfile(): PlayerProfile {
  const isBabos = isBabosDevice();
  const isEzgi = isGalaxyTabA9();

  let defaultName = 'Ezgi Ada';
  let isOwner = true;

  if (isBabos) {
    defaultName = 'Baboş';
  } else if (isEzgi) {
    defaultName = 'Ezgi Ada';
  }

  const defaultAppearance: AvatarAppearance = getSavedAppearanceForPlayer(defaultName);

  let playerId = '';
  try {
    playerId = localStorage.getItem('voxel_player_uuid') || '';
    if (!playerId) {
      playerId = `player-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('voxel_player_uuid', playerId);
    }
  } catch {
    playerId = `player-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  return {
    playerId,
    playerName: defaultName,
    isOwner,
    appearance: defaultAppearance,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  if (typeof window === 'undefined') return getDefaultPlayerProfile();
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    const isBabos = isBabosDevice();
    const isEzgi = isGalaxyTabA9();

    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const defaults = getDefaultPlayerProfile();
      let isOwner = defaults.isOwner || Boolean(parsed.isOwner);
      const rawName = typeof parsed.playerName === 'string' ? parsed.playerName.trim() : '';

      let playerName = rawName || defaults.playerName;
      let appearance: AvatarAppearance = {
        ...getSavedAppearanceForPlayer(playerName),
        ...(parsed.appearance || {}),
      };

      // Device-specific automatic recognition enforcement
      if (isBabos) {
        if (!rawName || /^Oyuncu-\d+$/i.test(rawName)) {
          playerName = 'Baboş';
          appearance = getSavedAppearanceForPlayer('Baboş');
        }
        isOwner = true;
      } else if (isEzgi) {
        if (!rawName || /^Oyuncu-\d+$/i.test(rawName)) {
          playerName = 'Ezgi Ada';
          appearance = getSavedAppearanceForPlayer('Ezgi Ada');
        }
        isOwner = true;
      }

      if (isOwner && appearance.ownerCrown === undefined && playerName === 'Ezgi Ada') {
        appearance.ownerCrown = true;
      }

      const next: PlayerProfile = {
        playerId: parsed.playerId || defaults.playerId,
        playerName,
        isOwner,
        appearance,
      };

      if ((isBabos || isEzgi) && (next.playerName !== rawName || !parsed.isOwner)) {
        savePlayerProfile(next);
      }
      return next;
    }
  } catch {
    // ignore
  }
  const def = getDefaultPlayerProfile();
  savePlayerProfile(def);
  return def;
}

export function savePlayerProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem('voxel_player_name', profile.playerName);
    localStorage.setItem('voxel_player_color', profile.appearance.shirtColor);
    localStorage.setItem('voxel_player_appearance', JSON.stringify(profile.appearance));
    if (profile.isOwner) {
      localStorage.setItem('voxel_is_owner', 'true');
    }
    // Also store in IndexedDB as double backup
    saveToIndexedDB('voxel_profile_db', 'profiles', 'current_profile', profile);
  } catch {
    // ignore
  }
}

export interface GalleryPhoto {
  id: string;
  dataUrl: string;
  createdAt: number;
}

const GALLERY_KEY = 'voxel_gallery_photos_v1';
const MAX_GALLERY_PHOTOS = 20;

export function loadGalleryPhotos(): GalleryPhoto[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GalleryPhoto[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === 'string' && typeof p.dataUrl === 'string');
  } catch {
    return [];
  }
}

export function saveGalleryPhoto(dataUrl: string): GalleryPhoto {
  const entry: GalleryPhoto = {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dataUrl,
    createdAt: Date.now(),
  };
  if (typeof window === 'undefined') return entry;
  const list = [entry, ...loadGalleryPhotos()].slice(0, MAX_GALLERY_PHOTOS);
  for (let limit = list.length; limit >= 1; limit--) {
    try {
      localStorage.setItem(GALLERY_KEY, JSON.stringify(list.slice(0, limit)));
      break;
    } catch {
      // Trim oldest if storage quota is tight
    }
  }
  return entry;
}

export function deleteGalleryPhoto(photoId: string): GalleryPhoto[] {
  const next = loadGalleryPhotos().filter((p) => p.id !== photoId);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(GALLERY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

// IndexedDB Helper for double backup
function openIndexedDB(dbName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveToIndexedDB(dbName: string, storeName: string, key: string, data: unknown): Promise<void> {
  try {
    const db = await openIndexedDB(dbName, storeName);
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(data, key);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback to localStorage already done
  }
}

export async function loadFromIndexedDB<T>(dbName: string, storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openIndexedDB(dbName, storeName);
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

// Export / Import all game state (backup)
export function exportGameBackupJson(): string {
  if (typeof window === 'undefined') return '{}';
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) {
      data[key] = localStorage.getItem(key) || '';
    }
  }
  return JSON.stringify(data, null, 2);
}

export function importGameBackupJson(jsonStr: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const data = JSON.parse(jsonStr) as Record<string, string>;
    if (!data || typeof data !== 'object') return false;
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === 'string') {
        localStorage.setItem(k, v);
      }
    }
    return true;
  } catch {
    return false;
  }
}
