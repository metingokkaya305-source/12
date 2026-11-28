import { EnabledMods, normalizeEnabledMods } from '../mods/modManager';
import { AvatarAppearance, DEFAULT_APPEARANCE } from './RemotePlayer';
import { PlacedVehicleData } from './VehicleSystem';
import { BudgieState } from './VoxelBudgie';

export interface SnapshotContainerItem {
  name: string;
  color: string;
  itemId?: number;
}

export interface SnapshotHomeMarker {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  isStarter?: boolean;
}

export interface SnapshotFurnaceState {
  key: string;
  x: number;
  y: number;
  z: number;
  inputId: number | null;
  inputCount: number;
  fuelId: number | null;
  fuelCount: number;
  outputId: number | null;
  outputCount: number;
  burnTime: number;
  maxBurnTime: number;
  cookTime: number;
  maxCookTime: number;
}

export interface SnapshotTreasureHunt {
  id: string;
  title: string;
  biomeHint: string;
  kind: 'chest' | 'vein';
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

export interface SnapshotBotState {
  id: string;
  active: boolean;
  isOnline: boolean;
  state: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  stolenItems: number[];
  cabinStashedItems: number[];
  cabinReady: boolean;
}

export interface SnapshotBotsData {
  pelinFriendship: number;
  lastLockpickAt: number;
  theftHistory: {
    day: string;
    count: number;
    lastAt: number;
  };
  botStates: SnapshotBotState[];
}

export interface SnapshotPetCompanion {
  id: string;
  species: 'cat' | 'dog' | 'unicorn';
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SnapshotTamedDragon {
  name: string;
  hp: number;
  happiness: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lastRaidMonth: number;
}

export interface SnapshotPetsData {
  budgie: {
    state: BudgieState;
    x: number;
    y: number;
    z: number;
    activePhraseIdx: number;
  } | null;
  companions: SnapshotPetCompanion[];
  tamedDragon: SnapshotTamedDragon | null;
}

export interface SnapshotPlayerData {
  profile: {
    playerId: string;
    playerName: string;
    isOwner: boolean;
    appearance: AvatarAppearance;
  };
  position: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  health: number;
  energy: number;
  hotbarBlocks: number[];
  selectedSlot: number;
  playerBag: Record<number, number>;
}

export interface VoxelWorldSnapshot {
  format: 'voxel-world-snapshot-v1';
  exportedAt: string;
  roomId: string;
  worldSeed: number;
  timeOfDay: number;
  dayNightAuto: boolean;
  totalGameDays: number;
  activeMods: EnabledMods;
  blocks: Array<{ x: number; y: number; z: number; blockId: number }>;
  signs: Record<string, string>;
  frames: Record<string, string>;
  easels: Record<string, string>;
  homeMarkers: SnapshotHomeMarker[];
  lockedDoors: string[];
  exploredCells: string[];
  discoveredPois: string[];
  containers: Record<string, SnapshotContainerItem[]>;
  playerPlacedChests: string[];
  brokenWorldChests: string[];
  lockedChestOwners: Record<string, string>;
  treasureChests: Record<string, { openedAtMs: number; openedAtGameDay: number }>;
  activeTreasureHunt: SnapshotTreasureHunt | null;
  furnaces: Record<string, SnapshotFurnaceState>;
  vehicles: PlacedVehicleData[];
  player?: SnapshotPlayerData;
  bots?: SnapshotBotsData;
  pets?: SnapshotPetsData;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

export function normalizeWorldSnapshot(raw: unknown): VoxelWorldSnapshot | null {
  if (!isPlainObject(raw)) return null;

  // Support both our full snapshot format and server world export backups
  const hasBlocksArray = Array.isArray(raw.blocks);
  const hasSnapshotFormat = raw.format === 'voxel-world-snapshot-v1' || raw.version === 'voxel-world-v2';
  if (!hasBlocksArray && !hasSnapshotFormat) {
    return null;
  }

  const blocks: Array<{ x: number; y: number; z: number; blockId: number }> = [];
  if (Array.isArray(raw.blocks)) {
    for (const item of raw.blocks) {
      if (
        isPlainObject(item) &&
        typeof item.x === 'number' &&
        typeof item.y === 'number' &&
        typeof item.z === 'number' &&
        typeof item.blockId === 'number' &&
        Number.isFinite(item.x) &&
        Number.isFinite(item.y) &&
        Number.isFinite(item.z) &&
        Number.isFinite(item.blockId)
      ) {
        blocks.push({
          x: Math.floor(item.x),
          y: Math.floor(item.y),
          z: Math.floor(item.z),
          blockId: Math.floor(item.blockId),
        });
      }
    }
  }

  const signs: Record<string, string> = {};
  if (isPlainObject(raw.signs)) {
    for (const [k, v] of Object.entries(raw.signs)) {
      if (typeof v === 'string') signs[k] = v;
    }
  }

  const frames: Record<string, string> = {};
  if (isPlainObject(raw.frames)) {
    for (const [k, v] of Object.entries(raw.frames)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) frames[k] = v;
    }
  }

  const easels: Record<string, string> = {};
  if (isPlainObject(raw.easels)) {
    for (const [k, v] of Object.entries(raw.easels)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) easels[k] = v;
    }
  }

  const containers: Record<string, SnapshotContainerItem[]> = {};
  if (isPlainObject(raw.containers)) {
    for (const [k, v] of Object.entries(raw.containers)) {
      if (Array.isArray(v)) {
        containers[k] = v
          .filter((entry) => isPlainObject(entry) && typeof entry.name === 'string')
          .map((entry) => ({
            name: String(entry.name),
            color: typeof entry.color === 'string' ? entry.color : '#38bdf8',
            itemId: typeof entry.itemId === 'number' ? entry.itemId : undefined,
          }));
      }
    }
  }

  const homeMarkers: SnapshotHomeMarker[] = [];
  if (Array.isArray(raw.homeMarkers)) {
    for (const h of raw.homeMarkers) {
      if (
        isPlainObject(h) &&
        typeof h.id === 'string' &&
        typeof h.name === 'string' &&
        typeof h.x === 'number' &&
        typeof h.y === 'number' &&
        typeof h.z === 'number'
      ) {
        homeMarkers.push({
          id: h.id,
          name: h.name,
          x: h.x,
          y: h.y,
          z: h.z,
          isStarter: Boolean(h.isStarter),
        });
      }
    }
  }

  const vehicles: PlacedVehicleData[] = [];
  if (Array.isArray(raw.vehicles)) {
    for (const v of raw.vehicles) {
      if (
        isPlainObject(v) &&
        typeof v.id === 'string' &&
        (v.type === 'car' || v.type === 'hoverboard' || v.type === 'rocket') &&
        typeof v.x === 'number' &&
        typeof v.y === 'number' &&
        typeof v.z === 'number'
      ) {
        vehicles.push({
          id: v.id,
          type: v.type,
          x: v.x,
          y: v.y,
          z: v.z,
          yaw: typeof v.yaw === 'number' ? v.yaw : 0,
          ownerId: typeof v.ownerId === 'string' ? v.ownerId : undefined,
        });
      }
    }
  }

  const rawTime =
    typeof raw.timeOfDay === 'number'
      ? raw.timeOfDay
      : typeof raw.worldTime === 'number'
      ? raw.worldTime
      : 0.45;

  const furnaces: Record<string, SnapshotFurnaceState> = {};
  if (isPlainObject(raw.furnaces)) {
    for (const [k, f] of Object.entries(raw.furnaces)) {
      if (isPlainObject(f) && typeof f.x === 'number' && typeof f.y === 'number' && typeof f.z === 'number') {
        furnaces[k] = {
          key: typeof f.key === 'string' ? f.key : k,
          x: f.x,
          y: f.y,
          z: f.z,
          inputId: typeof f.inputId === 'number' ? f.inputId : null,
          inputCount: typeof f.inputCount === 'number' ? f.inputCount : 0,
          fuelId: typeof f.fuelId === 'number' ? f.fuelId : null,
          fuelCount: typeof f.fuelCount === 'number' ? f.fuelCount : 0,
          outputId: typeof f.outputId === 'number' ? f.outputId : null,
          outputCount: typeof f.outputCount === 'number' ? f.outputCount : 0,
          burnTime: typeof f.burnTime === 'number' ? f.burnTime : 0,
          maxBurnTime: typeof f.maxBurnTime === 'number' ? f.maxBurnTime : 0,
          cookTime: typeof f.cookTime === 'number' ? f.cookTime : 0,
          maxCookTime: typeof f.maxCookTime === 'number' ? f.maxCookTime : 0,
        };
      }
    }
  }

  const lockedChestOwners: Record<string, string> = {};
  if (isPlainObject(raw.lockedChestOwners)) {
    for (const [k, v] of Object.entries(raw.lockedChestOwners)) {
      if (typeof v === 'string') lockedChestOwners[k] = v;
    }
  }

  const treasureChests: Record<string, { openedAtMs: number; openedAtGameDay: number }> = {};
  if (isPlainObject(raw.treasureChests)) {
    for (const [k, rec] of Object.entries(raw.treasureChests)) {
      if (isPlainObject(rec) && typeof rec.openedAtMs === 'number' && typeof rec.openedAtGameDay === 'number') {
        treasureChests[k] = {
          openedAtMs: rec.openedAtMs,
          openedAtGameDay: rec.openedAtGameDay,
        };
      }
    }
  }

  let activeTreasureHunt: SnapshotTreasureHunt | null = null;
  if (
    isPlainObject(raw.activeTreasureHunt) &&
    typeof raw.activeTreasureHunt.id === 'string' &&
    typeof raw.activeTreasureHunt.x === 'number' &&
    typeof raw.activeTreasureHunt.y === 'number' &&
    typeof raw.activeTreasureHunt.z === 'number'
  ) {
    activeTreasureHunt = {
      id: raw.activeTreasureHunt.id,
      title: String(raw.activeTreasureHunt.title || 'Hazine Avı'),
      biomeHint: String(raw.activeTreasureHunt.biomeHint || raw.activeTreasureHunt.hint || ''),
      kind: raw.activeTreasureHunt.kind === 'vein' ? 'vein' : 'chest',
      x: raw.activeTreasureHunt.x,
      y: raw.activeTreasureHunt.y,
      z: raw.activeTreasureHunt.z,
      createdAt:
        typeof raw.activeTreasureHunt.createdAt === 'number'
          ? raw.activeTreasureHunt.createdAt
          : Date.now(),
    };
  }

  let player: SnapshotPlayerData | undefined;
  if (isPlainObject(raw.player)) {
    const rp = raw.player;
    const rawProfile = isPlainObject(rp.profile) ? rp.profile : {};
    const rawPos = isPlainObject(rp.position) ? rp.position : {};
    const rawBag = isPlainObject(rp.playerBag) ? rp.playerBag : {};
    const bag: Record<number, number> = {};
    for (const [k, v] of Object.entries(rawBag)) {
      const id = Number(k);
      if (Number.isFinite(id) && typeof v === 'number' && v >= 0) {
        bag[id] = Math.floor(v);
      }
    }
    player = {
      profile: {
        playerId: typeof rawProfile.playerId === 'string' ? rawProfile.playerId : '',
        playerName: typeof rawProfile.playerName === 'string' ? rawProfile.playerName : 'Oyuncu',
        isOwner: Boolean(rawProfile.isOwner),
        appearance: isPlainObject(rawProfile.appearance)
          ? { ...DEFAULT_APPEARANCE, ...(rawProfile.appearance as Partial<AvatarAppearance>) }
          : { ...DEFAULT_APPEARANCE },
      },
      position: {
        x: typeof rawPos.x === 'number' ? rawPos.x : -15.5,
        y: typeof rawPos.y === 'number' ? rawPos.y : 20,
        z: typeof rawPos.z === 'number' ? rawPos.z : 2.5,
        yaw: typeof rawPos.yaw === 'number' ? rawPos.yaw : 0,
      },
      health: typeof rp.health === 'number' ? rp.health : 100,
      energy: typeof rp.energy === 'number' ? rp.energy : 100,
      hotbarBlocks: Array.isArray(rp.hotbarBlocks)
        ? rp.hotbarBlocks.filter((id): id is number => typeof id === 'number')
        : [],
      selectedSlot: typeof rp.selectedSlot === 'number' ? rp.selectedSlot : 0,
      playerBag: bag,
    };
  }

  let bots: SnapshotBotsData | undefined;
  if (isPlainObject(raw.bots)) {
    const rb = raw.bots;
    const rawTheft = isPlainObject(rb.theftHistory) ? rb.theftHistory : {};
    const botStates: SnapshotBotState[] = [];
    if (Array.isArray(rb.botStates)) {
      for (const b of rb.botStates) {
        if (isPlainObject(b) && typeof b.id === 'string') {
          botStates.push({
            id: b.id,
            active: typeof b.active === 'boolean' ? b.active : true,
            isOnline: typeof b.isOnline === 'boolean' ? b.isOnline : true,
            state: typeof b.state === 'string' ? b.state : 'roaming',
            x: typeof b.x === 'number' ? b.x : 0,
            y: typeof b.y === 'number' ? b.y : 20,
            z: typeof b.z === 'number' ? b.z : 0,
            yaw: typeof b.yaw === 'number' ? b.yaw : 0,
            stolenItems: Array.isArray(b.stolenItems)
              ? b.stolenItems.filter((n): n is number => typeof n === 'number')
              : [],
            cabinStashedItems: Array.isArray(b.cabinStashedItems)
              ? b.cabinStashedItems.filter((n): n is number => typeof n === 'number')
              : [],
            cabinReady: Boolean(b.cabinReady),
          });
        }
      }
    }
    bots = {
      pelinFriendship: typeof rb.pelinFriendship === 'number' ? rb.pelinFriendship : 15,
      lastLockpickAt: typeof rb.lastLockpickAt === 'number' ? rb.lastLockpickAt : 0,
      theftHistory: {
        day: typeof rawTheft.day === 'string' ? rawTheft.day : '',
        count: typeof rawTheft.count === 'number' ? rawTheft.count : 0,
        lastAt: typeof rawTheft.lastAt === 'number' ? rawTheft.lastAt : 0,
      },
      botStates,
    };
  }

  let pets: SnapshotPetsData | undefined;
  if (isPlainObject(raw.pets)) {
    const rPets = raw.pets;
    let budgie: SnapshotPetsData['budgie'] = null;
    if (isPlainObject(rPets.budgie) && typeof rPets.budgie.x === 'number') {
      const st = rPets.budgie.state;
      const validState: BudgieState =
        st === 'following' || st === 'shoulder' || st === 'scouting' || st === 'roaming'
          ? st
          : 'scouting';
      budgie = {
        state: validState,
        x: rPets.budgie.x,
        y: typeof rPets.budgie.y === 'number' ? rPets.budgie.y : 22,
        z: typeof rPets.budgie.z === 'number' ? rPets.budgie.z : 4,
        activePhraseIdx:
          typeof rPets.budgie.activePhraseIdx === 'number' ? rPets.budgie.activePhraseIdx : 0,
      };
    }
    const companions: SnapshotPetCompanion[] = [];
    if (Array.isArray(rPets.companions)) {
      for (const c of rPets.companions) {
        if (
          isPlainObject(c) &&
          typeof c.id === 'string' &&
          (c.species === 'cat' || c.species === 'dog' || c.species === 'unicorn') &&
          typeof c.x === 'number' &&
          typeof c.z === 'number'
        ) {
          companions.push({
            id: c.id,
            species: c.species,
            x: c.x,
            y: typeof c.y === 'number' ? c.y : 20,
            z: c.z,
            yaw: typeof c.yaw === 'number' ? c.yaw : 0,
          });
        }
      }
    }
    let tamedDragon: SnapshotTamedDragon | null = null;
    if (isPlainObject(rPets.tamedDragon) && typeof rPets.tamedDragon.name === 'string') {
      tamedDragon = {
        name: rPets.tamedDragon.name,
        hp: typeof rPets.tamedDragon.hp === 'number' ? rPets.tamedDragon.hp : 100,
        happiness: typeof rPets.tamedDragon.happiness === 'number' ? rPets.tamedDragon.happiness : 90,
        x: typeof rPets.tamedDragon.x === 'number' ? rPets.tamedDragon.x : -16,
        y: typeof rPets.tamedDragon.y === 'number' ? rPets.tamedDragon.y : 24,
        z: typeof rPets.tamedDragon.z === 'number' ? rPets.tamedDragon.z : 5,
        yaw: typeof rPets.tamedDragon.yaw === 'number' ? rPets.tamedDragon.yaw : 0,
        lastRaidMonth: typeof rPets.tamedDragon.lastRaidMonth === 'number' ? rPets.tamedDragon.lastRaidMonth : -1,
      };
    }
    pets = { budgie, companions, tamedDragon };
  }

  return {
    format: 'voxel-world-snapshot-v1',
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    roomId:
      typeof raw.roomId === 'string'
        ? raw.roomId
        : typeof raw.room === 'string'
        ? raw.room
        : 'ana-dunya',
    worldSeed: typeof raw.worldSeed === 'number' && Number.isFinite(raw.worldSeed) ? raw.worldSeed : 182689,
    timeOfDay: ((rawTime % 1) + 1) % 1,
    dayNightAuto: typeof raw.dayNightAuto === 'boolean' ? raw.dayNightAuto : true,
    totalGameDays: typeof raw.totalGameDays === 'number' ? Math.max(0, Math.floor(raw.totalGameDays)) : 0,
    activeMods: normalizeEnabledMods(isPlainObject(raw.activeMods) ? (raw.activeMods as Record<string, boolean>) : undefined),
    blocks,
    signs,
    frames,
    easels,
    homeMarkers,
    lockedDoors: Array.isArray(raw.lockedDoors)
      ? raw.lockedDoors.filter((s): s is string => typeof s === 'string')
      : [],
    exploredCells: Array.isArray(raw.exploredCells)
      ? raw.exploredCells.filter((s): s is string => typeof s === 'string')
      : [],
    discoveredPois: Array.isArray(raw.discoveredPois)
      ? raw.discoveredPois.filter((s): s is string => typeof s === 'string')
      : [],
    containers,
    playerPlacedChests: Array.isArray(raw.playerPlacedChests)
      ? raw.playerPlacedChests.filter((s): s is string => typeof s === 'string')
      : [],
    brokenWorldChests: Array.isArray(raw.brokenWorldChests)
      ? raw.brokenWorldChests.filter((s): s is string => typeof s === 'string')
      : [],
    lockedChestOwners,
    treasureChests,
    activeTreasureHunt,
    furnaces,
    vehicles,
    player,
    bots,
    pets,
  };
}
