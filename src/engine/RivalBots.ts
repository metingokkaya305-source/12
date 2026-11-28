import * as THREE from 'three';
import { BLOCKS, BLOCK_META, CHUNK_HEIGHT, PlayerPose, SEA_LEVEL, isFlowerBlockId } from './constants';
import { AvatarAppearance, RemotePlayerAvatar } from './RemotePlayer';
import { TextureAtlas } from './TextureAtlas';
import { World } from './World';

export type RivalBotState =
  | 'roaming'
  | 'build_home'
  | 'farm_work'
  | 'fishing'
  | 'mining'
  | 'forest_chop'
  | 'sneak_steal'
  | 'team_mischief'
  | 'flee_with_loot'
  | 'use_stolen_loot'
  | 'race_ore'
  | 'race_treasure'
  | 'surrender'
  | 'follow_player'
  | 'gather_wood'
  | 'gather_ore'
  | 'guard_home'
  | 'intercept_thief'
  | 'sleep_home'
  | 'pick_flowers'
  | 'cook_kitchen'
  | 'hangout_girls'
  | 'mermaid_swim';

export interface RivalBotProfile {
  id: string;
  name: string;
  color: string;
  cabinAnchor: { x: number; z: number };
  appearance: AvatarAppearance;
  isHelper?: boolean;
}

export interface RivalChatMessage {
  id: string;
  sender: string;
  color: string;
  text: string;
  isPlayer?: boolean;
  timeStr: string;
  tagTarget?: string; // e.g. 'Pelin', 'Mert', 'Can', 'Ezgi Ada'
  kind?: 'chat' | 'system' | 'alarm';
}

export interface RivalBotHudSummary {
  activeCount: number;
  pelinFriendship: number;
  thiefBot: {
    id: string;
    name: string;
    stolenCount: number;
    distance: number;
    stashedInCabin?: boolean;
  } | null;
  nearbyBot: {
    id: string;
    name: string;
    hasStolenLoot: boolean;
    distance: number;
    isOnline: boolean;
    isHelper: boolean;
  } | null;
  racingTreasureBotName: string | null;
  botStatuses: {
    id: string;
    name: string;
    color: string;
    isOnline: boolean;
    state: RivalBotState;
    distance: number;
  }[];
}

export interface RivalBotCallbacks {
  onChatMessage?: (
    sender: string,
    color: string,
    text: string,
    tagTarget?: string,
    kind?: 'chat' | 'system' | 'alarm'
  ) => void;
  onSystemMessage?: (text: string) => void;
  onAlarmTriggered?: (bot: RivalBot) => void;
  onOfflinePlayerEvict?: (bot: RivalBot) => void;
  onStealFromHome?: (bot: RivalBot) => number[];
  onBotSurrender?: (bot: RivalBot, returnedItems: number[], bonusItemId: number) => void;
  onPlaceWorldBlock?: (x: number, y: number, z: number, blockId: number) => void;
  onBreakWorldBlock?: (x: number, y: number, z: number) => void;
  onGivePlayerItem?: (itemId: number, count: number) => void;
  onBotOreSteal?: (bot: RivalBot, x: number, y: number, z: number, itemId: number) => void;
  canUseLockpick?: () => boolean;
  onDoorLockpickTick?: (bot: RivalBot, x: number, y: number, z: number) => void;
  onDoorLockpicked?: (bot: RivalBot, x: number, y: number, z: number) => void;
  onTypingChange?: (typingBotNames: string[]) => void;
  onCloseDoor?: (x: number, y: number, z: number) => void;
  onAttackNightMonster?: (x: number, y: number, z: number, damage: number, botName: string) => boolean;
  onRestoreWorldProp?: (x: number, y: number, z: number, blockId: number) => void;
  onKitchenCooked?: (x: number, y: number, z: number, itemId: number, cookName: string) => void;
}

export interface HouseStructureInfo {
  ownerName: string;
  isBot: boolean;
  botId?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const HOUSE_STRUCTURES: HouseStructureInfo[] = [
  { ownerName: 'Ezgi Ada', isBot: false, minX: -32, maxX: -8, minZ: -5, maxZ: 17 },
  { ownerName: 'Pelin', isBot: true, botId: 'rival-pelin', minX: 7, maxX: 13, minZ: -31, maxZ: -21 },
  { ownerName: 'Mert', isBot: true, botId: 'rival-mert', minX: 43, maxX: 49, minZ: -7, maxZ: 0 },
  { ownerName: 'Can', isBot: true, botId: 'rival-can', minX: 5, maxX: 11, minZ: 42, maxZ: 49 },
];

export function isInsideAnyHouse(wx: number, wz: number): boolean {
  for (let i = 0; i < HOUSE_STRUCTURES.length; i++) {
    const s = HOUSE_STRUCTURES[i];
    if (wx >= s.minX && wx <= s.maxX && wz >= s.minZ && wz <= s.maxZ) {
      return true;
    }
  }
  return false;
}

// Anchors placed 30-45 blocks away from Ezgi Ada's house (8, 9) on flat, dry plains
export const RIVAL_BOT_PROFILES: RivalBotProfile[] = [
  {
    id: 'rival-pelin',
    name: 'Pelin',
    color: '#22c55e',
    cabinAnchor: { x: 10, z: -28 }, // ~37 blocks North of starter house
    isHelper: true,
    appearance: {
      hairStyle: 'braids',
      hairColor: '#4c1d95',
      skinColor: '#f8d8bc',
      faceStyle: 'happy',
      eyeColor: '#10b981',
      mouthStyle: 'smile',
      blush: true,
      blushColor: '#f472b6',
      hatAccessory: 'princess_crown',
      hatColor: '#22c55e',
      hatAccentColor: '#fde047',
      shirtColor: '#16a34a',
      pantsColor: '#14532d',
      dressStyle: 'frilly_skirt',
      backAccessory: 'cute_backpack',
      outfitId: 'casual',
    },
  },
  {
    id: 'rival-mert',
    name: 'Mert',
    color: '#2563eb',
    cabinAnchor: { x: 46, z: -4 }, // ~40 blocks East-Northeast of starter house
    isHelper: false,
    appearance: {
      hairStyle: 'spiky',
      hairColor: '#1e293b',
      skinColor: '#f5cfa8',
      faceStyle: 'cool',
      eyeColor: '#0f172a',
      mouthStyle: 'smile',
      blush: false,
      hatAccessory: 'cat_ears',
      hatColor: '#1e3a8a',
      hatAccentColor: '#38bdf8',
      shirtColor: '#2563eb',
      pantsColor: '#0f172a',
      dressStyle: 'pants',
      backAccessory: 'cape',
      outfitId: 'casual',
    },
  },
  {
    id: 'rival-can',
    name: 'Can',
    color: '#ea580c',
    cabinAnchor: { x: 8, z: 46 }, // ~37 blocks South of starter house
    isHelper: false,
    appearance: {
      hairStyle: 'short',
      hairColor: '#7c2d12',
      skinColor: '#f2c69e',
      faceStyle: 'smile',
      eyeColor: '#1e293b',
      mouthStyle: 'happy',
      blush: false,
      hatAccessory: 'bear_hat',
      hatColor: '#c2410c',
      hatAccentColor: '#fde047',
      shirtColor: '#ea580c',
      pantsColor: '#1e293b',
      dressStyle: 'pants',
      backAccessory: 'cute_backpack',
      outfitId: 'casual',
    },
  },
];

const BOT_RADIUS = 0.28;
const BOT_HEIGHT = 1.75;

const _botRayVec = new THREE.Vector3();
const _botToEntity = new THREE.Vector3();

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface TheftHistoryRecord {
  day: string;
  count: number;
  lastAt: number;
}

function loadTheftHistory(roomId: string): TheftHistoryRecord {
  const today = getTodayDateKey();
  if (typeof window === 'undefined') return { day: today, count: 0, lastAt: 0 };
  try {
    const raw = localStorage.getItem(`voxel_bot_thefts_${roomId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TheftHistoryRecord>;
      if (parsed.day === today) {
        return {
          day: today,
          count: typeof parsed.count === 'number' ? parsed.count : 0,
          lastAt: typeof parsed.lastAt === 'number' ? parsed.lastAt : 0,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { day: today, count: 0, lastAt: 0 };
}

function saveTheftHistory(roomId: string, rec: TheftHistoryRecord): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`voxel_bot_thefts_${roomId}`, JSON.stringify(rec));
  } catch {
    // ignore storage errors
  }
}

function loadPelinFriendship(roomId: string): number {
  if (typeof window === 'undefined') return 15;
  try {
    const raw = localStorage.getItem(`voxel_pelin_friendship_${roomId}`);
    if (raw !== null) {
      const val = Number(raw);
      if (Number.isFinite(val)) return Math.max(0, Math.min(100, Math.round(val)));
    }
  } catch {
    // ignore
  }
  return 15;
}

function savePelinFriendship(roomId: string, value: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`voxel_pelin_friendship_${roomId}`, String(Math.max(0, Math.min(100, Math.round(value)))));
  } catch {
    // ignore
  }
}

function loadLockpickLastAt(roomId: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(`voxel_bot_lockpick_${roomId}`);
    if (raw) {
      const val = Number(raw);
      if (Number.isFinite(val)) return val;
    }
  } catch {
    // ignore
  }
  return 0;
}

function saveLockpickLastAt(roomId: string, ts: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`voxel_bot_lockpick_${roomId}`, String(ts));
  } catch {
    // ignore
  }
}

function createBotSpeechBubble(): {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 104;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.35, 0.68, 1);
  sprite.position.set(0, 2.95, 0);
  sprite.renderOrder = 9;
  sprite.visible = false;
  return { sprite, canvas, texture, material };
}

function createOfflineShieldBadge(): {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 340, 110);
    // Dark translucent background with glowing cyan/blue border
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(8, 8, 324, 94, 18);
    } else {
      ctx.rect(8, 8, 324, 94);
    }
    ctx.fill();
    ctx.stroke();

    // Outer glow ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Text: 🛡️ ÇEVRİMDİŞİ KORUMADA
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡️ ÇEVRİMDİŞİ KORUMADA', 170, 42, 300);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('[ Ev Koruması Aktif ]', 170, 74, 280);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.4, 0.78, 1);
  sprite.renderOrder = 8;
  sprite.visible = false;
  return { sprite, material, texture };
}

function isBotBlockedAt(world: World, bx: number, by: number, bz: number): boolean {
  const b = world.getBlock(bx, by, bz);
  if (b === BLOCKS.GATE) return false;
  if (b !== BLOCKS.AIR && BLOCK_META[b]?.solid) {
    return true;
  }
  if (b === BLOCKS.AIR && by > 1) {
    const below = world.getBlock(bx, by - 1, bz);
    if (
      below === BLOCKS.DOOR_CLOSED ||
      below === BLOCKS.FENCE ||
      below === BLOCKS.FRIDGE ||
      below === BLOCKS.FRIDGE_OPEN ||
      below === BLOCKS.WARDROBE ||
      below === BLOCKS.WARDROBE_OPEN
    ) {
      return true;
    }
  }
  return false;
}

function botCollides(world: World, px: number, py: number, pz: number): boolean {
  const minX = Math.floor(px - BOT_RADIUS);
  const maxX = Math.floor(px + BOT_RADIUS);
  const minY = Math.floor(py + 0.05);
  const maxY = Math.floor(py + BOT_HEIGHT);
  const minZ = Math.floor(pz - BOT_RADIUS);
  const maxZ = Math.floor(pz + BOT_RADIUS);

  for (let y = minY; y <= maxY; y++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (isBotBlockedAt(world, x, y, z)) {
          return true;
        }
      }
    }
  }
  return false;
}

function hasFenceOrLowObstacleAt(world: World, px: number, py: number, pz: number): boolean {
  const minX = Math.floor(px - BOT_RADIUS);
  const maxX = Math.floor(px + BOT_RADIUS);
  const minZ = Math.floor(pz - BOT_RADIUS);
  const maxZ = Math.floor(pz + BOT_RADIUS);
  const footY = Math.floor(py + 0.05);
  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const b0 = world.getBlock(x, footY, z);
      const b1 = world.getBlock(x, footY + 1, z);
      const b2 = world.getBlock(x, footY + 2, z);
      if (b0 === BLOCKS.FENCE && (b1 === BLOCKS.AIR || !BLOCK_META[b1]?.solid) && (b2 === BLOCKS.AIR || !BLOCK_META[b2]?.solid)) {
        return true;
      }
    }
  }
  return false;
}

function isProtectedPrivateDoor(bx: number, bz: number): boolean {
  // Ezgi Ada's starter house & luxury villa doors
  if (bx === 8 && bz === 5) return true;
  if (bx === -18 && (bz === 2 || bz === 3)) return true;
  if (bx === -22 && bz === 8) return true;
  return false;
}

function findBotGroundY(world: World, x: number, refY: number, z: number): number {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  const startY = Math.min(CHUNK_HEIGHT - 3, Math.floor(refY + 0.85));
  const minY = Math.max(1, Math.floor(refY - 8));
  for (let y = startY; y >= minY; y--) {
    const b = world.getBlock(bx, y, bz);
    if (b === BLOCKS.FENCE) {
      const above1 = world.getBlock(bx, y + 1, bz);
      const above2 = world.getBlock(bx, y + 2, bz);
      if ((above1 === BLOCKS.AIR || !BLOCK_META[above1]?.solid) && (above2 === BLOCKS.AIR || !BLOCK_META[above2]?.solid)) {
        return y + 1.5;
      }
    }
    if (b !== BLOCKS.AIR && b !== BLOCKS.WATER && BLOCK_META[b]?.solid) {
      const above1 = world.getBlock(bx, y + 1, bz);
      const above2 = world.getBlock(bx, y + 2, bz);
      if (
        (above1 === BLOCKS.AIR || !BLOCK_META[above1]?.solid) &&
        (above2 === BLOCKS.AIR || !BLOCK_META[above2]?.solid)
      ) {
        return y + 1;
      }
    }
  }
  return Math.max(SEA_LEVEL + 1, world.findSurfaceY(x, z));
}

export class RivalBot {
  public readonly profile: RivalBotProfile;
  public readonly avatar: RemotePlayerAvatar;
  public readonly position = new THREE.Vector3();

  public active = true;
  public isOnline = true;
  public state: RivalBotState = 'build_home';
  public stolenItems: number[] = [];
  public cabinStashedItems: number[] = [];
  public targetPos = new THREE.Vector3();
  public oreTarget: { x: number; y: number; z: number; blockId: number } | null = null;
  public treasureTarget: { x: number; y: number; z: number } | null = null;
  public treasureArrivedFirst = false;

  public cabinReady = false;
  public cabinFloorY = 20;
  public cabinChestPos: { x: number; y: number; z: number } | null = null;
  public cabinDoorPos: { x: number; y: number; z: number } | null = null;
  public cabinFarmPos: { x: number; y: number; z: number } | null = null;
  public cabinSignPos: { x: number; y: number; z: number } | null = null;

  public offlineShieldSprite: THREE.Sprite;
  private offlineShieldMat: THREE.SpriteMaterial;
  private offlineShieldTex: THREE.CanvasTexture;

  private speechSprite: THREE.Sprite;
  private speechCanvas: HTMLCanvasElement;
  private speechTexture: THREE.CanvasTexture;
  private speechMaterial: THREE.SpriteMaterial;
  private speechTimer = 0;
  private lastSpeechText = '';

  public yaw = 0;
  public speed = 3.0;
  public stateTimer = 0;
  private routineActionTimer = 0;
  private oreMineProgress = 0;
  private stealWaitTimer = 0;
  public stealStage: 'approach_door' | 'wait_closed_door' | 'lockpicking' | 'inside_loot' = 'approach_door';
  private lockpickTimer = 0;
  private lockpickTickAccum = 0;
  private alarmTriggeredThisSteal = false;
  private blockedAccum = 0;
  private sidestepDir = 1;
  private stepJumpOffset = 0;
  private stepJumpHop = 0;
  public talkTargetName: string | null = null;
  public talkTurnTimer = 0;
  public nightAttackCooldown = 0;
  public nightDoorSaidCooldown = 0;

  // Staggered session lifecycles: realistic join/leave cadence
  public onlineSessionTimer = 140 + Math.random() * 110;
  public offlineSessionTimer = 40 + Math.random() * 45;

  // Silent focus cooldown (90-140s) & real activity tracking
  public quietChatTimer = 55 + Math.random() * 60;
  public pendingComeToPlayer = false;
  public pendingShareItem: { itemId: number; count: number } | null = null;
  public interceptTarget: RivalBot | null = null;
  public realHarvestCount = 0;
  public realMinedCount = 0;
  public realFishCount = 0;
  public realWoodCount = 0;
  private mineTarget: { x: number; y: number; z: number; blockId: number } | null = null;
  private forestTreePos: { x: number; y: number; z: number } | null = null;
  private fishingWaterPos: { x: number; z: number } | null = null;
  private activityWorkTimer = 0;

  // Pelin specific helper trackers
  private helperWorkTimer = 0;
  private helperHarvestedCount = 0;

  // Smart navigation, pose, sleep, mermaid & coordinated mischief trackers
  public pose: PlayerPose = 'stand';
  public externalMount: { x: number; y: number; z: number; yaw: number; pose: PlayerPose } | null = null;
  public sleepStage: 'to_door' | 'to_bed' | 'sleeping' = 'to_door';
  private sleepSaidGoodnight = false;
  public pendingExitPorch = false;
  private autoOpenedDoor: { x: number; y: number; z: number } | null = null;
  private steerAngle = 0;
  private steerTimer = 0;
  private inWaterSwim = false;
  private mermaidSwimTarget: { x: number; z: number } | null = null;
  private flowerTarget: { x: number; y: number; z: number; blockId: number } | null = null;
  private cookStage: 'to_oven' | 'cooking' = 'to_oven';
  private cookOvenPos: { x: number; y: number; z: number; isEzgiHouse: boolean } | null = null;
  private cookActiveLit = false;

  // Mert & Can coordinated mischief state
  public mischiefRole: 'grabber' | 'lookout' = 'grabber';
  public mischiefPartner: RivalBot | null = null;
  public mischiefTarget: {
    x: number;
    y: number;
    z: number;
    itemId: number;
    isWorldProp: boolean;
    label: string;
    lookoutX: number;
    lookoutZ: number;
  } | null = null;
  public stolenWorldProps: Array<{ x: number; y: number; z: number; blockId: number }> = [];
  public placedCabinProp: { x: number; y: number; z: number; blockId: number } | null = null;

  constructor(profile: RivalBotProfile, world: World, scene: THREE.Scene, atlas?: TextureAtlas) {
    this.profile = profile;
    const sy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(profile.cabinAnchor.x, profile.cabinAnchor.z));
    this.position.set(profile.cabinAnchor.x + 0.5, sy + 0.05, profile.cabinAnchor.z + 2.5);
    this.targetPos.copy(this.position);

    this.avatar = new RemotePlayerAvatar(
      {
        id: profile.id,
        name: profile.name,
        color: profile.color,
        appearance: profile.appearance,
        x: this.position.x,
        y: this.position.y,
        z: this.position.z,
        yaw: 0,
        pitch: 0,
        isMoving: false,
        pose: 'stand',
        heldItemId: BLOCKS.PLANKS,
        mermaidNecklaceOn: Boolean(profile.isHelper),
        mermaidNecklaceColor: profile.isHelper ? 'pink' : 'cyan',
        isMermaidTransformed: false,
      },
      atlas
    );

    const bubble = createBotSpeechBubble();
    this.speechSprite = bubble.sprite;
    this.speechCanvas = bubble.canvas;
    this.speechTexture = bubble.texture;
    this.speechMaterial = bubble.material;
    this.avatar.root.add(this.speechSprite);
    scene.add(this.avatar.root);

    const shield = createOfflineShieldBadge();
    this.offlineShieldSprite = shield.sprite;
    this.offlineShieldMat = shield.material;
    this.offlineShieldTex = shield.texture;
    scene.add(this.offlineShieldSprite);

    // Realistic initial online/offline stagger:
    // Pelin & Mert start online; Can joins quickly within 8-14s so boys can team up cleanly
    if (profile.id === 'rival-can') {
      this.isOnline = false;
      this.avatar.root.visible = false;
      const doorZ = profile.cabinAnchor.z >= 9 ? profile.cabinAnchor.z - 3 : profile.cabinAnchor.z + 3;
      this.offlineShieldSprite.position.set(profile.cabinAnchor.x + 0.5, sy + 2.75, doorZ + 0.5);
      this.offlineShieldSprite.visible = true;
      this.offlineSessionTimer = 8 + Math.random() * 6;
    } else if (profile.id === 'rival-mert') {
      this.onlineSessionTimer = 140 + Math.random() * 60;
    } else {
      this.onlineSessionTimer = 180 + Math.random() * 90;
    }
  }

  public setActive(enabled: boolean): void {
    this.active = enabled;
    this.avatar.root.visible = enabled && this.isOnline;
    if (!enabled) {
      this.speechSprite.visible = false;
      this.speechTimer = 0;
      this.offlineShieldSprite.visible = false;
    } else if (!this.isOnline) {
      this.offlineShieldSprite.visible = true;
    }
  }

  public setOnline(
    online: boolean,
    world: World,
    callbacks?: RivalBotCallbacks,
    playerPos?: THREE.Vector3
  ): void {
    if (this.isOnline === online) return;
    this.isOnline = online;

    if (online) {
      // Return online: spawn right outside cabin door
      const cx = this.profile.cabinAnchor.x;
      const cz = this.profile.cabinAnchor.z;
      const porchZ = this.cabinDoorPos
        ? this.cabinDoorPos.z < cz
          ? this.cabinDoorPos.z - 1
          : this.cabinDoorPos.z + 1
        : cz + 2;
      const gy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(cx, porchZ));
      this.position.set(cx + 0.5, gy + 0.05, porchZ + 0.5);
      this.targetPos.copy(this.position);
      this.avatar.root.visible = this.active;
      this.offlineShieldSprite.visible = false;
      this.onlineSessionTimer = 120 + Math.random() * 140;
      this.state = 'roaming';
      callbacks?.onSystemMessage?.(`${this.profile.name} oyuna katıldı`);
    } else {
      // Go offline: close door, lock, display 3D shield badge at doorway
      if (this.cabinDoorPos) {
        world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_CLOSED, false, true);
        this.offlineShieldSprite.position.set(
          this.cabinDoorPos.x + 0.5,
          this.cabinFloorY + 2.75,
          this.cabinDoorPos.z + 0.5
        );
        this.offlineShieldSprite.visible = this.active;
      }
      // Evict player cleanly if standing inside this bot's house when it goes offline
      if (playerPos) {
        const house = HOUSE_STRUCTURES.find((h) => h.isBot && h.botId === this.profile.id);
        if (
          house &&
          playerPos.x >= house.minX &&
          playerPos.x <= house.maxX + 1 &&
          playerPos.z >= house.minZ &&
          playerPos.z <= house.maxZ + 1
        ) {
          callbacks?.onOfflinePlayerEvict?.(this);
        }
      }
      this.avatar.root.visible = false;
      this.speechSprite.visible = false;
      this.speechTimer = 0;
      this.offlineSessionTimer = 45 + Math.random() * 65;
      callbacks?.onSystemMessage?.(`${this.profile.name} oyundan ayrıldı`);
    }
  }

  public setTalkFocus(targetName?: string, duration = 3.6): void {
    if (!targetName) return;
    this.talkTargetName = targetName;
    this.talkTurnTimer = Math.max(this.talkTurnTimer, duration);
  }

  public say(
    text: string,
    callbacks?: RivalBotCallbacks,
    duration = 4.4,
    emitChat = true,
    tagTarget?: string
  ): void {
    if (!this.active || !this.isOnline) return;
    if (tagTarget) {
      this.setTalkFocus(tagTarget, Math.max(duration, 3.4));
    }
    const displayLabel = tagTarget ? `${tagTarget}: ${text}` : text;
    if (displayLabel !== this.lastSpeechText) {
      this.lastSpeechText = displayLabel;
      const ctx = this.speechCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 360, 104);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = this.profile.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(10, 8, 340, 74, 18);
        } else {
          ctx.rect(10, 8, 340, 74);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.beginPath();
        ctx.moveTo(168, 80);
        ctx.lineTo(180, 98);
        ctx.lineTo(192, 80);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 18px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayLabel, 180, 45, 316);
        this.speechTexture.needsUpdate = true;
      }
    }
    this.speechTimer = duration;
    this.speechSprite.visible = true;
    if (emitChat) {
      callbacks?.onChatMessage?.(this.profile.name, this.profile.color, text, tagTarget, 'chat');
    }
  }

  public ensureCabin(world: World, callbacks: RivalBotCallbacks): void {
    if (this.cabinReady) return;
    const cx = this.profile.cabinAnchor.x;
    const cz = this.profile.cabinAnchor.z;
    if (world.getBlock(cx, SEA_LEVEL, cz) === BLOCKS.AIR) return;
    if (Math.hypot(cx - 8, cz - 9) <= 14) {
      this.cabinReady = true;
      return;
    }

    // Find true natural terrain base around plot so old v2 roofs or trees are never treated as ground
    const findNaturalY = (wx: number, wz: number): number => {
      for (let y = CHUNK_HEIGHT - 3; y >= SEA_LEVEL; y--) {
        const b = world.getBlock(wx, y, wz);
        if (
          b === BLOCKS.GRASS ||
          b === BLOCKS.DIRT ||
          b === BLOCKS.SAND ||
          b === BLOCKS.SNOW
        ) {
          return y;
        }
      }
      return SEA_LEVEL + 2;
    };
    const samples = [
      findNaturalY(cx - 5, cz),
      findNaturalY(cx + 5, cz),
      findNaturalY(cx, cz - 5),
      findNaturalY(cx, cz + 8),
    ].sort((a, b) => a - b);
    const sy = Math.max(SEA_LEVEL + 2, samples[1]);
    this.cabinFloorY = sy;

    const place = (wx: number, wy: number, wz: number, blockId: number): void => {
      if (Math.hypot(wx - 8, wz - 9) <= 14) return;
      if (world.getBlock(wx, wy, wz) !== blockId) {
        callbacks.onPlaceWorldBlock?.(wx, wy, wz, blockId);
      }
    };

    const fillFoundation = (wx: number, wz: number, blockId: number): void => {
      if (Math.hypot(wx - 8, wz - 9) <= 14) return;
      for (let fy = sy - 7; fy < sy; fy++) {
        const cur = world.getBlock(wx, fy, wz);
        if (cur === BLOCKS.AIR || cur === BLOCKS.WATER) {
          callbacks.onPlaceWorldBlock?.(wx, fy, wz, blockId);
        }
      }
    };

    const clearPlot = (minDx: number, maxDx: number, minDz: number, maxDz: number, maxH: number): void => {
      for (let dx = minDx; dx <= maxDx; dx++) {
        for (let dz = minDz; dz <= maxDz; dz++) {
          const wx = cx + dx;
          const wz = cz + dz;
          fillFoundation(wx, wz, BLOCKS.DIRT);
          for (let h = 1; h <= maxH; h++) {
            place(wx, sy + h, wz, BLOCKS.AIR);
          }
        }
      }
    };

    if (this.profile.id === 'rival-pelin') {
      // Pelin'in Evi: 7x7 tabanlı, 4 blok yüksekliğinde, açık renk ahşap kalas duvarlar,
      // kırmızı kiremit (tuğla) kırma çatı, cam pencereler, çitli çiçekli bahçe ve meşaleler
      const doorZ = cz + 3; // -25
      const porchZ = doorZ + 1; // -24
      this.cabinDoorPos = { x: cx, y: sy + 1, z: doorZ };
      this.cabinChestPos = { x: cx - 2, y: sy + 1, z: cz - 2 };
      this.cabinFarmPos = { x: cx + 5, y: sy, z: cz };
      this.cabinSignPos = { x: cx + 1, y: sy + 1, z: cz + 7 }; // (11, sy+1, -21)

      this.offlineShieldSprite.position.set(cx + 0.5, sy + 2.75, doorZ + 0.5);
      this.offlineShieldSprite.visible = this.active && !this.isOnline;

      const v3Built =
        world.getBlock(cx - 2, sy + 1, cz + 1) === BLOCKS.OVEN &&
        world.getBlock(cx - 2, sy + 1, cz) === BLOCKS.TABLE &&
        world.getBlock(cx, sy + 7, cz) === BLOCKS.BRICK;

      if (!v3Built) {
        clearPlot(-4, 4, -4, 7, 10);
        // Level surrounding 1-block apron neatly
        for (let dx = -4; dx <= 4; dx++) {
          for (let dz = -4; dz <= 7; dz++) {
            if (Math.abs(dx) === 4 || dz === -4 || dz === 7) {
              place(cx + dx, sy, cz + dz, BLOCKS.GRASS);
            }
          }
        }

        // Main 7x7 Cottage (dx: -3..3, dz: -3..3)
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const wx = cx + dx;
            const wz = cz + dz;
            fillFoundation(wx, wz, BLOCKS.COBBLESTONE);
            place(wx, sy, wz, BLOCKS.PLANKS);

            const isEdge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const isCorner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            const isDoorway = dx === 0 && dz === 3;
            const isWindowCol = !isCorner && !isDoorway && (Math.abs(dx) <= 1 || Math.abs(dz) <= 1);

            if (isDoorway) {
              place(wx, sy + 1, wz, BLOCKS.DOOR_CLOSED);
              place(wx, sy + 2, wz, BLOCKS.AIR);
              place(wx, sy + 3, wz, BLOCKS.PLANKS);
              place(wx, sy + 4, wz, BLOCKS.PLANKS);
            } else if (isEdge) {
              place(wx, sy + 1, wz, isCorner ? BLOCKS.BIRCH_WOOD : BLOCKS.PLANKS);
              place(
                wx,
                sy + 2,
                wz,
                isCorner ? BLOCKS.BIRCH_WOOD : isWindowCol ? BLOCKS.GLASS : BLOCKS.PLANKS
              );
              place(
                wx,
                sy + 3,
                wz,
                isCorner ? BLOCKS.BIRCH_WOOD : isWindowCol ? BLOCKS.GLASS : BLOCKS.PLANKS
              );
              place(wx, sy + 4, wz, isCorner ? BLOCKS.BIRCH_WOOD : BLOCKS.PLANKS);
            }
          }
        }

        // Red tile pitched gable roof (BLOCKS.BRICK)
        for (let dz = -3; dz <= 3; dz++) {
          for (let dx = -3; dx <= 3; dx++) {
            if (Math.abs(dx) === 3) {
              place(cx + dx, sy + 4, cz + dz, BLOCKS.BRICK);
            }
          }
          for (let dx = -2; dx <= 2; dx++) {
            place(
              cx + dx,
              sy + 5,
              cz + dz,
              Math.abs(dz) === 3 && Math.abs(dx) <= 1 ? BLOCKS.PLANKS : BLOCKS.BRICK
            );
          }
          for (let dx = -1; dx <= 1; dx++) {
            place(
              cx + dx,
              sy + 6,
              cz + dz,
              Math.abs(dz) === 3 && dx === 0 ? BLOCKS.PLANKS : BLOCKS.BRICK
            );
          }
          place(cx, sy + 7, cz + dz, BLOCKS.BRICK);
        }

        // Front Fenced Flower Garden & Torches (dx: -3..3, dz: 4..6)
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = 4; dz <= 6; dz++) {
            const wx = cx + dx;
            const wz = cz + dz;
            fillFoundation(wx, wz, BLOCKS.DIRT);
            place(wx, sy, wz, dx === 0 ? BLOCKS.PLANKS : BLOCKS.GRASS);

            const isFenceEdge = Math.abs(dx) === 3 || dz === 6;
            if (isFenceEdge && !(dx === 0 && dz === 6)) {
              place(wx, sy + 1, wz, BLOCKS.FENCE);
            } else if ((dz === 4 || dz === 5) && (Math.abs(dx) === 1 || Math.abs(dx) === 2)) {
              place(wx, sy + 1, wz, (Math.abs(dx) + dz) % 2 === 0 ? BLOCKS.CORAL_PINK : BLOCKS.CORAL_BLUE);
            }
          }
        }
        // Garden gate & corner torches
        place(cx - 1, sy + 2, cz + 6, BLOCKS.LAMP);
        place(cx + 1, sy + 2, cz + 6, BLOCKS.LAMP);
        place(cx - 3, sy + 2, cz + 6, BLOCKS.LAMP);
        place(cx + 3, sy + 2, cz + 6, BLOCKS.LAMP);

        // Front sign outside garden gate
        fillFoundation(cx, cz + 7, BLOCKS.DIRT);
        fillFoundation(cx + 1, cz + 7, BLOCKS.DIRT);
        place(cx, sy, cz + 7, BLOCKS.PLANKS);
        place(cx + 1, sy, cz + 7, BLOCKS.GRASS);
        place(cx + 1, sy + 1, cz + 7, BLOCKS.SIGN);
        world.setSignText(cx + 1, sy + 1, cz + 7, "Pelin'in Evi");

        // Interior: Real Bed, Workbench (TABLE), Oven (OVEN), Chest (CHEST) + Lamp & Decor
        place(cx - 2, sy + 1, cz - 2, BLOCKS.CHEST);
        place(cx + 2, sy + 1, cz - 1, BLOCKS.HEART_BED);
        place(cx - 2, sy + 1, cz, BLOCKS.TABLE);
        place(cx - 2, sy + 1, cz + 1, BLOCKS.OVEN);
        place(cx + 2, sy + 1, cz + 1, BLOCKS.CAKE_STAND);
        place(cx + 2, sy + 1, cz + 2, BLOCKS.STAR_LAMP);
      } else {
        world.setSignText(this.cabinSignPos.x, this.cabinSignPos.y, this.cabinSignPos.z, "Pelin'in Evi");
      }

      // Level 2x2 Farm Plot cleanly on sy
      for (let fx = 0; fx <= 1; fx++) {
        for (let fz = 0; fz <= 1; fz++) {
          fillFoundation(cx + 5 + fx, cz + fz, BLOCKS.DIRT);
          place(cx + 5 + fx, sy, cz + fz, BLOCKS.FARMLAND_WET);
          if (world.getBlock(cx + 5 + fx, sy + 1, cz + fz) === BLOCKS.AIR) {
            place(cx + 5 + fx, sy + 1, cz + fz, fx + fz === 0 ? BLOCKS.WHEAT_2 : BLOCKS.WHEAT_1);
          }
        }
      }

      this.position.set(cx + 0.5, sy + 1.05, porchZ + 0.5);
      this.targetPos.copy(this.position);
      this.cabinReady = true;
      return;
    }

    if (this.profile.id === 'rival-mert') {
      // Mert'in Evi: 7x7 tabanlı, 4 blok yüksekliğinde, gri taş/kırık taş kale duvarları,
      // koyu meşe (WOOD) çatısı ve köşelerinde meşale sütunları
      const doorZ = cz + 3; // -1
      const porchZ = doorZ + 1; // 0
      this.cabinDoorPos = { x: cx, y: sy + 1, z: doorZ };
      this.cabinChestPos = { x: cx - 2, y: sy + 1, z: cz - 2 };
      this.cabinFarmPos = { x: cx + 5, y: sy, z: cz };
      this.cabinSignPos = { x: cx + 1, y: sy + 1, z: porchZ }; // (47, sy+1, 0)

      this.offlineShieldSprite.position.set(cx + 0.5, sy + 2.75, doorZ + 0.5);
      this.offlineShieldSprite.visible = this.active && !this.isOnline;

      const v3Built =
        world.getBlock(cx - 2, sy + 1, cz + 1) === BLOCKS.OVEN &&
        world.getBlock(cx - 2, sy + 1, cz) === BLOCKS.TABLE &&
        world.getBlock(cx, sy + 6, cz) === BLOCKS.WOOD;

      if (!v3Built) {
        clearPlot(-4, 4, -4, 5, 10);
        for (let dx = -4; dx <= 4; dx++) {
          for (let dz = -4; dz <= 5; dz++) {
            if (Math.abs(dx) === 4 || dz === -4 || dz === 5) {
              place(cx + dx, sy, cz + dz, BLOCKS.GRASS);
            }
          }
        }

        // Main 7x7 Castle Keep (dx: -3..3, dz: -3..3)
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const wx = cx + dx;
            const wz = cz + dz;
            fillFoundation(wx, wz, BLOCKS.COBBLESTONE);
            place(wx, sy, wz, Math.abs(dx) === 3 || Math.abs(dz) === 3 ? BLOCKS.COBBLESTONE : BLOCKS.STONE);

            const isEdge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const isCorner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            const isDoorway = dx === 0 && dz === 3;
            const isWindow = !isCorner && !isDoorway && (dx === 0 || dz === 0 || Math.abs(dx) === 2 || Math.abs(dz) === 2) && (Math.abs(dx) <= 1 || Math.abs(dz) <= 1);

            if (isDoorway) {
              place(wx, sy + 1, wz, BLOCKS.DOOR_CLOSED);
              place(wx, sy + 2, wz, BLOCKS.AIR);
              place(wx, sy + 3, wz, BLOCKS.STONE);
              place(wx, sy + 4, wz, BLOCKS.COBBLESTONE);
            } else if (isEdge) {
              place(wx, sy + 1, wz, isCorner ? BLOCKS.COBBLESTONE : BLOCKS.STONE);
              place(
                wx,
                sy + 2,
                wz,
                isCorner ? BLOCKS.COBBLESTONE : isWindow ? BLOCKS.GLASS : BLOCKS.STONE
              );
              place(wx, sy + 3, wz, isCorner ? BLOCKS.COBBLESTONE : BLOCKS.STONE);
              place(wx, sy + 4, wz, BLOCKS.COBBLESTONE);
            }
          }
        }

        // Corner Torch Pillars rising above castle walls (sy + 5 pillar + sy + 6 LAMP)
        for (const [cdx, cdz] of [
          [-3, -3],
          [3, -3],
          [-3, 3],
          [3, 3],
        ]) {
          place(cx + cdx, sy + 5, cz + cdz, BLOCKS.COBBLESTONE);
          place(cx + cdx, sy + 6, cz + cdz, BLOCKS.LAMP);
        }

        // Battlement parapet & flags along front & sides
        for (let dx = -2; dx <= 2; dx += 2) {
          place(cx + dx, sy + 5, cz + 3, BLOCKS.CASTLE_BATTLEMENT);
          place(cx + dx, sy + 5, cz - 3, BLOCKS.CASTLE_BATTLEMENT);
        }
        place(cx - 2, sy + 6, cz + 3, BLOCKS.CASTLE_FLAG);
        place(cx + 2, sy + 6, cz + 3, BLOCKS.CASTLE_FLAG);

        // Dark Oak Roof (BLOCKS.WOOD stepped roof at sy+4..sy+6)
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            place(cx + dx, sy + 5, cz + dz, BLOCKS.WOOD);
          }
        }
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            place(cx + dx, sy + 6, cz + dz, BLOCKS.WOOD);
          }
        }

        // Front stone porch & entrance torch pillars + sign
        for (let dx = -2; dx <= 2; dx++) {
          fillFoundation(cx + dx, porchZ, BLOCKS.COBBLESTONE);
          place(cx + dx, sy, porchZ, BLOCKS.STONE);
        }
        place(cx - 2, sy + 1, porchZ, BLOCKS.COBBLESTONE);
        place(cx - 2, sy + 2, porchZ, BLOCKS.LAMP);
        place(cx + 2, sy + 1, porchZ, BLOCKS.COBBLESTONE);
        place(cx + 2, sy + 2, porchZ, BLOCKS.LAMP);
        place(cx + 1, sy + 1, porchZ, BLOCKS.SIGN);
        world.setSignText(cx + 1, sy + 1, porchZ, "Mert'in Evi");

        // Interior: Real Bed, Workbench (TABLE), Oven (OVEN), Chest (CHEST) + Chair & Lamp
        place(cx - 2, sy + 1, cz - 2, BLOCKS.CHEST);
        place(cx + 2, sy + 1, cz - 1, BLOCKS.BED);
        place(cx - 2, sy + 1, cz, BLOCKS.TABLE);
        place(cx - 2, sy + 1, cz + 1, BLOCKS.OVEN);
        place(cx - 1, sy + 1, cz, BLOCKS.CHAIR);
        place(cx + 2, sy + 1, cz + 2, BLOCKS.LAMP);
      } else {
        world.setSignText(this.cabinSignPos.x, this.cabinSignPos.y, this.cabinSignPos.z, "Mert'in Evi");
      }

      for (let fx = 0; fx <= 1; fx++) {
        for (let fz = 0; fz <= 1; fz++) {
          fillFoundation(cx + 5 + fx, cz + fz, BLOCKS.DIRT);
          place(cx + 5 + fx, sy, cz + fz, BLOCKS.FARMLAND_WET);
          if (world.getBlock(cx + 5 + fx, sy + 1, cz + fz) === BLOCKS.AIR) {
            place(cx + 5 + fx, sy + 1, cz + fz, fx + fz === 0 ? BLOCKS.WHEAT_2 : BLOCKS.WHEAT_1);
          }
        }
      }

      this.position.set(cx + 0.5, sy + 1.05, porchZ + 0.5);
      this.targetPos.copy(this.position);
      this.cabinReady = true;
      return;
    }

    // Can'ın Evi: 7x7 tabanlı, huş (beyaz) ahşap ve geniş camlı, balkonlu iki katlı modern ev
    const doorZ = cz - 3; // 43
    const porchZ = doorZ - 1; // 42
    this.cabinDoorPos = { x: cx, y: sy + 1, z: doorZ };
    this.cabinChestPos = { x: cx - 2, y: sy + 1, z: cz + 2 };
    this.cabinFarmPos = { x: cx + 5, y: sy, z: cz };
    this.cabinSignPos = { x: cx + 1, y: sy + 1, z: porchZ }; // (9, sy+1, 42)

    this.offlineShieldSprite.position.set(cx + 0.5, sy + 2.75, doorZ + 0.5);
    this.offlineShieldSprite.visible = this.active && !this.isOnline;

    const v3Built =
      world.getBlock(cx - 2, sy + 1, cz - 1) === BLOCKS.OVEN &&
      world.getBlock(cx - 2, sy + 1, cz) === BLOCKS.TABLE &&
      world.getBlock(cx + 2, sy + 2, cz + 2) === BLOCKS.LADDER;

    if (!v3Built) {
      clearPlot(-4, 4, -5, 4, 11);
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -5; dz <= 4; dz++) {
          if (Math.abs(dx) === 4 || dz === -5 || dz === 4) {
            place(cx + dx, sy, cz + dz, BLOCKS.GRASS);
          }
        }
      }

      // Main 7x7 two-story modern footprint (dx: -3..3, dz: -3..3 -> wx: 5..11, wz: 43..49)
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const wx = cx + dx;
          const wz = cz + dz;
          fillFoundation(wx, wz, BLOCKS.STONE);
          place(wx, sy, wz, BLOCKS.PLANKS);

          const isEdge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
          const isCorner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
          const isDoorway = dx === 0 && dz === -3;
          const isGlassSpan = !isCorner && !isDoorway && (Math.abs(dx) <= 2 || Math.abs(dz) <= 2);

          // Floor 1 (4-block height: sy+1 .. sy+4)
          if (isDoorway) {
            place(wx, sy + 1, wz, BLOCKS.DOOR_CLOSED);
            place(wx, sy + 2, wz, BLOCKS.AIR);
            place(wx, sy + 3, wz, BLOCKS.BIRCH_WOOD);
            place(wx, sy + 4, wz, BLOCKS.BIRCH_WOOD);
          } else if (isEdge) {
            place(wx, sy + 1, wz, BLOCKS.BIRCH_WOOD);
            place(wx, sy + 2, wz, isGlassSpan ? BLOCKS.GLASS : BLOCKS.BIRCH_WOOD);
            place(wx, sy + 3, wz, isGlassSpan ? BLOCKS.GLASS : BLOCKS.BIRCH_WOOD);
            place(wx, sy + 4, wz, BLOCKS.BIRCH_WOOD);
          }

          // Floor 2 slab at sy+4 (leave ladder opening at dx=2, dz=2)
          if (!isEdge && !(dx === 2 && dz === 2)) {
            place(wx, sy + 4, wz, BLOCKS.PLANKS);
          }

          // Floor 2 (sy+5 .. sy+7)
          const isBalconyDoor = dx === 0 && dz === -3;
          if (isBalconyDoor) {
            place(wx, sy + 5, wz, BLOCKS.AIR);
            place(wx, sy + 6, wz, BLOCKS.AIR);
            place(wx, sy + 7, wz, BLOCKS.BIRCH_WOOD);
          } else if (isEdge) {
            place(wx, sy + 5, wz, isCorner ? BLOCKS.BIRCH_WOOD : isGlassSpan ? BLOCKS.GLASS : BLOCKS.BIRCH_WOOD);
            place(wx, sy + 6, wz, isCorner ? BLOCKS.BIRCH_WOOD : isGlassSpan ? BLOCKS.GLASS : BLOCKS.BIRCH_WOOD);
            place(wx, sy + 7, wz, BLOCKS.BIRCH_WOOD);
          }

          // Modern flat overhang roof at sy+8
          place(wx, sy + 8, wz, isEdge ? BLOCKS.WOOD : BLOCKS.BIRCH_WOOD);
        }
      }

      // 2nd floor front balcony (dz = -4 -> wz = 42, dx: -2..2) + porch underneath
      for (let dx = -2; dx <= 2; dx++) {
        const wx = cx + dx;
        fillFoundation(wx, porchZ, BLOCKS.STONE);
        place(wx, sy, porchZ, BLOCKS.STONE);
        place(wx, sy + 4, porchZ, BLOCKS.PLANKS);
        place(wx, sy + 5, porchZ, BLOCKS.FENCE);
      }
      place(cx - 2, sy + 6, porchZ, BLOCKS.LAMP);
      place(cx + 2, sy + 6, porchZ, BLOCKS.LAMP);

      // Ladder connecting floor 1 to floor 2
      for (let ly = sy + 1; ly <= sy + 4; ly++) {
        place(cx + 2, ly, cz + 2, BLOCKS.LADDER);
      }

      // Front sign
      place(cx + 1, sy + 1, porchZ, BLOCKS.SIGN);
      world.setSignText(cx + 1, sy + 1, porchZ, "Can'ın Evi");

      // Floor 1 interior: Chest, Workbench (TABLE), Oven (OVEN), Sofa, Lamp
      place(cx - 2, sy + 1, cz + 2, BLOCKS.CHEST);
      place(cx - 2, sy + 1, cz, BLOCKS.TABLE);
      place(cx - 2, sy + 1, cz - 1, BLOCKS.OVEN);
      place(cx + 1, sy + 1, cz - 1, BLOCKS.SOFA);
      place(cx + 2, sy + 1, cz - 2, BLOCKS.LAMP);

      // Floor 2 interior: Real Bed + Lamp
      place(cx - 2, sy + 5, cz + 1, BLOCKS.BED);
      place(cx + 2, sy + 5, cz - 2, BLOCKS.LAMP);
    } else {
      world.setSignText(this.cabinSignPos.x, this.cabinSignPos.y, this.cabinSignPos.z, "Can'ın Evi");
    }

    for (let fx = 0; fx <= 1; fx++) {
      for (let fz = 0; fz <= 1; fz++) {
        fillFoundation(cx + 5 + fx, cz + fz, BLOCKS.DIRT);
        place(cx + 5 + fx, sy, cz + fz, BLOCKS.FARMLAND_WET);
        if (world.getBlock(cx + 5 + fx, sy + 1, cz + fz) === BLOCKS.AIR) {
          place(cx + 5 + fx, sy + 1, cz + fz, fx + fz === 0 ? BLOCKS.WHEAT_2 : BLOCKS.WHEAT_1);
        }
      }
    }

    this.position.set(cx + 0.5, sy + 1.05, porchZ + 0.5);
    this.targetPos.copy(this.position);
    this.cabinReady = true;
  }

  public getAllUnreturnedItems(): number[] {
    return [...this.stolenItems, ...this.cabinStashedItems];
  }

  public getHonestActivityReply(): string {
    switch (this.state) {
      case 'mining':
      case 'gather_ore':
      case 'race_ore':
        return 'madendeyim şu an';
      case 'farm_work':
        return 'tarlamla uğraşıyorum';
      case 'fishing':
        return 'gölde balık tutuyorum';
      case 'forest_chop':
      case 'gather_wood':
        return 'ormanda odun kesiyorum';
      case 'guard_home':
        return 'kapıda nöbetteyim';
      case 'race_treasure':
        return 'hazine avındayım!';
      case 'follow_player':
        return 'yanına geliyorum işte';
      case 'pick_flowers':
        return 'bahçeden rengârenk çiçekler topluyorum!';
      case 'cook_kitchen':
        return 'mutfakta sıcacık lezzetli yemekler pişiriyorum!';
      case 'hangout_girls':
        return 'kızlar takımıyla sohbet edip takılıyoruz!';
      case 'mermaid_swim':
        return 'deniz kızı kolyemi taktım, suda yüzüyorum!';
      case 'sleep_home':
        return 'evimde kapıyı kapattım uyuyorum 💤';
      case 'team_mischief':
      case 'sneak_steal':
      case 'flee_with_loot':
      case 'use_stolen_loot':
        return 'hiç, buralarda geziyorum :)';
      default:
        return Math.random() < 0.5 ? 'ben burdayım' : 'evimin ordayım';
    }
  }

  private _findNearestOreTarget(world: World): { x: number; y: number; z: number; blockId: number } | null {
    const cx = Math.floor(this.position.x);
    const cz = Math.floor(this.position.z);
    let bestDist = 999;
    let found: { x: number; y: number; z: number; blockId: number } | null = null;

    // Scan local surroundings first for surface ore or stone
    for (let dx = -18; dx <= 18; dx += 2) {
      for (let dz = -18; dz <= 18; dz += 2) {
        const wx = cx + dx;
        const wz = cz + dz;
        if (isInsideAnyHouse(wx, wz)) continue;
        const sy = Math.round(world.findSurfaceY(wx, wz));
        if (sy < SEA_LEVEL + 1) continue;
        for (let y = sy - 1; y <= sy + 2; y++) {
          const b = world.getBlock(wx, y, wz);
          if (b === BLOCKS.IRON_ORE || b === BLOCKS.COAL_ORE || b === BLOCKS.GOLD_ORE || b === BLOCKS.STONE) {
            const d = Math.hypot(dx, dz);
            if (d < bestDist) {
              bestDist = d;
              found = { x: wx, y, z: wz, blockId: b };
            }
            break;
          }
        }
      }
    }
    if (found) return found;

    // Otherwise head to safe upper gallery of the Zengin Maden Mağarası (54..62, -54..-52)
    const mineBaseH = Math.max(SEA_LEVEL + 3, Math.round(world.findSurfaceY(56, -53)));
    const wallCandidates = [
      { x: 54, y: mineBaseH + 1, z: -53 },
      { x: 54, y: mineBaseH + 2, z: -54 },
      { x: 62, y: mineBaseH + 1, z: -53 },
    ];
    for (const c of wallCandidates) {
      const b = world.getBlock(c.x, c.y, c.z);
      if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
        return { x: c.x, y: c.y, z: c.z, blockId: b };
      }
    }
    return { x: 56, y: mineBaseH, z: -53, blockId: BLOCKS.STONE };
  }

  private _findNearestWaterShore(world: World): { sx: number; sy: number; sz: number; wx: number; wz: number } | null {
    const cx = Math.floor(this.profile.cabinAnchor.x);
    const cz = Math.floor(this.profile.cabinAnchor.z);
    let bestDist = 999;
    let best: { sx: number; sy: number; sz: number; wx: number; wz: number } | null = null;
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (let x = -18; x <= 22; x += 2) {
      for (let z = cz - 24; z <= cz + 24; z += 2) {
        if (isInsideAnyHouse(x, z)) continue;
        const sy = Math.round(world.findSurfaceY(x, z));
        if (sy < SEA_LEVEL || sy > SEA_LEVEL + 4) continue;
        const ground = world.getBlock(x, sy, z);
        if (ground === BLOCKS.WATER || ground === BLOCKS.AIR) continue;
        for (const [ox, oz] of dirs) {
          if (world.getBlock(x + ox, SEA_LEVEL, z + oz) === BLOCKS.WATER) {
            const d = Math.hypot(x - cx, z - cz);
            if (d < bestDist) {
              bestDist = d;
              best = { sx: x, sy: sy + 1, sz: z, wx: x + ox, wz: z + oz };
            }
            break;
          }
        }
      }
    }
    return best;
  }

  private _findNearestTreeTarget(world: World): { x: number; y: number; z: number } | null {
    const cx = Math.floor(this.position.x);
    const cz = Math.floor(this.position.z);
    let bestDist = 999;
    let found: { x: number; y: number; z: number } | null = null;
    for (let dx = -22; dx <= 22; dx += 2) {
      for (let dz = -22; dz <= 22; dz += 2) {
        const wx = cx + dx;
        const wz = cz + dz;
        if (isInsideAnyHouse(wx, wz) || Math.hypot(wx - 8, wz - 9) <= 15) continue;
        const sy = Math.round(world.findSurfaceY(wx, wz));
        for (let y = sy - 3; y <= sy + 3; y++) {
          if (y < SEA_LEVEL + 1 || y >= CHUNK_HEIGHT - 2) continue;
          const b = world.getBlock(wx, y, wz);
          if (b === BLOCKS.WOOD || b === BLOCKS.BIRCH_WOOD) {
            const d = Math.hypot(dx, dz);
            if (d < bestDist) {
              bestDist = d;
              found = { x: wx, y, z: wz };
            }
            break;
          }
        }
      }
    }
    return found;
  }

  private _findNearestFlowerTarget(world: World): { x: number; y: number; z: number; blockId: number } | null {
    const cx = Math.floor(this.position.x);
    const cz = Math.floor(this.position.z);
    let bestDist = 999;
    let found: { x: number; y: number; z: number; blockId: number } | null = null;
    for (let dx = -22; dx <= 22; dx += 1) {
      for (let dz = -22; dz <= 22; dz += 1) {
        const wx = cx + dx;
        const wz = cz + dz;
        if (isInsideAnyHouse(wx, wz)) continue;
        const sy = Math.round(world.findSurfaceY(wx, wz));
        if (sy < SEA_LEVEL + 1 || sy >= CHUNK_HEIGHT - 2) continue;
        for (let y = sy; y <= sy + 2; y++) {
          const b = world.getBlock(wx, y, wz);
          if (isFlowerBlockId(b)) {
            const d = Math.hypot(dx, dz);
            if (d > 1.2 && d < bestDist) {
              bestDist = d;
              found = { x: wx, y, z: wz, blockId: b };
            }
            break;
          }
        }
      }
    }
    return found;
  }

  private _findKitchenOvenTarget(world: World, playerPos: THREE.Vector3): { x: number; y: number; z: number; isEzgiHouse: boolean } | null {
    // Prefer Ezgi's starter kitchen if near starter home & door open, else Pelin's own kitchen
    const cx = this.profile.cabinAnchor.x;
    const cz = this.profile.cabinAnchor.z;
    if (this.profile.isHelper && Math.hypot(playerPos.x - 8, playerPos.z - 9) < 16) {
      for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
        const b = world.getBlock(5, y, 7);
        if (b === BLOCKS.OVEN || b === BLOCKS.OVEN_ON) {
          const doorOpen = world.getBlock(8, y, 5) === BLOCKS.DOOR_OPEN;
          if (doorOpen) {
            return { x: 5, y, z: 7, isEzgiHouse: true };
          }
        }
      }
    }
    const ownY = this.cabinFloorY + 1;
    const ownB = world.getBlock(cx - 2, ownY, cz + 1);
    if (ownB === BLOCKS.OVEN || ownB === BLOCKS.OVEN_ON) {
      return { x: cx - 2, y: ownY, z: cz + 1, isEzgiHouse: false };
    }
    return null;
  }

  public startNormalRoutine(
    world: World,
    playerPos: THREE.Vector3,
    mode?:
      | 'build_home'
      | 'farm_work'
      | 'fishing'
      | 'mining'
      | 'forest_chop'
      | 'roaming'
      | 'pick_flowers'
      | 'cook_kitchen'
      | 'hangout_girls'
      | 'mermaid_swim',
    elaPos?: { x: number; y: number; z: number }
  ): void {
    this.pose = 'stand';
    let pick: RivalBotState;
    if (mode) {
      pick = mode;
    } else if (this.profile.isHelper) {
      const pelinPool = [
        'pick_flowers',
        'cook_kitchen',
        'hangout_girls',
        'mermaid_swim',
        'farm_work',
        'hangout_girls',
        'pick_flowers',
        'roaming',
      ] as const;
      pick = pelinPool[Math.floor(Math.random() * pelinPool.length)];
    } else {
      const boysPool = ['farm_work', 'mining', 'fishing', 'forest_chop', 'build_home', 'roaming'] as const;
      pick = boysPool[Math.floor(Math.random() * boysPool.length)];
    }

    this.state = pick;
    this.stateTimer = 18 + Math.random() * 14;
    this.routineActionTimer = 2.0;
    this.activityWorkTimer = 0;

    if (pick === 'pick_flowers') {
      const flower = this._findNearestFlowerTarget(world);
      this.flowerTarget = flower;
      if (flower) {
        this.targetPos.set(flower.x + 0.5, flower.y + 0.05, flower.z + 0.5);
        this.speed = 1.55;
        this.avatar.updateHeldItem(flower.blockId);
      } else {
        this._pickRoamTarget(world, playerPos);
        this.state = 'roaming';
        this.avatar.updateHeldItem(BLOCKS.FLOWER_DAISY);
      }
    } else if (pick === 'cook_kitchen') {
      const oven = this._findKitchenOvenTarget(world, playerPos);
      this.cookOvenPos = oven;
      this.cookStage = 'to_oven';
      this.cookActiveLit = false;
      if (oven) {
        this.targetPos.set(oven.x + 1.15, oven.y + 0.05, oven.z + 0.5);
        this.speed = 1.6;
        this.avatar.updateHeldItem(BLOCKS.BREAD);
      } else {
        this._pickRoamTarget(world, playerPos);
        this.state = 'roaming';
        this.avatar.updateHeldItem(BLOCKS.BREAD);
      }
    } else if (pick === 'hangout_girls') {
      const dElaToPlayer = elaPos
        ? Math.hypot(elaPos.x - playerPos.x, elaPos.z - playerPos.z)
        : 999;
      if (elaPos && (dElaToPlayer < 48 || Math.random() < 0.25)) {
        // Visit Crystal City's Ela (or meet Ezgi & Ela together!)
        this.targetPos.set(elaPos.x + 1.5, elaPos.y + 0.05, elaPos.z + 1.5);
        this.setTalkFocus('Ezgi Ada', 8);
      } else {
        // Hang out right beside Ezgi Ada
        const ang = Math.random() * Math.PI * 2;
        const tx = playerPos.x + Math.cos(ang) * 2.1;
        const tz = playerPos.z + Math.sin(ang) * 2.1;
        const ty = findBotGroundY(world, tx, playerPos.y, tz);
        this.targetPos.set(tx, ty + 0.05, tz);
        this.setTalkFocus('Ezgi Ada', 8);
      }
      this.speed = 1.85;
      this.stateTimer = 16 + Math.random() * 10;
      this.avatar.updateHeldItem(BLOCKS.FLOWER_ROSE);
    } else if (pick === 'mermaid_swim') {
      const shore = this._findNearestWaterShore(world);
      if (shore) {
        // Swim a couple of blocks into open water past the shore edge
        const dirX = shore.wx - shore.sx;
        const dirZ = shore.wz - shore.sz;
        const swimX = shore.wx + dirX * 3 + 0.5;
        const swimZ = shore.wz + dirZ * 3 + 0.5;
        this.mermaidSwimTarget = { x: swimX, z: swimZ };
        this.targetPos.set(swimX, SEA_LEVEL - 0.45, swimZ);
        this.speed = 1.85;
        this.stateTimer = 16 + Math.random() * 8;
        this.avatar.updateHeldItem(BLOCKS.MERMAID_NECKLACE_PINK);
      } else {
        this._pickRoamTarget(world, playerPos);
        this.state = 'roaming';
        this.avatar.updateHeldItem(BLOCKS.FLOWER_DAISY);
      }
    } else if (pick === 'build_home') {
      const cx = this.profile.cabinAnchor.x;
      const cz = this.profile.cabinAnchor.z;
      const frontDir = this.profile.id === 'rival-can' ? -4 : this.profile.id === 'rival-pelin' ? 7 : 4;
      const tx = Math.round(cx + (Math.random() - 0.5) * 4);
      const tz = Math.round(cz + frontDir + (Math.random() - 0.5) * 2);
      const ty = findBotGroundY(world, tx + 0.5, this.cabinFloorY + 1, tz + 0.5);
      this.targetPos.set(tx + 0.5, ty + 0.05, tz + 0.5);
      this.speed = 1.35;
      this.avatar.updateHeldItem(BLOCKS.PLANKS);
    } else if (pick === 'farm_work' && this.cabinFarmPos) {
      this.targetPos.set(this.cabinFarmPos.x - 0.8, this.cabinFarmPos.y + 1.05, this.cabinFarmPos.z + 0.5);
      this.speed = 1.4;
      this.avatar.updateHeldItem(BLOCKS.HOE_WOOD);
    } else if (pick === 'mining') {
      const ore = this._findNearestOreTarget(world);
      this.mineTarget = ore;
      if (ore) {
        const standX = ore.x === 54 ? 56 : ore.x === 62 ? 60 : ore.x;
        const standZ = ore.z;
        const standY = findBotGroundY(world, standX + 0.5, ore.y + 1, standZ + 0.5);
        this.targetPos.set(standX + 0.5, standY + 0.05, standZ + 0.5);
      } else {
        this._pickRoamTarget(world, playerPos);
      }
      this.speed = 1.55;
      this.avatar.updateHeldItem(BLOCKS.PICKAXE_IRON);
    } else if (pick === 'forest_chop') {
      const tree = this._findNearestTreeTarget(world);
      this.forestTreePos = tree;
      if (tree) {
        const standY = findBotGroundY(world, tree.x + 1.2, tree.y + 1, tree.z + 0.5);
        this.targetPos.set(tree.x + 1.2, standY + 0.05, tree.z + 0.5);
      } else {
        this._pickRoamTarget(world, playerPos);
      }
      this.speed = 1.5;
      this.avatar.updateHeldItem(BLOCKS.AXE_DIAMOND);
    } else if (pick === 'fishing') {
      const shore = this._findNearestWaterShore(world);
      if (shore) {
        this.fishingWaterPos = { x: shore.wx, z: shore.wz };
        this.targetPos.set(shore.sx + 0.5, shore.sy + 0.05, shore.sz + 0.5);
      } else {
        this.fishingWaterPos = null;
        this._pickRoamTarget(world, playerPos);
        this.state = 'roaming';
      }
      this.speed = 1.45;
      this.avatar.updateHeldItem(BLOCKS.FISHING_ROD);
    } else {
      this._pickRoamTarget(world, playerPos);
      this.avatar.updateHeldItem(BLOCKS.BREAD);
    }
  }

  // Pelin helper / buddy states
  public startFollowPlayer(playerPos: THREE.Vector3, callbacks?: RivalBotCallbacks, silent = false): void {
    this.state = 'follow_player';
    this.pendingComeToPlayer = false;
    this.stateTimer = 90;
    this.speed = 1.95;
    this.targetPos.set(playerPos.x + 1.2, playerPos.y, playerPos.z + 1.2);
    this.avatar.updateHeldItem(BLOCKS.APPLE);
    if (!silent) {
      this.say('tamam geliyorum', callbacks, 4.0, true, 'Ezgi Ada');
    }
  }

  public startGatherWood(world: World, playerPos: THREE.Vector3, callbacks?: RivalBotCallbacks): void {
    this.state = 'gather_wood';
    this.helperWorkTimer = 0;
    this.helperHarvestedCount = 0;
    this.stateTimer = 45;
    this.speed = 1.8;
    this.avatar.updateHeldItem(BLOCKS.AXE_DIAMOND);

    // Search for nearest tree block
    const px = Math.floor(playerPos.x);
    const pz = Math.floor(playerPos.z);
    let bestDist = 999;
    let foundX = px;
    let foundY = 20;
    let foundZ = pz;
    for (let dx = -18; dx <= 18; dx++) {
      for (let dz = -18; dz <= 18; dz++) {
        const wx = px + dx;
        const wz = pz + dz;
        if (isInsideAnyHouse(wx, wz)) continue;
        const sy = Math.round(world.findSurfaceY(wx, wz));
        for (let y = sy; y <= sy + 7; y++) {
          const b = world.getBlock(wx, y, wz);
          if (b === BLOCKS.WOOD || b === BLOCKS.BIRCH_WOOD) {
            const dist = Math.hypot(dx, dz);
            if (dist < bestDist) {
              bestDist = dist;
              foundX = wx;
              foundY = y;
              foundZ = wz;
            }
            break;
          }
        }
      }
    }
    if (bestDist < 900) {
      this.targetPos.set(foundX + 0.5, foundY + 0.05, foundZ + 0.5);
    } else {
      this.targetPos.set(px + 4, playerPos.y, pz + 4);
    }
    this.say('Hemen en yakın ağaçtan odun topluyorum!', callbacks, 4.2, true, 'Ezgi Ada');
  }

  public startGatherOre(world: World, playerPos: THREE.Vector3, callbacks?: RivalBotCallbacks): void {
    this.state = 'gather_ore';
    this.helperWorkTimer = 0;
    this.helperHarvestedCount = 0;
    this.stateTimer = 45;
    this.speed = 1.8;
    this.avatar.updateHeldItem(BLOCKS.PICKAXE_IRON);

    // Search for nearest stone or ore
    const px = Math.floor(playerPos.x);
    const pz = Math.floor(playerPos.z);
    let bestDist = 999;
    let foundX = px;
    let foundY = 18;
    let foundZ = pz;
    for (let dx = -18; dx <= 18; dx++) {
      for (let dz = -18; dz <= 18; dz++) {
        const wx = px + dx;
        const wz = pz + dz;
        const sy = Math.round(world.findSurfaceY(wx, wz));
        for (let y = sy - 2; y <= sy + 1; y++) {
          const b = world.getBlock(wx, y, wz);
          if (
            b === BLOCKS.STONE ||
            b === BLOCKS.COAL_ORE ||
            b === BLOCKS.IRON_ORE ||
            b === BLOCKS.COBBLESTONE
          ) {
            const dist = Math.hypot(dx, dz);
            if (dist < bestDist) {
              bestDist = dist;
              foundX = wx;
              foundY = y;
              foundZ = wz;
            }
            break;
          }
        }
      }
    }
    if (bestDist < 900) {
      this.targetPos.set(foundX + 0.5, foundY + 0.05, foundZ + 0.5);
    } else {
      this.targetPos.set(px + 5, playerPos.y, pz + 5);
    }
    this.say('Hemen taş ve maden kazmaya gidiyorum!', callbacks, 4.2, true, 'Ezgi Ada');
  }

  public startGuardHome(world: World, callbacks?: RivalBotCallbacks): void {
    this.state = 'guard_home';
    this.stateTimer = 120;
    this.speed = 1.9;
    const dy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(8, 4));
    this.targetPos.set(8.5, dy + 0.05, 4.2);
    this.avatar.updateHeldItem(BLOCKS.SWORD_IRON);
    this.say('Evinin kapısında nöbetteyim, merak etme Ezgi!', callbacks, 4.5, true, 'Ezgi Ada');
  }

  public startSneakSteal(world: World): void {
    if (this.profile.isHelper) return; // Pelin never steals
    this.state = 'sneak_steal';
    this.stealStage = 'approach_door';
    this.alarmTriggeredThisSteal = false;
    this.stealWaitTimer = 30;
    const doorY = Math.max(SEA_LEVEL + 1, world.findSurfaceY(8, 4));
    this.targetPos.set(8.5, doorY + 0.05, 4.0);
    this.speed = 1.75;
    this.avatar.updateHeldItem(BLOCKS.PICKAXE_IRON);
  }

  public startFleeToCabin(world: World, callbacks: RivalBotCallbacks): void {
    this.state = 'flee_with_loot';
    this.stateTimer = 35;
    if (this.cabinDoorPos) {
      const porchZ =
        this.cabinDoorPos.z < this.profile.cabinAnchor.z
          ? this.cabinDoorPos.z - 1
          : this.cabinDoorPos.z + 1;
      this.targetPos.set(this.cabinDoorPos.x + 0.5, this.cabinDoorPos.y + 0.05, porchZ + 0.5);
    } else {
      const fy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(this.profile.cabinAnchor.x, this.profile.cabinAnchor.z));
      this.targetPos.set(this.profile.cabinAnchor.x + 0.5, fy + 0.05, this.profile.cabinAnchor.z + 0.5);
    }
    this.speed = 2.0;
    this.say('Hahaha! Eşyanı aldım, kulübeme kaçıyorum!', callbacks, 5.0, true, 'Ezgi Ada');
  }

  public startOreRace(x: number, y: number, z: number, blockId: number, callbacks: RivalBotCallbacks): void {
    this.state = 'race_ore';
    this.oreTarget = { x, y, z, blockId };
    this.oreMineProgress = 0;
    this.stateTimer = 10.0;
    this.targetPos.set(x + 0.5, y + 0.05, z + 0.5);
    this.speed = 2.2;
    this.avatar.updateHeldItem(BLOCKS.PICKAXE_IRON);
    const msg =
      blockId === BLOCKS.DIAMOND_ORE ? 'elması ilk ben gördüm, kapışalım!' : 'bu maden benim, önce ben kıracağım!';
    this.say(msg, callbacks, 4.2, true, 'Ezgi Ada');
  }

  public startTreasureRace(x: number, y: number, z: number, callbacks: RivalBotCallbacks): void {
    this.state = 'race_treasure';
    this.treasureTarget = { x, y, z };
    this.treasureArrivedFirst = false;
    this.stateTimer = 50;
    this.targetPos.set(x + 0.5, y + 0.05, z + 0.5);
    this.speed = 2.15;
    this.avatar.updateHeldItem(BLOCKS.TREASURE_MAP);
    this.say('defineye senden önce varıcam görürsün!', callbacks, 4.8, true, 'Ezgi Ada');
  }

  public startSleepHome(world: World, callbacks?: RivalBotCallbacks): void {
    if (this.state === 'sleep_home') return;
    this.state = 'sleep_home';
    this.sleepStage = 'to_door';
    this.sleepSaidGoodnight = false;
    this.pendingExitPorch = false;
    this.pose = 'stand';
    this.stateTimer = 75;
    this.speed = 2.15;
    if (this.cabinDoorPos) {
      const porchZ =
        this.cabinDoorPos.z < this.profile.cabinAnchor.z
          ? this.cabinDoorPos.z - 1
          : this.cabinDoorPos.z + 1;
      const py = findBotGroundY(world, this.cabinDoorPos.x + 0.5, this.cabinFloorY + 1, porchZ + 0.5);
      this.targetPos.set(this.cabinDoorPos.x + 0.5, py + 0.05, porchZ + 0.5);
    } else {
      this.targetPos.set(this.profile.cabinAnchor.x + 0.5, this.cabinFloorY + 1.05, this.profile.cabinAnchor.z + 0.5);
    }
    this.avatar.updateHeldItem(BLOCKS.LAMP);
    if (this.quietChatTimer <= 0) {
      this.quietChatTimer = 45;
      this.say('hava karardı, evime gidip uyuyacağım!', callbacks, 4.0);
    }
  }

  public startTeamMischief(
    role: 'grabber' | 'lookout',
    partner: RivalBot | null,
    target: {
      x: number;
      y: number;
      z: number;
      itemId: number;
      isWorldProp: boolean;
      label: string;
      lookoutX: number;
      lookoutZ: number;
    },
    world: World,
    callbacks?: RivalBotCallbacks
  ): void {
    if (this.profile.isHelper) return;
    this.pose = 'stand';
    this.state = 'team_mischief';
    this.mischiefRole = role;
    this.mischiefPartner = partner;
    this.mischiefTarget = target;
    this.stateTimer = 42;
    this.speed = 1.95;
    if (role === 'grabber') {
      this.targetPos.set(target.x + 0.5, target.y + 0.05, target.z + 0.5);
      this.avatar.updateHeldItem(BLOCKS.AIR);
      const partnerName = partner?.profile.name ?? 'Can';
      this.say(
        `${partnerName} etrafı kolla, gizlice ${target.label} kapıp kaçıyoruz!`,
        callbacks,
        4.4,
        true,
        partnerName
      );
    } else {
      const ly = findBotGroundY(world, target.lookoutX, target.y + 1, target.lookoutZ);
      this.targetPos.set(target.lookoutX, ly + 0.05, target.lookoutZ);
      this.avatar.updateHeldItem(BLOCKS.AIR);
      this.say('Tamamdır ben gözcülük yapıyorum, kimse bakmıyor!', callbacks, 4.0, true, partner?.profile.name);
    }
  }

  public hasAnyStolenItems(): boolean {
    return (
      this.stolenItems.length > 0 ||
      this.cabinStashedItems.length > 0 ||
      this.stolenWorldProps.length > 0 ||
      this.placedCabinProp !== null
    );
  }

  public surrender(playerPos: THREE.Vector3, world: World, callbacks?: RivalBotCallbacks): number[] {
    const items = [...this.stolenItems, ...this.cabinStashedItems];
    this.stolenItems = [];
    this.cabinStashedItems = [];
    this.oreTarget = null;
    this.mischiefTarget = null;
    this.mischiefPartner = null;
    this.pose = 'stand';

    if (this.placedCabinProp) {
      callbacks?.onBreakWorldBlock?.(this.placedCabinProp.x, this.placedCabinProp.y, this.placedCabinProp.z);
      this.placedCabinProp = null;
    }

    while (this.stolenWorldProps.length > 0) {
      const prop = this.stolenWorldProps.pop()!;
      if (world.getBlock(prop.x, prop.y, prop.z) === BLOCKS.AIR) {
        callbacks?.onRestoreWorldProp?.(prop.x, prop.y, prop.z, prop.blockId);
        const matchIdx = items.indexOf(prop.blockId);
        if (matchIdx >= 0) {
          items.splice(matchIdx, 1);
        }
      }
    }

    this.state = 'surrender';
    this.stateTimer = 3.4;
    this.say('Eyvah yakalandım! Tamam al eşyalarını geri veriyorum!', callbacks, 4.8, true, 'Ezgi Ada');
    this.avatar.updateHeldItem(BLOCKS.PLANKS);

    const dx = this.position.x - playerPos.x;
    const dz = this.position.z - playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    const rx = this.position.x + (dx / len) * 5;
    const rz = this.position.z + (dz / len) * 5;
    const ry = Math.max(SEA_LEVEL + 1, world.findSurfaceY(rx, rz));
    this.targetPos.set(rx, ry + 0.05, rz);
    this.speed = 1.3;
    return items;
  }

  public think500ms(
    world: World,
    playerPos: THREE.Vector3,
    lockedDoors: Set<string>,
    callbacks: RivalBotCallbacks,
    isNight = false,
    elaPos?: { x: number; y: number; z: number }
  ): void {
    if (!this.active) return;

    this.ensureCabin(world, callbacks);

    // Online / offline lifecycle tick (stay online at night so bots sleep in their homes & keep mischief smooth)
    if (this.isOnline) {
      if (!isNight && this.state !== 'flee_with_loot' && this.state !== 'sneak_steal' && this.state !== 'team_mischief' && this.state !== 'use_stolen_loot') {
        this.onlineSessionTimer -= 0.5;
        if (this.onlineSessionTimer <= 0) {
          this.setOnline(false, world, callbacks, playerPos);
          return;
        }
      }
    } else {
      this.offlineSessionTimer -= 0.5;
      if (this.offlineSessionTimer <= 0) {
        this.setOnline(true, world, callbacks, playerPos);
      }
      return;
    }

    this.stateTimer = Math.max(0, this.stateTimer - 0.5);
    this.quietChatTimer = Math.max(0, this.quietChatTimer - 0.5);
    if (this.stealWaitTimer > 0) this.stealWaitTimer = Math.max(0, this.stealWaitTimer - 0.5);
    if (this.routineActionTimer > 0) this.routineActionTimer = Math.max(0, this.routineActionTimer - 0.5);

    const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    const distToTarget = Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z);

    // Night Sleep Transition: go home, close door, and sleep in bed
    if (isNight) {
      if (
        this.state !== 'sleep_home' &&
        this.state !== 'flee_with_loot' &&
        this.state !== 'surrender' &&
        this.state !== 'intercept_thief'
      ) {
        if (this.cookActiveLit && this.cookOvenPos) {
          callbacks.onPlaceWorldBlock?.(this.cookOvenPos.x, this.cookOvenPos.y, this.cookOvenPos.z, BLOCKS.OVEN);
          this.cookActiveLit = false;
        }
        this.startSleepHome(world, callbacks);
      }
    } else if (this.state === 'sleep_home') {
      // Morning wake up! Step cleanly out through cabin door to porch before starting day routine
      this.pose = 'stand';
      const cx = this.profile.cabinAnchor.x;
      const cz = this.profile.cabinAnchor.z;
      if (this.profile.id === 'rival-can' && this.position.y > this.cabinFloorY + 3) {
        this.position.set(cx + 0.5, this.cabinFloorY + 1.05, cz - 1.5);
      }
      if (this.cabinDoorPos) {
        world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_OPEN, false, true);
        this.autoOpenedDoor = { ...this.cabinDoorPos };
        const porchZ =
          this.cabinDoorPos.z < cz ? this.cabinDoorPos.z - 1 : this.cabinDoorPos.z + 1;
        const py = findBotGroundY(world, this.cabinDoorPos.x + 0.5, this.cabinFloorY + 1, porchZ + 0.5);
        this.state = 'roaming';
        this.pendingExitPorch = true;
        this.stateTimer = 14;
        this.speed = 1.95;
        this.targetPos.set(this.cabinDoorPos.x + 0.5, py + 0.05, porchZ + 0.5);
        this.say('Günaydın! Yeni gün harika geçecek ☀️', callbacks, 4.0);
        return;
      }
      this.say('Günaydın! Yeni gün harika geçecek ☀️', callbacks, 4.0);
      this.startNormalRoutine(world, playerPos, undefined, elaPos);
      return;
    }

    if (this.pendingExitPorch) {
      if (distToTarget < 1.35 || this.stateTimer <= 2) {
        this.pendingExitPorch = false;
        this.startNormalRoutine(world, playerPos, undefined, elaPos);
      }
      return;
    }

    if (this.state === 'sleep_home') {
      const cx = this.profile.cabinAnchor.x;
      const cz = this.profile.cabinAnchor.z;
      const sy = this.cabinFloorY;
      if (this.sleepStage === 'to_door') {
        const doorX = this.cabinDoorPos?.x ?? cx;
        const doorZ = this.cabinDoorPos?.z ?? cz;
        const porchZ = doorZ < cz ? doorZ - 1 : doorZ + 1;
        const distToPorch = Math.hypot(doorX + 0.5 - this.position.x, porchZ + 0.5 - this.position.z);
        if (this.blockedAccum > 1.8) {
          this.blockedAccum = 0;
          const py = findBotGroundY(world, doorX + 0.5, sy + 1, porchZ + 0.5);
          this.targetPos.set(doorX + 0.5, py + 0.05, porchZ + 0.5);
        }
        if (distToPorch < 2.1 || this.stateTimer <= 10) {
          if (this.cabinDoorPos) {
            world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_OPEN, false, true);
          }
          this.sleepStage = 'to_bed';
          if (this.profile.id === 'rival-can') {
            this.targetPos.set(cx + 1.4, sy + 1.05, cz + 1.6);
          } else {
            this.targetPos.set(cx + 1.5, sy + 1.05, cz - 0.5);
          }
        }
      } else if (this.sleepStage === 'to_bed') {
        if (this.cabinDoorPos && world.getBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z) === BLOCKS.DOOR_CLOSED) {
          world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_OPEN, false, true);
        }
        if (distToTarget < 1.75 || this.stateTimer <= 2) {
          if (this.cabinDoorPos && world.getBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z) === BLOCKS.DOOR_OPEN) {
            world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_CLOSED, false, true);
            callbacks.onCloseDoor?.(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z);
          }
          if (this.profile.id === 'rival-can') {
            // Step smoothly up to 2nd floor bed
            this.position.set(cx - 1.35, sy + 5.05, cz + 1.15);
            this.targetPos.copy(this.position);
          } else {
            this.position.set(cx + 1.45, sy + 1.05, cz - 0.85);
            this.targetPos.copy(this.position);
          }
          this.sleepStage = 'sleeping';
          this.pose = 'sleep';
          this.avatar.updateHeldItem(BLOCKS.AIR);
          if (!this.sleepSaidGoodnight) {
            this.sleepSaidGoodnight = true;
            this.say('Kapımı kapattım, iyi geceler 💤', callbacks, 3.8);
          }
        }
      } else {
        this.pose = 'sleep';
        this.targetPos.copy(this.position);
        if (this.cabinDoorPos && world.getBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z) === BLOCKS.DOOR_OPEN) {
          world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_CLOSED, false, true);
          callbacks.onCloseDoor?.(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z);
        }
      }
      return;
    }

    // Pelin auto-shares promised items once near Ezgi
    if (this.profile.isHelper && this.pendingShareItem && distToPlayer <= 3.3) {
      const gift = this.pendingShareItem;
      this.pendingShareItem = null;
      this.avatar.triggerSwing();
      callbacks.onGivePlayerItem?.(gift.itemId, gift.count);
      const itemName = BLOCK_META[gift.itemId]?.name ?? 'eşya';
      this.say(`al bakalım ezgi, ${gift.count} ${itemName.toLowerCase()} sana verdim!`, callbacks, 4.4, true, 'Ezgi Ada');
    }

    // Surrender recovery
    if (this.state === 'surrender') {
      if (this.stateTimer <= 0) {
        this.startNormalRoutine(world, playerPos, 'build_home', elaPos);
      }
      return;
    }

    // Pelin chasing a thief to recover Ezgi's stolen items
    if (this.state === 'intercept_thief') {
      const target = this.interceptTarget;
      if (!target || !target.active || !target.isOnline || !target.hasAnyStolenItems() || this.stateTimer <= 0) {
        this.interceptTarget = null;
        this.startNormalRoutine(world, playerPos, 'roaming', elaPos);
        return;
      }
      this.targetPos.copy(target.position);
      this.speed = 2.2;
      const distThief = Math.hypot(target.position.x - this.position.x, target.position.z - this.position.z);
      if (distThief <= 2.25) {
        const returned = target.surrender(this.position, world, callbacks);
        this.avatar.triggerSwing();
        this.say(
          `yakaladım ${target.profile.name}'i! eşyalarını geri aldım ezgi!`,
          callbacks,
          4.8,
          true,
          'Ezgi Ada'
        );
        callbacks.onBotSurrender?.(target, returned, BLOCKS.APPLE);
        this.interceptTarget = null;
        this.startFollowPlayer(playerPos, callbacks, true);
      }
      return;
    }

    // Helper / Buddy follow state for Pelin
    if (this.state === 'follow_player') {
      if (distToPlayer > 3.2) {
        this.targetPos.set(playerPos.x + 1.2, playerPos.y, playerPos.z + 1.2);
        this.speed = 1.95;
      } else {
        this.targetPos.copy(this.position);
      }
      if (this.stateTimer <= 0) {
        this.startNormalRoutine(world, playerPos, 'roaming');
      }
      return;
    }

    if (this.state === 'gather_wood') {
      if (this.helperHarvestedCount === 0) {
        if (distToTarget <= 2.2) {
          this.avatar.triggerSwing();
          this.helperWorkTimer += 0.5;
          if (this.helperWorkTimer >= 2.0) {
            this.helperHarvestedCount = 2;
            this.targetPos.set(playerPos.x + 0.8, playerPos.y, playerPos.z + 0.8);
            this.avatar.updateHeldItem(BLOCKS.WOOD);
          }
        }
      } else {
        // Return to player and deliver wood
        this.targetPos.set(playerPos.x + 0.8, playerPos.y, playerPos.z + 0.8);
        if (distToPlayer <= 2.8) {
          this.avatar.triggerSwing();
          callbacks.onGivePlayerItem?.(BLOCKS.WOOD, 2);
          this.say('Al bakalım Ezgi, topladığım 2 odunu çantana ekledim!', callbacks, 4.8, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks);
        }
      }
      return;
    }

    if (this.state === 'gather_ore') {
      if (this.helperHarvestedCount === 0) {
        if (distToTarget <= 2.2) {
          this.avatar.triggerSwing();
          this.helperWorkTimer += 0.5;
          if (this.helperWorkTimer >= 2.5) {
            this.helperHarvestedCount = 2;
            this.targetPos.set(playerPos.x + 0.8, playerPos.y, playerPos.z + 0.8);
            this.avatar.updateHeldItem(BLOCKS.COAL_ORE);
          }
        }
      } else {
        // Return to player and deliver ore
        this.targetPos.set(playerPos.x + 0.8, playerPos.y, playerPos.z + 0.8);
        if (distToPlayer <= 2.8) {
          this.avatar.triggerSwing();
          callbacks.onGivePlayerItem?.(BLOCKS.COAL_ORE, 1);
          callbacks.onGivePlayerItem?.(BLOCKS.STONE, 2);
          this.say('Al bakalım Ezgi, kazdığım madenleri sana verdim!', callbacks, 4.8, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks);
        }
      }
      return;
    }

    if (this.state === 'guard_home') {
      this.targetPos.set(8.5, this.position.y, 4.2);
      if (this.stateTimer <= 0) {
        this.startNormalRoutine(world, playerPos, 'roaming');
      }
      return;
    }

    // Thief Sneak Steal: Strictly Mert or Can; open door OR rare 15-min lockpick (Maymuncuk)
    if (this.state === 'sneak_steal') {
      if (this.stealWaitTimer <= 0 && this.stealStage !== 'lockpicking') {
        this.startNormalRoutine(world, playerPos, 'build_home');
        return;
      }

      if (this.stealStage === 'approach_door' && distToTarget < 2.0) {
        let isLocked = false;
        for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
          if (lockedDoors.has(`8,${y},5`)) {
            isLocked = true;
            break;
          }
        }

        if (isLocked) {
          if (callbacks.canUseLockpick?.()) {
            this.stealStage = 'lockpicking';
            this.lockpickTimer = 4.5;
            this.lockpickTickAccum = 0;
            this.stealWaitTimer = 10;
            this.targetPos.copy(this.position);
            this.avatar.updateHeldItem(BLOCKS.TREASURE_KEY);
            this.say('Kapı kilitli ama maymuncuğum var, açıyorum!', callbacks, 4.4, true, 'Ezgi Ada');
            return;
          }
          this.say('Kapı kilitliymiş, giremedim!', callbacks, 4.2, true, 'Ezgi Ada');
          this.startNormalRoutine(world, playerPos, 'build_home');
          return;
        }

        let doorOpen = false;
        let doorClosedFound = false;
        for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
          const b = world.getBlock(8, y, 5);
          if (b === BLOCKS.DOOR_OPEN) {
            doorOpen = true;
            break;
          }
          if (b === BLOCKS.DOOR_CLOSED) {
            doorClosedFound = true;
            break;
          }
        }

        if (!doorOpen && doorClosedFound) {
          this.stealStage = 'wait_closed_door';
          this.stealWaitTimer = 5.0;
          this.targetPos.copy(this.position);
          this.say('kapıyı açsana ya!', callbacks, 4.0, true, 'Ezgi Ada');
          return;
        }

        this.stealStage = 'inside_loot';
        if (!this.alarmTriggeredThisSteal) {
          this.alarmTriggeredThisSteal = true;
          callbacks.onAlarmTriggered?.(this);
        }
        const insideY = findBotGroundY(world, 6.5, this.position.y, 6.5);
        this.targetPos.set(6.4, insideY + 0.05, 6.7);
      } else if (this.stealStage === 'lockpicking') {
        // Caught red-handed while picking lock!
        if (distToPlayer < 1.9) {
          this.say('Eyvah yakalandım! Kaçıyorum!', callbacks, 4.0, true, 'Ezgi Ada');
          this.startNormalRoutine(world, playerPos, 'build_home');
          return;
        }
        this.lockpickTimer = Math.max(0, this.lockpickTimer - 0.5);
        this.lockpickTickAccum += 0.5;
        if (this.lockpickTickAccum >= 1.0) {
          this.lockpickTickAccum = 0;
          this.avatar.triggerSwing();
          let doorY = Math.round(this.position.y);
          for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
            const b = world.getBlock(8, y, 5);
            if (b === BLOCKS.DOOR_CLOSED || b === BLOCKS.DOOR_OPEN) {
              doorY = y;
              break;
            }
          }
          callbacks.onDoorLockpickTick?.(this, 8, doorY, 5);
        }
        if (this.lockpickTimer <= 0) {
          let doorY = Math.round(this.position.y);
          for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
            if (world.getBlock(8, y, 5) === BLOCKS.DOOR_CLOSED) {
              doorY = y;
              break;
            }
          }
          callbacks.onDoorLockpicked?.(this, 8, doorY, 5);
          this.stealStage = 'inside_loot';
          this.stealWaitTimer = 20;
          this.say('Maymuncukla açtım bile haha!', callbacks, 4.2, true, 'Ezgi Ada');
          const insideY = findBotGroundY(world, 6.5, this.position.y, 6.5);
          this.targetPos.set(6.4, insideY + 0.05, 6.7);
        }
      } else if (this.stealStage === 'wait_closed_door') {
        for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
          if (world.getBlock(8, y, 5) === BLOCKS.DOOR_OPEN) {
            this.stealStage = 'inside_loot';
            if (!this.alarmTriggeredThisSteal) {
              this.alarmTriggeredThisSteal = true;
              callbacks.onAlarmTriggered?.(this);
            }
            const insideY = findBotGroundY(world, 6.5, this.position.y, 6.5);
            this.targetPos.set(6.4, insideY + 0.05, 6.7);
            return;
          }
        }
        if (this.stealWaitTimer <= 0.5) {
          this.startNormalRoutine(world, playerPos, 'build_home');
        }
      } else if (this.stealStage === 'inside_loot' && distToTarget < 2.2) {
        if (!this.alarmTriggeredThisSteal) {
          this.alarmTriggeredThisSteal = true;
          callbacks.onAlarmTriggered?.(this);
        }

        const loot = callbacks.onStealFromHome?.(this) ?? [BLOCKS.APPLE];
        if (loot.length > 0) {
          this.stolenItems.push(...loot);
          this.avatar.triggerSwing();
          this.startFleeToCabin(world, callbacks);
        } else {
          this.startNormalRoutine(world, playerPos, 'build_home');
        }
      }
      return;
    }

    if (this.state === 'team_mischief') {
      if (!this.mischiefTarget || this.stateTimer <= 0) {
        this.mischiefTarget = null;
        this.mischiefPartner = null;
        this.startNormalRoutine(world, playerPos, 'roaming', elaPos);
        return;
      }
      const target = this.mischiefTarget;
      if (this.mischiefRole === 'grabber') {
        if (distToTarget < 2.3) {
          // Non-destructive grab: never breaks buildings, walls, floors, roofs, or doors!
          if (target.isWorldProp) {
            const curB = world.getBlock(target.x, target.y, target.z);
            if (curB === target.itemId) {
              callbacks.onBreakWorldBlock?.(target.x, target.y, target.z);
              this.stolenWorldProps.push({ x: target.x, y: target.y, z: target.z, blockId: curB });
            }
          }
          this.stolenItems.push(target.itemId);
          this.avatar.triggerSwing();
          this.avatar.updateHeldItem(target.itemId);
          this.say('Haha kaptım!', callbacks, 4.8, true);

          const partner = this.mischiefPartner;
          this.mischiefTarget = null;
          this.startFleeToCabin(world, callbacks);
          if (partner && partner.active && partner.isOnline && partner.state === 'team_mischief') {
            partner.mischiefTarget = null;
            partner.state = 'flee_with_loot';
            partner.stateTimer = 35;
            partner.speed = 2.05;
            partner.targetPos.copy(this.targetPos);
            partner.say('Hadi kaçalım, hemen eve koş!', callbacks, 3.8, true, this.profile.name);
          }
          return;
        }
      } else {
        // Lookout role: watch from lookout spot and mirror grabber when loot is taken
        if (this.mischiefPartner && this.mischiefPartner.state !== 'team_mischief') {
          this.mischiefTarget = null;
          this.startNormalRoutine(world, playerPos, 'roaming', elaPos);
        }
      }
      return;
    }

    if (this.state === 'flee_with_loot') {
      if (distToPlayer < 1.85 && this.hasAnyStolenItems()) {
        const items = this.surrender(playerPos, world, callbacks);
        const bonus = Math.random() < 0.5 ? BLOCKS.DIAMOND_ITEM : BLOCKS.EMERALD;
        callbacks.onBotSurrender?.(this, items, bonus);
        return;
      }

      if (this.cabinDoorPos && this.cabinChestPos) {
        const distDoor = Math.hypot(
          this.cabinDoorPos.x + 0.5 - this.position.x,
          this.cabinDoorPos.z + 0.5 - this.position.z
        );
        if (distDoor < 2.6 && world.getBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z) === BLOCKS.DOOR_CLOSED) {
          world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_OPEN, false, true);
        }
        const cx = this.profile.cabinAnchor.x;
        const cz = this.profile.cabinAnchor.z;
        const distInsideCabin = Math.hypot(cx + 0.5 - this.position.x, cz + 0.5 - this.position.z);
        const distTarget = Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z);
        if (distTarget < 1.6 && distInsideCabin > 2.4) {
          this.targetPos.set(cx + 0.5, this.cabinFloorY + 1.05, cz + 0.5);
        } else if (distInsideCabin <= 2.6 || this.stateTimer <= 0) {
          if (this.stolenItems.length > 0 || this.stolenWorldProps.length > 0) {
            const firstItem = this.stolenItems[0] ?? this.stolenWorldProps[0]?.blockId ?? BLOCKS.BREAD;
            const isFood =
              firstItem === BLOCKS.BREAD ||
              firstItem === BLOCKS.APPLE ||
              firstItem === BLOCKS.COOKED_MEAT ||
              firstItem === BLOCKS.COOKED_FISH ||
              firstItem === BLOCKS.COOKED_CHICKEN ||
              firstItem === BLOCKS.BAKED_POTATO ||
              firstItem === BLOCKS.CHEESE ||
              firstItem === BLOCKS.WATERMELON ||
              firstItem === BLOCKS.CAKE_STAND;
            this.state = 'use_stolen_loot';
            this.stateTimer = 24;
            this.activityWorkTimer = 0;
            this.cabinStashedItems.push(...this.stolenItems);
            this.stolenItems = [];
            this.avatar.updateHeldItem(firstItem);
            if (!isFood) {
              // Place stolen garden lantern / plush / lamp visibly inside own cabin!
              const placeX = cx + 1;
              const placeY = this.cabinFloorY + 1;
              const placeZ = cz;
              if (world.getBlock(placeX, placeY, placeZ) === BLOCKS.AIR) {
                callbacks.onPlaceWorldBlock?.(placeX, placeY, placeZ, firstItem);
                this.placedCabinProp = { x: placeX, y: placeY, z: placeZ, blockId: firstItem };
              }
              this.say('Haha odama koydum bile, çok havalı durdu!', callbacks, 4.8, true);
            } else {
              this.pose = 'sit';
              this.say('Oh mis gibi sıcacık! Afiyetle yiyoruz 😋', callbacks, 4.8, true);
            }
          } else {
            this.startNormalRoutine(world, playerPos, 'build_home', elaPos);
          }
          return;
        }
      } else if (this.stateTimer <= 0) {
        this.cabinStashedItems.push(...this.stolenItems);
        this.stolenItems = [];
        this.startNormalRoutine(world, playerPos, 'build_home', elaPos);
      }
      return;
    }

    if (this.state === 'use_stolen_loot') {
      this.targetPos.copy(this.position);
      this.activityWorkTimer += 0.5;
      if (this.activityWorkTimer % 2.5 < 0.5) {
        this.avatar.triggerSwing();
      }
      if (this.stateTimer <= 0) {
        this.pose = 'stand';
        this.avatar.updateHeldItem(BLOCKS.PLANKS);
        this.startNormalRoutine(world, playerPos, 'roaming', elaPos);
      }
      return;
    }

    if (this.state === 'race_ore') {
      if (!this.oreTarget || this.stateTimer <= 0) {
        this.oreTarget = null;
        this.startNormalRoutine(world, playerPos, 'roaming');
        return;
      }
      const curBlock = world.getBlock(this.oreTarget.x, this.oreTarget.y, this.oreTarget.z);
      if (curBlock !== this.oreTarget.blockId) {
        this.oreTarget = null;
        this.say('Of ya, benden önce kırdın!', callbacks, 3.4, true, 'Ezgi Ada');
        this.startNormalRoutine(world, playerPos, 'roaming');
        return;
      }
      const dOre = Math.hypot(this.oreTarget.x + 0.5 - this.position.x, this.oreTarget.z + 0.5 - this.position.z);
      if (dOre < 2.2) {
        this.avatar.triggerSwing();
        this.oreMineProgress += 0.5;
        if (this.oreMineProgress >= 3.2) {
          const itemId =
            this.oreTarget.blockId === BLOCKS.DIAMOND_ORE
              ? BLOCKS.DIAMOND_ITEM
              : this.oreTarget.blockId === BLOCKS.EMERALD_ORE
                ? BLOCKS.EMERALD
                : BLOCKS.GOLD_ORE;
          const ox = this.oreTarget.x;
          const oy = this.oreTarget.y;
          const oz = this.oreTarget.z;
          this.oreTarget = null;
          this.stolenItems.push(itemId);
          callbacks.onBotOreSteal?.(this, ox, oy, oz, itemId);
          this.startFleeToCabin(world, callbacks);
        }
      }
      return;
    }

    if (this.state === 'race_treasure') {
      if (!this.treasureTarget) {
        this.startNormalRoutine(world, playerPos, 'roaming');
        return;
      }
      const dHunt = Math.hypot(
        this.treasureTarget.x + 0.5 - this.position.x,
        this.treasureTarget.z + 0.5 - this.position.z
      );
      if (dHunt < 2.8) {
        if (!this.treasureArrivedFirst) {
          this.treasureArrivedFirst = true;
          this.say('Haha! Hazineye senden önce ulaştım!', callbacks, 4.5, true, 'Ezgi Ada');
        }
        this.targetPos.copy(this.position);
      } else if (Math.random() < 0.08 && this.speechTimer <= 0) {
        this.say('Define haritasındaki hazineye ben daha yakınım!', callbacks, 3.8, true, 'Ezgi Ada');
      }
      return;
    }

    // Grounded inspection of Ezgi Ada's house when roaming nearby
    const distToStarterHouse = Math.hypot(this.position.x - 8, this.position.z - 9);
    if (distToStarterHouse < 7.5 && Math.random() < 0.12 && this.speechTimer <= 0) {
      // Check for real easel
      let inspected = false;
      for (let ey = 18; ey <= 22; ey++) {
        for (let ex = 5; ex <= 11; ex++) {
          for (let ez = 6; ez <= 12; ez++) {
            if (world.getBlock(ex, ey, ez) === BLOCKS.EASEL) {
              const drawing = world.getEaselDrawing(ex, ey, ez);
              if (drawing && drawing.length > 50) {
                this.say('Ezgi şövaledeki resmin harika olmuş!', callbacks, 4.2, true, 'Ezgi Ada');
                inspected = true;
                break;
              }
            } else if (world.getBlock(ex, ey, ez) === BLOCKS.PICTURE_FRAME) {
              const photo = world.getFramePhoto(ex, ey, ez);
              if (photo && photo.length > 20) {
                this.say('Duvardaki fotoğraf çok havalı duruyor!', callbacks, 4.2, true, 'Ezgi Ada');
                inspected = true;
                break;
              }
            }
          }
          if (inspected) break;
        }
        if (inspected) break;
      }
    }

    // If bot is at its own closed door while online, open it to pass through cleanly
    if (this.cabinDoorPos) {
      const distOwnDoor = Math.hypot(
        this.cabinDoorPos.x + 0.5 - this.position.x,
        this.cabinDoorPos.z + 0.5 - this.position.z
      );
      if (
        distOwnDoor < 1.9 &&
        world.getBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z) === BLOCKS.DOOR_CLOSED
      ) {
        world.setBlock(this.cabinDoorPos.x, this.cabinDoorPos.y, this.cabinDoorPos.z, BLOCKS.DOOR_OPEN, false, true);
      }
    }

    // Normal Routine: Real Farm Work, Real Mining, Real Fishing, Home Yard, Roam
    if (this.blockedAccum > 1.5 && distToTarget > 1.4) {
      if (this.state === 'pick_flowers') {
        this.blockedAccum = 0;
        this.flowerTarget = this._findNearestFlowerTarget(world);
        if (this.flowerTarget) {
          this.targetPos.set(this.flowerTarget.x + 0.5, this.flowerTarget.y + 0.05, this.flowerTarget.z + 0.5);
        } else {
          this.startNormalRoutine(world, playerPos, 'hangout_girls', elaPos);
          return;
        }
      } else if (this.state === 'cook_kitchen' && this.cookOvenPos) {
        this.blockedAccum = 0;
        const ovenDist = Math.hypot(this.cookOvenPos.x + 0.5 - this.position.x, this.cookOvenPos.z + 0.5 - this.position.z);
        if (ovenDist > 4.2 && this.stateTimer < 16) {
          this.startNormalRoutine(world, playerPos, 'hangout_girls', elaPos);
          return;
        }
        this.targetPos.set(this.cookOvenPos.x + 0.5, this.cookOvenPos.y + 0.05, this.cookOvenPos.z + 0.5);
      } else {
        this.sidestepDir = -this.sidestepDir;
        this.blockedAccum = 0;
        const dx = this.targetPos.x - this.position.x;
        const dz = this.targetPos.z - this.position.z;
        const len = Math.hypot(dx, dz) || 1;
        const sx = this.position.x + (-dz / len) * 2.5 * this.sidestepDir;
        const sz = this.position.z + (dx / len) * 2.5 * this.sidestepDir;
        const sy = findBotGroundY(world, sx, this.position.y, sz);
        this.targetPos.set(sx, sy + 0.05, sz);
      }
    }

    if (this.state === 'farm_work' && this.cabinFarmPos && distToTarget < 2.2) {
      this.activityWorkTimer += 0.5;
      if (this.activityWorkTimer >= 3.0) {
        this.activityWorkTimer = 0;
        this.avatar.triggerSwing();
        const fx = this.cabinFarmPos.x;
        const fy = this.cabinFarmPos.y;
        const fz = this.cabinFarmPos.z;
        let harvestedNow = false;
        const plots = [
          [fx, fz],
          [fx, fz + 1],
          [fx + 1, fz],
          [fx + 1, fz + 1],
        ];
        for (const [px, pz] of plots) {
          if (world.isProtected(px, pz) || isInsideAnyHouse(px, pz)) continue;
          if (world.getBlock(px, fy, pz) !== BLOCKS.FARMLAND_WET) {
            callbacks.onPlaceWorldBlock?.(px, fy, pz, BLOCKS.FARMLAND_WET);
          }
          const crop = world.getBlock(px, fy + 1, pz);
          if (crop === BLOCKS.AIR) {
            callbacks.onPlaceWorldBlock?.(px, fy + 1, pz, BLOCKS.WHEAT_0);
            break;
          } else if (crop === BLOCKS.WHEAT_0) {
            callbacks.onPlaceWorldBlock?.(px, fy + 1, pz, BLOCKS.WHEAT_1);
            break;
          } else if (crop === BLOCKS.WHEAT_1) {
            callbacks.onPlaceWorldBlock?.(px, fy + 1, pz, BLOCKS.WHEAT_2);
            break;
          } else if (crop === BLOCKS.WHEAT_2) {
            callbacks.onPlaceWorldBlock?.(px, fy + 1, pz, BLOCKS.WHEAT_3);
            break;
          } else if (crop === BLOCKS.WHEAT_3) {
            callbacks.onPlaceWorldBlock?.(px, fy + 1, pz, BLOCKS.WHEAT_0);
            this.realHarvestCount++;
            harvestedNow = true;
            break;
          }
        }

        if (harvestedNow && this.quietChatTimer <= 0) {
          this.quietChatTimer = 85 + Math.random() * 45;
          if (this.profile.id === 'rival-can') {
            this.say('tarlamdan ilk hasadı aldım bile siz hala uğraşın', callbacks, 4.6, true, 'Ezgi Ada');
          } else if (this.profile.id === 'rival-mert') {
            this.say('tarlamdan taze buğday topladım, erkekler takımı önde!', callbacks, 4.6, true, 'Pelin');
          } else {
            this.pendingShareItem = { itemId: BLOCKS.BREAD, count: 1 };
            this.say('tarlamdan hasat aldım ezgi, ekmek yaptım gel paylaşalım!', callbacks, 4.6, true, 'Ezgi Ada');
          }
        }

        if (this.pendingComeToPlayer) {
          this.pendingComeToPlayer = false;
          this.say('tarlayı hallettim, şimdi yanına geliyorum!', callbacks, 4.0, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks, true);
          return;
        }
      }
    } else if (this.state === 'mining' && distToTarget < 2.6) {
      this.activityWorkTimer += 0.5;
      this.avatar.triggerSwing();
      if (this.activityWorkTimer >= 3.5) {
        this.activityWorkTimer = 0;
        let minedQty = 2;
        if (this.mineTarget && !isInsideAnyHouse(this.mineTarget.x, this.mineTarget.z) && !world.isProtected(this.mineTarget.x, this.mineTarget.z)) {
          const cur = world.getBlock(this.mineTarget.x, this.mineTarget.y, this.mineTarget.z);
          if (cur === BLOCKS.IRON_ORE || cur === BLOCKS.GOLD_ORE || cur === BLOCKS.COAL_ORE || cur === BLOCKS.STONE) {
            callbacks.onBreakWorldBlock?.(this.mineTarget.x, this.mineTarget.y, this.mineTarget.z);
            minedQty = cur === BLOCKS.IRON_ORE || cur === BLOCKS.GOLD_ORE ? 3 : 2;
          }
        }
        this.realMinedCount += minedQty;
        this.mineTarget = this._findNearestOreTarget(world);

        if (this.quietChatTimer <= 0) {
          this.quietChatTimer = 90 + Math.random() * 50;
          if (this.profile.isHelper) {
            this.pendingShareItem = { itemId: BLOCKS.IRON_INGOT, count: 2 };
            this.say(`${minedQty} tane demir buldum ezgi gel sana da vereyim`, callbacks, 4.8, true, 'Ezgi Ada');
          } else if (this.profile.id === 'rival-mert') {
            this.say(`madenden ${minedQty} tane demir çıkardım, siz hala yüzeydesiniz!`, callbacks, 4.6, true, 'Pelin');
          } else {
            this.say(`mağaradan ${minedQty} maden kazdım bile!`, callbacks, 4.6, true, 'Ezgi Ada');
          }
        }

        if (this.pendingComeToPlayer) {
          this.pendingComeToPlayer = false;
          this.say('madeni kazdım, şimdi yanına geliyorum!', callbacks, 4.0, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks, true);
          return;
        }
      }
    } else if (this.state === 'fishing' && this.fishingWaterPos && distToTarget < 2.1) {
      // Face actual water block
      const wdx = this.fishingWaterPos.x + 0.5 - this.position.x;
      const wdz = this.fishingWaterPos.z + 0.5 - this.position.z;
      this.yaw = Math.atan2(-wdx, -wdz);
      this.activityWorkTimer += 0.5;
      if (this.activityWorkTimer >= 4.0) {
        this.activityWorkTimer = 0;
        this.avatar.triggerSwing();
        this.realFishCount++;
        const nearWater =
          world.getBlock(this.fishingWaterPos.x, SEA_LEVEL, this.fishingWaterPos.z) === BLOCKS.WATER;
        if (nearWater && this.realFishCount % 2 === 0 && this.quietChatTimer <= 0) {
          this.quietChatTimer = 95 + Math.random() * 50;
          if (this.profile.isHelper) {
            this.say('gölden kocaman bir balık yakaladım!', callbacks, 4.2, true, 'Ezgi Ada');
          } else {
            this.say('gölde sizden daha çok balık tuttum bile!', callbacks, 4.2, true, 'Pelin');
          }
        }
        if (this.pendingComeToPlayer) {
          this.pendingComeToPlayer = false;
          this.say('balığı tuttum, yanına geliyorum!', callbacks, 4.0, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks, true);
          return;
        }
      }
    } else if (this.state === 'forest_chop' && distToTarget < 2.6) {
      this.activityWorkTimer += 0.5;
      this.avatar.triggerSwing();
      if (this.activityWorkTimer >= 3.5) {
        this.activityWorkTimer = 0;
        let chopped = false;
        if (this.forestTreePos && !isInsideAnyHouse(this.forestTreePos.x, this.forestTreePos.z)) {
          const cur = world.getBlock(this.forestTreePos.x, this.forestTreePos.y, this.forestTreePos.z);
          if (cur === BLOCKS.WOOD || cur === BLOCKS.BIRCH_WOOD) {
            chopped = true;
          }
        }
        this.realWoodCount += chopped ? 2 : 1;
        this.forestTreePos = this._findNearestTreeTarget(world);

        if (chopped && this.quietChatTimer <= 0) {
          this.quietChatTimer = 95 + Math.random() * 50;
          if (this.profile.isHelper) {
            this.pendingShareItem = { itemId: BLOCKS.WOOD, count: 2 };
            this.say('ormandan odun kestim ezgi, gel sana da vereyim!', callbacks, 4.5, true, 'Ezgi Ada');
          } else if (this.profile.id === 'rival-mert') {
            this.say('ormandan bir sürü odun kestik bile!', callbacks, 4.2, true, 'Pelin');
          } else {
            this.say('baltamla ağaçları sizden hızlı kesiyorum!', callbacks, 4.2, true, 'Ezgi Ada');
          }
        }

        if (this.pendingComeToPlayer) {
          this.pendingComeToPlayer = false;
          this.say('odunu hallettim, şimdi yanına geliyorum!', callbacks, 4.0, true, 'Ezgi Ada');
          this.startFollowPlayer(playerPos, callbacks, true);
          return;
        }
      }
    } else if (this.state === 'pick_flowers') {
      const distToFlower = this.flowerTarget
        ? Math.hypot(this.flowerTarget.x + 0.5 - this.position.x, this.flowerTarget.z + 0.5 - this.position.z)
        : 999;
      if (this.flowerTarget && distToFlower < 2.4) {
        this.activityWorkTimer += 0.5;
        this.avatar.triggerSwing();
        this.avatar.updateHeldItem(this.flowerTarget.blockId);
        if (this.activityWorkTimer >= 2.5) {
          this.activityWorkTimer = 0;
          const flowerId = this.flowerTarget.blockId;
          const flowerName = BLOCK_META[flowerId]?.name ?? 'Çiçek';
          if (this.quietChatTimer <= 0) {
            this.quietChatTimer = 55 + Math.random() * 35;
            this.pendingShareItem = { itemId: flowerId, count: 1 };
            this.say(`Bahçeden taze ${flowerName.toLowerCase()} topladım Ezgi!`, callbacks, 4.2, true, 'Ezgi Ada');
          }
          this.flowerTarget = this._findNearestFlowerTarget(world);
          if (this.flowerTarget) {
            this.targetPos.set(this.flowerTarget.x + 0.5, this.flowerTarget.y + 0.05, this.flowerTarget.z + 0.5);
          } else {
            this.startNormalRoutine(world, playerPos, 'hangout_girls', elaPos);
            return;
          }
        }
      }
    } else if (this.state === 'cook_kitchen' && this.cookOvenPos) {
      const distToOven = Math.hypot(this.cookOvenPos.x + 0.5 - this.position.x, this.cookOvenPos.z + 0.5 - this.position.z);
      if (this.cookStage === 'to_oven' && distToOven < 2.4) {
        this.cookStage = 'cooking';
        this.activityWorkTimer = 0;
        const oven = this.cookOvenPos;
        if (world.getBlock(oven.x, oven.y, oven.z) === BLOCKS.OVEN) {
          callbacks.onPlaceWorldBlock?.(oven.x, oven.y, oven.z, BLOCKS.OVEN_ON);
          this.cookActiveLit = true;
        }
        this.avatar.updateHeldItem(BLOCKS.BREAD);
        this.say('Fırını yaktım, sıcacık yemekler pişiriyorum!', callbacks, 4.2, true, 'Ezgi Ada');
      } else if (this.cookStage === 'cooking') {
        this.targetPos.copy(this.position);
        this.activityWorkTimer += 0.5;
        if (this.activityWorkTimer % 1.5 < 0.5) {
          this.avatar.triggerSwing();
        }
        if (this.activityWorkTimer >= 5.0) {
          const oven = this.cookOvenPos;
          if (this.cookActiveLit && world.getBlock(oven.x, oven.y, oven.z) === BLOCKS.OVEN_ON) {
            callbacks.onPlaceWorldBlock?.(oven.x, oven.y, oven.z, BLOCKS.OVEN);
          }
          this.cookActiveLit = false;
          const menu = [BLOCKS.BREAD, BLOCKS.BAKED_POTATO, BLOCKS.COOKED_FISH, BLOCKS.CAKE_STAND];
          const dish = menu[Math.floor(Math.random() * menu.length)];
          const dishName = BLOCK_META[dish]?.name ?? 'Sıcak Yemek';
          this.avatar.updateHeldItem(dish);
          this.pendingShareItem = { itemId: dish, count: 1 };
          callbacks.onKitchenCooked?.(oven.x, oven.y, oven.z, dish, this.profile.name);
          this.say(`Mutfakta sıcacık ${dishName.toLowerCase()} pişirdim! Gel yiyelim Ezgi!`, callbacks, 4.8, true, 'Ezgi Ada');
          this.startNormalRoutine(world, playerPos, 'hangout_girls', elaPos);
          return;
        }
      }
    } else if (this.state === 'hangout_girls') {
      if (elaPos && Math.hypot(elaPos.x - playerPos.x, elaPos.z - playerPos.z) < 42) {
        this.targetPos.set(elaPos.x + 1.5, elaPos.y + 0.05, elaPos.z + 1.5);
        this.setTalkFocus('Ezgi Ada', 5);
        if (distToTarget < 3.0 && this.quietChatTimer <= 0) {
          this.quietChatTimer = 55;
          this.avatar.triggerSwing();
          this.say("Ezgi Ada ve Ela ile kızlar takımı keyfi harika!", callbacks, 4.4, true, 'Ezgi Ada');
        }
      } else {
        if (distToPlayer > 3.4) {
          this.targetPos.set(playerPos.x + 1.3, playerPos.y + 0.05, playerPos.z + 1.3);
        } else {
          this.targetPos.copy(this.position);
          this.setTalkFocus('Ezgi Ada', 4);
          if (this.quietChatTimer <= 0) {
            this.quietChatTimer = 55;
            this.avatar.triggerSwing();
            const lines = [
              'Ezgi Ada seninle takılmak çok eğlenceli! 💖',
              'Ela da Kristal Şehir’de bize selam söylüyor!',
              'Sonra çiçek toplayıp deniz kızı olup yüzelim mi?',
            ];
            this.say(lines[Math.floor(Math.random() * lines.length)], callbacks, 4.4, true, 'Ezgi Ada');
          }
        }
      }
    } else if (this.state === 'mermaid_swim') {
      if (this.mermaidSwimTarget) {
        if (distToTarget < 1.8) {
          const ang = Math.random() * Math.PI * 2;
          const sx = this.mermaidSwimTarget.x + Math.cos(ang) * 3.5;
          const sz = this.mermaidSwimTarget.z + Math.sin(ang) * 3.5;
          if (world.getBlock(Math.floor(sx), SEA_LEVEL, Math.floor(sz)) === BLOCKS.WATER) {
            this.targetPos.set(sx, SEA_LEVEL - 0.45, sz);
          }
          if (this.quietChatTimer <= 0) {
            this.quietChatTimer = 60;
            this.say('Deniz kızı kolyemi taktım, suda yüzmek çok güzel! 🧜‍♀️', callbacks, 4.5, true, 'Ezgi Ada');
          }
        }
      }
    } else if (distToTarget < 1.5 && this.routineActionTimer <= 0) {
      this.routineActionTimer = 4.0 + Math.random() * 3.0;
      if (this.state === 'build_home') {
        this.avatar.triggerSwing();
      }
    }

    if (this.stateTimer <= 0) {
      if (this.pendingComeToPlayer) {
        this.pendingComeToPlayer = false;
        this.say('işimi bitirdim, geliyorum!', callbacks, 4.0, true, 'Ezgi Ada');
        this.startFollowPlayer(playerPos, callbacks, true);
      } else {
        this.startNormalRoutine(world, playerPos, undefined, elaPos);
      }
    }
  }

  private _pickRoamTarget(world: World, _playerPos: THREE.Vector3): void {
    const anchorX = Math.random() < 0.65 ? this.profile.cabinAnchor.x : 28;
    const anchorZ = Math.random() < 0.65 ? this.profile.cabinAnchor.z : 24;
    const ang = Math.random() * Math.PI * 2;
    const rad = 4 + Math.random() * 10;
    let tx = Math.round(anchorX + Math.cos(ang) * rad);
    let tz = Math.round(anchorZ + Math.sin(ang) * rad);
    if (isInsideAnyHouse(tx, tz)) {
      const doorZ =
        this.cabinDoorPos?.z ?? (this.profile.cabinAnchor.z >= 9 ? this.profile.cabinAnchor.z - 3 : this.profile.cabinAnchor.z + 3);
      tx = this.profile.cabinAnchor.x;
      tz = doorZ < this.profile.cabinAnchor.z ? doorZ - 2 : doorZ + 2;
    }
    const ty = Math.max(SEA_LEVEL + 1, world.findSurfaceY(tx, tz));
    this.targetPos.set(tx + 0.5, ty + 0.05, tz + 0.5);
    this.speed = 1.3 + Math.random() * 0.3;
    this.stateTimer = 10 + Math.random() * 8;
  }

  public updateFrame(
    dt: number,
    world: World,
    playerPos: THREE.Vector3,
    allBots?: RivalBot[],
    playerInvisible = false,
    lockedDoors?: Set<string>
  ): void {
    if (!this.active || !this.isOnline) return;

    if (this.speechTimer > 0) {
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) {
        this.speechSprite.visible = false;
      }
    }
    if (this.talkTurnTimer > 0) {
      this.talkTurnTimer = Math.max(0, this.talkTurnTimer - dt);
      if (this.talkTurnTimer <= 0) {
        this.talkTargetName = null;
      }
    }
    if (this.steerTimer > 0) {
      this.steerTimer = Math.max(0, this.steerTimer - dt);
      if (this.steerTimer <= 0) this.steerAngle = 0;
    }

    if (this.externalMount) {
      this.position.set(this.externalMount.x, this.externalMount.y, this.externalMount.z);
      this.yaw = this.externalMount.yaw;
      this.pose = this.externalMount.pose;
      this.inWaterSwim = false;
      this.avatar.setTarget({
        x: this.position.x,
        y: this.position.y,
        z: this.position.z,
        yaw: this.yaw,
        pitch: 0,
        headYaw: 0,
        isMoving: false,
        pose: this.pose,
        swimSpeed: 0,
        mermaidNecklaceOn: Boolean(this.profile.isHelper),
        mermaidNecklaceColor: 'pink',
        isMermaidTransformed: false,
      });
      this.avatar.update(dt);
      return;
    }

    // Close any non-cabin door that this bot auto-opened once safely past it
    if (this.autoOpenedDoor) {
      const ad = this.autoOpenedDoor;
      const dDoor = Math.hypot(ad.x + 0.5 - this.position.x, ad.z + 0.5 - this.position.z);
      const pDoor = Math.hypot(ad.x + 0.5 - playerPos.x, ad.z + 0.5 - playerPos.z);
      if (dDoor > 2.2 && pDoor > 1.8) {
        if (world.getBlock(ad.x, ad.y, ad.z) === BLOCKS.DOOR_OPEN) {
          world.setBlock(ad.x, ad.y, ad.z, BLOCKS.DOOR_CLOSED, false, true);
        }
        this.autoOpenedDoor = null;
      }
    }

    const dx = this.targetPos.x - this.position.x;
    const dz = this.targetPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    const isMoving = this.pose !== 'sleep' && dist > 0.35;

    if (isMoving) {
      // Apply smooth steering rotation if avoiding a wall/corner
      let moveDx = dx;
      let moveDz = dz;
      if (this.steerTimer > 0 && Math.abs(this.steerAngle) > 0.01) {
        const cosA = Math.cos(this.steerAngle);
        const sinA = Math.sin(this.steerAngle);
        moveDx = dx * cosA - dz * sinA;
        moveDz = dx * sinA + dz * cosA;
      }
      const mLen = Math.hypot(moveDx, moveDz) || 1;
      const step = Math.min(dist, this.speed * dt);
      const stepX = (moveDx / mLen) * step;
      const stepZ = (moveDz / mLen) * step;

      // Auto-open unlocked doors directly ahead on our path (unless it's Ezgi's private locked door)
      const lookX = Math.floor(this.position.x + (moveDx / mLen) * 0.85);
      const lookZ = Math.floor(this.position.z + (moveDz / mLen) * 0.85);
      const lookY = Math.floor(this.position.y + 0.15);
      if (world.getBlock(lookX, lookY, lookZ) === BLOCKS.DOOR_CLOSED) {
        const isLocked = lockedDoors?.has(`${lookX},${lookY},${lookZ}`) ?? false;
        const isOwnDoor =
          this.cabinDoorPos &&
          this.cabinDoorPos.x === lookX &&
          this.cabinDoorPos.y === lookY &&
          this.cabinDoorPos.z === lookZ;
        const allowOpen = isOwnDoor || (!isLocked && !isProtectedPrivateDoor(lookX, lookZ));
        if (allowOpen) {
          world.setBlock(lookX, lookY, lookZ, BLOCKS.DOOR_OPEN, false, true);
          this.autoOpenedDoor = { x: lookX, y: lookY, z: lookZ };
        }
      }

      const prevY = this.position.y;
      let curX = this.position.x;
      let curY = this.position.y;
      let curZ = this.position.z;
      let movedAny = false;

      // Axis-separated physical block collision (X) + 1-block climb + fence/obstacle vault (up to 1.58m)
      if (Math.abs(stepX) > 1e-5) {
        const tryX = curX + stepX;
        if (!botCollides(world, tryX, curY, curZ)) {
          curX = tryX;
          movedAny = true;
        } else {
          const stepUpY = Math.floor(curY) + 1.04;
          if (!botCollides(world, tryX, stepUpY, curZ) && !botCollides(world, curX, stepUpY, curZ)) {
            curX = tryX;
            curY = stepUpY;
            movedAny = true;
          } else if (hasFenceOrLowObstacleAt(world, tryX, curY, curZ)) {
            const fenceJumpY = Math.floor(curY) + 1.58;
            if (!botCollides(world, tryX, fenceJumpY, curZ) && !botCollides(world, curX, fenceJumpY, curZ)) {
              curX = tryX;
              curY = fenceJumpY;
              movedAny = true;
            }
          }
        }
      }

      // Axis-separated physical block collision (Z) + 1-block climb + fence/obstacle vault (up to 1.58m)
      if (Math.abs(stepZ) > 1e-5) {
        const tryZ = curZ + stepZ;
        if (!botCollides(world, curX, curY, tryZ)) {
          curZ = tryZ;
          movedAny = true;
        } else {
          const stepUpY = Math.floor(curY) + 1.04;
          if (!botCollides(world, curX, stepUpY, tryZ) && !botCollides(world, curX, stepUpY, curZ)) {
            curZ = tryZ;
            curY = stepUpY;
            movedAny = true;
          } else if (hasFenceOrLowObstacleAt(world, curX, curY, tryZ)) {
            const fenceJumpY = Math.floor(curY) + 1.58;
            if (!botCollides(world, curX, fenceJumpY, tryZ) && !botCollides(world, curX, fenceJumpY, curZ)) {
              curZ = tryZ;
              curY = fenceJumpY;
              movedAny = true;
            }
          }
        }
      }

      if (!movedAny) {
        this.blockedAccum += dt;
        // Rapid multi-angle steering so bots smoothly glide around walls instead of getting stuck
        if (this.blockedAccum > 0.22 && this.steerTimer <= 0) {
          const baseAng = Math.atan2(dz, dx);
          const candidateOffsets = [0.95, -0.95, 1.55, -1.55, 2.2, -2.2];
          let chosen = this.sidestepDir * 1.15;
          for (const off of candidateOffsets) {
            const tx = curX + Math.cos(baseAng + off) * 0.85;
            const tz = curZ + Math.sin(baseAng + off) * 0.85;
            if (!botCollides(world, tx, curY, tz) || !botCollides(world, tx, Math.floor(curY) + 1.04, tz)) {
              chosen = off;
              break;
            }
          }
          this.steerAngle = chosen;
          this.steerTimer = 1.15;
          this.sidestepDir = -this.sidestepDir;
        }
      } else {
        this.blockedAccum = Math.max(0, this.blockedAccum - dt * 0.7);
      }

      // Water swimming buoyancy vs dry ground
      const footAtSea = world.getBlock(Math.floor(curX), SEA_LEVEL, Math.floor(curZ)) === BLOCKS.WATER;
      const groundY = findBotGroundY(world, curX, curY, curZ);
      if (footAtSea && groundY <= SEA_LEVEL) {
        const swimSurfaceY = SEA_LEVEL - 0.45;
        curY = THREE.MathUtils.damp(curY, swimSurfaceY, 6, dt);
      } else if (curY > groundY + 0.06) {
        const fallSpeed = this.stepJumpHop > 0.2 ? 7.5 : 12;
        curY = Math.max(groundY + 0.04, curY - fallSpeed * dt);
      } else if (curY < groundY) {
        curY = groundY + 0.04;
      }

      if (curY - prevY > 0.32) {
        // Trigger smooth Minecraft-style jump arc up onto 1-block ledge or fence
        this.stepJumpOffset = -(curY - prevY);
        this.stepJumpHop = 1.0;
      }

      this.position.set(curX, curY, curZ);
      this.yaw = Math.atan2(-moveDx, -moveDz);
    }

    // Detect if bot is currently in water (Pelin transforms with mermaid necklace!)
    const bx = Math.floor(this.position.x);
    const bz = Math.floor(this.position.z);
    const inWaterNow =
      world.getBlock(bx, SEA_LEVEL, bz) === BLOCKS.WATER &&
      this.position.y <= SEA_LEVEL + 0.35;
    this.inWaterSwim = inWaterNow;

    // Decay 1-block climb / fence jump arc
    if (this.stepJumpOffset < -0.005) {
      this.stepJumpOffset = Math.min(0, this.stepJumpOffset + dt * 4.5);
    } else {
      this.stepJumpOffset = 0;
    }
    if (this.stepJumpHop > 0) {
      this.stepJumpHop = Math.max(0, this.stepJumpHop - dt * 3.6);
    }
    const hopLift = this.stepJumpHop > 0 ? Math.sin(this.stepJumpHop * Math.PI) * 0.34 : 0;

    // Resolve conversation head/body orientation toward talk partner
    let headYaw = 0;
    let talkPitch = 0;
    let talkPartnerPos: THREE.Vector3 | null = null;
    if (this.pose !== 'sleep' && this.talkTurnTimer > 0 && this.talkTargetName) {
      if (this.talkTargetName === 'Ezgi Ada') {
        talkPartnerPos = playerPos;
      } else if (allBots) {
        const partner = allBots.find(
          (b) => b.active && b.isOnline && b.profile.name === this.talkTargetName
        );
        if (partner) talkPartnerPos = partner.position;
      }
    }

    if (talkPartnerPos) {
      const tdx = talkPartnerPos.x - this.position.x;
      const tdz = talkPartnerPos.z - this.position.z;
      const tDist = Math.hypot(tdx, tdz);
      if (tDist > 0.2 && tDist < 26) {
        const desiredYaw = Math.atan2(-tdx, -tdz);
        if (!isMoving) {
          this.yaw = desiredYaw;
          headYaw = 0;
        } else {
          let rel = desiredYaw - this.yaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          headYaw = Math.max(-0.85, Math.min(0.85, rel));
        }
        talkPitch = this.speechTimer > 0 ? Math.sin(performance.now() * 0.009) * 0.08 : -0.04;
      }
    } else if (
      this.pose !== 'sleep' &&
      !playerInvisible &&
      !isMoving &&
      Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z) < 11
    ) {
      this.blockedAccum = 0;
      const pdx = playerPos.x - this.position.x;
      const pdz = playerPos.z - this.position.z;
      this.yaw = Math.atan2(-pdx, -pdz);
    }

    const pelinMermaid = Boolean(this.profile.isHelper && this.inWaterSwim && this.pose !== 'sleep');

    this.avatar.setTarget({
      x: this.position.x,
      y: this.position.y + this.stepJumpOffset + hopLift,
      z: this.position.z,
      yaw: this.yaw,
      pitch: talkPitch,
      headYaw,
      isMoving: isMoving && this.blockedAccum < 0.35,
      pose: this.pose,
      swimSpeed: pelinMermaid ? (isMoving ? this.speed * 1.6 : 0.35) : 0,
      mermaidNecklaceOn: Boolean(this.profile.isHelper),
      mermaidNecklaceColor: 'pink',
      isMermaidTransformed: pelinMermaid,
    });
    this.avatar.update(dt);
  }

  public dispose(scene: THREE.Scene): void {
    this.avatar.dispose(scene);
    this.speechMaterial.dispose();
    this.speechTexture.dispose();
    this.offlineShieldMat.dispose();
    this.offlineShieldTex.dispose();
    scene.remove(this.offlineShieldSprite);
  }
}

export class RivalBotManager {
  public readonly bots: RivalBot[] = [];
  private roomId: string;
  private aiTimer = 0;
  private stealCooldown = 120;
  private teamMischiefCooldown = 42;
  private prankCooldown = 150;
  private nextMischiefIdx = 0;
  private activeHuntId: string | null = null;
  private currentRacingBotId: string | null = null;
  private pelinFriendship = 15;
  private pelinProximityAccum = 0;
  private banterCooldown = 105;
  private lastLockpickAt = 0;
  private lastTypingSignature = '';
  private recentWarmFoods: Array<{ x: number; y: number; z: number; itemId: number; expiresAt: number }> = [];
  private pendingChats: Array<{
    botId: string;
    thinkDelay: number;
    typingRemaining: number;
    startedTyping: boolean;
    text: string;
    tagTarget?: string;
    onDeliver?: () => void;
  }> = [];

  constructor(world: World, scene: THREE.Scene, atlas?: TextureAtlas, roomId = 'ana-dunya') {
    this.roomId = roomId;
    this.pelinFriendship = loadPelinFriendship(this.roomId);
    this.lastLockpickAt = loadLockpickLastAt(this.roomId);
    for (const profile of RIVAL_BOT_PROFILES) {
      this.bots.push(new RivalBot(profile, world, scene, atlas));
    }

    const hist = loadTheftHistory(this.roomId);
    if (hist.lastAt > 0) {
      const elapsedSec = (Date.now() - hist.lastAt) / 1000;
      const requiredSec = 600 + Math.random() * 120; // 10-12 minutes
      this.stealCooldown = Math.max(90, requiredSec - elapsedSec);
    }
  }

  public setRoomId(roomId: string): void {
    this.roomId = roomId;
    this.pelinFriendship = loadPelinFriendship(this.roomId);
    this.lastLockpickAt = loadLockpickLastAt(this.roomId);
  }

  public canUseLockpickNow(): boolean {
    return Date.now() - this.lastLockpickAt >= 900_000;
  }

  public markLockpickUsed(): void {
    this.lastLockpickAt = Date.now();
    saveLockpickLastAt(this.roomId, this.lastLockpickAt);
  }

  public getPelinFriendship(): number {
    return this.pelinFriendship;
  }

  public addPelinFriendship(delta: number, callbacks?: RivalBotCallbacks): number {
    const prev = this.pelinFriendship;
    this.pelinFriendship = Math.max(0, Math.min(100, Math.round(prev + delta)));
    savePelinFriendship(this.roomId, this.pelinFriendship);

    const pelin = this.bots.find((b) => b.profile.id === 'rival-pelin');
    if (prev < 35 && this.pelinFriendship >= 35 && pelin?.active && pelin.isOnline) {
      this.queueChat('rival-pelin', 1.2, 'artık iyi arkadaş olduk ezgi! beraber takılalım', 'Ezgi Ada');
      callbacks?.onSystemMessage?.('Pelin ile arkadaşlığın güçlendi! Artık sana yardım edebilir.');
    } else if (prev < 60 && this.pelinFriendship >= 60 && pelin?.active && pelin.isOnline) {
      this.queueChat('rival-pelin', 1.2, 'kızlar takımı kuruldu! erkeklere gününü gösteririz 💪', 'Ezgi Ada');
      callbacks?.onSystemMessage?.('Kızlar Takımı Kuruldu! Pelin artık evini ve eşyalarını savunacak.');
    }
    return this.pelinFriendship;
  }

  public queueChat(
    botId: string,
    thinkDelay: number,
    text: string,
    tagTarget?: string,
    onDeliver?: () => void
  ): void {
    const bot = this.bots.find((b) => b.profile.id === botId);
    const typingRemaining = 1.5 + Math.random() * 1.5; // 1.5 - 3.0s typing indicator
    if (bot && tagTarget) {
      bot.setTalkFocus(tagTarget, thinkDelay + typingRemaining + 3.5);
    }
    this.pendingChats.push({
      botId,
      thinkDelay: Math.max(0.5, thinkDelay),
      typingRemaining,
      startedTyping: false,
      text,
      tagTarget,
      onDeliver,
    });
  }

  public queueThoughtfulChat(
    botId: string,
    text: string,
    tagTarget?: string,
    extraThinkDelay = 0,
    onDeliver?: () => void
  ): void {
    const thinkDelay = 2.0 + Math.random() * 2.0 + extraThinkDelay; // 2.0 - 4.0s wait before typing
    this.queueChat(botId, thinkDelay, text, tagTarget, onDeliver);
  }

  public shareItemWithPelin(itemId: number, callbacks: RivalBotCallbacks): boolean {
    const pelin = this.bots.find((b) => b.profile.id === 'rival-pelin');
    if (!pelin || !pelin.active || !pelin.isOnline) return false;
    pelin.avatar.triggerSwing();
    const itemName = BLOCK_META[itemId]?.name ?? 'hediye';
    this.addPelinFriendship(20, callbacks);
    this.queueThoughtfulChat(
      'rival-pelin',
      `çok teşekkürler ezgi! ${itemName.toLowerCase()} harika, en iyi arkadaşımsın!`,
      'Ezgi Ada'
    );
    return true;
  }

  private _pickNextRotatedBot(filter?: (bot: RivalBot) => boolean): RivalBot | null {
    // Only pick thief bots (Mert and Can) for mischief/theft
    const eligible = this.bots.filter((b) => !b.profile.isHelper);
    const n = eligible.length;
    for (let offset = 0; offset < n; offset++) {
      const idx = (this.nextMischiefIdx + offset) % n;
      const bot = eligible[idx];
      if (!bot.active || !bot.isOnline) continue;
      if (
        bot.state !== 'roaming' &&
        bot.state !== 'build_home' &&
        bot.state !== 'farm_work' &&
        bot.state !== 'fishing' &&
        bot.state !== 'mining' &&
        bot.state !== 'forest_chop'
      ) {
        continue;
      }
      if (filter && !filter(bot)) continue;
      this.nextMischiefIdx = (idx + 1) % n;
      return bot;
    }
    return null;
  }

  public syncRealPlayerCount(
    realPeerCount: number,
    world: World,
    playerPos: THREE.Vector3,
    callbacks: RivalBotCallbacks
  ): void {
    const desiredBots = Math.max(0, 3 - realPeerCount);
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const shouldBeActive = i < desiredBots;
      if (bot.active !== shouldBeActive) {
        if (!shouldBeActive && bot.hasAnyStolenItems()) {
          const items = bot.surrender(playerPos, world, callbacks);
          callbacks.onBotSurrender?.(bot, items, BLOCKS.DIAMOND_ITEM);
        }
        bot.setActive(shouldBeActive);
      }
    }
  }

  public handlePlayerChat(
    rawText: string,
    world: World,
    playerPos: THREE.Vector3,
    callbacks: RivalBotCallbacks
  ): void {
    const text = rawText.trim();
    if (!text) return;

    let targetName: string | undefined;
    let content = text;

    // Detect uppercase P , M , C prefixes (plus @name fallback)
    if (/^P\s+/.test(text)) {
      targetName = 'Pelin';
      content = text.replace(/^P\s+/, '').trim();
    } else if (/^M\s+/.test(text)) {
      targetName = 'Mert';
      content = text.replace(/^M\s+/, '').trim();
    } else if (/^C\s+/.test(text)) {
      targetName = 'Can';
      content = text.replace(/^C\s+/, '').trim();
    } else if (/^@?pelin[:\s]/i.test(text)) {
      targetName = 'Pelin';
      content = text.replace(/^@?pelin[:\s]*/i, '').trim();
    } else if (/^@?mert[:\s]/i.test(text)) {
      targetName = 'Mert';
      content = text.replace(/^@?mert[:\s]*/i, '').trim();
    } else if (/^@?can[:\s]/i.test(text)) {
      targetName = 'Can';
      content = text.replace(/^@?can[:\s]*/i, '').trim();
    }

    const lower = content.toLowerCase();

    // 1. Tagged Pelin: Independent Friend -> Girls Team Ally
    if (targetName === 'Pelin') {
      const pelin = this.bots.find((b) => b.profile.id === 'rival-pelin');
      if (!pelin || !pelin.active) return;
      if (!pelin.isOnline) {
        callbacks.onChatMessage?.(
          'Sistem',
          '#38bdf8',
          'Pelin şu anda çevrimdışı ve evi korumada!',
          'Ezgi Ada',
          'system'
        );
        return;
      }

      if (lower.includes('yanıma gel') || lower.includes('gel') || lower.includes('buraya gel')) {
        this.addPelinFriendship(5, callbacks);
        if (pelin.state === 'mining' || pelin.state === 'gather_ore') {
          pelin.pendingComeToPlayer = true;
          this.queueThoughtfulChat('rival-pelin', 'şu an madendeyim birazdan gelirim', 'Ezgi Ada');
        } else if (pelin.state === 'farm_work') {
          pelin.pendingComeToPlayer = true;
          this.queueThoughtfulChat('rival-pelin', 'şu an tarladayım birazdan gelirim', 'Ezgi Ada');
        } else if (pelin.state === 'fishing') {
          pelin.pendingComeToPlayer = true;
          this.queueThoughtfulChat('rival-pelin', 'şu an gölde balık tutuyorum, az sonra gelirim', 'Ezgi Ada');
        } else if (pelin.state === 'forest_chop' || pelin.state === 'gather_wood') {
          pelin.pendingComeToPlayer = true;
          this.queueThoughtfulChat('rival-pelin', 'ormanda odun kesiyorum, bitirince gelirim', 'Ezgi Ada');
        } else if (this.pelinFriendship < 22) {
          this.queueThoughtfulChat(
            'rival-pelin',
            'kendi işimle uğraşıyorum ama biraz takılırsak arkadaş oluruz!',
            'Ezgi Ada'
          );
        } else {
          this.queueThoughtfulChat('rival-pelin', 'tamam geliyorum', 'Ezgi Ada', 0, () => {
            pelin.startFollowPlayer(playerPos, callbacks, true);
          });
        }
      } else if (lower.includes('odun topla') || lower.includes('odun kes') || lower.includes('ağaç kes')) {
        if (this.pelinFriendship < 30) {
          this.addPelinFriendship(3, callbacks);
          this.queueThoughtfulChat(
            'rival-pelin',
            'önce biraz arkadaş olalım ya! yanıma gelip sohbet edebilirsin',
            'Ezgi Ada'
          );
        } else {
          this.queueThoughtfulChat('rival-pelin', 'hemen en yakın ağaçtan odun topluyorum!', 'Ezgi Ada', 0, () => {
            pelin.startGatherWood(world, playerPos, callbacks);
          });
        }
      } else if (lower.includes('maden kaz') || lower.includes('taş topla') || lower.includes('maden')) {
        if (this.pelinFriendship < 30) {
          this.addPelinFriendship(3, callbacks);
          this.queueThoughtfulChat(
            'rival-pelin',
            'şimdi kendi işimi yapıyorum, biraz daha arkadaş olalım önce',
            'Ezgi Ada'
          );
        } else {
          this.queueThoughtfulChat('rival-pelin', 'hemen taş ve maden kazmaya gidiyorum!', 'Ezgi Ada', 0, () => {
            pelin.startGatherOre(world, playerPos, callbacks);
          });
        }
      } else if (lower.includes('evi koru') || lower.includes('kapıda bekle') || lower.includes('nöbet')) {
        if (this.pelinFriendship < 35) {
          this.addPelinFriendship(4, callbacks);
          this.queueThoughtfulChat(
            'rival-pelin',
            'arkadaş olunca kızlar takımı olarak evini korurum tabii!',
            'Ezgi Ada'
          );
        } else {
          this.queueThoughtfulChat(
            'rival-pelin',
            'evinin kapısında nöbetteyim, merak etme ezgi!',
            'Ezgi Ada',
            0,
            () => {
              pelin.startGuardHome(world, callbacks);
            }
          );
        }
      } else if (lower.includes('yardım') || lower.includes('yardim')) {
        this.addPelinFriendship(6, callbacks);
        if (this.pelinFriendship >= 35) {
          this.queueThoughtfulChat('rival-pelin', 'tamam geliyorum, beraber takılalım!', 'Ezgi Ada', 0, () => {
            pelin.startFollowPlayer(playerPos, callbacks, true);
          });
        } else {
          this.queueThoughtfulChat(
            'rival-pelin',
            'slm ezgi! kendi tarlama bakıyorum, istersen gel biraz sohbet edelim',
            'Ezgi Ada'
          );
        }
      } else if (lower.includes('slm') || lower.includes('selam') || lower.includes('nasılsın') || lower.includes('arkadaş') || lower.includes('takım')) {
        this.addPelinFriendship(8, callbacks);
        const act = pelin.getHonestActivityReply();
        this.queueThoughtfulChat('rival-pelin', `slm ezgi! ${act}, sen napıyosun?`, 'Ezgi Ada');
      } else {
        this.addPelinFriendship(5, callbacks);
        const act = pelin.getHonestActivityReply();
        this.queueThoughtfulChat('rival-pelin', `${act}, kızlar takımı olarak hep buradayız!`, 'Ezgi Ada');
      }
      return;
    }

    // 2. Tagged Mert: Boys Team Rival
    if (targetName === 'Mert') {
      const mert = this.bots.find((b) => b.profile.id === 'rival-mert');
      if (!mert || !mert.active) return;
      if (!mert.isOnline) {
        callbacks.onChatMessage?.(
          'Sistem',
          '#38bdf8',
          'Mert şu anda çevrimdışı ve evi korumada!',
          'Ezgi Ada',
          'system'
        );
        return;
      }

      if (lower.includes('eşyamı ver') || lower.includes('hırsız') || lower.includes('geri ver')) {
        if (mert.stolenItems.length > 0) {
          this.queueThoughtfulChat('rival-mert', 'hahaha yakalayabilirsen alırsın!', 'Ezgi Ada');
        } else if (mert.cabinStashedItems.length > 0) {
          this.queueThoughtfulChat('rival-mert', 'sandığıma koydum bile yetişemedin ki!', 'Ezgi Ada');
        } else {
          this.queueThoughtfulChat('rival-mert', 'bende bişey yok ki canla takılıyoruz', 'Ezgi Ada');
        }
      } else if (lower.includes('yanıma gel') || lower.includes('gel')) {
        if (
          mert.state === 'mining' ||
          mert.state === 'farm_work' ||
          mert.state === 'fishing' ||
          mert.state === 'forest_chop'
        ) {
          this.queueThoughtfulChat('rival-mert', `${mert.getHonestActivityReply()}, gelemem şimdi`, 'Ezgi Ada');
        } else {
          this.queueThoughtfulChat('rival-mert', 'niye geleyim ki canla takılıyoruz biz', 'Ezgi Ada');
        }
      } else if (lower.includes('yarış') || lower.includes('takım') || lower.includes('kızlar')) {
        this.queueThoughtfulChat('rival-mert', 'erkekler takımı olarak sizi her yarışta geçeriz!', 'Ezgi Ada');
        const pelin = this.bots.find((b) => b.profile.id === 'rival-pelin');
        if (pelin?.active && pelin.isOnline && this.pelinFriendship >= 40) {
          this.queueThoughtfulChat('rival-pelin', 'çok konuşma mert, kızlar takımı daha iyi!', 'Mert', 3.4);
        }
      } else {
        this.queueThoughtfulChat('rival-mert', `${mert.getHonestActivityReply()}, noldu?`, 'Ezgi Ada');
      }
      return;
    }

    // 3. Tagged Can: Boys Team Rival
    if (targetName === 'Can') {
      const can = this.bots.find((b) => b.profile.id === 'rival-can');
      if (!can || !can.active) return;
      if (!can.isOnline) {
        callbacks.onChatMessage?.(
          'Sistem',
          '#38bdf8',
          'Can şu anda çevrimdışı ve evi korumada!',
          'Ezgi Ada',
          'system'
        );
        return;
      }

      if (lower.includes('eşyamı ver') || lower.includes('hırsız') || lower.includes('geri ver')) {
        if (can.stolenItems.length > 0) {
          this.queueThoughtfulChat('rival-can', 'yakala da gör ezgi haha!', 'Ezgi Ada');
        } else if (can.cabinStashedItems.length > 0) {
          this.queueThoughtfulChat('rival-can', 'kulübemdeki sandığa koydum bile!', 'Ezgi Ada');
        } else {
          this.queueThoughtfulChat('rival-can', 'ben almadım ki mertle yarışıyoz', 'Ezgi Ada');
        }
      } else if (lower.includes('yanıma gel') || lower.includes('gel')) {
        if (
          can.state === 'mining' ||
          can.state === 'farm_work' ||
          can.state === 'fishing' ||
          can.state === 'forest_chop'
        ) {
          this.queueThoughtfulChat('rival-can', `${can.getHonestActivityReply()}, birazdan bakarım`, 'Ezgi Ada');
        } else {
          this.queueThoughtfulChat('rival-can', 'yarış yapıcaksan gelirim yoksa işim var', 'Ezgi Ada');
        }
      } else if (lower.includes('yarış') || lower.includes('takım')) {
        this.queueThoughtfulChat('rival-can', 'erkekler takımı yenilmez ki!', 'Ezgi Ada');
      } else {
        this.queueThoughtfulChat('rival-can', `${can.getHonestActivityReply()} işte`, 'Ezgi Ada');
      }
      return;
    }

    // 4. Untagged general prompts -> staggered realistic kid replies (2-4s think + 1.5-3s typing, staggered)
    const isGeneralGreeting =
      lower.includes('kimse var mı') ||
      lower.includes('kimse varmı') ||
      lower.includes('kim var') ||
      lower.includes('selam') ||
      lower.includes('slm') ||
      lower.includes('merhaba') ||
      lower.includes('naber') ||
      lower.includes('ne yapıyorsunuz') ||
      lower.includes('napıyorsunuz') ||
      lower.includes('günaydın');

    if (isGeneralGreeting) {
      const onlineBots = this.bots.filter((b) => b.active && b.isOnline);
      if (onlineBots.length > 0) {
        if (lower.includes('selam') || lower.includes('slm') || lower.includes('merhaba')) {
          this.addPelinFriendship(4, callbacks);
        }
        const shuffled = [...onlineBots].sort(() => Math.random() - 0.5);
        shuffled.forEach((bot, idx) => {
          const extraDelay = idx * 2.6;
          let reply = bot.getHonestActivityReply();
          if ((lower.includes('selam') || lower.includes('slm') || lower.includes('merhaba')) && idx === 0) {
            reply = bot.profile.isHelper ? `slm ezgi! ${reply}` : `slm ezgi`;
          } else if (lower.includes('kimse var') || lower.includes('kim var')) {
            reply = idx === 0 ? `ben burdayım, ${bot.getHonestActivityReply()}` : bot.getHonestActivityReply();
          }
          this.queueThoughtfulChat(bot.profile.id, reply, 'Ezgi Ada', extraDelay);
        });
      }
    }
  }

  public onPlayerMiningOre(
    x: number,
    y: number,
    z: number,
    blockId: number,
    callbacks?: RivalBotCallbacks
  ): void {
    if (
      blockId !== BLOCKS.GOLD_ORE &&
      blockId !== BLOCKS.EMERALD_ORE &&
      blockId !== BLOCKS.DIAMOND_ORE &&
      blockId !== BLOCKS.IRON_ORE
    ) {
      return;
    }
    const alreadyRacing = this.bots.some(
      (b) => b.active && b.isOnline && b.state === 'race_ore' && b.oreTarget?.x === x && b.oreTarget?.y === y && b.oreTarget?.z === z
    );
    if (alreadyRacing) return;

    const challenger = this._pickNextRotatedBot(
      (b) => Math.hypot(b.position.x - x, b.position.z - z) < 34
    );
    if (challenger) {
      challenger.startOreRace(x, y, z, blockId, callbacks ?? {});
    }
  }

  public syncTreasureHunt(
    hunt: { id: string; x: number; y: number; z: number } | null,
    callbacks?: RivalBotCallbacks
  ): void {
    if (!hunt) {
      this.activeHuntId = null;
      this.currentRacingBotId = null;
      for (const bot of this.bots) {
        if (bot.state === 'race_treasure') {
          bot.treasureTarget = null;
          bot.treasureArrivedFirst = false;
          bot.state = 'roaming';
        }
      }
      return;
    }

    if (this.activeHuntId === hunt.id) return;
    this.activeHuntId = hunt.id;

    const candidate =
      this._pickNextRotatedBot() ??
      this.bots.find((b) => b.active && b.isOnline && !b.profile.isHelper && b.state !== 'flee_with_loot');
    if (candidate) {
      this.currentRacingBotId = candidate.profile.id;
      candidate.startTreasureRace(hunt.x, hunt.y, hunt.z, callbacks ?? {});
    }
  }

  public onPlayerClaimedTreasure(callbacks?: RivalBotCallbacks): RivalBot | null {
    if (!this.currentRacingBotId) return null;
    const racer = this.bots.find((b) => b.profile.id === this.currentRacingBotId);
    this.activeHuntId = null;
    this.currentRacingBotId = null;
    if (!racer) return null;

    const wonRace = racer.active && !racer.treasureArrivedFirst;
    racer.treasureTarget = null;
    racer.treasureArrivedFirst = false;
    racer.state = 'roaming';
    if (wonRace) {
      racer.say('nasıl benden hızlı buldun ya!', callbacks, 4.8, true, 'Ezgi Ada');
      return racer;
    }
    return null;
  }

  public claimCabinChestStash(
    x: number,
    y: number,
    z: number,
    world: World,
    playerPos: THREE.Vector3,
    callbacks: RivalBotCallbacks
  ): RivalBot | null {
    for (const bot of this.bots) {
      if (
        bot.cabinChestPos &&
        bot.cabinChestPos.x === x &&
        bot.cabinChestPos.y === y &&
        bot.cabinChestPos.z === z
      ) {
        if (!bot.isOnline) {
          return null; // Chest is protected while bot is offline!
        }
        if (bot.hasAnyStolenItems()) {
          const returned = bot.surrender(playerPos, world, callbacks);
          const bonus = Math.random() < 0.5 ? BLOCKS.DIAMOND_ITEM : BLOCKS.EMERALD;
          callbacks.onBotSurrender?.(bot, returned, bonus);
          return bot;
        }
      }
    }
    return null;
  }

  public findLookedAtBot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 5.0
  ): { bot: RivalBot; distance: number } | null {
    let best: { bot: RivalBot; distance: number } | null = null;
    for (const bot of this.bots) {
      if (!bot.active || !bot.isOnline) continue;
      _botRayVec.set(bot.position.x, bot.position.y + 1.0, bot.position.z);
      _botToEntity.subVectors(_botRayVec, origin);
      const proj = _botToEntity.dot(dir);
      if (proj < 0.2 || proj > maxDist) continue;
      const perpSq = _botToEntity.lengthSq() - proj * proj;
      if (perpSq <= 0.72 && (!best || proj < best.distance)) {
        best = { bot, distance: proj };
      }
    }
    return best;
  }

  public getHudSummary(playerPos: THREE.Vector3): RivalBotHudSummary {
    let activeCount = 0;
    let thiefBot: RivalBotHudSummary['thiefBot'] = null;
    let nearbyBot: RivalBotHudSummary['nearbyBot'] = null;
    let bestNearDist = 4.6;
    let racingTreasureBotName: string | null = null;
    const botStatuses: RivalBotHudSummary['botStatuses'] = [];

    for (const bot of this.bots) {
      if (!bot.active) continue;
      if (bot.isOnline) activeCount++;
      const dist = Math.round(Math.hypot(bot.position.x - playerPos.x, bot.position.z - playerPos.z));
      const totalStolen = bot.stolenItems.length + bot.cabinStashedItems.length;

      botStatuses.push({
        id: bot.profile.id,
        name: bot.profile.name,
        color: bot.profile.color,
        isOnline: bot.isOnline,
        state: bot.state,
        distance: dist,
      });

      if (totalStolen > 0 && (!thiefBot || dist < thiefBot.distance)) {
        thiefBot = {
          id: bot.profile.id,
          name: bot.profile.name,
          stolenCount: totalStolen,
          distance: dist,
          stashedInCabin: bot.cabinStashedItems.length > 0 && bot.stolenItems.length === 0,
        };
      }
      if (dist <= bestNearDist) {
        bestNearDist = dist;
        nearbyBot = {
          id: bot.profile.id,
          name: bot.profile.name,
          hasStolenLoot: totalStolen > 0,
          distance: dist,
          isOnline: bot.isOnline,
          isHelper: Boolean(bot.profile.isHelper),
        };
      }
      if (bot.state === 'race_treasure') {
        racingTreasureBotName = bot.profile.name;
      }
    }

    return {
      activeCount,
      pelinFriendship: this.pelinFriendship,
      thiefBot,
      nearbyBot,
      racingTreasureBotName,
      botStatuses,
    };
  }

  public notifyWarmFoodCooked(x: number, y: number, z: number, itemId: number): void {
    this.recentWarmFoods.push({
      x,
      y,
      z,
      itemId,
      expiresAt: Date.now() + 180_000,
    });
    if (this.recentWarmFoods.length > 6) {
      this.recentWarmFoods.shift();
    }
    // Encourage Mert & Can to plot sneaking a taste soon after cooking
    this.teamMischiefCooldown = Math.min(this.teamMischiefCooldown, 14);
  }

  private _findCoordinatedMischiefTarget(world: World): {
    x: number;
    y: number;
    z: number;
    itemId: number;
    isWorldProp: boolean;
    label: string;
    lookoutX: number;
    lookoutZ: number;
  } | null {
    const now = Date.now();
    this.recentWarmFoods = this.recentWarmFoods.filter((f) => f.expiresAt > now);

    // 1. Girls' warm cooked kitchen food (non-destructive)
    if (this.recentWarmFoods.length > 0) {
      const wf = this.recentWarmFoods.shift()!;
      const dishName = BLOCK_META[wf.itemId]?.name ?? 'Sıcak Yemek';
      return {
        x: wf.x,
        y: wf.y,
        z: wf.z,
        itemId: wf.itemId,
        isWorldProp: false,
        label: `sıcacık ${dishName.toLowerCase()}`,
        lookoutX: wf.x + 3.5,
        lookoutZ: wf.z + 3.5,
      };
    }

    // Check Starter House / Ezgi Villa open kitchen ovens/cake stands (never breaking walls)
    for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
      const starterDoorOpen = world.getBlock(8, y, 5) === BLOCKS.DOOR_OPEN;
      const b = world.getBlock(5, y, 7);
      if (starterDoorOpen && (b === BLOCKS.OVEN || b === BLOCKS.OVEN_ON)) {
        return {
          x: 5,
          y,
          z: 7,
          itemId: BLOCKS.BREAD,
          isWorldProp: false,
          label: 'mutfaktaki sıcak ekmeği',
          lookoutX: 8.5,
          lookoutZ: 3.5,
        };
      }
    }

    // 2. Open-air decorative items in Ezgi's gardens or Pelin's front yard (NEVER structural walls/pillars!)
    const loosePropIds = new Set<number>([
      BLOCKS.GARDEN_LANTERN,
      BLOCKS.STAR_LAMP,
      BLOCKS.LAMP,
      BLOCKS.GIANT_PLUSH,
      BLOCKS.CAKE_STAND,
      BLOCKS.MUSIC_BOX,
    ]);
    const propZones = [
      { minX: -31, maxX: -8, minZ: -4, maxZ: 17, lx: -7, lz: 5.5 }, // Ezgi Villa garden & pool rim
      { minX: 1, maxX: 16, minZ: 1, maxZ: 16, lx: 8.5, lz: 2.5 }, // Starter house yard
      { minX: 7, maxX: 13, minZ: -25, maxZ: -21, lx: 10.5, lz: -20 }, // Pelin's front yard
    ];
    for (const zone of propZones) {
      for (let x = zone.minX; x <= zone.maxX; x++) {
        for (let z = zone.minZ; z <= zone.maxZ; z++) {
          const sy = Math.round(world.findSurfaceY(x, z));
          for (let y = Math.max(SEA_LEVEL + 1, sy - 1); y <= Math.min(CHUNK_HEIGHT - 2, sy + 2); y++) {
            const b = world.getBlock(x, y, z);
            if (!loosePropIds.has(b)) continue;
            const below = world.getBlock(x, y - 1, z);
            // Strictly only grab loose surface props resting on ground/floor/table (never wall pillars)
            if (
              below === BLOCKS.GRASS ||
              below === BLOCKS.COBBLESTONE ||
              below === BLOCKS.PLANKS ||
              below === BLOCKS.WHITE_QUARTZ ||
              below === BLOCKS.TABLE ||
              below === BLOCKS.COUNTER
            ) {
              // Skip if inside closed house
              if (isInsideAnyHouse(x, z)) {
                if (x >= 4 && x <= 13 && z >= 5 && z <= 13) {
                  const dOpen = world.getBlock(8, y, 5) === BLOCKS.DOOR_OPEN;
                  if (!dOpen) continue;
                } else if (x >= -30 && x <= -18 && z >= -4 && z <= 8) {
                  const dOpen = world.getBlock(-18, 20, 2) === BLOCKS.DOOR_OPEN || world.getBlock(-18, 20, 3) === BLOCKS.DOOR_OPEN;
                  if (!dOpen) continue;
                }
              }
              const propName = BLOCK_META[b]?.name ?? 'eşya';
              return {
                x,
                y,
                z,
                itemId: b,
                isWorldProp: true,
                label: `açıktaki ${propName.toLowerCase()}`,
                lookoutX: zone.lx,
                lookoutZ: zone.lz,
              };
            }
          }
        }
      }
    }

    return null;
  }

  public update(
    dt: number,
    world: World,
    playerPos: THREE.Vector3,
    playerHorizSpeed: number,
    playerYaw: number,
    realPeerCount: number,
    lockedDoors: Set<string>,
    callbacks: RivalBotCallbacks,
    nightContext?: {
      isNight: boolean;
      playerInvisible: boolean;
      monsters: Array<{ x: number; y: number; z: number; alive: boolean }>;
      elaPos?: { x: number; y: number; z: number };
    }
  ): void {
    this.syncRealPlayerCount(realPeerCount, world, playerPos, callbacks);

    // AI decisions tick every 500ms
    this.aiTimer += dt;
    if (this.aiTimer >= 0.5) {
      this.aiTimer -= 0.5;
      this.stealCooldown = Math.max(0, this.stealCooldown - 0.5);
      this.teamMischiefCooldown = Math.max(0, this.teamMischiefCooldown - 0.5);
      this.prankCooldown = Math.max(0, this.prankCooldown - 0.5);
      this.banterCooldown = Math.max(0, this.banterCooldown - 0.5);

      // Process thoughtful delayed chat + "Yazıyor..." indicator queue
      const typingNames: string[] = [];
      if (this.pendingChats.length > 0) {
        for (let i = this.pendingChats.length - 1; i >= 0; i--) {
          const item = this.pendingChats[i];
          const senderBot = this.bots.find((b) => b.profile.id === item.botId);
          if (!senderBot?.active || !senderBot.isOnline) {
            this.pendingChats.splice(i, 1);
            continue;
          }
          if (!item.startedTyping) {
            item.thinkDelay -= 0.5;
            if (item.thinkDelay <= 0) {
              item.startedTyping = true;
              typingNames.unshift(senderBot.profile.name);
            }
          } else {
            item.typingRemaining -= 0.5;
            if (item.typingRemaining <= 0) {
              this.pendingChats.splice(i, 1);
              senderBot.say(item.text, callbacks, 4.4, true, item.tagTarget);
              item.onDeliver?.();
            } else {
              typingNames.unshift(senderBot.profile.name);
            }
          }
        }
      }
      const typingSig = typingNames.join(',');
      if (typingSig !== this.lastTypingSignature) {
        this.lastTypingSignature = typingSig;
        callbacks.onTypingChange?.(typingNames);
      }

      const wrappedCallbacks: RivalBotCallbacks = {
        ...callbacks,
        onKitchenCooked: (x, y, z, itemId, cookName) => {
          this.notifyWarmFoodCooked(x, y, z, itemId);
          callbacks.onKitchenCooked?.(x, y, z, itemId, cookName);
        },
      };

      const isNight = Boolean(nightContext?.isNight);
      const elaPos = nightContext?.elaPos;

      for (const bot of this.bots) {
        bot.nightAttackCooldown = Math.max(0, bot.nightAttackCooldown - 0.5);
        bot.nightDoorSaidCooldown = Math.max(0, bot.nightDoorSaidCooldown - 0.5);
        if (!bot.externalMount) {
          bot.think500ms(world, playerPos, lockedDoors, wrappedCallbacks, isNight, elaPos);
        }

        // Night monster defense only if actual monsters spawn nearby (never interrupt indoor sleep otherwise)
        if (
          bot.active &&
          bot.isOnline &&
          nightContext &&
          nightContext.monsters.length > 0 &&
          bot.pose !== 'sleep'
        ) {
          let nearestMonster: { x: number; y: number; z: number } | null = null;
          let nearestDist = 10.5;
          for (const nm of nightContext.monsters) {
            if (!nm.alive) continue;
            const dm = Math.hypot(nm.x - bot.position.x, nm.z - bot.position.z);
            if (dm < nearestDist) {
              nearestDist = dm;
              nearestMonster = nm;
            }
          }

          if (nearestMonster) {
            bot.avatar.updateHeldItem(
              bot.profile.id === 'rival-pelin' ? BLOCKS.SWORD_IRON : BLOCKS.SWORD_WOOD
            );
            bot.targetPos.set(nearestMonster.x, nearestMonster.y, nearestMonster.z);
            bot.speed = 1.8;
            if (nearestDist <= 2.65 && bot.nightAttackCooldown <= 0) {
              bot.nightAttackCooldown = 1.05;
              callbacks.onAttackNightMonster?.(
                nearestMonster.x,
                nearestMonster.y,
                nearestMonster.z,
                11,
                bot.profile.name
              );
            }
          }
        }
      }

      const pelin = this.bots.find((b) => b.profile.id === 'rival-pelin' && b.active && b.isOnline);
      const mert = this.bots.find((b) => b.profile.id === 'rival-mert' && b.active && b.isOnline);
      const can = this.bots.find((b) => b.profile.id === 'rival-can' && b.active && b.isOnline);

      // Proximity friendship growth when Ezgi spends time near Pelin
      if (pelin) {
        const dPelin = Math.hypot(pelin.position.x - playerPos.x, pelin.position.z - playerPos.z);
        if (dPelin < 5.5) {
          this.pelinProximityAccum += 0.5;
          if (this.pelinProximityAccum >= 10) {
            this.pelinProximityAccum = 0;
            this.addPelinFriendship(1, callbacks);
          }
        }
      }

      // Girls Team defense: Pelin chases fleeing thief or guards Ezgi's doorway
      if (pelin && !isNight) {
        const activeThief = this.bots.find(
          (b) =>
            b.active &&
            b.isOnline &&
            !b.profile.isHelper &&
            (b.state === 'flee_with_loot' || b.state === 'use_stolen_loot') &&
            b.hasAnyStolenItems()
        );
        if (activeThief && this.pelinFriendship >= 35 && pelin.state !== 'intercept_thief') {
          pelin.interceptTarget = activeThief;
          pelin.state = 'intercept_thief';
          pelin.stateTimer = 28;
          pelin.speed = 2.2;
          pelin.avatar.updateHeldItem(BLOCKS.SWORD_IRON);
          pelin.say(`dur orada ${activeThief.profile.name}! ezgi'nin eşyasını bırak!`, callbacks, 4.4, true, activeThief.profile.name);
        } else if (pelin.state === 'guard_home') {
          const sneak = this.bots.find(
            (b) =>
              b.active &&
              b.isOnline &&
              (b.state === 'sneak_steal' || b.state === 'team_mischief') &&
              Math.hypot(b.position.x - 8, b.position.z - 5) < 9
          );
          if (sneak) {
            pelin.say('buraya giremezsin! kızlar takımı nöbette!', callbacks, 4.5, true, sneak.profile.name);
            sneak.say('aman iyi be, sonra bakarız!', callbacks, 4.0, true, 'Pelin');
            sneak.startNormalRoutine(world, playerPos, 'build_home', elaPos);
          }
        }
      }

      // Mert & Can Coordinated Mischief (daytime, non-destructive: warm kitchen food or open-air garden items)
      if (!isNight && this.teamMischiefCooldown <= 0 && mert && can) {
        const boysBusy =
          mert.state === 'team_mischief' ||
          mert.state === 'sneak_steal' ||
          mert.state === 'flee_with_loot' ||
          mert.state === 'use_stolen_loot' ||
          mert.hasAnyStolenItems() ||
          can.state === 'team_mischief' ||
          can.state === 'sneak_steal' ||
          can.state === 'flee_with_loot' ||
          can.state === 'use_stolen_loot' ||
          can.hasAnyStolenItems();
        if (!boysBusy) {
          const target = this._findCoordinatedMischiefTarget(world);
          if (target) {
            const mertGrab = this.nextMischiefIdx % 2 === 0;
            this.nextMischiefIdx++;
            const grabber = mertGrab ? mert : can;
            const lookout = mertGrab ? can : mert;
            grabber.startTeamMischief('grabber', lookout, target, world, callbacks);
            lookout.startTeamMischief('lookout', grabber, target, world, callbacks);
            this.teamMischiefCooldown = 95 + Math.random() * 45;
          } else {
            this.teamMischiefCooldown = 25;
          }
        } else {
          this.teamMischiefCooldown = 30;
        }
      }

      // Rare "Kızlar vs Erkekler" team banter (never spammy: every ~1.5-2.5 minutes)
      if (!isNight && this.banterCooldown <= 0) {
        this.banterCooldown = 105 + Math.random() * 55;
        if (mert && can) {
          const boysLines = [
            { sender: mert, target: 'Can', text: 'can kızlar hala uğraşsın, erkekler takımı önde!' },
            { sender: can, target: 'Mert', text: 'mert biz iki kişiyiz zaten her yarışı alırız' },
            { sender: mert, target: 'Ezgi Ada', text: 'ezgi bahçendeki feneri açıkta bırakma haha' },
          ];
          const pick = boysLines[Math.floor(Math.random() * boysLines.length)];
          if (pick.sender.quietChatTimer <= 15) {
            pick.sender.quietChatTimer = 95;
            this.queueThoughtfulChat(pick.sender.profile.id, pick.text, pick.target, 0, () => {
              if (pelin && this.pelinFriendship >= 45) {
                this.queueThoughtfulChat(
                  'rival-pelin',
                  'boşuna sevinmeyin, biz kızlar takımı sizden daha güçlüyüz!',
                  pick.sender.profile.name
                );
              }
            });
          }
        }
      }

      // Rare sneaky theft: max 1-2 times per day, at least 10-12 minutes apart, only Mert/Can
      if (!isNight && this.stealCooldown <= 0) {
        const hist = loadTheftHistory(this.roomId);
        const busyThief = this.bots.some(
          (b) =>
            b.active &&
            (b.state === 'sneak_steal' ||
              b.state === 'team_mischief' ||
              b.state === 'flee_with_loot' ||
              b.hasAnyStolenItems())
        );
        const minGapPassed = hist.lastAt === 0 || Date.now() - hist.lastAt >= 600_000;
        if (!busyThief && hist.count < 2 && minGapPassed) {
          const picker = this._pickNextRotatedBot();
          if (picker) {
            hist.count += 1;
            hist.lastAt = Date.now();
            saveTheftHistory(this.roomId, hist);
            this.stealCooldown = 600 + Math.random() * 120; // 10-12 real minutes
            picker.startSneakSteal(world);
          }
        } else {
          this.stealCooldown = 120;
        }
      }

      // Rare harmless prank block outside protected home zone (never targets invisible players)
      if (
        !isNight &&
        !nightContext?.playerInvisible &&
        this.prankCooldown <= 0 &&
        playerHorizSpeed > 1.3 &&
        Math.hypot(playerPos.x - 8, playerPos.z - 9) > 18
      ) {
        const prankBot = this._pickNextRotatedBot(
          (b) => Math.hypot(b.position.x - playerPos.x, b.position.z - playerPos.z) < 20
        );
        if (prankBot) {
          const fwdX = -Math.sin(playerYaw);
          const fwdZ = -Math.cos(playerYaw);
          const bx = Math.floor(playerPos.x + fwdX * 2.8);
          const bz = Math.floor(playerPos.z + fwdZ * 2.8);
          if (!world.isProtected(bx, bz) && !isInsideAnyHouse(bx, bz) && Math.hypot(bx - 8, bz - 9) > 18) {
            const sy = Math.round(world.findSurfaceY(bx, bz));
            if (sy >= SEA_LEVEL + 1 && sy < CHUNK_HEIGHT - 3) {
              const blockAt = world.getBlock(bx, sy, bz);
              const below = world.getBlock(bx, sy - 1, bz);
              if (blockAt === BLOCKS.AIR && below !== BLOCKS.AIR && below !== BLOCKS.WATER) {
                const prankBlockId = Math.random() < 0.5 ? BLOCKS.SAND : BLOCKS.DIRT;
                callbacks.onPlaceWorldBlock?.(bx, sy, bz, prankBlockId);
                prankBot.say('geçemezsin ki, yolu kapattım!', callbacks, 4.0, true, 'Ezgi Ada');
                this.prankCooldown = 180 + Math.random() * 90;
              }
            }
          }
        }
      }
    }

    // Per-frame smooth interpolation & distance culling
    const CULL_VIS_SQ = 58 * 58;
    for (const bot of this.bots) {
      if (!bot.active) continue;
      if (!bot.isOnline) {
        bot.avatar.root.visible = false;
        continue;
      }
      const dSq = (bot.position.x - playerPos.x) ** 2 + (bot.position.z - playerPos.z) ** 2;
      bot.avatar.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_VIS_SQ || bot.state === 'sleep_home' || bot.pendingExitPorch) {
        bot.updateFrame(dt, world, playerPos, this.bots, Boolean(nightContext?.playerInvisible), lockedDoors);
      }
    }
  }

  public exportSnapshot(): {
    pelinFriendship: number;
    lastLockpickAt: number;
    theftHistory: TheftHistoryRecord;
    botStates: Array<{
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
    }>;
  } {
    const hist = loadTheftHistory(this.roomId);
    return {
      pelinFriendship: this.pelinFriendship,
      lastLockpickAt: this.lastLockpickAt,
      theftHistory: { ...hist },
      botStates: this.bots.map((bot) => ({
        id: bot.profile.id,
        active: bot.active,
        isOnline: bot.isOnline,
        state: bot.state,
        x: Number(bot.position.x.toFixed(2)),
        y: Number(bot.position.y.toFixed(2)),
        z: Number(bot.position.z.toFixed(2)),
        yaw: Number(bot.avatar.root.rotation.y.toFixed(3)),
        stolenItems: [...bot.stolenItems],
        cabinStashedItems: [...bot.cabinStashedItems],
        cabinReady: bot.cabinReady,
      })),
    };
  }

  public importSnapshot(
    snapshot: {
      pelinFriendship?: number;
      lastLockpickAt?: number;
      theftHistory?: { day?: string; count?: number; lastAt?: number };
      botStates?: Array<{
        id: string;
        active?: boolean;
        isOnline?: boolean;
        state?: string;
        x?: number;
        y?: number;
        z?: number;
        yaw?: number;
        stolenItems?: number[];
        cabinStashedItems?: number[];
        cabinReady?: boolean;
      }>;
    },
    world: World
  ): void {
    if (typeof snapshot.pelinFriendship === 'number') {
      this.pelinFriendship = Math.max(0, Math.min(100, Math.round(snapshot.pelinFriendship)));
      savePelinFriendship(this.roomId, this.pelinFriendship);
    }
    if (typeof snapshot.lastLockpickAt === 'number') {
      this.lastLockpickAt = snapshot.lastLockpickAt;
      saveLockpickLastAt(this.roomId, this.lastLockpickAt);
    }
    if (snapshot.theftHistory) {
      saveTheftHistory(this.roomId, {
        day: snapshot.theftHistory.day || getTodayDateKey(),
        count: typeof snapshot.theftHistory.count === 'number' ? snapshot.theftHistory.count : 0,
        lastAt: typeof snapshot.theftHistory.lastAt === 'number' ? snapshot.theftHistory.lastAt : 0,
      });
    }
    if (Array.isArray(snapshot.botStates)) {
      for (const bs of snapshot.botStates) {
        const bot = this.bots.find((b) => b.profile.id === bs.id);
        if (!bot) continue;
        if (typeof bs.active === 'boolean') {
          bot.active = bs.active;
        }
        if (typeof bs.isOnline === 'boolean') {
          bot.isOnline = bs.isOnline;
        }
        if (typeof bs.x === 'number' && typeof bs.z === 'number') {
          const gy =
            typeof bs.y === 'number'
              ? bs.y
              : Math.max(SEA_LEVEL + 1, world.findSurfaceY(bs.x, bs.z)) + 0.05;
          bot.position.set(bs.x, gy, bs.z);
          bot.targetPos.copy(bot.position);
        }
        if (Array.isArray(bs.stolenItems)) {
          bot.stolenItems = bs.stolenItems.filter((n) => typeof n === 'number');
        }
        if (Array.isArray(bs.cabinStashedItems)) {
          bot.cabinStashedItems = bs.cabinStashedItems.filter((n) => typeof n === 'number');
        }
        if (typeof bs.cabinReady === 'boolean') {
          bot.cabinReady = bs.cabinReady;
        }
        bot.state = 'roaming';
        bot.avatar.root.visible = bot.active && bot.isOnline;
        bot.offlineShieldSprite.visible = bot.active && !bot.isOnline;
        bot.avatar.setTarget({
          x: bot.position.x,
          y: bot.position.y,
          z: bot.position.z,
          yaw: typeof bs.yaw === 'number' ? bs.yaw : 0,
          isMoving: false,
        });
      }
    }
  }

  public dispose(scene: THREE.Scene): void {
    for (const bot of this.bots) {
      bot.dispose(scene);
    }
    this.bots.length = 0;
  }
}
