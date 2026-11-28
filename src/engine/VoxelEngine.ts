import * as THREE from 'three';
import {
  BLOCKS,
  BLOCK_META,
  CHUNK_HEIGHT,
  CRAFTING_RECIPES,
  DEFAULT_HOTBAR_BLOCKS,
  DEFAULT_PLAYER_BAG,
  FOOD_META,
  FURNACE_FUELS,
  FURNACE_SMELTABLES,
  FLOWER_TO_VASE,
  HOLD_BREAK_DURATION,
  HOLD_GRACE_TIME,
  KITCHEN_RECIPES,
  KitchenRecipe,
  MAX_REACH_DISTANCE,
  MERMAID_NECKLACE_VARIANTS,
  MermaidNecklaceColor,
  NOTE_BLOCK_CONFIG,
  OUTFIT_CATALOG,
  OutfitId,
  PLACE_DEBOUNCE_MS,
  PROGRESSION_ITEM_IDS,
  PlayerPose,
  SEA_LEVEL,
  TravelSignDef,
  VASE_TO_FLOWER,
  VILLAGER_PROFESSION_META,
  WORLD_POIS,
  VillagerProfession,
  VillagerTrade,
  getMermaidNecklaceColorByItem,
  getTravelSignAt,
  isDrinkFoodId,
  isFlowerBlockId,
  isMermaidNecklaceItem,
  isPizzaBlockId,
  isPlaceableFoodBlockId,
  isVaseBlockId,
} from './constants';
import { EggPickup, FarmAnimal, SwimmingFish } from './AnimalsAndFish';
import { AssetCache } from './AssetCache';
import { EventBus } from './EventBus';
import {
  ContainerModalPayload,
  EducationManager,
  EducationTriggerType,
  NetworkManager,
  PcModalPayload,
} from './Hooks';
import {
  DAILY_ENGLISH_GOAL,
  DAILY_MATH_GOAL,
  isDailyGoalComplete,
  loadDailyQuestProgress,
  saveDailyQuestProgress,
} from '../education/questSystem';
import {
  MiniQuestKind,
  recordMiniQuestProgress,
  resetMiniQuests,
} from '../education/miniQuests';
import { advanceCityQuest } from '../education/cityQuests';
import { InputManager } from './InputManager';
import { DinosaurMob, DolphinMob, PetCompanion } from './ModCreatures';
import { OreDropSystem } from './OreDropSystem';
import { ParticleSystem } from './ParticleSystem';
import { PlayerController } from './PlayerController';
import { PollinatorSwarm } from './Pollinators';
import { RemotePlayerAvatar } from './RemotePlayer';
import { FootstepSurface, SoundEngine } from './SoundEngine';
import { saveGalleryPhoto } from './StorageManager';
import { TextureAtlas } from './TextureAtlas';
import {
  PlacedVehicleData,
  PlacedVehicleEntity,
  VehicleSystem,
  VehicleType,
} from './VehicleSystem';
import { FairytalePalace, PalaceInteractTarget } from './FairytalePalace';
import { SecretInteractTarget, SecretWorldSystem } from './SecretWorldSystem';
import { BoatSystem } from './BoatSystem';
import { TrainSystem } from './TrainSystem';
import { AmusementParkSystem, ParkRideKind } from './AmusementParkSystem';
import { RaycastHit, World } from './World';
import { VillagerNPC } from './VillagerNPC';
import { BudgieState, VoxelBudgie } from './VoxelBudgie';
import {
  HOUSE_STRUCTURES,
  RivalBot,
  RivalBotCallbacks,
  RivalBotHudSummary,
  RivalBotManager,
  RivalChatMessage,
} from './RivalBots';
import { EnabledMods, loadEnabledMods, saveEnabledMods } from '../mods/modManager';
import { DragonSystem, DragonHudState } from './DragonSystem';

export interface NearbyVillagerInfo {
  id: string;
  name: string;
  profession: VillagerProfession;
  title: string;
  distance: number;
}

export interface VillagerModalPayload {
  id: string;
  name: string;
  profession: VillagerProfession;
  title: string;
  greeting: string;
}

export interface SignModalPayload {
  x: number;
  y: number;
  z: number;
  text: string;
}

export interface TravelSignModalPayload {
  x: number;
  y: number;
  z: number;
  sign: TravelSignDef;
  distanceMeters: number;
}

export interface TvModalPayload {
  x: number;
  y: number;
  z: number;
}

export interface WardrobeModalPayload {
  x: number;
  y: number;
  z: number;
  key: string;
}

export interface FrameModalPayload {
  x: number;
  y: number;
  z: number;
  currentDataUrl: string;
}

export interface EaselModalPayload {
  x: number;
  y: number;
  z: number;
  currentDataUrl: string;
}

export interface FurnaceState {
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

export interface KitchenBakeJob {
  key: string;
  x: number;
  y: number;
  z: number;
  recipeId: string;
  outputId: number;
  outputCount: number;
  elapsed: number;
  duration: number;
  isOven: boolean;
}

export interface KitchenModalPayload {
  key: string;
  x: number;
  y: number;
  z: number;
  stationType: 'oven' | 'counter';
  gameMode: 'normal' | 'creative';
  furnace: FurnaceState;
  activeJob: KitchenBakeJob | null;
}

export interface WorldMapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HomeMarker {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  isStarter?: boolean;
}

export interface TreasureChestRecord {
  openedAtMs: number;
  openedAtGameDay: number;
}

export interface TreasureChestLootItem {
  itemId: number;
  name: string;
  count: number;
}

export interface TreasureChestPayload {
  chestId: string;
  x: number;
  y: number;
  z: number;
  status: 'available' | 'empty_cooldown' | 'locked_daily_quest';
  loot: TreasureChestLootItem[];
  remainingRealMs: number;
  remainingGameDays: number;
  treasureKeysOwned: number;
}

export interface OreChallengeOfferPayload {
  itemId: number;
  oreName: string;
  itemName: string;
  x: number;
  y: number;
  z: number;
  subject: 'ENGLISH' | 'MATH';
}

export interface TreasureHuntRecord {
  id: string;
  title: string;
  biomeHint: string;
  kind: 'chest' | 'vein';
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

export interface TreasureHuntHudInfo extends TreasureHuntRecord {
  distance: number;
  relativeAngleDeg: number;
  compassDir: string;
  tempLabel: string;
  tempLevel: 'cold' | 'warm' | 'hot' | 'burning';
}

export interface HudSnapshot {
  x: number;
  y: number;
  z: number;
  chunkCount: number;
  targetBlockName: string | null;
  breakProgress: number;
  timeOfDay: number;
  timeLabel: string;
  nearbyVillager: NearbyVillagerInfo | null;
  health: number;
  energy: number;
  cameraMode: 'first' | 'third';
  droneActive: boolean;
  playerPose: PlayerPose;
  nearFullBathtub: boolean;
  exploredCount: number;
  discoveredPois: string[];
  homeMarkers: HomeMarker[];
  jumpBoostRemaining: number;
  speedBoostRemaining: number;
  mountedUnicorn: boolean;
  nearbyRideableUnicorn: boolean;
  rocketFlying: boolean;
  astronautHelmetOn: boolean;
  mermaidNecklaceOn: boolean;
  mermaidNecklaceColor: MermaidNecklaceColor;
  oxygen: number;
  activeVehicle: 'none' | 'car' | 'hoverboard';
  inWater: boolean;
  isMermaidTransformed: boolean;
  mountedVehicleType: 'none' | VehicleType;
  nearbyVehicle: { id: string; type: VehicleType } | null;
  parachuteActive: boolean;
  mountedDinoName: string | null;
  nearbyRideableDino: { id: string; label: string } | null;
  budgieState: BudgieState;
  activeTreasureHunt: TreasureHuntHudInfo | null;
  rivalHud: RivalBotHudSummary;
  lookedDoor: { x: number; y: number; z: number; isLocked: boolean } | null;
  sprintActive: boolean;
  customInteractPrompt: {
    action: string;
    label: string;
    kind: 'boat' | 'train' | 'ferris' | 'carousel' | 'palace' | 'secret';
  } | null;
  activeRideState: {
    kind: 'boat' | 'train' | 'ferris' | 'carousel';
    label: string;
    exitLabel: string;
  } | null;
  activeTelescopeTitle: string | null;
  trainStatusText: string | null;
}

const _rayDir = new THREE.Vector3();
const _ndcRaycaster = new THREE.Raycaster();
const _ndcVec = new THREE.Vector2();
const _skyMidnight = new THREE.Color('#090d1f');
const _skyDawn = new THREE.Color('#f7b286');
const _skyDay = new THREE.Color('#5ec8ff');
const _skyDusk = new THREE.Color('#f08a6c');
const _hemiMidnight = new THREE.Color('#28354f');
const _hemiDawn = new THREE.Color('#fef08a');
const _hemiDay = new THREE.Color('#ffffff');
const _hemiDusk = new THREE.Color('#fed7aa');
const _groundNight = new THREE.Color('#090d1f');
const _groundDay = new THREE.Color('#6ec067');
const _dirNight = new THREE.Color('#7b93b8');
const _dirDawn = new THREE.Color('#fdba74');
const _dirDay = new THREE.Color('#fffbeb');
const _dirDusk = new THREE.Color('#fb923c');
const _tmpSky = new THREE.Color();
const _tmpHemi = new THREE.Color();
const _tmpGround = new THREE.Color();
const _tmpDir = new THREE.Color();
const _underwaterTeal = new THREE.Color('#2dd4bf');

const INTERACTIVE_BLOCK_IDS = new Set<number>([
  BLOCKS.GATE,
  BLOCKS.DOOR_CLOSED,
  BLOCKS.DOOR_OPEN,
  BLOCKS.FAUCET,
  BLOCKS.FAUCET_ON,
  BLOCKS.FRIDGE,
  BLOCKS.FRIDGE_OPEN,
  BLOCKS.WARDROBE,
  BLOCKS.WARDROBE_OPEN,
  BLOCKS.DRAWER,
  BLOCKS.DRAWER_OPEN,
  BLOCKS.OVEN,
  BLOCKS.OVEN_ON,
  BLOCKS.TOILET,
  BLOCKS.BATHTUB,
  BLOCKS.BATHTUB_FULL,
  BLOCKS.TV,
  BLOCKS.TV_ON,
  BLOCKS.COMPUTER,
  BLOCKS.COMPUTER_ON,
  BLOCKS.BED,
  BLOCKS.SOFA,
  BLOCKS.CHAIR,
  BLOCKS.CHEST,
  BLOCKS.COUNTER,
  BLOCKS.SIGN,
  BLOCKS.HEART_BED,
  BLOCKS.STAR_LAMP,
  BLOCKS.GIANT_PLUSH,
  BLOCKS.CAKE_STAND,
  BLOCKS.MUSIC_BOX,
  BLOCKS.ROYAL_THRONE,
  BLOCKS.DRAWBRIDGE,
  BLOCKS.DRAWBRIDGE_OPEN,
  BLOCKS.PICTURE_FRAME,
  BLOCKS.EASEL,
  BLOCKS.FLOWER_VASE,
  BLOCKS.VASE_DAISY,
  BLOCKS.VASE_TULIP_RED,
  BLOCKS.VASE_TULIP_YELLOW,
  BLOCKS.VASE_ROSE,
  BLOCKS.VASE_SUNFLOWER,
  BLOCKS.VASE_LAVENDER,
  BLOCKS.VASE_BELLFLOWER,
  BLOCKS.PIZZA_CHEESE,
  BLOCKS.PIZZA_PEPPERONI,
  BLOCKS.PIZZA_VEGGIE,
  BLOCKS.BIRTHDAY_CAKE,
]);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class VoxelEngine {
  public readonly container: HTMLElement;
  public readonly canvas: HTMLCanvasElement;
  public readonly eventBus = new EventBus();
  public readonly isSoftwareGl: boolean;

  public renderer!: THREE.WebGLRenderer;
  public scene!: THREE.Scene;
  public camera!: THREE.PerspectiveCamera;
  public atlas!: TextureAtlas;
  public world!: World;
  public input!: InputManager;
  public player!: PlayerController;
  public particles!: ParticleSystem;
  public oreDrops!: OreDropSystem;
  public sound = new SoundEngine();
  public network!: NetworkManager;
  public education!: EducationManager;
  public dragonSystem!: DragonSystem;

  public hotbarBlocks: number[] = [...DEFAULT_HOTBAR_BLOCKS];
  public selectedSlot = 0;
  public playerBag: Record<number, number> = { ...DEFAULT_PLAYER_BAG };
  public gameMode: 'normal' | 'creative' = 'normal';

  public setGameMode(mode: 'normal' | 'creative'): void {
    this.gameMode = mode;
  }

  // Survival Stats & View/Drone State
  public health = 100;
  public energy = 100;
  public cameraMode: 'first' | 'third' = 'first';
  private autoThirdPersonForMermaid = false;
  private swimBubbleTimer = 0;
  private _tailTipTmp = new THREE.Vector3();
  public droneActive = false;
  public dronePos = new THREE.Vector3();
  public homeMarkers: HomeMarker[] = [];

  private localAvatar!: RemotePlayerAvatar;
  private droneMesh!: THREE.Group;
  private droneRotors: THREE.Mesh[] = [];
  private droneVertInput = 0;
  private droneHoverPhase = 0;

  private prevVelY = 0;
  private wasOnGround = true;
  private regenTimer = 0;

  private signSprites = new Map<string, { sprite: THREE.Sprite; tex: THREE.CanvasTexture; text: string }>();
  private frameOverlays = new Map<
    string,
    { mesh: THREE.Object3D; mat: THREE.MeshBasicMaterial; tex: THREE.Texture; dataUrl: string; facing: string }
  >();
  private easelOverlays = new Map<
    string,
    { group: THREE.Group; mat: THREE.MeshBasicMaterial; tex: THREE.Texture; dataUrl: string }
  >();
  private noteGlowMesh!: THREE.Mesh;
  private noteGlowMat!: THREE.MeshBasicMaterial;
  private noteGlowTimer = 0;
  private lastNoteBlockKey = '';
  private prevNoteOnGround = true;
  private lastNotePlayAt = 0;
  private signScanTimer = 0;
  private furnaces = new Map<string, FurnaceState>();
  private kitchenJobs = new Map<string, KitchenBakeJob>();
  private kitchenStationOpen: { key: string; stationType: 'oven' | 'counter' } | null = null;
  private furnaceSaveTimer = 0;
  private _bigMapCacheCanvas: HTMLCanvasElement | null = null;
  private _bigMapCacheOverrideCount = -1;
  private _bigMapCacheBuiltAt = 0;
  private exploredCells = new Set<string>();
  private discoveredPois = new Set<string>();
  private lastLoadedRoomId = 'ana-dunya';
  private exploreSaveTimer = 0;

  // Treasure Chests & Player Storage Chests tracking
  private playerPlacedChests = new Set<string>();
  private brokenWorldChests = new Set<string>();
  private treasureChests = new Map<string, TreasureChestRecord>();
  private oreChallengeCount = 0;

  // Explorer Treasure Map Hunt System
  private activeTreasureHunt: TreasureHuntRecord | null = null;
  private treasureBeaconGroup!: THREE.Group;
  private treasureCrystalMesh!: THREE.Mesh;
  private treasureBeaconBeamMesh!: THREE.Mesh;
  private treasureBeaconBeamMat!: THREE.MeshBasicMaterial;
  private treasureCrystalMat!: THREE.MeshStandardMaterial;
  private treasureBeaconTime = 0;

  private highlightBox!: THREE.LineSegments;
  private placementBox!: THREE.Mesh;
  private placementMat!: THREE.MeshBasicMaterial;
  private crackMesh!: THREE.Mesh;
  private crackMat!: THREE.MeshBasicMaterial;

  // First-person held item / sword / tool viewmodel
  private heldPivot = new THREE.Group();
  private heldBlockMesh!: THREE.Mesh;
  private heldBlockMat!: THREE.MeshLambertMaterial;
  private heldSwordGroup = new THREE.Group();
  private heldSwordBladeMat!: THREE.MeshStandardMaterial;
  private heldSwordGuardMat!: THREE.MeshStandardMaterial;
  private heldToolGroup = new THREE.Group();
  private heldToolHeadMat!: THREE.MeshStandardMaterial;
  private heldToolHeadBar!: THREE.Mesh;
  private heldToolHeadTip!: THREE.Mesh;
  private heldSwingTimer = 0;
  private heldEatTimer = 0;
  private heldWalkPhase = 0;

  // Dynamic appliance/lamp PointLights & Day/Night Cycle
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private playerShadowMesh!: THREE.Mesh;
  private sunMesh!: THREE.Mesh;
  private moonMesh!: THREE.Mesh;
  private starPoints!: THREE.Points;
  private starMat!: THREE.PointsMaterial;
  private underwaterGodRaysGroup!: THREE.Group;
  private underwaterGodRayMat!: THREE.MeshBasicMaterial;
  private underwaterGodRayTex!: THREE.CanvasTexture;
  public timeOfDay = 0.42;
  public totalGameDays = 0;
  public dayNightAuto = true;
  private readonly dayDurationSec = 1200;
  private villagers: VillagerNPC[] = [];
  private animals: FarmAnimal[] = [];
  private eggs: EggPickup[] = [];
  private fishes: SwimmingFish[] = [];
  public enabledMods: EnabledMods = loadEnabledMods();
  private pets: PetCompanion[] = [];
  private dinosaurs: DinosaurMob[] = [];
  private dolphins: DolphinMob[] = [];
  public budgie: VoxelBudgie | null = null;
  private budgieSyncTimer = 0;
  private pendingBudgiePhraseIdx = -1;
  private budgieScoutCooldown = 0;
  private budgieTreasureHelpCooldown = 0;
  private budgieOreHelpCooldown = 0;
  private lockpickAlertNotified = false;
  public lockedDoors = new Set<string>();
  public lockedChestOwners = new Map<string, string>();
  public rivalBots!: RivalBotManager;
  private readonly _rivalCallbacks: RivalBotCallbacks = {
    onChatMessage: (sender, color, text, tagTarget, kind = 'chat') => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
        id: `chat-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        sender,
        color,
        text,
        tagTarget,
        timeStr,
        kind,
      });
    },
    onSystemMessage: (text) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
        id: `sys-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        sender: 'Sistem',
        color: '#38bdf8',
        text,
        timeStr,
        kind: 'system',
      });
      this.eventBus.emit('ui:toast', text);
    },
    onAlarmTriggered: (bot) => {
      if (!this._hasAlarmBellNearStarterHome()) return;
      this.sound.playAlarmBell();
      this.particles.emitBurst(bot.position.x, bot.position.y + 1.2, bot.position.z, '#ef4444', 18);
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
        id: `alarm-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        sender: 'ALARM',
        color: '#ef4444',
        text: `${bot.profile.name} evine girdi!`,
        timeStr,
        kind: 'alarm',
      });
      this.eventBus.emit('ui:toast', `🚨 HIRSIZ ALARMI ÇALIYOR! ${bot.profile.name} evine girdi!`);
    },
    onOfflinePlayerEvict: (bot) => {
      const cx = bot.profile.cabinAnchor.x;
      const cz = bot.profile.cabinAnchor.z;
      const doorZ = bot.cabinDoorPos?.z ?? (cz >= 9 ? cz - 2 : cz + 2);
      const porchZ = bot.profile.id === 'rival-pelin' ? cz + 6 : doorZ < cz ? doorZ - 1 : doorZ + 1;
      const safeY = Math.max(SEA_LEVEL + 1, this.world.findSurfaceY(cx, porchZ));
      this.player.position.set(cx + 0.5, safeY + 0.08, porchZ + 0.5);
      this.player.velocity.set(0, 0, 0);
      this.sound.playDoorLockToggle(true);
      this.eventBus.emit(
        'ui:toast',
        `🛡️ ${bot.profile.name} oyundan ayrıldı, evi çevrimdışı korumaya alındı!`
      );
    },
    onStealFromHome: (bot) => {
      const stolenIds: number[] = [];
      // 1. Check starter house fridge at (5, y, 6)
      for (let y = SEA_LEVEL + 1; y < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); y++) {
        const b = this.world.getBlock(5, y, 6);
        if (b === BLOCKS.FRIDGE || b === BLOCKS.FRIDGE_OPEN) {
          const key = `5,${y},6`;
          const items = this.network.getContainerItems(key, b);
          if (items.length > 0) {
            const stealCount = Math.min(2, items.length);
            const remaining = [...items];
            for (let s = 0; s < stealCount; s++) {
              const preferredIdx = remaining.findIndex(
                (it) =>
                  it.itemId === BLOCKS.APPLE ||
                  it.itemId === BLOCKS.BREAD ||
                  it.itemId === BLOCKS.GOLD_ORE ||
                  it.itemId === BLOCKS.DIAMOND_ITEM ||
                  it.itemId === BLOCKS.COOKED_MEAT ||
                  it.itemId === BLOCKS.MILK
              );
              const pickIdx = preferredIdx >= 0 ? preferredIdx : 0;
              const picked = remaining.splice(pickIdx, 1)[0];
              if (picked?.itemId) stolenIds.push(picked.itemId);
            }
            this.network.updateContainerItems(key, remaining);
          }
          break;
        }
      }
      // 2. If fridge yielded nothing, check nearby unlocked player-placed chests
      if (stolenIds.length === 0) {
        for (const key of this.playerPlacedChests) {
          const parts = key.split(',');
          if (parts.length !== 3) continue;
          const cx = Number(parts[0]);
          const cz = Number(parts[2]);
          if (Math.hypot(cx - 8, cz - 9) > 16) continue;
          // Never steal from a locked chest!
          if (this.lockedChestOwners.has(key)) continue;

          const items = this.network.getContainerItems(key, BLOCKS.CHEST);
          if (items.length > 0) {
            const stealCount = Math.min(2, items.length);
            const remaining = [...items];
            for (let s = 0; s < stealCount; s++) {
              const picked = remaining.splice(0, 1)[0];
              if (picked?.itemId) stolenIds.push(picked.itemId);
            }
            this.network.updateContainerItems(key, remaining);
            if (stolenIds.length > 0) break;
          }
        }
      }
      if (stolenIds.length === 0) {
        stolenIds.push(BLOCKS.APPLE, BLOCKS.BREAD);
      }
      bot.avatar.updateHeldItem(stolenIds[0]);
      this.sound.playDoorToggle(true);
      this.eventBus.emit(
        'ui:toast',
        `${bot.profile.name} evinden eşya aşırdı! Peşinden koş veya kulübesine bak!`
      );
      return stolenIds;
    },
    onBotSurrender: (bot, returnedItems, bonusItemId) => {
      // Return 100% of all stolen items directly into Ezgi Ada's inventory so nothing is ever lost
      for (const itemId of returnedItems) {
        this.addBagItem(itemId, 1);
      }
      const distToBot = Math.hypot(
        bot.position.x - this.player.position.x,
        bot.position.z - this.player.position.z
      );
      if (distToBot <= 4.5) {
        this.oreDrops.spawnDrop(
          bonusItemId,
          bot.position.x,
          bot.position.y + 0.55,
          bot.position.z,
          1
        );
      } else {
        this.addBagItem(bonusItemId, 1);
      }
      this.particles.emitBurst(bot.position.x, bot.position.y + 1.0, bot.position.z, '#facc15', 16);
      this.sound.playTradeSuccess();
      const bonusName = BLOCK_META[bonusItemId]?.name ?? 'Ödül';
      this.eventBus.emit(
        'ui:toast',
        returnedItems.length > 0
          ? `${bot.profile.name} yakalandı! ${returnedItems.length} eşyan eksiksiz iade edildi + ${bonusName}!`
          : `${bot.profile.name} pes etti! +1 ${bonusName}!`
      );
    },
    onGivePlayerItem: (itemId, count) => {
      this.addBagItem(itemId, count);
      this.sound.playTradeSuccess();
      this.particles.emitBurst(
        this.player.position.x,
        this.player.position.y + 1.0,
        this.player.position.z,
        '#22c55e',
        14
      );
      const meta = BLOCK_META[itemId];
      this.eventBus.emit('ui:toast', `Pelin sana ${count} adet ${meta?.name ?? 'eşya'} verdi!`);
    },
    onPlaceWorldBlock: (x, y, z, blockId) => {
      this.world.setBlock(x, y, z, blockId, false, true);
      const dist = Math.hypot(x + 0.5 - this.player.position.x, z + 0.5 - this.player.position.z);
      if (dist < 22) {
        this.particles.emitChips(
          x,
          y,
          z,
          0,
          1,
          0,
          BLOCK_META[blockId]?.color ?? '#d97706',
          3
        );
      }
    },
    onBreakWorldBlock: (x, y, z) => {
      this.world.setBlock(x, y, z, BLOCKS.AIR, false, true);
    },
    onBotOreSteal: (bot, x, y, z, _itemId) => {
      this.world.setBlock(x, y, z, BLOCKS.AIR, false, true);
      this.particles.emitShatter(x, y, z, '#facc15');
      this.sound.playBreak(true);
      this.eventBus.emit(
        'ui:toast',
        `${bot.profile.name} madeni kaptı ve kulübesine kaçıyor! Yakala veya düello yap!`
      );
    },
    canUseLockpick: () => this.rivalBots?.canUseLockpickNow() ?? false,
    onDoorLockpickTick: (bot, x, y, z) => {
      this.sound.playLockpickTick();
      this.particles.emitChips(x, y, z, 0, 1, 0, '#facc15', 5);
      const hasAlarm = this._hasAlarmBellNearStarterHome();
      if (hasAlarm) {
        this.sound.playAlarmBell();
        this.particles.emitBurst(x + 0.5, y + 1.0, z + 0.5, '#ef4444', 12);
      }
      if (!this.lockpickAlertNotified) {
        this.lockpickAlertNotified = true;
        if (this.budgie) {
          this.budgieScoutCooldown = 14;
          this.budgie.triggerScoutAlert(`${bot.profile.name} kapını zorluyor!`, 5.5);
          this.sound.playBudgieChirp();
          this.particles.emitHearts(
            this.budgie.position.x,
            this.budgie.position.y + 0.4,
            this.budgie.position.z,
            5
          );
        }
        const warnText = hasAlarm
          ? `🚨 ALARM & 🐦 Cici Kuş: ${bot.profile.name} maymuncukla kapını zorluyor!`
          : `🐦 Cici Kuş haber verdi: ${bot.profile.name} maymuncukla kapını zorluyor!`;
        this.eventBus.emit('ui:toast', warnText);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
          id: `lockpick-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          sender: hasAlarm ? 'ALARM' : 'Cici Kuş',
          color: hasAlarm ? '#ef4444' : '#facc15',
          text: `${bot.profile.name} maymuncukla evinin kapısını zorluyor!`,
          timeStr,
          kind: hasAlarm ? 'alarm' : 'system',
        });
      }
    },
    onDoorLockpicked: (bot, x, y, z) => {
      this.rivalBots?.markLockpickUsed();
      this.lockpickAlertNotified = false;
      this.lockedDoors.delete(`${x},${y},${z}`);
      for (let ly = SEA_LEVEL + 1; ly < Math.min(CHUNK_HEIGHT - 1, SEA_LEVEL + 14); ly++) {
        this.lockedDoors.delete(`8,${ly},5`);
      }
      this.world.setBlock(x, y, z, BLOCKS.DOOR_OPEN, false, true);
      this.sound.playDoorToggle(true);
      this._saveRoomFeatures();
      this.eventBus.emit(
        'ui:toast',
        `🔓 ${bot.profile.name} maymuncukla kapının kilidini açtı! Çabuk yakala!`
      );
    },
    onTypingChange: (typingBotNames) => {
      this.eventBus.emit<string[]>('rivalChat:typing', typingBotNames);
    },
    onRestoreWorldProp: (x, y, z, blockId) => {
      this.world.setBlock(x, y, z, blockId, false, true);
      this.particles.emitBurst(x + 0.5, y + 0.6, z + 0.5, '#34d399', 12);
      const itemName = BLOCK_META[blockId]?.name ?? 'Eşya';
      this.eventBus.emit('ui:toast', `✨ ${itemName} bahçendeki yerine geri konuldu!`);
    },
    onCloseDoor: (x, y, z) => {
      if (Math.hypot(x - this.player.position.x, z - this.player.position.z) < 20) {
        this.sound.playDoorToggle(false);
      }
    },
  };
  public vehicleSystem!: VehicleSystem;
  public mountedVehicleId: string | null = null;
  public mountedDinoId: string | null = null;
  public mountedUnicorn = false;
  public rocketFlying = false;
  public parachuteActive = false;
  public isMermaidTransformed = false;
  public astronautHelmetOn = false;
  public mermaidNecklaceOn = false;
  public mermaidNecklaceColor: MermaidNecklaceColor = 'cyan';
  public oxygen = 100;
  public waterBreathingTimer = 0;
  public activeVehicle: 'none' | 'car' | 'hoverboard' = 'none';
  public jumpBoostTimer = 0;
  public speedBoostTimer = 0;
  private rocketExhaustTimer = 0;
  private mountedVehicleSyncTimer = 0;
  public fairytalePalace!: FairytalePalace;
  public secretWorld!: SecretWorldSystem;
  public boatSystem!: BoatSystem;
  public trainSystem!: TrainSystem;
  public amusementPark!: AmusementParkSystem;
  public activeTelescope: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    title: string;
    elapsed: number;
  } | null = null;
  public activeCustomRide: {
    kind: 'boat' | 'train' | 'ferris' | 'carousel';
    id: string;
    seatIndex: number;
    label: string;
    exitLabel: string;
  } | null = null;
  private customRideElapsed = 0;
  private boatCompanionIds: string[] = [];
  private readonly _customSeatTmp = new THREE.Vector3();
  private readonly _customExitTmp = new THREE.Vector3();
  private pianoArpeggioStep = 0;
  private animalSoundTimer = 4.0;
  private fishingCooldown = 0;
  private toolWarnCooldown = 0;
  private lastInteractedVillagerProfession: VillagerProfession | null = null;
  private shipQuestCheckTimer = 0;

  private pollinators = new PollinatorSwarm();
  private footstepDistAccum = 0;
  private footstepPrevX = 0;
  private footstepPrevZ = 0;
  private footstepWaterTimer = 0;
  private coastCheckTimer = 0;
  private nearCoastWater = 0;

  private lampLights: THREE.PointLight[] = [];
  private lampScanTimer = 0;
  private ambientFxTimer = 0;

  private breakTarget: { x: number; y: number; z: number } | null = null;
  private breakProgress = 0;
  private breakCooldown = 0;
  private chipTimer = 0;
  private tickSoundTimer = 0;
  private lastPlaceTime = 0;

  private posSaveTimer = 0;
  private _lastSavedPosX = 0;
  private _lastSavedPosY = 0;
  private _lastSavedPosZ = 0;
  private _playerSaveTimer: number | null = null;
  private _roomSaveTimer: number | null = null;
  private _deferredSpawns: Array<() => void> = [];
  private _deferredSpawnTimer = 0.25;

  private frameId = 0;
  private destroyed = false;
  private lastTime = performance.now();
  private hudTimer = 0;
  private onHudUpdate?: (snapshot: HudSnapshot) => void;
  private cleanups: Array<() => void> = [];

  constructor(container: HTMLElement, onHudUpdate?: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'game-canvas';
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.container.appendChild(this.canvas);

    this._initRenderer();
    this._initScene();

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialRoomId = params?.get('room')?.trim().slice(0, 32) || 'ana-dunya';

    this.atlas = new TextureAtlas();
    this.world = new World(this.scene, this.atlas, this.eventBus, initialRoomId);
    this.input = new InputManager(this.canvas, this.eventBus);
    this.player = new PlayerController(this.world, this.input, this.camera, this.eventBus);
    this.particles = new ParticleSystem(this.scene);
    this.oreDrops = new OreDropSystem(this.scene, this.world, this.eventBus, this.sound, this.particles);
    this.vehicleSystem = new VehicleSystem(this.scene, this.world, initialRoomId);
    this._ensureCrystalMinecarts();
    this.fairytalePalace = new FairytalePalace(this.scene);
    this.secretWorld = new SecretWorldSystem(this.scene);
    this.player.getExternalFloorY = (x, y, z) => this.fairytalePalace.getFloorSupportY(x, y, z);
    this.boatSystem = new BoatSystem(this.scene);
    this.trainSystem = new TrainSystem(this.scene);
    this.amusementPark = new AmusementParkSystem(this.scene);

    let spawnX = -15.5;
    let spawnZ = 2.5;
    let savedY: number | null = null;
    let savedYaw: number | null = null;
    try {
      const rawPos = localStorage.getItem(`voxel_player_pos_${initialRoomId}`);
      if (rawPos) {
        const parsed = JSON.parse(rawPos) as { x?: number; y?: number; z?: number; yaw?: number };
        if (typeof parsed.x === 'number' && typeof parsed.z === 'number' && typeof parsed.y === 'number') {
          spawnX = parsed.x;
          savedY = parsed.y;
          spawnZ = parsed.z;
          if (typeof parsed.yaw === 'number') savedYaw = parsed.yaw;
        }
      }
      const rawHotbar = localStorage.getItem(`voxel_hotbar_${initialRoomId}`);
      if (rawHotbar) {
        const parsed = JSON.parse(rawHotbar) as { blocks?: number[]; selectedSlot?: number };
        if (Array.isArray(parsed.blocks) && parsed.blocks.length === DEFAULT_HOTBAR_BLOCKS.length) {
          this.hotbarBlocks = parsed.blocks.map((id, i) =>
            BLOCK_META[id] ? id : DEFAULT_HOTBAR_BLOCKS[i]
          );
        }
        if (
          typeof parsed.selectedSlot === 'number' &&
          parsed.selectedSlot >= 0 &&
          parsed.selectedSlot < this.hotbarBlocks.length
        ) {
          this.selectedSlot = parsed.selectedSlot;
        }
      }
      const rawTime = localStorage.getItem(`voxel_time_${initialRoomId}`);
      if (rawTime) {
        const parsed = JSON.parse(rawTime) as { timeOfDay?: number; dayNightAuto?: boolean };
        if (typeof parsed.timeOfDay === 'number' && Number.isFinite(parsed.timeOfDay)) {
          this.timeOfDay = ((parsed.timeOfDay % 1) + 1) % 1;
        }
        if (typeof parsed.dayNightAuto === 'boolean') {
          this.dayNightAuto = parsed.dayNightAuto;
        }
      }
      const rawBag = localStorage.getItem(`voxel_bag_${initialRoomId}`);
      if (rawBag) {
        const parsed = JSON.parse(rawBag) as Record<string, number>;
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            const id = Number(k);
            if (Number.isFinite(id) && typeof v === 'number' && v >= 0) {
              this.playerBag[id] = Math.floor(v);
            }
          }
        }
      }
      if (!localStorage.getItem('voxel_realism_v1')) {
        // Migrate fresh/legacy default hotbar & starter tools to balanced progression
        this.hotbarBlocks = [...DEFAULT_HOTBAR_BLOCKS];
        this.selectedSlot = 0;
        this.playerBag = { ...DEFAULT_PLAYER_BAG };
        localStorage.setItem('voxel_realism_v1', '1');
      } else {
        if ((this.playerBag[BLOCKS.PICKAXE_WOOD] ?? 0) < 1) {
          this.playerBag[BLOCKS.PICKAXE_WOOD] = 1;
        }
        if ((this.playerBag[BLOCKS.HOE_WOOD] ?? 0) < 1) {
          this.playerBag[BLOCKS.HOE_WOOD] = 1;
        }
      }
      // Mermod: All 4 Mermaid Necklaces + Princess Wand are immediately unlocked in every player's inventory
      for (const variant of MERMAID_NECKLACE_VARIANTS) {
        if ((this.playerBag[variant.itemId] ?? 0) < 1) {
          this.playerBag[variant.itemId] = 1;
        }
      }
      if ((this.playerBag[BLOCKS.PRINCESS_WAND] ?? 0) < 1) {
        this.playerBag[BLOCKS.PRINCESS_WAND] = 1;
      }
    } catch {
      // ignore storage errors
    }

    this.world.updateChunksAround(spawnX, spawnZ, 'core');
    const surfaceY = this.world.findSurfaceY(spawnX, spawnZ);
    const finalY = savedY !== null && savedY >= 1 && savedY < CHUNK_HEIGHT - 2 ? savedY : surfaceY + 0.1;
    this.player.position.set(spawnX, finalY, spawnZ);
    this.footstepPrevX = spawnX;
    this.footstepPrevZ = spawnZ;
    this._lastSavedPosX = spawnX;
    this._lastSavedPosY = finalY;
    this._lastSavedPosZ = spawnZ;
    this.player.spawnPoint.set(2.5, this.world.findSurfaceY(2, 2) + 0.1, 2.5);
    this.player.heldItemId = this.hotbarBlocks[this.selectedSlot];
    if (savedYaw !== null) {
      this.input.yaw = savedYaw;
    }

    this.network = new NetworkManager(
      this.eventBus,
      this.world,
      this.scene,
      this.atlas,
      this.hotbarBlocks[this.selectedSlot]
    );
    this.education = new EducationManager(this.eventBus, this.world);
    this.lastLoadedRoomId = initialRoomId;
    this._loadRoomFeatures(initialRoomId);

    this.localAvatar = new RemotePlayerAvatar(
      {
        id: 'local-player',
        name: this.network.playerName,
        color: this.network.playerColor,
        appearance: this.network.appearance,
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: this.input.yaw,
        pitch: this.input.pitch,
        isMoving: false,
        pose: this.player.pose,
        heldItemId: this.hotbarBlocks[this.selectedSlot],
      },
      this.atlas
    );
    this.localAvatar.root.visible = false;
    this.scene.add(this.localAvatar.root);

    this._initDroneMesh();
    this._initTreasureBeacon();
    this._syncTreasureBeacon();

    const initialVillagerDefs = [
      // === Ana Köy & Pazar Meydanı ===
      {
        id: 'villager-farmer',
        name: 'Emre',
        profession: 'farmer' as const,
        dayAnchor: { x: 29.5, z: 26.5 },
        homePos: { x: 22, z: 19 },
        doorPos: { x: 22, z: 22.5 },
        roamRadius: 5.5,
        workMode: 'farming' as const,
      },
      {
        id: 'villager-farmer-field',
        name: 'Hasan',
        profession: 'farmer' as const,
        dayAnchor: { x: 27.5, z: 7.5 },
        homePos: { x: 22, z: 19 },
        doorPos: { x: 22, z: 22.5 },
        roamRadius: 5.0,
        workMode: 'farming' as const,
        allowGrassOrDirt: true,
      },
      {
        id: 'villager-merchant',
        name: 'Kerem',
        profession: 'merchant' as const,
        dayAnchor: { x: 35.5, z: 26.5 },
        homePos: { x: 39.5, z: 17 },
        doorPos: { x: 39.5, z: 19.5 },
        roamRadius: 5.0,
        workMode: 'vendor' as const,
      },
      {
        id: 'villager-blacksmith',
        name: 'Demir',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 24.5, z: 27.5 },
        homePos: { x: 23, z: 34.5 },
        doorPos: { x: 23.5, z: 30.8 },
        roamRadius: 4.5,
        workMode: 'smithing' as const,
      },
      {
        id: 'villager-citizen',
        name: 'Can',
        profession: 'villager' as const,
        dayAnchor: { x: 31.5, z: 23.5 },
        homePos: { x: 39.5, z: 34 },
        doorPos: { x: 39.5, z: 30.8 },
        roamRadius: 5.5,
      },
      {
        id: 'villager-decorator',
        name: 'Defne',
        profession: 'decorator' as const,
        dayAnchor: { x: 28.5, z: 28.5 },
        homePos: { x: 23, z: 34.5 },
        doorPos: { x: 23.5, z: 30.8 },
        roamRadius: 5.0,
        greeting: 'Ana Köy Pazar Meydanımıza hoş geldin! Tezgâhımda yıldız lambalar, peluşlar ve prenses asası seni bekliyor!',
      },
      // === Sahil Balıkçı Köyü & Pazarı (Kuzey) ===
      {
        id: 'north-fisherman',
        name: 'Deniz',
        profession: 'fisherman' as const,
        dayAnchor: { x: 2.5, z: -67.5 },
        homePos: { x: 3, z: -73 },
        doorPos: { x: 3, z: -70 },
        roamRadius: 5.5,
        greeting: 'Sahil Balıkçı Köyümüze hoş geldin! Ahşap iskelemizden balık tutabilir, sualtı iksiri ve deniz kızı kolyesi takas edebilirsin!',
      },
      {
        id: 'north-farmer',
        name: 'Yusuf',
        profession: 'farmer' as const,
        dayAnchor: { x: 13.5, z: -67.5 },
        homePos: { x: 12, z: -68 },
        doorPos: { x: 14.5, z: -68 },
        roamRadius: 4.5,
        workMode: 'farming' as const,
      },
      {
        id: 'north-merchant',
        name: 'Mert',
        profession: 'merchant' as const,
        dayAnchor: { x: 8.5, z: -65.5 },
        homePos: { x: 20, z: -68 },
        doorPos: { x: 17.5, z: -68 },
        roamRadius: 5.0,
        workMode: 'vendor' as const,
      },
      {
        id: 'north-villager-2',
        name: 'Selin',
        profession: 'villager' as const,
        dayAnchor: { x: 19.5, z: -67.5 },
        homePos: { x: 20, z: -68 },
        doorPos: { x: 17.5, z: -68 },
        roamRadius: 5.0,
      },
      // === Orman Çiftçi Köyü & Pazarı (Doğu) ===
      {
        id: 'east-farmer',
        name: 'Ali',
        profession: 'farmer' as const,
        dayAnchor: { x: 72.5, z: 27.5 },
        homePos: { x: 66, z: 18 },
        doorPos: { x: 66, z: 21 },
        roamRadius: 5.5,
        workMode: 'farming' as const,
        greeting: 'Orman Çiftçi Köyümüze hoş geldin! Bereketli tarlalarımızdan taze ürünleri zümrüt ve iksirlerle takas edebilirsin!',
      },
      {
        id: 'east-farmer-2',
        name: 'Mehmet',
        profession: 'farmer' as const,
        dayAnchor: { x: 74.5, z: 23.5 },
        homePos: { x: 66, z: 18 },
        doorPos: { x: 66, z: 21 },
        roamRadius: 5.0,
        workMode: 'farming' as const,
        allowGrassOrDirt: true,
      },
      {
        id: 'east-merchant',
        name: 'Kaan',
        profession: 'merchant' as const,
        dayAnchor: { x: 77.5, z: 26.5 },
        homePos: { x: 85, z: 18 },
        doorPos: { x: 85, z: 21 },
        roamRadius: 5.0,
        workMode: 'vendor' as const,
      },
      {
        id: 'east-decorator',
        name: 'Lale',
        profession: 'decorator' as const,
        dayAnchor: { x: 75.5, z: 28.5 },
        homePos: { x: 66, z: 36 },
        doorPos: { x: 66, z: 33 },
        roamRadius: 5.0,
        greeting: 'Orman Pazarı süs tezgâhıma hoş geldin! Dekorasyon eşyaları ve prenses aksesuarları için harika tekliflerim var!',
      },
      {
        id: 'east-villager-2',
        name: 'Zeynep',
        profession: 'villager' as const,
        dayAnchor: { x: 81.5, z: 27.5 },
        homePos: { x: 85, z: 18 },
        doorPos: { x: 85, z: 21 },
        roamRadius: 5.0,
      },
      // === Masalsı Deniz & Liman Şehri (22 Hareketli NPC: Balıkçılar, Gemiciler, Hamallar, Pazarcılar, Halk) ===
      {
        id: 'harbor-fisherman-main',
        name: 'Kaptan Yunus',
        profession: 'fisherman' as const,
        dayAnchor: { x: -41.5, z: 125.5 },
        fishingSpot: { x: -41.5, z: 125.5, yaw: -Math.PI / 2 },
        homePos: { x: -34.5, z: 125.5 },
        doorPos: { x: -37.5, z: 125.5 },
        roamRadius: 4.0,
        preferredY: 19,
        minWalkY: 18,
        maxWalkY: 21,
        stayAwakeAtNight: true,
        greeting: 'Masalsı Deniz & Liman Şehrine hoş geldin! Büyük iskeleden olta atıp taze balık, inci ve deniz kabuğu yakalayabilirsin!',
      },
      {
        id: 'harbor-fisherman-north',
        name: 'Tarık',
        profession: 'fisherman' as const,
        dayAnchor: { x: -32.5, z: 113.5 },
        fishingSpot: { x: -32.5, z: 113.5, yaw: -Math.PI / 2 },
        homePos: { x: -24.5, z: 113.5 },
        doorPos: { x: -27.5, z: 113.5 },
        roamRadius: 4.0,
        preferredY: 19,
        minWalkY: 18,
        maxWalkY: 21,
        stayAwakeAtNight: true,
        greeting: 'Kuzey iskelesinde bugün sular çok berrak! Oltama hep inci ve çipura takılıyor.',
      },
      {
        id: 'harbor-fisherman-south',
        name: 'Orhan',
        profession: 'fisherman' as const,
        dayAnchor: { x: -35.5, z: 136.5 },
        fishingSpot: { x: -35.5, z: 136.5, yaw: -Math.PI / 2 },
        homePos: { x: -27.5, z: 136.5 },
        doorPos: { x: -30.5, z: 136.5 },
        roamRadius: 3.5,
        preferredY: 19,
        minWalkY: 18,
        maxWalkY: 21,
        stayAwakeAtNight: true,
      },
      {
        id: 'harbor-fisherman-farsouth',
        name: 'Barış',
        profession: 'fisherman' as const,
        dayAnchor: { x: -43.5, z: 152.5 },
        fishingSpot: { x: -43.5, z: 152.5, yaw: -Math.PI / 2 },
        homePos: { x: -35.5, z: 152.5 },
        doorPos: { x: -38.5, z: 152.5 },
        roamRadius: 3.5,
        preferredY: 19,
        minWalkY: 18,
        maxWalkY: 21,
        stayAwakeAtNight: true,
      },
      {
        id: 'harbor-sailor-ship1-a',
        name: 'Tayfa Bora',
        profession: 'villager' as const,
        dayAnchor: { x: -33.5, z: 122.5 },
        homePos: { x: -24.5, z: 125.5 },
        doorPos: { x: -28.5, z: 125.5 },
        roamRadius: 3.5,
        workMode: 'sailor' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Yelkenli Gezi Gemimiz iskeleye sıfır yanaştı! Ahşap rampadan güverteye adım atıp dümeni tutabilirsin!',
      },
      {
        id: 'harbor-sailor-ship1-b',
        name: 'Kaptan Bahri',
        profession: 'harbor_merchant' as const,
        dayAnchor: { x: -36.5, z: 121.5 },
        homePos: { x: -26.5, z: 125.5 },
        doorPos: { x: -30.5, z: 125.5 },
        roamRadius: 3.0,
        workMode: 'sailor' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Büyük Ada & Liman Vapurumuza hoş geldin! Düzenli seferlerle Kuzey Balıkçı Köyüne gidip geliyoruz, güvertemizde deniz havası alabilirsin!',
      },
      {
        id: 'harbor-sailor-ship2',
        name: 'Kaptan Sinan',
        profession: 'villager' as const,
        dayAnchor: { x: -28.5, z: 136.5 },
        homePos: { x: -20.5, z: 136.5 },
        doorPos: { x: -24.5, z: 136.5 },
        roamRadius: 3.5,
        workMode: 'sailor' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Güney iskeledeki turkuaz sürat teknemiz hazır! İskeleden rahatça binip tam gaz denize açılabilirsin.',
      },
      {
        id: 'harbor-sailor-ship3',
        name: 'Balıkçı Hasan',
        profession: 'fisherman' as const,
        dayAnchor: { x: -50.5, z: 112.5 },
        fishingSpot: { x: -50.5, z: 112.5, yaw: 0 },
        homePos: { x: -30.5, z: 114.5 },
        doorPos: { x: -38.5, z: 113.5 },
        roamRadius: 3.5,
        workMode: 'fishing' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Kuzey iskeledeki balıkçı teknemden taze palamut ve çipura getirdim! Kasaları az önce tezgâha dizdim.',
      },
      {
        id: 'harbor-dockworker-1',
        name: 'Kemal',
        profession: 'villager' as const,
        dayAnchor: { x: -33.5, z: 124.5 },
        homePos: { x: -11.5, z: 125.5 },
        doorPos: { x: -14.5, z: 125.5 },
        roamRadius: 4.5,
        workMode: 'crate' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Limanımız çok hareketli! Gemilerden inen sandıkları depoya taşıyoruz.',
      },
      {
        id: 'harbor-dockworker-2',
        name: 'Tuna',
        profession: 'villager' as const,
        dayAnchor: { x: -28.5, z: 136.5 },
        homePos: { x: -11.5, z: 135.5 },
        doorPos: { x: -14.5, z: 135.5 },
        roamRadius: 5.5,
        workMode: 'crate' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Güney iskeledeki malları çarşı deposuna yetiştiriyorum!',
      },
      {
        id: 'harbor-dockworker-3',
        name: 'Ozan',
        profession: 'villager' as const,
        dayAnchor: { x: -18.5, z: 125.5 },
        homePos: { x: -10.5, z: 128.5 },
        doorPos: { x: -13.5, z: 128.5 },
        roamRadius: 4.5,
        workMode: 'crate' as const,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
      },
      {
        id: 'train-passenger-town',
        name: 'Yolcu Cem',
        profession: 'villager' as const,
        dayAnchor: { x: 52.5, z: 58.5 },
        homePos: { x: 44.5, z: 102.5 },
        doorPos: { x: 50.0, z: 58.5 },
        roamRadius: 3.5,
        preferredY: 20,
        minWalkY: 19.0,
        maxWalkY: 22.0,
        stayAwakeAtNight: true,
        greeting: 'Trende yolculuk etmek harika! Restoran vagonundaki müzik kutusuna bayılıyorum!',
      },
      {
        id: 'train-passenger-harbor',
        name: 'Gezgin Defne',
        profession: 'decorator' as const,
        dayAnchor: { x: 43.5, z: 102.5 },
        homePos: { x: 28.5, z: -94.5 },
        doorPos: { x: 43.5, z: 100.5 },
        roamRadius: 3.5,
        preferredY: 20,
        minWalkY: 19.0,
        maxWalkY: 22.0,
        stayAwakeAtNight: true,
        greeting: 'Tren manzarası muhteşem! Tünellerden geçerken vagon lambaları pırıl pırıl yanıyor!',
      },
      {
        id: 'ferry-passenger-harbor',
        name: 'Yolcu Selin',
        profession: 'villager' as const,
        dayAnchor: { x: -35.5, z: 122.5 },
        homePos: { x: -16.5, z: -68.5 },
        doorPos: { x: -30.5, z: 125.5 },
        roamRadius: 3.5,
        preferredY: 19,
        minWalkY: 18.0,
        maxWalkY: 21.0,
        stayAwakeAtNight: true,
        greeting: 'Vapurla deniz turuna çıkmak çok keyifli! Yunuslar gemimizi takip ediyor!',
      },
      {
        id: 'harbor-merchant-1',
        name: 'Sedef',
        profession: 'harbor_merchant' as const,
        dayAnchor: { x: -3.5, z: 122.5 },
        homePos: { x: -4, z: 143 },
        doorPos: { x: -4, z: 139 },
        roamRadius: 4.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        greeting: 'Liman Pazarına hoş geldin! Parlak okyanus incileri, renkli deniz kabukları ve taze deniz mahsulleri tezgâhımda seni bekliyor!',
      },
      {
        id: 'harbor-merchant-2',
        name: 'Levent',
        profession: 'harbor_merchant' as const,
        dayAnchor: { x: -3.5, z: 128.5 },
        homePos: { x: 8, z: 108 },
        doorPos: { x: 4, z: 108 },
        roamRadius: 4.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        greeting: 'Uzak diyarlardan gelen yelkenli ticaret gemilerimizin en taze balıkları ve nadir incileri burada!',
      },
      {
        id: 'harbor-bazaar-1',
        name: 'Ayşe',
        profession: 'harbor_merchant' as const,
        dayAnchor: { x: 21.5, z: 108.5 },
        homePos: { x: 29.5, z: 108.5 },
        doorPos: { x: 25.5, z: 108.5 },
        roamRadius: 4.5,
        workMode: 'vendor' as const,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        stayAwakeAtNight: true,
        greeting: 'Liman Kapalı Çarşımıza hoş geldin! Deniz fenerleri, inciler ve sualtı iksirleri burada!',
      },
      {
        id: 'harbor-bazaar-2',
        name: 'Cihan',
        profession: 'merchant' as const,
        dayAnchor: { x: 29.5, z: 109.5 },
        homePos: { x: 20.5, z: 109.5 },
        doorPos: { x: 25.5, z: 109.5 },
        roamRadius: 4.5,
        workMode: 'vendor' as const,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'harbor-bazaar-3',
        name: 'Melis',
        profession: 'decorator' as const,
        dayAnchor: { x: 25.5, z: 111.5 },
        homePos: { x: 25.5, z: 103.5 },
        doorPos: { x: 25.5, z: 107.5 },
        roamRadius: 4.0,
        workMode: 'vendor' as const,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'harbor-keeper',
        name: 'Fenerci Cem',
        profession: 'villager' as const,
        dayAnchor: { x: -8.5, z: 107.5 },
        homePos: { x: -4, z: 106 },
        doorPos: { x: -4, z: 110 },
        roamRadius: 4.0,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        greeting: 'Yüksek Deniz Fenerimiz geceleri açık denizdeki tüm ticaret gemilerine yol gösterir. Yukarı çıkıp manzarayı izleyebilirsin!',
      },
      {
        id: 'harbor-clocktower',
        name: 'Saatçi Murat',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 14.5, z: 124.5 },
        homePos: { x: 8, z: 124 },
        doorPos: { x: 5, z: 124 },
        roamRadius: 4.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
        greeting: 'Liman Saat Kulemizin çarklarını her sabah parlatıyorum! Yukarısından tüm şehir görünüyor.',
      },
      {
        id: 'harbor-citizen-1',
        name: 'Aylin',
        profession: 'decorator' as const,
        dayAnchor: { x: 3.5, z: 118.5 },
        homePos: { x: 8, z: 124 },
        doorPos: { x: 5, z: 124 },
        roamRadius: 5.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
      },
      {
        id: 'harbor-citizen-2',
        name: 'Burak',
        profession: 'villager' as const,
        dayAnchor: { x: 13.5, z: 131.5 },
        homePos: { x: 19, z: 138 },
        doorPos: { x: 16, z: 138 },
        roamRadius: 5.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
      },
      {
        id: 'harbor-citizen-3',
        name: 'Nehir',
        profession: 'villager' as const,
        dayAnchor: { x: 24.5, z: 148.5 },
        homePos: { x: 31, z: 155 },
        doorPos: { x: 31, z: 151 },
        roamRadius: 5.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
      },
      {
        id: 'harbor-citizen-4',
        name: 'Kuzey',
        profession: 'merchant' as const,
        dayAnchor: { x: 13.5, z: 99.5 },
        homePos: { x: 19, z: 94 },
        doorPos: { x: 19, z: 97 },
        roamRadius: 5.5,
        preferredY: 20,
        minWalkY: 18.8,
        maxWalkY: 21.5,
      },
      // === Masalsı Kristal Maden Şehri & Büyük Maden Ocağı (22 Hareketli NPC: Madenciler, Demirciler, 3 Teras Halkı) ===
      {
        id: 'crystal-miner-1',
        name: 'Kaya',
        profession: 'miner' as const,
        dayAnchor: { x: 90.5, z: 88.5 },
        homePos: { x: 96.5, z: 88.5 },
        doorPos: { x: 93.5, z: 88.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
        greeting: 'Büyük Maden Ocağına hoş geldin! Buradaki raylı vagonlara binip kristal tünellerde gezebilir, elmas ve yakut çıkarabilirsin!',
      },
      {
        id: 'crystal-miner-2',
        name: 'Ferhat',
        profession: 'miner' as const,
        dayAnchor: { x: 96.5, z: 112.5 },
        homePos: { x: 102.5, z: 112.5 },
        doorPos: { x: 99.5, z: 112.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-miner-3',
        name: 'Doruk',
        profession: 'miner' as const,
        dayAnchor: { x: 120.5, z: 84.5 },
        homePos: { x: 126.5, z: 84.5 },
        doorPos: { x: 123.5, z: 84.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-miner-4',
        name: 'Rıza',
        profession: 'miner' as const,
        dayAnchor: { x: 142.5, z: 112.5 },
        homePos: { x: 136.5, z: 112.5 },
        doorPos: { x: 139.5, z: 112.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-miner-5',
        name: 'Sarp',
        profession: 'miner' as const,
        dayAnchor: { x: 114.5, z: 124.5 },
        homePos: { x: 120.5, z: 124.5 },
        doorPos: { x: 117.5, z: 124.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-miner-6',
        name: 'Bekir',
        profession: 'miner' as const,
        dayAnchor: { x: 138.5, z: 84.5 },
        homePos: { x: 132.5, z: 84.5 },
        doorPos: { x: 135.5, z: 84.5 },
        roamRadius: 5.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-miner-7',
        name: 'Orçun',
        profession: 'miner' as const,
        dayAnchor: { x: 148.5, z: 96.5 },
        homePos: { x: 142.5, z: 96.5 },
        doorPos: { x: 145.5, z: 96.5 },
        roamRadius: 4.5,
        workMode: 'mining' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-mine-smith-1',
        name: 'Volkan',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 106.5, z: 100.5 },
        homePos: { x: 111.5, z: 100.5 },
        doorPos: { x: 109.5, z: 100.5 },
        roamRadius: 3.5,
        workMode: 'smithing' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
        greeting: 'Yeraltı demir ocağımızda elmas kazmalar ve maden vagonları için en sağlam çeliği dövüyorum!',
      },
      {
        id: 'crystal-mine-smith-2',
        name: 'Yiğit',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 134.5, z: 100.5 },
        homePos: { x: 139.5, z: 100.5 },
        doorPos: { x: 137.5, z: 100.5 },
        roamRadius: 3.5,
        workMode: 'smithing' as const,
        preferredY: 12,
        minWalkY: 10.5,
        maxWalkY: 15.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-low-1',
        name: 'İrem',
        profession: 'villager' as const,
        dayAnchor: { x: 87.5, z: 88.5 },
        homePos: { x: 83, z: 84 },
        doorPos: { x: 86, z: 84 },
        roamRadius: 4.5,
        preferredY: 26,
        minWalkY: 24.5,
        maxWalkY: 27.5,
      },
      {
        id: 'crystal-low-2',
        name: 'Mete',
        profession: 'merchant' as const,
        dayAnchor: { x: 87.5, z: 96.5 },
        homePos: { x: 83, z: 96 },
        doorPos: { x: 86, z: 96 },
        roamRadius: 4.5,
        preferredY: 26,
        minWalkY: 24.5,
        maxWalkY: 27.5,
      },
      {
        id: 'crystal-low-3',
        name: 'Pınar',
        profession: 'decorator' as const,
        dayAnchor: { x: 87.5, z: 111.5 },
        homePos: { x: 83, z: 111 },
        doorPos: { x: 86, z: 111 },
        roamRadius: 4.5,
        preferredY: 26,
        minWalkY: 24.5,
        maxWalkY: 27.5,
      },
      {
        id: 'crystal-low-4',
        name: 'Ertan',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 87.5, z: 122.5 },
        homePos: { x: 83, z: 123 },
        doorPos: { x: 86, z: 123 },
        roamRadius: 4.5,
        preferredY: 26,
        minWalkY: 24.5,
        maxWalkY: 27.5,
      },
      {
        id: 'crystal-mid-merchant',
        name: 'Ela',
        profession: 'merchant' as const,
        dayAnchor: { x: 114.5, z: 100.5 },
        homePos: { x: 114, z: 81 },
        doorPos: { x: 114, z: 84 },
        roamRadius: 4.5,
        preferredY: 29,
        minWalkY: 27.5,
        maxWalkY: 30.8,
        greeting: 'Kristal Maden Şehrimize hoş geldin! Parlayan mor ve mavi kristallerin gölgesinde alışveriş yapabilirsin!',
      },
      {
        id: 'crystal-mid-decorator',
        name: 'Begüm',
        profession: 'decorator' as const,
        dayAnchor: { x: 108.5, z: 104.5 },
        homePos: { x: 109, z: 111 },
        doorPos: { x: 109, z: 108 },
        roamRadius: 4.5,
        preferredY: 29,
        minWalkY: 27.5,
        maxWalkY: 30.8,
      },
      {
        id: 'crystal-mid-citizen-1',
        name: 'Arda',
        profession: 'villager' as const,
        dayAnchor: { x: 120.5, z: 104.5 },
        homePos: { x: 114.5, z: 104.5 },
        doorPos: { x: 117.5, z: 104.5 },
        roamRadius: 4.0,
        preferredY: 29,
        minWalkY: 27.5,
        maxWalkY: 30.8,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-mid-citizen-2',
        name: 'Aslı',
        profession: 'villager' as const,
        dayAnchor: { x: 105.5, z: 88.5 },
        homePos: { x: 106, z: 81 },
        doorPos: { x: 106, z: 84 },
        roamRadius: 4.5,
        preferredY: 29,
        minWalkY: 27.5,
        maxWalkY: 30.8,
      },
      {
        id: 'crystal-mid-citizen-3',
        name: 'Tolga',
        profession: 'merchant' as const,
        dayAnchor: { x: 124.5, z: 123.5 },
        homePos: { x: 114, z: 127 },
        doorPos: { x: 114, z: 124 },
        roamRadius: 4.5,
        preferredY: 29,
        minWalkY: 27.5,
        maxWalkY: 30.8,
      },
      {
        id: 'crystal-palace-guard-1',
        name: 'Alp',
        profession: 'blacksmith' as const,
        dayAnchor: { x: 135.5, z: 102.5 },
        homePos: { x: 135.5, z: 109.5 },
        doorPos: { x: 135.5, z: 105.5 },
        roamRadius: 3.5,
        preferredY: 34,
        minWalkY: 32.5,
        maxWalkY: 35.5,
        stayAwakeAtNight: true,
        greeting: 'Görkemli Kristal Sarayımızın kapısına hoş geldin! İçeride kraliyet tahtı ve hazine sandıkları seni bekliyor!',
      },
      {
        id: 'crystal-palace-decorator',
        name: 'Mira',
        profession: 'decorator' as const,
        dayAnchor: { x: 135.5, z: 108.5 },
        homePos: { x: 139, z: 123 },
        doorPos: { x: 139, z: 120 },
        roamRadius: 4.5,
        preferredY: 34,
        minWalkY: 32.5,
        maxWalkY: 35.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-palace-merchant',
        name: 'Selim',
        profession: 'merchant' as const,
        dayAnchor: { x: 139.5, z: 92.5 },
        homePos: { x: 139, z: 84 },
        doorPos: { x: 139, z: 87 },
        roamRadius: 4.5,
        preferredY: 34,
        minWalkY: 32.5,
        maxWalkY: 35.5,
        stayAwakeAtNight: true,
      },
      {
        id: 'crystal-palace-inside',
        name: 'Demirhan',
        profession: 'villager' as const,
        dayAnchor: { x: 143.5, z: 105.5 },
        homePos: { x: 148.5, z: 105.5 },
        doorPos: { x: 137.5, z: 105.5 },
        roamRadius: 3.5,
        preferredY: 34,
        minWalkY: 32.5,
        maxWalkY: 35.5,
        stayAwakeAtNight: true,
        greeting: 'Kristal Saray taht salonuna hoş geldin! Altın kubbemizin altında kendini gerçek bir kraliçe gibi hissedebilirsin!',
      },
    ];

    // Spawn closest main-village villagers at startup; stream remaining villagers right after
    for (let i = 0; i < initialVillagerDefs.length; i++) {
      const def = initialVillagerDefs[i];
      if (i < 4) {
        const v = new VillagerNPC(def, this.world);
        this.villagers.push(v);
        this.scene.add(v.root);
      } else {
        this._deferredSpawns.push(() => {
          const v = new VillagerNPC(def, this.world);
          this.villagers.push(v);
          this.scene.add(v.root);
        });
      }
    }

    this._spawnAnimalsAndFish();
    if (this._isEzgiAdaLocal()) {
      this.budgie = new VoxelBudgie(this.scene, false);
      this.budgie.state = 'scouting';
    }
    this.rivalBots = new RivalBotManager(this.world, this.scene, this.atlas, initialRoomId);
    this.rivalBots.syncTreasureHunt(this.activeTreasureHunt, this._rivalCallbacks);
    this.dragonSystem = new DragonSystem(this.scene, initialRoomId);
    this.applyEnabledMods(this.enabledMods, true, true);

    const onBeforeUnload = () => {
      this._flushPendingSaves();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    this.cleanups.push(() => window.removeEventListener('beforeunload', onBeforeUnload));

    const unlockAudio = () => {
      this.sound.resumeFromGesture();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    this.cleanups.push(() => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    });

    this._initHighlightAndCrackOverlays();
    this._initHeldViewModel();
    this._refreshHeldViewModel();
    this._updateDayNightCycle(0);
    this._revealFogAround(spawnX, spawnZ, 24, true);
    this._refreshSignSprites();
    this._refreshMediaOverlays();
    this._bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this._scheduleNextFrame();
  }

  private _spawnAnimalsAndFish(): void {
    // Keep startup immediate spawns <= 8 total creatures; defer distant ones to background trickle
    const animalDefs: Array<{ id: string; species: 'cow' | 'chicken' | 'sheep' | 'pig'; x: number; z: number }> = [
      { id: 'cow-1', species: 'cow', x: 14, z: 18 },
      { id: 'sheep-1', species: 'sheep', x: 12, z: -2 },
      { id: 'pig-1', species: 'pig', x: 15, z: 24 },
      { id: 'chicken-1', species: 'chicken', x: 19, z: 8 },
      { id: 'cow-2', species: 'cow', x: 35, z: -4 },
      { id: 'sheep-2', species: 'sheep', x: 26, z: -4 },
    ];
    for (let i = 0; i < animalDefs.length; i++) {
      const def = animalDefs[i];
      if (i < 4) {
        this.animals.push(new FarmAnimal(def.id, def.species, def.x, def.z, this.world, this.scene));
      } else {
        this._deferredSpawns.push(() => {
          if (this._getActiveCreatureCount() < 25) {
            this.animals.push(new FarmAnimal(def.id, def.species, def.x, def.z, this.world, this.scene));
          }
        });
      }
    }

    // Spawn coastal & deep-reef fish + friendly dolphins in the deep western ocean
    const fishPalettes: Array<[string, string]> = [
      ['#f97316', '#ffffff'],
      ['#0ea5e9', '#fde047'],
      ['#facc15', '#ea580c'],
      ['#ec4899', '#fbcfe8'],
    ];
    const fishSpots: Array<[number, number]> = [
      [-10, -4],
      [-14, 12],
      [-24, -18],
      [-32, 8],
      [-40, -24],
      [-20, 26],
      [-48, 24],
      [-58, 16],
      [-38, 28],
      [-52, 8],
    ];
    fishSpots.forEach(([sx, sz], idx) => {
      const pal = fishPalettes[idx % fishPalettes.length];
      if (idx < 2) {
        this.fishes.push(
          new SwimmingFish(sx + 0.5, SEA_LEVEL - 1.2 - (idx % 2) * 0.6, sz + 0.5, pal[0], pal[1], this.scene)
        );
      } else {
        this._deferredSpawns.push(() => {
          if (this._getActiveCreatureCount() >= 36) return;
          const b = this.world.getBlock(sx, SEA_LEVEL - 1, sz);
          const bBelow = this.world.getBlock(sx, SEA_LEVEL - 2, sz);
          if (b === BLOCKS.WATER && bBelow === BLOCKS.WATER) {
            this.fishes.push(
              new SwimmingFish(sx + 0.5, SEA_LEVEL - 1.8 - (idx % 3) * 0.9, sz + 0.5, pal[0], pal[1], this.scene)
            );
          }
        });
      }
    });

    const dolphinCoords: Array<{ id: string; x: number; z: number }> = [
      { id: 'dolphin-1', x: -46, z: 20 },
      { id: 'dolphin-2', x: -54, z: 30 },
      { id: 'dolphin-3', x: -36, z: 12 },
      { id: 'dolphin-4', x: -44, z: -6 },
      { id: 'dolphin-5', x: -28, z: -14 },
    ];
    this._deferredSpawns.push(() => {
      for (const d of dolphinCoords) {
        if (this._getActiveCreatureCount() >= 36) break;
        if (this.dolphins.some((x) => x.id === d.id)) continue;
        if (this.world.getBlock(d.x, SEA_LEVEL - 1, d.z) === BLOCKS.WATER) {
          this.dolphins.push(new DolphinMob(d.id, d.x + 0.5, d.z + 0.5, this.scene));
        }
      }
      if (this.dolphins.length === 0 && this._getActiveCreatureCount() < 36) {
        this.dolphins.push(new DolphinMob('dolphin-fallback', -46.5, 20.5, this.scene));
      }
    });

    this._deferredSpawns.push(() => {
      this.pollinators.spawnAll(this.world, this.scene);
    });
  }

  private _initDroneMesh(): void {
    this.droneMesh = new THREE.Group();
    const bodyMat = AssetCache.getStandardMat('#0f172a', { roughness: 0.35, metalness: 0.6 });
    const accentMat = AssetCache.getStandardMat('#38bdf8', {
      roughness: 0.3,
      metalness: 0.4,
      emissive: '#0284c7',
      emissiveIntensity: 0.4,
    });
    const rotorMat = AssetCache.getBasicMat('#e2e8f0');

    const chassis = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.14, 0.42), bodyMat);
    const camPod = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.12, 0.14), accentMat);
    camPod.position.set(0, -0.05, -0.22);
    const topBeacon = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.06, 0.1), accentMat);
    topBeacon.position.set(0, 0.09, 0);
    this.droneMesh.add(chassis, camPod, topBeacon);

    const armGeo = AssetCache.getBoxGeo(0.14, 0.05, 0.14);
    const rotorGeo = AssetCache.getBoxGeo(0.34, 0.02, 0.05);
    const armOffsets: Array<[number, number]> = [
      [-0.28, -0.28],
      [0.28, -0.28],
      [-0.28, 0.28],
      [0.28, 0.28],
    ];
    for (const [ax, az] of armOffsets) {
      const arm = new THREE.Mesh(armGeo, bodyMat);
      arm.position.set(ax * 0.72, 0.01, az * 0.72);
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.set(ax, 0.07, az);
      this.droneMesh.add(arm, rotor);
      this.droneRotors.push(rotor);
    }

    this.droneMesh.visible = false;
    this.scene.add(this.droneMesh);
  }

  private _initTreasureBeacon(): void {
    this.treasureBeaconGroup = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.16, 0.34, 34, 8, 1, true);
    this.treasureBeaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.treasureBeaconBeamMesh = new THREE.Mesh(beamGeo, this.treasureBeaconBeamMat);
    this.treasureBeaconBeamMesh.position.y = 17.2;
    this.treasureBeaconGroup.add(this.treasureBeaconBeamMesh);

    const crystalGeo = new THREE.OctahedronGeometry(0.48, 0);
    this.treasureCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.4,
    });
    this.treasureCrystalMesh = new THREE.Mesh(crystalGeo, this.treasureCrystalMat);
    this.treasureCrystalMesh.position.y = 2.0;
    this.treasureBeaconGroup.add(this.treasureCrystalMesh);

    this.treasureBeaconGroup.visible = false;
    this.scene.add(this.treasureBeaconGroup);
  }

  private _syncTreasureBeacon(): void {
    if (!this.treasureBeaconGroup) return;
    if (!this.activeTreasureHunt) {
      this.treasureBeaconGroup.visible = false;
      return;
    }
    this.treasureBeaconGroup.position.set(
      this.activeTreasureHunt.x + 0.5,
      this.activeTreasureHunt.y + 0.5,
      this.activeTreasureHunt.z + 0.5
    );
    this.treasureBeaconGroup.visible = true;
  }

  private _loadRoomFeatures(roomKey: string): void {
    this.lastLoadedRoomId = roomKey;
    this.furnaces.clear();
    this.exploredCells.clear();
    this.discoveredPois.clear();
    this.playerPlacedChests.clear();
    this.brokenWorldChests.clear();
    this.treasureChests.clear();
    this.activeTreasureHunt = null;
    this.totalGameDays = 0;
    this.homeMarkers = [];
    this.health = 100;
    this.energy = 100;

    if (typeof window !== 'undefined') {
      try {
        const rawStats = localStorage.getItem(`voxel_stats_${roomKey}`);
        if (rawStats) {
          const parsed = JSON.parse(rawStats) as { health?: number; energy?: number };
          if (typeof parsed.health === 'number') this.health = Math.max(10, Math.min(100, parsed.health));
          if (typeof parsed.energy === 'number') this.energy = Math.max(0, Math.min(100, parsed.energy));
        }

        const rawDay = localStorage.getItem(`voxel_gameday_${roomKey}`);
        if (rawDay) {
          const parsedDay = Number(rawDay);
          if (Number.isFinite(parsedDay) && parsedDay >= 0) {
            this.totalGameDays = Math.floor(parsedDay);
          }
        }

        const rawPlayerChests = localStorage.getItem(`voxel_player_chests_${roomKey}`);
        if (rawPlayerChests) {
          const parsed = JSON.parse(rawPlayerChests) as string[];
          if (Array.isArray(parsed)) {
            for (const c of parsed) this.playerPlacedChests.add(c);
          }
        }

        const rawBrokenChests = localStorage.getItem(`voxel_broken_world_chests_${roomKey}`);
        if (rawBrokenChests) {
          const parsed = JSON.parse(rawBrokenChests) as string[];
          if (Array.isArray(parsed)) {
            for (const c of parsed) this.brokenWorldChests.add(c);
          }
        }

        const rawTreasure = localStorage.getItem(`voxel_treasure_chests_${roomKey}`);
        if (rawTreasure) {
          const parsed = JSON.parse(rawTreasure) as Record<string, TreasureChestRecord>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, rec] of Object.entries(parsed)) {
              if (rec && typeof rec.openedAtMs === 'number' && typeof rec.openedAtGameDay === 'number') {
                this.treasureChests.set(k, rec);
              }
            }
          }
        }

        const rawFurnaces = localStorage.getItem(`voxel_furnaces_${roomKey}`);
        if (rawFurnaces) {
          const parsed = JSON.parse(rawFurnaces) as Record<string, FurnaceState>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, f] of Object.entries(parsed)) {
              if (f && typeof f.x === 'number') this.furnaces.set(k, f);
            }
          }
        }

        const rawHomes = localStorage.getItem(`voxel_homes_${roomKey}`);
        if (rawHomes) {
          const parsed = JSON.parse(rawHomes) as HomeMarker[];
          if (Array.isArray(parsed)) {
            this.homeMarkers = parsed.filter((m) => m && typeof m.x === 'number' && typeof m.z === 'number');
          }
        }
        if (this.homeMarkers.length === 0) {
          this.homeMarkers = [
            { id: 'home-bobos', name: "Baboş'un Odası", x: -24, y: 25, z: 1 },
            { id: 'home-pelin', name: "Pelin'in Evi", x: 11, y: 20, z: -21 },
            { id: 'home-can', name: "Can'ın Evi", x: 9, y: 20, z: 42 },
            { id: 'home-mert', name: "Mert'in Evi", x: 47, y: 20, z: 0 },
            { id: 'home-elanur', name: "Elanur'un Odası", x: 7, y: 27, z: 32 },
            { id: 'home-bday', name: 'Ezgi Doğum Günü Meydanı', x: -2, y: 20, z: 21 },
          ];
        }

        const rawExplored = localStorage.getItem(`voxel_explored_${roomKey}`);
        if (rawExplored) {
          const parsed = JSON.parse(rawExplored) as string[];
          if (Array.isArray(parsed)) {
            for (const cell of parsed) this.exploredCells.add(cell);
          }
        }

        const rawPois = localStorage.getItem(`voxel_pois_${roomKey}`);
        if (rawPois) {
          const parsed = JSON.parse(rawPois) as string[];
          if (Array.isArray(parsed)) {
            for (const p of parsed) this.discoveredPois.add(p);
          }
        }

        const rawHunt = localStorage.getItem(`voxel_treasure_hunts_${roomKey}`);
        if (rawHunt) {
          const parsed = JSON.parse(rawHunt) as TreasureHuntRecord;
          if (
            parsed &&
            typeof parsed.x === 'number' &&
            typeof parsed.y === 'number' &&
            typeof parsed.z === 'number'
          ) {
            this.activeTreasureHunt = parsed;
          }
        }
        const rawLockedDoors = localStorage.getItem(`voxel_locked_doors_${roomKey}`);
        if (rawLockedDoors) {
          const parsed = JSON.parse(rawLockedDoors) as string[];
          if (Array.isArray(parsed)) {
            for (const d of parsed) this.lockedDoors.add(d);
          }
        }

        const rawLockedChests = localStorage.getItem(`voxel_locked_chests_${roomKey}`);
        if (rawLockedChests) {
          const parsed = JSON.parse(rawLockedChests) as Record<string, string>;
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (typeof v === 'string') this.lockedChestOwners.set(k, v);
            }
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    if (!this.homeMarkers.some((m) => m.isStarter)) {
      this.homeMarkers.unshift({
        id: 'starter-home',
        name: 'Başlangıç Evim',
        x: 8,
        y: Math.round(this.world.findSurfaceY(8, 9)),
        z: 9,
        isStarter: true,
      });
    }
    this.world.setProtectedHomeCenters(this.homeMarkers);
    this._syncTreasureBeacon();
    this.rivalBots?.setRoomId(roomKey);
    this.rivalBots?.syncTreasureHunt(this.activeTreasureHunt, this._rivalCallbacks);
  }

  private _hasAlarmBellNearStarterHome(): boolean {
    const minY = Math.max(SEA_LEVEL, 15);
    const maxY = Math.min(CHUNK_HEIGHT - 2, 32);
    for (let x = 2; x <= 14; x++) {
      for (let z = 2; z <= 15; z++) {
        for (let y = minY; y <= maxY; y++) {
          if (this.world.getBlock(x, y, z) === BLOCKS.ALARM_BELL) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public toggleDoorLock(x: number, y: number, z: number): boolean {
    for (const struct of HOUSE_STRUCTURES) {
      if (struct.isBot && x >= struct.minX && x <= struct.maxX && z >= struct.minZ && z <= struct.maxZ) {
        this.sound.playToolBlocked();
        this.eventBus.emit('ui:toast', `🛡️ Bu kapı ${struct.ownerName}'e ait!`);
        return false;
      }
    }
    const key = `${x},${y},${z}`;
    const isNowLocked = !this.lockedDoors.has(key);
    if (isNowLocked) {
      this.lockedDoors.add(key);
    } else {
      this.lockedDoors.delete(key);
    }
    this.sound.playDoorLockToggle(isNowLocked);
    this.particles.emitChips(x, y, z, 0, 1, 0, isNowLocked ? '#f59e0b' : '#22c55e', 4);
    this._triggerHeldSwing();
    this._saveRoomFeatures();
    this.eventBus.emit(
      'ui:toast',
      isNowLocked ? '🔒 Kapı kilitlendi! Botlar açamaz.' : '🔓 Kapı kilidi açıldı.'
    );
    return isNowLocked;
  }

  private _saveRoomFeatures(): void {
    if (typeof window === 'undefined' || !this.network) return;
    if (this._roomSaveTimer !== null) return;
    this._roomSaveTimer = window.setTimeout(() => {
      this._roomSaveTimer = null;
      this._writeRoomFeaturesNow();
    }, 3000);
  }

  private _writeRoomFeaturesNow(): void {
    if (typeof window === 'undefined' || !this.network) return;
    const roomKey = this.network.roomId || 'ana-dunya';
    try {
      localStorage.setItem(
        `voxel_stats_${roomKey}`,
        JSON.stringify({ health: Math.round(this.health), energy: Math.round(this.energy) })
      );
      localStorage.setItem(`voxel_gameday_${roomKey}`, String(this.totalGameDays));
      localStorage.setItem(
        `voxel_player_chests_${roomKey}`,
        JSON.stringify(Array.from(this.playerPlacedChests))
      );
      localStorage.setItem(
        `voxel_locked_doors_${roomKey}`,
        JSON.stringify(Array.from(this.lockedDoors))
      );
      localStorage.setItem(
        `voxel_locked_chests_${roomKey}`,
        JSON.stringify(Object.fromEntries(this.lockedChestOwners))
      );
      localStorage.setItem(
        `voxel_broken_world_chests_${roomKey}`,
        JSON.stringify(Array.from(this.brokenWorldChests))
      );
      localStorage.setItem(
        `voxel_treasure_chests_${roomKey}`,
        JSON.stringify(Object.fromEntries(this.treasureChests))
      );
      localStorage.setItem(
        `voxel_furnaces_${roomKey}`,
        JSON.stringify(Object.fromEntries(this.furnaces))
      );
      localStorage.setItem(`voxel_homes_${roomKey}`, JSON.stringify(this.homeMarkers));
      localStorage.setItem(
        `voxel_explored_${roomKey}`,
        JSON.stringify(Array.from(this.exploredCells))
      );
      localStorage.setItem(
        `voxel_pois_${roomKey}`,
        JSON.stringify(Array.from(this.discoveredPois))
      );
      if (this.activeTreasureHunt) {
        localStorage.setItem(
          `voxel_treasure_hunts_${roomKey}`,
          JSON.stringify(this.activeTreasureHunt)
        );
      } else {
        localStorage.removeItem(`voxel_treasure_hunts_${roomKey}`);
      }
    } catch {
      // ignore
    }
  }

  private _savePlayerState(): void {
    if (typeof window === 'undefined' || !this.network) return;
    if (this._playerSaveTimer !== null) return;
    this._playerSaveTimer = window.setTimeout(() => {
      this._playerSaveTimer = null;
      this._writePlayerStateNow();
    }, 3000);
  }

  private _writePlayerStateNow(): void {
    if (typeof window === 'undefined' || !this.network) return;
    const roomKey = this.network.roomId || 'ana-dunya';
    try {
      localStorage.setItem(
        `voxel_player_pos_${roomKey}`,
        JSON.stringify({
          x: Number(this.player.position.x.toFixed(2)),
          y: Number(this.player.position.y.toFixed(2)),
          z: Number(this.player.position.z.toFixed(2)),
          yaw: Number(this.input.yaw.toFixed(3)),
        })
      );
      localStorage.setItem(
        `voxel_hotbar_${roomKey}`,
        JSON.stringify({
          blocks: this.hotbarBlocks,
          selectedSlot: this.selectedSlot,
        })
      );
      localStorage.setItem(
        `voxel_time_${roomKey}`,
        JSON.stringify({
          timeOfDay: Number(this.timeOfDay.toFixed(4)),
          dayNightAuto: this.dayNightAuto,
        })
      );
      localStorage.setItem(`voxel_bag_${roomKey}`, JSON.stringify(this.playerBag));
    } catch {
      // ignore
    }
  }

  private _flushPendingSaves(): void {
    if (this._playerSaveTimer !== null) {
      window.clearTimeout(this._playerSaveTimer);
      this._playerSaveTimer = null;
    }
    if (this._roomSaveTimer !== null) {
      window.clearTimeout(this._roomSaveTimer);
      this._roomSaveTimer = null;
    }
    this.world.saveOverridesNow();
    this.vehicleSystem.saveLocal();
    this._writePlayerStateNow();
    this._writeRoomFeaturesNow();
  }

  getBagSnapshot(): Record<number, number> {
    return { ...this.playerBag };
  }

  private _emitBag(): void {
    this._savePlayerState();
    this.eventBus.emit('bag:updated', { ...this.playerBag });
  }

  addBagItem(itemId: number, count: number): void {
    if (count <= 0) return;
    this.playerBag[itemId] = (this.playerBag[itemId] ?? 0) + count;
    this._emitBag();
  }

  consumeBagItem(itemId: number, count: number): boolean {
    if (this.gameMode === 'creative') {
      return true;
    }
    const cur = this.playerBag[itemId] ?? 0;
    if (cur < count) return false;
    this.playerBag[itemId] = cur - count;
    this._emitBag();
    return true;
  }

  public spawnInsidePrivateHouse(playerName: string): void {
    const name = (playerName || '').toLowerCase();
    let spawnX = -21.0;
    let spawnY = 20.1;
    let spawnZ = 2.5;
    let spawnYaw = Math.PI * 0.5;

    if (name.includes('babo')) {
      // Baboş'un Odası / Starter House
      spawnX = 8.5;
      spawnY = 20.1;
      spawnZ = 8.0;
      spawnYaw = Math.PI;
      // Close starter house door at (8, 20, 5) if open
      if (this.world.getBlock(8, 20, 5) === BLOCKS.DOOR_OPEN) {
        this.world.setBlock(8, 20, 5, BLOCKS.DOOR_CLOSED, false, true);
      }
    } else if (name.includes('ela')) {
      // Ela'nın Odası (Elanur'un Odası)
      spawnX = 7.0;
      spawnY = 27.1;
      spawnZ = 29.5;
      spawnYaw = 0;
      // Close doors around Ela's room if open
      for (let z = 26; z <= 31; z++) {
        for (let x = 11; x <= 14; x++) {
          for (let y = 23; y <= 25; y++) {
            const b = this.world.getBlock(x, y, z);
            if (b === BLOCKS.DOOR_OPEN) {
              this.world.setBlock(x, y, z, BLOCKS.DOOR_CLOSED, false, true);
            }
          }
        }
      }
    } else {
      // Ezgi Ada's Luxury Villa (Kat 1 İç Mekan Salon)
      spawnX = -21.0;
      spawnY = 20.1;
      spawnZ = 2.5;
      spawnYaw = Math.PI * 0.5;
      // Close front doors if open
      if (this.world.getBlock(-18, 20, 2) === BLOCKS.DOOR_OPEN) {
        this.world.setBlock(-18, 20, 2, BLOCKS.DOOR_CLOSED, false, true);
      }
      if (this.world.getBlock(-18, 20, 3) === BLOCKS.DOOR_OPEN) {
        this.world.setBlock(-18, 20, 3, BLOCKS.DOOR_CLOSED, false, true);
      }
    }

    this.world.updateChunksAround(spawnX, spawnZ, 'core');
    this.player.position.set(spawnX, spawnY, spawnZ);
    this.player.velocity.set(0, 0, 0);
    this.input.yaw = spawnYaw;
    this.footstepPrevX = spawnX;
    this.footstepPrevZ = spawnZ;
    this._lastSavedPosX = spawnX;
    this._lastSavedPosY = spawnY;
    this._lastSavedPosZ = spawnZ;
    this._savePlayerState();
    this._revealFogAround(spawnX, spawnZ, 24, true);
  }

  requestTrade(trade: VillagerTrade): boolean {
    const curCost = this.playerBag[trade.costItemId] ?? 0;
    if (curCost < trade.costCount) {
      const costName = BLOCK_META[trade.costItemId]?.name ?? 'Eşya';
      this.eventBus.emit('ui:toast', `Yeterli ${costName} yok (${curCost}/${trade.costCount})`);
      return false;
    }

    if (this._shouldTriggerMagicKey('trade')) {
      const rewardName = BLOCK_META[trade.rewardItemId]?.name ?? 'Ödül';
      this._triggerMagicKey('trade', `${rewardName} Takası`, 'Köylü ile takası tamamlamak için soruyu çöz!', null, () => {
        this.executeTrade(trade);
      });
      return true;
    }

    return this.executeTrade(trade);
  }

  executeTrade(trade: VillagerTrade): boolean {
    const curCost = this.playerBag[trade.costItemId] ?? 0;
    if (curCost < trade.costCount) {
      const costName = BLOCK_META[trade.costItemId]?.name ?? 'Eşya';
      this.eventBus.emit('ui:toast', `Yeterli ${costName} yok (${curCost}/${trade.costCount})`);
      return false;
    }

    this.playerBag[trade.costItemId] = curCost - trade.costCount;
    this.playerBag[trade.rewardItemId] = (this.playerBag[trade.rewardItemId] ?? 0) + trade.rewardCount;

    // Equip newly traded tools/weapons automatically on hotbar if not already present
    const rewardMeta = BLOCK_META[trade.rewardItemId];
    if (rewardMeta?.isTool || rewardMeta?.isWeapon) {
      if (!this.hotbarBlocks.includes(trade.rewardItemId)) {
        let targetSlot = this.selectedSlot;
        if (trade.rewardItemId === BLOCKS.HOE_DIAMOND) {
          const ironHoeIdx = this.hotbarBlocks.indexOf(BLOCKS.HOE_IRON);
          if (ironHoeIdx >= 0) targetSlot = ironHoeIdx;
        }
        this.setHotbarSlotBlock(targetSlot, trade.rewardItemId);
        this.selectHotbar(targetSlot);
      }
    }

    this._emitBag();
    this.sound.playTradeSuccess();
    const rewardName = rewardMeta?.name ?? 'Ödül';
    this.eventBus.emit('ui:toast', `Takas tamamlandı: +${trade.rewardCount} ${rewardName}`);

    if (
      this.lastInteractedVillagerProfession === 'fisherman' ||
      this.lastInteractedVillagerProfession === 'harbor_merchant'
    ) {
      const res = advanceCityQuest('trade_harbor_fisherman', 1);
      this.eventBus.emit('cityQuests:updated', res.state);
      if (res.justCompleted) {
        this.sound.playDiscovery();
        this.eventBus.emit('ui:toast', '🎉 Görev Tamamlandı: Liman Balıkçısıyla Takas Yap! Ödülünü Görevler sekmesinden giyebilirsin!');
      }
    }
    return true;
  }

  craftItem(recipeId: string): boolean {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;

    for (const ing of recipe.ingredients) {
      const have = this.playerBag[ing.itemId] ?? 0;
      if (have < ing.count) {
        const name = BLOCK_META[ing.itemId]?.name ?? 'Malzeme';
        this.sound.playToolBlocked();
        this.eventBus.emit('ui:toast', `Yeterli ${name} yok (${have}/${ing.count})`);
        return false;
      }
    }

    for (const ing of recipe.ingredients) {
      this.playerBag[ing.itemId] = (this.playerBag[ing.itemId] ?? 0) - ing.count;
    }
    this.playerBag[recipe.outputId] = (this.playerBag[recipe.outputId] ?? 0) + recipe.outputCount;

    const outMeta = BLOCK_META[recipe.outputId];
    if ((outMeta?.isTool || outMeta?.isWeapon) && !this.hotbarBlocks.includes(recipe.outputId)) {
      let targetSlot = this.selectedSlot;
      if (outMeta.isTool === 'pickaxe') {
        const oldPick = this.hotbarBlocks.findIndex((id) => BLOCK_META[id]?.isTool === 'pickaxe');
        if (oldPick >= 0) targetSlot = oldPick;
      } else if (outMeta.isTool === 'hoe') {
        const oldHoe = this.hotbarBlocks.findIndex((id) => BLOCK_META[id]?.isTool === 'hoe');
        if (oldHoe >= 0) targetSlot = oldHoe;
      }
      this.setHotbarSlotBlock(targetSlot, recipe.outputId);
      this.selectHotbar(targetSlot);
    } else if (PROGRESSION_ITEM_IDS.has(recipe.outputId) && !this.hotbarBlocks.includes(recipe.outputId)) {
      const emptyOrUtilityIdx = this.hotbarBlocks.findIndex((id) => !PROGRESSION_ITEM_IDS.has(id) && id !== BLOCKS.SIGN);
      if (emptyOrUtilityIdx >= 0 && recipe.outputCount === 1 && outMeta?.placeable === false) {
        this.setHotbarSlotBlock(emptyOrUtilityIdx, recipe.outputId);
      }
    }

    this._emitBag();
    this.sound.playTradeSuccess();
    this.eventBus.emit('ui:toast', `Üretildi: +${recipe.outputCount} ${outMeta?.name ?? 'Eşya'}!`);
    return true;
  }

  private _shouldTriggerMagicKey(triggerType: EducationTriggerType): boolean {
    const p = loadDailyQuestProgress();
    if (isDailyGoalComplete(p)) return false;
    if (triggerType === 'drone' && p.droneUnlocked) return false;
    return true;
  }

  private _pickSubjectForTrigger(triggerType: EducationTriggerType): 'ENGLISH' | 'MATH' {
    const p = loadDailyQuestProgress();
    if (p.englishDone >= DAILY_ENGLISH_GOAL && p.mathDone < DAILY_MATH_GOAL) return 'MATH';
    if (p.mathDone >= DAILY_MATH_GOAL && p.englishDone < DAILY_ENGLISH_GOAL) return 'ENGLISH';
    const engRatio = p.englishDone / DAILY_ENGLISH_GOAL;
    const mathRatio = p.mathDone / DAILY_MATH_GOAL;
    if (engRatio + 0.05 < mathRatio) return 'ENGLISH';
    if (mathRatio + 0.05 < engRatio) return 'MATH';
    return triggerType === 'ore' || triggerType === 'drone' || triggerType === 'gate'
      ? 'MATH'
      : 'ENGLISH';
  }

  private _triggerMagicKey(
    triggerType: EducationTriggerType,
    actionLabel: string,
    subtitle: string,
    coords: { x: number; y: number; z: number } | null,
    onUnlock: () => void
  ): void {
    const subject = this._pickSubjectForTrigger(triggerType);
    const subjectText = subject === 'ENGLISH' ? 'İngilizce' : 'Matematik';
    this.education.triggerGate(subject, coords, {
      triggerType,
      title: `Sihirli Anahtar · ${subjectText}`,
      subtitle: `${actionLabel} · ${subtitle}`,
      onUnlock,
    });
  }

  getTimeLabel(t = this.timeOfDay): string {
    if (t >= 0.2 && t < 0.32) return 'Şafak';
    if (t >= 0.32 && t < 0.68) return 'Gündüz';
    if (t >= 0.68 && t < 0.8) return 'Gün Batımı';
    return 'Gece';
  }

  setTimeOfDay(t: number): void {
    this.timeOfDay = ((t % 1) + 1) % 1;
    this._updateDayNightCycle(0);
    this._savePlayerState();
  }

  setDayNightAuto(auto: boolean): void {
    this.dayNightAuto = auto;
    this._savePlayerState();
  }

  toggleCameraMode(): void {
    this.autoThirdPersonForMermaid = false;
    this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
    this._syncViewModeVisibility();
    this.eventBus.emit(
      'ui:toast',
      this.cameraMode === 'third' ? '3. Şahıs Kamera Açık (V)' : '1. Şahıs Kamera Açık (V)'
    );
  }

  private _syncViewModeVisibility(): void {
    const forceExtForRide =
      this.activeCustomRide?.kind === 'boat' ||
      this.activeCustomRide?.kind === 'ferris' ||
      this.activeCustomRide?.kind === 'carousel';
    const extCam =
      this.cameraMode === 'third' ||
      this.droneActive ||
      forceExtForRide ||
      Boolean(this.activeTelescope);
    this.player.externalCameraControl = extCam;
    this.player.freezeMovement =
      this.droneActive || Boolean(this.activeCustomRide) || Boolean(this.activeTelescope);
    this.localAvatar.root.visible = extCam && !this.activeTelescope;
    this.heldPivot.visible = !extCam && !this.activeCustomRide && !this.activeTelescope;
  }

  public exitTelescopeView(silent = false): void {
    if (!this.activeTelescope) return;
    this.activeTelescope = null;
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
    this._syncViewModeVisibility();
    if (!silent) {
      this.sound.playPlace(false);
      this.eventBus.emit('ui:toast', 'Dürbün görünümünden çıkıldı.');
    }
  }

  private _isEzgiAdaLocal(): boolean {
    const name = (this.network?.playerName || 'Ezgi Ada').toLowerCase();
    return name.includes('ezgi');
  }

  syncLocalProfile(): void {
    this.localAvatar.updateProfile(
      this.network.playerName,
      this.network.playerColor,
      this.network.appearance
    );
    const shouldOwnBudgie = this._isEzgiAdaLocal();
    if (shouldOwnBudgie && !this.budgie) {
      this.budgie = new VoxelBudgie(this.scene, false);
      this.budgie.state = 'scouting';
    } else if (!shouldOwnBudgie && this.budgie) {
      this.budgie.dispose(this.scene);
      this.budgie = null;
    }
  }

  setOutfit(outfitId: OutfitId): void {
    const nextApp = { ...this.network.appearance, outfitId };
    this.network.updateProfile(this.network.playerName, nextApp);
    this.syncLocalProfile();
    const def = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    this.sound.playTradeSuccess();
    this.eventBus.emit('ui:toast', `${def?.name ?? 'Kıyafet'} giyildi!`);
  }

  eatFoodItem(itemId: number, fromBag = true): boolean {
    if (itemId === BLOCKS.DRONE_ITEM) {
      this.toggleDroneMode();
      return true;
    }
    const food = FOOD_META[itemId];
    if (!food) return false;
    if (fromBag && this.gameMode !== 'creative' && !this.consumeBagItem(itemId, 1)) {
      this.eventBus.emit('ui:toast', `Çantanda ${BLOCK_META[itemId]?.name ?? 'yiyecek'} yok!`);
      return false;
    }
    this.health = Math.min(100, this.health + food.health);
    this.energy = Math.min(100, this.energy + food.energy);
    this.heldEatTimer = 0.58;
    this.localAvatar?.triggerSwing();
    this.sound.playEatCrunch(isDrinkFoodId(itemId));
    const p = this.player.position;
    this.particles.emitHearts(p.x, p.y + 1.28, p.z, 8);
    this._saveRoomFeatures();
    const name = BLOCK_META[itemId]?.name ?? 'Yiyecek';
    this.eventBus.emit('ui:toast', `❤️ ${name} ${isDrinkFoodId(itemId) ? 'içildi' : 'yendi'} (+${food.health} Can, +${food.energy} Enerji)`);
    return true;
  }

  wakeUpMorning(): void {
    this.setTimeOfDay(0.28);
    this.energy = 100;
    this.health = Math.min(100, this.health + 25);
    this.player.pose = 'stand';
    this._saveRoomFeatures();
    this.sound.playTradeSuccess();
    this.eventBus.emit('ui:toast', 'Günaydın! Sabaha uyanıldı, enerji tamamen doldu');
  }

  requestWakeUpMorning(): void {
    if (this.network.connected) {
      this.network.requestSleep();
    } else {
      this.wakeUpMorning();
    }
  }

  emptyBathtub(): void {
    const px = Math.floor(this.player.position.x);
    const py = Math.floor(this.player.position.y);
    const pz = Math.floor(this.player.position.z);
    let emptied = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (this.world.getBlock(px + dx, py + dy, pz + dz) === BLOCKS.BATHTUB_FULL) {
            this.world.setBlock(px + dx, py + dy, pz + dz, BLOCKS.BATHTUB, false, true);
            emptied = true;
          }
        }
      }
    }
    this.player.pose = 'stand';
    if (emptied) {
      this.sound.playPlace(true);
      this.eventBus.emit('ui:toast', 'Küvet boşaltıldı');
    }
  }

  private _isNearFullBathtub(): boolean {
    if (this.player.pose === 'bath') return true;
    const px = Math.floor(this.player.position.x);
    const py = Math.floor(this.player.position.y);
    const pz = Math.floor(this.player.position.z);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (this.world.getBlock(px + dx, py + dy, pz + dz) === BLOCKS.BATHTUB_FULL) {
            return true;
          }
        }
      }
    }
    return false;
  }

  openContainerDirect(x: number, y: number, z: number, blockId: number, title: string): void {
    const key = `${x},${y},${z}`;
    const payload: ContainerModalPayload = {
      key,
      blockId,
      title,
      x,
      y,
      z,
      items: this.network.getContainerItems(key, blockId),
    };
    this.eventBus.emit('container:open', payload);
  }

  saveSignText(x: number, y: number, z: number, text: string): void {
    this.world.setSignText(x, y, z, text);
    this._refreshSignSprites();
    this.sound.playPlace(false);
    this.eventBus.emit('ui:toast', text.trim() ? 'Tabela yazısı kaydedildi' : 'Tabela temizlendi');
  }

  takePhotoSnapshot(): string | null {
    if (this.destroyed || !this.renderer || !this.canvas) return null;
    const prevHeld = this.heldPivot.visible;
    const prevHighlight = this.highlightBox.visible;
    const prevPlacement = this.placementBox.visible;
    const prevCrack = this.crackMesh.visible;
    let dataUrl = '';
    try {
      this.heldPivot.visible = false;
      this.highlightBox.visible = false;
      this.placementBox.visible = false;
      this.crackMesh.visible = false;
      this.renderer.render(this.scene, this.camera);
      dataUrl = this.canvas.toDataURL('image/jpeg', 0.6);
    } catch {
      return null;
    } finally {
      this.heldPivot.visible = prevHeld;
      this.highlightBox.visible = prevHighlight;
      this.placementBox.visible = prevPlacement;
      this.crackMesh.visible = prevCrack;
    }
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
    saveGalleryPhoto(dataUrl);
    this._triggerHeldSwing();
    this.sound.playCameraShutter();
    this.eventBus.emit('gallery:updated');
    this.eventBus.emit('ui:toast', 'Fotoğraf çekildi ve galeriye kaydedildi!');
    return dataUrl;
  }

  saveFramePhoto(x: number, y: number, z: number, dataUrl: string): void {
    this.world.setFramePhoto(x, y, z, dataUrl);
    this._refreshMediaOverlays();
    this.sound.playPlace(false);
    this.eventBus.emit('ui:toast', dataUrl ? 'Fotoğraf çerçeveye yerleştirildi!' : 'Çerçeve temizlendi');
  }

  saveEaselDrawing(x: number, y: number, z: number, dataUrl: string): void {
    this.world.setEaselDrawing(x, y, z, dataUrl);
    this._refreshMediaOverlays();
    this.sound.playPlace(false);
    this.eventBus.emit('ui:toast', dataUrl ? 'Resim şövaleye kaydedildi!' : 'Tuval temizlendi');
  }

  powerOffTv(x: number, y: number, z: number): void {
    if (this.world.getBlock(x, y, z) === BLOCKS.TV_ON) {
      this.world.setBlock(x, y, z, BLOCKS.TV, false, true);
      this.sound.playDoorToggle(false);
    }
  }

  addHomeMarker(name: string, x?: number, y?: number, z?: number): void {
    const clean = name.trim().slice(0, 24) || `Evim ${this.homeMarkers.length + 1}`;
    const mx = Math.round(x ?? this.player.position.x);
    const my = Math.round(y ?? this.player.position.y);
    const mz = Math.round(z ?? this.player.position.z);
    this.homeMarkers.push({
      id: `home-${Date.now()}`,
      name: clean,
      x: mx,
      y: my,
      z: mz,
    });
    this.world.setProtectedHomeCenters(this.homeMarkers);
    this._saveRoomFeatures();
    this.sound.playDiscovery();
    this.eventBus.emit('ui:toast', `Ev işaretlendi: ${clean}`);
  }

  removeHomeMarker(id: string): void {
    this.homeMarkers = this.homeMarkers.filter((m) => m.id !== id || m.isStarter);
    this.world.setProtectedHomeCenters(this.homeMarkers);
    this._saveRoomFeatures();
  }

  private _launchDroneNow(): void {
    this.dismountCustomRide(true);
    if (this.player.pose !== 'stand') {
      this.player.pose = 'stand';
    }
    this.mountedUnicorn = false;
    this.droneActive = true;
    this.dronePos.set(
      this.player.position.x,
      this.player.position.y + 2.2,
      this.player.position.z
    );
    this.droneMesh.position.copy(this.dronePos);
    this.droneMesh.visible = true;
    this._syncViewModeVisibility();
    this.network.emitDroneState(true, this.dronePos.x, this.dronePos.y, this.dronePos.z, this.input.yaw);
    this.sound.playDiscovery();
    this.eventBus.emit('ui:toast', 'Keşif Dronu havalandı! (WASD/Joystick + Yüksel/Alçal)');
  }

  toggleDroneMode(): void {
    if (this.droneActive) {
      this.droneActive = false;
      this.droneVertInput = 0;
      this.droneMesh.visible = false;
      this._syncViewModeVisibility();
      this.network.emitDroneState(false, this.dronePos.x, this.dronePos.y, this.dronePos.z, this.input.yaw);
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Dron geri çağrıldı');
    } else {
      if (this._shouldTriggerMagicKey('drone')) {
        this._triggerMagicKey('drone', 'Keşif Dronu', 'Dronu ilk kez havalandırmak için kilidi aç!', null, () => {
          const p = loadDailyQuestProgress();
          p.droneUnlocked = true;
          saveDailyQuestProgress(p);
          this.eventBus.emit('quest:progressUpdated');
          this._launchDroneNow();
        });
        return;
      }
      this._launchDroneNow();
    }
  }

  setDroneVerticalInput(dir: number): void {
    this.droneVertInput = dir;
  }

  private _getActiveCreatureCount(): number {
    return (
      this.animals.length +
      this.fishes.length +
      this.pets.length +
      this.dinosaurs.length +
      this.dolphins.length
    );
  }

  private _grantModStarters(entries: Array<[number, number]>): boolean {
    let changed = false;
    for (const [id, qty] of entries) {
      if ((this.playerBag[id] ?? 0) <= 0) {
        this.playerBag[id] = qty;
        changed = true;
      }
    }
    return changed;
  }

  applyEnabledMods(mods: EnabledMods, silent = false, deferInitialCreatures = false): void {
    this.enabledMods = { ...mods };
    saveEnabledMods(this.enabledMods);

    const MAX_ACTIVE_CREATURES = 36;
    let bagChanged = false;

    if (this.enabledMods.pets) {
      if (this.pets.length === 0) {
        const px = this.player.position.x;
        const pz = this.player.position.z;
        const defs: Array<{ id: string; species: 'cat' | 'dog' | 'unicorn'; dx: number; dz: number }> = [
          { id: 'pet-cat', species: 'cat', dx: -2, dz: 2 },
          { id: 'pet-dog', species: 'dog', dx: 2, dz: 2 },
          { id: 'pet-unicorn', species: 'unicorn', dx: 3.2, dz: -1.5 },
        ];
        defs.forEach((d, idx) => {
          const spawnPet = () => {
            if (!this.enabledMods.pets || this._getActiveCreatureCount() >= MAX_ACTIVE_CREATURES) return;
            if (this.pets.some((p) => p.id === d.id)) return;
            this.pets.push(new PetCompanion(d.id, d.species, px + d.dx, pz + d.dz, this.world, this.scene));
          };
          if (deferInitialCreatures) {
            this._deferredSpawns.push(spawnPet);
          } else {
            spawnPet();
          }
        });
      }
    } else {
      this.mountedUnicorn = false;
      for (const pet of this.pets) {
        pet.dispose(this.scene);
      }
      this.pets = [];
    }

    if (this.enabledMods.dinosaurs) {
      if (this.dinosaurs.length === 0) {
        const dinoDefs: Array<{ id: string; species: 'brachiosaurus' | 'triceratops'; x: number; z: number }> = [
          { id: 'dino-brach-1', species: 'brachiosaurus', x: -22, z: 60 },
          { id: 'dino-tri-1', species: 'triceratops', x: -54, z: -24 },
          { id: 'dino-brach-2', species: 'brachiosaurus', x: 54, z: 48 },
          { id: 'dino-tri-2', species: 'triceratops', x: 24, z: -52 },
        ];
        for (const d of dinoDefs) {
          const spawnDino = () => {
            if (!this.enabledMods.dinosaurs || this._getActiveCreatureCount() >= MAX_ACTIVE_CREATURES) return;
            if (this.dinosaurs.some((x) => x.id === d.id)) return;
            this.dinosaurs.push(new DinosaurMob(d.id, d.species, d.x, d.z, this.world, this.scene));
          };
          if (deferInitialCreatures) {
            this._deferredSpawns.push(spawnDino);
          } else {
            spawnDino();
          }
        }
      }
    } else {
      this.mountedDinoId = null;
      for (const dino of this.dinosaurs) {
        dino.dispose(this.scene);
      }
      this.dinosaurs = [];
    }

    if (this.enabledMods.underwater_mermaid) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.SEA_LANTERN, 6],
          [BLOCKS.SEAGRASS, 8],
          [BLOCKS.CORAL_RED, 6],
          [BLOCKS.CORAL_PURPLE, 6],
          [BLOCKS.CORAL_YELLOW, 6],
          [BLOCKS.CORAL_PINK, 8],
          [BLOCKS.CORAL_BLUE, 8],
        ]) || bagChanged;
    }

    if (this.enabledMods.kuromi_decor) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.HEART_BED, 1],
          [BLOCKS.STAR_LAMP, 2],
          [BLOCKS.GIANT_PLUSH, 1],
          [BLOCKS.CAKE_STAND, 1],
          [BLOCKS.MUSIC_BOX, 1],
        ]) || bagChanged;
    }

    if (this.enabledMods.magic_items) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.JUMP_POTION, 2],
          [BLOCKS.SPEED_POTION, 2],
          [BLOCKS.HOME_TELEPORT_STONE, 1],
        ]) || bagChanged;
    }

    if (this.enabledMods.space_rocket) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.SPACE_ROCKET_ITEM, 1],
          [BLOCKS.ASTRONAUT_HELMET, 1],
          [BLOCKS.STAR_BLOCK, 16],
        ]) || bagChanged;
    } else {
      if (this.mountedVehicleId) {
        const mv = this.vehicleSystem.vehicles.get(this.mountedVehicleId);
        if (mv?.type === 'rocket') this.dismountVehicle(true);
      }
      this.rocketFlying = false;
      this.astronautHelmetOn = false;
    }

    if (this.enabledMods.super_vehicles) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.MINI_RACE_CAR, 1],
          [BLOCKS.HOVERBOARD, 1],
        ]) || bagChanged;
    } else {
      if (this.mountedVehicleId) {
        const mv = this.vehicleSystem.vehicles.get(this.mountedVehicleId);
        if (mv && mv.type !== 'rocket' && mv.type !== 'minecart') this.dismountVehicle(true);
      }
      const curMounted = this.mountedVehicleId ? this.vehicleSystem.vehicles.get(this.mountedVehicleId) : null;
      if (!curMounted || curMounted.type !== 'minecart') {
        this.activeVehicle = 'none';
      }
    }

    if (this.enabledMods.castle_kingdom) {
      bagChanged =
        this._grantModStarters([
          [BLOCKS.CASTLE_BATTLEMENT, 16],
          [BLOCKS.ROYAL_THRONE, 1],
          [BLOCKS.CASTLE_FLAG, 4],
          [BLOCKS.DRAWBRIDGE, 4],
          [BLOCKS.ROYAL_CHANDELIER, 2],
        ]) || bagChanged;
    }

    if (bagChanged) {
      this._emitBag();
    }

    if (!silent) {
      this.sound.playDiscovery();
      this.eventBus.emit('ui:toast', 'Mod paketleri dünyaya uygulandı!');
    }
  }

  dismountUnicorn(): void {
    if (!this.mountedUnicorn) return;
    this.mountedUnicorn = false;
    this.sound.playDoorToggle(false);
    this.eventBus.emit('ui:toast', 'Unicorn üzerinden indin');
  }

  mountNearestUnicorn(): boolean {
    if (!this.enabledMods.pets || this.droneActive) return false;
    const unicorn = this.pets.find((p) => p.species === 'unicorn');
    if (!unicorn) return false;
    const d = Math.hypot(
      unicorn.position.x - this.player.position.x,
      unicorn.position.z - this.player.position.z
    );
    if (d > 4.2) return false;
    this.dismountVehicle(true);
    this.dismountDino(true);
    if (this.player.pose !== 'stand') this.player.pose = 'stand';
    this.mountedUnicorn = true;
    this.sound.playUnicornNeigh();
    this.particles.emitHearts(unicorn.position.x, unicorn.position.y + 1.3, unicorn.position.z, 8);
    this.eventBus.emit('ui:toast', 'Sihirli Unicorn sırtına bindin! Çok hızlı gidiyorsun!');
    return true;
  }

  mountDino(dino: DinosaurMob): boolean {
    if (!this.enabledMods.dinosaurs || this.droneActive) return false;
    this.dismountVehicle(true);
    this.mountedUnicorn = false;
    this.parachuteActive = false;
    if (this.player.pose !== 'stand') this.player.pose = 'stand';
    this.mountedDinoId = dino.id;
    this.player.position.set(dino.position.x, dino.position.y, dino.position.z);
    this.sound.playDinoRoar();
    this.particles.emitHearts(dino.position.x, dino.position.y + dino.getCenterHeight() + 0.5, dino.position.z, 8);
    const label = dino.species === 'brachiosaurus' ? 'Uzun Boyunlu Dinozor' : 'Boynuzlu Dinozor';
    this.eventBus.emit('ui:toast', `${label} sırtına bindin!`);
    return true;
  }

  mountNearestDino(): boolean {
    if (!this.enabledMods.dinosaurs || this.droneActive) return false;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    let best: DinosaurMob | null = null;
    let bestDist = 4.6;
    for (const d of this.dinosaurs) {
      const dist = Math.hypot(d.position.x - px, d.position.z - pz);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best ? this.mountDino(best) : false;
  }

  dismountDino(silent = false): void {
    if (!this.mountedDinoId) return;
    this.mountedDinoId = null;
    if (!silent) {
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Dinozordan indin');
    }
  }

  private _ensureCrystalMinecarts(): void {
    const defaults: PlacedVehicleData[] = [
      { id: 'crystal-minecart-1', type: 'minecart', x: 108.5, y: 12.12, z: 80.5, yaw: Math.PI / 2 },
      { id: 'crystal-minecart-2', type: 'minecart', x: 116.5, y: 12.12, z: 104.5, yaw: Math.PI / 2 },
      { id: 'crystal-minecart-3', type: 'minecart', x: 124.5, y: 12.12, z: 128.5, yaw: -Math.PI / 2 },
    ];
    for (const mc of defaults) {
      if (!this.vehicleSystem.vehicles.has(mc.id)) {
        this.vehicleSystem.upsertVehicle(mc, true);
      }
    }
  }

  boardVehicle(v: PlacedVehicleEntity): boolean {
    if (this.droneActive) return false;
    if (v.type === 'rocket' && !this.enabledMods.space_rocket) {
      this.eventBus.emit('ui:toast', 'Roket kullanmak için Uzay ve Roket Modunu aç!');
      return false;
    }
    if ((v.type === 'car' || v.type === 'hoverboard') && !this.enabledMods.super_vehicles) {
      this.eventBus.emit('ui:toast', 'Araç sürmek için Süper Araçlar Modunu aç!');
      return false;
    }
    this.mountedUnicorn = false;
    this.mountedDinoId = null;
    this.parachuteActive = false;
    if (this.player.pose !== 'stand') this.player.pose = 'stand';
    this.mountedVehicleId = v.id;
    this.player.position.set(v.position.x, v.position.y, v.position.z);
    this.input.yaw = v.yaw;
    if (v.type === 'rocket') {
      this.activeVehicle = 'none';
      this.rocketFlying = false;
      this.sound.playTradeSuccess();
      this.eventBus.emit('ui:toast', 'Uzay Roketine bindin! Gökyüzüne uçmak için "Fırlat" butonuna bas!');
    } else if (v.type === 'minecart') {
      this.rocketFlying = false;
      this.activeVehicle = 'car';
      this.sound.playVehicleHum();
      this.eventBus.emit('ui:toast', 'Maden Vagonuna bindin! Kristal maden raylarında hızla ilerle!');
      const res = advanceCityQuest('ride_crystal_minecart', 1);
      this.eventBus.emit('cityQuests:updated', res.state);
      if (res.justCompleted) {
        this.sound.playDiscovery();
        this.eventBus.emit('ui:toast', '🎉 Görev Tamamlandı: Kristal Şehri Madeninde Vagonla Gez! Ödülünü Görevler sekmesinden giyebilirsin!');
      }
    } else {
      this.rocketFlying = false;
      this.activeVehicle = v.type === 'hoverboard' ? 'hoverboard' : 'car';
      this.sound.playVehicleHum();
      this.eventBus.emit(
        'ui:toast',
        v.type === 'car' ? 'Mini Yarış Arabasına bindin! Hızla sür!' : 'Uçan Kaykaya bindin! Su üstünde de süzülebilirsin!'
      );
    }
    return true;
  }

  boardNearestVehicle(): boolean {
    if (this.droneActive) return false;
    const nearest = this.vehicleSystem.findNearest(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
      4.5,
      this.mountedVehicleId
    );
    if (!nearest) return false;
    return this.boardVehicle(nearest);
  }

  dismountVehicle(silent = false): void {
    if (!this.mountedVehicleId && this.activeVehicle === 'none' && !this.rocketFlying) return;
    const prevId = this.mountedVehicleId;
    if (prevId) {
      const entity = this.vehicleSystem.vehicles.get(prevId);
      if (entity) {
        if (entity.type === 'rocket') {
          const groundY = this.world.findSurfaceY(entity.position.x, entity.position.z);
          if (entity.position.y > groundY + 1.5) {
            entity.position.y = Math.max(SEA_LEVEL, groundY);
            entity.root.position.copy(entity.position);
          }
        }
        this.vehicleSystem.saveLocal();
        this.network.emitVehicleUpdate({
          id: entity.id,
          type: entity.type,
          x: entity.position.x,
          y: entity.position.y,
          z: entity.position.z,
          yaw: entity.yaw,
          ownerId: entity.ownerId,
        });
      }
    }
    this.mountedVehicleId = null;
    this.activeVehicle = 'none';
    this.rocketFlying = false;
    if (!silent) {
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Araçtan inildi');
    }
  }

  launchMountedRocket(): void {
    if (!this.enabledMods.space_rocket) return;
    if (!this.mountedVehicleId) {
      const nearest = this.vehicleSystem.findNearest(
        this.player.position.x,
        this.player.position.y,
        this.player.position.z,
        5.0
      );
      if (nearest?.type === 'rocket') {
        this.boardVehicle(nearest);
      }
    }
    this.rocketFlying = true;
    this.parachuteActive = false;
    this.player.velocity.y = Math.max(this.player.velocity.y, 7.8);
    this.sound.playRocketBoost();
    this.particles.emitRocketExhaust(this.player.position.x, this.player.position.y + 0.1, this.player.position.z, 16);
    this.eventBus.emit('ui:toast', 'Roket ateşlendi! Boşluk/Zıpla ile gökyüzüne yüksel!');
  }

  deployParachuteAndDismount(): void {
    if (this.mountedVehicleId || this.rocketFlying) {
      this.dismountVehicle(true);
    }
    this.mountedUnicorn = false;
    this.mountedDinoId = null;
    this.parachuteActive = true;
    this.player.velocity.y = Math.max(this.player.velocity.y, -2.0);
    this.sound.playDoorToggle(true);
    this.particles.emitBurst(this.player.position.x, this.player.position.y + 1.8, this.player.position.z, '#38bdf8', 12);
    this.eventBus.emit('ui:toast', 'Paraşüt açıldı! Güvenle süzülerek iniyorsun!');
  }

  toggleParachute(): void {
    if (this.parachuteActive) {
      this.parachuteActive = false;
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Paraşüt kapatıldı');
    } else {
      this.deployParachuteAndDismount();
    }
  }

  teleportToHomeMarker(homeId: string): boolean {
    const home = this.homeMarkers.find((m) => m.id === homeId) ?? this.homeMarkers[0];
    if (!home) return false;
    this.dismountCustomRide(true);
    this.dismountVehicle(true);
    this.dismountDino(true);
    this.mountedUnicorn = false;
    this.parachuteActive = false;
    this.world.updateChunksAround(home.x, home.z, 'core');
    const hy = Math.max(SEA_LEVEL + 1, this.world.findSurfaceY(home.x, home.z)) + 0.25;
    this._triggerHeldSwing();
    this.player.pose = 'stand';
    this.player.position.set(home.x + 0.5, hy, home.z + 0.5);
    this.player.velocity.set(0, 0, 0);
    this.sound.playTeleport();
    this.particles.emitBurst(home.x + 0.5, hy + 1.0, home.z + 0.5, '#c084fc', 20);
    this.eventBus.emit('ui:toast', `Işınlanma Taşı seni "${home.name}" konumuna getirdi!`);
    return true;
  }

  teleportToCoordinates(x: number, z: number, targetY?: number, label?: string): boolean {
    this.dismountCustomRide(true);
    this.dismountVehicle(true);
    this.dismountDino(true);
    this.mountedUnicorn = false;
    this.parachuteActive = false;
    this.world.updateChunksAround(x, z, 'core');
    const hy = typeof targetY === 'number' ? targetY : Math.max(SEA_LEVEL + 1, this.world.findSurfaceY(x, z)) + 0.25;
    this._triggerHeldSwing();
    this.player.pose = 'stand';
    this.player.position.set(x + 0.5, hy, z + 0.5);
    this.player.velocity.set(0, 0, 0);
    this._revealFogAround(x, z, 28, false);
    this._refreshSignSprites();
    this.sound.playTeleport();
    this.particles.emitBurst(x + 0.5, hy + 1.0, z + 0.5, '#c084fc', 20);
    if (label) {
      this.eventBus.emit('ui:toast', `${label} konumuna ışınlandın!`);
    }
    return true;
  }

  teleportToMapLocation(x: number, z: number, label?: string): boolean {
    const ix = Math.round(x);
    const iz = Math.round(z);
    this.world.updateChunksAround(ix, iz, 'core');
    const walkable = this.world.findWalkableGroundY(ix, iz, 20);
    const safeY = walkable !== null ? walkable + 0.25 : Math.max(SEA_LEVEL + 1, this.world.findSurfaceY(ix, iz)) + 0.25;
    return this.teleportToCoordinates(ix, iz, safeY, label || `Harita (${ix}, ${iz})`);
  }

  useMagicItem(itemId: number): boolean {
    const p = this.player.position;
    if (itemId === BLOCKS.JUMP_POTION) {
      this.jumpBoostTimer = 45;
      this._triggerHeldSwing();
      this.sound.playPotionDrink();
      this.particles.emitBurst(p.x, p.y + 1.0, p.z, '#4ade80', 14);
      this.eventBus.emit('ui:toast', 'Zıplama İksiri içildi! 45 saniye Süper Zıplama!');
      return true;
    }
    if (itemId === BLOCKS.SPEED_POTION) {
      this.speedBoostTimer = 45;
      this._triggerHeldSwing();
      this.sound.playPotionDrink();
      this.particles.emitBurst(p.x, p.y + 1.0, p.z, '#38bdf8', 14);
      this.eventBus.emit('ui:toast', 'Hız İksiri içildi! 45 saniye Süper Hız!');
      return true;
    }
    if (itemId === BLOCKS.WATER_BREATHING_POTION) {
      this.waterBreathingTimer = 60;
      this.oxygen = 100;
      this._triggerHeldSwing();
      this.sound.playPotionDrink();
      this.particles.emitBurst(p.x, p.y + 1.0, p.z, '#22d3ee', 14);
      this.eventBus.emit('ui:toast', 'Sualtı Nefes İksiri içildi! 60 saniye su altında nefes alabilirsin!');
      return true;
    }
    if (isMermaidNecklaceItem(itemId)) {
      return this.toggleModItem(itemId);
    }
    if (itemId === BLOCKS.HOME_TELEPORT_STONE) {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit('teleport:openHomes');
      return true;
    }
    if (itemId === BLOCKS.TREASURE_MAP) {
      return this.openTreasureMap();
    }
    return false;
  }

  grantTreasureMap(reason?: string, autoOpen = false): void {
    this.addBagItem(BLOCKS.TREASURE_MAP, 1);
    if (!this.activeTreasureHunt) {
      this._spawnTreasureHuntTarget();
    }
    this.sound.playDiscovery();
    const prefix = reason ? `${reason} · ` : '';
    this.eventBus.emit(
      'ui:toast',
      `${prefix}+1 Define Haritası kazandın! Haritayı açıp kırmızı X işaretini bul!`
    );
    if (autoOpen && !this.input.modalOpen && this.activeTreasureHunt) {
      this.openTreasureMap();
    }
  }

  openTreasureMap(): boolean {
    if (!this.activeTreasureHunt) {
      if ((this.playerBag[BLOCKS.TREASURE_MAP] ?? 0) <= 0) {
        this.eventBus.emit(
          'ui:toast',
          'Henüz Define Haritan yok! Ders sorularını veya yan görevleri tamamlayarak harita kazan!'
        );
        return false;
      }
      this._spawnTreasureHuntTarget();
    }
    const hudInfo = this._computeHuntHudInfo();
    if (!hudInfo) return false;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.sound.playDoorToggle(true);
    this.eventBus.emit('treasureMap:open', hudInfo);
    return true;
  }

  private _spawnTreasureHuntTarget(): TreasureHuntRecord {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const baseAngle = Math.random() * Math.PI * 2;
    let bestX = Math.round(px + Math.cos(baseAngle) * 64);
    let bestZ = Math.round(pz + Math.sin(baseAngle) * 64);
    let bestY = Math.round(this.world.findSurfaceY(bestX, bestZ));
    let bestScore = -1;

    for (let i = 0; i < 10; i++) {
      const ang = baseAngle + i * ((Math.PI * 2) / 10);
      const dist = 52 + Math.floor(Math.random() * 44);
      const cx = Math.round(px + Math.cos(ang) * dist);
      const cz = Math.round(pz + Math.sin(ang) * dist);
      const sy = Math.round(this.world.findSurfaceY(cx, cz));
      if (sy >= SEA_LEVEL + 1 && sy < CHUNK_HEIGHT - 8) {
        const homeDist = Math.hypot(cx - 8, cz - 9);
        const score = sy + (homeDist > 42 ? 8 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
          bestY = sy;
        }
      }
    }

    const kind: 'chest' | 'vein' = Math.random() < 0.62 ? 'chest' : 'vein';
    const biomeHint =
      bestY >= SEA_LEVEL + 12
        ? 'Yüksek Dağ Tepesi'
        : bestY <= SEA_LEVEL + 3
          ? 'Gizli Ada Kıyısı'
          : 'Uzak Mağara & Vadi';
    const title =
      kind === 'chest'
        ? `${biomeHint} Gizli Hazinesi`
        : `${biomeHint} Zengin Maden Damarı`;

    // Ensure solid pedestal and clear space above
    if (this.world.getBlock(bestX, bestY - 1, bestZ) === BLOCKS.AIR) {
      this.world.setBlock(bestX, bestY - 1, bestZ, BLOCKS.STONE, false, true);
    }
    this.world.setBlock(bestX, bestY + 1, bestZ, BLOCKS.AIR, false, true);
    this.world.setBlock(bestX, bestY + 2, bestZ, BLOCKS.AIR, false, true);

    if (kind === 'chest') {
      this.world.setBlock(bestX, bestY, bestZ, BLOCKS.CHEST, false, true);
    } else {
      this.world.setBlock(bestX, bestY, bestZ, BLOCKS.EMERALD_ORE, false, true);
      if (this.world.getBlock(bestX + 1, bestY, bestZ) === BLOCKS.AIR) {
        this.world.setBlock(bestX + 1, bestY, bestZ, BLOCKS.GOLD_ORE, false, true);
      }
    }

    const rec: TreasureHuntRecord = {
      id: `hunt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      biomeHint,
      kind,
      x: bestX,
      y: bestY,
      z: bestZ,
      createdAt: Date.now(),
    };
    this.activeTreasureHunt = rec;
    this.budgieTreasureHelpCooldown = 1.2;
    this._syncTreasureBeacon();
    this.rivalBots?.syncTreasureHunt(rec, this._rivalCallbacks);
    this._saveRoomFeatures();
    return rec;
  }

  private _claimHuntTreasure(): void {
    const hunt = this.activeTreasureHunt;
    if (!hunt) return;

    const beatenBot = this.rivalBots?.onPlayerClaimedTreasure(this._rivalCallbacks) ?? null;

    this.world.setBlock(hunt.x, hunt.y, hunt.z, BLOCKS.AIR, false, true);
    this.particles.emitBurst(hunt.x + 0.5, hunt.y + 0.6, hunt.z + 0.5, '#facc15', 26);
    this.particles.emitBurst(hunt.x + 0.5, hunt.y + 0.9, hunt.z + 0.5, '#34d399', 18);
    this.sound.playCelebrationApplause();

    if ((this.playerBag[BLOCKS.TREASURE_MAP] ?? 0) > 0) {
      this.consumeBagItem(BLOCKS.TREASURE_MAP, 1);
    }

    this.addBagItem(BLOCKS.DIAMOND_ITEM, 3);
    this.addBagItem(BLOCKS.EMERALD, 3);
    this.addBagItem(BLOCKS.TREASURE_KEY, 1);

    const specialRewards = [
      { id: BLOCKS.STAR_BLOCK, count: 2, label: '2x Parlayan Yıldız Blok' },
      { id: BLOCKS.STAR_LAMP, count: 2, label: '2x Neon Yıldız Lamba' },
      { id: BLOCKS.GIANT_PLUSH, count: 1, label: '1x Dev Kuromi Peluş' },
      { id: BLOCKS.MUSIC_BOX, count: 1, label: '1x Kuromi Müzik Kutusu' },
      { id: BLOCKS.GOLD_CHAMPION_TROPHY, count: 1, label: '1x Altın Şampiyonluk Kupası' },
    ];
    const special = specialRewards[Math.floor(Math.random() * specialRewards.length)];
    this.addBagItem(special.id, special.count);

    let raceBonusText = '';
    if (beatenBot) {
      this.addBagItem(BLOCKS.DIAMOND_ITEM, 2);
      raceBonusText = ` + ${beatenBot.profile.name} geçildi (+2 Elmas Yarış Bonusu!)`;
    }

    const lootSummary = `+3 Elmas, +3 Zümrüt, +1 Sandık Anahtarı ve ${special.label}${raceBonusText}`;
    this.activeTreasureHunt = null;
    this._syncTreasureBeacon();
    this._saveRoomFeatures();

    this.eventBus.emit('treasureHunt:claimed', {
      title: hunt.title,
      lootText: lootSummary,
    });
    this.eventBus.emit(
      'ui:toast',
      `Hazine Bulundu! ${lootSummary} çantana eklendi!`
    );
  }

  private _computeHuntHudInfo(): TreasureHuntHudInfo | null {
    const hunt = this.activeTreasureHunt;
    if (!hunt) return null;
    const p = this.player.position;
    const dx = hunt.x + 0.5 - p.x;
    const dz = hunt.z + 0.5 - p.z;
    const distance = Math.round(Math.hypot(dx, dz));

    // North is -Z, East is +X
    const targetBearingDeg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const forwardDeg = (-this.input.yaw * 180) / Math.PI;
    const relativeAngleDeg = ((targetBearingDeg - forwardDeg + 540) % 360) - 180;

    const normDeg = (targetBearingDeg + 360) % 360;
    const dirs = [
      'Kuzey (K)',
      'Kuzeydoğu (KD)',
      'Doğu (D)',
      'Güneydoğu (GD)',
      'Güney (G)',
      'Güneybatı (GB)',
      'Batı (B)',
      'Kuzeybatı (KB)',
    ];
    const compassDir = dirs[Math.round(normDeg / 45) % 8];

    let tempLevel: 'cold' | 'warm' | 'hot' | 'burning' = 'cold';
    let tempLabel = 'Uzakta (Soğuk) · Haritadaki X Yönüne Git';
    if (distance <= 10) {
      tempLevel = 'burning';
      tempLabel = 'Çok Yaklaştın! Hazine Hemen Burada!';
    } else if (distance <= 24) {
      tempLevel = 'hot';
      tempLabel = 'Sıcak! Hazineye Çok Yakınsın!';
    } else if (distance <= 52) {
      tempLevel = 'warm';
      tempLabel = 'Ilık · Doğru Yönde İlerliyorsun';
    }

    return {
      ...hunt,
      distance,
      relativeAngleDeg,
      compassDir,
      tempLabel,
      tempLevel,
    };
  }

  private _progressMiniQuest(kind: MiniQuestKind, amount = 1, zoneKey?: string): void {
    const res = recordMiniQuestProgress(kind, amount, zoneKey);
    if (res.updated || res.justCompleted) {
      this.eventBus.emit('miniQuest:updated', res.nextQuest);
    }
    if (res.justCompleted) {
      this.grantTreasureMap(`"${res.quest.def.title}" Görevi`, false);
    }
  }

  setMermaidNecklace(color: MermaidNecklaceColor | null): void {
    if (!color) {
      if (!this.mermaidNecklaceOn) return;
      this.mermaidNecklaceOn = false;
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Sihirli Deniz Kızı Kolyesi çıkarıldı.');
      return;
    }
    this.mermaidNecklaceOn = true;
    this.mermaidNecklaceColor = color;
    const variant =
      MERMAID_NECKLACE_VARIANTS.find((v) => v.color === color) || MERMAID_NECKLACE_VARIANTS[0];
    this.sound.playDolphinChirp();
    this.particles.emitBurst(
      this.player.position.x,
      this.player.position.y + 1.2,
      this.player.position.z,
      variant.gemHex,
      14
    );
    this.eventBus.emit('ui:toast', `${variant.label} takıldı! Suya girince deniz kızına dönüşeceksin!`);
  }

  toggleModItem(itemId: number): boolean {
    if (itemId === BLOCKS.SPACE_ROCKET_ITEM) {
      if (!this.enabledMods.space_rocket) return false;
      if (this.mountedVehicleId) {
        const mv = this.vehicleSystem.vehicles.get(this.mountedVehicleId);
        if (mv?.type === 'rocket') {
          if (!this.rocketFlying) this.launchMountedRocket();
          else this.dismountVehicle();
          return true;
        }
      }
      this.rocketFlying = !this.rocketFlying;
      if (this.rocketFlying) {
        this.mountedUnicorn = false;
        this.mountedDinoId = null;
        this.activeVehicle = 'none';
        if (this.player.pose !== 'stand') this.player.pose = 'stand';
        this.player.velocity.y = Math.max(this.player.velocity.y, 4.5);
        this.sound.playRocketBoost();
        this.particles.emitRocketExhaust(this.player.position.x, this.player.position.y + 0.1, this.player.position.z, 18);
        this.eventBus.emit('ui:toast', 'Uzay Roketi ateşlendi! Boşluk/Zıpla ile gökyüzüne uç!');
      } else {
        this.sound.playDoorToggle(false);
        this.eventBus.emit('ui:toast', 'Uzay Roketi kapatıldı');
      }
      return true;
    }

    if (itemId === BLOCKS.ASTRONAUT_HELMET) {
      if (!this.enabledMods.space_rocket) return false;
      this.astronautHelmetOn = !this.astronautHelmetOn;
      this.sound.playTradeSuccess();
      this.eventBus.emit(
        'ui:toast',
        this.astronautHelmetOn ? 'Astronot Kaskı takıldı! Uzay moduna hazırsın!' : 'Astronot Kaskı çıkarıldı'
      );
      return true;
    }

    if (isMermaidNecklaceItem(itemId)) {
      const nextColor = getMermaidNecklaceColorByItem(itemId);
      if (this.mermaidNecklaceOn && this.mermaidNecklaceColor === nextColor) {
        this.setMermaidNecklace(null);
      } else {
        this.setMermaidNecklace(nextColor);
      }
      return true;
    }

    if (itemId === BLOCKS.MINI_RACE_CAR) {
      if (!this.enabledMods.super_vehicles) return false;
      if (this.mountedVehicleId) {
        this.dismountVehicle();
        return true;
      }
      this.activeVehicle = this.activeVehicle === 'car' ? 'none' : 'car';
      if (this.activeVehicle === 'car') {
        this.rocketFlying = false;
        this.mountedUnicorn = false;
        this.mountedDinoId = null;
        if (this.player.pose !== 'stand') this.player.pose = 'stand';
        this.sound.playVehicleHum();
        this.eventBus.emit('ui:toast', 'Mini Yarış Arabasına bindin! Süper hızla sür!');
      } else {
        this.sound.playDoorToggle(false);
        this.eventBus.emit('ui:toast', 'Mini Yarış Arabasından indin');
      }
      return true;
    }

    if (itemId === BLOCKS.HOVERBOARD) {
      if (!this.enabledMods.super_vehicles) return false;
      if (this.mountedVehicleId) {
        this.dismountVehicle();
        return true;
      }
      this.activeVehicle = this.activeVehicle === 'hoverboard' ? 'none' : 'hoverboard';
      if (this.activeVehicle === 'hoverboard') {
        this.rocketFlying = false;
        this.mountedUnicorn = false;
        this.mountedDinoId = null;
        if (this.player.pose !== 'stand') this.player.pose = 'stand';
        this.sound.playVehicleHum();
        this.particles.emitBurst(this.player.position.x, this.player.position.y + 0.1, this.player.position.z, '#a855f7', 12);
        this.eventBus.emit('ui:toast', 'Uçan Kaykaya bindin! Karada ve suyun üstünde süzül!');
      } else {
        this.sound.playDoorToggle(false);
        this.eventBus.emit('ui:toast', 'Uçan Kaykaydan indin');
      }
      return true;
    }

    return false;
  }

  private _getOrCreateFurnace(x: number, y: number, z: number): FurnaceState {
    const key = `${x},${y},${z}`;
    let f = this.furnaces.get(key);
    if (!f) {
      f = {
        key,
        x,
        y,
        z,
        inputId: null,
        inputCount: 0,
        fuelId: null,
        fuelCount: 0,
        outputId: null,
        outputCount: 0,
        burnTime: 0,
        maxBurnTime: 0,
        cookTime: 0,
        maxCookTime: 4,
      };
      this.furnaces.set(key, f);
    }
    return f;
  }

  requestFurnaceInsertInput(key: string, itemId: number): void {
    if ((this.playerBag[itemId] ?? 0) <= 0) return;
    const isFoodItem =
      itemId === BLOCKS.RAW_MEAT ||
      itemId === BLOCKS.RAW_CHICKEN ||
      itemId === BLOCKS.RAW_FISH ||
      itemId === BLOCKS.POTATO_ITEM;
    if (isFoodItem && this._shouldTriggerMagicKey('cook')) {
      const foodName = BLOCK_META[itemId]?.name ?? 'Yemek';
      this._triggerMagicKey('cook', `Fırında ${foodName}`, 'Yemeği pişirmek için Sihirli Anahtarı aç!', null, () => {
        this.furnaceInsertInput(key, itemId);
      });
      return;
    }
    this.furnaceInsertInput(key, itemId);
  }

  furnaceInsertInput(key: string, itemId: number): void {
    const f = this.furnaces.get(key);
    if (!f || !FURNACE_SMELTABLES[itemId]) return;
    if (f.inputId !== null && f.inputId !== itemId && f.inputCount > 0) {
      this.addBagItem(f.inputId, f.inputCount);
      f.inputCount = 0;
      f.cookTime = 0;
    }
    if (!this.consumeBagItem(itemId, 1)) return;
    f.inputId = itemId;
    f.inputCount += 1;
    f.maxCookTime = FURNACE_SMELTABLES[itemId].durationSec;
    this._saveRoomFeatures();
    this.eventBus.emit('furnace:sync', { ...f });
  }

  furnaceInsertFuel(key: string, itemId: number): void {
    const f = this.furnaces.get(key);
    if (!f || !FURNACE_FUELS[itemId]) return;
    if (f.fuelId !== null && f.fuelId !== itemId && f.fuelCount > 0) {
      this.addBagItem(f.fuelId, f.fuelCount);
      f.fuelCount = 0;
    }
    if (!this.consumeBagItem(itemId, 1)) return;
    f.fuelId = itemId;
    f.fuelCount += 1;
    this._saveRoomFeatures();
    this.eventBus.emit('furnace:sync', { ...f });
  }

  furnaceClearInput(key: string): void {
    const f = this.furnaces.get(key);
    if (!f || f.inputId === null || f.inputCount <= 0) return;
    this.addBagItem(f.inputId, f.inputCount);
    f.inputId = null;
    f.inputCount = 0;
    f.cookTime = 0;
    this._saveRoomFeatures();
    this.eventBus.emit('furnace:sync', { ...f });
  }

  furnaceClearFuel(key: string): void {
    const f = this.furnaces.get(key);
    if (!f || f.fuelId === null || f.fuelCount <= 0) return;
    this.addBagItem(f.fuelId, f.fuelCount);
    f.fuelId = null;
    f.fuelCount = 0;
    this._saveRoomFeatures();
    this.eventBus.emit('furnace:sync', { ...f });
  }

  furnaceTakeOutput(key: string): void {
    const f = this.furnaces.get(key);
    if (!f || f.outputId === null || f.outputCount <= 0) return;
    const itemId = f.outputId;
    const count = f.outputCount;
    this.addBagItem(itemId, count);
    f.outputId = null;
    f.outputCount = 0;
    this.sound.playTradeSuccess();
    this._saveRoomFeatures();
    this.eventBus.emit('furnace:sync', { ...f });
    this._emitKitchenSync(key);
    this.eventBus.emit('ui:toast', `Fırından alındı: +${count} ${BLOCK_META[itemId]?.name ?? 'Ürün'}`);
  }

  private _emitKitchenSync(key: string): void {
    const f = this.furnaces.get(key);
    if (!f) return;
    const stationType: 'oven' | 'counter' =
      this.kitchenStationOpen?.key === key
        ? this.kitchenStationOpen.stationType
        : this.world.getBlock(f.x, f.y, f.z) === BLOCKS.COUNTER
          ? 'counter'
          : 'oven';
    const job = this.kitchenJobs.get(key) ?? null;
    this.eventBus.emit<KitchenModalPayload>('kitchen:sync', {
      key,
      x: f.x,
      y: f.y,
      z: f.z,
      stationType,
      gameMode: this.gameMode,
      furnace: { ...f },
      activeJob: job ? { ...job } : null,
    });
  }

  openKitchenAt(x: number, y: number, z: number, stationType: 'oven' | 'counter'): void {
    const f = this._getOrCreateFurnace(x, y, z);
    this.kitchenStationOpen = { key: f.key, stationType };
    const job = this.kitchenJobs.get(f.key) ?? null;
    this.eventBus.emit<KitchenModalPayload>('kitchen:open', {
      key: f.key,
      x,
      y,
      z,
      stationType,
      gameMode: this.gameMode,
      furnace: { ...f },
      activeJob: job ? { ...job } : null,
    });
  }

  closeKitchenModal(): void {
    this.kitchenStationOpen = null;
  }

  startKitchenCook(key: string, recipeId: string, instantCreative = false): boolean {
    const recipe: KitchenRecipe | undefined = KITCHEN_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    const f = this.furnaces.get(key);
    if (!f) return false;

    const isCreative = this.gameMode === 'creative';
    if (isCreative && instantCreative) {
      this.addBagItem(recipe.outputId, recipe.outputCount);
      this.sound.playOvenDing();
      this.particles.emitOvenCookingFx(f.x + 0.5, f.y + 1.0, f.z + 0.5, 8);
      this.eventBus.emit('ui:toast', `✨ Yaratıcı Mod: +${recipe.outputCount} ${recipe.name} çantana eklendi!`);
      this._emitKitchenSync(key);
      return true;
    }

    if (this.kitchenJobs.has(key)) {
      this.eventBus.emit('ui:toast', '⏳ Fırında şu an başka bir lezzet pişiyor, azıcık bekle!');
      return false;
    }

    if (!isCreative) {
      for (const ing of recipe.ingredients) {
        const have = this.playerBag[ing.itemId] ?? 0;
        if (have < ing.count) {
          const ingName = BLOCK_META[ing.itemId]?.name ?? 'Malzeme';
          this.sound.playToolBlocked();
          this.eventBus.emit('ui:toast', `Yeterli ${ingName} yok (${have}/${ing.count})`);
          return false;
        }
      }
      for (const ing of recipe.ingredients) {
        this.consumeBagItem(ing.itemId, ing.count);
      }
    }

    const blockAt = this.world.getBlock(f.x, f.y, f.z);
    const isOven = blockAt === BLOCKS.OVEN || blockAt === BLOCKS.OVEN_ON;
    if (blockAt === BLOCKS.OVEN) {
      this.world.setBlock(f.x, f.y, f.z, BLOCKS.OVEN_ON, false, true);
    }

    const duration = isCreative ? 1.2 : Math.max(1.5, recipe.cookTimeSec);
    this.kitchenJobs.set(key, {
      key,
      x: f.x,
      y: f.y,
      z: f.z,
      recipeId: recipe.id,
      outputId: recipe.outputId,
      outputCount: recipe.outputCount,
      elapsed: 0,
      duration,
      isOven,
    });
    this.sound.playPlace(false);
    this.particles.emitOvenCookingFx(f.x + 0.5, f.y + 1.0, f.z + 0.5, 5);
    this.eventBus.emit('ui:toast', `👩‍🍳 ${recipe.name} hazırlanıyor (${duration.toFixed(1)} sn)...`);
    this._emitKitchenSync(key);
    return true;
  }

  private _initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => {
      setTimeout(onResize, 120);
    });
    this.cleanups.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    });

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    this.canvas.addEventListener('webglcontextlost', onContextLost);
    this.cleanups.push(() => this.canvas.removeEventListener('webglcontextlost', onContextLost));
  }

  private _initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#5ec8ff');
    this.scene.fog = new THREE.Fog('#5ec8ff', 96, 215);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(70, w / h, 0.05, 240);
    this.scene.add(this.camera);

    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x475569, 0.9);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
    this.dirLight.position.set(36, 62, 24);
    this.dirLight.castShadow = false;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Lightweight round ground blob shadow beneath the player
    this.playerShadowMesh = new THREE.Mesh(
      AssetCache.getPlaneGeo(0.95, 0.95),
      AssetCache.getShadowBlobMat()
    );
    this.playerShadowMesh.rotation.x = -Math.PI / 2;
    this.playerShadowMesh.renderOrder = 1;
    this.playerShadowMesh.castShadow = false;
    this.playerShadowMesh.receiveShadow = false;
    this.scene.add(this.playerShadowMesh);

    // Blocky Minecraft-style Sun, Moon & Night Starfield
    this.sunMesh = new THREE.Mesh(
      AssetCache.getBoxGeo(7, 7, 1.5),
      AssetCache.getBasicMat(0xfef08a, { fog: false })
    );
    this.scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      AssetCache.getBoxGeo(5.5, 5.5, 1.5),
      AssetCache.getBasicMat(0xe2e8f0, { fog: false })
    );
    this.scene.add(this.moonMesh);

    const starCount = 280;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(0.12 + ((i * 0.6180339887) % 0.85));
      const r = 82;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 1.15,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starPoints);

    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffb84d, 0, 12, 1.4);
      this.scene.add(pl);
      this.lampLights.push(pl);
    }

    // Underwater volumetric god rays (sunlight shafts descending from ocean surface)
    const rayCanvas = document.createElement('canvas');
    rayCanvas.width = 64;
    rayCanvas.height = 128;
    const rCtx = rayCanvas.getContext('2d')!;
    const grad = rCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(165, 243, 252, 0.52)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.18)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    rCtx.fillStyle = grad;
    const hGrad = rCtx.createLinearGradient(0, 0, 64, 0);
    hGrad.addColorStop(0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    hGrad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillRect(0, 0, 64, 128);
    rCtx.globalCompositeOperation = 'destination-in';
    rCtx.fillStyle = hGrad;
    rCtx.fillRect(0, 0, 64, 128);
    this.underwaterGodRayTex = new THREE.CanvasTexture(rayCanvas);
    this.underwaterGodRayTex.colorSpace = THREE.SRGBColorSpace;

    this.underwaterGodRayMat = new THREE.MeshBasicMaterial({
      map: this.underwaterGodRayTex,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.underwaterGodRaysGroup = new THREE.Group();
    const rayOffsets: Array<[number, number, number, number]> = [
      [-5, -4, 3.8, 0.18],
      [4, -6, 4.4, -0.14],
      [-2, 5, 3.5, 0.22],
      [6, 4, 4.0, -0.20],
      [0, 0, 5.2, 0.10],
      [-8, 1, 3.4, -0.16],
    ];
    for (const [rx, rz, rw, tiltZ] of rayOffsets) {
      const geo = new THREE.PlaneGeometry(rw, 17);
      const plane = new THREE.Mesh(geo, this.underwaterGodRayMat);
      plane.position.set(rx, -8.5, rz);
      plane.rotation.z = tiltZ;
      plane.rotation.y = rx * 0.35;
      plane.renderOrder = 3;
      this.underwaterGodRaysGroup.add(plane);
    }
    this.underwaterGodRaysGroup.visible = false;
    this.scene.add(this.underwaterGodRaysGroup);
  }

  private _initHighlightAndCrackOverlays(): void {
    const edgeGeo = new THREE.EdgesGeometry(AssetCache.getBoxGeo(1.005, 1.005, 1.005));
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.78,
    });
    this.highlightBox = new THREE.LineSegments(edgeGeo, edgeMat);
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    this.placementMat = new THREE.MeshBasicMaterial({
      color: BLOCK_META[this.hotbarBlocks[0]].color,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.placementBox = new THREE.Mesh(AssetCache.getBoxGeo(0.996, 0.996, 0.996), this.placementMat);
    this.placementBox.visible = false;
    this.scene.add(this.placementBox);

    this.crackMat = new THREE.MeshBasicMaterial({
      map: this.atlas.crackTextures[0],
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.crackMesh = new THREE.Mesh(AssetCache.getBoxGeo(1.004, 1.004, 1.004), this.crackMat);
    this.crackMesh.visible = false;
    this.crackMesh.renderOrder = 5;
    this.scene.add(this.crackMesh);

    this.noteGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.noteGlowMesh = new THREE.Mesh(AssetCache.getBoxGeo(1.03, 1.03, 1.03), this.noteGlowMat);
    this.noteGlowMesh.visible = false;
    this.noteGlowMesh.renderOrder = 4;
    this.scene.add(this.noteGlowMesh);
  }

  private _initHeldViewModel(): void {
    this.heldPivot.position.set(0.16, -0.14, -0.25);
    this.camera.add(this.heldPivot);

    this.heldBlockMat = new THREE.MeshLambertMaterial({ color: '#4ead42' });
    this.heldBlockMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.085, 0.085, 0.085), this.heldBlockMat);
    this.heldBlockMesh.rotation.set(0.2, 0.55, 0.05);
    this.heldPivot.add(this.heldBlockMesh);

    this.heldSwordBladeMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      roughness: 0.25,
      metalness: 0.55,
    });
    this.heldSwordGuardMat = new THREE.MeshStandardMaterial({
      color: '#0e7490',
      roughness: 0.5,
      metalness: 0.3,
    });
    const hiltMat = AssetCache.getLambertMat('#5c3a1e');

    const grip = new THREE.Mesh(AssetCache.getBoxGeo(0.016, 0.048, 0.016), hiltMat);
    grip.position.y = -0.055;

    const pommel = new THREE.Mesh(AssetCache.getBoxGeo(0.024, 0.014, 0.024), this.heldSwordGuardMat);
    pommel.position.y = -0.082;

    const guard = new THREE.Mesh(AssetCache.getBoxGeo(0.064, 0.014, 0.022), this.heldSwordGuardMat);
    guard.position.y = -0.028;

    const blade = new THREE.Mesh(AssetCache.getBoxGeo(0.024, 0.125, 0.01), this.heldSwordBladeMat);
    blade.position.y = 0.042;

    this.heldSwordGroup.add(grip, pommel, guard, blade);
    this.heldSwordGroup.rotation.set(-0.35, -0.45, 0.25);
    this.heldSwordGroup.position.set(0.01, 0.015, 0.02);
    this.heldPivot.add(this.heldSwordGroup);

    // Farm / Mining Tool viewmodel (Hoe, Pickaxe, Axe)
    this.heldToolHeadMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.28,
      metalness: 0.55,
    });
    const shaft = new THREE.Mesh(AssetCache.getBoxGeo(0.016, 0.14, 0.016), hiltMat);
    shaft.position.y = -0.02;
    this.heldToolHeadBar = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.022, 0.02), this.heldToolHeadMat);
    this.heldToolHeadBar.position.set(-0.02, 0.055, 0);
    this.heldToolHeadTip = new THREE.Mesh(AssetCache.getBoxGeo(0.02, 0.036, 0.02), this.heldToolHeadMat);
    this.heldToolHeadTip.position.set(-0.05, 0.036, 0);
    this.heldToolGroup.add(shaft, this.heldToolHeadBar, this.heldToolHeadTip);
    this.heldToolGroup.rotation.set(-0.35, -0.45, 0.2);
    this.heldToolGroup.position.set(0.01, 0.015, 0.02);
    this.heldPivot.add(this.heldToolGroup);
  }

  private _refreshHeldViewModel(): void {
    const blockId = this.hotbarBlocks[this.selectedSlot];
    const meta = BLOCK_META[blockId];
    if (!meta) return;

    if (meta.isWeapon) {
      this.heldBlockMesh.visible = false;
      this.heldToolGroup.visible = false;
      this.heldSwordGroup.visible = true;
      if (blockId === BLOCKS.SWORD_WOOD) {
        this.heldSwordBladeMat.color.set('#c89b63');
        this.heldSwordBladeMat.metalness = 0.05;
        this.heldSwordBladeMat.roughness = 0.8;
        this.heldSwordGuardMat.color.set('#5c3a1e');
      } else if (blockId === BLOCKS.SWORD_IRON) {
        this.heldSwordBladeMat.color.set('#e2e8f0');
        this.heldSwordBladeMat.metalness = 0.75;
        this.heldSwordBladeMat.roughness = 0.25;
        this.heldSwordGuardMat.color.set('#475569');
      } else {
        this.heldSwordBladeMat.color.set('#22d3ee');
        this.heldSwordBladeMat.metalness = 0.55;
        this.heldSwordBladeMat.roughness = 0.2;
        this.heldSwordGuardMat.color.set('#0e7490');
      }
    } else if (blockId === BLOCKS.PRINCESS_WAND) {
      this.heldBlockMesh.visible = false;
      this.heldSwordGroup.visible = false;
      this.heldToolGroup.visible = true;
      this.heldToolHeadMat.color.set('#f472b6');
      this.heldToolHeadBar.scale.set(0.55, 1.6, 0.55);
      this.heldToolHeadBar.position.set(0, 0.055, 0);
      this.heldToolHeadTip.visible = true;
      this.heldToolHeadTip.position.set(0, 0.055, 0.015);
    } else if (meta.isTool) {
      this.heldBlockMesh.visible = false;
      this.heldSwordGroup.visible = false;
      this.heldToolGroup.visible = true;
      this.heldToolHeadMat.color.set(meta.color);
      if (meta.isTool === 'hoe') {
        this.heldToolHeadBar.scale.set(0.75, 1, 1);
        this.heldToolHeadBar.position.set(-0.02, 0.055, 0);
        this.heldToolHeadTip.visible = true;
        this.heldToolHeadTip.position.set(-0.045, 0.036, 0);
      } else if (meta.isTool === 'pickaxe') {
        this.heldToolHeadBar.scale.set(1.25, 1, 1);
        this.heldToolHeadBar.position.set(0, 0.055, 0);
        this.heldToolHeadTip.visible = false;
      } else if (meta.isTool === 'fishing_rod') {
        this.heldToolHeadBar.scale.set(0.25, 3.2, 0.25);
        this.heldToolHeadBar.position.set(0, 0.075, -0.02);
        this.heldToolHeadTip.visible = true;
        this.heldToolHeadTip.position.set(0, 0.04, -0.04);
      } else if (meta.isTool === 'bucket') {
        this.heldToolGroup.visible = false;
        this.heldBlockMesh.visible = true;
        this.heldBlockMat.color.set('#cbd5e1');
        this.heldBlockMesh.scale.set(0.75, 0.85, 0.75);
      } else {
        this.heldToolHeadBar.scale.set(0.85, 1.8, 1);
        this.heldToolHeadBar.position.set(-0.022, 0.048, 0);
        this.heldToolHeadTip.visible = false;
      }
    } else {
      this.heldSwordGroup.visible = false;
      this.heldToolGroup.visible = false;
      this.heldBlockMesh.visible = true;
      this.heldBlockMat.color.set(meta.color);
      if (meta.placeable === false) {
        this.heldBlockMesh.scale.set(0.65, 0.65, 0.35);
      } else {
        this.heldBlockMesh.scale.set(1, 1, 1);
      }
    }
  }

  private _triggerHeldSwing(): void {
    this.heldSwingTimer = 0.22;
  }

  private _bindEvents(): void {
    this.cleanups.push(
      this.eventBus.on<number>('hotbar:select', (idx) => this.selectHotbar(idx)),
      this.eventBus.on<number>('hotbar:cycle', (delta) => {
        const len = this.hotbarBlocks.length;
        const next = (this.selectedSlot + delta + len) % len;
        this.selectHotbar(next);
      }),
      this.eventBus.on<{ ndcX: number; ndcY: number } | undefined>('action:place', (tapNdc) => {
        this._performPlace(tapNdc);
      }),
      this.eventBus.on('action:interactVillager', () => {
        this.interactWithNearestVillager();
      }),
      this.eventBus.on('action:toggleCamera', () => {
        this.toggleCameraMode();
      }),
      this.eventBus.on('sign:updated', () => {
        this._refreshSignSprites();
      }),
      this.eventBus.on('frame:updated', () => {
        this._refreshMediaOverlays();
      }),
      this.eventBus.on('easel:updated', () => {
        this._refreshMediaOverlays();
      }),
      this.eventBus.on<{ room: string }>('network:status', (status) => {
        if (status?.room && status.room !== this.lastLoadedRoomId) {
          this.dismountCustomRide(true);
          this.dismountVehicle(true);
          this.vehicleSystem.loadLocal(status.room);
          this._ensureCrystalMinecarts();
          this._loadRoomFeatures(status.room);
          this._refreshSignSprites();
          this._refreshMediaOverlays();
        }
      }),
      this.eventBus.on('mods:pushToServer', () => {
        if (this.network.connected) {
          this.network.syncMods(this.enabledMods);
        }
      }),
      this.eventBus.on<PlacedVehicleData[]>('vehicles:init', (list) => {
        if (Array.isArray(list) && list.length > 0) {
          this.vehicleSystem.applyNetworkList(list);
          this._ensureCrystalMinecarts();
        } else if (this.vehicleSystem.vehicles.size > 0) {
          for (const v of this.vehicleSystem.serializeAll()) {
            this.network.emitVehiclePlace(v);
          }
        }
      }),
      this.eventBus.on<PlacedVehicleData>('vehicles:sync', (v) => {
        if (v?.id) {
          this.vehicleSystem.upsertVehicle(v, true);
        }
      }),
      this.eventBus.on<string>('vehicles:remove', (id) => {
        if (this.mountedVehicleId === id) {
          this.dismountVehicle(true);
        }
        this.vehicleSystem.removeVehicle(id, true);
      })
    );
  }

  getBlockPreviewUrl(blockId: number): string {
    const meta = BLOCK_META[blockId];
    if (!meta) return '';
    const tile = meta.previewTile ?? meta.tiles.side;
    return this.atlas.getTilePreviewUrl(tile);
  }

  selectHotbar(idx: number): void {
    if (idx < 0 || idx >= this.hotbarBlocks.length) return;
    this.selectedSlot = idx;
    const blockId = this.hotbarBlocks[idx];
    this.placementMat.color.set(BLOCK_META[blockId].color);
    this._refreshHeldViewModel();
    this.player.heldItemId = blockId;
    this.network.updateHeldItem(blockId);
    this._savePlayerState();
    this.eventBus.emit('ui:hotbar', idx);
  }

  setHotbarSlotBlock(slotIdx: number, blockId: number): void {
    if (slotIdx < 0 || slotIdx >= this.hotbarBlocks.length) return;
    if (!BLOCK_META[blockId]) return;
    this.hotbarBlocks[slotIdx] = blockId;
    if (slotIdx === this.selectedSlot) {
      this.placementMat.color.set(BLOCK_META[blockId].color);
      this._refreshHeldViewModel();
      this.player.heldItemId = blockId;
      this.network.updateHeldItem(blockId);
    }
    this._savePlayerState();
    this.eventBus.emit('ui:hotbarItems', [...this.hotbarBlocks]);
  }

  private _getLookTarget(): RaycastHit | null {
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    return this.world.raycast(this.camera.position, _rayDir, MAX_REACH_DISTANCE);
  }

  private _handleInteractiveHit(hit: RaycastHit): boolean {
    const { x, y, z, blockId } = hit;
    const key = `${x},${y},${z}`;

    if (isVaseBlockId(blockId)) {
      const heldId = this.hotbarBlocks[this.selectedSlot];
      if (blockId === BLOCKS.FLOWER_VASE) {
        if (isFlowerBlockId(heldId)) {
          const nextVase = FLOWER_TO_VASE[heldId];
          if (nextVase) {
            this.world.setBlock(x, y, z, nextVase, false, true);
            if ((this.playerBag[heldId] ?? 0) > 0) {
              this.consumeBagItem(heldId, 1);
            }
            this.sound.playFlowerPick();
            this._triggerHeldSwing();
            this.particles.emitBurst(
              x + 0.5,
              y + 0.85,
              z + 0.5,
              BLOCK_META[heldId]?.color ?? '#f472b6',
              8
            );
            this.network.emitAction('place');
            this.eventBus.emit(
              'ui:toast',
              `${BLOCK_META[heldId]?.name ?? 'Çiçek'} vazoya yerleştirildi!`
            );
          }
        } else {
          this.eventBus.emit(
            'ui:toast',
            'Elinde bir çiçek tutup dokunursan vazoya yerleştirebilirsin!'
          );
        }
        return true;
      }

      const oldFlower = VASE_TO_FLOWER[blockId];
      if (oldFlower) {
        this.addBagItem(oldFlower, 1);
        const oldName = BLOCK_META[oldFlower]?.name ?? 'Çiçek';
        if (isFlowerBlockId(heldId) && heldId !== oldFlower && FLOWER_TO_VASE[heldId]) {
          this.world.setBlock(x, y, z, FLOWER_TO_VASE[heldId], false, true);
          if ((this.playerBag[heldId] ?? 0) > 0) {
            this.consumeBagItem(heldId, 1);
          }
          this.particles.emitBurst(
            x + 0.5,
            y + 0.85,
            z + 0.5,
            BLOCK_META[heldId]?.color ?? '#f472b6',
            8
          );
          this.eventBus.emit(
            'ui:toast',
            `Vazodaki çiçek ${BLOCK_META[heldId]?.name ?? 'yeni çiçek'} ile değiştirildi (+1 ${oldName})!`
          );
        } else {
          this.world.setBlock(x, y, z, BLOCKS.FLOWER_VASE, false, true);
          this.eventBus.emit('ui:toast', `+1 ${oldName} vazodan alındı!`);
        }
        this.sound.playFlowerPick();
        this._triggerHeldSwing();
        this.network.emitAction('place');
        return true;
      }
    }

    if (blockId === BLOCKS.GATE) {
      const subj = this._pickSubjectForTrigger('gate');
      this.education.triggerGate(subj, { x, y, z }, {
        triggerType: 'gate',
        title: `Eğitim Kapısı · ${subj === 'ENGLISH' ? 'İngilizce' : 'Matematik'}`,
        subtitle: 'Kapıyı açmak için görevi tamamla!',
      });
      return true;
    }

    if (blockId === BLOCKS.DOOR_CLOSED || blockId === BLOCKS.DOOR_OPEN) {
      const doorKey = `${x},${y},${z}`;

      // 1. Check if this door belongs to a bot cabin
      for (const struct of HOUSE_STRUCTURES) {
        if (struct.isBot && struct.botId) {
          const bot = this.rivalBots?.bots.find((b) => b.profile.id === struct.botId);
          if (bot && x >= struct.minX && x <= struct.maxX && z >= struct.minZ && z <= struct.maxZ) {
            if (!bot.isOnline) {
              this.sound.playDoorLockToggle(true);
              this.eventBus.emit('ui:toast', '🔒 Bu ev Çevrimdışı Korumada!');
              return true;
            }
          }
        }
      }

      // 2. Check if player locked this door
      if (this.lockedDoors.has(doorKey)) {
        this.sound.playDoorLockToggle(true);
        this.eventBus.emit('ui:toast', '🔒 Kapı kilitli! Açmak için "Kilidi Aç" butonuna bas.');
        return true;
      }

      const opening = blockId === BLOCKS.DOOR_CLOSED;
      this.world.setBlock(x, y, z, opening ? BLOCKS.DOOR_OPEN : BLOCKS.DOOR_CLOSED, false, true);
      this.sound.playDoorToggle(opening);
      this._triggerHeldSwing();
      this.network.emitAction('place');
      this.eventBus.emit('ui:toast', opening ? 'Kapı açıldı' : 'Kapı kapatıldı');
      return true;
    }

    if (blockId === BLOCKS.DRAWBRIDGE || blockId === BLOCKS.DRAWBRIDGE_OPEN) {
      const opening = blockId === BLOCKS.DRAWBRIDGE;
      this.world.setBlock(x, y, z, opening ? BLOCKS.DRAWBRIDGE_OPEN : BLOCKS.DRAWBRIDGE, false, true);
      this.sound.playDoorToggle(opening);
      this._triggerHeldSwing();
      this.network.emitAction('place');
      this.eventBus.emit('ui:toast', opening ? 'Asma Köprü kaldırıldı (açıldı)' : 'Asma Köprü indirildi (geçişe açık)');
      return true;
    }

    if (blockId === BLOCKS.FAUCET || blockId === BLOCKS.FAUCET_ON) {
      const nextOn = blockId === BLOCKS.FAUCET;
      this.world.setBlock(x, y, z, nextOn ? BLOCKS.FAUCET_ON : BLOCKS.FAUCET, false, true);
      this.sound.playPlace(true);
      this.particles.emitChips(x, y, z, 0, 1, 0, '#38bdf8', 6);
      this._triggerHeldSwing();
      this.network.emitAction('place');
      this.eventBus.emit('ui:toast', nextOn ? 'Musluk açıldı' : 'Musluk kapatıldı');
      return true;
    }

    if (isPizzaBlockId(blockId) || blockId === BLOCKS.BIRTHDAY_CAKE) {
      const foodState = this.world.getFoodBlockState(x, y, z, blockId);
      if (blockId === BLOCKS.BIRTHDAY_CAKE && foodState.candlesLit !== false) {
        this.world.setFoodBlockState(x, y, z, { slices: foodState.slices, candlesLit: false });
        this._triggerHeldSwing();
        this.sound.playCandleBlow();
        this.particles.emitCandleSmoke(x + 0.5, y + 0.85, z + 0.5, 14);
        this.particles.emitHearts(x + 0.5, y + 1.0, z + 0.5, 7);
        this.eventBus.emit('ui:toast', '🎂 Mumları üfledin! Dileğin tutuldu! Şimdi pastadan dilim dilim alabilirsin!');
        return true;
      }

      this._triggerHeldSwing();
      this.eatFoodItem(blockId, false);
      const nextSlices = foodState.slices - 1;
      const itemLabel = BLOCK_META[blockId]?.name ?? 'Lezzet';
      if (nextSlices <= 0) {
        this.world.setBlock(x, y, z, BLOCKS.AIR, false, true);
        this.world.clearFoodBlockState(x, y, z);
        this.eventBus.emit('ui:toast', `😋 ${itemLabel} tamamen bitti!`);
      } else {
        this.world.setFoodBlockState(x, y, z, { ...foodState, slices: nextSlices });
        this.eventBus.emit('ui:toast', `🍰 1 dilim ${itemLabel} alındı! (Kalan: ${nextSlices}/8 dilim)`);
      }
      this.network.emitAction('place');
      return true;
    }

    if (blockId === BLOCKS.OVEN || blockId === BLOCKS.OVEN_ON) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.openKitchenAt(x, y, z, 'oven');
      return true;
    }

    if (blockId === BLOCKS.TV || blockId === BLOCKS.TV_ON) {
      if (blockId === BLOCKS.TV) {
        this.world.setBlock(x, y, z, BLOCKS.TV_ON, false, true);
        this.sound.playDoorToggle(true);
      } else {
        this.sound.playPlace(false);
      }
      this._triggerHeldSwing();
      this.network.emitAction('place');
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit<TvModalPayload>('tv:open', { x, y, z });
      return true;
    }

    if (blockId === BLOCKS.SIGN) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      const travelSign = getTravelSignAt(x, y, z);
      if (travelSign) {
        const distanceMeters = Math.max(
          1,
          Math.round(
            Math.hypot(
              travelSign.destinationX - this.player.position.x,
              travelSign.destinationZ - this.player.position.z
            )
          )
        );
        this.eventBus.emit<TravelSignModalPayload>('travelSign:open', {
          x,
          y,
          z,
          sign: travelSign,
          distanceMeters,
        });
        return true;
      }
      this.eventBus.emit<SignModalPayload>('sign:open', {
        x,
        y,
        z,
        text: this.world.getSignText(x, y, z),
      });
      return true;
    }

    if (blockId === BLOCKS.PICTURE_FRAME) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit<FrameModalPayload>('frame:open', {
        x,
        y,
        z,
        currentDataUrl: this.world.getFramePhoto(x, y, z),
      });
      return true;
    }

    if (blockId === BLOCKS.EASEL) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit<EaselModalPayload>('easel:open', {
        x,
        y,
        z,
        currentDataUrl: this.world.getEaselDrawing(x, y, z),
      });
      return true;
    }

    if (blockId === BLOCKS.WARDROBE || blockId === BLOCKS.WARDROBE_OPEN) {
      if (blockId === BLOCKS.WARDROBE) {
        this.world.setBlock(x, y, z, BLOCKS.WARDROBE_OPEN, false, true);
      }
      this.sound.playDoorToggle(true);
      this._triggerHeldSwing();
      this.network.emitAction('place');
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit<WardrobeModalPayload>('wardrobe:open', { x, y, z, key });
      return true;
    }

    if (blockId === BLOCKS.COMPUTER || blockId === BLOCKS.COMPUTER_ON) {
      if (blockId === BLOCKS.COMPUTER) {
        this.world.setBlock(x, y, z, BLOCKS.COMPUTER_ON, false, true);
        this.sound.playDoorToggle(true);
      } else {
        this.sound.playPlace(false);
      }
      this._triggerHeldSwing();
      this.network.emitAction('place');
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit<PcModalPayload>('pc:open', { x, y, z });
      return true;
    }

    if (blockId === BLOCKS.BATHTUB || blockId === BLOCKS.BATHTUB_FULL) {
      if (blockId === BLOCKS.BATHTUB) {
        this.world.setBlock(x, y, z, BLOCKS.BATHTUB_FULL, false, true);
      }
      this.sound.playPlace(true);
      this.particles.emitChips(x, y, z, 0, 1, 0, '#38bdf8', 10);
      this._triggerHeldSwing();
      this.player.setPose('bath', x + 0.5, y + 0.04, z + 0.54, Math.PI);
      this.eventBus.emit('ui:toast', 'Küvette banyo yapılıyor (çıkmak için hareket et)');
      return true;
    }

    if (blockId === BLOCKS.TOILET) {
      this.sound.playPlace(true);
      this.particles.emitChips(x, y, z, 0, 1, 0, '#38bdf8', 6);
      this._triggerHeldSwing();
      this.player.setPose('toilet', x + 0.5, y + 0.02, z + 0.60, Math.PI);
      this.eventBus.emit('ui:toast', 'Tuvalete oturuldu (kalkmak için hareket et)');
      return true;
    }

    if (blockId === BLOCKS.BED) {
      this.player.spawnPoint.set(x + 0.5, y + 1, z + 0.5);
      this._triggerHeldSwing();
      this.player.setPose('sleep', x + 0.5, y, z + 0.52, 0);
      this.eventBus.emit('ui:toast', 'Yatağa uzanıldı · Başlangıç noktası kaydedildi');
      return true;
    }

    if (blockId === BLOCKS.HEART_BED) {
      this.player.spawnPoint.set(x + 0.5, y + 1, z + 0.5);
      this._triggerHeldSwing();
      this.player.setPose('sleep', x + 0.5, y, z + 0.52, 0);
      this.particles.emitHearts(x + 0.5, y + 0.85, z + 0.5, 6);
      this.eventBus.emit('ui:toast', 'Kalpli Yatağa uzanıldı · Başlangıç noktası kaydedildi');
      return true;
    }

    if (blockId === BLOCKS.STAR_LAMP) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      this.particles.emitBurst(x + 0.5, y + 1.1, z + 0.5, '#f472b6', 10);
      this.eventBus.emit('ui:toast', 'Yıldızlı Gece Lambası etrafı aydınlatıyor!');
      return true;
    }

    if (blockId === BLOCKS.GIANT_PLUSH) {
      this._triggerHeldSwing();
      this.sound.playHeart();
      this.particles.emitHearts(x + 0.5, y + 1.0, z + 0.5, 8);
      this.eventBus.emit('ui:toast', 'Dev Peluşa sarıldın!');
      return true;
    }

    if (blockId === BLOCKS.CAKE_STAND) {
      this._triggerHeldSwing();
      this.sound.playEat();
      this.health = Math.min(100, this.health + 12);
      this.energy = Math.min(100, this.energy + 20);
      this.particles.emitBurst(x + 0.5, y + 0.9, z + 0.5, '#fb7185', 10);
      this.eventBus.emit('ui:toast', 'Pasta Standından çilekli pasta yendi (+12 Can, +20 Enerji)');
      return true;
    }

    if (blockId === BLOCKS.MUSIC_BOX) {
      this._triggerHeldSwing();
      this.sound.playMusicBoxMelody();
      this.particles.emitBurst(x + 0.5, y + 0.85, z + 0.5, '#c084fc', 12);
      this.eventBus.emit('ui:toast', 'Müzik Kutusu tatlı bir melodi çalıyor!');
      return true;
    }

    if (blockId === BLOCKS.SOFA) {
      this.player.setPose('sit', x + 0.5, y + 0.02, z + 0.56, Math.PI);
      this._triggerHeldSwing();
      this.eventBus.emit('ui:toast', 'Koltuğa oturuldu (kalkmak için hareket et)');
      return true;
    }

    if (blockId === BLOCKS.CHAIR) {
      this.player.setPose('sit', x + 0.5, y + 0.04, z + 0.56, Math.PI);
      this._triggerHeldSwing();
      this.eventBus.emit('ui:toast', 'Sandalyeye oturuldu (kalkmak için hareket et)');
      return true;
    }

    if (blockId === BLOCKS.ROYAL_THRONE) {
      this.player.setPose('sit', x + 0.5, y + 0.08, z + 0.54, Math.PI);
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      this.particles.emitBurst(x + 0.5, y + 0.9, z + 0.5, '#facc15', 8);
      this.eventBus.emit('ui:toast', 'Kraliyet Tahtına oturuldu (kalkmak için hareket et)');
      return true;
    }

    if (blockId === BLOCKS.COUNTER) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.openKitchenAt(x, y, z, 'counter');
      return true;
    }

    if (blockId === BLOCKS.SHIPYARD_TABLE) {
      this._triggerHeldSwing();
      this.sound.playPlace(false);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.eventBus.emit('shipyard:open', { x, y, z, gameMode: this.gameMode });
      return true;
    }

    if (
      blockId === BLOCKS.FRIDGE ||
      blockId === BLOCKS.FRIDGE_OPEN ||
      blockId === BLOCKS.DRAWER ||
      blockId === BLOCKS.DRAWER_OPEN ||
      blockId === BLOCKS.CHEST ||
      blockId === BLOCKS.LOCKED_CHEST
    ) {
      if (blockId === BLOCKS.LOCKED_CHEST) {
        const owner = this.lockedChestOwners.get(key);
        const myName = this.network.playerName || 'Ezgi Ada';
        if (owner && owner !== myName) {
          this.sound.playDoorLockToggle(true);
          this.eventBus.emit('ui:toast', `🔒 Bu sandık kilitli! Yalnızca ${owner} açabilir.`);
          return true;
        }
      }

      if (blockId === BLOCKS.CHEST) {
        // Check offline bot cabin protection
        for (const struct of HOUSE_STRUCTURES) {
          if (struct.isBot && struct.botId) {
            const bot = this.rivalBots?.bots.find((b) => b.profile.id === struct.botId);
            if (bot && x >= struct.minX && x <= struct.maxX && z >= struct.minZ && z <= struct.maxZ) {
              if (!bot.isOnline) {
                this.sound.playDoorLockToggle(true);
                this.eventBus.emit('ui:toast', '🔒 Çevrimdışı korumada! Bot oyuna girdiğinde açabilirsin.');
                return true;
              }
            }
          }
        }

        const stashBot = this.rivalBots?.claimCabinChestStash(
          x,
          y,
          z,
          this.world,
          this.player.position,
          this._rivalCallbacks
        );
        if (stashBot) {
          this._triggerHeldSwing();
          return true;
        }
        if (
          this.activeTreasureHunt &&
          this.activeTreasureHunt.kind === 'chest' &&
          x === this.activeTreasureHunt.x &&
          y === this.activeTreasureHunt.y &&
          z === this.activeTreasureHunt.z
        ) {
          this._triggerHeldSwing();
          this._claimHuntTreasure();
          return true;
        }
        const isWorldTreasure =
          this.world.isGeneratedChestCoord(x, y, z) &&
          !this.playerPlacedChests.has(key) &&
          !this.brokenWorldChests.has(key);
        if (isWorldTreasure) {
          this.sound.playDoorToggle(true);
          this._triggerHeldSwing();
          this.network.emitAction('place');
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          this._openTreasureChestModal(x, y, z);
          return true;
        }
      }

      let nextBlockId = blockId;
      let title = blockId === BLOCKS.LOCKED_CHEST ? 'Kilitli Sandığım' : 'Depolama Sandığım';
      if (blockId === BLOCKS.FRIDGE || blockId === BLOCKS.FRIDGE_OPEN) {
        nextBlockId = BLOCKS.FRIDGE_OPEN;
        title = 'Buzdolabı';
      } else if (blockId === BLOCKS.DRAWER || blockId === BLOCKS.DRAWER_OPEN) {
        nextBlockId = BLOCKS.DRAWER_OPEN;
        title = 'Çekmece';
      }

      if (nextBlockId !== blockId) {
        this.world.setBlock(x, y, z, nextBlockId, false, true);
      }
      this.sound.playDoorToggle(true);
      this._triggerHeldSwing();
      this.network.emitAction('place');

      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      const payload: ContainerModalPayload = {
        key,
        blockId: nextBlockId,
        title,
        x,
        y,
        z,
        items: this.network.getContainerItems(key, nextBlockId),
      };
      this.eventBus.emit('container:open', payload);
      return true;
    }

    return false;
  }

  private _getTreasureChestLoot(x: number, y: number, z: number): TreasureChestLootItem[] {
    const isShipwreckChest = x <= -38 && x >= -62 && z >= 20 && z <= 32 && y <= SEA_LEVEL;
    if (isShipwreckChest) {
      return [
        { itemId: BLOCKS.DIAMOND_ITEM, name: BLOCK_META[BLOCKS.DIAMOND_ITEM].name, count: 2 },
        { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 2 },
        { itemId: BLOCKS.GOLD_INGOT, name: BLOCK_META[BLOCKS.GOLD_INGOT].name, count: 3 },
        { itemId: BLOCKS.SEA_LANTERN, name: BLOCK_META[BLOCKS.SEA_LANTERN].name, count: 4 },
        { itemId: BLOCKS.WATER_BREATHING_POTION, name: BLOCK_META[BLOCKS.WATER_BREATHING_POTION].name, count: 2 },
      ];
    }
    const isHarborCityChest = x >= -66 && x <= 18 && z >= 96 && z <= 156;
    if (isHarborCityChest) {
      const isMajorHarborChest = x <= -12 || y >= 28; // Merchant ship, lighthouse, or pier chest
      if (isMajorHarborChest) {
        return [
          { itemId: BLOCKS.OCEAN_PEARL, name: BLOCK_META[BLOCKS.OCEAN_PEARL].name, count: 2 },
          { itemId: BLOCKS.SEA_SHELL, name: BLOCK_META[BLOCKS.SEA_SHELL].name, count: 3 },
          { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 2 },
          { itemId: BLOCKS.DIAMOND_ITEM, name: BLOCK_META[BLOCKS.DIAMOND_ITEM].name, count: 1 },
          { itemId: BLOCKS.WATER_BREATHING_POTION, name: BLOCK_META[BLOCKS.WATER_BREATHING_POTION].name, count: 1 },
        ];
      }
      return [
        { itemId: BLOCKS.OCEAN_PEARL, name: BLOCK_META[BLOCKS.OCEAN_PEARL].name, count: 1 },
        { itemId: BLOCKS.SEA_SHELL, name: BLOCK_META[BLOCKS.SEA_SHELL].name, count: 2 },
        { itemId: BLOCKS.COOKED_FISH, name: BLOCK_META[BLOCKS.COOKED_FISH].name, count: 3 },
        { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 2 },
      ];
    }
    const isPalaceTowerChest =
      x >= 5 && x <= 28 && z >= -138 && z <= -116 && y >= 34;
    if (isPalaceTowerChest) {
      return [
        { itemId: BLOCKS.DIAMOND_ITEM, name: BLOCK_META[BLOCKS.DIAMOND_ITEM].name, count: 2 },
        { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 3 },
        { itemId: BLOCKS.GOLD_INGOT, name: BLOCK_META[BLOCKS.GOLD_INGOT].name, count: 4 },
        { itemId: BLOCKS.TREASURE_KEY, name: BLOCK_META[BLOCKS.TREASURE_KEY].name, count: 1 },
        { itemId: BLOCKS.CUPCAKE, name: BLOCK_META[BLOCKS.CUPCAKE].name, count: 2 },
      ];
    }
    const isUndergroundSecretChest = y <= 10 && x >= 3 && x <= 27 && z >= -90 && z <= 125;
    if (isUndergroundSecretChest) {
      return [
        { itemId: BLOCKS.DIAMOND_ITEM, name: BLOCK_META[BLOCKS.DIAMOND_ITEM].name, count: 3 },
        { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 3 },
        { itemId: BLOCKS.GOLD_INGOT, name: BLOCK_META[BLOCKS.GOLD_INGOT].name, count: 5 },
        { itemId: BLOCKS.TREASURE_KEY, name: BLOCK_META[BLOCKS.TREASURE_KEY].name, count: 1 },
        { itemId: BLOCKS.SEA_LANTERN, name: BLOCK_META[BLOCKS.SEA_LANTERN].name, count: 4 },
      ];
    }
    const isRichPoi =
      y <= 12 || // Deep mine bottom chest
      (x < -10 && z > 55) || // Forest Temple chest
      (x < -40 && z < -15); // Coral Island chest
    if (isRichPoi) {
      return [
        { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 2 },
        { itemId: BLOCKS.DIAMOND_ITEM, name: BLOCK_META[BLOCKS.DIAMOND_ITEM].name, count: 1 },
        { itemId: BLOCKS.GOLD_INGOT, name: BLOCK_META[BLOCKS.GOLD_INGOT].name, count: 2 },
        { itemId: BLOCKS.BREAD, name: BLOCK_META[BLOCKS.BREAD].name, count: 3 },
      ];
    }
    return [
      { itemId: BLOCKS.IRON_INGOT, name: BLOCK_META[BLOCKS.IRON_INGOT].name, count: 2 },
      { itemId: BLOCKS.EMERALD, name: BLOCK_META[BLOCKS.EMERALD].name, count: 1 },
      { itemId: BLOCKS.BREAD, name: BLOCK_META[BLOCKS.BREAD].name, count: 3 },
      { itemId: BLOCKS.SEEDS_WHEAT, name: BLOCK_META[BLOCKS.SEEDS_WHEAT].name, count: 4 },
    ];
  }

  private _buildTreasureChestPayload(x: number, y: number, z: number): TreasureChestPayload {
    const chestId = `chest_${x}_${y}_${z}`;
    const loot = this._getTreasureChestLoot(x, y, z);
    const rec = this.treasureChests.get(chestId);
    const treasureKeysOwned = this.playerBag[BLOCKS.TREASURE_KEY] ?? 0;

    if (!rec) {
      return {
        chestId,
        x,
        y,
        z,
        status: 'available',
        loot,
        remainingRealMs: 0,
        remainingGameDays: 0,
        treasureKeysOwned,
      };
    }

    const REAL_COOLDOWN_MS = 24 * 60 * 60 * 1000;
    const GAME_DAYS_COOLDOWN = 3.0;
    const elapsedMs = Date.now() - rec.openedAtMs;
    const currentDayFloat = this.totalGameDays + this.timeOfDay;
    const elapsedDays = currentDayFloat - rec.openedAtGameDay;

    if (elapsedMs < REAL_COOLDOWN_MS && elapsedDays < GAME_DAYS_COOLDOWN) {
      return {
        chestId,
        x,
        y,
        z,
        status: 'empty_cooldown',
        loot: [],
        remainingRealMs: Math.max(0, REAL_COOLDOWN_MS - elapsedMs),
        remainingGameDays: Math.max(0, GAME_DAYS_COOLDOWN - elapsedDays),
        treasureKeysOwned,
      };
    }

    const dailyDone = isDailyGoalComplete(loadDailyQuestProgress());
    return {
      chestId,
      x,
      y,
      z,
      status: dailyDone ? 'available' : 'locked_daily_quest',
      loot,
      remainingRealMs: 0,
      remainingGameDays: 0,
      treasureKeysOwned,
    };
  }

  private _openTreasureChestModal(x: number, y: number, z: number): void {
    const payload = this._buildTreasureChestPayload(x, y, z);
    this.eventBus.emit<TreasureChestPayload>('treasureChest:open', payload);
  }

  claimTreasureChest(x: number, y: number, z: number, useKey = false): boolean {
    const payload = this._buildTreasureChestPayload(x, y, z);
    if (payload.status === 'empty_cooldown') {
      this.sound.playToolBlocked();
      this.eventBus.emit('ui:toast', 'Bu hazine sandığı şimdilik boş! Yenilenmesini bekle.');
      return false;
    }
    if (payload.status === 'locked_daily_quest') {
      if (useKey && this.consumeBagItem(BLOCKS.TREASURE_KEY, 1)) {
        this.eventBus.emit('ui:toast', 'Nadir Sandık Anahtarı kullanıldı!');
      } else {
        this.sound.playToolBlocked();
        this.eventBus.emit('ui:toast', 'Yenilenmiş sandığı açmak için bugünün görevlerini tamamla veya Anahtar kullan!');
        return false;
      }
    }

    for (const item of payload.loot) {
      this.addBagItem(item.itemId, item.count);
    }

    this.treasureChests.set(payload.chestId, {
      openedAtMs: Date.now(),
      openedAtGameDay: this.totalGameDays + this.timeOfDay,
    });
    this._saveRoomFeatures();
    this.sound.playDiscovery();
    this.particles.emitBurst(x + 0.5, y + 1.0, z + 0.5, '#facc15', 16);
    this.eventBus.emit('ui:toast', 'Hazine sandığı ödülleri çantana eklendi!');
    this.eventBus.emit<TreasureChestPayload>('treasureChest:open', this._buildTreasureChestPayload(x, y, z));
    return true;
  }

  depositBagItemToContainer(key: string, itemId: number): boolean {
    if (!this.consumeBagItem(itemId, 1)) {
      this.eventBus.emit('ui:toast', 'Çantanda bu eşyadan kalmadı');
      return false;
    }
    const meta = BLOCK_META[itemId];
    const current = this.network.getContainerItems(key, BLOCKS.CHEST);
    const next = [
      ...current,
      {
        name: meta?.name ?? 'Eşya',
        color: meta?.color ?? '#94a3b8',
        itemId,
      },
    ];
    this.network.updateContainerItems(key, next);
    this.sound.playPlace(false);
    return true;
  }

  withdrawContainerItemToBag(key: string, index: number, blockId: number): boolean {
    const current = this.network.getContainerItems(key, blockId);
    if (index < 0 || index >= current.length) return false;
    const item = current[index];
    const next = current.filter((_, i) => i !== index);
    this.network.updateContainerItems(key, next);
    if (item.itemId && BLOCK_META[item.itemId]) {
      this.addBagItem(item.itemId, 1);
    }
    this.sound.playPlace(false);
    return true;
  }

  startOreBonusChallenge(offer: OreChallengeOfferPayload): void {
    this.education.triggerGate(offer.subject, null, {
      triggerType: 'ore_bonus',
      title: 'Ekstra Ödül Meydan Okuması',
      subtitle: `${offer.itemName} · Doğru çözersen 2x Ekstra Cevher + Nadir Sandık Anahtarı!`,
      onUnlock: () => {
        this.grantOreBonusReward(offer.itemId, offer.x, offer.y, offer.z);
      },
    });
  }

  grantOreBonusReward(itemId: number, x: number, y: number, z: number): void {
    this.oreDrops.spawnDrop(itemId, x + 0.5, y + 0.65, z + 0.5, 2);
    this.addBagItem(BLOCKS.TREASURE_KEY, 1);
    this.sound.playDiscovery();
    this.particles.emitBurst(x + 0.5, y + 0.7, z + 0.5, '#facc15', 18);
    const name = BLOCK_META[itemId]?.name ?? 'Cevher';
    this.eventBus.emit('ui:toast', `Meydan Okuma Başarılı! +2 ${name} düştü ve +1 Nadir Sandık Anahtarı kazandın!`);
  }

  private _getNearestVillagerInfo(): { npc: VillagerNPC; info: NearbyVillagerInfo } | null {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    let best: VillagerNPC | null = null;
    let bestDist = 4.6;
    for (const v of this.villagers) {
      const d = Math.hypot(v.position.x - px, v.position.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (!best) return null;
    const profMeta = VILLAGER_PROFESSION_META[best.profession];
    return {
      npc: best,
      info: {
        id: best.id,
        name: best.name,
        profession: best.profession,
        title: profMeta.title,
        distance: bestDist,
      },
    };
  }

  private _findLookedAtVillager(tapNdc?: { ndcX: number; ndcY: number }): VillagerNPC | null {
    let rayOrigin = this.camera.position;
    if (tapNdc) {
      _ndcVec.set(tapNdc.ndcX, tapNdc.ndcY);
      _ndcRaycaster.setFromCamera(_ndcVec, this.camera);
      rayOrigin = _ndcRaycaster.ray.origin;
      _rayDir.copy(_ndcRaycaster.ray.direction).normalize();
    } else {
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    }

    let best: VillagerNPC | null = null;
    let bestScore = Infinity;
    for (const v of this.villagers) {
      const playerDist = Math.hypot(v.position.x - this.player.position.x, v.position.z - this.player.position.z);
      if (playerDist > 6.0) continue;

      // Test both torso and head centers against the view/tap ray so clicking anywhere on the NPC hits cleanly
      let minPerp = Infinity;
      let camDist = Infinity;
      for (const hOffset of [0.85, 1.45]) {
        const cx = v.position.x - rayOrigin.x;
        const cy = v.position.y + hOffset - rayOrigin.y;
        const cz = v.position.z - rayOrigin.z;
        const t = cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z;
        if (t <= 0.1) continue;
        const px = cx - _rayDir.x * t;
        const py = cy - _rayDir.y * t;
        const pz = cz - _rayDir.z * t;
        const perp = Math.hypot(px, py, pz);
        if (perp < minPerp) {
          minPerp = perp;
          camDist = Math.hypot(cx, cy, cz);
        }
      }

      const maxPerp = tapNdc ? 0.72 : 0.62;
      if (minPerp <= maxPerp) {
        const score = minPerp * 4 + camDist * 0.15;
        if (score < bestScore) {
          bestScore = score;
          best = v;
        }
      }
    }
    return best;
  }

  interactWithVillager(v: VillagerNPC): void {
    this.lastInteractedVillagerProfession = v.profession;
    v.greet(this.player.position);
    this.sound.playVillagerGreet();
    this.particles.emitHearts(v.position.x, v.position.y + 1.9, v.position.z, 6);
    this.particles.emitBurst(v.position.x, v.position.y + 1.35, v.position.z, '#4ade80', 10);
    this._triggerHeldSwing();
    const profMeta = VILLAGER_PROFESSION_META[v.profession];
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const payload: VillagerModalPayload = {
      id: v.id,
      name: v.name,
      profession: v.profession,
      title: profMeta.title,
      greeting: v.customGreeting || profMeta.greeting,
    };
    this.eventBus.emit('villager:open', payload);
  }

  interactWithNearestVillager(): boolean {
    if (this.input.modalOpen) return false;
    const looked = this._findLookedAtVillager();
    if (looked) {
      this.interactWithVillager(looked);
      return true;
    }
    const nearest = this._getNearestVillagerInfo();
    if (nearest) {
      this.interactWithVillager(nearest.npc);
      return true;
    }
    return false;
  }

  private _findLookedAtAnimal(): { animal: FarmAnimal; distance: number } | null {
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    let best: FarmAnimal | null = null;
    let bestDist = 4.5;
    for (const a of this.animals) {
      if (!a.alive) continue;
      const cx = a.position.x - this.camera.position.x;
      const cy = a.position.y + a.getCenterHeight() - this.camera.position.y;
      const cz = a.position.z - this.camera.position.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.2) continue;
      const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
      if (dot > 0.91) {
        bestDist = dist;
        best = a;
      }
    }
    return best ? { animal: best, distance: bestDist } : null;
  }

  private _findLookedAtEgg(): EggPickup | null {
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    let best: EggPickup | null = null;
    let bestDist = 4.2;
    for (const egg of this.eggs) {
      const cx = egg.position.x - this.camera.position.x;
      const cy = egg.position.y + 0.16 - this.camera.position.y;
      const cz = egg.position.z - this.camera.position.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.15) continue;
      const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
      if (dot > 0.92) {
        bestDist = dist;
        best = egg;
      }
    }
    return best;
  }

  private _findLookedAtModCreature():
    | { kind: 'pet'; pet: PetCompanion; distance: number }
    | { kind: 'dino'; dino: DinosaurMob; distance: number }
    | { kind: 'dolphin'; dolphin: DolphinMob; distance: number }
    | null {
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    let bestPet: PetCompanion | null = null;
    let bestDino: DinosaurMob | null = null;
    let bestDolphin: DolphinMob | null = null;
    let bestDist = 4.6;

    for (const pet of this.pets) {
      if (this.mountedUnicorn && pet.species === 'unicorn') continue;
      const cx = pet.position.x - this.camera.position.x;
      const cy = pet.position.y + pet.getCenterHeight() - this.camera.position.y;
      const cz = pet.position.z - this.camera.position.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.2) continue;
      const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
      if (dot > 0.9) {
        bestDist = dist;
        bestPet = pet;
        bestDino = null;
        bestDolphin = null;
      }
    }

    for (const dino of this.dinosaurs) {
      const cx = dino.position.x - this.camera.position.x;
      const cy = dino.position.y + dino.getCenterHeight() - this.camera.position.y;
      const cz = dino.position.z - this.camera.position.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.2) continue;
      const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
      if (dot > 0.89) {
        bestDist = dist;
        bestDino = dino;
        bestPet = null;
        bestDolphin = null;
      }
    }

    for (const dolphin of this.dolphins) {
      const cx = dolphin.position.x - this.camera.position.x;
      const cy = dolphin.position.y + dolphin.getCenterHeight() - this.camera.position.y;
      const cz = dolphin.position.z - this.camera.position.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist + 0.8 || dist < 0.2) continue;
      const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
      if (dot > 0.88) {
        bestDist = dist;
        bestDolphin = dolphin;
        bestPet = null;
        bestDino = null;
      }
    }

    if (bestPet) return { kind: 'pet', pet: bestPet, distance: bestDist };
    if (bestDino) return { kind: 'dino', dino: bestDino, distance: bestDist };
    if (bestDolphin) return { kind: 'dolphin', dolphin: bestDolphin, distance: bestDist };
    return null;
  }

  private _findLookedAtBudgie(): { budgie: VoxelBudgie; distance: number } | null {
    if (!this.budgie || this.budgie.state === 'shoulder') return null;
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const cx = this.budgie.position.x - this.camera.position.x;
    const cy = this.budgie.position.y + 0.25 - this.camera.position.y;
    const cz = this.budgie.position.z - this.camera.position.z;
    const dist = Math.hypot(cx, cy, cz);
    if (dist > 4.6 || dist < 0.2) return null;
    const dot = (cx * _rayDir.x + cy * _rayDir.y + cz * _rayDir.z) / dist;
    if (dot > 0.87) {
      return { budgie: this.budgie, distance: dist };
    }
    return null;
  }

  public interactWithBudgie(): void {
    if (!this.budgie || this.input.modalOpen) return;
    this._triggerHeldSwing();
    const res = this.budgie.interact();
    this.sound.playBudgieChirp();
    this.sound.playHeart();
    this.particles.emitHearts(
      this.budgie.position.x,
      this.budgie.position.y + 0.45,
      this.budgie.position.z,
      7
    );
    this.eventBus.emit('ui:toast', res.message);
    this.pendingBudgiePhraseIdx = -1;
    this.network.emitBudgieState(
      this.budgie.state,
      this.budgie.position.x,
      this.budgie.position.y,
      this.budgie.position.z,
      this.budgie.root.rotation.y,
      res.phraseIndex
    );
  }

  public sendPlayerChat(text: string): void {
    const clean = text.trim();
    if (!clean) return;

    let tagTarget: string | undefined;
    let content = clean;

    if (/^P\s+/.test(clean)) {
      tagTarget = 'Pelin';
      content = clean.replace(/^P\s+/, '').trim();
    } else if (/^M\s+/.test(clean)) {
      tagTarget = 'Mert';
      content = clean.replace(/^M\s+/, '').trim();
    } else if (/^C\s+/.test(clean)) {
      tagTarget = 'Can';
      content = clean.replace(/^C\s+/, '').trim();
    } else if (/^@?pelin[:\s]/i.test(clean)) {
      tagTarget = 'Pelin';
      content = clean.replace(/^@?pelin[:\s]*/i, '').trim();
    } else if (/^@?mert[:\s]/i.test(clean)) {
      tagTarget = 'Mert';
      content = clean.replace(/^@?mert[:\s]*/i, '').trim();
    } else if (/^@?can[:\s]/i.test(clean)) {
      tagTarget = 'Can';
      content = clean.replace(/^@?can[:\s]*/i, '').trim();
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
      id: `chat-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      sender: this.network.playerName || 'Ezgi Ada',
      color: this.network.playerColor || '#ec4899',
      text: content,
      tagTarget,
      isPlayer: true,
      timeStr,
      kind: 'chat',
    });

    this.rivalBots?.handlePlayerChat(clean, this.world, this.player.position, this._rivalCallbacks);
  }

  public interactWithRivalBot(bot: RivalBot, forceDuel = false): void {
    if (!bot || !bot.active || this.input.modalOpen) return;
    this._triggerHeldSwing();
    const dist = Math.hypot(bot.position.x - this.player.position.x, bot.position.z - this.player.position.z);
    const partnerWithLoot = bot.mischiefPartner?.hasAnyStolenItems() ? bot.mischiefPartner : null;
    const lootHolder =
      bot.hasAnyStolenItems() || bot.state === 'flee_with_loot' || bot.state === 'use_stolen_loot'
        ? bot
        : partnerWithLoot;
    if (!forceDuel && lootHolder && dist <= 4.2) {
      const items = lootHolder.surrender(this.player.position, this.world, this._rivalCallbacks);
      if (bot !== lootHolder) {
        bot.surrender(this.player.position, this.world, this._rivalCallbacks);
      }
      const bonus = Math.random() < 0.5 ? BLOCKS.DIAMOND_ITEM : BLOCKS.EMERALD;
      this._rivalCallbacks.onBotSurrender?.(lootHolder, items, bonus);
      return;
    }
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.sound.playDoorToggle(true);
    this.eventBus.emit('rivalDuel:open', {
      botId: bot.profile.id,
      botName: bot.profile.name,
      hasStolenLoot: Boolean(lootHolder),
    });
  }

  public challengeRivalBot(botId?: string): void {
    if (!this.rivalBots || this.input.modalOpen) return;
    const p = this.player.position;
    let target: RivalBot | undefined;
    if (botId) {
      target = this.rivalBots.bots.find((b) => b.active && b.profile.id === botId);
    }
    if (!target) {
      target =
        this.rivalBots.bots.find((b) => b.active && b.hasAnyStolenItems()) ??
        this.rivalBots.bots
          .filter((b) => b.active)
          .sort(
            (a, b) =>
              Math.hypot(a.position.x - p.x, a.position.z - p.z) -
              Math.hypot(b.position.x - p.x, b.position.z - p.z)
          )[0];
    }
    if (target) {
      this.interactWithRivalBot(target, true);
    }
  }

  public resolveRivalDuelWin(botId: string): void {
    if (!this.rivalBots) return;
    const bot = this.rivalBots.bots.find((b) => b.profile.id === botId);
    if (!bot) return;
    if (bot.hasAnyStolenItems() || bot.state === 'flee_with_loot') {
      const items = bot.surrender(this.player.position, this.world, this._rivalCallbacks);
      const bonus = Math.random() < 0.5 ? BLOCKS.DIAMOND_ITEM : BLOCKS.EMERALD;
      this._rivalCallbacks.onBotSurrender?.(bot, items, bonus);
    } else {
      bot.say('Tamam tamam, pes ediyorum!', this._rivalCallbacks, 4.2);
      this.addBagItem(BLOCKS.DIAMOND_ITEM, 1);
      this.addBagItem(BLOCKS.EMERALD, 1);
      this.particles.emitBurst(bot.position.x, bot.position.y + 1.0, bot.position.z, '#34d399', 14);
      this.sound.playTradeSuccess();
      this.eventBus.emit(
        'ui:toast',
        `Düelloyu kazandın! ${bot.profile.name} pes etti (+1 Elmas, +1 Zümrüt)`
      );
    }
  }

  public shareItemWithPelin(): void {
    if (!this.rivalBots || this.input.modalOpen) return;
    const pelin = this.rivalBots.bots.find(
      (b) => b.profile.id === 'rival-pelin' && b.active && b.isOnline
    );
    if (!pelin) {
      this.eventBus.emit('ui:toast', 'Pelin şu an oyunda değil!');
      return;
    }
    const dist = Math.hypot(
      pelin.position.x - this.player.position.x,
      pelin.position.z - this.player.position.z
    );
    if (dist > 6.5) {
      this.eventBus.emit('ui:toast', 'Eşya paylaşmak için Pelin’e biraz daha yaklaş!');
      return;
    }

    const shareableOrder = [
      BLOCKS.APPLE,
      BLOCKS.BREAD,
      BLOCKS.COOKED_MEAT,
      BLOCKS.COOKED_FISH,
      BLOCKS.MILK,
      BLOCKS.BAKED_POTATO,
      BLOCKS.CARROT_ITEM,
      BLOCKS.WHEAT_ITEM,
      BLOCKS.IRON_INGOT,
      BLOCKS.GOLD_INGOT,
      BLOCKS.EMERALD,
      BLOCKS.DIAMOND_ITEM,
    ];
    const heldId = this.hotbarBlocks[this.selectedSlot];
    let giftId: number | null = null;
    if (shareableOrder.includes(heldId) && (this.playerBag[heldId] ?? 0) > 0) {
      giftId = heldId;
    } else {
      giftId = shareableOrder.find((id) => (this.playerBag[id] ?? 0) > 0) ?? null;
    }

    if (giftId === null) {
      this.eventBus.emit(
        'ui:toast',
        'Çantanda Pelin ile paylaşabileceğin yemek veya maden (Elma, Ekmek, Demir, Elmas...) yok!'
      );
      return;
    }

    if (!this.consumeBagItem(giftId, 1)) return;
    this._triggerHeldSwing();
    this.rivalBots.shareItemWithPelin(giftId, this._rivalCallbacks);
    this.particles.emitHearts(pelin.position.x, pelin.position.y + 1.0, pelin.position.z, 6);
    this.sound.playTradeSuccess();
    const giftName = BLOCK_META[giftId]?.name ?? 'Eşya';
    const pct = this.rivalBots.getPelinFriendship();
    this.eventBus.emit(
      'ui:toast',
      `Pelin ile 1 ${giftName} paylaştın! Kızlar Takımı dostluğu: %${pct}`
    );
  }

  private _interactWithAnimal(animal: FarmAnimal, heldId: number): void {
    this._triggerHeldSwing();

    // 1. Milk cow with Bucket
    if (animal.species === 'cow' && heldId === BLOCKS.BUCKET) {
      if (animal.milkCooldown > 0) {
        this.sound.playAnimalCow();
        this.eventBus.emit('ui:toast', `İnek biraz dinleniyor (${Math.ceil(animal.milkCooldown)}sn)`);
        return;
      }
      animal.milkCooldown = 25;
      this.addBagItem(BLOCKS.MILK, 1);
      this.sound.playAnimalCow();
      this.sound.playPlace(true);
      this.particles.emitHearts(animal.position.x, animal.position.y + 0.9, animal.position.z, 5);
      this.eventBus.emit('ui:toast', 'İnekten +1 Taze Süt sağıldı!');
      this._progressMiniQuest('milk_cow', 1);
      return;
    }

    // 2. Feed animal with Wheat / Carrot / Seeds -> Hearts + Follow!
    const wantsWheat = (animal.species === 'cow' || animal.species === 'sheep') && heldId === BLOCKS.WHEAT_ITEM;
    const wantsVeg =
      animal.species === 'pig' && (heldId === BLOCKS.CARROT_ITEM || heldId === BLOCKS.POTATO_ITEM);
    const wantsSeeds = animal.species === 'chicken' && heldId === BLOCKS.SEEDS_WHEAT;
    if (wantsWheat || wantsVeg || wantsSeeds) {
      if (!this.consumeBagItem(heldId, 1)) {
        this.eventBus.emit('ui:toast', `Çantanda ${BLOCK_META[heldId]?.name ?? 'yem'} kalmadı!`);
        return;
      }
      animal.triggerHeart();
      this.sound.playHeart();
      this.particles.emitHearts(animal.position.x, animal.position.y + 0.9, animal.position.z, 7);
      const spName =
        animal.species === 'cow'
          ? 'İnek'
          : animal.species === 'sheep'
            ? 'Koyun'
            : animal.species === 'pig'
              ? 'Domuz'
              : 'Tavuk';
      this.eventBus.emit('ui:toast', `${spName} seni çok sevdi ve peşinden geliyor!`);
      this._progressMiniQuest('feed_animal', 1);
      return;
    }

    // 3. Play animal sound + gentle harvest drop
    if (animal.species === 'cow') this.sound.playAnimalCow();
    else if (animal.species === 'sheep') this.sound.playAnimalSheep();
    else if (animal.species === 'pig') this.sound.playAnimalPig();
    else this.sound.playAnimalChicken();

    const dead = animal.triggerHurt();
    this.particles.emitChips(animal.position.x, animal.position.y + 0.4, animal.position.z, 0, 1, 0, '#fb7185', 5);
    if (dead) {
      if (animal.species === 'chicken') {
        this.addBagItem(BLOCKS.RAW_CHICKEN, 1);
        this.eventBus.emit('ui:toast', '+1 Çiğ Tavuk elde edildi! Fırında pişirebilirsin.');
      } else {
        this.addBagItem(BLOCKS.RAW_MEAT, 1);
        this.eventBus.emit('ui:toast', '+1 Çiğ Et elde edildi! Fırında pişirebilirsin.');
      }
    }
  }

  private _harvestCropAt(x: number, y: number, z: number, blockId: number): void {
    const meta = BLOCK_META[blockId];
    if (!meta?.isCrop) return;

    this.world.setBlock(x, y, z, BLOCKS.AIR, false, true);
    this.particles.emitShatter(x, y, z, meta.color);

    const stage = meta.cropStage ?? 0;
    if (stage >= 3) {
      this.sound.playTradeSuccess();
      if (meta.cropType === 'wheat') {
        this.addBagItem(BLOCKS.WHEAT_ITEM, 2);
        this.addBagItem(BLOCKS.SEEDS_WHEAT, 2);
        this.eventBus.emit('ui:toast', 'Hasat: +2 Buğday, +2 Tohum!');
        this._progressMiniQuest('harvest_wheat', 1);
      } else if (meta.cropType === 'carrot') {
        this.addBagItem(BLOCKS.CARROT_ITEM, 2);
        this.eventBus.emit('ui:toast', 'Hasat: +2 Havuç!');
      } else if (meta.cropType === 'potato') {
        this.addBagItem(BLOCKS.POTATO_ITEM, 2);
        this.eventBus.emit('ui:toast', 'Hasat: +2 Patates!');
      }
    } else {
      // Unripe crop gives NO harvest produce — only returns 1 seed
      this.sound.playBreak(false);
      if (meta.cropType === 'wheat') this.addBagItem(BLOCKS.SEEDS_WHEAT, 1);
      else if (meta.cropType === 'carrot') this.addBagItem(BLOCKS.CARROT_ITEM, 1);
      else if (meta.cropType === 'potato') this.addBagItem(BLOCKS.POTATO_ITEM, 1);
      this.eventBus.emit('ui:toast', 'Ekin henüz olgunlaşmadı! Sadece tohumu geri düştü.');
    }
    this.network.emitAction('break');
  }

  private _performPlace(tapNdc?: { ndcX: number; ndcY: number }): void {
    if (this.input.modalOpen || this.droneActive || this.activeCustomRide) return;

    const now = performance.now();
    if (now - this.lastPlaceTime < PLACE_DEBOUNCE_MS) return;
    this.lastPlaceTime = now;

    // Prioritize tapping/clicking directly on a nearby villager before any tool/block action
    const tappedVillager = this._findLookedAtVillager(tapNdc);
    if (tappedVillager && tapNdc) {
      this.interactWithVillager(tappedVillager);
      return;
    }

    const selectedBlockId = this.hotbarBlocks[this.selectedSlot];
    const selectedMeta = BLOCK_META[selectedBlockId];

    // Fishing Rod: cast into water!
    if (selectedBlockId === BLOCKS.FISHING_ROD) {
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const waterHit = this.world.raycast(this.camera.position, _rayDir, MAX_REACH_DISTANCE + 2, true);
      this._triggerHeldSwing();
      if (waterHit && waterHit.blockId === BLOCKS.WATER) {
        if (this.fishingCooldown > 0) {
          this.eventBus.emit('ui:toast', 'Olta suda bekliyor...');
          return;
        }
        this.fishingCooldown = 1.6;
        this.sound.playSplash();
        this.particles.emitSplash(waterHit.x + 0.5, waterHit.y + 0.85, waterHit.z + 0.5, 14);
        this.addBagItem(BLOCKS.RAW_FISH, 1);
        this.eventBus.emit('ui:toast', 'Olta ile +1 Çiğ Balık yakaladın! Fırında pişirebilirsin.');
        this._progressMiniQuest('catch_fish', 1);
        return;
      }
      this.sound.playSwordSwing();
      this.eventBus.emit('ui:toast', 'Balık tutmak için oltayı denize veya göle doğru at!');
      return;
    }

    // Polaroid Camera: take an instant snapshot!
    if (selectedBlockId === BLOCKS.CAMERA) {
      this.takePhotoSnapshot();
      return;
    }

    // Explorer Treasure Map: open parchment map modal!
    if (selectedBlockId === BLOCKS.TREASURE_MAP) {
      this.openTreasureMap();
      return;
    }

    const hit = this._getLookTarget();

    // Collect looked-at egg
    const lookedEgg = this._findLookedAtEgg();
    if (lookedEgg) {
      const eIdx = this.eggs.indexOf(lookedEgg);
      if (eIdx >= 0) this.eggs.splice(eIdx, 1);
      lookedEgg.dispose(this.scene);
      this.addBagItem(BLOCKS.EGG, 1);
      this.sound.playPlace(false);
      this.eventBus.emit('ui:toast', '+1 Taze Yumurta toplandı!');
      return;
    }

    // Prioritize interacting with a villager if directly looking at one closer than a wall hit
    if (tappedVillager) {
      const vCamDist = Math.hypot(
        tappedVillager.position.x - this.camera.position.x,
        tappedVillager.position.z - this.camera.position.z
      );
      if (!hit || vCamDist <= hit.distance + 0.65) {
        this.interactWithVillager(tappedVillager);
        return;
      }
    }

    // Prioritize custom Three.js world interactions (Palace doors/piano/thrones/bed, Boats, Train, Lunapark rides)
    const customRayTarget = this._raycastCustomInteract(tapNdc);
    if (customRayTarget && (!hit || customRayTarget.distance <= hit.distance + 0.6)) {
      this._triggerHeldSwing();
      this._executeCustomInteract(customRayTarget);
      return;
    }

    // Interact with Placed 3D Vehicles / Rockets if looking at one closer than wall hit
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const lookedVehicle = this.vehicleSystem.findLookedAt(this.camera.position, _rayDir, 5.2, this.mountedVehicleId);
    if (lookedVehicle && (!hit || lookedVehicle.distance <= hit.distance + 0.5)) {
      this._triggerHeldSwing();
      this.boardVehicle(lookedVehicle.vehicle);
      return;
    }

    // Interact with Mod Pets / Unicorn / Dinosaurs if looking at one closer than wall hit
    const lookedMod = this._findLookedAtModCreature();
    if (lookedMod && (!hit || lookedMod.distance <= hit.distance + 0.5)) {
      this._triggerHeldSwing();
      if (lookedMod.kind === 'pet') {
        const res = lookedMod.pet.interact(this.mountedUnicorn);
        if (res.action === 'mount') {
          this.dismountVehicle(true);
          this.dismountDino(true);
          if (this.player.pose !== 'stand') this.player.pose = 'stand';
          this.mountedUnicorn = true;
          this.sound.playUnicornNeigh();
        } else if (res.action === 'dismount') {
          this.mountedUnicorn = false;
          this.sound.playDoorToggle(false);
        } else {
          if (lookedMod.pet.species === 'cat') this.sound.playPetMeow();
          else this.sound.playPetBark();
          this.sound.playHeart();
        }
        this.particles.emitHearts(
          lookedMod.pet.position.x,
          lookedMod.pet.position.y + lookedMod.pet.getCenterHeight() + 0.35,
          lookedMod.pet.position.z,
          7
        );
        this.eventBus.emit('ui:toast', res.message);
      } else if (lookedMod.kind === 'dolphin') {
        const msg = lookedMod.dolphin.interact();
        this.sound.playDolphinChirp();
        this.particles.emitHearts(
          lookedMod.dolphin.position.x,
          lookedMod.dolphin.position.y + 0.55,
          lookedMod.dolphin.position.z,
          8
        );
        this.eventBus.emit('ui:toast', msg);
      } else {
        const isThisMounted = this.mountedDinoId === lookedMod.dino.id;
        const res = lookedMod.dino.interact(isThisMounted);
        if (res.action === 'mount') {
          this.mountDino(lookedMod.dino);
        } else {
          this.dismountDino();
        }
      }
      return;
    }

    // Interact with Cici Kuş (Limon) if looking at it closer than wall hit
    const lookedBudgie = this._findLookedAtBudgie();
    if (lookedBudgie && (!hit || lookedBudgie.distance <= hit.distance + 0.5)) {
      this.interactWithBudgie();
      return;
    }

    // Interact with Mischievous Rival Bots if looking at one closer than wall hit
    const lookedBot = this.rivalBots?.findLookedAtBot(this.camera.position, _rayDir, 5.2) ?? null;
    if (lookedBot && (!hit || lookedBot.distance <= hit.distance + 0.5)) {
      this.interactWithRivalBot(lookedBot.bot);
      return;
    }

    // Interact with Farm Animal if looking at one closer than wall hit
    const lookedAnimal = this._findLookedAtAnimal();
    if (lookedAnimal && (!hit || lookedAnimal.distance <= hit.distance + 0.45)) {
      this._interactWithAnimal(lookedAnimal.animal, selectedBlockId);
      return;
    }

    if (hit && this._handleInteractiveHit(hit)) {
      return;
    }

    // Quick harvest of mature crops on tap when holding a hoe
    if (hit && BLOCK_META[hit.blockId]?.isCrop && (BLOCK_META[hit.blockId].cropStage ?? 0) >= 3 && selectedMeta?.isTool === 'hoe') {
      this._triggerHeldSwing();
      if (this._shouldTriggerMagicKey('harvest')) {
        const { x, y, z, blockId } = hit;
        const cropName = BLOCK_META[blockId]?.name ?? 'Olgun Ekin';
        this._triggerMagicKey('harvest', cropName, 'Ekinleri hasat etmek için Sihirli Anahtarı aç!', null, () => {
          this._harvestCropAt(x, y, z, blockId);
        });
        return;
      }
      this._harvestCropAt(hit.x, hit.y, hit.z, hit.blockId);
      return;
    }

    // Hoe: till Grass / Dirt into Farmland
    if (selectedMeta?.isTool === 'hoe') {
      this._triggerHeldSwing();
      if (hit && (hit.blockId === BLOCKS.GRASS || hit.blockId === BLOCKS.DIRT)) {
        const above = this.world.getBlock(hit.x, hit.y + 1, hit.z);
        if (above === BLOCKS.AIR) {
          const isWet = this.world.hasNearbyWater(hit.x, hit.y, hit.z);
          const farmId = isWet ? BLOCKS.FARMLAND_WET : BLOCKS.FARMLAND;
          this.world.setBlock(hit.x, hit.y, hit.z, farmId, false, true);
          this.sound.playTill();
          this.particles.emitChips(hit.x, hit.y, hit.z, 0, 1, 0, isWet ? '#4a2e16' : '#8a5d37', 6);
          this.network.emitAction('place');
          this.eventBus.emit('ui:toast', isWet ? 'Nemli tarla toprağı hazır!' : 'Toprak tarlaya sürüldü');
          return;
        }
      }
      this.sound.playSwordSwing();
      return;
    }

    // Seeds / Carrot / Potato: plant on Farmland
    if (selectedMeta?.plantsCrop) {
      if (!hit) return;
      let plantX = -1;
      let plantY = -1;
      let plantZ = -1;

      if (hit.blockId === BLOCKS.FARMLAND || hit.blockId === BLOCKS.FARMLAND_WET) {
        plantX = hit.x;
        plantY = hit.y + 1;
        plantZ = hit.z;
      } else {
        const px = hit.x + hit.nx;
        const py = hit.y + hit.ny;
        const pz = hit.z + hit.nz;
        const below = this.world.getBlock(px, py - 1, pz);
        if (below === BLOCKS.FARMLAND || below === BLOCKS.FARMLAND_WET) {
          plantX = px;
          plantY = py;
          plantZ = pz;
        }
      }

      if (plantY >= 1 && plantY < CHUNK_HEIGHT && this.world.getBlock(plantX, plantY, plantZ) === BLOCKS.AIR) {
        if (!this.consumeBagItem(selectedBlockId, 1)) {
          this.eventBus.emit('ui:toast', `Çantanda ${selectedMeta.name} kalmadı!`);
          return;
        }
        this.world.setBlock(plantX, plantY, plantZ, selectedMeta.plantsCrop, false, true);
        this._triggerHeldSwing();
        this.sound.playPlace(false);
        this.particles.emitChips(plantX, plantY, plantZ, 0, 1, 0, '#4ade80', 5);
        this.network.emitAction('place');
        this._progressMiniQuest('plant_seeds', 1);
      } else if (hit.blockId !== BLOCKS.FARMLAND && hit.blockId !== BLOCKS.FARMLAND_WET) {
        this.eventBus.emit('ui:toast', 'Ekmek için önce Çapa ile toprağı sür!');
      }
      return;
    }

    if (selectedBlockId === BLOCKS.DRONE_ITEM) {
      this.toggleDroneMode();
      return;
    }

    if (
      selectedBlockId === BLOCKS.JUMP_POTION ||
      selectedBlockId === BLOCKS.SPEED_POTION ||
      selectedBlockId === BLOCKS.WATER_BREATHING_POTION ||
      selectedBlockId === BLOCKS.HOME_TELEPORT_STONE
    ) {
      this.useMagicItem(selectedBlockId);
      return;
    }

    if (
      selectedBlockId === BLOCKS.ASTRONAUT_HELMET ||
      isMermaidNecklaceItem(selectedBlockId)
    ) {
      this._triggerHeldSwing();
      this.toggleModItem(selectedBlockId);
      return;
    }

    if (selectedBlockId === BLOCKS.PRINCESS_WAND) {
      this._triggerHeldSwing();
      this.localAvatar.triggerSwing();
      this.sound.playDiscovery();
      const fx = -Math.sin(this.input.yaw);
      const fz = -Math.cos(this.input.yaw);
      const wx = this.player.position.x + fx * 1.4;
      const wy = this.player.position.y + 1.3;
      const wz = this.player.position.z + fz * 1.4;
      this.particles.emitBurst(wx, wy, wz, '#f472b6', 8);
      this.particles.emitBurst(wx, wy + 0.15, wz, '#fde047', 6);
      this.eventBus.emit('ui:toast', 'Sihirli Prenses Asası parıldadı!');
      return;
    }

    // Placeable 3D Vehicles, Minecart & Rocket (Mini Race Car, Hoverboard, Minecart, Space Rocket)
    if (
      selectedBlockId === BLOCKS.MINI_RACE_CAR ||
      selectedBlockId === BLOCKS.HOVERBOARD ||
      selectedBlockId === BLOCKS.SPACE_ROCKET_ITEM ||
      selectedBlockId === BLOCKS.MINECART_ITEM
    ) {
      const vType: VehicleType =
        selectedBlockId === BLOCKS.MINI_RACE_CAR
          ? 'car'
          : selectedBlockId === BLOCKS.HOVERBOARD
            ? 'hoverboard'
            : selectedBlockId === BLOCKS.MINECART_ITEM
              ? 'minecart'
              : 'rocket';
      if (vType === 'rocket' && !this.enabledMods.space_rocket) {
        this.eventBus.emit('ui:toast', 'Roket koymak için Uzay ve Roket Modunu aç!');
        return;
      }
      if ((vType === 'car' || vType === 'hoverboard') && !this.enabledMods.super_vehicles) {
        this.eventBus.emit('ui:toast', 'Araç koymak için Süper Araçlar Modunu aç!');
        return;
      }

      if (hit && Math.abs(hit.nx) + Math.abs(hit.ny) + Math.abs(hit.nz) === 1) {
        const px = hit.x + hit.nx;
        const py = hit.y + hit.ny;
        const pz = hit.z + hit.nz;
        const distToPlace = Math.hypot(
          px + 0.5 - this.camera.position.x,
          py + 0.5 - this.camera.position.y,
          pz + 0.5 - this.camera.position.z
        );
        if (py >= 1 && py < CHUNK_HEIGHT && distToPlace <= MAX_REACH_DISTANCE + 0.8) {
          const data: PlacedVehicleData = {
            id: `veh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            type: vType,
            x: px + 0.5,
            y: this.vehicleSystem.snapGroundY(px + 0.5, py, pz + 0.5, vType),
            z: pz + 0.5,
            yaw: this.input.yaw,
            ownerId: this.network.selfId ?? undefined,
          };
          this.vehicleSystem.upsertVehicle(data, false);
          this.network.emitVehiclePlace(data);
          this._triggerHeldSwing();
          this.sound.playPlace(false);
          this.particles.emitBurst(data.x, data.y + 0.5, data.z, '#38bdf8', 12);
          const vLabel =
            vType === 'car'
              ? 'Mini Yarış Arabası'
              : vType === 'hoverboard'
                ? 'Uçan Kaykay'
                : vType === 'minecart'
                  ? 'Maden Vagonu'
                  : 'Uzay Roketi';
          this.eventBus.emit('ui:toast', `${vLabel} yere koyuldu! Üzerine dokunarak binebilirsin!`);
          return;
        }
      }

      this._triggerHeldSwing();
      this.toggleModItem(selectedBlockId);
      return;
    }

    if (FOOD_META[selectedBlockId] && !selectedMeta?.plantsCrop) {
      if (isPlaceableFoodBlockId(selectedBlockId) && hit && Math.abs(hit.nx) + Math.abs(hit.ny) + Math.abs(hit.nz) === 1) {
        const px = hit.x + hit.nx;
        const py = hit.y + hit.ny;
        const pz = hit.z + hit.nz;
        const distToPlace = Math.hypot(
          px + 0.5 - this.camera.position.x,
          py + 0.5 - this.camera.position.y,
          pz + 0.5 - this.camera.position.z
        );
        const existingCell = this.world.getBlock(px, py, pz);
        const shouldPlaceOnSurface =
          (hit.ny === 1 || hit.blockId === BLOCKS.TABLE || hit.blockId === BLOCKS.COUNTER) &&
          py >= 1 &&
          py < CHUNK_HEIGHT &&
          distToPlace <= MAX_REACH_DISTANCE + 0.65 &&
          (existingCell === BLOCKS.AIR || existingCell === BLOCKS.WATER) &&
          !this.player.isInsideAABB(px, py, pz);

        if (shouldPlaceOnSurface) {
          if (this.gameMode !== 'creative' && !this.consumeBagItem(selectedBlockId, 1)) {
            this.eventBus.emit('ui:toast', `Çantanda ${selectedMeta?.name ?? 'yiyecek'} yok!`);
            return;
          }
          if (this.world.setBlock(px, py, pz, selectedBlockId, false, true)) {
            this.world.setFoodBlockState(px, py, pz, {
              slices: 8,
              candlesLit: selectedBlockId === BLOCKS.BIRTHDAY_CAKE ? true : undefined,
            });
            this._triggerHeldSwing();
            this.sound.playPlace(false);
            this.network.emitAction('place');
            this.eventBus.emit(
              'ui:toast',
              selectedBlockId === BLOCKS.BIRTHDAY_CAKE
                ? '🎂 Doğum Günü Pastası masaya kondu! Tıklayıp mumları üfle ve dilim al!'
                : `🍕 ${selectedMeta?.name ?? 'Pizza'} masaya kondu! Tıklayarak dilim dilim ye!`
            );
            return;
          }
        }
      }
      this._triggerHeldSwing();
      this.eatFoodItem(selectedBlockId, true);
      return;
    }

    if (selectedMeta?.isWeapon || selectedMeta?.isTool) {
      this._triggerHeldSwing();
      this.sound.playSwordSwing();
      this.network.emitAction('break');
      if (hit) {
        this.particles.emitChips(
          hit.x,
          hit.y,
          hit.z,
          hit.nx,
          hit.ny,
          hit.nz,
          selectedMeta.color,
          5
        );
      }
      return;
    }

    if (!hit) return;

    const normalSum = Math.abs(hit.nx) + Math.abs(hit.ny) + Math.abs(hit.nz);
    if (normalSum !== 1) return;

    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    if (py < 1 || py >= CHUNK_HEIGHT) return;

    const distToPlaceCenter = Math.hypot(
      px + 0.5 - this.camera.position.x,
      py + 0.5 - this.camera.position.y,
      pz + 0.5 - this.camera.position.z
    );
    if (distToPlaceCenter > MAX_REACH_DISTANCE + 0.65) return;

    for (const struct of HOUSE_STRUCTURES) {
      if (struct.isBot && px >= struct.minX && px <= struct.maxX && pz >= struct.minZ && pz <= struct.maxZ) {
        this.sound.playToolBlocked();
        this.eventBus.emit('ui:toast', `🛡️ ${struct.ownerName}'in evine blok koyamazsın!`);
        return;
      }
    }

    const existing = this.world.getBlock(px, py, pz);
    if (existing !== BLOCKS.AIR && existing !== BLOCKS.WATER) return;

    if (selectedMeta?.placeable === false) return;
    if (isFlowerBlockId(selectedBlockId)) {
      const below = this.world.getBlock(px, py - 1, pz);
      if (
        below !== BLOCKS.GRASS &&
        below !== BLOCKS.DIRT &&
        below !== BLOCKS.FARMLAND &&
        below !== BLOCKS.FARMLAND_WET
      ) {
        this.eventBus.emit(
          'ui:toast',
          'Çiçekleri çimene, toprağa ya da bir Çiçek Vazosuna yerleştirebilirsin!'
        );
        return;
      }
    }
    if (selectedMeta?.solid && this.player.isInsideAABB(px, py, pz)) return;
    if (selectedMeta?.twoTall) {
      if (py + 1 >= CHUNK_HEIGHT) return;
      const above = this.world.getBlock(px, py + 1, pz);
      if (above !== BLOCKS.AIR && above !== BLOCKS.WATER) return;
      if (this.player.isInsideAABB(px, py + 1, pz)) return;
    }

    const placed = this.world.setBlock(px, py, pz, selectedBlockId, false, true);
    if (placed) {
      this._triggerHeldSwing();
      if (isFlowerBlockId(selectedBlockId)) {
        this.sound.playFlowerPick();
        this.particles.emitBurst(
          px + 0.5,
          py + 0.55,
          pz + 0.5,
          selectedMeta?.color ?? '#f472b6',
          6
        );
        if ((this.playerBag[selectedBlockId] ?? 0) > 0) {
          this.consumeBagItem(selectedBlockId, 1);
        }
      } else {
        this.sound.playPlace(selectedBlockId === BLOCKS.WATER);
        if (selectedBlockId === BLOCKS.FLOWER_VASE && (this.playerBag[BLOCKS.FLOWER_VASE] ?? 0) > 0) {
          this.consumeBagItem(BLOCKS.FLOWER_VASE, 1);
        }
      }
      this.network.emitAction('place');
      if (selectedBlockId === BLOCKS.CHEST || selectedBlockId === BLOCKS.LOCKED_CHEST) {
        const chestKey = `${px},${py},${pz}`;
        this.playerPlacedChests.add(chestKey);
        this.network.updateContainerItems(chestKey, []);
        if (selectedBlockId === BLOCKS.LOCKED_CHEST) {
          this.lockedChestOwners.set(chestKey, this.network.playerName || 'Ezgi Ada');
          this.eventBus.emit('ui:toast', '🔒 Kilitli Sandık koyuldu! Yalnızca sen açabilirsin.');
        }
        this._saveRoomFeatures();
      } else if (selectedBlockId === BLOCKS.ALARM_BELL) {
        this.eventBus.emit('ui:toast', '🚨 Hırsız Alarm Zili kuruldu! Eve yabancı girdiğinde çalacak.');
      }
      if (selectedBlockId === BLOCKS.SIGN) {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        this.eventBus.emit<SignModalPayload>('sign:open', {
          x: px,
          y: py,
          z: pz,
          text: this.world.getSignText(px, py, pz),
        });
      } else if (selectedBlockId === BLOCKS.PICTURE_FRAME) {
        this._refreshMediaOverlays();
        this.eventBus.emit('ui:toast', 'Resim Çerçevesi koyuldu! Dokunarak çektiğin bir fotoğrafı yerleştir.');
      } else if (selectedBlockId === BLOCKS.EASEL) {
        this._refreshMediaOverlays();
        this.eventBus.emit('ui:toast', 'Resim Şövalesi koyuldu! Dokunarak parmağınla resim çiz.');
      }
    }
  }

  closeContainerBlock(x: number, y: number, z: number, blockId: number): void {
    let closedId = blockId;
    if (blockId === BLOCKS.FRIDGE_OPEN) closedId = BLOCKS.FRIDGE;
    else if (blockId === BLOCKS.WARDROBE_OPEN) closedId = BLOCKS.WARDROBE;
    else if (blockId === BLOCKS.DRAWER_OPEN) closedId = BLOCKS.DRAWER;

    if (closedId !== blockId) {
      this.world.setBlock(x, y, z, closedId, false, true);
      this.sound.playDoorToggle(false);
    }
  }

  powerOffComputer(x: number, y: number, z: number): void {
    if (this.world.getBlock(x, y, z) === BLOCKS.COMPUTER_ON) {
      this.world.setBlock(x, y, z, BLOCKS.COMPUTER, false, true);
      this.sound.playDoorToggle(false);
    }
  }

  resetSavedWorld(): void {
    if (this.droneActive) this.toggleDroneMode();
    this.world.resetSavedWorld(this.player.position.x, this.player.position.z);
    this.oreDrops.clearAll();
    this.playerBag = { ...DEFAULT_PLAYER_BAG };
    this.hotbarBlocks = [...DEFAULT_HOTBAR_BLOCKS];
    this.selectedSlot = 0;
    this._refreshHeldViewModel();
    this.eventBus.emit('hotbar:updated', {
      blocks: [...this.hotbarBlocks],
      selectedSlot: this.selectedSlot,
    });
    this._emitBag();
    this.furnaces.clear();
    this.exploredCells.clear();
    this.discoveredPois.clear();
    this.playerPlacedChests.clear();
    this.brokenWorldChests.clear();
    this.treasureChests.clear();
    this.activeTreasureHunt = null;
    this._syncTreasureBeacon();
    if (this.rivalBots) {
      this.rivalBots.syncTreasureHunt(null, this._rivalCallbacks);
      for (const bot of this.rivalBots.bots) {
        bot.stolenItems = [];
        bot.cabinStashedItems = [];
        bot.cabinReady = false;
        bot.state = 'roaming';
      }
    }
    resetMiniQuests();
    this.eventBus.emit('miniQuest:updated');
    this.totalGameDays = 0;
    this.health = 100;
    this.energy = 100;
    const roomKey = this.network.roomId || 'ana-dunya';
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(`voxel_stats_${roomKey}`);
        localStorage.removeItem(`voxel_gameday_${roomKey}`);
        localStorage.removeItem(`voxel_player_chests_${roomKey}`);
        localStorage.removeItem(`voxel_broken_world_chests_${roomKey}`);
        localStorage.removeItem(`voxel_treasure_chests_${roomKey}`);
        localStorage.removeItem(`voxel_homes_${roomKey}`);
        localStorage.removeItem(`voxel_explored_${roomKey}`);
        localStorage.removeItem(`voxel_pois_${roomKey}`);
        localStorage.removeItem(`voxel_treasure_hunts_${roomKey}`);
        localStorage.removeItem(`voxel_bot_thefts_${roomKey}`);
      } catch {
        // ignore
      }
    }
    this.homeMarkers = [
      {
        id: 'starter-home',
        name: 'Başlangıç Evim',
        x: 8,
        y: Math.round(this.world.findSurfaceY(8, 9)),
        z: 9,
        isStarter: true,
      },
    ];
    this.world.setProtectedHomeCenters(this.homeMarkers);
    this._clearSignSprites();
    this._clearMediaOverlays();
    const surfaceY = this.world.findSurfaceY(2, 2);
    this.player.pose = 'stand';
    this.player.position.set(2.5, surfaceY + 0.1, 2.5);
    this._revealFogAround(2.5, 2.5, 24, true);
    this._refreshSignSprites();
    this._refreshMediaOverlays();
    this.eventBus.emit('ui:toast', 'Dünya varsayılan haline sıfırlandı');
  }

  private _isCellExplored(wx: number, wz: number): boolean {
    const cx = Math.floor(wx / 4);
    const cz = Math.floor(wz / 4);
    return this.exploredCells.has(`${cx},${cz}`);
  }

  private _revealFogAround(wx: number, wz: number, radiusBlocks: number, silent = false): void {
    const rCells = Math.ceil(radiusBlocks / 4);
    const baseCx = Math.floor(wx / 4);
    const baseCz = Math.floor(wz / 4);
    const maxR2 = rCells * rCells;
    let added = false;
    for (let dz = -rCells; dz <= rCells; dz++) {
      for (let dx = -rCells; dx <= rCells; dx++) {
        if (dx * dx + dz * dz <= maxR2) {
          const key = `${baseCx + dx},${baseCz + dz}`;
          if (!this.exploredCells.has(key)) {
            this.exploredCells.add(key);
            added = true;
          }
        }
      }
    }

    for (const poi of WORLD_POIS) {
      if (this.discoveredPois.has(poi.id)) continue;
      const dist = Math.hypot(wx - poi.x, wz - poi.z);
      if (dist <= poi.radius + (this.droneActive ? 10 : 4)) {
        this.discoveredPois.add(poi.id);
        added = true;
        if (!silent) {
          this.sound.playDiscovery();
          this.eventBus.emit('poi:discovered', poi);
          this.eventBus.emit('ui:toast', `Yeni Bölge Keşfedildi: ${poi.name}!`);
        }
      }
    }

    if (added && !silent) {
      this.exploreSaveTimer = Math.max(this.exploreSaveTimer, 1.5);
    }
  }

  renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    radiusBlocks = 26,
    showLabels = false
  ): void {
    const centerX = this.droneActive ? this.dronePos.x : this.player.position.x;
    const centerZ = this.droneActive ? this.dronePos.z : this.player.position.z;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const radius = radiusBlocks;
    const gridCount = radius * 2 + 1;
    const cell = size / gridCount;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, size, size);

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const wx = Math.floor(centerX) + dx;
        const wz = Math.floor(centerZ) + dz;
        const sx = (dx + radius) * cell;
        const sy = (dz + radius) * cell;
        if (this._isCellExplored(wx, wz)) {
          ctx.fillStyle = this.world.getMinimapColor(wx, wz);
        } else {
          ctx.fillStyle = (Math.floor(wx / 4) + Math.floor(wz / 4)) % 2 === 0 ? '#090e1a' : '#0b1220';
        }
        ctx.fillRect(sx, sy, Math.ceil(cell), Math.ceil(cell));
      }
    }

    if (showLabels) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const p = (size / 4) * i;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
    }

    // Discovered POIs on Map (Harbor City renders its dedicated anchor icon below)
    for (const poi of WORLD_POIS) {
      if (poi.id === 'harbor-city') continue;
      if (!this.discoveredPois.has(poi.id)) continue;
      const rx = poi.x - centerX;
      const rz = poi.z - centerZ;
      if (Math.abs(rx) > radius || Math.abs(rz) > radius) continue;
      const mx = (rx + radius) * cell;
      const my = (rz + radius) * cell;

      ctx.fillStyle =
        poi.type === 'village'
          ? '#4ade80'
          : poi.type === 'mine'
            ? '#38bdf8'
            : poi.type === 'mountain'
              ? '#e2e8f0'
              : poi.type === 'temple'
                ? '#c084fc'
                : poi.type === 'harbor'
                  ? '#0ea5e9'
                  : '#fbbf24';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      const r = showLabels ? 5.5 : 3.2;
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.lineTo(mx + r, my);
      ctx.lineTo(mx, my + r);
      ctx.lineTo(mx - r, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (showLabels) {
        ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        const w = ctx.measureText(poi.name).width + 8;
        ctx.fillRect(mx - w / 2, my + 7, w, 14);
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(poi.name, mx, my + 14);
      }
    }

    // Persistent Harbor City Anchor Icon & Directional Indicator
    {
      const harborPoi = WORLD_POIS.find((p) => p.id === 'harbor-city');
      const hx = harborPoi ? harborPoi.x : -10;
      const hz = harborPoi ? harborPoi.z : 125;
      const rx = hx - centerX;
      const rz = hz - centerZ;
      const maxEdge = showLabels ? radius - 4.5 : radius - 4.2;
      const isOutOfBounds = Math.abs(rx) > maxEdge || Math.abs(rz) > maxEdge;
      let mx: number;
      let my: number;
      if (isOutOfBounds) {
        const scaleEdge = Math.min(
          maxEdge / Math.max(0.001, Math.abs(rx)),
          maxEdge / Math.max(0.001, Math.abs(rz))
        );
        mx = (rx * scaleEdge + radius) * cell;
        my = (rz * scaleEdge + radius) * cell;
      } else {
        mx = (rx + radius) * cell;
        my = (rz + radius) * cell;
      }

      const iconScale = showLabels ? 1.25 : 0.9;
      ctx.save();
      // Directional chevron arrow on map border pointing toward Harbor City when off-map
      if (isOutOfBounds) {
        const angle = Math.atan2(rz, rx);
        ctx.save();
        ctx.translate(mx + Math.cos(angle) * (9.5 * iconScale), my + Math.sin(angle) * (9.5 * iconScale));
        ctx.rotate(angle);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(4.2 * iconScale, 0);
        ctx.lineTo(-2.5 * iconScale, -3.2 * iconScale);
        ctx.lineTo(-1.2 * iconScale, 0);
        ctx.lineTo(-2.5 * iconScale, 3.2 * iconScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Anchor badge circle
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 7 * iconScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp anchor glyph inside badge
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.35 * iconScale;
      ctx.lineCap = 'round';
      // Ring at top
      ctx.beginPath();
      ctx.arc(mx, my - 3.1 * iconScale, 1.3 * iconScale, 0, Math.PI * 2);
      ctx.stroke();
      // Vertical shaft
      ctx.beginPath();
      ctx.moveTo(mx, my - 1.8 * iconScale);
      ctx.lineTo(mx, my + 3.8 * iconScale);
      // Crossbar
      ctx.moveTo(mx - 2.3 * iconScale, my - 0.5 * iconScale);
      ctx.lineTo(mx + 2.3 * iconScale, my - 0.5 * iconScale);
      ctx.stroke();
      // Curved bottom fluke
      ctx.beginPath();
      ctx.arc(mx, my + 0.6 * iconScale, 3.4 * iconScale, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
      ctx.restore();

      if (showLabels) {
        const label = '⚓ Deniz & Liman Şehri';
        ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        const w = ctx.measureText(label).width + 10;
        const labelY = my > size - 24 ? my - 16 : my + 14;
        const labelX = Math.max(w / 2 + 4, Math.min(size - w / 2 - 4, mx));
        ctx.fillRect(labelX - w / 2, labelY - 7, w, 14);
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, labelX, labelY);
      }
    }

    // Persistent Crystal Mining City Diamond/Crystal Icon & Directional Indicator
    {
      const crystalPoi = WORLD_POIS.find((p) => p.id === 'crystal-city');
      const cx = crystalPoi ? crystalPoi.x : 112;
      const cz = crystalPoi ? crystalPoi.z : 104;
      const rx = cx - centerX;
      const rz = cz - centerZ;
      const maxEdge = showLabels ? radius - 4.5 : radius - 4.2;
      const isOutOfBounds = Math.abs(rx) > maxEdge || Math.abs(rz) > maxEdge;
      let mx: number;
      let my: number;
      if (isOutOfBounds) {
        const scaleEdge = Math.min(
          maxEdge / Math.max(0.001, Math.abs(rx)),
          maxEdge / Math.max(0.001, Math.abs(rz))
        );
        mx = (rx * scaleEdge + radius) * cell;
        my = (rz * scaleEdge + radius) * cell;
      } else {
        mx = (rx + radius) * cell;
        my = (rz + radius) * cell;
      }

      const iconScale = showLabels ? 1.25 : 0.9;
      ctx.save();
      if (isOutOfBounds) {
        const angle = Math.atan2(rz, rx);
        ctx.save();
        ctx.translate(mx + Math.cos(angle) * (9.5 * iconScale), my + Math.sin(angle) * (9.5 * iconScale));
        ctx.rotate(angle);
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(4.2 * iconScale, 0);
        ctx.lineTo(-2.5 * iconScale, -3.2 * iconScale);
        ctx.lineTo(-1.2 * iconScale, 0);
        ctx.lineTo(-2.5 * iconScale, 3.2 * iconScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Crystal badge circle
      ctx.fillStyle = '#7e22ce';
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 7 * iconScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp crystal diamond glyph inside badge
      ctx.fillStyle = '#e9d5ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1 * iconScale;
      ctx.beginPath();
      ctx.moveTo(mx, my - 4.0 * iconScale);
      ctx.lineTo(mx + 3.4 * iconScale, my);
      ctx.lineTo(mx, my + 4.0 * iconScale);
      ctx.lineTo(mx - 3.4 * iconScale, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (showLabels) {
        const label = '💎 Kristal Maden Şehri';
        ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        const w = ctx.measureText(label).width + 10;
        const labelY = my > size - 24 ? my - 16 : my + 14;
        const labelX = Math.max(w / 2 + 4, Math.min(size - w / 2 - 4, mx));
        ctx.fillRect(labelX - w / 2, labelY - 7, w, 14);
        ctx.fillStyle = '#e9d5ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, labelX, labelY);
      }
    }

    // Home Markers (House Icon)
    for (const home of this.homeMarkers) {
      const rx = home.x - centerX;
      const rz = home.z - centerZ;
      const clampedX = Math.max(-radius + 1.5, Math.min(radius - 1.5, rx));
      const clampedZ = Math.max(-radius + 1.5, Math.min(radius - 1.5, rz));
      const mx = (clampedX + radius) * cell;
      const my = (clampedZ + radius) * cell;
      const s = showLabels ? 5.5 : 3.5;

      ctx.fillStyle = home.isStarter ? '#fb7185' : '#f97316';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(mx, my - s * 1.2);
      ctx.lineTo(mx + s, my);
      ctx.lineTo(mx + s * 0.75, my);
      ctx.lineTo(mx + s * 0.75, my + s * 0.9);
      ctx.lineTo(mx - s * 0.75, my + s * 0.9);
      ctx.lineTo(mx - s * 0.75, my);
      ctx.lineTo(mx - s, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (showLabels) {
        ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        const w = ctx.measureText(home.name).width + 8;
        ctx.fillRect(mx - w / 2, my - 19, w, 13);
        ctx.fillStyle = '#fda4af';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(home.name, mx, my - 12);
      }
    }

    // Bot Houses (Pelin, Mert, Can) on Minimap with Online/Offline Status Indicator
    if (this.rivalBots) {
      for (const bot of this.rivalBots.bots) {
        const bx = bot.profile.cabinAnchor.x;
        const bz = bot.profile.cabinAnchor.z;
        const rx = bx - centerX;
        const rz = bz - centerZ;
        const clampedX = Math.max(-radius + 1.5, Math.min(radius - 1.5, rx));
        const clampedZ = Math.max(-radius + 1.5, Math.min(radius - 1.5, rz));
        const mx = (clampedX + radius) * cell;
        const my = (clampedZ + radius) * cell;
        const s = showLabels ? 5.2 : 3.4;

        ctx.fillStyle = bot.profile.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(mx, my - s * 1.2);
        ctx.lineTo(mx + s, my);
        ctx.lineTo(mx + s * 0.75, my);
        ctx.lineTo(mx + s * 0.75, my + s * 0.9);
        ctx.lineTo(mx - s * 0.75, my + s * 0.9);
        ctx.lineTo(mx - s * 0.75, my);
        ctx.lineTo(mx - s, my);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Status indicator dot: Green (online) or Blue shield (offline)
        ctx.beginPath();
        ctx.arc(mx + s * 0.8, my - s * 0.8, showLabels ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = bot.isOnline ? '#22c55e' : '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (showLabels) {
          ctx.font = 'bold 9px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          const label = `${bot.profile.name}'in Evi ${bot.isOnline ? '●' : '🛡️'}`;
          const w = ctx.measureText(label).width + 8;
          ctx.fillRect(mx - w / 2, my - 19, w, 13);
          ctx.fillStyle = bot.isOnline ? '#86efac' : '#7dd3fc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, mx, my - 12);
        }
      }
    }

    // Remote multiplayer peers on radar
    const peers = this.network.getRemotePlayerPositions();
    for (const peer of peers) {
      const rx = peer.x - centerX;
      const rz = peer.z - centerZ;
      const clampedX = Math.max(-radius + 1, Math.min(radius - 1, rx));
      const clampedZ = Math.max(-radius + 1, Math.min(radius - 1, rz));
      const mx = (clampedX + radius) * cell;
      const my = (clampedZ + radius) * cell;

      ctx.fillStyle = peer.color;
      ctx.beginPath();
      ctx.arc(mx, my, showLabels ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = showLabels ? 2 : 1.2;
      ctx.stroke();

      if (showLabels) {
        ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        const w = ctx.measureText(peer.name).width + 8;
        ctx.fillRect(mx - w / 2, my - 22, w, 14);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(peer.name, mx, my - 15);
      }
    }

    // Local player directional arrow
    const pRelX = Math.max(-radius + 1.5, Math.min(radius - 1.5, px - centerX));
    const pRelZ = Math.max(-radius + 1.5, Math.min(radius - 1.5, pz - centerZ));
    const cx = (pRelX + radius) * cell;
    const cy = (pRelZ + radius) * cell;
    const scale = showLabels ? 1.45 : 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.input.yaw);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * scale);
    ctx.lineTo(4.8 * scale, 5.5 * scale);
    ctx.lineTo(0, 2.8 * scale);
    ctx.lineTo(-4.8 * scale, 5.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (this.droneActive) {
      const dc = size / 2;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dc, dc, showLabels ? 7 : 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  renderBigWorldMap(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: WorldMapBounds = { minX: -145, maxX: 180, minZ: -158, maxZ: 188 }
  ): void {
    const spanX = bounds.maxX - bounds.minX;
    const spanZ = bounds.maxZ - bounds.minZ;
    const overrideCount = this.world.getOverrideCount();
    const now = performance.now();

    if (
      !this._bigMapCacheCanvas ||
      this._bigMapCacheOverrideCount !== overrideCount ||
      now - this._bigMapCacheBuiltAt > 2500
    ) {
      const sampleW = Math.ceil(spanX);
      const sampleH = Math.ceil(spanZ);
      const off = document.createElement('canvas');
      off.width = sampleW;
      off.height = sampleH;
      const octx = off.getContext('2d');
      if (octx) {
        for (let gz = 0; gz < sampleH; gz++) {
          const wz = bounds.minZ + gz;
          for (let gx = 0; gx < sampleW; gx++) {
            const wx = bounds.minX + gx;
            octx.fillStyle = this.world.getMinimapColor(wx, wz);
            octx.fillRect(gx, gz, 1, 1);
          }
        }
      }
      this._bigMapCacheCanvas = off;
      this._bigMapCacheOverrideCount = overrideCount;
      this._bigMapCacheBuiltAt = now;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this._bigMapCacheCanvas, 0, 0, width, height);

    const toCanvasX = (wx: number) => ((wx - bounds.minX) / spanX) * width;
    const toCanvasY = (wz: number) => ((wz - bounds.minZ) / spanZ) * height;

    // Subtle crisp coordinate grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = -120; x <= 160; x += 40) {
      const cx = toCanvasX(x);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, height);
      ctx.stroke();
    }
    for (let z = -120; z <= 160; z += 40) {
      const cy = toCanvasY(z);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(width, cy);
      ctx.stroke();
    }

    // Bots on map
    if (this.rivalBots) {
      for (const bot of this.rivalBots.bots) {
        const bx = toCanvasX(bot.profile.cabinAnchor.x);
        const by = toCanvasY(bot.profile.cabinAnchor.z);
        ctx.fillStyle = bot.profile.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Remote multiplayer peers
    for (const peer of this.network.getRemotePlayerPositions()) {
      const px = toCanvasX(peer.x);
      const py = toCanvasY(peer.z);
      ctx.fillStyle = peer.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      const w = ctx.measureText(peer.name).width + 8;
      ctx.fillRect(px - w / 2, py - 21, w, 14);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(peer.name, px, py - 14);
    }

    // Home Markers
    for (const home of this.homeMarkers) {
      const hx = toCanvasX(home.x);
      const hy = toCanvasY(home.z);
      ctx.fillStyle = home.isStarter ? '#fb7185' : '#f97316';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Local Player Directional Arrow
    const px = toCanvasX(this.player.position.x);
    const py = toCanvasY(this.player.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-this.input.yaw);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private _resetBreaking(): void {
    this.breakTarget = null;
    this.breakProgress = 0;
    this.chipTimer = 0;
    this.tickSoundTimer = 0;
    this.crackMesh.visible = false;
  }

  private _updateLongPressBreak(dt: number, hit: RaycastHit | null): void {
    if (this.breakCooldown > 0) {
      this.breakCooldown = Math.max(0, this.breakCooldown - dt);
    }

    if (!this.input.isHoldingAction || this.input.modalOpen || this.droneActive) {
      if (this.breakProgress > 0 || this.breakTarget) {
        this._resetBreaking();
      }
      return;
    }

    this.input.holdElapsed += dt;

    if (this.input.holdElapsed < HOLD_GRACE_TIME) {
      return;
    }

    if (!hit) {
      this._resetBreaking();
      return;
    }

    if (hit.blockId === BLOCKS.GATE) {
      this.input.brokeDuringCurrentHold = true;
      this.input.isHoldingAction = false;
      this._resetBreaking();
      this.education.triggerGate('MATH', { x: hit.x, y: hit.y, z: hit.z });
      return;
    }

    if (hit.blockId === BLOCKS.SIGN && getTravelSignAt(hit.x, hit.y, hit.z)) {
      this._resetBreaking();
      if (this.toolWarnCooldown <= 0) {
        this.toolWarnCooldown = 1.5;
        this.sound.playToolBlocked();
        this.eventBus.emit('ui:toast', '⚓ Seyahat Tabelası korumalıdır! Hızlı yolculuk için tıkla.');
      }
      return;
    }

    if (this.breakCooldown > 0) {
      return;
    }

    // Structure Protection: Bot cabins & Locked chests
    for (const struct of HOUSE_STRUCTURES) {
      if (
        hit.x >= struct.minX &&
        hit.x <= struct.maxX &&
        hit.z >= struct.minZ &&
        hit.z <= struct.maxZ
      ) {
        if (struct.isBot && struct.botId) {
          const bot = this.rivalBots?.bots.find((b) => b.profile.id === struct.botId);
          if (bot && !bot.isOnline) {
            this.breakProgress = 0;
            this.crackMesh.visible = false;
            this._resetBreaking();
            if (this.toolWarnCooldown <= 0) {
              this.toolWarnCooldown = 1.5;
              this.sound.playToolBlocked();
              this.eventBus.emit('ui:toast', '🛡️ Bu ev Çevrimdışı Korumada!');
            }
            return;
          }
          this.breakProgress = 0;
          this.crackMesh.visible = false;
          this._resetBreaking();
          if (this.toolWarnCooldown <= 0) {
            this.toolWarnCooldown = 1.5;
            this.sound.playToolBlocked();
            this.eventBus.emit('ui:toast', `🛡️ Bu yapı ${struct.ownerName}'e ait, kıramazsın!`);
          }
          return;
        }
      }
    }

    if (hit.blockId === BLOCKS.LOCKED_CHEST) {
      const owner = this.lockedChestOwners.get(`${hit.x},${hit.y},${hit.z}`);
      const myName = this.network.playerName || 'Ezgi Ada';
      if (owner && owner !== myName) {
        this.breakProgress = 0;
        this.crackMesh.visible = false;
        this._resetBreaking();
        if (this.toolWarnCooldown <= 0) {
          this.toolWarnCooldown = 1.5;
          this.sound.playToolBlocked();
          this.eventBus.emit('ui:toast', '🔒 Kilitli sandığı yalnızca sahibi kırabilir!');
        }
        return;
      }
    }

    if (
      !this.breakTarget ||
      this.breakTarget.x !== hit.x ||
      this.breakTarget.y !== hit.y ||
      this.breakTarget.z !== hit.z
    ) {
      this.breakTarget = { x: hit.x, y: hit.y, z: hit.z };
      this.breakProgress = 0;
      this.chipTimer = 0;
      this.tickSoundTimer = 0;
    }

    const heldId = this.hotbarBlocks[this.selectedSlot];
    const heldMeta = BLOCK_META[heldId];
    const meta = BLOCK_META[hit.blockId];
    const pickaxeTier = heldMeta?.isTool === 'pickaxe' ? (heldMeta.toolTier ?? 1) : 0;
    const reqTier = meta?.requiredPickaxeTier ?? 0;

    // Enforce realistic pickaxe tier progression on Stone & Ores
    if (reqTier > 0 && pickaxeTier < reqTier) {
      this.crackMesh.visible = false;
      this.breakProgress = 0;
      if (this.toolWarnCooldown <= 0) {
        this.toolWarnCooldown = 1.6;
        this._triggerHeldSwing();
        this.sound.playToolBlocked();
        this.particles.emitChips(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, meta?.color ?? '#94a3b8', 2);
        const neededName =
          reqTier >= 3 ? 'Demir Kazma' : reqTier === 2 ? 'Taş Kazma' : 'Tahta Kazma';
        this.eventBus.emit(
          'ui:toast',
          `Bu madeni kırmak için daha güçlü bir kazma lazım! (${neededName} · Kılavuza bak)`
        );
      }
      return;
    }

    const isRareOre =
      hit.blockId === BLOCKS.GOLD_ORE ||
      hit.blockId === BLOCKS.EMERALD_ORE ||
      hit.blockId === BLOCKS.DIAMOND_ORE ||
      hit.blockId === BLOCKS.IRON_ORE;
    if (isRareOre) {
      this.rivalBots?.onPlayerMiningOre(hit.x, hit.y, hit.z, hit.blockId, this._rivalCallbacks);
    }

    const contestedOreBot = isRareOre
      ? this.rivalBots?.bots.find(
          (b) =>
            b.active &&
            b.isOnline &&
            b.state === 'race_ore' &&
            b.oreTarget?.x === hit.x &&
            b.oreTarget?.y === hit.y &&
            b.oreTarget?.z === hit.z
        )
      : undefined;

    if (contestedOreBot && this.budgie && this.budgieOreHelpCooldown <= 0) {
      this.budgieOreHelpCooldown = 7;
      this.budgie.guideTowardTarget(hit.x + 0.5, hit.y + 1.2, hit.z + 0.5, 'Çabuk kaz Ezgi!', 4.2);
      this.sound.playBudgieChirp();
      this.eventBus.emit('ui:toast', '🐦 Cici Kuş maden yarışında sana destek oluyor! (+Kazma Hızı)');
    }

    let breakDur = meta?.breakTime ?? HOLD_BREAK_DURATION;
    if (
      heldMeta?.isTool === 'pickaxe' &&
      (hit.blockId === BLOCKS.STONE ||
        hit.blockId === BLOCKS.SLIPPERY_STONE ||
        hit.blockId === BLOCKS.COBBLESTONE ||
        hit.blockId === BLOCKS.COAL_ORE ||
        hit.blockId === BLOCKS.IRON_ORE ||
        hit.blockId === BLOCKS.GOLD_ORE ||
        hit.blockId === BLOCKS.EMERALD_ORE ||
        hit.blockId === BLOCKS.DIAMOND_ORE ||
        hit.blockId === BLOCKS.BRICK)
    ) {
      const speedFactor =
        pickaxeTier >= 4 ? 0.34 : pickaxeTier === 3 ? 0.52 : pickaxeTier === 2 ? 0.72 : 0.95;
      breakDur = Math.max(0.28, breakDur * speedFactor);
    } else if (
      heldMeta?.isTool === 'axe' &&
      (hit.blockId === BLOCKS.WOOD ||
        hit.blockId === BLOCKS.BIRCH_WOOD ||
        hit.blockId === BLOCKS.PLANKS ||
        hit.blockId === BLOCKS.FENCE ||
        hit.blockId === BLOCKS.LADDER ||
        hit.blockId === BLOCKS.SIGN)
    ) {
      breakDur = 0.28;
    }
    if (contestedOreBot && this.budgie) {
      breakDur = Math.max(0.22, breakDur * 0.72);
    }
    const activeBreakDuration = meta?.isCrop ? 0.08 : Math.max(0.1, breakDur - HOLD_GRACE_TIME);
    this.breakProgress = Math.min(1, this.breakProgress + dt / activeBreakDuration);

    const stage = Math.min(9, Math.floor(this.breakProgress * 10));
    const tex = this.atlas.crackTextures[stage];
    if (this.crackMat.map !== tex) {
      this.crackMat.map = tex;
      this.crackMat.needsUpdate = true;
    }
    this.crackMesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    this.crackMesh.visible = true;

    this.chipTimer -= dt;
    if (this.chipTimer <= 0) {
      this.chipTimer = 0.09;
      this._triggerHeldSwing();
      this.particles.emitChips(
        hit.x,
        hit.y,
        hit.z,
        hit.nx,
        hit.ny,
        hit.nz,
        meta?.color ?? '#94a3b8',
        3
      );
    }

    this.tickSoundTimer -= dt;
    if (this.tickSoundTimer <= 0) {
      this.tickSoundTimer = 0.15;
      this.sound.playMineTick(hit.blockId === BLOCKS.STONE || hit.blockId === BLOCKS.SLIPPERY_STONE ? 1.25 : 0.9);
    }

    if (this.breakProgress >= 1) {
      const finishRareOre = (
        ox: number,
        oy: number,
        oz: number,
        oreBlockId: number,
        offerBonusChallenge: boolean
      ) => {
        const oreMeta = BLOCK_META[oreBlockId];
        const dropItemId =
          oreBlockId === BLOCKS.GOLD_ORE
            ? BLOCKS.GOLD_ORE
            : oreBlockId === BLOCKS.EMERALD_ORE
            ? BLOCKS.EMERALD
            : oreBlockId === BLOCKS.RUBY_ORE
            ? BLOCKS.RUBY_ITEM
            : BLOCKS.DIAMOND_ITEM;
        this.world.setBlock(ox, oy, oz, BLOCKS.AIR, false, true);
        this.oreDrops.spawnDrop(dropItemId, ox + 0.5, oy + 0.45, oz + 0.5, 1);
        this.particles.emitShatter(ox, oy, oz, oreMeta?.color ?? '#22d3ee');
        this.sound.playBreak(true);
        this.network.emitAction('break');
        if (oreBlockId === BLOCKS.DIAMOND_ORE) {
          const res = advanceCityQuest('mine_three_diamonds', 1);
          this.eventBus.emit('cityQuests:updated', res.state);
          if (res.justCompleted) {
            this.sound.playDiscovery();
            this.eventBus.emit('ui:toast', '🎉 Görev Tamamlandı: 3 Elmas Çıkar! Ödülünü Görevler sekmesinden giyebilirsin!');
          }
        }
        if (offerBonusChallenge) {
          this.oreChallengeCount += 1;
          const subject: 'ENGLISH' | 'MATH' = this.oreChallengeCount % 2 === 1 ? 'ENGLISH' : 'MATH';
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          this.eventBus.emit<OreChallengeOfferPayload>('oreChallenge:offer', {
            itemId: dropItemId,
            oreName: oreMeta?.name ?? 'Nadir Cevher',
            itemName: BLOCK_META[dropItemId]?.name ?? 'Cevher',
            x: ox,
            y: oy,
            z: oz,
            subject,
          });
        }
      };

      const isHuntTarget =
        this.activeTreasureHunt &&
        hit.x === this.activeTreasureHunt.x &&
        hit.y === this.activeTreasureHunt.y &&
        hit.z === this.activeTreasureHunt.z;

      if (isHuntTarget) {
        this._claimHuntTreasure();
      } else if (meta?.isCrop) {
        const isMature = (meta.cropStage ?? 0) >= 3;
        if (isMature && this._shouldTriggerMagicKey('harvest')) {
          const { x, y, z, blockId } = hit;
          this.input.isHoldingAction = false;
          this.input.brokeDuringCurrentHold = true;
          this._resetBreaking();
          this.breakCooldown = 0.25;
          this._triggerMagicKey('harvest', meta.name, 'Olgun ekinleri hasat etmek için Sihirli Anahtarı aç!', null, () => {
            this._harvestCropAt(x, y, z, blockId);
          });
          return;
        }
        this._harvestCropAt(hit.x, hit.y, hit.z, hit.blockId);
      } else if (
        (hit.blockId === BLOCKS.DIAMOND_ORE || hit.blockId === BLOCKS.GOLD_ORE) &&
        this._shouldTriggerMagicKey('ore')
      ) {
        const { x, y, z, blockId } = hit;
        const oreName = meta?.name ?? 'Değerli Cevher';
        this.input.isHoldingAction = false;
        this.input.brokeDuringCurrentHold = true;
        this._resetBreaking();
        this.breakCooldown = 0.25;
        this._triggerMagicKey('ore', oreName, `${oreName} çıkarmak için Sihirli Anahtarı aç!`, null, () => {
          finishRareOre(x, y, z, blockId, false);
        });
        return;
      } else if (
        hit.blockId === BLOCKS.GOLD_ORE ||
        hit.blockId === BLOCKS.DIAMOND_ORE ||
        hit.blockId === BLOCKS.EMERALD_ORE ||
        hit.blockId === BLOCKS.RUBY_ORE
      ) {
        finishRareOre(hit.x, hit.y, hit.z, hit.blockId, true);
      } else {
        // Also harvest any crop or flower sitting on top of the broken block
        const aboveId = this.world.getBlock(hit.x, hit.y + 1, hit.z);
        if (BLOCK_META[aboveId]?.isCrop) {
          this._harvestCropAt(hit.x, hit.y + 1, hit.z, aboveId);
        } else if (isFlowerBlockId(aboveId)) {
          this.world.setBlock(hit.x, hit.y + 1, hit.z, BLOCKS.AIR, false, true);
          this.addBagItem(aboveId, 1);
        }
        this.world.setBlock(hit.x, hit.y, hit.z, BLOCKS.AIR, false, true);
        let pickedFlowerSound = false;
        if (isFlowerBlockId(hit.blockId)) {
          this.addBagItem(hit.blockId, 1);
          pickedFlowerSound = true;
          this.eventBus.emit('ui:toast', `+1 ${meta?.name ?? 'Çiçek'} toplandı!`);
        } else if (hit.blockId === BLOCKS.FLOWER_VASE) {
          this.addBagItem(BLOCKS.FLOWER_VASE, 1);
        } else if (VASE_TO_FLOWER[hit.blockId]) {
          this.addBagItem(BLOCKS.FLOWER_VASE, 1);
          this.addBagItem(VASE_TO_FLOWER[hit.blockId], 1);
        } else if (hit.blockId === BLOCKS.STONE || hit.blockId === BLOCKS.COBBLESTONE || hit.blockId === BLOCKS.SLIPPERY_STONE) {
          this.addBagItem(BLOCKS.STONE, 1);
        } else if (hit.blockId === BLOCKS.COAL_ORE) this.addBagItem(BLOCKS.COAL_ORE, 1);
        else if (hit.blockId === BLOCKS.IRON_ORE) this.addBagItem(BLOCKS.IRON_ORE, 1);
        else if (hit.blockId === BLOCKS.LADDER) this.addBagItem(BLOCKS.LADDER, 1);
        else if (
          hit.blockId === BLOCKS.SEAGRASS ||
          hit.blockId === BLOCKS.SEA_LANTERN ||
          hit.blockId === BLOCKS.PRISMARINE_BLOCK ||
          hit.blockId === BLOCKS.CORAL_RED ||
          hit.blockId === BLOCKS.CORAL_PURPLE ||
          hit.blockId === BLOCKS.CORAL_YELLOW ||
          hit.blockId === BLOCKS.CORAL_PINK ||
          hit.blockId === BLOCKS.CORAL_BLUE
        ) {
          this.addBagItem(hit.blockId, 1);
        } else if (hit.blockId === BLOCKS.WOOD || hit.blockId === BLOCKS.BIRCH_WOOD) {
          this.addBagItem(hit.blockId, 1);
        } else if (hit.blockId === BLOCKS.CHEST || hit.blockId === BLOCKS.LOCKED_CHEST) {
          if (hit.blockId === BLOCKS.CHEST) {
            this.rivalBots?.claimCabinChestStash(
              hit.x,
              hit.y,
              hit.z,
              this.world,
              this.player.position,
              this._rivalCallbacks
            );
          }
          const chestKey = `${hit.x},${hit.y},${hit.z}`;
          this.playerPlacedChests.delete(chestKey);
          this.lockedChestOwners.delete(chestKey);
          if (this.world.isGeneratedChestCoord(hit.x, hit.y, hit.z)) {
            this.brokenWorldChests.add(chestKey);
          }
          this.addBagItem(hit.blockId, 1);
          this._saveRoomFeatures();
        } else if (hit.blockId === BLOCKS.ALARM_BELL) {
          this.addBagItem(BLOCKS.ALARM_BELL, 1);
        } else if (hit.blockId === BLOCKS.SIGN) {
          this.world.setSignText(hit.x, hit.y, hit.z, '');
          this._refreshSignSprites();
        } else if (hit.blockId === BLOCKS.PICTURE_FRAME) {
          this.world.setFramePhoto(hit.x, hit.y, hit.z, '');
          this._refreshMediaOverlays();
        } else if (hit.blockId === BLOCKS.EASEL) {
          this.world.setEaselDrawing(hit.x, hit.y, hit.z, '');
          this._refreshMediaOverlays();
        }
        this.particles.emitShatter(hit.x, hit.y, hit.z, meta?.color ?? '#94a3b8');
        if (pickedFlowerSound) {
          this.sound.playFlowerPick();
        } else {
          this.sound.playBreak(hit.blockId === BLOCKS.STONE || hit.blockId === BLOCKS.SLIPPERY_STONE);
        }
        this.network.emitAction('break');
      }
      this.input.brokeDuringCurrentHold = true;
      this._resetBreaking();
      this.breakCooldown = 0.18;
    }
  }

  private _updateTargetVisuals(hit: RaycastHit | null): void {
    if (!hit || this.input.modalOpen || this.droneActive) {
      this.highlightBox.visible = false;
      this.placementBox.visible = false;
      return;
    }

    this.highlightBox.visible = true;
    this.highlightBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

    const selectedBlockId = this.hotbarBlocks[this.selectedSlot];
    const selectedMeta = BLOCK_META[selectedBlockId];

    if (
      selectedMeta?.isWeapon ||
      selectedMeta?.isTool ||
      selectedMeta?.plantsCrop ||
      selectedMeta?.placeable === false ||
      INTERACTIVE_BLOCK_IDS.has(hit.blockId)
    ) {
      this.placementBox.visible = false;
      return;
    }

    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    const normalSum = Math.abs(hit.nx) + Math.abs(hit.ny) + Math.abs(hit.nz);
    const existing = this.world.getBlock(px, py, pz);
    const distOk =
      Math.hypot(
        px + 0.5 - this.camera.position.x,
        py + 0.5 - this.camera.position.y,
        pz + 0.5 - this.camera.position.z
      ) <=
      MAX_REACH_DISTANCE + 0.65;

    const aboveExisting = selectedMeta?.twoTall ? this.world.getBlock(px, py + 1, pz) : BLOCKS.AIR;
    const twoTallOk =
      !selectedMeta?.twoTall ||
      (py + 1 < CHUNK_HEIGHT &&
        (aboveExisting === BLOCKS.AIR || aboveExisting === BLOCKS.WATER) &&
        !this.player.isInsideAABB(px, py + 1, pz));

    const canPlace =
      normalSum === 1 &&
      distOk &&
      py >= 1 &&
      py < CHUNK_HEIGHT &&
      (existing === BLOCKS.AIR || existing === BLOCKS.WATER) &&
      twoTallOk &&
      !(selectedMeta?.solid && this.player.isInsideAABB(px, py, pz));

    if (canPlace && this.breakProgress <= 0) {
      this.placementBox.visible = true;
      this.placementBox.position.set(px + 0.5, py + 0.5, pz + 0.5);
    } else {
      this.placementBox.visible = false;
    }
  }

  private _updateHeldItemAnimation(dt: number): void {
    const isMoving = Math.hypot(this.player.velocity.x, this.player.velocity.z) > 0.25 && this.player.onGround;
    if (isMoving) {
      this.heldWalkPhase += dt * 10;
    } else {
      this.heldWalkPhase = THREE.MathUtils.damp(this.heldWalkPhase, 0, 8, dt);
    }

    const bobX = isMoving ? Math.cos(this.heldWalkPhase * 0.5) * 0.008 : 0;
    const bobY = isMoving ? Math.abs(Math.sin(this.heldWalkPhase)) * 0.008 : 0;

    let swingRotX = 0;
    let swingRotZ = 0;
    let swingPosZ = 0;
    if (this.heldSwingTimer > 0) {
      this.heldSwingTimer = Math.max(0, this.heldSwingTimer - dt);
      const t = 1 - this.heldSwingTimer / 0.22;
      const arc = Math.sin(t * Math.PI);
      swingRotX = -arc * 0.95;
      swingRotZ = arc * 0.45;
      swingPosZ = -arc * 0.05;
    }

    if (this.heldEatTimer > 0) {
      this.heldEatTimer = Math.max(0, this.heldEatTimer - dt);
      const et = 1 - this.heldEatTimer / 0.58;
      const lift = Math.sin(Math.min(1, et) * Math.PI);
      const chew = Math.sin(et * Math.PI * 5) * 0.028 * lift;
      this.heldPivot.position.set(
        0.16 - lift * 0.13 + bobX * 0.25,
        -0.14 + lift * 0.095 + chew,
        -0.25 + lift * 0.085
      );
      this.heldPivot.rotation.set(lift * 0.42 + chew * 4.5, lift * 0.35, -lift * 0.22);
      return;
    }

    this.heldPivot.position.set(0.16 + bobX, -0.14 - bobY, -0.25 + swingPosZ);
    this.heldPivot.rotation.set(swingRotX, 0, swingRotZ);
  }

  private _updateDynamicLamps(dt: number): void {
    this.lampScanTimer -= dt;
    if (this.lampScanTimer <= 0) {
      this.lampScanTimer = 0.25;
      const p = this.player.position;
      const lamps = this.world.getNearestLamps(p.x, p.y, p.z, this.lampLights.length);
      for (let i = 0; i < this.lampLights.length; i++) {
        const light = this.lampLights[i];
        const lamp = lamps[i];
        if (lamp) {
          light.color.setHex(lamp.color);
          light.position.set(lamp.x + 0.5, lamp.y + 0.7, lamp.z + 0.5);
          light.intensity = 2.8;
        } else {
          light.intensity = 0;
        }
      }
    }

    // Subtle steam/water/ember/cooking particles on nearby active appliances & bathing
    this.ambientFxTimer -= dt;
    if (this.ambientFxTimer <= 0) {
      this.ambientFxTimer = 0.28;
      const px = Math.floor(this.player.position.x);
      const py = Math.floor(this.player.position.y);
      const pz = Math.floor(this.player.position.z);
      if (this.player.pose === 'bath') {
        this.particles.emitChips(px, py, pz, 0, 1, 0, '#bae6fd', 2);
      }
      for (const job of this.kitchenJobs.values()) {
        if (Math.hypot(job.x - px, job.z - pz) <= 12) {
          this.particles.emitOvenCookingFx(job.x + 0.5, job.y + 0.95, job.z + 0.5, 3);
        }
      }
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          for (let dy = -1; dy <= 2; dy++) {
            const b = this.world.getBlock(px + dx, py + dy, pz + dz);
            if (b === BLOCKS.OVEN_ON) {
              this.particles.emitOvenCookingFx(px + dx + 0.5, py + dy + 0.95, pz + dz + 0.5, 2);
            } else if (b === BLOCKS.FAUCET_ON) {
              this.particles.emitChips(px + dx, py + dy, pz + dz, 0, 0.5, 0.4, '#38bdf8', 1);
            }
          }
        }
      }
    }
  }

  private _updateDayNightCycle(dt: number): void {
    if (this.dayNightAuto && dt > 0) {
      const nextTime = this.timeOfDay + dt / this.dayDurationSec;
      if (nextTime >= 1) {
        this.totalGameDays += Math.floor(nextTime);
        this._saveRoomFeatures();
      }
      this.timeOfDay = nextTime % 1;
    }

    const t = this.timeOfDay;
    let sunIntensity = 0.85;
    let hemiIntensity = 0.9;
    let starOpacity = 0;

    if (t < 0.25) {
      // Midnight -> Dawn
      const k = t / 0.25;
      const smooth = k * k * (3 - 2 * k);
      _tmpSky.copy(_skyMidnight).lerp(_skyDawn, smooth);
      _tmpHemi.copy(_hemiMidnight).lerp(_hemiDawn, smooth);
      _tmpGround.copy(_groundNight).lerp(_groundDay, smooth * 0.65);
      _tmpDir.copy(_dirNight).lerp(_dirDawn, smooth);
      sunIntensity = THREE.MathUtils.lerp(0.1, 0.55, smooth);
      hemiIntensity = THREE.MathUtils.lerp(0.36, 0.64, smooth);
      starOpacity = THREE.MathUtils.lerp(0.9, 0.05, Math.min(1, k * 1.4));
    } else if (t < 0.5) {
      // Dawn -> Noon
      const k = (t - 0.25) / 0.25;
      const smooth = Math.min(1, k * 1.6);
      _tmpSky.copy(_skyDawn).lerp(_skyDay, smooth);
      _tmpHemi.copy(_hemiDawn).lerp(_hemiDay, smooth);
      _tmpGround.copy(_groundDay);
      _tmpDir.copy(_dirDawn).lerp(_dirDay, smooth);
      sunIntensity = THREE.MathUtils.lerp(0.55, 0.94, smooth);
      hemiIntensity = THREE.MathUtils.lerp(0.68, 1.02, smooth);
      starOpacity = 0;
    } else if (t < 0.75) {
      // Noon -> Sunset
      const k = (t - 0.5) / 0.25;
      const late = Math.max(0, (k - 0.38) / 0.62);
      _tmpSky.copy(_skyDay).lerp(_skyDusk, late);
      _tmpHemi.copy(_hemiDay).lerp(_hemiDusk, late);
      _tmpGround.copy(_groundDay).lerp(_groundNight, late * 0.35);
      _tmpDir.copy(_dirDay).lerp(_dirDusk, late);
      sunIntensity = THREE.MathUtils.lerp(0.94, 0.54, late);
      hemiIntensity = THREE.MathUtils.lerp(1.02, 0.64, late);
      starOpacity = 0;
    } else {
      // Sunset -> Midnight
      const k = (t - 0.75) / 0.25;
      const smooth = k * k * (3 - 2 * k);
      _tmpSky.copy(_skyDusk).lerp(_skyMidnight, smooth);
      _tmpHemi.copy(_hemiDusk).lerp(_hemiMidnight, smooth);
      _tmpGround.copy(_groundDay).lerp(_groundNight, 0.35 + smooth * 0.65);
      _tmpDir.copy(_dirDusk).lerp(_dirNight, smooth);
      sunIntensity = THREE.MathUtils.lerp(0.54, 0.12, smooth);
      hemiIntensity = THREE.MathUtils.lerp(0.64, 0.38, smooth);
      starOpacity = THREE.MathUtils.lerp(0.05, 0.9, Math.max(0, (k - 0.2) / 0.8));
    }

    const headBlock = this.world.getBlock(
      Math.floor(this.camera.position.x),
      Math.floor(this.camera.position.y),
      Math.floor(this.camera.position.z)
    );
    const cameraUnderwater = headBlock === BLOCKS.WATER;
    const underwaterClear = cameraUnderwater || (this.isMermaidTransformed && this.player.inWater);

    if (underwaterClear) {
      _tmpSky.set(this.isMermaidTransformed ? '#0ea5e9' : '#0369a1').lerp(_underwaterTeal, 0.48);
      (this.scene.background as THREE.Color).copy(_tmpSky);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(_tmpSky);
        this.scene.fog.near = 22;
        this.scene.fog.far = this.isMermaidTransformed ? 68 : 42;
      }
      this.hemiLight.color.set(this.isMermaidTransformed ? '#cffafe' : '#7dd3fc');
      this.hemiLight.groundColor.set('#0e7490');
      this.hemiLight.intensity = Math.max(hemiIntensity, this.isMermaidTransformed ? 1.22 : 0.92);
    } else {
      (this.scene.background as THREE.Color).copy(_tmpSky);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(_tmpSky);
        this.scene.fog.near = 96;
        this.scene.fog.far = 215;
      }
      this.hemiLight.color.copy(_tmpHemi);
      this.hemiLight.groundColor.copy(_tmpGround);
      this.hemiLight.intensity = hemiIntensity;
    }
    this.dirLight.color.copy(_tmpDir);
    this.dirLight.intensity = sunIntensity;

    const angle = (t - 0.25) * Math.PI * 2;
    const orbitDist = 72;
    const sunDx = Math.cos(angle);
    const sunDy = Math.sin(angle);
    const sunDz = 0.28;
    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    this.sunMesh.position.set(px + sunDx * orbitDist, py + sunDy * orbitDist, pz + sunDz * orbitDist);
    this.sunMesh.lookAt(px, py, pz);
    this.sunMesh.visible = sunDy > -0.18;

    this.moonMesh.position.set(px - sunDx * orbitDist, py - sunDy * orbitDist, pz - sunDz * orbitDist);
    this.moonMesh.lookAt(px, py, pz);
    this.moonMesh.visible = -sunDy > -0.18;

    // Position directional light and shadow frustum centered around player
    this.dirLight.target.position.set(px, py, pz);
    if (sunDy >= -0.05) {
      this.dirLight.position.set(px + sunDx * 36, py + Math.max(18, sunDy * 52), pz + sunDz * 28);
    } else {
      this.dirLight.position.set(px - sunDx * 36, py + Math.max(18, -sunDy * 46), pz - sunDz * 28);
    }

    this.starPoints.position.set(px, py * 0.5, pz);
    this.starPoints.visible = starOpacity > 0.02;
    this.starMat.opacity = starOpacity;

    if (this.underwaterGodRaysGroup) {
      const showRays = underwaterClear && sunDy > -0.15;
      this.underwaterGodRaysGroup.visible = showRays;
      if (showRays) {
        this.underwaterGodRaysGroup.position.set(px, SEA_LEVEL + 0.25, pz);
        this.underwaterGodRaysGroup.rotation.y = Math.sin(performance.now() * 0.00025) * 0.22;
        this.underwaterGodRayMat.opacity =
          (this.isMermaidTransformed ? 0.34 : 0.26) * Math.max(0.25, Math.min(1, sunIntensity + 0.2));
      }
    }
  }

  private _afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private _scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this._afterDraw(this._loop);
    } else {
      this.frameId = requestAnimationFrame(this._loop);
    }
  }

  private _createSignTexture(text: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c89b63';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#6b421f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#2e1a09';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const rawLines = text.split('\n').slice(0, 3);
    const lines: string[] = [];
    for (const raw of rawLines) {
      if (raw.length <= 16) lines.push(raw);
      else {
        lines.push(raw.slice(0, 16));
        if (lines.length < 3) lines.push(raw.slice(16, 32));
      }
    }
    const lineHeight = 32;
    const startY = 64 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, 128, startY + i * lineHeight, 224);
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  private _clearSignSprites(): void {
    for (const entry of this.signSprites.values()) {
      this.scene.remove(entry.sprite);
      (entry.sprite.material as THREE.SpriteMaterial).dispose();
      entry.tex.dispose();
    }
    this.signSprites.clear();
  }

  private _refreshSignSprites(): void {
    const coords = this.world.getLoadedSignCoords();
    const activeKeys = new Set<string>();
    for (const { x, y, z } of coords) {
      const text = this.world.getSignText(x, y, z);
      if (!text.trim()) continue;
      const key = `${x},${y},${z}`;
      activeKeys.add(key);
      const existing = this.signSprites.get(key);
      if (existing) {
        if (existing.text !== text) {
          existing.tex.dispose();
          existing.tex = this._createSignTexture(text);
          const mat = existing.sprite.material as THREE.SpriteMaterial;
          mat.map = existing.tex;
          mat.needsUpdate = true;
          existing.text = text;
        }
      } else {
        const tex = this._createSignTexture(text);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(x + 0.5, y + 1.15, z + 0.5);
        sprite.scale.set(1.05, 0.52, 1);
        this.scene.add(sprite);
        this.signSprites.set(key, { sprite, tex, text });
      }
    }
    for (const [key, entry] of this.signSprites.entries()) {
      if (!activeKeys.has(key)) {
        this.scene.remove(entry.sprite);
        (entry.sprite.material as THREE.SpriteMaterial).dispose();
        entry.tex.dispose();
        this.signSprites.delete(key);
      }
    }
  }

  private _createDataUrlTexture(dataUrl: string): THREE.Texture {
    const img = new Image();
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    img.onload = () => {
      tex.needsUpdate = true;
    };
    img.src = dataUrl;
    return tex;
  }

  private _clearMediaOverlays(): void {
    for (const entry of this.frameOverlays.values()) {
      this.scene.remove(entry.mesh);
      entry.mat.dispose();
      entry.tex.dispose();
    }
    this.frameOverlays.clear();

    for (const entry of this.easelOverlays.values()) {
      this.scene.remove(entry.group);
      entry.mat.dispose();
      entry.tex.dispose();
    }
    this.easelOverlays.clear();
  }

  private _refreshMediaOverlays(): void {
    // 1. Picture Frame Photo Overlays
    const frameCoords = this.world.getLoadedFrameCoords();
    const activeFrames = new Set<string>();
    for (const { x, y, z, facing } of frameCoords) {
      const dataUrl = this.world.getFramePhoto(x, y, z);
      if (!dataUrl) continue;
      const key = `${x},${y},${z}`;
      activeFrames.add(key);
      const existing = this.frameOverlays.get(key);
      if (existing && existing.dataUrl === dataUrl && existing.facing === facing) {
        continue;
      }
      if (existing) {
        this.scene.remove(existing.mesh);
        existing.mat.dispose();
        existing.tex.dispose();
        this.frameOverlays.delete(key);
      }
      const tex = this._createDataUrlTexture(dataUrl);
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
      const geo = AssetCache.getPlaneGeo(0.64, 0.60);
      let meshObj: THREE.Object3D;
      if (facing === 'floor') {
        const g = new THREE.Group();
        const fMesh = new THREE.Mesh(geo, mat);
        fMesh.position.set(x + 0.5, y + 0.55, z + 0.544);
        const bMesh = new THREE.Mesh(geo, mat);
        bMesh.position.set(x + 0.5, y + 0.55, z + 0.426);
        bMesh.rotation.y = Math.PI;
        g.add(fMesh, bMesh);
        meshObj = g;
      } else {
        const m = new THREE.Mesh(geo, mat);
        if (facing === 'pz') {
          m.position.set(x + 0.5, y + 0.5, z + 0.084);
        } else if (facing === 'nz') {
          m.position.set(x + 0.5, y + 0.5, z + 0.916);
          m.rotation.y = Math.PI;
        } else if (facing === 'px') {
          m.position.set(x + 0.084, y + 0.5, z + 0.5);
          m.rotation.y = Math.PI / 2;
        } else {
          m.position.set(x + 0.916, y + 0.5, z + 0.5);
          m.rotation.y = -Math.PI / 2;
        }
        meshObj = m;
      }
      this.scene.add(meshObj);
      this.frameOverlays.set(key, { mesh: meshObj, mat, tex, dataUrl, facing });
    }
    for (const [key, entry] of this.frameOverlays.entries()) {
      if (!activeFrames.has(key)) {
        this.scene.remove(entry.mesh);
        entry.mat.dispose();
        entry.tex.dispose();
        this.frameOverlays.delete(key);
      }
    }

    // 2. Painting Easel Canvas Overlays
    const easelCoords = this.world.getLoadedEaselCoords();
    const activeEasels = new Set<string>();
    for (const { x, y, z } of easelCoords) {
      const dataUrl = this.world.getEaselDrawing(x, y, z);
      if (!dataUrl) continue;
      const key = `${x},${y},${z}`;
      activeEasels.add(key);
      const existing = this.easelOverlays.get(key);
      if (existing && existing.dataUrl === dataUrl) {
        continue;
      }
      if (existing) {
        this.scene.remove(existing.group);
        existing.mat.dispose();
        existing.tex.dispose();
        this.easelOverlays.delete(key);
      }
      const tex = this._createDataUrlTexture(dataUrl);
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
      const geo = AssetCache.getPlaneGeo(0.70, 0.70);
      const group = new THREE.Group();
      const frontPlane = new THREE.Mesh(geo, mat);
      frontPlane.position.set(x + 0.5, y + 0.84, z + 0.525);
      const backPlane = new THREE.Mesh(geo, mat);
      backPlane.position.set(x + 0.5, y + 0.84, z + 0.435);
      backPlane.rotation.y = Math.PI;
      group.add(frontPlane, backPlane);
      this.scene.add(group);
      this.easelOverlays.set(key, { group, mat, tex, dataUrl });
    }
    for (const [key, entry] of this.easelOverlays.entries()) {
      if (!activeEasels.has(key)) {
        this.scene.remove(entry.group);
        entry.mat.dispose();
        entry.tex.dispose();
        this.easelOverlays.delete(key);
      }
    }
  }

  private _updateFurnaces(dt: number): void {
    let anyChanged = false;
    for (const f of this.furnaces.values()) {
      const recipe = f.inputId !== null && f.inputCount > 0 ? FURNACE_SMELTABLES[f.inputId] : undefined;
      const canStackOutput =
        recipe &&
        (f.outputId === null || f.outputId === recipe.outputId) &&
        f.outputCount < 64;

      const wasBurning = f.burnTime > 0;
      if (f.burnTime > 0) {
        f.burnTime = Math.max(0, f.burnTime - dt);
      }

      if (f.burnTime <= 0 && canStackOutput && f.fuelId !== null && f.fuelCount > 0) {
        const fuelDur = FURNACE_FUELS[f.fuelId] ?? 0;
        if (fuelDur > 0) {
          f.fuelCount -= 1;
          if (f.fuelCount <= 0) f.fuelId = null;
          f.burnTime = fuelDur;
          f.maxBurnTime = fuelDur;
          anyChanged = true;
        }
      }

      if (f.burnTime > 0 && canStackOutput && recipe) {
        f.maxCookTime = recipe.durationSec;
        f.cookTime += dt;
        if (f.cookTime >= f.maxCookTime) {
          f.cookTime = 0;
          f.inputCount -= 1;
          if (f.inputCount <= 0) f.inputId = null;
          f.outputId = recipe.outputId;
          f.outputCount += 1;
          anyChanged = true;
          this.sound.playOvenDing();
          this.particles.emitOvenCookingFx(f.x + 0.5, f.y + 1.0, f.z + 0.5, 6);
          if (
            recipe.outputId === BLOCKS.BREAD ||
            recipe.outputId === BLOCKS.COOKED_MEAT ||
            recipe.outputId === BLOCKS.COOKED_FISH ||
            recipe.outputId === BLOCKS.COOKED_CHICKEN ||
            recipe.outputId === BLOCKS.BAKED_POTATO
          ) {
            this.rivalBots?.notifyWarmFoodCooked(f.x, f.y, f.z, recipe.outputId);
          }
        }
      } else if (!canStackOutput && f.cookTime > 0) {
        f.cookTime = 0;
      }

      const hasKitchenJob = this.kitchenJobs.has(f.key);
      const isBurning = f.burnTime > 0 || hasKitchenJob;
      if (isBurning !== wasBurning || hasKitchenJob) {
        const curBlock = this.world.getBlock(f.x, f.y, f.z);
        if (isBurning && curBlock === BLOCKS.OVEN) {
          this.world.setBlock(f.x, f.y, f.z, BLOCKS.OVEN_ON, false, true);
        } else if (!isBurning && curBlock === BLOCKS.OVEN_ON) {
          this.world.setBlock(f.x, f.y, f.z, BLOCKS.OVEN, false, true);
        }
        anyChanged = true;
      }

      if (isBurning || anyChanged) {
        this.eventBus.emit('furnace:sync', { ...f });
      }
    }

    // Tick Kitchen Cooking & Bakery Jobs
    for (const [jobKey, job] of Array.from(this.kitchenJobs.entries())) {
      job.elapsed += dt;
      if (job.elapsed >= job.duration) {
        this.kitchenJobs.delete(jobKey);
        this.addBagItem(job.outputId, job.outputCount);
        const f = this.furnaces.get(jobKey);
        if (f && f.burnTime <= 0 && this.world.getBlock(job.x, job.y, job.z) === BLOCKS.OVEN_ON) {
          this.world.setBlock(job.x, job.y, job.z, BLOCKS.OVEN, false, true);
        }
        this.sound.playOvenDing();
        this.particles.emitOvenCookingFx(job.x + 0.5, job.y + 1.0, job.z + 0.5, 10);
        const itemLabel = BLOCK_META[job.outputId]?.name ?? 'Yemek';
        this.eventBus.emit('ui:toast', `🔔 ${itemLabel} pişti! (+${job.outputCount} çantana eklendi)`);
        this.rivalBots?.notifyWarmFoodCooked(job.x, job.y, job.z, job.outputId);
        this._emitKitchenSync(jobKey);
      } else if (this.kitchenStationOpen?.key === jobKey) {
        this._emitKitchenSync(jobKey);
      }
    }

    this.furnaceSaveTimer += dt;
    if (anyChanged || this.furnaceSaveTimer >= 4.0) {
      this.furnaceSaveTimer = 0;
      if (anyChanged) this._saveRoomFeatures();
    }
  }

  private _updateSurvivalStats(dt: number): void {
    // Fall damage detection (disabled when flying rocket, parachute open, riding hoverboard/dino, or sitting)
    const fallProtected =
      this.rocketFlying ||
      this.parachuteActive ||
      this.activeVehicle === 'hoverboard' ||
      this.mountedDinoId !== null ||
      this.player.pose !== 'stand';
    if (!fallProtected && this.player.onGround && !this.wasOnGround && this.prevVelY < -13.5) {
      const feetBlock = this.world.getBlock(
        Math.floor(this.player.position.x),
        Math.floor(this.player.position.y + 0.1),
        Math.floor(this.player.position.z)
      );
      if (feetBlock !== BLOCKS.WATER) {
        const dmg = Math.round((Math.abs(this.prevVelY) - 12.5) * 4.2);
        if (dmg > 0) {
          this.health = Math.max(0, this.health - dmg);
          this.sound.playBreak(true);
          this.eventBus.emit('ui:toast', `Düşme hasarı: -${dmg} Can`);
        }
      }
    }
    this.wasOnGround = this.player.onGround;
    this.prevVelY = this.player.velocity.y;

    if (this.waterBreathingTimer > 0) {
      this.waterBreathingTimer = Math.max(0, this.waterBreathingTimer - dt);
    }

    const headBlock = this.world.getBlock(
      Math.floor(this.player.position.x),
      Math.floor(this.player.position.y + this.player.eyeOffset),
      Math.floor(this.player.position.z)
    );
    if (this.isMermaidTransformed || this.waterBreathingTimer > 0) {
      this.oxygen = 100;
    } else if (headBlock === BLOCKS.WATER) {
      this.oxygen = Math.max(0, this.oxygen - dt * 6.5);
      if (this.oxygen <= 0) {
        this.health = Math.max(0, this.health - dt * 5.0);
      }
    } else {
      this.oxygen = Math.min(100, this.oxygen + dt * 28);
    }

    // Stamina drain while running/swimming/mining, gentle recovery while resting (Mermaid form = unlimited underwater breath)
    const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    if (this.isMermaidTransformed && this.player.inWater) {
      this.energy = Math.min(100, this.energy + dt * 5.0);
    } else if (!this.droneActive && (horizSpeed > 1.2 || this.breakProgress > 0)) {
      this.energy = Math.max(0, this.energy - dt * 0.45);
    } else if (this.player.pose !== 'stand') {
      this.energy = Math.min(100, this.energy + dt * 3.5);
    }

    // Natural HP regen if energy >= 65
    if (this.energy >= 65 && this.health < 100 && !(headBlock === BLOCKS.WATER && this.oxygen <= 0)) {
      this.regenTimer += dt;
      if (this.regenTimer >= 2.2) {
        this.regenTimer = 0;
        this.health = Math.min(100, this.health + 1);
      }
    } else {
      this.regenTimer = 0;
    }

    if (this.health <= 0) {
      this.health = 100;
      this.energy = 80;
      this.oxygen = 100;
      this.player.position.copy(this.player.spawnPoint);
      this.player.velocity.set(0, 0, 0);
      this.eventBus.emit('ui:toast', 'Canın tükendi — başlangıç noktasına döndün!');
    }
  }

  private _updateDrone(dt: number): void {
    const move = this.input.getMovementVector();
    const fx = -Math.sin(this.input.yaw);
    const fz = -Math.cos(this.input.yaw);
    const rx = Math.cos(this.input.yaw);
    const rz = -Math.sin(this.input.yaw);

    const speed = 15.0;
    this.dronePos.x += (fx * move.y + rx * move.x) * speed * dt;
    this.dronePos.z += (fz * move.y + rz * move.x) * speed * dt;

    let vert = this.droneVertInput;
    if (this.input.isJumpHeld()) vert += 1;
    if (this.input.isDescendHeld()) vert -= 1;
    this.dronePos.y += vert * 11.0 * dt;

    const minGround = this.world.findSurfaceY(this.dronePos.x, this.dronePos.z) + 1.2;
    this.dronePos.y = Math.max(minGround, Math.min(CHUNK_HEIGHT + 28, this.dronePos.y));

    this.droneHoverPhase += dt * 4.5;
    this.droneMesh.position.set(
      this.dronePos.x,
      this.dronePos.y + Math.sin(this.droneHoverPhase) * 0.06,
      this.dronePos.z
    );
    this.droneMesh.rotation.y = this.input.yaw;
    for (const r of this.droneRotors) {
      r.rotation.y += dt * 36;
    }

    this.world.updateChunksAround(this.dronePos.x, this.dronePos.z);
    this._revealFogAround(this.dronePos.x, this.dronePos.z, 34);
    this.network.emitDroneState(true, this.dronePos.x, this.dronePos.y, this.dronePos.z, this.input.yaw);
  }

  private _updateExternalCamera(): void {
    if (this.activeTelescope) {
      if (this.camera.fov !== 22) {
        this.camera.fov = 22;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(this.activeTelescope.x, this.activeTelescope.y, this.activeTelescope.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.input.yaw;
      this.camera.rotation.x = this.input.pitch;
      return;
    }
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }

    const yaw = this.input.yaw;
    const pitch = this.input.pitch;
    const lookX = -Math.sin(yaw) * Math.cos(pitch);
    const lookY = Math.sin(pitch);
    const lookZ = -Math.cos(yaw) * Math.cos(pitch);

    const targetX = this.droneActive ? this.dronePos.x : this.player.position.x;
    const targetY = this.droneActive
      ? this.dronePos.y + 0.15
      : this.activeCustomRide?.kind === 'boat'
        ? this.player.position.y + 1.85
        : this.player.position.y + 1.48 + this.player.mountOffsetY;
    const targetZ = this.droneActive ? this.dronePos.z : this.player.position.z;

    const desiredDist = this.droneActive
      ? 3.8
      : this.activeCustomRide?.kind === 'boat'
        ? this.activeCustomRide.id === 'boat-sailboat'
          ? 8.2
          : 6.2
        : this.activeCustomRide?.kind === 'ferris' || this.activeCustomRide?.kind === 'carousel'
          ? 5.2
          : 3.6;
    let safeDist = desiredDist;
    const step = 0.25;
    for (let d = 0.5; d <= desiredDist; d += step) {
      const cx = targetX - lookX * d;
      const cy = targetY - lookY * d;
      const cz = targetZ - lookZ * d;
      const b = this.world.getBlock(Math.floor(cx), Math.floor(cy), Math.floor(cz));
      if (b !== BLOCKS.AIR && b !== BLOCKS.WATER && BLOCK_META[b]?.solid) {
        safeDist = Math.max(0.45, d - 0.35);
        break;
      }
    }

    this.camera.position.set(
      targetX - lookX * safeDist,
      targetY - lookY * safeDist,
      targetZ - lookZ * safeDist
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = yaw;
    this.camera.rotation.x = pitch;
  }

  private _loop = (): void => {
    if (this.destroyed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.jumpBoostTimer > 0) this.jumpBoostTimer = Math.max(0, this.jumpBoostTimer - dt);
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.player.pose !== 'stand' || this.droneActive) {
      this.mountedUnicorn = false;
      this.mountedDinoId = null;
      this.dismountVehicle(true);
    }

    const wasMermaid = this.isMermaidTransformed;
    this.isMermaidTransformed =
      this.mermaidNecklaceOn &&
      this.player.inWater &&
      !this.mountedVehicleId &&
      !this.rocketFlying &&
      !this.droneActive;

    if (this.isMermaidTransformed && !wasMermaid && this.cameraMode === 'first' && !this.droneActive) {
      this.cameraMode = 'third';
      this.autoThirdPersonForMermaid = true;
      this._syncViewModeVisibility();
    } else if (!this.isMermaidTransformed && wasMermaid && this.autoThirdPersonForMermaid) {
      this.autoThirdPersonForMermaid = false;
      if (this.cameraMode === 'third' && !this.droneActive) {
        this.cameraMode = 'first';
        this._syncViewModeVisibility();
      }
    }

    if (this.parachuteActive && (this.player.onGround || this.player.inWater)) {
      this.parachuteActive = false;
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', 'Paraşüt güvenli inişle kapandı!');
    }

    const mountedDino = this.mountedDinoId ? this.dinosaurs.find((d) => d.id === this.mountedDinoId) ?? null : null;
    if (this.mountedDinoId && !mountedDino) {
      this.mountedDinoId = null;
    }

    const potionSpeed = this.speedBoostTimer > 0 ? 1.65 : 1;
    const unicornSpeed = this.mountedUnicorn ? 1.75 : 1;
    const dinoSpeed = mountedDino ? 1.65 : 1;
    const carSpeed = this.activeVehicle === 'car' ? 2.15 : 1;
    const hoverSpeed = this.activeVehicle === 'hoverboard' ? 1.85 : 1;
    const mermaidSwimSpeed = this.isMermaidTransformed ? 1.65 : 1;

    this.player.rocketFlightMode = this.rocketFlying;
    this.player.parachuteActive = this.parachuteActive;
    this.player.hoverWater = this.activeVehicle === 'hoverboard';
    this.player.isCarDriving = this.activeVehicle === 'car';
    this.player.isMermaidMode = this.isMermaidTransformed;
    this.player.speedMultiplier = Math.min(
      2.8,
      potionSpeed * unicornSpeed * dinoSpeed * carSpeed * hoverSpeed * mermaidSwimSpeed
    );
    this.player.jumpMultiplier = (this.jumpBoostTimer > 0 ? 1.68 : 1) * (this.mountedUnicorn ? 1.22 : 1);
    this.player.mountOffsetY = this.mountedUnicorn
      ? 0.55
      : mountedDino
        ? mountedDino.getRiderHeightOffset()
        : this.activeVehicle === 'hoverboard'
          ? 0.14
          : this.activeVehicle === 'car'
            ? 0.25
            : 0;

    const mountedVehicleEntity = this.mountedVehicleId
      ? this.vehicleSystem.vehicles.get(this.mountedVehicleId) ?? null
      : null;

    this.player.avatarModState = {
      isMermaidTransformed: this.isMermaidTransformed,
      astronautHelmetOn: this.astronautHelmetOn,
      mermaidNecklaceOn: this.mermaidNecklaceOn,
      mermaidNecklaceColor: this.mermaidNecklaceColor,
      parachuteActive: this.parachuteActive,
      ridingVehicleType: mountedVehicleEntity
        ? mountedVehicleEntity.type === 'minecart'
          ? 'car'
          : mountedVehicleEntity.type
        : this.activeVehicle !== 'none'
          ? this.activeVehicle
          : this.rocketFlying
            ? 'rocket'
            : 'none',
    };

    this.player.update(dt);
    if (!this.activeCustomRide && !this.droneActive) {
      this.fairytalePalace.resolvePlayerCollision(this.player.position, this.player.radius, this.player.velocity);
      this.secretWorld.resolvePlayerCollision(this.player.position, this.player.radius, this.player.velocity);
    }
    if (this.activeTelescope) {
      this.activeTelescope.elapsed += dt;
      if (
        this.activeTelescope.elapsed > 0.35 &&
        (this.input.jumpRequested || this.input.keys.has('Space') || this.input.keys.has('Escape'))
      ) {
        this.input.jumpRequested = false;
        this.exitTelescopeView(false);
      }
    }
    this._updateSurvivalStats(dt);

    const p = this.player.position;
    const nightFactor =
      this.timeOfDay < 0.24 || this.timeOfDay > 0.76
        ? 1
        : this.timeOfDay < 0.3 || this.timeOfDay > 0.7
          ? 0.5
          : 0;

    this.fairytalePalace.update(dt, now * 0.001, nightFactor, p);
    this.secretWorld.update(dt, now * 0.001, p);
    this.boatSystem.update(
      dt,
      now * 0.001,
      nightFactor,
      this.activeCustomRide?.kind === 'boat' ? this.activeCustomRide.id : null,
      this.particles,
      this.sound
    );
    this.trainSystem.update(dt, now * 0.001, nightFactor, p, this.particles, this.sound);

    // Free Walkable Train Support: carry walking player smoothly with moving carriages!
    if (!this.activeCustomRide && !this.droneActive) {
      const carInfo = this.trainSystem.getCarAtWorldPos(p);
      if (carInfo && carInfo.isInside) {
        this.player.position.add(this.trainSystem.trainDeltaPos);
        if (this.player.position.y < carInfo.floorWorldY) {
          this.player.position.y = carInfo.floorWorldY;
          this.player.velocity.y = Math.max(0, this.player.velocity.y);
          this.player.onGround = true;
        }
      }
    }

    this.amusementPark.update(
      dt,
      now * 0.001,
      nightFactor,
      p,
      this.sound,
      this.activeCustomRide?.kind === 'carousel'
    );

    if (this.activeCustomRide) {
      this._updateActiveCustomRide(dt);
    }

    // Musical Note Block Stepping & Jumping Synth
    if (!this.droneActive && this.player.onGround) {
      const nbx = Math.floor(p.x);
      const nby = Math.floor(p.y - 0.15);
      const nbz = Math.floor(p.z);
      const underId = this.world.getBlock(nbx, nby, nbz);
      const noteCfg = NOTE_BLOCK_CONFIG[underId];
      if (noteCfg) {
        const nbKey = `${nbx},${nby},${nbz}`;
        if ((nbKey !== this.lastNoteBlockKey || !this.prevNoteOnGround) && now - this.lastNotePlayAt > 85) {
          this.lastNotePlayAt = now;
          this.lastNoteBlockKey = nbKey;
          this.sound.playNoteBlock(noteCfg.freq);
          this.noteGlowMat.color.set(noteCfg.color);
          this.noteGlowMesh.position.set(nbx + 0.5, nby + 0.5, nbz + 0.5);
          this.noteGlowMesh.visible = true;
          this.noteGlowTimer = 0.38;
          this.particles.emitBurst(nbx + 0.5, nby + 1.05, nbz + 0.5, noteCfg.color, 6);
        }
      } else {
        this.lastNoteBlockKey = '';
      }
    } else if (!this.player.onGround) {
      // Keep lastNoteBlockKey so landing back on same note block replays cleanly
    }
    this.prevNoteOnGround = this.player.onGround;
    if (this.noteGlowTimer > 0) {
      this.noteGlowTimer = Math.max(0, this.noteGlowTimer - dt);
      if (this.noteGlowTimer > 0) {
        this.noteGlowMat.opacity = (this.noteGlowTimer / 0.38) * 0.45;
      } else {
        this.noteGlowMesh.visible = false;
      }
    }
    const horizSpeedNow = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    // Natural surface-aware footsteps & gentle coastal/underwater/fairytale ambience
    if (
      !this.droneActive &&
      !this.rocketFlying &&
      !mountedVehicleEntity &&
      !this.mountedUnicorn &&
      !mountedDino &&
      this.activeVehicle === 'none' &&
      this.player.pose === 'stand'
    ) {
      const movedDist = Math.hypot(p.x - this.footstepPrevX, p.z - this.footstepPrevZ);
      this.footstepPrevX = p.x;
      this.footstepPrevZ = p.z;
      if (this.player.inWater && horizSpeedNow > 0.35) {
        this.footstepWaterTimer -= dt;
        if (this.footstepWaterTimer <= 0) {
          this.footstepWaterTimer = Math.max(0.28, 0.56 - horizSpeedNow * 0.04);
          this.sound.playFootstep('water');
        }
      } else if (this.player.onGround && horizSpeedNow > 0.35) {
        this.footstepDistAccum += movedDist;
        if (this.footstepDistAccum >= 1.68) {
          this.footstepDistAccum = 0;
          const underBlock = this.world.getBlock(
            Math.floor(p.x),
            Math.floor(p.y - 0.15),
            Math.floor(p.z)
          );
          this.sound.playFootstep(this._classifyFootstepSurface(underBlock));
        }
      } else {
        this.footstepDistAccum = Math.min(this.footstepDistAccum, 1.0);
      }
    } else {
      this.footstepPrevX = p.x;
      this.footstepPrevZ = p.z;
    }

    this.coastCheckTimer -= dt;
    if (this.coastCheckTimer <= 0) {
      this.coastCheckTimer = 0.32;
      this.nearCoastWater = this._detectNearbySea(p.x, p.z);
    }
    this.sound.updateAmbience(dt, {
      inWater: this.player.inWater && !this.droneActive,
      nearCoastWater: this.nearCoastWater,
      musicAllowed: !this.destroyed,
    });

    if (mountedVehicleEntity) {
      mountedVehicleEntity.syncMounted(p.x, p.y, p.z, this.input.yaw, horizSpeedNow, dt);
      this.mountedVehicleSyncTimer += dt;
      if (this.mountedVehicleSyncTimer >= 0.18 && (horizSpeedNow > 0.15 || this.rocketFlying)) {
        this.mountedVehicleSyncTimer = 0;
        this.network.emitVehicleUpdate({
          id: mountedVehicleEntity.id,
          type: mountedVehicleEntity.type,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: this.input.yaw,
          ownerId: mountedVehicleEntity.ownerId,
        });
      }
    }

    if (this.rocketFlying) {
      this.rocketExhaustTimer += dt;
      if (this.rocketExhaustTimer >= 0.045) {
        this.rocketExhaustTimer = 0;
        this.particles.emitRocketExhaust(p.x, p.y + 0.05, p.z, 5);
      }
    }

    if (this.droneActive) {
      this._updateDrone(dt);
    } else {
      this.world.updateChunksAround(p.x, p.z);
      this._revealFogAround(p.x, p.z, 24);
      this.shipQuestCheckTimer -= dt;
      if (this.shipQuestCheckTimer <= 0) {
        this.shipQuestCheckTimer = 0.6;
        if (p.y >= 19.5 && p.y <= 26) {
          const onShip1 = p.x >= -48 && p.x <= -24 && p.z >= 114 && p.z <= 122;
          const onShip2 = p.x >= -45 && p.x <= -23 && p.z >= 139 && p.z <= 147;
          const onShip3 = p.x >= -66 && p.x <= -42 && p.z >= 101 && p.z <= 109;
          if (onShip1 || onShip2 || onShip3) {
            const res = advanceCityQuest('board_merchant_ship', 1);
            if (res.justCompleted) {
              this.eventBus.emit('cityQuests:updated', res.state);
              this.sound.playDiscovery();
              this.eventBus.emit('ui:toast', '🎉 Görev Tamamlandı: Büyük Yelkenli Gemiye Çık! Ödülünü Görevler sekmesinden giyebilirsin!');
            }
          }
        }
      }
    }

    const fullSwimSpeed = Math.hypot(
      this.player.velocity.x,
      this.player.velocity.y,
      this.player.velocity.z
    );

    if (this.localAvatar.root.visible) {
      const isMoving = !this.droneActive && !this.activeCustomRide && horizSpeedNow > 0.25;
      const seatedOnMount =
        this.mountedUnicorn ||
        Boolean(mountedDino) ||
        Boolean(mountedVehicleEntity?.type === 'car') ||
        this.activeCustomRide?.kind === 'train' ||
        this.activeCustomRide?.kind === 'ferris' ||
        this.activeCustomRide?.kind === 'carousel';
      const rideYaw =
        this.activeCustomRide?.kind === 'boat'
          ? this.boatSystem.getBoatById(this.activeCustomRide.id)?.yaw ?? this.input.yaw
          : this.activeCustomRide
            ? this._getCustomRideAvatarYaw()
            : this.input.yaw;
      this.localAvatar.setTarget({
        x: p.x,
        y: p.y + this.player.mountOffsetY,
        z: p.z,
        yaw: rideYaw,
        pitch: this.input.pitch,
        isMoving,
        swimSpeed: fullSwimSpeed,
        pose: seatedOnMount ? 'sit' : this.player.pose,
        heldItemId: this.droneActive ? BLOCKS.DRONE_ITEM : this.hotbarBlocks[this.selectedSlot],
        isMermaidTransformed: this.isMermaidTransformed,
        astronautHelmetOn: this.astronautHelmetOn,
        mermaidNecklaceOn: this.mermaidNecklaceOn,
        mermaidNecklaceColor: this.mermaidNecklaceColor,
        parachuteActive: this.parachuteActive,
        // Keep peerVehicleGroup hidden on local avatar if already seated on real PlacedVehicleEntity
        ridingVehicleType: mountedVehicleEntity ? 'none' : this.player.avatarModState.ridingVehicleType,
      });
      this.localAvatar.update(dt);
    }

    // Underwater buoyant bubble trail behind gliding mermaid or submerged player
    if (this.player.inWater && !this.droneActive) {
      this.swimBubbleTimer -= dt;
      if (this.swimBubbleTimer <= 0) {
        if (this.isMermaidTransformed) {
          this.swimBubbleTimer = fullSwimSpeed > 3.5 ? 0.09 : 0.24;
          if (this.localAvatar.root.visible) {
            this.localAvatar.getMermaidTailTipWorldPos(this._tailTipTmp);
            this.particles.emitBubbles(
              this._tailTipTmp.x,
              Math.min(SEA_LEVEL - 0.15, this._tailTipTmp.y),
              this._tailTipTmp.z,
              fullSwimSpeed > 3.5 ? 3 : 2,
              SEA_LEVEL + 0.05
            );
          } else {
            this.particles.emitBubbles(p.x, Math.min(SEA_LEVEL - 0.15, p.y + 0.8), p.z, 2, SEA_LEVEL + 0.05);
          }
        } else {
          this.swimBubbleTimer = 0.36;
          this.particles.emitBubbles(p.x, Math.min(SEA_LEVEL - 0.15, p.y + 1.45), p.z, 1, SEA_LEVEL + 0.05);
        }
      }
    } else {
      this.swimBubbleTimer = 0;
    }

    // Update lightweight player ground blob shadow
    if (this.droneActive) {
      this.playerShadowMesh.visible = false;
    } else {
      const bx = Math.floor(p.x);
      const bz = Math.floor(p.z);
      const startY = Math.min(CHUNK_HEIGHT - 1, Math.floor(p.y + 0.25));
      let shadowGroundY = -1;
      for (let sy = startY; sy >= Math.max(0, startY - 10); sy--) {
        const b = this.world.getBlock(bx, sy, bz);
        if (b !== BLOCKS.AIR && b !== BLOCKS.WATER && BLOCK_META[b]?.solid) {
          shadowGroundY = sy + 1;
          break;
        }
      }
      if (shadowGroundY >= 0) {
        const dist = Math.max(0, p.y - shadowGroundY);
        const s = Math.max(0.35, 1.0 - dist * 0.08);
        this.playerShadowMesh.visible = true;
        this.playerShadowMesh.position.set(p.x, shadowGroundY + 0.02, p.z);
        this.playerShadowMesh.scale.set(s, s, 1);
      } else {
        this.playerShadowMesh.visible = false;
      }
    }

    if (this.player.externalCameraControl) {
      this._updateExternalCamera();
    }

    this._updateDayNightCycle(dt);
    this._updateFurnaces(dt);

    const isDaylight = this.timeOfDay >= 0.22 && this.timeOfDay <= 0.78;
    this.world.tickCrops(dt, isDaylight);

    if (this.fishingCooldown > 0) this.fishingCooldown = Math.max(0, this.fishingCooldown - dt);
    if (this.toolWarnCooldown > 0) this.toolWarnCooldown = Math.max(0, this.toolWarnCooldown - dt);

    const CULL_SIM_SQ = 3600; // 60 blocks
    const CULL_VIS_SQ = 4096; // 64 blocks

    for (const v of this.villagers) {
      const dSq = (v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2;
      v.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_SIM_SQ) {
        v.update(dt, this.world, this.timeOfDay, p);
      }
    }

    for (const a of this.animals) {
      const dSq = (a.position.x - p.x) ** 2 + (a.position.z - p.z) ** 2;
      a.root.visible = a.alive && dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_SIM_SQ) {
        const ev = a.update(dt, this.world, p);
        if (ev.laidEggAt && this.eggs.length < 18) {
          this.eggs.push(new EggPickup(ev.laidEggAt.x, ev.laidEggAt.y, ev.laidEggAt.z, this.scene));
        }
      }
    }

    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i];
      const dSq = (egg.position.x - p.x) ** 2 + (egg.position.z - p.z) ** 2;
      egg.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq > CULL_SIM_SQ) continue;
      egg.update(dt);
      const dEgg = Math.hypot(egg.position.x - p.x, egg.position.y - p.y, egg.position.z - p.z);
      if (dEgg < 1.55) {
        this.eggs.splice(i, 1);
        egg.dispose(this.scene);
        this.addBagItem(BLOCKS.EGG, 1);
        this.sound.playPlace(false);
        this.eventBus.emit('ui:toast', '+1 Yumurta toplandı!');
      }
    }

    for (const f of this.fishes) {
      const dSq = (f.position.x - p.x) ** 2 + (f.position.z - p.z) ** 2;
      f.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_SIM_SQ) {
        f.update(dt, this.world);
      }
    }

    const playerMoving = horizSpeedNow > 0.25;
    for (const pet of this.pets) {
      const isRidingPet = this.mountedUnicorn && pet.species === 'unicorn';
      const dSq = (pet.position.x - p.x) ** 2 + (pet.position.z - p.z) ** 2;
      pet.root.visible = isRidingPet || dSq <= CULL_VIS_SQ;
      if (isRidingPet || dSq <= CULL_SIM_SQ) {
        pet.update(dt, this.world, p, this.input.yaw, isRidingPet, playerMoving);
      }
    }
    for (const dino of this.dinosaurs) {
      const isRidingDino = this.mountedDinoId === dino.id;
      const dSq = (dino.position.x - p.x) ** 2 + (dino.position.z - p.z) ** 2;
      dino.root.visible = isRidingDino || dSq <= CULL_VIS_SQ;
      if (isRidingDino || dSq <= CULL_SIM_SQ) {
        dino.update(dt, this.world, p, this.input.yaw, isRidingDino, playerMoving);
      }
    }
    for (const dolphin of this.dolphins) {
      const dSq = (dolphin.position.x - p.x) ** 2 + (dolphin.position.z - p.z) ** 2;
      dolphin.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_SIM_SQ) {
        dolphin.update(dt, this.world, p, this.player.inWater);
      }
    }

    this.pollinators.update(dt, this.world, p, this.timeOfDay);

    this.budgieScoutCooldown = Math.max(0, this.budgieScoutCooldown - dt);
    this.budgieTreasureHelpCooldown = Math.max(0, this.budgieTreasureHelpCooldown - dt);
    this.budgieOreHelpCooldown = Math.max(0, this.budgieOreHelpCooldown - dt);

    if (this.rivalBots) {
      const anyLockpicking = this.rivalBots.bots.some(
        (b) => b.active && b.isOnline && b.state === 'sneak_steal' && b.stealStage === 'lockpicking'
      );
      if (!anyLockpicking) {
        this.lockpickAlertNotified = false;
      }

      if (this.budgie) {
        if (this.budgieScoutCooldown <= 0) {
          const threatBot = this.rivalBots.bots.find(
            (b) =>
              b.active &&
              b.isOnline &&
              !b.profile.isHelper &&
              ((b.state === 'sneak_steal' &&
                b.stealStage !== 'lockpicking' &&
                Math.hypot(b.position.x - 8, b.position.z - 9) <= 18) ||
                (Math.hypot(b.position.x - 8, b.position.z - 9) <= 13 &&
                  Math.hypot(p.x - 8, p.z - 9) > 8))
          );
          if (threatBot) {
            this.budgieScoutCooldown = 20;
            this.budgie.triggerScoutAlert(`${threatBot.profile.name} evine yaklaşıyor!`, 5.0);
            this.sound.playBudgieChirp();
            this.particles.emitHearts(
              this.budgie.position.x,
              this.budgie.position.y + 0.4,
              this.budgie.position.z,
              5
            );
            this.eventBus.emit(
              'ui:toast',
              `🐦 Cici Kuş haber verdi: ${threatBot.profile.name} evine yaklaşıyor!`
            );
          }
        }

        if (this.activeTreasureHunt && this.budgieTreasureHelpCooldown <= 0) {
          const hDist = Math.hypot(this.activeTreasureHunt.x - p.x, this.activeTreasureHunt.z - p.z);
          if (hDist > 6) {
            const racer = this.rivalBots.bots.find(
              (b) => b.active && b.isOnline && b.state === 'race_treasure'
            );
            this.budgieTreasureHelpCooldown = racer ? 9 : 16;
            const hintMsg = racer ? `${racer.profile.name}'ten önce bu tarafa!` : 'Hazine bu yönde!';
            this.budgie.guideTowardTarget(
              this.activeTreasureHunt.x + 0.5,
              this.activeTreasureHunt.y + 1.5,
              this.activeTreasureHunt.z + 0.5,
              hintMsg,
              4.6
            );
            this.sound.playBudgieChirp();
            this.particles.emitBurst(
              this.budgie.position.x,
              this.budgie.position.y + 0.2,
              this.budgie.position.z,
              '#facc15',
              8
            );
            this.eventBus.emit(
              'ui:toast',
              `🐦 Cici Kuş yukarıdan hazineyi gördü! (${Math.round(hDist)}m ileride)`
            );
          }
        }
      }
    }

    if (this.budgie) {
      const activeBudgie = this.budgie;
      const prevBudgieState = activeBudgie.state;
      activeBudgie.update(
        dt,
        this.world,
        p,
        this.input.yaw,
        this.player.pose,
        this.player.mountOffsetY,
        this.cameraMode,
        (_phrase, phraseIdx) => {
          this.pendingBudgiePhraseIdx = phraseIdx;
          const dSq =
            (activeBudgie.position.x - p.x) ** 2 +
            (activeBudgie.position.z - p.z) ** 2;
          if (activeBudgie.state === 'shoulder' || dSq <= 256) {
            this.sound.playBudgieChirp();
          }
        }
      );

      const budgieDistSq =
        (activeBudgie.position.x - p.x) ** 2 +
        (activeBudgie.position.z - p.z) ** 2;
      activeBudgie.root.visible =
        activeBudgie.state === 'shoulder' || budgieDistSq <= CULL_VIS_SQ;

      this.budgieSyncTimer += dt;
      const syncInterval = activeBudgie.state === 'shoulder' ? 0.35 : 0.07;
      if (
        activeBudgie.state !== prevBudgieState ||
        this.pendingBudgiePhraseIdx >= 0 ||
        this.budgieSyncTimer >= syncInterval
      ) {
        this.budgieSyncTimer = 0;
        const pIdx = this.pendingBudgiePhraseIdx;
        this.pendingBudgiePhraseIdx = -1;
        this.network.emitBudgieState(
          activeBudgie.state,
          activeBudgie.position.x,
          activeBudgie.position.y,
          activeBudgie.position.z,
          activeBudgie.root.rotation.y,
          pIdx
        );
      }
    }

    if (this.rivalBots) {
      const elaVillager = this.villagers.find((v) => v.id === 'crystal-mid-merchant');
      this.rivalBots.update(
        dt,
        this.world,
        p,
        horizSpeedNow,
        this.input.yaw,
        this.network.getRemotePlayerCount(),
        this.lockedDoors,
        this._rivalCallbacks,
        {
          isNight: !isDaylight,
          playerInvisible: false,
          monsters: [],
          elaPos: elaVillager
            ? { x: elaVillager.position.x, y: elaVillager.position.y, z: elaVillager.position.z }
            : undefined,
        }
      );
    }

    this.vehicleSystem.updateIdle(dt, this.mountedVehicleId, p);

    if (this.treasureBeaconGroup?.visible) {
      this.treasureBeaconTime += dt;
      this.treasureCrystalMesh.rotation.y += dt * 1.8;
      this.treasureCrystalMesh.position.y = 2.0 + Math.sin(this.treasureBeaconTime * 3.0) * 0.24;
    }

    this.oreDrops.update(dt, p, (itemId) => {
      this.addBagItem(itemId, 1);
    });

    this.animalSoundTimer -= dt;
    if (this.animalSoundTimer <= 0) {
      this.animalSoundTimer = 6.5 + Math.random() * 5.0;
      const nearby = this.animals.filter(
        (a) => a.alive && Math.hypot(a.position.x - p.x, a.position.z - p.z) < 16
      );
      if (nearby.length > 0) {
        const pick = nearby[Math.floor(Math.random() * nearby.length)];
        if (pick.species === 'cow') this.sound.playAnimalCow();
        else if (pick.species === 'sheep') this.sound.playAnimalSheep();
        else if (pick.species === 'pig') this.sound.playAnimalPig();
        else this.sound.playAnimalChicken();
      }
    }

    this.signScanTimer -= dt;
    if (this.signScanTimer <= 0) {
      this.signScanTimer = 1.0;
      this._refreshSignSprites();
      this._refreshMediaOverlays();
    }

    const hit = this.droneActive ? null : this._getLookTarget();
    this._updateLongPressBreak(dt, hit);
    this._updateTargetVisuals(hit);
    this._updateHeldItemAnimation(dt);
    this._updateDynamicLamps(dt);
    this.particles.update(dt);
    this.network.update(dt);

    if (this._deferredSpawns.length > 0) {
      this._deferredSpawnTimer -= dt;
      if (this._deferredSpawnTimer <= 0) {
        this._deferredSpawnTimer = 0.3;
        const job = this._deferredSpawns.shift();
        if (job) job();
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.posSaveTimer += dt;
    if (this.posSaveTimer >= 3.0) {
      this.posSaveTimer = 0;
      if (
        Math.abs(p.x - this._lastSavedPosX) > 0.25 ||
        Math.abs(p.y - this._lastSavedPosY) > 0.25 ||
        Math.abs(p.z - this._lastSavedPosZ) > 0.25
      ) {
        this._lastSavedPosX = p.x;
        this._lastSavedPosY = p.y;
        this._lastSavedPosZ = p.z;
        this._savePlayerState();
      }
    }

    this.exploreSaveTimer -= dt;
    if (this.exploreSaveTimer > 0 && this.exploreSaveTimer - dt <= 0) {
      this._saveRoomFeatures();
    }

    // Throttle React HUD updates to ~4-5 Hz (200-250ms intervals)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.22 && this.onHudUpdate) {
      this.hudTimer = 0;
      const nearestVillager = this._getNearestVillagerInfo();
      const heldId = this.hotbarBlocks[this.selectedSlot];
      const lookedBudgie = this.droneActive ? null : this._findLookedAtBudgie();
      const lookedAnimal = this.droneActive ? null : this._findLookedAtAnimal();
      const lookedMod = this.droneActive ? null : this._findLookedAtModCreature();
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const lookedVehicle = this.droneActive
        ? null
        : this.vehicleSystem.findLookedAt(this.camera.position, _rayDir, 5.2, this.mountedVehicleId);
      const lookedBot = this.droneActive
        ? null
        : this.rivalBots?.findLookedAtBot(this.camera.position, _rayDir, 5.2) ?? null;

      let targetLabel = hit ? BLOCK_META[hit.blockId]?.name ?? null : null;
      if (hit && hit.blockId === BLOCKS.SIGN) {
        const travelSign = getTravelSignAt(hit.x, hit.y, hit.z);
        if (travelSign) {
          targetLabel = `${travelSign.title} · Tıkla: Hızlı Yolculuk`;
        }
      }
      let isBotHouseDoor = false;
      if (hit && (hit.blockId === BLOCKS.DOOR_CLOSED || hit.blockId === BLOCKS.DOOR_OPEN)) {
        for (const struct of HOUSE_STRUCTURES) {
          if (struct.isBot && struct.botId && hit.x >= struct.minX && hit.x <= struct.maxX && hit.z >= struct.minZ && hit.z <= struct.maxZ) {
            isBotHouseDoor = true;
            const bot = this.rivalBots?.bots.find((b) => b.profile.id === struct.botId);
            if (bot && !bot.isOnline) {
              targetLabel = `${struct.ownerName}'in Kapısı · 🛡️ Çevrimdışı Korumada`;
            } else {
              targetLabel = `${struct.ownerName}'in Kapısı`;
            }
            break;
          }
        }
        if (!isBotHouseDoor) {
          const isLocked = this.lockedDoors.has(`${hit.x},${hit.y},${hit.z}`);
          targetLabel = isLocked ? 'Kapı · 🔒 Kilitli' : 'Kapı · 🔓 Kilitsiz';
        }
      }

      const lookedCustom =
        this.droneActive || this.activeCustomRide || this.activeTelescope
          ? null
          : this._raycastCustomInteract();
      const lookedVillager = this.droneActive ? null : this._findLookedAtVillager();
      const lookedVillagerDist = lookedVillager
        ? Math.hypot(
            lookedVillager.position.x - this.camera.position.x,
            lookedVillager.position.z - this.camera.position.z
          )
        : Infinity;

      if (lookedCustom && (!hit || lookedCustom.distance <= hit.distance + 0.6)) {
        targetLabel =
          lookedCustom.kind === 'palace'
            ? lookedCustom.palaceTarget.label
            : lookedCustom.kind === 'secret'
              ? lookedCustom.secretTarget.label
              : lookedCustom.label;
      } else if (lookedVillager && (!hit || lookedVillagerDist <= hit.distance + 0.6)) {
        const profMeta = VILLAGER_PROFESSION_META[lookedVillager.profession];
        targetLabel = `${profMeta.title} ${lookedVillager.name} · Tıkla / [F]: Takas`;
      } else if (lookedVehicle && (!hit || lookedVehicle.distance <= hit.distance + 0.5)) {
        targetLabel = lookedVehicle.vehicle.getInteractLabel(false);
      } else if (lookedBudgie && (!hit || lookedBudgie.distance <= hit.distance + 0.5)) {
        targetLabel = lookedBudgie.budgie.getInteractLabel();
      } else if (lookedBot && (!hit || lookedBot.distance <= hit.distance + 0.5)) {
        const hasLoot =
          lookedBot.bot.hasAnyStolenItems() || Boolean(lookedBot.bot.mischiefPartner?.hasAnyStolenItems());
        targetLabel = hasLoot
          ? `${lookedBot.bot.profile.name} · Yakala / Eşyayı Geri Al`
          : `${lookedBot.bot.profile.name} · Düello Yap`;
      } else if (lookedMod && (!hit || lookedMod.distance <= hit.distance + 0.5)) {
        targetLabel =
          lookedMod.kind === 'pet'
            ? lookedMod.pet.getInteractLabel(this.mountedUnicorn)
            : lookedMod.kind === 'dolphin'
              ? lookedMod.dolphin.getInteractLabel()
              : lookedMod.dino.getInteractLabel(this.mountedDinoId === lookedMod.dino.id);
      } else if (lookedAnimal && (!hit || lookedAnimal.distance <= hit.distance + 0.45)) {
        targetLabel = lookedAnimal.animal.getInteractLabel(heldId);
      } else if (heldId === BLOCKS.FISHING_ROD && !this.droneActive) {
        const wHit = this.world.raycast(this.camera.position, _rayDir, MAX_REACH_DISTANCE + 2, true);
        if (wHit?.blockId === BLOCKS.WATER) {
          targetLabel = 'Su · Tıkla: Olta At';
        }
      }

      const unicorn = this.pets.find((pet) => pet.species === 'unicorn');
      const nearbyRideableUnicorn =
        Boolean(unicorn) &&
        !this.mountedUnicorn &&
        !this.droneActive &&
        Math.hypot(unicorn!.position.x - p.x, unicorn!.position.z - p.z) <= 4.0;

      let nearbyRideableDino: { id: string; label: string } | null = null;
      if (this.enabledMods.dinosaurs && !this.mountedDinoId && !this.droneActive) {
        let bestDinoDist = 4.6;
        for (const dino of this.dinosaurs) {
          const dd = Math.hypot(dino.position.x - p.x, dino.position.z - p.z);
          if (dd < bestDinoDist) {
            bestDinoDist = dd;
            nearbyRideableDino = {
              id: dino.id,
              label: dino.species === 'brachiosaurus' ? 'Uzun Boyunlu Dino' : 'Boynuzlu Dino',
            };
          }
        }
      }

      const nearVeh =
        !this.mountedVehicleId && !this.droneActive
          ? this.vehicleSystem.findNearest(p.x, p.y, p.z, 4.2, null)
          : null;

      if (!this.droneActive && p.y >= SEA_LEVEL + 13 && Math.hypot(p.x - 8, p.z - 9) >= 34) {
        const peakZoneKey = `${Math.floor(p.x / 20)},${Math.floor(p.z / 20)}`;
        this._progressMiniQuest('climb_peak', 1, peakZoneKey);
      }

      let lookedDoor: { x: number; y: number; z: number; isLocked: boolean } | null = null;
      if (hit && !isBotHouseDoor && (hit.blockId === BLOCKS.DOOR_CLOSED || hit.blockId === BLOCKS.DOOR_OPEN)) {
        lookedDoor = {
          x: hit.x,
          y: hit.y,
          z: hit.z,
          isLocked: this.lockedDoors.has(`${hit.x},${hit.y},${hit.z}`),
        };
      }

      this.onHudUpdate({
        x: p.x,
        y: p.y,
        z: p.z,
        chunkCount: this.world.chunks.size,
        targetBlockName: targetLabel,
        breakProgress: this.breakProgress,
        timeOfDay: this.timeOfDay,
        timeLabel: this.getTimeLabel(),
        nearbyVillager: nearestVillager ? nearestVillager.info : null,
        health: Math.round(this.health),
        energy: Math.round(this.energy),
        cameraMode: this.cameraMode,
        droneActive: this.droneActive,
        playerPose: this.player.pose,
        nearFullBathtub: this._isNearFullBathtub(),
        exploredCount: this.exploredCells.size,
        discoveredPois: Array.from(this.discoveredPois),
        homeMarkers: [...this.homeMarkers],
        jumpBoostRemaining: Math.ceil(this.jumpBoostTimer),
        speedBoostRemaining: Math.ceil(this.speedBoostTimer),
        mountedUnicorn: this.mountedUnicorn,
        nearbyRideableUnicorn,
        rocketFlying: this.rocketFlying,
        astronautHelmetOn: this.astronautHelmetOn,
        mermaidNecklaceOn: this.mermaidNecklaceOn,
        mermaidNecklaceColor: this.mermaidNecklaceColor,
        oxygen: Math.round(this.oxygen),
        activeVehicle: this.activeVehicle,
        inWater: this.player.inWater,
        isMermaidTransformed: this.isMermaidTransformed,
        mountedVehicleType:
          (this.mountedVehicleId ? this.vehicleSystem.vehicles.get(this.mountedVehicleId)?.type : null) ??
          this.player.avatarModState.ridingVehicleType,
        nearbyVehicle: nearVeh ? { id: nearVeh.id, type: nearVeh.type } : null,
        parachuteActive: this.parachuteActive,
        mountedDinoName: mountedDino
          ? mountedDino.species === 'brachiosaurus'
            ? 'Uzun Boyunlu Dino'
            : 'Boynuzlu Dino'
          : null,
        nearbyRideableDino,
        budgieState: this.budgie ? this.budgie.state : 'roaming',
        activeTreasureHunt: this._computeHuntHudInfo(),
        rivalHud: this.rivalBots
          ? this.rivalBots.getHudSummary(p)
          : {
              activeCount: 0,
              thiefBot: null,
              nearbyBot: null,
              racingTreasureBotName: null,
              botStatuses: [],
              pelinFriendship: 15,
            },
        lookedDoor,
        sprintActive: this.input.isSprintActive(),
        customInteractPrompt:
          this.droneActive || this.activeCustomRide || this.activeTelescope
            ? null
            : this._getNearestCustomInteractPrompt(),
        activeRideState: this.activeCustomRide
          ? {
              kind: this.activeCustomRide.kind,
              label: this.activeCustomRide.label,
              exitLabel: this.activeCustomRide.exitLabel,
            }
          : null,
        activeTelescopeTitle: this.activeTelescope ? this.activeTelescope.title : null,
        trainStatusText: this._getNearbyTrainStatusText(p),
      });
    }

    this._scheduleNextFrame();
  };

  private _raycastCustomInteract(tapNdc?: { ndcX: number; ndcY: number }):
    | { kind: 'secret'; secretTarget: SecretInteractTarget; distance: number }
    | { kind: 'palace'; palaceTarget: PalaceInteractTarget; distance: number }
    | { kind: 'boat'; boatId: string; label: string; action: string; distance: number }
    | { kind: 'train'; coachIdx: number; seatIdx: number; label: string; action: string; distance: number }
    | { kind: 'ferris' | 'carousel'; index: number; label: string; action: string; distance: number }
    | null {
    if (this.droneActive || this.activeTelescope) return null;
    if (tapNdc) {
      _ndcVec.set(tapNdc.ndcX, tapNdc.ndcY);
    } else {
      _ndcVec.set(0, 0);
    }
    _ndcRaycaster.setFromCamera(_ndcVec, this.camera);

    const secretHit = this.secretWorld.raycastInteract(_ndcRaycaster, 6.0);
    if (secretHit) {
      return { kind: 'secret', secretTarget: secretHit, distance: 3.0 };
    }
    const palaceHit = this.fairytalePalace.raycastInteract(_ndcRaycaster, 6.2);
    if (palaceHit) {
      return { kind: 'palace', palaceTarget: palaceHit, distance: 3.5 };
    }
    const boatHit = this.boatSystem.raycastInteract(_ndcRaycaster, 8.5);
    if (boatHit) {
      return {
        kind: 'boat',
        boatId: boatHit.boat.id,
        label: boatHit.label,
        action: boatHit.action,
        distance: Math.hypot(boatHit.boat.position.x - this.camera.position.x, boatHit.boat.position.z - this.camera.position.z),
      };
    }
    const trainHit = this.trainSystem.raycastInteract(_ndcRaycaster, 8.0);
    if (trainHit) {
      return {
        kind: 'train',
        coachIdx: trainHit.coachIdx,
        seatIdx: trainHit.seatIdx,
        label: trainHit.label,
        action: trainHit.action,
        distance: 4.0,
      };
    }
    const parkHit = this.amusementPark.raycastInteract(_ndcRaycaster, 8.5);
    if (parkHit) {
      return {
        kind: parkHit.kind,
        index: parkHit.index,
        label: parkHit.label,
        action: parkHit.action,
        distance: 4.5,
      };
    }
    return null;
  }

  private _executeCustomInteract(
    target: NonNullable<ReturnType<VoxelEngine['_raycastCustomInteract']>>
  ): void {
    if (target.kind === 'secret') {
      const st = target.secretTarget;
      if (st.kind === 'secret_door' && st.doorId) {
        const opened = this.secretWorld.toggleDoor(st.doorId);
        this.sound.playSecretDoor(opened);
        this.particles.emitBurst(
          st.effectPos.x,
          st.effectPos.y,
          st.effectPos.z,
          opened ? '#34d399' : '#94a3b8',
          12
        );
        this.eventBus.emit(
          'ui:toast',
          opened ? 'Gizli geçit yana kayarak açıldı!' : 'Gizli geçit kapatıldı!'
        );
      } else if (st.kind === 'bunker_journal') {
        this.sound.playDiscovery();
        this.particles.emitBurst(st.effectPos.x, st.effectPos.y + 0.3, st.effectPos.z, '#f59e0b', 10);
        this.eventBus.emit(
          'ui:toast',
          'Eski Sığınak Günlüğü: "Saray kütüphanesi, kuyu dibi, hastane bodrumu ve liman deposu altımızdaki kristal mahzende buluşur..."'
        );
      }
      return;
    }
    if (target.kind === 'palace') {
      const pt = target.palaceTarget;
      if (pt.kind === 'door') {
        const opened = this.fairytalePalace.toggleDoors();
        this.sound.playDoorToggle(opened);
        this.eventBus.emit('ui:toast', opened ? 'Peri Sarayı kapıları açıldı!' : 'Peri Sarayı kapıları kapandı!');
      } else if (pt.kind === 'piano') {
        const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33];
        const freq = notes[this.pianoArpeggioStep % notes.length];
        this.pianoArpeggioStep++;
        this.sound.playPianoNote(freq);
        if (pt.effectPos) {
          this.particles.emitMusicNote(pt.effectPos.x, pt.effectPos.y + 0.6, pt.effectPos.z);
        }
        this.eventBus.emit('ui:toast', 'Beyaz kuyruklu piyanodan masalsı bir melodi yükseldi!');
      } else if (pt.kind === 'spellbook') {
        this.sound.playDiscovery();
        if (pt.effectPos) {
          this.particles.emitBurst(pt.effectPos.x, pt.effectPos.y, pt.effectPos.z, '#c084fc', 14);
        }
        this.eventBus.emit(
          'ui:toast',
          'Sihirli Kitap fısıldadı: "Zümrüt sırtlı gizli kitaplığı yana kaydırırsan yeraltı tüneline inebilirsin!"'
        );
      } else if (pt.kind === 'telescope' && pt.telescopeView) {
        this.dismountCustomRide(true);
        this.dismountVehicle(true);
        this.dismountDino(true);
        this.mountedUnicorn = false;
        this.activeTelescope = {
          ...pt.telescopeView,
          elapsed: 0,
        };
        this.input.yaw = pt.telescopeView.yaw;
        this.input.pitch = pt.telescopeView.pitch;
        this._syncViewModeVisibility();
        this.sound.playPlace(false);
        this.eventBus.emit('ui:toast', `${pt.telescopeView.title} · Etrafı incelemek için kamerayı döndür!`);
      } else if (pt.kind === 'tower_chest' && pt.chestCoord) {
        this._openTreasureChestModal(pt.chestCoord.x, pt.chestCoord.y, pt.chestCoord.z);
      } else if ((pt.kind === 'bed' || pt.kind === 'bed2') && pt.seatPos) {
        this.player.setPose('sleep', pt.seatPos.x, pt.seatPos.y, pt.seatPos.z, pt.seatPos.yaw);
        this.health = Math.min(100, this.health + 25);
        this.energy = Math.min(100, this.energy + 35);
        this.sound.playHeart();
        this.particles.emitHearts(pt.seatPos.x, pt.seatPos.y + 0.6, pt.seatPos.z, 8);
        this.eventBus.emit('ui:toast', 'Prenses yatağında huzurla dinlendin!');
      } else if (pt.seatPos) {
        this.player.setPose('sit', pt.seatPos.x, pt.seatPos.y, pt.seatPos.z, pt.seatPos.yaw);
        this.sound.playPlace(false);
        this.eventBus.emit(
          'ui:toast',
          pt.kind === 'chair' ? 'Saray koltuğunda keyifle dinleniyorsun!' : 'Altın tahta oturdun!'
        );
      }
      return;
    }
    if (target.kind === 'boat') {
      this.boardBoat(target.boatId);
      return;
    }
    if (target.kind === 'train') {
      const t = target as any;
      if (t.isJukebox) {
        this.sound.playJukeboxTrack();
        this.particles.emitHearts(this.player.position.x, this.player.position.y + 1.2, this.player.position.z, 6);
        this.eventBus.emit('ui:toast', '🎵 Retro Müzik Kutusu çaldı! Restoran vagonuna neşeli ezgiler yayıldı!');
        return;
      }
      if (t.isBuffet) {
        this.sound.playSnackChomp();
        this.health = Math.min(100, this.health + 20);
        this.energy = Math.min(100, this.energy + 30);
        this.particles.emitHearts(this.player.position.x, this.player.position.y + 0.8, this.player.position.z, 5);
        this.eventBus.emit('ui:toast', '🥐 Büfeden taze kruvasan ve milkshake aldın! Enerjin yenilendi!');
        return;
      }
      this.boardTrain(target.coachIdx, target.seatIdx);
      return;
    }
    this.boardParkRide(target.kind, target.index);
  }

  private _getNearestCustomInteractPrompt(): {
    action: string;
    label: string;
    kind: 'boat' | 'train' | 'ferris' | 'carousel' | 'palace' | 'secret';
  } | null {
    const p = this.player.position;
    const boat = this.boatSystem.findNearestInteract(p.x, p.y, p.z, 6.2);
    if (boat) return { action: boat.action, label: boat.label, kind: 'boat' };

    const train = this.trainSystem.findNearestInteract(p.x, p.y, p.z, 5.8);
    if (train) return { action: train.action, label: train.label, kind: 'train' };

    const park = this.amusementPark.findNearestInteract(p.x, p.y, p.z, 6.2);
    if (park) return { action: park.action, label: park.label, kind: park.kind };

    const secret = this.secretWorld.findNearestInteract(p);
    if (secret) return { action: secret.action, label: secret.label, kind: 'secret' };

    const palace = this.fairytalePalace.findNearestInteract(p);
    if (palace) return { action: palace.action, label: palace.label, kind: 'palace' };

    return null;
  }

  private _getNearbyTrainStatusText(p: THREE.Vector3): string | null {
    const stInfo = this.trainSystem.getTrainHudStatus();
    for (const st of this.trainSystem.stations) {
      if (Math.hypot(st.x - p.x, st.z - p.z) < 24) {
        if (stInfo.phase === 'stopped') {
          return `Tren ${stInfo.stationName} İstasyonunda (${stInfo.countdownSec}sn)`;
        }
        return `Sonraki Durak: ${stInfo.stationName}`;
      }
    }
    if (this.activeCustomRide?.kind === 'train') {
      return stInfo.phase === 'stopped'
        ? `${stInfo.stationName} İstasyonu · Kapılar Açık (${stInfo.countdownSec}sn)`
        : `Tren Yolculuğu · Sonraki Durak: ${stInfo.stationName}`;
    }
    return null;
  }

  public interactCustomNearest(): boolean {
    if (this.droneActive || this.activeCustomRide || this.activeTelescope) return false;
    const p = this.player.position;
    const boat = this.boatSystem.findNearestInteract(p.x, p.y, p.z, 6.4);
    if (boat) return this.boardBoat(boat.boat.id);
    const train = this.trainSystem.findNearestInteract(p.x, p.y, p.z, 6.0);
    if (train) {
      if (train.isJukebox) {
        this.sound.playJukeboxTrack();
        this.particles.emitHearts(p.x, p.y + 1.2, p.z, 6);
        this.eventBus.emit('ui:toast', '🎵 Retro Müzik Kutusu çaldı! Restoran vagonuna neşeli ezgiler yayıldı!');
        return true;
      }
      if (train.isBuffet) {
        this.sound.playSnackChomp();
        this.health = Math.min(100, this.health + 20);
        this.energy = Math.min(100, this.energy + 30);
        this.particles.emitHearts(p.x, p.y + 0.8, p.z, 5);
        this.eventBus.emit('ui:toast', '🥐 Büfeden taze kruvasan ve milkshake aldın! Enerjin yenilendi!');
        return true;
      }
      return this.boardTrain(train.coachIdx, train.seatIdx);
    }
    const park = this.amusementPark.findNearestInteract(p.x, p.y, p.z, 6.4);
    if (park) return this.boardParkRide(park.kind, park.index);
    const secret = this.secretWorld.findNearestInteract(p);
    if (secret) {
      this._executeCustomInteract({ kind: 'secret', secretTarget: secret, distance: 2 });
      return true;
    }
    const palace = this.fairytalePalace.findNearestInteract(p);
    if (palace) {
      this._executeCustomInteract({ kind: 'palace', palaceTarget: palace, distance: 2 });
      return true;
    }
    return false;
  }

  public boardBoat(boatId: string): boolean {
    const boat = this.boatSystem.getBoatById(boatId);
    if (!boat) return false;
    this.dismountCustomRide(true);
    this.dismountVehicle(true);
    this.dismountDino(true);
    this.mountedUnicorn = false;
    this.player.pose = 'stand';

    this.activeCustomRide = {
      kind: 'boat',
      id: boat.id,
      seatIndex: 0,
      label: boat.label,
      exitLabel: 'Gemiden İn',
    };
    this.customRideElapsed = 0;
    this.input.yaw = boat.yaw;
    this.input.pitch = -0.18;

    // Invite nearby online companions (Pelin / Mert / Can) to sit on deck benches together!
    this.boatCompanionIds = [];
    if (this.rivalBots) {
      let slot = 0;
      for (const bot of this.rivalBots.bots) {
        if (!bot.active || !bot.isOnline) continue;
        if (Math.hypot(bot.position.x - this.player.position.x, bot.position.z - this.player.position.z) <= 55) {
          const seat = this.boatSystem.getPassengerSeatWorld(boat.id, slot, this._customSeatTmp);
          if (seat) {
            bot.externalMount = { x: seat.x, y: seat.y, z: seat.z, yaw: seat.yaw, pose: 'sit' };
            this.boatCompanionIds.push(bot.profile.id);
            slot++;
          }
        }
      }
    }

    if (boat.kind === 'sailboat') {
      const res = advanceCityQuest('board_merchant_ship', 1);
      if (res.justCompleted) {
        this.eventBus.emit('cityQuests:updated', res.state);
      }
    }

    this._syncViewModeVisibility();
    if (boat.kind === 'ferry') {
      this.sound.playShipBell();
      this.eventBus.emit('ui:toast', 'Büyük Vapura bindin! Üst güvertedeki banklarda oturabilir veya serbestçe gezebilirsin!');
    } else if (boat.kind === 'trawler') {
      this.sound.playPlace(false);
      this.eventBus.emit('ui:toast', 'Balıkçı teknesine bindin! Kasalardaki taze balıkları inceleyebilirsin.');
    } else {
      this.sound.playPlace(false);
      this.eventBus.emit(
        'ui:toast',
        `${boat.label} dümenine geçtin! WASD/Joystick ile yelken aç${this.boatCompanionIds.length > 0 ? ' (Arkadaşların da güvertede!)' : ''}!`
      );
    }
    return true;
  }

  public boardTrain(coachIdx: number, seatIdx = 0): boolean {
    this.dismountCustomRide(true);
    this.dismountVehicle(true);
    this.dismountDino(true);
    this.mountedUnicorn = false;
    this.player.pose = 'stand';

    const isCoach2 = coachIdx === 1;
    this.activeCustomRide = {
      kind: 'train',
      id: 'steam-train',
      seatIndex: coachIdx * 8 + seatIdx,
      label: isCoach2 ? 'Restoran & Oyun Vagonu' : '1. Yolcu Vagonu',
      exitLabel: 'Trenden İn',
    };
    this.customRideElapsed = 0;
    this._syncViewModeVisibility();
    this.sound.playPlace(false);
    this.eventBus.emit(
      'ui:toast',
      isCoach2
        ? 'Restoran & Oyun Vagonuna bindin! Büfeden atıştırmalık alabilir, müzik kutusunu çalabilir veya koridorda yürüyebilirsin!'
        : 'Yolcu vagonuna bindin! Koltukta oturabilir veya vagonlar arasında serbestçe yürüyebilirsin!'
    );
    return true;
  }

  public spawnCraftedBoat(kind: string): boolean {
    const boatId = `crafted-${kind}-${Date.now()}`;
    const label = kind === 'rowboat' ? 'Kürekli Sandal' : kind === 'speedboat' ? 'Modern Sürat Teknesi' : 'Büyük Yelkenli Gezi Gemisi';
    const boatKind = kind === 'rowboat' ? 'trawler' : kind === 'speedboat' ? 'speedboat' : 'sailboat';
    const pos = new THREE.Vector3(-37.5 + (Math.random() - 0.5) * 3, 17.52, 121.5 + (Math.random() - 0.5) * 3);
    
    this.boatSystem.addCustomBoat(boatId, label, boatKind, pos, Math.PI / 2);
    this.sound.playDiscovery();
    this.eventBus.emit('ui:toast', `⚓ ${label} Tersane'den başarıyla suya indirildi! Dümenine geçiliyor!`);
    this.boardBoat(boatId);
    return true;
  }

  public boardParkRide(kind: ParkRideKind, index = 0): boolean {
    this.dismountCustomRide(true);
    this.dismountVehicle(true);
    this.dismountDino(true);
    this.mountedUnicorn = false;
    this.player.pose = 'stand';

    this.activeCustomRide = {
      kind,
      id: kind,
      seatIndex: index,
      label: kind === 'ferris' ? 'Dönme Dolap' : 'Atlıkarınca',
      exitLabel: kind === 'ferris' ? 'Dönme Dolaptan İn' : 'Atlıkarıncadan İn',
    };
    this.customRideElapsed = 0;
    this.input.pitch = -0.14;
    this._syncViewModeVisibility();
    this.sound.playDiscovery();
    this.eventBus.emit(
      'ui:toast',
      kind === 'ferris' ? 'Dönme dolap kabinine oturdun! Manzaranın tadını çıkar!' : 'Atlıkarınca atına bindin!'
    );
    return true;
  }

  public dismountCustomRide(silent = false): void {
    if (!this.activeCustomRide) return;
    const ride = this.activeCustomRide;

    if (ride.kind === 'boat') {
      this.boatSystem.getSafeDisembarkPos(ride.id, this.world, this._customExitTmp);
      if (this.rivalBots) {
        let off = 0;
        for (const botId of this.boatCompanionIds) {
          const bot = this.rivalBots.bots.find((b) => b.profile.id === botId);
          if (bot) {
            bot.externalMount = null;
            bot.pose = 'stand';
            bot.position.set(this._customExitTmp.x + (off - 0.5) * 0.8, this._customExitTmp.y, this._customExitTmp.z);
            bot.targetPos.copy(bot.position);
            off++;
          }
        }
      }
      this.boatCompanionIds = [];
    } else if (ride.kind === 'train') {
      this.trainSystem.getSafeDisembarkPos(Math.floor(ride.seatIndex / 8), this._customExitTmp);
    } else {
      this.amusementPark.getSafeDisembarkPos(ride.kind, this._customExitTmp);
    }

    this.activeCustomRide = null;
    this.player.pose = 'stand';
    this.player.position.copy(this._customExitTmp);
    this.player.velocity.set(0, 0, 0);
    this.player.mountOffsetY = 0;
    this._syncViewModeVisibility();

    if (!silent) {
      this.sound.playDoorToggle(false);
      this.eventBus.emit('ui:toast', `${ride.label} inişi tamamlandı`);
    }
  }

  private _getCustomRideAvatarYaw(): number {
    const ride = this.activeCustomRide;
    if (!ride) return this.input.yaw;
    if (ride.kind === 'train') {
      const seat = this.trainSystem.getCoachSeatWorld(
        Math.floor(ride.seatIndex / 8),
        ride.seatIndex % 8,
        this._customSeatTmp
      );
      return seat?.yaw ?? this.input.yaw;
    }
    if (ride.kind === 'ferris' || ride.kind === 'carousel') {
      const seat = this.amusementPark.getSeatWorld(ride.kind, ride.seatIndex, this._customSeatTmp);
      return seat?.yaw ?? this.input.yaw;
    }
    return this.input.yaw;
  }

  private _updateActiveCustomRide(dt: number): void {
    const ride = this.activeCustomRide;
    if (!ride) return;
    this.customRideElapsed += dt;

    if (this.customRideElapsed > 0.45 && (this.input.jumpRequested || this.input.keys.has('Space'))) {
      this.input.jumpRequested = false;
      this.dismountCustomRide(false);
      return;
    }

    if (ride.kind === 'boat') {
      const boat = this.boatSystem.getBoatById(ride.id);
      if (boat && boat.isAutonomous) {
        const seat =
          this.boatSystem.getPassengerSeatWorld(ride.id, ride.seatIndex, this._customSeatTmp) ??
          this.boatSystem.getDriverSeatWorld(ride.id, this._customSeatTmp);
        if (seat) {
          this.player.position.set(seat.x, seat.y, seat.z);
        }
        return;
      }
      const move = this.input.getMovementVector();
      this.boatSystem.driveBoat(ride.id, move.y, move.x, dt, this.world, this.particles, this.sound);
      const seat = this.boatSystem.getDriverSeatWorld(ride.id, this._customSeatTmp);
      if (seat) {
        this.player.position.set(seat.x, seat.y, seat.z);
      }
      if (this.rivalBots && this.boatCompanionIds.length > 0) {
        let slot = 0;
        for (const botId of this.boatCompanionIds) {
          const bot = this.rivalBots.bots.find((b) => b.profile.id === botId);
          if (bot && bot.isOnline) {
            const pSeat = this.boatSystem.getPassengerSeatWorld(ride.id, slot, this._customExitTmp);
            if (pSeat) {
              bot.externalMount = { x: pSeat.x, y: pSeat.y, z: pSeat.z, yaw: pSeat.yaw, pose: 'sit' };
            }
            slot++;
          }
        }
      }
      return;
    }

    if (ride.kind === 'train') {
      const move = this.input.getMovementVector();
      if ((Math.abs(move.x) > 0.1 || Math.abs(move.y) > 0.1) && this.customRideElapsed > 0.45) {
        this.activeCustomRide = null;
        this.player.pose = 'stand';
        this.eventBus.emit('ui:toast', 'Koltuktan kalktın, vagonlar arasında serbestçe yürüyebilirsin!');
        return;
      }
      const seat = this.trainSystem.getCoachSeatWorld(
        Math.floor(ride.seatIndex / 8),
        ride.seatIndex % 8,
        this._customSeatTmp
      );
      if (seat) {
        this.player.position.set(seat.x, seat.y, seat.z);
        if (!this.player.externalCameraControl) {
          this.camera.position.set(seat.x, seat.y + 0.85, seat.z);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.y = this.input.yaw;
          this.camera.rotation.x = this.input.pitch;
        }
      }
      return;
    }

    const seat = this.amusementPark.getSeatWorld(ride.kind, ride.seatIndex, this._customSeatTmp);
    if (seat) {
      this.player.position.set(seat.x, seat.y, seat.z);
    }
  }

  private _classifyFootstepSurface(blockId: number): FootstepSurface {
    if (blockId === BLOCKS.WATER) return 'water';
    if (blockId === BLOCKS.SAND || blockId === BLOCKS.SNOW) return 'sand';
    if (
      blockId === BLOCKS.WOOD ||
      blockId === BLOCKS.BIRCH_WOOD ||
      blockId === BLOCKS.PLANKS ||
      blockId === BLOCKS.FENCE ||
      blockId === BLOCKS.RAIL_TRACK
    ) {
      return 'wood';
    }
    if (
      blockId === BLOCKS.STONE ||
      blockId === BLOCKS.COBBLESTONE ||
      blockId === BLOCKS.SLIPPERY_STONE ||
      blockId === BLOCKS.BRICK ||
      blockId === BLOCKS.WHITE_QUARTZ ||
      blockId === BLOCKS.PRISMARINE_BLOCK ||
      blockId === BLOCKS.GOLD_BLOCK ||
      blockId === BLOCKS.BLUE_ROOF_TILE ||
      blockId === BLOCKS.GLASS ||
      blockId === BLOCKS.COAL_ORE ||
      blockId === BLOCKS.IRON_ORE ||
      blockId === BLOCKS.GOLD_ORE ||
      blockId === BLOCKS.DIAMOND_ORE ||
      blockId === BLOCKS.EMERALD_ORE ||
      blockId === BLOCKS.RUBY_ORE
    ) {
      return 'stone';
    }
    return 'grass';
  }

  private _detectNearbySea(px: number, pz: number): number {
    const ix = Math.floor(px);
    const iz = Math.floor(pz);
    let waterHits = 0;
    const dirs = [
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8],
      [16, 16],
      [-16, 16],
      [16, -16],
      [-16, -16],
      [22, 0],
      [-22, 0],
      [0, 22],
      [0, -22],
    ];
    for (let i = 0; i < dirs.length; i++) {
      if (this.world.getBlock(ix + dirs[i][0], SEA_LEVEL, iz + dirs[i][1]) === BLOCKS.WATER) {
        waterHits++;
      }
    }
    return waterHits >= 2 ? Math.min(1, waterHits / 8) : 0;
  }

  dispose(): void {
    this.destroyed = true;
    this._flushPendingSaves();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];

    for (const v of this.villagers) {
      v.dispose(this.scene);
    }
    this.villagers = [];
    for (const a of this.animals) {
      a.dispose(this.scene);
    }
    this.animals = [];
    for (const e of this.eggs) {
      e.dispose(this.scene);
    }
    this.eggs = [];
    for (const f of this.fishes) {
      f.dispose(this.scene);
    }
    this.fishes = [];
    for (const pet of this.pets) {
      pet.dispose(this.scene);
    }
    this.pets = [];
    for (const dino of this.dinosaurs) {
      dino.dispose(this.scene);
    }
    this.dinosaurs = [];
    for (const dolphin of this.dolphins) {
      dolphin.dispose(this.scene);
    }
    this.dolphins = [];
    this.pollinators.dispose(this.scene);
    if (this.budgie) {
      this.budgie.dispose(this.scene);
    }
    if (this.rivalBots) {
      this.rivalBots.dispose(this.scene);
    }
    this.vehicleSystem.dispose();
    this.fairytalePalace.dispose();
    this.secretWorld.dispose();
    this.boatSystem.dispose();
    this.trainSystem.dispose();
    this.amusementPark.dispose();

    this._clearSignSprites();
    this._clearMediaOverlays();
    this.oreDrops.dispose();
    this.localAvatar.dispose(this.scene);
    this.scene.remove(this.droneMesh);
    if (this.treasureBeaconGroup) {
      this.treasureBeaconBeamMesh.geometry.dispose();
      this.treasureBeaconBeamMat.dispose();
      this.treasureCrystalMesh.geometry.dispose();
      this.treasureCrystalMat.dispose();
      this.scene.remove(this.treasureBeaconGroup);
    }

    this.network.dispose();
    this.input.dispose();
    this.world.dispose();
    this.particles.dispose(this.scene);
    this.atlas.dispose();
    this.sound.dispose();

    this.starPoints.geometry.dispose();
    this.starMat.dispose();
    if (this.underwaterGodRaysGroup) {
      for (const child of this.underwaterGodRaysGroup.children) {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      }
      this.underwaterGodRayMat.dispose();
      this.underwaterGodRayTex.dispose();
    }

    this.highlightBox.geometry.dispose();
    (this.highlightBox.material as THREE.Material).dispose();
    this.placementMat.dispose();
    this.crackMat.dispose();
    this.noteGlowMat.dispose();

    this.heldBlockMat.dispose();
    this.heldSwordBladeMat.dispose();
    this.heldSwordGuardMat.dispose();
    this.heldToolHeadMat.dispose();

    this.renderer.dispose();
    if (this.canvas.parentNode === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
