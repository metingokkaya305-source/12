import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpRight,
  Backpack,
  Blocks,
  BookOpen,
  Camera,
  Car,
  CheckCircle2,
  Compass,
  Copy,
  Crown,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  Footprints,
  Gem,
  Globe,
  Hammer,
  Heart,
  Home,
  KeyRound,
  Lock,
  MapPin,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Moon,
  Music,
  Navigation,
  PackageOpen,
  Pause,
  Plane,
  Play,
  Plus,
  Power,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Shield,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  ThumbsUp,
  Trash2,
  Trophy,
  Tv,
  Upload,
  Users,
  Utensils,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { IMPORTED_WORLD } from './data/importedWorld';
import {
  BLOCKS,
  BLOCK_META,
  CRAFTING_RECIPES,
  DEFAULT_HOTBAR_BLOCKS,
  DEFAULT_PLAYER_BAG,
  FOOD_META,
  FRIDGE_FOOD_PRESETS,
  INVENTORY_CATALOG,
  MERMAID_NECKLACE_VARIANTS,
  MermaidNecklaceColor,
  OUTFIT_CATALOG,
  PROGRESSION_ITEM_IDS,
  PlayerPose,
  STORAGE_ITEM_PRESETS,
  VILLAGER_PROFESSION_META,
  VILLAGER_TRADES,
  VillagerTrade,
  isDrinkFoodId,
  isMermaidNecklaceItem,
} from './engine/constants';
import {
  ContainerItem,
  ContainerModalPayload,
  EducationGatePayload,
  NetworkStatusPayload,
  PcModalPayload,
} from './engine/Hooks';
import {
  AvatarAppearance,
  DEFAULT_APPEARANCE,
} from './engine/RemotePlayer';
import {
  EaselModalPayload,
  FrameModalPayload,
  FurnaceState,
  HomeMarker,
  HudSnapshot,
  KitchenModalPayload,
  NearbyVillagerInfo,
  OreChallengeOfferPayload,
  SignModalPayload,
  TravelSignModalPayload,
  TreasureChestPayload,
  TreasureHuntHudInfo,
  TvModalPayload,
  VillagerModalPayload,
  VoxelEngine,
  WardrobeModalPayload,
} from './engine/VoxelEngine';
import { BudgieState } from './engine/VoxelBudgie';
import { RivalBotHudSummary, RivalChatMessage } from './engine/RivalBots';
import {
  exportGameBackupJson,
  getSavedAppearanceForPlayer,
  importGameBackupJson,
  loadPlayerProfile,
  saveAppearanceForPlayer,
  savePlayerProfile,
} from './engine/StorageManager';
import { PixelMainMenu } from './components/PixelMainMenu';
import { PixelCharacterDesigner } from './components/PixelCharacterDesigner';
import { CharacterStudio } from './components/CharacterStudio';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import { ExamModal } from './components/ExamModal';
import { GuideModal } from './components/GuideModal';
import { ModManagerModal } from './components/ModManagerModal';
import { OreChallengeModal } from './components/OreChallengeModal';
import { PaintingEaselModal } from './components/PaintingEaselModal';
import { PhotoFrameModal } from './components/PhotoFrameModal';
import { ActiveQuestModalState, QuestModal } from './components/QuestModal';
import { TreasureChestModal } from './components/TreasureChestModal';
import { TreasureMapModal } from './components/TreasureMapModal';
import { WorldMapModal } from './components/WorldMapModal';
import { KitchenModal } from './components/KitchenModal';
import { ShipyardModal } from './components/ShipyardModal';
import { ActiveMiniQuest, getActiveMiniQuest } from './education/miniQuests';
import {
  DAILY_ENGLISH_GOAL,
  DAILY_MATH_GOAL,
  DailyQuestProgress,
  generateMathProblem,
  getBigExamProgress,
  isBigExamReady,
  isDailyGoalComplete,
  loadDailyQuestProgress,
  pickNextEnglishQuestion,
  recordLearnedWordCumulative,
  recordSolvedMathCumulative,
  saveDailyQuestProgress,
  unlockSuperExplorerForever,
} from './education/questSystem';
import {
  CITY_QUEST_DEFS,
  CityQuestDef,
  CityQuestState,
  claimCityQuestReward,
  loadCityQuestState,
} from './education/cityQuests';
import {
  EnabledMods,
  MOD_BLOCK_MAP,
  ModId,
  countEnabledMods,
  loadEnabledMods,
  normalizeEnabledMods,
  saveEnabledMods,
} from './mods/modManager';

const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PC_VIDEOS = [
  {
    id: 'mountains',
    title: 'Karlı Dağlar & Mağara Keşfi 4K',
    channel: 'Voxel Belgesel',
    views: '142B görüntülenme',
    durationSec: 36,
    theme: 'mountain' as const,
  },
  {
    id: 'ocean',
    title: 'Derin Deniz ve Mercan Adaları Turu',
    channel: 'Mavi Dünya',
    views: '89B görüntülenme',
    durationSec: 42,
    theme: 'ocean' as const,
  },
  {
    id: 'house',
    title: 'Modern Akıllı Voxel Ev Tasarımı',
    channel: 'Mimar Studio',
    views: '215B görüntülenme',
    durationSec: 30,
    theme: 'house' as const,
  },
  {
    id: 'night',
    title: 'Gece Gökyüzü ve Yıldız Yağmuru',
    channel: 'Astro Voxel',
    views: '64B görüntülenme',
    durationSec: 45,
    theme: 'night' as const,
  },
];

interface TvChannelResult {
  videoId: string;
  title: string;
  channel: string;
}

const TV_CHANNELS: Array<{ id: string; label: string; searchQuery?: string; video: TvChannelResult }> = [
  {
    id: 'tralala',
    label: 'Tralala',
    searchQuery: 'Tralala şarkı klip',
    video: { videoId: 'jfKfPfyJRdk', title: 'Tralala Müzik & Eğlence', channel: 'Tralala TV' },
  },
  {
    id: 'manifest',
    label: 'Manifest Klip',
    searchQuery: 'Manifest klip',
    video: { videoId: '5qap5aO4i9A', title: 'Manifest Klip', channel: 'Manifest Resmi' },
  },
  {
    id: 'lofi',
    label: 'Lofi Müzik',
    video: { videoId: 'jfKfPfyJRdk', title: 'Lofi Hip Hop Radio · Rahatlatıcı Müzik', channel: 'Lofi Girl' },
  },
  {
    id: 'chill',
    label: 'Chillhop',
    video: { videoId: '5qap5aO4i9A', title: 'Chillhop Beats & Voxel Radyo', channel: 'Chillhop Music' },
  },
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split('/');
    const embedIdx = parts.indexOf('embed');
    if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
      return parts[embedIdx + 1];
    }
  } catch {
    // not a URL
  }
  return null;
}

type InventoryTab =
  | 'Tümü'
  | 'Üretim'
  | 'Yiyecek'
  | 'Doğal'
  | 'Yapı'
  | 'Maden'
  | 'Ev Eşyaları'
  | 'Tarım & Aletler'
  | 'Silahlar'
  | 'Özel';
type PcTab = 'tube' | 'portal' | 'notes';
type MenuTab = 'home' | 'quests' | 'world_sync' | 'character' | 'settings';

function VoxelVideoScreen({
  theme,
  playing,
  timeSec,
}: {
  theme: 'mountain' | 'ocean' | 'house' | 'night';
  playing: boolean;
  timeSec: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const t = timeSec;

    if (theme === 'mountain') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Sun & moving clouds
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(w - 64, 24, 28, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 120 + t * 18) % (w + 90)) - 60;
        ctx.fillRect(cx, 28 + (i % 2) * 18, 56, 14);
      }

      // Layered voxel mountains + snow caps
      const shift = (t * 14) % 40;
      for (let bx = -40; bx < w + 40; bx += 20) {
        const idx = Math.floor((bx + shift) / 20);
        const mh = 55 + Math.abs(Math.sin(idx * 0.65)) * 85;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(bx - (shift % 20), h - mh, 21, mh);
        if (mh > 105) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(bx - (shift % 20), h - mh, 21, 18);
        }
        ctx.fillStyle = '#4ead42';
        ctx.fillRect(bx - (shift % 20), h - 26, 21, 26);
      }
    } else if (theme === 'ocean') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Animated water surface & fish voxels
      ctx.fillStyle = '#38bdf8';
      for (let x = 0; x < w; x += 16) {
        const wave = Math.sin(x * 0.08 + t * 3) * 5;
        ctx.fillRect(x, 48 + wave, 17, 10);
      }
      ctx.fillStyle = '#e5c97b';
      ctx.fillRect(0, h - 28, w, 28);
      const colors = ['#fb923c', '#facc15', '#f472b6', '#4ade80'];
      for (let i = 0; i < 6; i++) {
        const fx = ((i * 85 + t * (24 + i * 4)) % (w + 40)) - 20;
        const fy = 95 + Math.sin(t * 2 + i) * 14 + (i % 3) * 24;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(fx, fy, 18, 10);
        ctx.fillRect(fx - 6, fy + 2, 6, 6);
      }
    } else if (theme === 'house') {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4ead42';
      ctx.fillRect(0, h - 42, w, 42);

      const bounce = Math.sin(t * 2) * 3;
      // Cozy voxel house
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(110, 76 + bounce, 180, 100);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(96, 56 + bounce, 208, 24);
      ctx.fillStyle = '#9a6332';
      ctx.fillRect(184, 120 + bounce, 32, 56);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(130, 104 + bounce, 36, 32);
      ctx.fillRect(234, 104 + bounce, 36, 32);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(195, 86 + bounce, 10, 10);
    } else {
      ctx.fillStyle = '#090d1f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 73) % (w - 16)) + 8;
        const sy = ((i * 41) % (h - 70)) + 8;
        const blink = Math.sin(t * 3 + i) > 0 ? 4 : 2;
        ctx.fillRect(sx, sy, blink, blink);
      }
      // Shooting star
      const starX = (t * 95) % (w + 60);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(starX, 34 + (starX * 0.15) % 40, 18, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, h - 38, w, 38);
    }

    if (!playing) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(0, 0, w, h);
    }
  }, [theme, playing, timeSec]);

  return (
    <canvas
      ref={canvasRef}
      width={400}
      height={215}
      className="w-full h-44 sm:h-52 rounded-xl border border-slate-700 bg-slate-950 block"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelEngine | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const progressGroupRef = useRef<SVGGElement | null>(null);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);

  const [hotbarBlocks, setHotbarBlocks] = useState<number[]>(DEFAULT_HOTBAR_BLOCKS);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [blockPreviews, setBlockPreviews] = useState<Record<number, string>>({});

  const [menuOpen, setMenuOpen] = useState(true);
  const [menuTab, setMenuTab] = useState<MenuTab>('home');
  const [touchHudVisible, setTouchHudVisible] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [sfxVolume, setSfxVolume] = useState(0.78);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [musicVolume, setMusicVolume] = useState(0.45);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [hudPos, setHudPos] = useState({ x: 2, y: 20, z: 2 });
  const [timeOfDay, setTimeOfDay] = useState(0.42);
  const [timeLabel, setTimeLabel] = useState('Gündüz');
  const [dayNightAuto, setDayNightAuto] = useState(true);

  // Survival, Camera, Drone & Map Discovery State
  const [health, setHealth] = useState(100);
  const [energy, setEnergy] = useState(100);
  const [cameraMode, setCameraMode] = useState<'first' | 'third'>('first');
  const [droneActive, setDroneActive] = useState(false);
  const [playerPose, setPlayerPose] = useState<PlayerPose>('stand');
  const [nearFullBathtub, setNearFullBathtub] = useState(false);
  const [exploredCount, setExploredCount] = useState(0);
  const [discoveredPois, setDiscoveredPois] = useState<string[]>([]);
  const [homeMarkers, setHomeMarkers] = useState<HomeMarker[]>([]);

  // Inventory & Farming Bag State
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryCategory, setInventoryCategory] = useState<InventoryTab>('Tümü');
  const [pickedBlockId, setPickedBlockId] = useState<number | null>(null);
  const [playerBag, setPlayerBag] = useState<Record<number, number>>({ ...DEFAULT_PLAYER_BAG });
  const [nearbyVillager, setNearbyVillager] = useState<NearbyVillagerInfo | null>(null);
  const [villagerModal, setVillagerModal] = useState<VillagerModalPayload | null>(null);
  const [targetBlockName, setTargetBlockName] = useState<string | null>(null);

  // Expanded Map Modal, In-Game Guide & Mod Manager Modal State
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [modManagerOpen, setModManagerOpen] = useState(false);
  const [enabledMods, setEnabledMods] = useState<EnabledMods>(() => loadEnabledMods());
  const [jumpBoostRemaining, setJumpBoostRemaining] = useState(0);
  const [speedBoostRemaining, setSpeedBoostRemaining] = useState(0);
  const [mountedUnicorn, setMountedUnicorn] = useState(false);
  const [nearbyRideableUnicorn, setNearbyRideableUnicorn] = useState(false);
  const [rocketFlying, setRocketFlying] = useState(false);
  const [astronautHelmetOn, setAstronautHelmetOn] = useState(false);
  const [mermaidNecklaceOn, setMermaidNecklaceOn] = useState(false);
  const [mermaidNecklaceColor, setMermaidNecklaceColor] = useState<MermaidNecklaceColor>('cyan');
  const [oxygen, setOxygen] = useState(100);
  const [inWater, setInWater] = useState(false);
  const [activeVehicle, setActiveVehicle] = useState<'none' | 'car' | 'hoverboard'>('none');
  const [isMermaidTransformed, setIsMermaidTransformed] = useState(false);
  const [mountedVehicleType, setMountedVehicleType] = useState<'none' | 'car' | 'hoverboard' | 'rocket' | 'minecart'>('none');
  const [nearbyVehicle, setNearbyVehicle] = useState<{ id: string; type: 'car' | 'hoverboard' | 'rocket' | 'minecart' } | null>(null);
  const [parachuteActive, setParachuteActive] = useState(false);
  const [mountedDinoName, setMountedDinoName] = useState<string | null>(null);
  const [nearbyRideableDino, setNearbyRideableDino] = useState<{ id: string; label: string } | null>(null);
  const [budgieState, setBudgieState] = useState<BudgieState>('roaming');
  const [sprintActive, setSprintActive] = useState(false);
  const [customInteractPrompt, setCustomInteractPrompt] = useState<HudSnapshot['customInteractPrompt']>(null);
  const [activeRideState, setActiveRideState] = useState<HudSnapshot['activeRideState']>(null);
  const [activeTelescopeTitle, setActiveTelescopeTitle] = useState<string | null>(null);
  const [trainStatusText, setTrainStatusText] = useState<string | null>(null);
  const sprintPressStartRef = useRef<number | null>(null);
  const [teleportModalOpen, setTeleportModalOpen] = useState(false);
  const [isHost, setIsHost] = useState(true);
  const isHostRef = useRef(true);
  const [isOwner, setIsOwner] = useState<boolean>(() => loadPlayerProfile().isOwner);

  // Multiplayer & Character Customization State (inside Ana Menü)
  const [confirmWorldReset, setConfirmWorldReset] = useState(false);
  const [savedBlockCount, setSavedBlockCount] = useState(0);
  const [netStatus, setNetStatus] = useState<NetworkStatusPayload>({
    connected: false,
    room: 'ana-dunya',
    selfId: null,
    playerCount: 1,
    peers: [],
  });
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [appearanceInput, setAppearanceInput] = useState<AvatarAppearance>({ ...DEFAULT_APPEARANCE });
  const [roomInput, setRoomInput] = useState('ana-dunya');
  const [copiedLink, setCopiedLink] = useState(false);

  // Çocukların Dünyası & Link Senkronizasyon Durumu
  const [worldStatus, setWorldStatus] = useState<{
    blocksCount: number;
    signsCount: number;
    easelsCount: number;
    framesCount: number;
    worldSeed: number;
    activeMods?: Record<string, boolean>;
    connectedPlayers?: number;
  }>({
    blocksCount: IMPORTED_WORLD.blocks.length,
    signsCount: Object.keys(IMPORTED_WORLD.signs).length,
    easelsCount: Object.keys(IMPORTED_WORLD.easels).length,
    framesCount: 0,
    worldSeed: IMPORTED_WORLD.worldSeed,
    activeMods: IMPORTED_WORLD.activeMods,
    connectedPlayers: 0,
  });
  const [syncingRemote, setSyncingRemote] = useState(false);
  const [remoteSyncUrl, setRemoteSyncUrl] = useState('https://remix-voxel-eduengine-2-1-4716.ai.studio');

  // Interactive Container Modal State (Buzdolabı, Gardırop, Çekmece, Sandık)
  const [containerModal, setContainerModal] = useState<ContainerModalPayload | null>(null);
  const containerModalRef = useRef<ContainerModalPayload | null>(null);
  containerModalRef.current = containerModal;

  // Interactive Sign, Wardrobe, Furnace, Smart TV, Treasure Chest, Ore Challenge, Frame, Easel & 3D Studio Modal States
  const [signModal, setSignModal] = useState<SignModalPayload | null>(null);
  const [travelSignModal, setTravelSignModal] = useState<TravelSignModalPayload | null>(null);
  const [signTextInput, setSignTextInput] = useState('');
  const [wardrobeModal, setWardrobeModal] = useState<WardrobeModalPayload | null>(null);
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [kitchenModal, setKitchenModal] = useState<KitchenModalPayload | null>(null);
  const [shipyardModal, setShipyardModal] = useState<{ x: number; y: number; z: number; gameMode: string } | null>(null);
  const [treasureChestModal, setTreasureChestModal] = useState<TreasureChestPayload | null>(null);
  const [oreChallengeModal, setOreChallengeModal] = useState<OreChallengeOfferPayload | null>(null);
  const [frameModal, setFrameModal] = useState<FrameModalPayload | null>(null);
  const [easelModal, setEaselModal] = useState<EaselModalPayload | null>(null);
  const [activeTreasureHunt, setActiveTreasureHunt] = useState<TreasureHuntHudInfo | null>(null);
  const [treasureMapModal, setTreasureMapModal] = useState<TreasureHuntHudInfo | null>(null);
  const [rivalHud, setRivalHud] = useState<RivalBotHudSummary>({
    activeCount: 0,
    thiefBot: null,
    nearbyBot: null,
    racingTreasureBotName: null,
    botStatuses: [],
    pelinFriendship: 15,
  });
  const [lookedDoor, setLookedDoor] = useState<{ x: number; y: number; z: number; isLocked: boolean } | null>(null);
  const [chatMessages, setChatMessages] = useState<Array<RivalChatMessage & { receivedAt: number }>>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const chatDrawerOpenRef = useRef(false);
  chatDrawerOpenRef.current = chatDrawerOpen;
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [typingBotNames, setTypingBotNames] = useState<string[]>([]);
  const [chatNow, setChatNow] = useState(() => Date.now());
  const [chatInput, setChatInput] = useState('');
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const [miniQuest, setMiniQuest] = useState<ActiveMiniQuest>(() => getActiveMiniQuest());
  const [cityQuestState, setCityQuestState] = useState<CityQuestState>(() => loadCityQuestState());

  const [tvModal, setTvModal] = useState<TvModalPayload | null>(null);
  const [tvVideo, setTvVideo] = useState<TvChannelResult>(TV_CHANNELS[0].video);
  const [tvSearchQuery, setTvSearchQuery] = useState('');
  const [tvSearching, setTvSearching] = useState(false);
  const [tvResults, setTvResults] = useState<TvChannelResult[]>(TV_CHANNELS.map((c) => c.video));

  // Interactive PC Desktop / Browser OS Modal State
  const [pcModal, setPcModal] = useState<PcModalPayload | null>(null);
  const [pcTab, setPcTab] = useState<PcTab>('tube');
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const [likedVideos, setLikedVideos] = useState<Record<string, boolean>>({});
  const [pcNoteText, setPcNoteText] = useState<string>(() => {
    try {
      return localStorage.getItem('voxel_pc_notes') || 'Ev inşaat planı:\n- Dağ eteğine köprü yap\n- Buzdolabına yemek ekle';
    } catch {
      return '';
    }
  });
  const [portalSearch, setPortalSearch] = useState('');

  // Ezgi Ada English & Math Quest State
  const [questProgress, setQuestProgress] = useState<DailyQuestProgress>(() =>
    loadDailyQuestProgress()
  );
  const [activeQuest, setActiveQuest] = useState<ActiveQuestModalState | null>(null);
  const eduCoordsRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const [bonusPickerOpen, setBonusPickerOpen] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);
  const [superCelebrationOpen, setSuperCelebrationOpen] = useState(false);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [bigExamReady, setBigExamReady] = useState<boolean>(() => isBigExamReady());
  const [bigExamProgress, setBigExamProgress] = useState(() => getBigExamProgress());
  const confettiTimerRef = useRef<number | null>(null);

  // WebRTC Voice Chat Iframe & Permission Modal State
  const [voiceModal, setVoiceModal] = useState<{
    open: boolean;
    inIframe: boolean;
    isSpecialUrl: boolean;
    url: string;
    popupOpened: boolean;
    reason: 'iframe' | 'denied';
  } | null>(null);

  // Minecraft-Style Opening Flow: 'menu' (Başlıksız Giriş Ekranı) | 'designer' (Karakter Tasarlama) | 'playing' (Oyun İçi)
  const [entryScreen, setEntryScreen] = useState<'menu' | 'designer' | 'playing'>('menu');
  const [gameMode, setGameMode] = useState<'normal' | 'creative'>('normal');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new VoxelEngine(container, (snap: HudSnapshot) => {
      const rx = Math.round(snap.x);
      const ry = Math.round(snap.y);
      const rz = Math.round(snap.z);
      setHudPos((prev) => (prev.x === rx && prev.y === ry && prev.z === rz ? prev : { x: rx, y: ry, z: rz }));
      const qTime = Math.round(snap.timeOfDay * 100) / 100;
      setTimeOfDay((prev) => (Math.abs(prev - qTime) < 0.005 ? prev : qTime));
      setTimeLabel(snap.timeLabel);
      setNearbyVillager((prev) => {
        const next = snap.nearbyVillager;
        if (prev === next) return prev;
        if (!prev && !next) return prev;
        if (prev && next && prev.id === next.id && prev.name === next.name && prev.profession === next.profession) {
          return prev;
        }
        return next;
      });
      setTargetBlockName(snap.targetBlockName);
      setHealth(snap.health);
      setEnergy(snap.energy);
      setCameraMode(snap.cameraMode);
      setDroneActive(snap.droneActive);
      setPlayerPose(snap.playerPose);
      setNearFullBathtub(snap.nearFullBathtub);
      setExploredCount(snap.exploredCount);
      setDiscoveredPois((prev) => {
        const next = snap.discoveredPois;
        if (prev.length === next.length && prev.every((v, i) => v === next[i])) return prev;
        return next;
      });
      setHomeMarkers((prev) => {
        const next = snap.homeMarkers;
        if (
          prev.length === next.length &&
          prev.every((h, i) => h.id === next[i].id && h.name === next[i].name && h.x === next[i].x && h.z === next[i].z)
        ) {
          return prev;
        }
        return next;
      });
      setJumpBoostRemaining(snap.jumpBoostRemaining);
      setSpeedBoostRemaining(snap.speedBoostRemaining);
      setMountedUnicorn(snap.mountedUnicorn);
      setNearbyRideableUnicorn(snap.nearbyRideableUnicorn);
      setRocketFlying(snap.rocketFlying);
      setAstronautHelmetOn(snap.astronautHelmetOn);
      setMermaidNecklaceOn(snap.mermaidNecklaceOn);
      setMermaidNecklaceColor(snap.mermaidNecklaceColor);
      setOxygen(snap.oxygen);
      setInWater(snap.inWater);
      setActiveVehicle(snap.activeVehicle);
      setIsMermaidTransformed(snap.isMermaidTransformed);
      setMountedVehicleType(snap.mountedVehicleType);
      setNearbyVehicle((prev) => {
        const next = snap.nearbyVehicle;
        if (!prev && !next) return prev;
        if (prev && next && prev.id === next.id && prev.type === next.type) return prev;
        return next;
      });
      setParachuteActive(snap.parachuteActive);
      setMountedDinoName(snap.mountedDinoName);
      setNearbyRideableDino((prev) => {
        const next = snap.nearbyRideableDino;
        if (!prev && !next) return prev;
        if (prev && next && prev.id === next.id && prev.label === next.label) return prev;
        return next;
      });
      setBudgieState(snap.budgieState);
      setActiveTreasureHunt((prev) => {
        const next = snap.activeTreasureHunt;
        if (!prev && !next) return prev;
        if (
          prev &&
          next &&
          prev.id === next.id &&
          prev.distance === next.distance &&
          prev.tempLevel === next.tempLevel &&
          Math.round(prev.relativeAngleDeg) === Math.round(next.relativeAngleDeg)
        ) {
          return prev;
        }
        return next;
      });
      setLookedDoor(snap.lookedDoor);
      setSprintActive((prev) => (prev === snap.sprintActive ? prev : snap.sprintActive));
      setCustomInteractPrompt((prev) => {
        const next = snap.customInteractPrompt;
        if (!prev && !next) return prev;
        if (prev && next && prev.kind === next.kind && prev.action === next.action) return prev;
        return next;
      });
      setActiveRideState((prev) => {
        const next = snap.activeRideState;
        if (!prev && !next) return prev;
        if (prev && next && prev.kind === next.kind && prev.label === next.label) return prev;
        return next;
      });
      setActiveTelescopeTitle((prev) => (prev === snap.activeTelescopeTitle ? prev : snap.activeTelescopeTitle));
      setTrainStatusText((prev) => (prev === snap.trainStatusText ? prev : snap.trainStatusText));
      setRivalHud((prev) => {
        const next = snap.rivalHud;
        const statusesMatch =
          prev.botStatuses.length === next.botStatuses.length &&
          prev.botStatuses.every(
            (b, i) =>
              b.id === next.botStatuses[i]?.id &&
              b.isOnline === next.botStatuses[i]?.isOnline &&
              b.state === next.botStatuses[i]?.state
          );
        if (
          statusesMatch &&
          prev.activeCount === next.activeCount &&
          prev.pelinFriendship === next.pelinFriendship &&
          prev.racingTreasureBotName === next.racingTreasureBotName &&
          prev.thiefBot?.id === next.thiefBot?.id &&
          prev.thiefBot?.distance === next.thiefBot?.distance &&
          prev.thiefBot?.stolenCount === next.thiefBot?.stolenCount &&
          prev.thiefBot?.stashedInCabin === next.thiefBot?.stashedInCabin &&
          prev.nearbyBot?.id === next.nearbyBot?.id &&
          prev.nearbyBot?.hasStolenLoot === next.nearbyBot?.hasStolenLoot &&
          prev.nearbyBot?.isHelper === next.nearbyBot?.isHelper &&
          prev.nearbyBot?.distance === next.nearbyBot?.distance
        ) {
          return prev;
        }
        return next;
      });
      if (progressGroupRef.current && progressCircleRef.current) {
        if (snap.breakProgress > 0.01) {
          progressGroupRef.current.style.opacity = '1';
          const offset = RING_CIRCUMFERENCE * (1 - snap.breakProgress);
          progressCircleRef.current.style.strokeDashoffset = String(offset);
        } else {
          progressGroupRef.current.style.opacity = '0';
          progressCircleRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
        }
      }
    });

    engineRef.current = engine;

    const previews: Record<number, string> = {};
    for (const id of INVENTORY_CATALOG) {
      previews[id] = engine.getBlockPreviewUrl(id);
    }
    setBlockPreviews(previews);
    setHotbarBlocks([...engine.hotbarBlocks]);
    setSelectedSlot(engine.selectedSlot);
    setPlayerBag(engine.getBagSnapshot());
    setTimeOfDay(engine.timeOfDay);
    setTimeLabel(engine.getTimeLabel());
    setDayNightAuto(engine.dayNightAuto);
    setPlayerNameInput(engine.network.playerName);
    setAppearanceInput({ ...engine.network.appearance });
    setIsOwner(engine.network.isOwner);
    setRoomInput(engine.network.roomId);
    setSavedBlockCount(engine.world.getOverrideCount());
    const audioSettings = engine.sound.getAudioSettings();
    setSfxEnabled(audioSettings.sfxEnabled);
    setSfxVolume(audioSettings.sfxVolume);
    setMusicEnabled(audioSettings.musicEnabled);
    setMusicVolume(audioSettings.musicVolume);

    if (engine.input.isTouchDevice) {
      setTouchHudVisible(true);
    }

    const offOverlay = engine.eventBus.on<boolean>('ui:overlay', (visible) => {
      if (visible) {
        setSavedBlockCount(engine.world.getOverrideCount());
        setMenuOpen(true);
      } else {
        setMenuOpen(false);
      }
    });
    const offHotbar = engine.eventBus.on<number>('ui:hotbar', (idx) => {
      setSelectedSlot(idx);
    });
    const offHotbarItems = engine.eventBus.on<number[]>('ui:hotbarItems', (items) => {
      setHotbarBlocks(items);
    });
    const offBag = engine.eventBus.on<Record<number, number>>('bag:updated', (bag) => {
      setPlayerBag({ ...bag });
    });
    const offTouch = engine.eventBus.on<boolean>('ui:touchhud', (enabled) => {
      setTouchHudVisible(enabled);
    });
    const offToggleInv = engine.eventBus.on('ui:toggleInventory', () => {
      setInventoryOpen((prev) => !prev);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setTravelSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setTreasureMapModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
    });
    const offCloseModals = engine.eventBus.on('ui:closeModals', () => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setPcModal(null);
      setActiveQuest(null);
      setBonusPickerOpen(false);
      setSuperCelebrationOpen(false);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      eduCoordsRef.current = null;
      engine.education.cancelGate();
      setVoiceModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setTravelSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setTreasureMapModal(null);
      if (containerModalRef.current) {
        const c = containerModalRef.current;
        engine.closeContainerBlock(c.x, c.y, c.z, c.blockId);
        setContainerModal(null);
      }
    });
    const offToast = engine.eventBus.on<string>('ui:toast', (msg) => {
      setToastMsg(msg);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2000);
    });
    const offNet = engine.eventBus.on<NetworkStatusPayload>('network:status', (status) => {
      setNetStatus(status);
      setRoomInput(status.room);
    });
    const offEduOpen = engine.eventBus.on<EducationGatePayload>('education:open', (payload) => {
      const latestProgress = loadDailyQuestProgress();
      setQuestProgress(latestProgress);
      eduCoordsRef.current = payload.coords;
      if (payload.subject === 'ENGLISH') {
        setActiveQuest({
          subject: 'ENGLISH',
          triggerType: payload.triggerType,
          title: payload.title,
          subtitle: payload.subtitle,
          englishQuestion: pickNextEnglishQuestion(latestProgress),
        });
      } else {
        setActiveQuest({
          subject: 'MATH',
          triggerType: payload.triggerType,
          title: payload.title,
          subtitle: payload.subtitle,
          mathProblem: generateMathProblem(),
        });
      }
    });
    const offEduClose = engine.eventBus.on('education:close', () => {
      setActiveQuest(null);
      eduCoordsRef.current = null;
    });
    const offQuestProgress = engine.eventBus.on('quest:progressUpdated', () => {
      setQuestProgress(loadDailyQuestProgress());
    });
    const offContainerOpen = engine.eventBus.on<ContainerModalPayload>('container:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setKitchenModal(null);
      setTvModal(null);
      setContainerModal({ ...payload, items: [...payload.items] });
    });
    const offContainerSync = engine.eventBus.on<{ key: string; items: ContainerItem[] }>(
      'container:sync',
      (data) => {
        setContainerModal((prev) => {
          if (!prev || prev.key !== data.key) return prev;
          return { ...prev, items: [...data.items] };
        });
      }
    );
    const offPcOpen = engine.eventBus.on<PcModalPayload>('pc:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setKitchenModal(null);
      setTvModal(null);
      setPcModal(payload);
      setVideoPlaying(true);
    });
    const offVillagerOpen = engine.eventBus.on<VillagerModalPayload>('villager:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setKitchenModal(null);
      setTvModal(null);
      setVillagerModal(payload);
    });
    const offSignOpen = engine.eventBus.on<SignModalPayload>('sign:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setTravelSignModal(null);
      setWardrobeModal(null);
      setKitchenModal(null);
      setTvModal(null);
      setSignTextInput(payload.text || '');
      setSignModal(payload);
    });
    const offTravelSignOpen = engine.eventBus.on<TravelSignModalPayload>('travelSign:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setTreasureMapModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      setTravelSignModal(payload);
    });
    const offWardrobeOpen = engine.eventBus.on<WardrobeModalPayload>('wardrobe:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setKitchenModal(null);
      setTvModal(null);
      setWardrobeModal(payload);
      setAppearanceInput({ ...engine.network.appearance });
    });
    const offKitchenOpen = engine.eventBus.on<KitchenModalPayload>('kitchen:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setTvModal(null);
      setShipyardModal(null);
      setKitchenModal({ ...payload, furnace: { ...payload.furnace }, activeJob: payload.activeJob ? { ...payload.activeJob } : null });
    });
    const offShipyardOpen = engine.eventBus.on<{ x: number; y: number; z: number; gameMode: string }>('shipyard:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setKitchenModal(null);
      setShipyardModal(payload);
    });
    const offKitchenSync = engine.eventBus.on<KitchenModalPayload>('kitchen:sync', (payload) => {
      setKitchenModal((prev) => {
        if (!prev || prev.key !== payload.key) return prev;
        return { ...payload, furnace: { ...payload.furnace }, activeJob: payload.activeJob ? { ...payload.activeJob } : null };
      });
    });
    const offFurnaceSync = engine.eventBus.on<FurnaceState>('furnace:sync', (payload) => {
      setKitchenModal((prev) => {
        if (!prev || prev.key !== payload.key) return prev;
        return { ...prev, furnace: { ...payload } };
      });
    });
    const offTvOpen = engine.eventBus.on<TvModalPayload>('tv:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setTvModal(payload);
    });
    const offTreasureChestOpen = engine.eventBus.on<TreasureChestPayload>('treasureChest:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setOreChallengeModal(null);
      setTreasureChestModal(payload);
    });
    const offOreChallengeOffer = engine.eventBus.on<OreChallengeOfferPayload>('oreChallenge:offer', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(payload);
    });
    const offModsSync = engine.eventBus.on<Record<string, boolean>>('mods:sync', (rawMods) => {
      const next = normalizeEnabledMods(rawMods);
      saveEnabledMods(next);
      setEnabledMods(next);
      engine.applyEnabledMods(next, true);
    });
    const offTimeSync = engine.eventBus.on<{ worldTime: number; dayNightAuto?: boolean }>('time:sync', (data) => {
      if (typeof data?.worldTime === 'number') {
        engine.setTimeOfDay(data.worldTime);
        setTimeOfDay(engine.timeOfDay);
        setTimeLabel(engine.getTimeLabel());
      }
      if (typeof data?.dayNightAuto === 'boolean') {
        engine.setDayNightAuto(data.dayNightAuto);
        setDayNightAuto(data.dayNightAuto);
      }
    });
    const offSleepWake = engine.eventBus.on<{ worldTime?: number }>('sleep:wake', (data) => {
      if (typeof data?.worldTime === 'number') {
        engine.setTimeOfDay(data.worldTime);
      }
      engine.wakeUpMorning();
      setTimeOfDay(engine.timeOfDay);
      setTimeLabel(engine.getTimeLabel());
    });
    const offRoomHost = engine.eventBus.on<{ hostId: string | null }>('room:host', (data) => {
      const amHost = !data?.hostId || data.hostId === engine.network.selfId;
      isHostRef.current = amHost;
      setIsHost(amHost);
    });
    const offTeleportOpen = engine.eventBus.on('teleport:openHomes', () => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(true);
    });
    const offFrameOpen = engine.eventBus.on<FrameModalPayload>('frame:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setEaselModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      setFrameModal(payload);
    });
    const offEaselOpen = engine.eventBus.on<EaselModalPayload>('easel:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      setTreasureMapModal(null);
      setEaselModal(payload);
    });
    const offTreasureMapOpen = engine.eventBus.on<TreasureHuntHudInfo>('treasureMap:open', (payload) => {
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      setTreasureMapModal(payload);
    });
    const offMiniQuestUpdated = engine.eventBus.on<ActiveMiniQuest | undefined>('miniQuest:updated', (next) => {
      setMiniQuest(next ? { ...next } : getActiveMiniQuest());
    });
    const offCityQuestsUpdated = engine.eventBus.on<CityQuestState | undefined>('cityQuests:updated', (next) => {
      setCityQuestState(next ? { ...next } : loadCityQuestState());
    });
    const offTreasureClaimed = engine.eventBus.on<{ title: string; lootText: string }>('treasureHunt:claimed', () => {
      setTreasureMapModal(null);
      setConfettiActive(true);
      if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = window.setTimeout(() => {
        setConfettiActive(false);
      }, 6500);
    });
    const offRivalDuelOpen = engine.eventBus.on<{
      botId: string;
      botName: string;
      hasStolenLoot: boolean;
    }>('rivalDuel:open', (payload) => {
      const latestProgress = loadDailyQuestProgress();
      setQuestProgress(latestProgress);
      eduCoordsRef.current = null;
      setInventoryOpen(false);
      setMenuOpen(false);
      setMapModalOpen(false);
      setGuideOpen(false);
      setModManagerOpen(false);
      setContainerModal(null);
      setPcModal(null);
      setVillagerModal(null);
      setSignModal(null);
      setWardrobeModal(null);
      setStudioModalOpen(false);
      setKitchenModal(null);
      setTvModal(null);
      setTreasureChestModal(null);
      setOreChallengeModal(null);
      setFrameModal(null);
      setEaselModal(null);
      setExamModalOpen(false);
      setTeleportModalOpen(false);
      setTreasureMapModal(null);
      const subject: 'ENGLISH' | 'MATH' =
        latestProgress.englishDone <= latestProgress.mathDone ? 'ENGLISH' : 'MATH';
      const subtitle = payload.hasStolenLoot
        ? 'Doğru cevapla çaldığı eşyaları + ekstra ödülü geri al!'
        : 'Rakibini yenmek için 1 soruyu doğru çöz!';
      if (subject === 'ENGLISH') {
        setActiveQuest({
          subject: 'ENGLISH',
          triggerType: 'rival_duel',
          rivalBotId: payload.botId,
          title: `${payload.botName} ile Düello!`,
          subtitle,
          englishQuestion: pickNextEnglishQuestion(latestProgress),
        });
      } else {
        setActiveQuest({
          subject: 'MATH',
          triggerType: 'rival_duel',
          rivalBotId: payload.botId,
          title: `${payload.botName} ile Düello!`,
          subtitle,
          mathProblem: generateMathProblem(),
        });
      }
    });
    const offRivalChat = engine.eventBus.on<RivalChatMessage>('rivalChat:message', (msg) => {
      const now = Date.now();
      setChatNow(now);
      setChatMessages((prev) => [...prev.slice(-29), { ...msg, receivedAt: now }]);
      if (!chatDrawerOpenRef.current) {
        setUnreadChatCount((c) => Math.min(99, c + 1));
      }
    });
    const offRivalTyping = engine.eventBus.on<string[]>('rivalChat:typing', (names) => {
      setTypingBotNames(Array.isArray(names) ? names : []);
    });

    let lastMmX = 999999;
    let lastMmZ = 999999;
    let lastMmYaw = 999999;
    let lastMmTime = 0;

    const drawMinimap = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const now = performance.now();
      const cx = eng.droneActive ? eng.dronePos.x : eng.player.position.x;
      const cz = eng.droneActive ? eng.dronePos.z : eng.player.position.z;
      const yaw = eng.input.yaw;

      const smallCanvas = minimapCanvasRef.current;
      if (smallCanvas) {
        const moved = Math.abs(cx - lastMmX) >= 0.4 || Math.abs(cz - lastMmZ) >= 0.4;
        const turned = Math.abs(yaw - lastMmYaw) >= 0.08;
        if (moved || turned || now - lastMmTime >= 1000) {
          const ctx = smallCanvas.getContext('2d');
          if (ctx) {
            eng.renderMinimap(ctx, smallCanvas.width, 26, false);
            lastMmX = cx;
            lastMmZ = cz;
            lastMmYaw = yaw;
            lastMmTime = now;
          }
        }
      }
    };
    drawMinimap();
    const minimapTimer = window.setInterval(drawMinimap, 240);
    const timeSyncTimer = window.setInterval(() => {
      if (isHostRef.current && engine.network.connected) {
        engine.network.syncTime(engine.timeOfDay, engine.dayNightAuto);
      }
    }, 2000);

    return () => {
      window.clearInterval(minimapTimer);
      window.clearInterval(timeSyncTimer);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
      offOverlay();
      offHotbar();
      offHotbarItems();
      offBag();
      offTouch();
      offToggleInv();
      offCloseModals();
      offToast();
      offNet();
      offEduOpen();
      offEduClose();
      offQuestProgress();
      offContainerOpen();
      offContainerSync();
      offPcOpen();
      offVillagerOpen();
      offSignOpen();
      offTravelSignOpen();
      offWardrobeOpen();
      offKitchenOpen();
      offKitchenSync();
      offFurnaceSync();
      offTvOpen();
      offTreasureChestOpen();
      offOreChallengeOffer();
      offModsSync();
      offTimeSync();
      offSleepWake();
      offRoomHost();
      offTeleportOpen();
      offFrameOpen();
      offEaselOpen();
      offTreasureMapOpen();
      offMiniQuestUpdated();
      offCityQuestsUpdated();
      offTreasureClaimed();
      offRivalDuelOpen();
      offRivalChat();
      offRivalTyping();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Fade-out clock for Pro Ghost Chat HUD (runs only while recent floating messages are visible)
  useEffect(() => {
    if (chatDrawerOpen) return;
    const hasRecent = chatMessages.some((m) => Date.now() - m.receivedAt < 6200);
    if (!hasRecent) return;
    const id = window.setInterval(() => {
      setChatNow(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [chatMessages, chatDrawerOpen]);

  // PC VoxelTube timer animation loop
  useEffect(() => {
    if (!pcModal || pcTab !== 'tube' || !videoPlaying) return;
    const activeVideo = PC_VIDEOS[selectedVideoIdx];
    const id = window.setInterval(() => {
      setVideoTimeSec((prev) => {
        const next = prev + 0.1;
        return next >= activeVideo.durationSec ? 0 : next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [pcModal, pcTab, videoPlaying, selectedVideoIdx]);

  useEffect(() => {
    const anyModalOpen =
      inventoryOpen ||
      menuOpen ||
      mapModalOpen ||
      guideOpen ||
      modManagerOpen ||
      Boolean(activeQuest) ||
      bonusPickerOpen ||
      superCelebrationOpen ||
      Boolean(containerModal) ||
      Boolean(pcModal) ||
      Boolean(villagerModal) ||
      Boolean(signModal) ||
      Boolean(travelSignModal) ||
      Boolean(wardrobeModal) ||
      studioModalOpen ||
      Boolean(kitchenModal) ||
      Boolean(tvModal) ||
      Boolean(treasureChestModal) ||
      Boolean(oreChallengeModal) ||
      Boolean(frameModal) ||
      Boolean(easelModal) ||
      Boolean(treasureMapModal) ||
      examModalOpen ||
      teleportModalOpen;
    engineRef.current?.input.setModalOpen(anyModalOpen);
  }, [
    inventoryOpen,
    menuOpen,
    mapModalOpen,
    guideOpen,
    modManagerOpen,
    activeQuest,
    bonusPickerOpen,
    superCelebrationOpen,
    containerModal,
    pcModal,
    villagerModal,
    signModal,
    travelSignModal,
    wardrobeModal,
    studioModalOpen,
    kitchenModal,
    tvModal,
    treasureChestModal,
    oreChallengeModal,
    frameModal,
    easelModal,
    treasureMapModal,
    examModalOpen,
    teleportModalOpen,
  ]);

  const joyStateRef = useRef<{ touchId: number | null; cx: number; cy: number }>({
    touchId: null,
    cx: 0,
    cy: 0,
  });

  const updateJoystick = (clientX: number, clientY: number) => {
    const maxR = 44;
    let dx = clientX - joyStateRef.current.cx;
    let dy = clientY - joyStateRef.current.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    engineRef.current?.input.setJoystickVector(dx / maxR, -dy / maxR);
  };

  const handleStartPlay = () => {
    setMenuOpen(false);
    engineRef.current?.input.setModalOpen(false);
    engineRef.current?.input.enterPlayMode();
  };

  const handleSelectPlayerFromMenu = (name: 'Ezgi Ada' | 'Ela' | 'Baboş') => {
    setPlayerNameInput(name);
    const savedApp = getSavedAppearanceForPlayer(name);
    setAppearanceInput(savedApp);
    if (engineRef.current) {
      engineRef.current.network.updateProfile(name, savedApp);
      engineRef.current.syncLocalProfile();
    }
    savePlayerProfile({
      playerId: localStorage.getItem('voxel_player_uuid') || `player-${Date.now()}`,
      playerName: name,
      isOwner: true,
      appearance: savedApp,
    });
  };

  const handleStartGameFromMenu = (customAppearance?: AvatarAppearance) => {
    const eng = engineRef.current;
    const app = customAppearance || appearanceInput;
    if (customAppearance) {
      setAppearanceInput(customAppearance);
      saveAppearanceForPlayer(playerNameInput, customAppearance);
      savePlayerProfile({
        playerId: localStorage.getItem('voxel_player_uuid') || `player-${Date.now()}`,
        playerName: playerNameInput,
        isOwner: true,
        appearance: customAppearance,
      });
    }
    if (eng) {
      eng.sound.resumeFromGesture();
      eng.setGameMode(gameMode);
      eng.network.updateProfile(playerNameInput, app);
      eng.syncLocalProfile();
      eng.spawnInsidePrivateHouse(playerNameInput);
      eng.input.enterPlayMode();
    }
    setEntryScreen('playing');
    setMenuOpen(false);
  };

  const handleToggleTouchHud = () => {
    const next = !touchHudVisible;
    setTouchHudVisible(next);
    engineRef.current?.input.setTouchHudEnabled(next);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    if (engineRef.current) {
      engineRef.current.sound.resumeFromGesture();
      engineRef.current.sound.setSfxEnabled(next);
    }
  };

  const handleSfxVolumeChange = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setSfxVolume(clamped);
    if (engineRef.current) {
      engineRef.current.sound.resumeFromGesture();
      engineRef.current.sound.setSfxVolume(clamped);
      if (clamped > 0 && !sfxEnabled) {
        setSfxEnabled(true);
        engineRef.current.sound.setSfxEnabled(true);
      }
    }
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    if (engineRef.current) {
      engineRef.current.sound.resumeFromGesture();
      engineRef.current.sound.setMusicEnabled(next);
    }
  };

  const handleMusicVolumeChange = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setMusicVolume(clamped);
    if (engineRef.current) {
      engineRef.current.sound.resumeFromGesture();
      engineRef.current.sound.setMusicVolume(clamped);
      if (clamped > 0 && !musicEnabled) {
        setMusicEnabled(true);
        engineRef.current.sound.setMusicEnabled(true);
      }
    }
  };

  const handleSetTimeOfDay = (t: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setTimeOfDay(t);
    setTimeOfDay(eng.timeOfDay);
    setTimeLabel(eng.getTimeLabel());
    eng.network.syncTime(eng.timeOfDay, eng.dayNightAuto);
  };

  const handleToggleDayNightAuto = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const next = !dayNightAuto;
    setDayNightAuto(next);
    eng.setDayNightAuto(next);
    eng.network.syncTime(eng.timeOfDay, next);
  };

  const handleAssignToHotbar = (slotIdx: number, blockId: number) => {
    engineRef.current?.setHotbarSlotBlock(slotIdx, blockId);
    engineRef.current?.selectHotbar(slotIdx);
    setPickedBlockId(null);
  };

  const handleOpenMenu = (initialTab: MenuTab = 'home') => {
    const engine = engineRef.current;
    if (engine) {
      setPlayerNameInput(engine.network.playerName);
      setAppearanceInput({ ...engine.network.appearance });
      setRoomInput(engine.network.roomId);
      setSavedBlockCount(engine.world.getOverrideCount());
      setTimeOfDay(engine.timeOfDay);
      setTimeLabel(engine.getTimeLabel());
      setDayNightAuto(engine.dayNightAuto);
    }
    setConfirmWorldReset(false);
    setInventoryOpen(false);
    setMapModalOpen(false);
    setGuideOpen(false);
    setModManagerOpen(false);
    setContainerModal(null);
    setPcModal(null);
    setVillagerModal(null);
    setSignModal(null);
    setTravelSignModal(null);
    setWardrobeModal(null);
    setStudioModalOpen(false);
    setKitchenModal(null);
    setTvModal(null);
    setTreasureChestModal(null);
    setOreChallengeModal(null);
    setFrameModal(null);
    setEaselModal(null);
    setExamModalOpen(false);
    fetchWorldStatus();
    setMenuTab(initialTab);
    setMenuOpen(true);
  };

  const fetchWorldStatus = async () => {
    try {
      const res = await fetch('/api/world/status?room=' + encodeURIComponent(roomInput || 'ana-dunya'));
      if (res.ok) {
        const data = await res.json();
        setWorldStatus(data);
      }
    } catch {
      // fallback
    }
  };

  const handleSyncRemoteWorld = async () => {
    setSyncingRemote(true);
    try {
      const res = await fetch('/api/world/sync-remote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: remoteSyncUrl.trim() || 'https://remix-voxel-eduengine-2-1-4716.ai.studio',
          room: roomInput || 'ana-dunya',
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setToastMsg(`✨ Çocukların dünyası güncellendi! Toplam ${data.totalBlocks} blok, ${data.signsCount} tabela senkronize edildi.`);
        fetchWorldStatus();
        if (engineRef.current) {
          engineRef.current.world.loadSavedOverrides(roomInput || 'ana-dunya');
        }
      } else {
        setToastMsg(`⚠️ Senkronizasyon uyarısı: ${data.error || 'Bağlantı kurulamadı'}`);
      }
    } catch (err: any) {
      setToastMsg(`❌ Senkronizasyon hatası: ${err?.message || 'Bilinmeyen hata'}`);
    } finally {
      setSyncingRemote(false);
    }
  };

  const handleDownloadWorldJson = () => {
    window.location.href = '/api/world/export?room=' + encodeURIComponent(roomInput || 'ana-dunya');
    setToastMsg('💾 Dünya yedeği indiriliyor (.json)...');
  };

  const handleUploadWorldJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        const res = await fetch('/api/world/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(json),
        });
        const data = await res.json();
        if (data.ok) {
          setToastMsg(`✅ Dünya yüklendi! (${data.blocksCount} blok, ${data.signsCount} tabela)`);
          fetchWorldStatus();
          if (engineRef.current) {
            engineRef.current.world.loadSavedOverrides(roomInput || 'ana-dunya');
          }
        } else {
          setToastMsg(`❌ Yükleme başarısız: ${data.error}`);
        }
      } catch (err: any) {
        setToastMsg(`❌ Geçersiz JSON dosyası: ${err?.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTeleportToChildHouse = (x: number, z: number, y: number, name: string) => {
    const engine = engineRef.current;
    if (engine) {
      engine.teleportToCoordinates(x, z, y, name);
      setMenuOpen(false);
    }
  };

  const handleResetToImportedBaseline = () => {
    const engine = engineRef.current;
    if (engine) {
      engine.world.resetToImportedWorld();
      setToastMsg('✨ Dünya orijinal çocuk eklemelerine sıfırlandı!');
      setSavedBlockCount(engine.world.getOverrideCount());
      fetchWorldStatus();
    }
  };

  const handleToggleMod = (modId: ModId) => {
    setEnabledMods((prev) => {
      const next: EnabledMods = { ...prev, [modId]: !prev[modId] };
      saveEnabledMods(next);
      engineRef.current?.applyEnabledMods(next);
      engineRef.current?.network.syncMods(next);
      return next;
    });
  };

  const handleSaveCharacterProfile = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.network.updateProfile(playerNameInput, appearanceInput);
    engine.syncLocalProfile();
    setIsOwner(engine.network.isOwner);
    if (roomInput.trim() && roomInput.trim() !== engine.network.roomId) {
      engine.network.joinRoom(roomInput.trim());
    }
    engine.eventBus.emit('ui:toast', 'Karakter ve oda ayarları kaydedildi');
  };

  const handleResetWorld = () => {
    if (!confirmWorldReset) {
      setConfirmWorldReset(true);
      return;
    }
    engineRef.current?.resetSavedWorld();
    setSavedBlockCount(0);
    setConfirmWorldReset(false);
    handleStartPlay();
  };

  const handleCopyInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', netStatus.room);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleMicToggle = async () => {
    // 1. If mic is already active, clicking turns it off (mute)
    if (netStatus.micEnabled) {
      if (engineRef.current) {
        await engineRef.current.network.toggleMicrophone();
      }
      return;
    }

    // 2. Check if inside an iframe (window.self !== window.top)
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    const currentUrl = window.location.href;
    const isSpecialUrl =
      !currentUrl ||
      currentUrl === 'about:blank' ||
      currentUrl === 'about:srcdoc' ||
      currentUrl.startsWith('blob:');

    if (inIframe) {
      // Step 1: In iframe, immediately try opening a new tab to avoid pop-up blockers
      let popupOpened = false;
      if (!isSpecialUrl) {
        try {
          const opened = window.open(currentUrl, '_blank', 'noopener,noreferrer');
          popupOpened = !!opened;
        } catch {
          popupOpened = false;
        }
      }

      // Step 2: Show notification / warning modal indicating new tab opened or fallback link
      setVoiceModal({
        open: true,
        inIframe: true,
        isSpecialUrl,
        url: currentUrl,
        popupOpened,
        reason: 'iframe',
      });
      return;
    }

    // Step 3: If in a normal standalone tab, request microphone permission directly and start voice chat
    if (engineRef.current) {
      const success = await engineRef.current.network.toggleMicrophone();
      if (!success) {
        // Microphone permission rejected or no device found
        setVoiceModal({
          open: true,
          inIframe: false,
          isSpecialUrl: false,
          url: currentUrl,
          popupOpened: false,
          reason: 'denied',
        });
      }
    }
  };

  const handleTryMicAnyway = async () => {
    setVoiceModal(null);
    if (engineRef.current) {
      const ok = await engineRef.current.network.toggleMicrophone();
      if (!ok) {
        setVoiceModal({
          open: true,
          inIframe: true,
          isSpecialUrl: voiceModal?.isSpecialUrl ?? false,
          url: voiceModal?.url ?? window.location.href,
          popupOpened: false,
          reason: 'denied',
        });
      }
    }
  };

  const handleAddContainerItem = (item: ContainerItem) => {
    if (!containerModal || !engineRef.current) return;
    if (containerModal.items.length >= 16) {
      engineRef.current.eventBus.emit('ui:toast', 'Depolama alanı dolu (maks. 16)');
      return;
    }
    const nextItems = [...containerModal.items, item];
    setContainerModal({ ...containerModal, items: nextItems });
    engineRef.current.network.updateContainerItems(containerModal.key, nextItems);
    engineRef.current.sound.playPlace(false);
  };

  const handleTakeContainerItem = (index: number, toBag = false) => {
    if (!containerModal || !engineRef.current) return;
    const item = containerModal.items[index];
    const nextItems = containerModal.items.filter((_, idx) => idx !== index);
    setContainerModal({ ...containerModal, items: nextItems });
    engineRef.current.network.updateContainerItems(containerModal.key, nextItems);
    if (toBag && item?.itemId) {
      engineRef.current.addBagItem(item.itemId, 1);
      engineRef.current.sound.playTradeSuccess();
      engineRef.current.eventBus.emit('ui:toast', `${item.name} çantaya alındı`);
    } else {
      engineRef.current.sound.playMineTick(1.1);
    }
  };

  const handleEatFromFridge = (index: number) => {
    if (!containerModal || !engineRef.current) return;
    const item = containerModal.items[index];
    if (!item?.itemId || !FOOD_META[item.itemId]) return;
    const ok = engineRef.current.eatFoodItem(item.itemId, false);
    if (!ok) return;
    const nextItems = containerModal.items.filter((_, idx) => idx !== index);
    setContainerModal({ ...containerModal, items: nextItems });
    engineRef.current.network.updateContainerItems(containerModal.key, nextItems);
  };

  const handleCloseContainerModal = (closeDoor: boolean) => {
    if (closeDoor && containerModal && engineRef.current) {
      engineRef.current.closeContainerBlock(
        containerModal.x,
        containerModal.y,
        containerModal.z,
        containerModal.blockId
      );
    }
    setContainerModal(null);
  };

  const handleTvSearch = async (queryOverride?: string, autoPlayFirst = false) => {
    const q = (queryOverride ?? tvSearchQuery).trim();
    if (!q) return;

    const directId = extractYouTubeId(q);
    if (directId) {
      const next: TvChannelResult = {
        videoId: directId,
        title: 'YouTube Bağlantısı',
        channel: 'YouTube',
      };
      setTvVideo(next);
      setTvResults((prev) => [next, ...prev.filter((r) => r.videoId !== directId)]);
      return;
    }

    setTvSearching(true);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = (await res.json()) as { results?: TvChannelResult[] };
        if (Array.isArray(data.results) && data.results.length > 0) {
          setTvResults(data.results);
          if (autoPlayFirst) {
            setTvVideo(data.results[0]);
          }
        }
      }
    } catch {
      // keep existing results
    } finally {
      setTvSearching(false);
    }
  };

  const handleSprintPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    sprintPressStartRef.current = performance.now();
    engineRef.current?.input.setSprintButtonHeld(true);
    setSprintActive(true);
  };

  const handleSprintPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const pressStart = sprintPressStartRef.current;
    sprintPressStartRef.current = null;
    engineRef.current?.input.setSprintButtonHeld(false);
    if (pressStart !== null && performance.now() - pressStart < 240) {
      const next = !engineRef.current?.input.sprintToggled;
      engineRef.current?.input.setSprintToggled(next);
    }
    setSprintActive(Boolean(engineRef.current?.input.isSprintActive()));
  };

  const handleSprintPointerCancel = () => {
    sprintPressStartRef.current = null;
    engineRef.current?.input.setSprintButtonHeld(false);
    setSprintActive(Boolean(engineRef.current?.input.isSprintActive()));
  };

  const handleOpenBonusQuest = (subject: 'ENGLISH' | 'MATH') => {
    const latest = loadDailyQuestProgress();
    setQuestProgress(latest);
    setBonusPickerOpen(false);
    eduCoordsRef.current = null;
    if (subject === 'ENGLISH') {
      setActiveQuest({
        subject: 'ENGLISH',
        triggerType: 'bonus',
        title: 'Ekstra Elmas · İngilizce',
        subtitle: '+1 Elmas kazanmak için kelimeyi öğren!',
        englishQuestion: pickNextEnglishQuestion(latest),
      });
    } else {
      setActiveQuest({
        subject: 'MATH',
        triggerType: 'bonus',
        title: 'Ekstra Elmas · Matematik',
        subtitle: '+1 Elmas kazanmak için 2. sınıf problemini çöz!',
        mathProblem: generateMathProblem(),
      });
    }
  };

  const handleQuestSuccess = () => {
    if (!activeQuest) return;
    const progress = loadDailyQuestProgress();
    if (activeQuest.subject === 'ENGLISH' && activeQuest.englishQuestion) {
      progress.englishDone += 1;
      const wid = activeQuest.englishQuestion.target.id;
      if (!progress.learnedWordIds.includes(wid)) {
        progress.learnedWordIds.push(wid);
      }
      recordLearnedWordCumulative(wid);
    } else if (activeQuest.subject === 'MATH') {
      progress.mathDone += 1;
      if (activeQuest.mathProblem) {
        recordSolvedMathCumulative(activeQuest.mathProblem.topic);
      }
    }
    saveDailyQuestProgress(progress);
    setQuestProgress({ ...progress });
    setBigExamProgress(getBigExamProgress());
    setBigExamReady(isBigExamReady());

    if (activeQuest.triggerType === 'rival_duel' && activeQuest.rivalBotId) {
      engineRef.current?.resolveRivalDuelWin(activeQuest.rivalBotId);
      setActiveQuest(null);
      eduCoordsRef.current = null;
    } else if (activeQuest.triggerType === 'bonus') {
      engineRef.current?.addBagItem(BLOCKS.DIAMOND_ITEM, 1);
      engineRef.current?.eventBus.emit('ui:toast', '+1 Ekstra Elmas kazandın!');
      setActiveQuest(null);
      eduCoordsRef.current = null;
    } else {
      const coords = eduCoordsRef.current;
      eduCoordsRef.current = null;
      engineRef.current?.education.onAnswerSuccess(coords);
    }

    if (progress.englishDone >= DAILY_ENGLISH_GOAL && !progress.englishMapAwarded) {
      progress.englishMapAwarded = true;
      saveDailyQuestProgress(progress);
      setQuestProgress({ ...progress });
      engineRef.current?.grantTreasureMap('İngilizce Hedefi Tamamlandı', false);
    } else if (progress.mathDone >= DAILY_MATH_GOAL && !progress.mathMapAwarded) {
      progress.mathMapAwarded = true;
      saveDailyQuestProgress(progress);
      setQuestProgress({ ...progress });
      engineRef.current?.grantTreasureMap('Matematik Hedefi Tamamlandı', false);
    } else if (
      activeQuest.triggerType === 'bonus' &&
      !activeTreasureHunt &&
      (playerBag[BLOCKS.TREASURE_MAP] ?? 0) === 0 &&
      (progress.englishDone + progress.mathDone) % 3 === 0
    ) {
      engineRef.current?.grantTreasureMap('Ekstra Ders Başarısı', false);
    }

    if (isDailyGoalComplete(progress) && !progress.rewardClaimed) {
      progress.rewardClaimed = true;
      saveDailyQuestProgress(progress);
      setQuestProgress({ ...progress });
      unlockSuperExplorerForever();
      engineRef.current?.addBagItem(BLOCKS.DIAMOND_ITEM, 5);
      engineRef.current?.setOutfit('super_explorer');
      setAppearanceInput((prev) => ({ ...prev, outfitId: 'super_explorer' }));
      engineRef.current?.sound.playCelebrationApplause();
      setConfettiActive(true);
      setSuperCelebrationOpen(true);
      if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = window.setTimeout(() => {
        setConfettiActive(false);
      }, 8000);
    }
  };

  const filteredCatalog = INVENTORY_CATALOG.filter((id) => {
    const reqMod = MOD_BLOCK_MAP[id];
    if (reqMod && !enabledMods[reqMod]) return false;
    if (inventoryCategory === 'Tümü') return true;
    return BLOCK_META[id]?.category === inventoryCategory;
  });

  const activeBlockId = hotbarBlocks[selectedSlot];
  const activeBlockMeta = BLOCK_META[activeBlockId];
  const isPlayerChestModal = containerModal?.blockId === BLOCKS.CHEST;
  const isFridgeModal =
    containerModal?.blockId === BLOCKS.FRIDGE || containerModal?.blockId === BLOCKS.FRIDGE_OPEN;
  const containerPresets = isFridgeModal ? FRIDGE_FOOD_PRESETS : STORAGE_ITEM_PRESETS;
  const hasDoorState =
    containerModal?.blockId === BLOCKS.FRIDGE_OPEN ||
    containerModal?.blockId === BLOCKS.WARDROBE_OPEN ||
    containerModal?.blockId === BLOCKS.DRAWER_OPEN;

  const activeModsCount = countEnabledMods(enabledMods);
  const onlineBots = rivalHud.botStatuses.filter((b) => b.isOnline);
  const offlineBots = rivalHud.botStatuses.filter((b) => !b.isOnline);
  const humanPlayersCount = Math.max(netStatus.playerCount, netStatus.peers.length || 1);
  const activePlayersCount = humanPlayersCount + onlineBots.length;
  const totalRoomSlots = Math.max(activePlayersCount, humanPlayersCount + rivalHud.botStatuses.length);

  const anyModalOpen =
    inventoryOpen ||
    menuOpen ||
    mapModalOpen ||
    guideOpen ||
    modManagerOpen ||
    Boolean(activeQuest) ||
    bonusPickerOpen ||
    superCelebrationOpen ||
    Boolean(containerModal) ||
    Boolean(pcModal) ||
    Boolean(villagerModal) ||
    Boolean(signModal) ||
    Boolean(travelSignModal) ||
    Boolean(wardrobeModal) ||
    studioModalOpen ||
    Boolean(kitchenModal) ||
    Boolean(tvModal) ||
    Boolean(treasureChestModal) ||
    Boolean(oreChallengeModal) ||
    Boolean(frameModal) ||
    Boolean(easelModal) ||
    Boolean(treasureMapModal) ||
    examModalOpen ||
    teleportModalOpen;

  const dailyGoalDone = isDailyGoalComplete(questProgress);

  const activeVideo = PC_VIDEOS[selectedVideoIdx];
  const isNightTime = timeOfDay < 0.22 || timeOfDay >= 0.78;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden select-none">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Opening Flow: Başlıksız Giriş Ekranı (Title-Free Main Menu) */}
      {entryScreen === 'menu' && (
        <PixelMainMenu
          playerName={playerNameInput}
          appearance={appearanceInput}
          onSelectPlayer={handleSelectPlayerFromMenu}
          onOpenDesigner={() => setEntryScreen('designer')}
          gameMode={gameMode}
          onSelectGameMode={(mode) => {
            setGameMode(mode);
            engineRef.current?.setGameMode(mode);
          }}
          roomCode={roomInput}
          onRoomCodeChange={setRoomInput}
          onJoinRoom={(code) => {
            if (engineRef.current) {
              engineRef.current.network.joinRoom(code);
              setToastMsg(`Odaya katılınıyor: ${code}`);
            }
          }}
          onStartGame={() => handleStartGameFromMenu()}
          isOwner={isOwner}
        />
      )}

      {/* Opening Flow: Karakterini Tasarla (Character Designer) */}
      {entryScreen === 'designer' && (
        <PixelCharacterDesigner
          appearance={appearanceInput}
          playerName={playerNameInput}
          onSaveAppearance={(next) => {
            setAppearanceInput(next);
            saveAppearanceForPlayer(playerNameInput, next);
            if (engineRef.current) {
              engineRef.current.network.updateProfile(playerNameInput, next);
              engineRef.current.syncLocalProfile();
            }
          }}
          onSaveAndStartGame={(next) => {
            handleStartGameFromMenu(next);
          }}
          onClose={() => setEntryScreen('menu')}
        />
      )}

      {/* In-Game Gameplay HUD Elements */}
      {entryScreen === 'playing' && (
        <>
          {/* Fullscreen Touch Interaction Layer */}
          {touchHudVisible && !anyModalOpen && (
        <div
          className="fixed inset-0 z-10 pointer-events-auto"
          onTouchStart={(e) => {
            const t = e.changedTouches[0];
            engineRef.current?.input.handleScreenTouchStart(t.identifier, t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            for (const t of Array.from(e.changedTouches)) {
              engineRef.current?.input.handleScreenTouchMove(t.identifier, t.clientX, t.clientY);
            }
          }}
          onTouchEnd={(e) => {
            for (const t of Array.from(e.changedTouches)) {
              engineRef.current?.input.handleScreenTouchEnd(t.identifier);
            }
          }}
          onTouchCancel={(e) => {
            for (const t of Array.from(e.changedTouches)) {
              engineRef.current?.input.handleScreenTouchEnd(t.identifier);
            }
          }}
          onMouseDown={(e) => {
            if (e.button === 0) {
              engineRef.current?.input.handleScreenTouchStart(-1, e.clientX, e.clientY);
            } else if (e.button === 2) {
              engineRef.current?.input.triggerPlaceAction();
            }
          }}
          onMouseMove={(e) => {
            engineRef.current?.input.handleScreenTouchMove(-1, e.clientX, e.clientY);
          }}
          onMouseUp={(e) => {
            if (e.button === 0) {
              engineRef.current?.input.handleScreenTouchEnd(-1);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
        />
      )}

      {/* Center Crosshair + 0.6s Long-Press Break Progress Ring */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-15 w-10 h-10 flex items-center justify-center">
        <svg width="40" height="40" viewBox="0 0 40 40" className="overflow-visible">
          <g
            ref={progressGroupRef}
            style={{ opacity: 0, transition: 'opacity 90ms ease-out' }}
          >
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(15, 23, 42, 0.55)"
              strokeWidth="3"
            />
            <circle
              ref={progressCircleRef}
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="#facc15"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE}
              transform="rotate(-90 20 20)"
            />
          </g>
          <rect x="11" y="19" width="18" height="2" fill="rgba(255,255,255,0.92)" />
          <rect x="19" y="11" width="2" height="18" fill="rgba(255,255,255,0.92)" />
        </svg>
      </div>

      {/* Action Toast Notification */}
      {activeTelescopeTitle && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 42%, rgba(15, 23, 42, 0.45) 66%, rgba(2, 6, 23, 0.92) 86%)',
            }}
          />
          <div className="fixed top-20 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-950/90 border border-amber-400/50 text-amber-100 text-xs font-bold shadow-xl pointer-events-auto">
            <Search className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{activeTelescopeTitle}</span>
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                engineRef.current?.exitTelescopeView(false);
              }}
              className="ml-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] cursor-pointer active:scale-95"
            >
              Dürbünden Ayrıl
            </button>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-slate-900/90 border border-white/20 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg shadow-lg text-center max-w-[80vw]">
          {toastMsg}
        </div>
      )}

      {/* Clean Top HUD Bar: Single Row of 4 Icon-Only Controls + Compact Clickable Minimap */}
      <header
        className="fixed z-25 flex items-start justify-between gap-2 pointer-events-none"
        style={{
          top: 'max(10px, env(safe-area-inset-top))',
          left: 'max(10px, env(safe-area-inset-left))',
          right: 'max(10px, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-1.5 flex-nowrap pointer-events-auto">
          {/* 1. Chat Icon */}
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setChatDrawerOpen((prev) => {
                const next = !prev;
                if (next) {
                  setUnreadChatCount(0);
                  window.setTimeout(() => chatInputRef.current?.focus(), 40);
                }
                return next;
              });
            }}
            title="Sohbet"
            aria-label="Sohbet"
            className={`relative w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-all active:scale-95 shrink-0 shadow-md ${
              chatDrawerOpen
                ? 'bg-sky-500/35 border-sky-400 text-sky-100'
                : 'text-white hover:border-sky-400/70'
            }`}
            style={{
              background: chatDrawerOpen ? undefined : 'var(--hud-bg)',
              borderColor: chatDrawerOpen ? undefined : 'var(--hud-border)',
            }}
          >
            <MessageSquare className="w-4 h-4 text-sky-300 shrink-0" />
            {!chatDrawerOpen && unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black leading-none flex items-center justify-center font-mono-tabular">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* 2. Menu Icon (☰) */}
          <button
            type="button"
            onClick={() => handleOpenMenu('home')}
            title="Menü"
            aria-label="Menü"
            className="w-9 h-9 rounded-lg border flex items-center justify-center text-white hover:border-sky-400/70 cursor-pointer transition-transform active:scale-95 shrink-0 shadow-md"
            style={{
              background: 'var(--hud-bg)',
              borderColor: 'var(--hud-border)',
            }}
          >
            <Menu className="w-4 h-4 text-sky-300 shrink-0" />
          </button>

          {/* 3. Active Players Count Icon */}
          <button
            type="button"
            onClick={() => handleOpenMenu('home')}
            title="Aktif Oyuncular"
            aria-label="Aktif Oyuncular"
            className="h-9 px-2.5 rounded-lg border flex items-center gap-1.5 text-xs font-extrabold text-emerald-200 cursor-pointer transition-transform active:scale-95 whitespace-nowrap shrink-0 shadow-md"
            style={{
              background: 'var(--hud-bg)',
              borderColor: 'rgba(52, 211, 153, 0.45)',
            }}
          >
            <Users className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="font-mono-tabular">{activePlayersCount}</span>
          </button>

          {/* 4. Camera 1P / 3P Icon */}
          <button
            type="button"
            onClick={() => engineRef.current?.toggleCameraMode()}
            title="Kamera 1P / 3P (V)"
            aria-label="Kamera 1P / 3P"
            className={`h-9 px-2.5 rounded-lg border flex items-center gap-1 text-xs font-extrabold cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0 shadow-md ${
              cameraMode === 'third'
                ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                : 'text-slate-100 hover:border-sky-400/70'
            }`}
            style={{
              background: cameraMode === 'third' ? undefined : 'var(--hud-bg)',
              borderColor: cameraMode === 'third' ? undefined : 'var(--hud-border)',
            }}
          >
            <Camera className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="text-[11px] font-mono-tabular">
              {cameraMode === 'third' ? '3P' : '1P'}
            </span>
          </button>

          {/* 5. Big World Map ("Harita") Button */}
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setInventoryOpen(false);
              setMenuOpen(false);
              setGuideOpen(false);
              setMapModalOpen(true);
            }}
            title="Büyük Dünya Haritası"
            aria-label="Harita"
            className="h-9 px-2.5 rounded-lg border flex items-center gap-1.5 text-xs font-extrabold text-emerald-100 hover:border-emerald-300 cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0 shadow-md"
            style={{
              background: 'var(--hud-bg)',
              borderColor: 'rgba(52, 211, 153, 0.5)',
            }}
          >
            <MapPin className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Harita</span>
          </button>
        </div>

        {/* Top-Right Compact Clickable Live Radar Minimap */}
        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setInventoryOpen(false);
            setMenuOpen(false);
            setGuideOpen(false);
            setMapModalOpen(true);
          }}
          onClick={(e) => {
            e.stopPropagation();
            setInventoryOpen(false);
            setMenuOpen(false);
            setGuideOpen(false);
            setMapModalOpen(true);
          }}
          title="Haritayı Büyüt"
          aria-label="Mini Harita"
          className="pointer-events-auto relative rounded-xl border p-1 shadow-lg cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 text-left shrink-0"
          style={{
            background: 'var(--hud-bg)',
            borderColor: 'var(--hud-border)',
          }}
        >
          <canvas
            ref={minimapCanvasRef}
            width={104}
            height={104}
            className="w-[74px] h-[74px] sm:w-[90px] sm:h-[90px] rounded-lg block"
            style={{ imageRendering: 'pixelated' }}
          />
          <span className="absolute top-1.5 left-1.5 text-[9px] font-bold font-mono-tabular text-white bg-slate-950/80 px-1 rounded leading-tight">
            K
          </span>
          <span className="absolute top-1.5 right-1.5 bg-slate-950/80 text-white p-0.5 rounded">
            <Maximize2 className="w-2.5 h-2.5" />
          </span>
        </button>
      </header>

      {/* Left-Side Active Treasure Compass & Ghost Chat (Clean, Below 4-Icon Row) */}
      {!anyModalOpen && (
        <div
          className="fixed z-20 flex flex-col gap-1.5 pointer-events-none max-w-[240px] sm:max-w-[265px]"
          style={{
            top: 'max(56px, calc(env(safe-area-inset-top) + 48px))',
            left: 'max(10px, env(safe-area-inset-left))',
          }}
        >

          {/* Active Treasure Map Hot/Cold Compass */}
          {activeTreasureHunt && (
            <button
              type="button"
              onClick={() => engineRef.current?.openTreasureMap()}
              className={`pointer-events-auto rounded-xl border-2 px-2.5 py-2 shadow-lg text-left cursor-pointer transition-transform active:scale-95 ${
                activeTreasureHunt.tempLevel === 'burning'
                  ? 'bg-rose-950/90 border-rose-400 text-rose-100'
                  : activeTreasureHunt.tempLevel === 'hot'
                    ? 'bg-amber-950/90 border-amber-400 text-amber-100'
                    : activeTreasureHunt.tempLevel === 'warm'
                      ? 'bg-yellow-950/90 border-yellow-400/80 text-yellow-100'
                      : 'bg-slate-950/90 border-sky-400/75 text-sky-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Navigation
                    className="w-3.5 h-3.5 text-amber-300 shrink-0 transition-transform"
                    style={{
                      transform: `rotate(${Math.round(activeTreasureHunt.relativeAngleDeg)}deg)`,
                    }}
                  />
                  <span className="text-[11px] font-extrabold truncate">
                    Hazine Avı · ~{activeTreasureHunt.distance} adım
                  </span>
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                  Harita
                </span>
              </div>
              <div className="mt-1 text-[10px] font-semibold opacity-95 leading-snug">
                {activeTreasureHunt.tempLabel}
              </div>
              {rivalHud.racingTreasureBotName && (
                <div className="mt-1 text-[10px] font-bold text-amber-200 flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate">{rivalHud.racingTreasureBotName} de X&apos;e koşuyor!</span>
                </div>
              )}
            </button>
          )}

          {/* Pro Hayalet Sohbet (Smart Ghost Chat HUD: 5s fade-out + toggleable history & input) */}
          {!chatDrawerOpen ? (
            <div className="pointer-events-none flex flex-col gap-1 w-[min(360px,58vw)]">
              {chatMessages
                .filter((m) => chatNow - m.receivedAt < 5800)
                .slice(-5)
                .map((m) => {
                  const age = chatNow - m.receivedAt;
                  const fading = age >= 5000;
                  if (m.kind === 'system') {
                    return (
                      <div
                        key={m.id}
                        className={`rounded-lg bg-slate-950/38 backdrop-blur-[2px] border border-sky-400/20 px-2.5 py-1 text-[13px] sm:text-[14px] font-semibold leading-snug text-sky-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-opacity duration-700 ${
                          fading ? 'opacity-0' : 'opacity-100'
                        }`}
                      >
                        <span className="text-sky-300 font-extrabold mr-1.5">•</span>
                        <span>{m.text}</span>
                      </div>
                    );
                  }
                  if (m.kind === 'alarm') {
                    return (
                      <div
                        key={m.id}
                        className={`rounded-lg bg-red-950/65 backdrop-blur-[2px] border border-red-400/50 px-2.5 py-1 text-[13px] sm:text-[14px] font-bold leading-snug text-red-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-opacity duration-700 ${
                          fading ? 'opacity-0' : 'opacity-100'
                        }`}
                      >
                        <span className="text-red-300 font-black mr-1.5">🚨 ALARM:</span>
                        <span>{m.text}</span>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg bg-slate-950/38 backdrop-blur-[2px] border border-white/10 px-2.5 py-1 text-[13px] sm:text-[14px] font-semibold leading-snug text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.92)] transition-opacity duration-700 break-words ${
                        fading ? 'opacity-0' : 'opacity-100'
                      }`}
                    >
                      {m.tagTarget && (
                        <span className="font-extrabold text-[#22c55e] mr-1.5">
                          {m.tagTarget}:
                        </span>
                      )}
                      <span
                        className="font-extrabold mr-1.5"
                        style={{ color: m.color || '#93c5fd' }}
                      >
                        {m.sender}:
                      </span>
                      <span className="text-slate-100">{m.text}</span>
                    </div>
                  );
                })}

              {typingBotNames.length > 0 && (
                <div className="inline-flex items-center gap-1.5 self-start rounded-lg bg-slate-950/42 backdrop-blur-[2px] border border-emerald-400/25 px-2.5 py-1 text-[13px] font-semibold text-emerald-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  <span>{typingBotNames.join(', ')} yazıyor</span>
                  <span className="inline-flex gap-0.5">
                    <span className="w-1 h-1 rounded-full bg-emerald-300 animate-bounce" />
                    <span className="w-1 h-1 rounded-full bg-emerald-300 animate-bounce" style={{ animationDelay: '120ms' }} />
                    <span className="w-1 h-1 rounded-full bg-emerald-300 animate-bounce" style={{ animationDelay: '240ms' }} />
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div
              className="pointer-events-auto rounded-xl border px-3 py-2 shadow-xl text-white w-[min(340px,78vw)] sm:w-[360px]"
              style={{
                background: 'rgba(15, 23, 42, 0.92)',
                borderColor: 'rgba(148, 163, 184, 0.35)',
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MessageSquare className="w-4 h-4 text-sky-300 shrink-0" />
                  <span className="text-xs font-extrabold text-sky-100 truncate">
                    Sohbet Geçmişi
                  </span>
                  {rivalHud.pelinFriendship >= 35 && (
                    <span className="px-1.5 py-0.5 rounded bg-pink-500/25 border border-pink-400/40 text-pink-200 text-[10px] font-bold shrink-0">
                      Kızlar Takımı %{rivalHud.pelinFriendship}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setChatDrawerOpen(false)}
                  className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  title="Sohbeti Kapat"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2 max-h-44 overflow-y-auto space-y-1.5 pr-1 text-[12.5px] sm:text-[13px] leading-snug">
                {chatMessages.length === 0 ? (
                  <div className="text-slate-400 italic text-xs">
                    Örn: &quot;P yanıma gel&quot;, &quot;M yarışalım&quot;, &quot;selam&quot;...
                  </div>
                ) : (
                  chatMessages.slice(-20).map((m) => {
                    if (m.kind === 'system') {
                      return (
                        <div key={m.id} className="break-words flex items-start gap-1.5 text-sky-200 italic">
                          <span className="px-1 py-0.5 rounded bg-sky-950/80 border border-sky-500/40 text-sky-300 font-bold text-[9px] shrink-0 mt-0.5">
                            SİSTEM
                          </span>
                          <span>{m.text}</span>
                        </div>
                      );
                    }
                    if (m.kind === 'alarm') {
                      return (
                        <div key={m.id} className="break-words flex items-start gap-1.5 bg-red-950/70 p-1.5 rounded border border-red-500/50">
                          <span className="text-red-400 font-black shrink-0">🚨 ALARM:</span>
                          <span className="text-red-100 font-bold">{m.text}</span>
                        </div>
                      );
                    }
                    return (
                      <div key={m.id} className="break-words">
                        {m.tagTarget && (
                          <span className="font-extrabold text-[#22c55e] mr-1.5">
                            {m.tagTarget}:
                          </span>
                        )}
                        <span
                          className="font-extrabold mr-1.5"
                          style={{ color: m.color || '#93c5fd' }}
                        >
                          {m.sender}:
                        </span>
                        <span className="text-slate-100">{m.text}</span>
                      </div>
                    );
                  })
                )}

                {typingBotNames.length > 0 && (
                  <div className="text-emerald-300 text-xs font-semibold italic pt-0.5">
                    {typingBotNames.join(', ')} yazıyor...
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center gap-1.5">
                {[
                  { prefix: 'P ', label: 'P Pelin', cls: 'border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/20' },
                  { prefix: 'M ', label: 'M Mert', cls: 'border-blue-400/45 text-blue-300 hover:bg-blue-500/20' },
                  { prefix: 'C ', label: 'C Can', cls: 'border-orange-400/45 text-orange-300 hover:bg-orange-500/20' },
                ].map((tag) => (
                  <button
                    key={tag.prefix}
                    type="button"
                    onClick={() => {
                      setChatInput((prev) => tag.prefix + prev.replace(/^[PMC]\s+/, ''));
                      chatInputRef.current?.focus();
                    }}
                    className={`px-2 py-0.5 rounded-md border bg-slate-900/60 text-[11px] font-bold cursor-pointer ${tag.cls}`}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = chatInput.trim();
                  if (!trimmed) return;
                  engineRef.current?.sendPlayerChat(trimmed);
                  setChatInput('');
                  setChatDrawerOpen(false);
                }}
                className="flex items-center gap-1.5 pt-1.5"
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Mesaj yaz... (P, M, C)"
                  maxLength={80}
                  className="min-w-0 flex-1 rounded-lg bg-slate-900/90 border border-slate-600/80 px-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer"
                >
                  Gönder
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Compact Bottom Center 9-Slot Minecraft Hotbar + Health/Energy + Contextual Quick Actions */}
      <div
        className="fixed left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1"
        style={{ bottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        {/* Drone Flight Banner / Desktop Controls */}
        {droneActive && !anyModalOpen && (
          <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-400/70 text-white text-xs shadow-lg mb-0.5">
            <span className="text-cyan-300 font-bold flex items-center gap-1">
              <Plane className="w-3.5 h-3.5" />
              <span>Drone</span>
            </span>
            {!touchHudVisible && (
              <>
                <button
                  type="button"
                  onMouseDown={() => engineRef.current?.setDroneVerticalInput(1)}
                  onMouseUp={() => engineRef.current?.setDroneVerticalInput(0)}
                  onMouseLeave={() => engineRef.current?.setDroneVerticalInput(0)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold cursor-pointer"
                >
                  Yüksel ↑
                </button>
                <button
                  type="button"
                  onMouseDown={() => engineRef.current?.setDroneVerticalInput(-1)}
                  onMouseUp={() => engineRef.current?.setDroneVerticalInput(0)}
                  onMouseLeave={() => engineRef.current?.setDroneVerticalInput(0)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold cursor-pointer"
                >
                  Alçal ↓
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.toggleDroneMode()}
              className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold cursor-pointer"
            >
              Dronu Geri Çağır / Çık
            </button>
          </div>
        )}

        {/* Contextual Quick Action Buttons (Villager, Sleep, Bathtub, Food, Drone Item) */}
        {!droneActive && !anyModalOpen && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 mb-0.5">
            {nearbyVillager && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.interactWithNearestVillager();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg border border-emerald-200/70 cursor-pointer transition-transform active:scale-95"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {nearbyVillager.title} {nearbyVillager.name} · Takas Et
                </span>
                <span className="hidden sm:inline text-[10px] bg-slate-950/20 px-1.5 py-0.5 rounded font-mono-tabular">
                  F
                </span>
              </button>
            )}

            {playerPose === 'sleep' && (
              <button
                type="button"
                onClick={() => engineRef.current?.requestWakeUpMorning()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Sunrise className="w-3.5 h-3.5" />
                <span>Sabaha Uyan</span>
              </button>
            )}

            {nearFullBathtub && (
              <button
                type="button"
                onClick={() => engineRef.current?.emptyBathtub()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>Küveti Boşalt</span>
              </button>
            )}

            {FOOD_META[activeBlockId] && !activeBlockMeta?.plantsCrop && (playerBag[activeBlockId] ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => engineRef.current?.eatFoodItem(activeBlockId, true)}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Ye: {activeBlockMeta?.name}</span>
              </button>
            )}

            {activeBlockId === BLOCKS.DRONE_ITEM && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleDroneMode()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Plane className="w-3.5 h-3.5" />
                <span>Dronu Havalandır</span>
              </button>
            )}

            {activeBlockId === BLOCKS.CAMERA && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.takePhotoSnapshot();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg border border-amber-200 cursor-pointer active:scale-95"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Fotoğraf Çek</span>
              </button>
            )}

            {activeBlockId === BLOCKS.TREASURE_MAP && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.openTreasureMap();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg border border-amber-200 cursor-pointer active:scale-95"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Define Haritasını Aç</span>
              </button>
            )}

            {(activeBlockId === BLOCKS.JUMP_POTION ||
              activeBlockId === BLOCKS.SPEED_POTION ||
              activeBlockId === BLOCKS.WATER_BREATHING_POTION ||
              activeBlockId === BLOCKS.HOME_TELEPORT_STONE) && (
              <button
                type="button"
                onClick={() => engineRef.current?.useMagicItem(activeBlockId)}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Kullan: {activeBlockMeta?.name}</span>
              </button>
            )}

            {mountedUnicorn ? (
              <button
                type="button"
                onClick={() => engineRef.current?.dismountUnicorn()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-400 hover:bg-pink-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Unicorndan İn</span>
              </button>
            ) : (
              nearbyRideableUnicorn && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.mountNearestUnicorn()}
                  className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs shadow-lg cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unicorna Bin</span>
                </button>
              )
            )}

            {budgieState === 'shoulder' && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.interactWithBudgie();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs shadow-lg border border-emerald-500/40 cursor-pointer active:scale-95"
              >
                <Heart className="w-3.5 h-3.5 text-emerald-700 fill-emerald-600" />
                <span>Limon Omzunda · Sev &amp; Konuştur</span>
              </button>
            )}

            {lookedDoor && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.toggleDoorLock(lookedDoor.x, lookedDoor.y, lookedDoor.z);
                }}
                className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs shadow-lg cursor-pointer active:scale-95 ${
                  lookedDoor.isLocked
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/50'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{lookedDoor.isLocked ? 'Kapı Kilidini Aç' : 'Kapıyı Kilitle'}</span>
              </button>
            )}

            {rivalHud.thiefBot ? (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.challengeRivalBot(rivalHud.thiefBot!.id);
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs shadow-lg border border-amber-300/70 cursor-pointer active:scale-95"
              >
                <Shield className="w-3.5 h-3.5 text-amber-200" />
                <span>
                  {rivalHud.thiefBot.stashedInCabin
                    ? `${rivalHud.thiefBot.name} Eşyanı Kulübesine Sakladı (${rivalHud.thiefBot.distance}m) · Düello Yap`
                    : `${rivalHud.thiefBot.name} Eşyanı Kaçırıyor (${rivalHud.thiefBot.distance}m) · Düello Yap`}
                </span>
              </button>
            ) : (
              rivalHud.nearbyBot && (
                <>
                  {rivalHud.nearbyBot.isHelper && (
                    <button
                      type="button"
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        engineRef.current?.shareItemWithPelin();
                      }}
                      className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs shadow-lg border border-pink-200/60 cursor-pointer active:scale-95"
                    >
                      <Heart className="w-3.5 h-3.5 text-pink-100 fill-pink-100" />
                      <span>Pelin&apos;le Paylaş · %{rivalHud.pelinFriendship}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.challengeRivalBot(rivalHud.nearbyBot!.id);
                    }}
                    className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-xs shadow-lg border border-amber-200/50 cursor-pointer active:scale-95"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-200" />
                    <span>{rivalHud.nearbyBot.name} · Düello Yap</span>
                  </button>
                </>
              )
            )}

            {jumpBoostRemaining > 0 && (
              <div className="pointer-events-none flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-500/85 text-white text-[11px] font-bold font-mono-tabular shadow">
                <ArrowUp className="w-3 h-3" />
                <span>Zıplama {jumpBoostRemaining}sn</span>
              </div>
            )}

            {speedBoostRemaining > 0 && (
              <div className="pointer-events-none flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-500/85 text-white text-[11px] font-bold font-mono-tabular shadow">
                <Zap className="w-3 h-3" />
                <span>Hız {speedBoostRemaining}sn</span>
              </div>
            )}

            {isMermaidTransformed && (
              <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-teal-500/90 text-slate-950 text-[11px] font-extrabold shadow-lg border border-cyan-200/80">
                <Waves className="w-3.5 h-3.5" />
                <span>Deniz Kızı Modu · Sınırsız Nefes</span>
              </div>
            )}

            {parachuteActive && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleParachute()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Paraşüt Açık · Kapat</span>
              </button>
            )}

            {mountedDinoName ? (
              <button
                type="button"
                onClick={() => engineRef.current?.dismountDino()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Dinozordan İn ({mountedDinoName})</span>
              </button>
            ) : (
              nearbyRideableDino &&
              mountedVehicleType === 'none' &&
              !mountedUnicorn && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.mountNearestDino()}
                  className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Dinozora Bin</span>
                </button>
              )
            )}

            {mountedVehicleType === 'none' && nearbyVehicle && (
              <button
                type="button"
                onClick={() => engineRef.current?.boardNearestVehicle()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                {nearbyVehicle.type === 'rocket' ? (
                  <Rocket className="w-3.5 h-3.5" />
                ) : nearbyVehicle.type === 'car' ? (
                  <Car className="w-3.5 h-3.5" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>
                  {nearbyVehicle.type === 'rocket'
                    ? 'Rokete Bin'
                    : nearbyVehicle.type === 'minecart'
                      ? 'Maden Vagonuna Bin'
                      : nearbyVehicle.type === 'car'
                        ? 'Araca Bin / Sür'
                        : 'Kaykaya Bin'}
                </span>
              </button>
            )}

            {(mountedVehicleType === 'rocket' || rocketFlying) && (
              <>
                {!rocketFlying ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.launchMountedRocket()}
                    className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-extrabold text-xs shadow-lg cursor-pointer active:scale-95"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Fırlat</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.deployParachuteAndDismount()}
                    className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer active:scale-95"
                  >
                    <Wind className="w-3.5 h-3.5" />
                    <span>Paraşüt Aç &amp; İn</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => engineRef.current?.dismountVehicle()}
                  className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Roketten İn</span>
                </button>
              </>
            )}

            {(mountedVehicleType === 'car' || mountedVehicleType === 'minecart' || activeVehicle === 'car') && (
              <button
                type="button"
                onClick={() => engineRef.current?.dismountVehicle()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Car className="w-3.5 h-3.5" />
                <span>{mountedVehicleType === 'minecart' ? 'Vagondan İn' : 'Arabadan İn'}</span>
              </button>
            )}

            {(mountedVehicleType === 'hoverboard' || activeVehicle === 'hoverboard') && (
              <button
                type="button"
                onClick={() => engineRef.current?.dismountVehicle()}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Kaykaydan İn</span>
              </button>
            )}

            {astronautHelmetOn && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleModItem(BLOCKS.ASTRONAUT_HELMET)}
                className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-400/50 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Kaskı Çıkar</span>
              </button>
            )}

            {mermaidNecklaceOn && (
              <button
                type="button"
                onClick={() => engineRef.current?.setMermaidNecklace(null)}
                className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan-900/90 hover:bg-cyan-800 text-cyan-200 border border-cyan-400/50 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Gem className="w-3.5 h-3.5 text-cyan-300" />
                <span>Kolye Takılı · Çıkar</span>
              </button>
            )}

            {(activeBlockId === BLOCKS.SPACE_ROCKET_ITEM ||
              activeBlockId === BLOCKS.ASTRONAUT_HELMET ||
              isMermaidNecklaceItem(activeBlockId) ||
              activeBlockId === BLOCKS.MINI_RACE_CAR ||
              activeBlockId === BLOCKS.HOVERBOARD) && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleModItem(activeBlockId)}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                {activeBlockId === BLOCKS.SPACE_ROCKET_ITEM || activeBlockId === BLOCKS.ASTRONAUT_HELMET ? (
                  <Rocket className="w-3.5 h-3.5" />
                ) : isMermaidNecklaceItem(activeBlockId) ? (
                  <Waves className="w-3.5 h-3.5" />
                ) : activeBlockId === BLOCKS.MINI_RACE_CAR ? (
                  <Car className="w-3.5 h-3.5" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>Kullan: {activeBlockMeta?.name}</span>
              </button>
            )}

            {trainStatusText && (
              <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/90 text-amber-200 text-[11px] font-bold shadow border border-amber-400/35">
                <Compass className="w-3.5 h-3.5 text-amber-300" />
                <span>{trainStatusText}</span>
              </div>
            )}

            {activeRideState ? (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.dismountCustomRide(false);
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs shadow-lg border border-white/20 cursor-pointer active:scale-95"
              >
                {activeRideState.kind === 'boat' ? (
                  <Anchor className="w-3.5 h-3.5" />
                ) : activeRideState.kind === 'train' ? (
                  <Compass className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{activeRideState.exitLabel}</span>
              </button>
            ) : (
              customInteractPrompt && (
                <button
                  type="button"
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    engineRef.current?.interactCustomNearest();
                  }}
                  className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white font-extrabold text-xs shadow-lg border border-white/25 cursor-pointer active:scale-95 ${
                    customInteractPrompt.kind === 'secret'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-fuchsia-500 hover:bg-fuchsia-400'
                  }`}
                >
                  {customInteractPrompt.kind === 'boat' ? (
                    <Anchor className="w-3.5 h-3.5" />
                  ) : customInteractPrompt.kind === 'palace' ? (
                    <Crown className="w-3.5 h-3.5" />
                  ) : customInteractPrompt.kind === 'secret' ? (
                    <KeyRound className="w-3.5 h-3.5" />
                  ) : customInteractPrompt.kind === 'train' ? (
                    <Compass className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{customInteractPrompt.action}</span>
                </button>
              )
            )}

            {FOOD_META[activeBlockId] && (
              <button
                type="button"
                onClick={() => engineRef.current?.eatFoodItem(activeBlockId, true)}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer active:scale-95"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>
                  {isDrinkFoodId(activeBlockId) ? 'İç' : 'Ye'}: {activeBlockMeta?.name}
                </span>
              </button>
            )}
          </div>
        )}

        {(activeBlockMeta || targetBlockName) && (
          <div className="text-[11px] font-semibold text-white/95 bg-slate-950/75 px-2.5 py-0.5 rounded pointer-events-none flex items-center gap-1.5">
            {activeBlockMeta && (
              <span>
                {activeBlockMeta.name}
                {playerBag[activeBlockId] !== undefined ? ` (${playerBag[activeBlockId]})` : ''}
              </span>
            )}
            {targetBlockName && (
              <span className="text-amber-300 border-l border-white/20 pl-1.5">
                {targetBlockName}
              </span>
            )}
          </div>
        )}

        {/* Compact Survival Health & Energy Bars */}
        <div className="w-full max-w-[330px] flex items-center gap-2 px-2 py-0.5 rounded-lg bg-slate-950/70 border border-white/10 pointer-events-none">
          <div className="flex-1 flex items-center gap-1.5">
            <Heart className="w-3 h-3 text-rose-400 fill-rose-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-150"
                style={{ width: `${health}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-tabular font-bold text-rose-200 w-6 text-right">
              {health}
            </span>
          </div>
          <div className="flex-1 flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${energy}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-tabular font-bold text-amber-200 w-6 text-right">
              {energy}
            </span>
          </div>
        </div>

        {inWater && !isMermaidTransformed && (
          <div className="w-full max-w-[330px] flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-sky-950/85 border border-cyan-400/35 pointer-events-none">
            <Droplets className="w-3 h-3 text-cyan-300 shrink-0" />
            <span className="text-[10px] font-bold text-cyan-200">Nefes</span>
            <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${oxygen <= 25 ? 'bg-rose-500' : 'bg-cyan-400'}`}
                style={{ width: `${oxygen}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-tabular font-bold text-cyan-100 w-7 text-right">
              {oxygen}%
            </span>
          </div>
        )}

        <nav
          aria-label="9 Slotlu Hızlı Erişim Envanteri"
          className="flex items-center gap-1 p-1 rounded-xl border max-w-[96vw] overflow-x-auto"
          style={{
            background: 'var(--hud-bg)',
            borderColor: 'var(--hud-border)',
          }}
        >
          {hotbarBlocks.map((blockId, idx) => {
            const meta = BLOCK_META[blockId];
            const active = selectedSlot === idx;
            const previewUrl = blockPreviews[blockId];
            const bagCount = playerBag[blockId];
            return (
              <button
                key={`${idx}-${blockId}`}
                type="button"
                onClick={() => engineRef.current?.selectHotbar(idx)}
                title={meta?.name}
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-transform shrink-0"
                style={{
                  border: active ? '2px solid #facc15' : '1.5px solid rgba(255, 255, 255, 0.18)',
                  background: active ? 'rgba(250, 204, 21, 0.24)' : 'rgba(0, 0, 0, 0.38)',
                  transform: active ? 'translateY(-1.5px)' : 'none',
                  color: '#fff',
                }}
              >
                <span className="absolute top-0.5 left-1 text-[8px] opacity-75 font-mono-tabular leading-none">
                  {idx + 1}
                </span>
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={meta?.name}
                    className="w-5 h-5 rounded-sm border border-black/40"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : (
                  <span
                    className="w-4 h-4 rounded-sm border border-black/40 block"
                    style={{ backgroundColor: meta?.color ?? '#94a3b8' }}
                  />
                )}
                {bagCount !== undefined && (
                  <span className="absolute bottom-0.5 right-0.5 text-[9px] font-bold font-mono-tabular bg-slate-950/85 text-amber-300 px-1 rounded leading-tight">
                    {bagCount}
                  </span>
                )}
              </button>
            );
          })}

          <div className="w-px h-6 bg-white/20 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setMapModalOpen(false);
              setGuideOpen(false);
              setContainerModal(null);
              setPcModal(null);
              setVillagerModal(null);
              setInventoryOpen((v) => !v);
            }}
            title="Envanter (E)"
            className="h-8 sm:h-9 px-2 rounded-lg flex items-center gap-1 cursor-pointer transition-colors shrink-0 text-[11px] font-semibold text-white"
            style={{
              border: inventoryOpen ? '2px solid #38bdf8' : '1.5px solid rgba(255, 255, 255, 0.22)',
              background: inventoryOpen ? 'rgba(56, 189, 248, 0.32)' : 'rgba(15, 23, 42, 0.65)',
            }}
          >
            <Backpack className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden sm:inline">Envanter</span>
          </button>
        </nav>
      </div>

      {/* Tablet / Mobile Touch Controls */}
      {touchHudVisible && (
        <div className="fixed inset-0 pointer-events-none z-20">
          <div
            ref={joyZoneRef}
            className="absolute w-36 h-36 pointer-events-auto flex items-center justify-center"
            style={{
              left: 'max(16px, env(safe-area-inset-left))',
              bottom: 'max(72px, env(safe-area-inset-bottom))',
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const t = e.changedTouches[0];
              const rect = joyZoneRef.current!.getBoundingClientRect();
              joyStateRef.current = {
                touchId: t.identifier,
                cx: rect.left + rect.width / 2,
                cy: rect.top + rect.height / 2,
              };
              updateJoystick(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              e.preventDefault();
              e.stopPropagation();
              for (const t of Array.from(e.changedTouches)) {
                if (t.identifier === joyStateRef.current.touchId) {
                  updateJoystick(t.clientX, t.clientY);
                }
              }
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              for (const t of Array.from(e.changedTouches)) {
                if (t.identifier === joyStateRef.current.touchId) {
                  joyStateRef.current.touchId = null;
                  if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
                  engineRef.current?.input.setJoystickVector(0, 0);
                }
              }
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              for (const t of Array.from(e.changedTouches)) {
                if (t.identifier === joyStateRef.current.touchId) {
                  joyStateRef.current.touchId = null;
                  if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
                  engineRef.current?.input.setJoystickVector(0, 0);
                }
              }
            }}
          >
            <div className="relative w-[120px] h-[120px] rounded-2xl bg-slate-900/55 border-2 border-white/25 flex items-center justify-center">
              <ArrowUp className="w-4 h-4 text-white/55 absolute top-2" />
              <ArrowDown className="w-4 h-4 text-white/55 absolute bottom-2" />
              <ArrowLeft className="w-4 h-4 text-white/55 absolute left-2" />
              <ArrowRight className="w-4 h-4 text-white/55 absolute right-2" />
              <div
                ref={knobRef}
                className="w-[46px] h-[46px] rounded-xl bg-white/55 border-2 border-white shadow-lg"
                style={{ transition: 'transform 40ms linear' }}
              />
            </div>
          </div>

          <div
            className="absolute pointer-events-auto flex flex-col items-end gap-2.5"
            style={{
              right: 'max(18px, env(safe-area-inset-right))',
              bottom: 'max(76px, env(safe-area-inset-bottom))',
            }}
          >
            {droneActive ? (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(1);
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(0);
                  }}
                  onMouseLeave={() => engineRef.current?.setDroneVerticalInput(0)}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(1);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(0);
                  }}
                  onTouchCancel={() => engineRef.current?.setDroneVerticalInput(0)}
                  className="w-20 h-12 rounded-xl border-2 border-cyan-300 bg-cyan-500/60 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-lg active:scale-95 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>Yüksel</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(-1);
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(0);
                  }}
                  onMouseLeave={() => engineRef.current?.setDroneVerticalInput(0)}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(-1);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    engineRef.current?.setDroneVerticalInput(0);
                  }}
                  onTouchCancel={() => engineRef.current?.setDroneVerticalInput(0)}
                  className="w-20 h-12 rounded-xl border-2 border-slate-300 bg-slate-900/75 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-lg active:scale-95 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                  <span>Alçal</span>
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setBreakButtonHeld(true);
                    }}
                    onMouseUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setBreakButtonHeld(false);
                    }}
                    onMouseLeave={() => engineRef.current?.input.setBreakButtonHeld(false)}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.input.setBreakButtonHeld(true);
                    }}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.input.setBreakButtonHeld(false);
                    }}
                    onTouchCancel={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setBreakButtonHeld(false);
                    }}
                    className="w-14 h-12 rounded-xl border-2 border-white/35 bg-slate-900/75 text-white text-xs font-bold flex items-center justify-center shadow-lg active:scale-95 cursor-pointer"
                  >
                    Kır
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleSprintPointerDown}
                    onPointerUp={handleSprintPointerUp}
                    onPointerCancel={handleSprintPointerCancel}
                    onPointerLeave={handleSprintPointerCancel}
                    title="Koş (Basılı tut veya tıkla/dokun)"
                    className={`w-18 h-12 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-1 shadow-lg active:scale-95 cursor-pointer select-none whitespace-nowrap transition-colors ${
                      sprintActive
                        ? 'border-amber-300 bg-amber-500 text-slate-950'
                        : 'border-amber-400/55 bg-slate-900/75 text-amber-200 hover:border-amber-300'
                    }`}
                  >
                    <Footprints className="w-4 h-4 shrink-0" />
                    <span>Koş</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.input.triggerPlaceAction();
                    }}
                    className="w-14 h-12 rounded-xl border-2 border-white/35 bg-slate-900/75 text-white text-xs font-bold flex items-center justify-center shadow-lg active:scale-95 cursor-pointer"
                  >
                    Koy
                  </button>

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setJumpButtonHeld(true);
                    }}
                    onMouseUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setJumpButtonHeld(false);
                    }}
                    onMouseLeave={() => engineRef.current?.input.setJumpButtonHeld(false)}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.input.setJumpButtonHeld(true);
                    }}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.input.setJumpButtonHeld(false);
                    }}
                    onTouchCancel={(e) => {
                      e.stopPropagation();
                      engineRef.current?.input.setJumpButtonHeld(false);
                    }}
                    title="Zıpla (Yüzmek için basılı tut)"
                    className="w-18 h-12 rounded-xl border-2 border-sky-300 bg-sky-500/60 text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-lg active:scale-95 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>Zıpla</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Standalone Bottom-Right "Koş" (Sprint) Button for Mouse / Desktop View */}
      {!touchHudVisible && !anyModalOpen && !droneActive && (
        <button
          type="button"
          onPointerDown={handleSprintPointerDown}
          onPointerUp={handleSprintPointerUp}
          onPointerCancel={handleSprintPointerCancel}
          onPointerLeave={handleSprintPointerCancel}
          title="Koş (Tıkla aç/kapat, basılı tut veya Shift)"
          className={`fixed z-25 h-11 px-3.5 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg active:scale-95 cursor-pointer select-none whitespace-nowrap transition-colors ${
            sprintActive
              ? 'border-amber-300 bg-amber-500 text-slate-950'
              : 'border-amber-400/55 bg-slate-900/85 text-amber-200 hover:border-amber-300'
          }`}
          style={{
            right: 'max(16px, env(safe-area-inset-right))',
            bottom: 'max(16px, env(safe-area-inset-bottom))',
          }}
        >
          <Footprints className="w-4 h-4 shrink-0" />
          <span>Koş</span>
        </button>
      )}
    </>
  )}

      {/* Expanded Clickable Big World Map Modal */}
      {mapModalOpen && (
        <WorldMapModal
          engine={engineRef.current}
          playerPos={hudPos}
          exploredCount={exploredCount}
          discoveredPois={discoveredPois}
          homeMarkers={homeMarkers}
          onClose={() => setMapModalOpen(false)}
        />
      )}

      {/* Interactive PC Desktop / Browser OS Modal */}
      {pcModal && (
        <div
          className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setPcModal(null)}
        >
          <div
            className="bg-slate-900 border-2 border-sky-400/75 rounded-2xl text-white max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* OS Window Top Bar */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-950 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold tracking-wide">VoxelOS Tarayıcı &amp; Masaüstü</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.powerOffComputer(pcModal.x, pcModal.y, pcModal.z);
                    setPcModal(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 cursor-pointer"
                >
                  <Power className="w-3 h-3" />
                  <span>Bilgisayarı Kapat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPcModal(null)}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  aria-label="Masaüstünden Çık"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Browser Tab Bar */}
            <div className="flex items-center gap-1.5 px-3 pt-2 bg-slate-900 border-b border-slate-700 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPcTab('tube')}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap ${
                  pcTab === 'tube'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/60 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Video className="w-3.5 h-3.5 text-rose-400" />
                <span>VoxelTube</span>
              </button>
              <button
                type="button"
                onClick={() => setPcTab('portal')}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap ${
                  pcTab === 'portal'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/60 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>Dünya Portalı</span>
              </button>
              <button
                type="button"
                onClick={() => setPcTab('notes')}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap ${
                  pcTab === 'notes'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/60 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-amber-300" />
                <span>Not Defteri</span>
              </button>
            </div>

            {/* Browser Address Bar */}
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-800/80 border-b border-slate-700 text-xs">
              <span className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono-tabular flex-1 truncate">
                {pcTab === 'tube'
                  ? `https://voxeltube.local/watch?v=${activeVideo.id}`
                  : pcTab === 'portal'
                    ? `https://dunya.local/oda/${netStatus.room}`
                    : 'voxel://not-defteri/planlar.txt'}
              </span>
            </div>

            {/* Browser Content */}
            <div className="p-4 bg-slate-800/60 overflow-y-auto flex-1">
              {pcTab === 'tube' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2 space-y-2.5">
                    <VoxelVideoScreen
                      theme={activeVideo.theme}
                      playing={videoPlaying}
                      timeSec={videoTimeSec}
                    />
                    <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700 rounded-xl px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setVideoPlaying((p) => !p)}
                        className="p-1.5 rounded-lg bg-sky-400 text-slate-950 cursor-pointer"
                      >
                        {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={activeVideo.durationSec}
                        step={0.5}
                        value={videoTimeSec}
                        onChange={(e) => setVideoTimeSec(Number(e.target.value))}
                        className="flex-1 accent-sky-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-mono-tabular text-slate-300">
                        0:{Math.floor(videoTimeSec).toString().padStart(2, '0')} / 0:{activeVideo.durationSec}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">{activeVideo.title}</h3>
                        <p className="text-xs text-slate-400">
                          {activeVideo.channel} · {activeVideo.views}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLikedVideos((prev) => ({
                            ...prev,
                            [activeVideo.id]: !prev[activeVideo.id],
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer shrink-0 ${
                          likedVideos[activeVideo.id]
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-slate-900 text-slate-200 border-slate-600'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{likedVideos[activeVideo.id] ? 'Beğenildi' : 'Beğen'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Playlist */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">Sıradaki Videolar</div>
                    {PC_VIDEOS.map((vid, idx) => (
                      <button
                        key={vid.id}
                        type="button"
                        onClick={() => {
                          setSelectedVideoIdx(idx);
                          setVideoTimeSec(0);
                          setVideoPlaying(true);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                          selectedVideoIdx === idx
                            ? 'bg-sky-500/20 border-sky-400'
                            : 'bg-slate-900/80 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-semibold text-white line-clamp-1">{vid.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {vid.channel} · 0:{vid.durationSec}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {pcTab === 'portal' && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={portalSearch}
                      onChange={(e) => setPortalSearch(e.target.value)}
                      placeholder="Ev eşyaları veya mekanik ara..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-600 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3.5">
                      <div className="text-xs font-bold text-sky-300 mb-1">Canlı Oda Durumu</div>
                      <p className="text-xs text-slate-300">
                        Oda: <strong className="text-white">{netStatus.room}</strong> · Aktif Oyuncu:{' '}
                        <strong className="text-emerald-300 font-mono-tabular">
                          {activePlayersCount}/{totalRoomSlots}
                        </strong>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {netStatus.peers.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 text-[11px] bg-slate-800 px-2 py-0.5 rounded border border-slate-700"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>{p.name}</span>
                          </span>
                        ))}
                        {onlineBots.map((bot) => (
                          <span
                            key={bot.id}
                            className="inline-flex items-center gap-1 text-[11px] bg-slate-800 px-2 py-0.5 rounded border border-slate-700"
                          >
                            <span
                              className="w-2 h-2 rounded-sm inline-block"
                              style={{ backgroundColor: bot.color }}
                            />
                            <span>{bot.name}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3.5">
                      <div className="text-xs font-bold text-amber-300 mb-1">Ev Eşyası Rehberi</div>
                      <ul className="text-[11px] text-slate-300 space-y-1">
                        {[
                          'Koltuk, Yatak & Tuvalet: Tıkla ve otur/uzan (diğer oyuncular görür)',
                          'Küvet: Suyu doldurur ve banyo yapmanı sağlar',
                          'Buzdolabı & Gardırop: Kapağı açılır, içine eşya saklanır',
                          'Fırın & Musluk & Kapı: Canlı çalışma ışığı, su akışı ve kapı kontrolü',
                        ]
                          .filter((line) =>
                            portalSearch.trim()
                              ? line.toLowerCase().includes(portalSearch.toLowerCase())
                              : true
                          )
                          .map((line) => (
                            <li key={line}>• {line}</li>
                          ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {pcTab === 'notes' && (
                <div className="space-y-2">
                  <div className="text-xs text-slate-300 font-semibold">
                    Kişisel Not Defteri (Otomatik Kaydedilir)
                  </div>
                  <textarea
                    value={pcNoteText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPcNoteText(val);
                      try {
                        localStorage.setItem('voxel_pc_notes', val);
                      } catch {
                        // ignore
                      }
                    }}
                    rows={8}
                    className="w-full p-3 rounded-xl bg-slate-900 border border-slate-600 text-xs text-white font-mono-tabular focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Minecraft-Style Expanded Grid Inventory Modal */}
      {inventoryOpen && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => setInventoryOpen(false)}
        >
          <div
            className="bg-slate-900 border-2 border-slate-600 rounded-2xl p-5 text-white max-w-2xl w-full shadow-2xl max-h-[92dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h2 className="text-base font-bold">Minecraft Envanteri</h2>
                <p className="text-xs text-slate-400">
                  {pickedBlockId !== null
                    ? `"${BLOCK_META[pickedBlockId]?.name}" seçildi — yerleştirmek istediğin alt slota dokun.`
                    : 'Blok, etkileşimli ev eşyası, mobilya, kapı veya silah seçip alt hotbar slotuna atayın.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setInventoryOpen(false);
                    setStudioModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Prenses Gardırobu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryOpen(false)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bag Summary Strip */}
            <div className="flex flex-wrap items-center gap-1.5 mb-3 px-3 py-2 rounded-xl bg-slate-950/75 border border-slate-700/80 text-[11px]">
              <span className="font-bold text-emerald-300">Çanta:</span>
              {[
                BLOCKS.STONE,
                BLOCKS.WOOD,
                BLOCKS.PLANKS,
                BLOCKS.COAL_ORE,
                BLOCKS.IRON_INGOT,
                BLOCKS.WHEAT_ITEM,
                BLOCKS.MILK,
                BLOCKS.EGG,
                BLOCKS.RAW_FISH,
                BLOCKS.EMERALD,
                BLOCKS.DIAMOND_ITEM,
              ].map((itemId) => (
                <span
                  key={`bag-${itemId}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 font-mono-tabular"
                >
                  {blockPreviews[itemId] && (
                    <img
                      src={blockPreviews[itemId]}
                      alt={BLOCK_META[itemId]?.name}
                      className="w-3.5 h-3.5"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  )}
                  <span>{BLOCK_META[itemId]?.name}:</span>
                  <strong className="text-amber-300">{playerBag[itemId] ?? 0}</strong>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1 mb-3 p-1 bg-slate-800 rounded-lg w-fit max-w-full overflow-x-auto">
              {(
                ['Tümü', 'Üretim', 'Yiyecek', 'Doğal', 'Yapı', 'Maden', 'Ev Eşyaları', 'Tarım & Aletler', 'Silahlar', 'Özel'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setInventoryCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    inventoryCategory === cat
                      ? cat === 'Üretim'
                        ? 'bg-emerald-400 text-slate-950'
                        : cat === 'Yiyecek'
                          ? 'bg-amber-400 text-slate-950'
                          : cat === 'Özel'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cat === 'Üretim' && <Hammer className="w-3 h-3" />}
                  {cat === 'Yiyecek' && <Utensils className="w-3 h-3" />}
                  {cat === 'Özel' && <Waves className="w-3 h-3" />}
                  <span>{cat}</span>
                </button>
              ))}
            </div>

            {/* Mermod: Unlocked 4-Color Mermaid Necklace Quick Bar */}
            <div className="mb-3 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/35 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Waves className="w-4 h-4 text-cyan-300 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-cyan-100">
                    Mermod · Sihirli Deniz Kızı Kolyesi
                  </div>
                  <div className="text-[10px] text-cyan-200/75">
                    Rengini seçip tak; suya girince kuyruğun rengine göre açılır!
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {MERMAID_NECKLACE_VARIANTS.map((v) => {
                  const active = mermaidNecklaceOn && mermaidNecklaceColor === v.color;
                  return (
                    <button
                      key={v.color}
                      type="button"
                      onClick={() => engineRef.current?.setMermaidNecklace(v.color)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all active:scale-95 ${
                        active
                          ? 'bg-cyan-400 text-slate-950 border-white shadow'
                          : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-cyan-400/60'
                      }`}
                    >
                      {blockPreviews[v.itemId] && (
                        <img
                          src={blockPreviews[v.itemId]}
                          alt={v.label}
                          className="w-4 h-4"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                      <span>{v.shortLabel}</span>
                    </button>
                  );
                })}
                {mermaidNecklaceOn && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setMermaidNecklace(null)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/40 hover:bg-rose-500/30 cursor-pointer active:scale-95"
                  >
                    Kolyeyi Çıkar
                  </button>
                )}
              </div>
            </div>

            {inventoryCategory === 'Üretim' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5 max-h-[38vh] overflow-y-auto p-1">
                {CRAFTING_RECIPES.map((recipe) => {
                  const outMeta = BLOCK_META[recipe.outputId];
                  const canCraft = recipe.ingredients.every(
                    (ing) => (playerBag[ing.itemId] ?? 0) >= ing.count
                  );
                  return (
                    <div
                      key={recipe.id}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                        canCraft
                          ? 'bg-emerald-950/35 border-emerald-500/50'
                          : 'bg-slate-800/70 border-slate-700/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={blockPreviews[recipe.outputId]}
                            alt={outMeta?.name}
                            className="w-9 h-9 rounded border border-black/40 bg-slate-950 p-0.5 shrink-0"
                            style={{ imageRendering: 'pixelated' }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {outMeta?.name}{' '}
                              {recipe.outputCount > 1 ? `x${recipe.outputCount}` : ''}
                            </div>
                            <div className="text-[10px] text-slate-300 line-clamp-2">
                              {recipe.description}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => engineRef.current?.craftItem(recipe.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0 transition-colors"
                        >
                          Üret
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {recipe.ingredients.map((ing) => {
                          const have = playerBag[ing.itemId] ?? 0;
                          const ok = have >= ing.count;
                          return (
                            <span
                              key={`${recipe.id}-${ing.itemId}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular ${
                                ok
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                                  : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                              }`}
                            >
                              {blockPreviews[ing.itemId] && (
                                <img
                                  src={blockPreviews[ing.itemId]}
                                  alt=""
                                  className="w-3 h-3"
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              )}
                              <span>{BLOCK_META[ing.itemId]?.name}:</span>
                              <strong>
                                {have}/{ing.count}
                              </strong>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 mb-5 max-h-[38vh] overflow-y-auto p-1">
                {filteredCatalog.map((blockId) => {
                  const meta = BLOCK_META[blockId];
                  const isPicked = pickedBlockId === blockId;
                  const bagCount = playerBag[blockId];
                  const isProgressionItem = PROGRESSION_ITEM_IDS.has(blockId);
                  const lockedByProgression = gameMode !== 'creative' && isProgressionItem && (bagCount ?? 0) <= 0;
                  return (
                    <button
                      key={blockId}
                      type="button"
                      draggable={!lockedByProgression}
                      onDragStart={(e) => {
                        if (lockedByProgression) {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.setData('text/plain', String(blockId));
                        setPickedBlockId(blockId);
                      }}
                      onClick={() => {
                        if (lockedByProgression) {
                          engineRef.current?.eventBus.emit(
                            'ui:toast',
                            `${meta.name} çantanda yok! Üretim sekmesinden yap veya dünyada bul (Kılavuza bak).`
                          );
                          return;
                        }
                        if (isPicked) {
                          handleAssignToHotbar(selectedSlot, blockId);
                        } else {
                          setPickedBlockId(blockId);
                        }
                      }}
                      onDoubleClick={() => {
                        if (!lockedByProgression) {
                          handleAssignToHotbar(selectedSlot, blockId);
                        }
                      }}
                      className={`relative flex flex-col items-center justify-center p-2 rounded-xl border transition-transform active:scale-95 cursor-pointer ${
                        lockedByProgression ? 'opacity-45' : ''
                      }`}
                      style={{
                        background: isPicked ? 'rgba(56, 189, 248, 0.25)' : 'rgba(30, 41, 59, 0.9)',
                        borderColor: isPicked ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)',
                      }}
                    >
                      {lockedByProgression ? (
                        <span
                          title="Üret, kaz veya takas et"
                          className="absolute top-1 right-1 text-[9px] font-bold bg-slate-950/90 text-slate-300 px-1 py-0.5 rounded flex items-center gap-0.5"
                        >
                          <Lock className="w-2.5 h-2.5 text-amber-300" />
                        </span>
                      ) : (
                        (gameMode === 'creative' || bagCount !== undefined) && (
                          <span className="absolute top-1 right-1 text-[9px] font-bold font-mono-tabular bg-slate-950/90 text-amber-300 px-1 rounded">
                            {gameMode === 'creative' ? '∞' : bagCount}
                          </span>
                        )
                      )}
                      <img
                        src={blockPreviews[blockId]}
                        alt={meta.name}
                        className="w-9 h-9 rounded border border-black/40 mb-1"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <span className="text-[11px] font-semibold leading-tight text-slate-100 truncate w-full text-center">
                        {meta.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-slate-700 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300">
                  Hızlı Erişim Çubuğu (1–9)
                </span>
                {pickedBlockId !== null && (
                  <button
                    type="button"
                    onClick={() => handleAssignToHotbar(selectedSlot, pickedBlockId)}
                    className="text-xs font-semibold bg-amber-400 text-slate-950 px-2.5 py-1 rounded-md cursor-pointer"
                  >
                    Aktif Slota ({selectedSlot + 1}) Koy
                  </button>
                )}
              </div>

              <div className="grid grid-cols-9 gap-1.5">
                {hotbarBlocks.map((blockId, idx) => {
                  const meta = BLOCK_META[blockId];
                  const active = selectedSlot === idx;
                  return (
                    <button
                      key={`inv-slot-${idx}`}
                      type="button"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const dropped = Number(e.dataTransfer.getData('text/plain'));
                        if (BLOCK_META[dropped]) {
                          handleAssignToHotbar(idx, dropped);
                        }
                      }}
                      onClick={() => {
                        if (pickedBlockId !== null) {
                          handleAssignToHotbar(idx, pickedBlockId);
                        } else {
                          engineRef.current?.selectHotbar(idx);
                        }
                      }}
                      className="relative aspect-square rounded-lg border-2 flex flex-col items-center justify-center cursor-pointer transition-colors"
                      style={{
                        borderColor:
                          pickedBlockId !== null
                            ? '#38bdf8'
                            : active
                              ? '#facc15'
                              : 'rgba(148, 163, 184, 0.25)',
                        background: active ? 'rgba(250, 204, 21, 0.16)' : 'rgba(15, 23, 42, 0.85)',
                      }}
                    >
                      <span className="absolute top-0.5 left-1 text-[9px] text-slate-400 font-mono-tabular">
                        {idx + 1}
                      </span>
                      <img
                        src={blockPreviews[blockId]}
                        alt={meta?.name}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-sm"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Stylish Ana Menü (Ana Sayfa & Oda, Karakter, Ayarlar & Zaman) */}
      {menuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={handleStartPlay}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`bg-slate-900 border border-slate-600/80 rounded-2xl text-white w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] ${
              menuTab === 'character' ? 'max-w-4xl' : 'max-w-2xl'
            }`}
          >
            {/* Ana Menü Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-950/90 border-b border-slate-700/80">
              <div>
                <h1 className="text-lg font-bold tracking-tight">Voxel EduEngine</h1>
                <p className="text-xs text-slate-400 font-mono-tabular">
                  Oda: {netStatus.room} · {activePlayersCount}/{totalRoomSlots} Aktif Oyuncu · Zaman: {timeLabel}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setEntryScreen('menu');
                  }}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                >
                  Giriş Ekranına Dön
                </button>
                <button
                  type="button"
                  onClick={handleStartPlay}
                  className="bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-xl cursor-pointer transition-colors"
                >
                  Dünyaya Gir
                </button>
              </div>
            </div>

            {/* Ana Menü Tabs */}
            <div className="flex items-center gap-1.5 px-4 pt-3 bg-slate-900 border-b border-slate-700/80 overflow-x-auto">
              <button
                type="button"
                onClick={() => setMenuTab('home')}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap shrink-0 ${
                  menuTab === 'home'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/50 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Ana Sayfa &amp; Oda</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('quests')}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap shrink-0 ${
                  menuTab === 'quests'
                    ? 'bg-slate-800 border-slate-600 text-emerald-200'
                    : 'bg-slate-950/50 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Görevler</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('character')}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap shrink-0 ${
                  menuTab === 'character'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/50 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                <span>Prenses Gardırobu</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('world_sync')}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap shrink-0 ${
                  menuTab === 'world_sync'
                    ? 'bg-slate-800 border-slate-600 text-amber-200'
                    : 'bg-slate-950/50 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Dünya ({worldStatus.blocksCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('settings')}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x cursor-pointer whitespace-nowrap shrink-0 ${
                  menuTab === 'settings'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950/50 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Ayarlar</span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {menuTab === 'home' && (
                <div className="space-y-4">
                  {/* Tek Merkez Hızlı Erişim Butonları (Kılavuz, Modlar, Gardırop, Görevler + Mikrofon & Drone) */}
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-3.5 space-y-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setGuideOpen(true);
                        }}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/60 text-amber-100 text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                        <span className="truncate">Kılavuz &amp; Rehber</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setModManagerOpen(true);
                        }}
                        className="flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/60 text-violet-100 text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Blocks className="w-4 h-4 text-violet-300 shrink-0" />
                          <span className="truncate">Modlar</span>
                        </span>
                        <span className="text-[10px] font-mono-tabular bg-violet-400 text-slate-950 px-1.5 py-0.5 rounded font-black shrink-0">
                          {activeModsCount}/8
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMenuTab('character')}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/60 text-pink-100 text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Crown className="w-4 h-4 text-pink-300 shrink-0" />
                        <span className="truncate">Gardırop &amp; Kıyafet</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMenuTab('quests')}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-100 text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Trophy className="w-4 h-4 text-emerald-300 shrink-0" />
                        <span className="truncate">Görevler &amp; Sınav</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-700/70">
                      <button
                        type="button"
                        onClick={handleMicToggle}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          netStatus.micEnabled
                            ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-600 text-slate-300 hover:text-white'
                        }`}
                      >
                        {netStatus.micEnabled ? (
                          <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span>{netStatus.micEnabled ? (netStatus.isSpeaking ? 'Konuşuyor' : 'Mikrofon Açık') : 'Mikrofon Kapalı'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          engineRef.current?.toggleDroneMode();
                          setMenuOpen(false);
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          droneActive
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                            : 'bg-slate-900 border-slate-600 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Plane className="w-3.5 h-3.5 shrink-0" />
                        <span>{droneActive ? 'Keşif Dronu Aktif (Kapat)' : 'Keşif Dronu Başlat'}</span>
                      </button>
                    </div>
                  </div>
                  {/* Çocukların Dünyası Entegre Kartı */}
                  <div className="bg-gradient-to-r from-sky-950/80 via-indigo-950/80 to-purple-950/80 border border-sky-500/40 rounded-2xl p-4 shadow-lg space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                          <Sparkles className="w-4 h-4 text-amber-300" />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                            <span>Yayınlanan Link Dünyası Aktif</span>
                            <span className="px-1.5 py-0.2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 rounded font-extrabold text-[9px]">
                              Tohum: #{worldStatus.worldSeed}
                            </span>
                          </div>
                          <div className="text-sm font-extrabold text-white">
                            Çocukların İnşa Ettiği Açık Dünya ({worldStatus.blocksCount.toLocaleString()} Blok)
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMenuTab('world_sync')}
                          className="px-2.5 py-1 text-xs font-bold bg-sky-500/25 hover:bg-sky-500/35 text-sky-200 border border-sky-400/40 rounded-lg cursor-pointer transition flex items-center gap-1.5"
                        >
                          <span>Detay &amp; Senkron</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl py-1.5 px-2">
                        <div className="text-amber-400 font-extrabold text-sm">{worldStatus.blocksCount}</div>
                        <div className="text-slate-400 text-[11px]">Blok Eklentisi</div>
                      </div>
                      <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl py-1.5 px-2">
                        <div className="text-pink-400 font-extrabold text-sm">{worldStatus.signsCount}</div>
                        <div className="text-slate-400 text-[11px]">Özel Tabela</div>
                      </div>
                      <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl py-1.5 px-2">
                        <div className="text-emerald-400 font-extrabold text-sm">{worldStatus.easelsCount}</div>
                        <div className="text-slate-400 text-[11px]">Şövale Resmi</div>
                      </div>
                      <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl py-1.5 px-2">
                        <div className="text-sky-400 font-extrabold text-sm">7 Mod</div>
                        <div className="text-slate-400 text-[11px]">Yaratıcı Paket</div>
                      </div>
                    </div>

                    {/* Hızlı Işınlanma Butonları */}
                    <div className="pt-0.5">
                      <div className="text-[11px] font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-rose-400" />
                        <span>Çocukların Evlerine Hızlı Işınlan:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(11, -21, 20, "Pelin'in Evi")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-pink-500/40 text-pink-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🏡 Pelin'in Evi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(9, 42, 20, "Can'ın Evi")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-amber-500/40 text-amber-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🏠 Can'ın Evi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(47, 0, 20, "Mert'in Evi")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-blue-500/40 text-blue-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🏰 Mert'in Evi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(-24, 1, 25, "Baboş'un Odası")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-emerald-500/40 text-emerald-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🛋️ Baboş'un Odası
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(7, 32, 27, "Elanur'un Odası")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-purple-500/40 text-purple-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🌸 Elanur'un Odası
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTeleportToChildHouse(-2, 21, 20, "Ezgi Doğum Günü")}
                          className="px-2 py-1 text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-yellow-500/40 text-yellow-200 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-sm"
                        >
                          🎂 Doğum Günü Meydanı
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Oyuncu Profili & Oyun Sahibi Durumu */}
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl border-2 border-white/25 flex items-center justify-center shrink-0 shadow"
                        style={{ backgroundColor: appearanceInput.shirtColor }}
                      >
                        {isOwner ? (
                          <Crown className="w-5 h-5 text-amber-300 drop-shadow" />
                        ) : (
                          <Shirt className="w-5 h-5 text-white drop-shadow" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-white truncate">
                            {playerNameInput || 'Kaşif'}
                          </span>
                          {isOwner && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 text-amber-200">
                              <Crown className="w-3 h-3 text-amber-300" />
                              Oyun Sahibi · Tam Yetki
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">
                          {isOwner
                            ? 'Oyun Sahibi cihazı tanındı · Mod Yöneticisi ve Oda Kurucu yetkileri açık'
                            : 'Kalıcı profil bu cihazda saklanır'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenMenu('character')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-xs font-extrabold text-white cursor-pointer shrink-0 transition-colors shadow"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>Prenses Gardırobu</span>
                    </button>
                  </div>

                  {/* Öne Çıkan Mod Yöneticisi (Ana Menü Erişimi) */}
                  <div className="bg-gradient-to-r from-violet-950/90 via-indigo-950/90 to-slate-900 border border-violet-500/50 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/50 flex items-center justify-center shrink-0">
                        <Blocks className="w-5 h-5 text-violet-300" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-white">Mod Yöneticisi</h3>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-400/20 border border-violet-400/40 text-violet-200 font-mono-tabular">
                            {activeModsCount} / 8 Mod Aktif
                          </span>
                          {netStatus.connected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                              {isOwner || isHost ? 'Oda Kurucusu · Tüm Oyunculara Eşitlenir' : 'Oda Modları Eşitlendi'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5">
                          Uzay Roketi, Su Altı Denizkızı, Süper Araçlar, Şato Krallığı, Evcil Dostlar ve Dinozor paketlerini aç!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setModManagerOpen(true);
                      }}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors shrink-0 shadow"
                    >
                      <Blocks className="w-4 h-4" />
                      <span>Modları Aç &amp; Yönet</span>
                    </button>
                  </div>

                  {/* Büyük Kaşif Sınavı Durumu */}
                  <div className="bg-slate-800/75 border border-amber-500/35 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                      <div className="text-xs">
                        <span className="font-bold text-amber-200">Büyük Kaşif Sınavı:</span>{' '}
                        <span className="text-slate-300 font-mono-tabular">
                          {bigExamProgress.wordsCount}/20 Kelime · {bigExamProgress.mathCount}/10 Matematik
                        </span>
                      </div>
                    </div>
                    {bigExamReady ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setExamModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>Sınavı Başlat</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Dünyada öğrenmeye devam ettikçe açılır
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-sky-300">Çoklu Oyuncu Odası</div>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {isOwner || isHost ? 'Kurucu' : 'Misafir'}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={roomInput}
                          onChange={(e) => setRoomInput(e.target.value)}
                          maxLength={32}
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-xs text-white font-mono-tabular focus:outline-none focus:border-sky-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (roomInput.trim() && engineRef.current) {
                              engineRef.current.network.joinRoom(roomInput.trim());
                              engineRef.current.eventBus.emit('ui:toast', `Odaya geçildi: ${roomInput.trim()}`);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                        >
                          Katıl
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedLink ? 'Davet Linki Kopyalandı' : 'Arkadaş Davet Linkini Kopyala'}</span>
                      </button>
                    </div>

                    <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="text-xs font-bold text-emerald-300">
                          Odadaki Oyuncular ({activePlayersCount}/{totalRoomSlots} Aktif)
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {netStatus.peers.map((peer) => {
                          const isSelf = peer.id === netStatus.selfId;
                          return (
                            <span
                              key={peer.id}
                              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border ${
                                isSelf && netStatus.micEnabled && netStatus.isSpeaking
                                  ? 'bg-emerald-950/80 border-emerald-500/80 text-emerald-200'
                                  : 'bg-slate-900 border-slate-700'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-sm inline-block"
                                style={{ backgroundColor: peer.appearance?.shirtColor ?? peer.color }}
                              />
                              <span>
                                {peer.name}
                                {isSelf ? ' (Sen)' : ''}
                              </span>
                              {isSelf && (
                                <button
                                  type="button"
                                  onClick={handleMicToggle}
                                  title={netStatus.micEnabled ? 'Mikrofonu Kapat' : 'Mikrofonu Aç (Sesli Bağlantı)'}
                                  className={`ml-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                                    netStatus.micEnabled
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'
                                  }`}
                                >
                                  {netStatus.micEnabled ? (
                                    <>
                                      <Mic className="w-3 h-3 text-emerald-400" />
                                      <span>{netStatus.isSpeaking ? 'Konuşuyor' : 'Ses Açık'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <MicOff className="w-3 h-3" />
                                      <span>Mikrofon Aç</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </span>
                          );
                        })}
                        {onlineBots.map((bot) => (
                          <span
                            key={bot.id}
                            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border bg-slate-900 border-emerald-500/35 text-slate-100"
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                            <span
                              className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                              style={{ backgroundColor: bot.color }}
                            />
                            <span>{bot.name}</span>
                          </span>
                        ))}
                      </div>
                      {offlineBots.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-700/70 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <Shield className="w-3 h-3 text-sky-400 shrink-0" />
                          <span>Çevrimdışı Korumada:</span>
                          {offlineBots.map((bot) => (
                            <span
                              key={bot.id}
                              className="px-1.5 py-0.5 rounded bg-slate-900/70 border border-sky-500/30 text-sky-300"
                            >
                              {bot.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3.5 text-xs text-slate-300 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-white">Kontroller, Modlar &amp; Dünya Rehberi</div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setModManagerOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-400 hover:bg-violet-300 text-slate-950 font-bold text-[11px] cursor-pointer transition-colors"
                        >
                          <Blocks className="w-3.5 h-3.5" />
                          <span>Mod Yöneticisi ({activeModsCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setGuideOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Kılavuz &amp; Tarifleri Aç</span>
                        </button>
                      </div>
                    </div>
                    <p>
                      <strong className="text-white">Hareket &amp; Yüzme:</strong> WASD veya joystick ile yürü; suda Boşluk / Zıpla tuşuna basılı tutarak yüz ve kıyıya çık.
                    </p>
                    <p>
                      <strong className="text-white">Tek Blok Koyma &amp; Kırma:</strong> Tek tık/dokunuş ile yalnızca 1 blok koy; basılı tutarak kır. Madenler uygun kazma (Taş/Demir) gerektirir!
                    </p>
                    <p>
                      <strong className="text-white">Hayvanlar, Balık &amp; Eşyalar:</strong> Çiftlik hayvanlarını besle/sağ, denize olta at, fırında yemek pişir, E ile Üretim yap.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-slate-800/60 border border-slate-700 rounded-xl p-3.5">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">Kesintisiz Dünya Kaydı Aktif</div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular">
                        Konum: {hudPos.x}, {hudPos.y}, {hudPos.z} · Kayıtlı değişiklik: {savedBlockCount}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetWorld}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        confirmWorldReset
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-900 hover:bg-slate-700 text-slate-300 border-slate-600'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{confirmWorldReset ? 'Onayla ve Sıfırla' : 'Dünyayı Sıfırla'}</span>
                    </button>
                  </div>
                </div>
              )}

              {menuTab === 'quests' && (
                <div className="space-y-4">
                  {/* Kaşif Görevi */}
                  <div className="bg-slate-800/80 border border-emerald-500/45 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                        <h3 className="text-sm font-extrabold text-emerald-200">Kaşif Görevi</h3>
                      </div>
                      <span className="text-xs font-extrabold font-mono-tabular text-emerald-300">
                        {miniQuest.progress}/{miniQuest.def.target}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">{miniQuest.def.title}</div>
                    <p className="text-xs text-slate-300">{miniQuest.def.description}</p>
                    <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((miniQuest.progress / miniQuest.def.target) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px] font-bold text-amber-300">
                      Ödül: +1 Define Haritası
                    </div>
                  </div>

                  {/* Günlük İngilizce & Matematik Hedefi */}
                  <div className="bg-slate-800/80 border border-amber-400/45 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {dailyGoalDone ? (
                          <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                        ) : (
                          <Star className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
                        )}
                        <h3 className="text-sm font-extrabold text-amber-100">
                          {dailyGoalDone ? 'Günlük Süper Kaşif Hedefi Tamam!' : 'Günlük İngilizce & Matematik Hedefi'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setQuestProgress(loadDailyQuestProgress());
                          setBonusPickerOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Gem className="w-3.5 h-3.5" />
                        <span>Ekstra Elmas Sorusu Çöz</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="bg-slate-900/75 border border-slate-700 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between font-bold text-sky-200">
                          <span>İngilizce Kelimeler</span>
                          <span className="font-mono-tabular">
                            {Math.min(questProgress.englishDone, DAILY_ENGLISH_GOAL)}/{DAILY_ENGLISH_GOAL}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-400 transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((questProgress.englishDone / DAILY_ENGLISH_GOAL) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="bg-slate-900/75 border border-slate-700 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between font-bold text-amber-200">
                          <span>Matematik Problemleri</span>
                          <span className="font-mono-tabular">
                            {Math.min(questProgress.mathDone, DAILY_MATH_GOAL)}/{DAILY_MATH_GOAL}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((questProgress.mathDone / DAILY_MATH_GOAL) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Büyük Kaşif Sınavı */}
                  <div className="bg-slate-800/80 border border-amber-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
                      <div>
                        <div className="text-sm font-extrabold text-amber-200">Büyük Kaşif Sınavı</div>
                        <div className="text-xs text-slate-300 font-mono-tabular">
                          {bigExamProgress.wordsCount}/20 Kelime · {bigExamProgress.mathCount}/10 Matematik
                        </div>
                      </div>
                    </div>
                    {bigExamReady ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setExamModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>Sınavı Başlat</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Dünyada öğrenmeye devam ettikçe açılır
                      </span>
                    )}
                  </div>

                  {/* Şehir Keşif Görevleri (Liman & Kristal Şehir) */}
                  <div className="bg-slate-800/80 border border-purple-500/45 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4 text-purple-300 shrink-0" />
                        <h3 className="text-sm font-extrabold text-purple-100">Şehir Keşif Görevleri</h3>
                      </div>
                      <span className="text-xs font-extrabold font-mono-tabular text-purple-300">
                        {CITY_QUEST_DEFS.filter((q) => cityQuestState.completed[q.id]).length}/{CITY_QUEST_DEFS.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {CITY_QUEST_DEFS.map((q: CityQuestDef) => {
                        const prog = cityQuestState.progress[q.id] ?? 0;
                        const done = Boolean(cityQuestState.completed[q.id]);
                        const claimed = Boolean(cityQuestState.claimedRewards[q.id]);
                        const isEquipped =
                          q.rewardType === 'hat'
                            ? appearanceInput.hatAccessory === q.rewardId
                            : appearanceInput.backAccessory === q.rewardId;
                        const pct = Math.min(100, Math.round((prog / q.target) * 100));
                        return (
                          <div
                            key={q.id}
                            className={`rounded-xl p-3 border space-y-2 ${
                              done
                                ? 'bg-purple-950/35 border-purple-400/60'
                                : 'bg-slate-900/75 border-slate-700'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-sky-300">
                                  {q.badge} {q.category}
                                </div>
                                <div className="text-xs font-extrabold text-white leading-snug mt-0.5">
                                  {q.title}
                                </div>
                              </div>
                              <span className="text-[11px] font-extrabold font-mono-tabular text-purple-200 shrink-0">
                                {Math.min(prog, q.target)}/{q.target}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">{q.description}</p>
                            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  done ? 'bg-emerald-400' : 'bg-purple-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] font-bold text-amber-300 truncate">
                                Ödül: {q.rewardName}
                              </span>
                              {done && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextState = claimCityQuestReward(q.id);
                                    setCityQuestState(nextState);
                                    const nextApp: AvatarAppearance = {
                                      ...appearanceInput,
                                      ...(q.rewardType === 'hat'
                                        ? { hatAccessory: q.rewardId as AvatarAppearance['hatAccessory'] }
                                        : { backAccessory: q.rewardId as AvatarAppearance['backAccessory'] }),
                                    };
                                    setAppearanceInput(nextApp);
                                    const eng = engineRef.current;
                                    if (eng) {
                                      eng.network.updateProfile(playerNameInput || eng.network.playerName, nextApp);
                                      eng.syncLocalProfile();
                                      eng.sound.playTradeSuccess();
                                      eng.eventBus.emit('ui:toast', `👑 ${q.rewardName} giyildi!`);
                                    }
                                    setConfettiActive(true);
                                    if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
                                    confettiTimerRef.current = window.setTimeout(() => setConfettiActive(false), 4500);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer shrink-0 transition-colors ${
                                    isEquipped
                                      ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                  }`}
                                >
                                  {isEquipped ? 'Takılı ✓' : claimed ? 'Tekrar Giy' : 'Ödülü Giy'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {activeTreasureHunt && (
                    <div className="bg-amber-950/50 border border-amber-400/50 rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-extrabold text-amber-200">
                          Aktif Hazine Avı · ~{activeTreasureHunt.distance} adım
                        </div>
                        <div className="text-[11px] text-amber-100/90 mt-0.5">
                          {activeTreasureHunt.tempLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          engineRef.current?.openTreasureMap();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        Haritayı Aç
                      </button>
                    </div>
                  )}
                </div>
              )}

              {menuTab === 'world_sync' && (
                <div className="space-y-4">
                  {/* Başlık ve Durum Kartı */}
                  <div className="bg-gradient-to-br from-slate-800/90 via-sky-950/50 to-purple-950/60 border border-sky-500/40 rounded-2xl p-4 shadow-lg space-y-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                          <Globe className="w-5 h-5 text-sky-400" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                            <span>Çocukların Dünyası &amp; Senkronizasyon</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
                              Aktif &amp; Kayıtlı
                            </span>
                          </h2>
                          <p className="text-xs text-slate-300">
                            Yayınlanan sunucudaki tüm bloklar, özel tabelalar ve şövale çizimleri projene entegre edildi.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={fetchWorldStatus}
                          className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded-lg cursor-pointer transition flex items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Yenile</span>
                        </button>
                      </div>
                    </div>

                    {/* İstatistik Tablosu */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="bg-slate-900/70 border border-slate-700/80 rounded-xl py-2 px-3">
                        <div className="text-amber-400 font-extrabold text-base">{worldStatus.blocksCount.toLocaleString()}</div>
                        <div className="text-slate-400 text-[11px]">Yerleştirilen Blok</div>
                      </div>
                      <div className="bg-slate-900/70 border border-slate-700/80 rounded-xl py-2 px-3">
                        <div className="text-pink-400 font-extrabold text-base">{worldStatus.signsCount}</div>
                        <div className="text-slate-400 text-[11px]">Özel Tabela</div>
                      </div>
                      <div className="bg-slate-900/70 border border-slate-700/80 rounded-xl py-2 px-3">
                        <div className="text-emerald-400 font-extrabold text-base">{worldStatus.easelsCount}</div>
                        <div className="text-slate-400 text-[11px]">Şövale Resmi</div>
                      </div>
                      <div className="bg-slate-900/70 border border-slate-700/80 rounded-xl py-2 px-3">
                        <div className="text-sky-400 font-extrabold text-base">#{worldStatus.worldSeed}</div>
                        <div className="text-slate-400 text-[11px]">Tohum (Seed)</div>
                      </div>
                    </div>
                  </div>

                  {/* Canlı Senkronizasyon Linki */}
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Yayınlanan Kaynak Link (Canlı Senkronizasyon)</span>
                      </div>
                      <span className="text-[10px] text-slate-400">Çocuklar yeni bir şey yaparsa tek tıkla çek</span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={remoteSyncUrl}
                        onChange={(e) => setRemoteSyncUrl(e.target.value)}
                        placeholder="https://remix-voxel-eduengine-2-1-4716.ai.studio"
                        className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400 font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={handleSyncRemoteWorld}
                        disabled={syncingRemote}
                        className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl cursor-pointer transition disabled:opacity-50 flex items-center justify-center gap-1.5 shadow"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingRemote ? 'animate-spin' : ''}`} />
                        <span>{syncingRemote ? 'Senkronize Ediliyor...' : 'Linkten Yeniden Çek'}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Çocuklar <code className="text-sky-300">https://remix-voxel-eduengine-2-1-4716.ai.studio/</code> adresinde blok koymaya devam ettikçe bu butona tıklayarak yaptıkları en son binaları buraya aktarabilirsin.
                    </p>
                  </div>

                  {/* Çocukların Tabelaları & Evleri */}
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Çocukların Yerleştirdiği Tabelalar ve Konumlar ({Object.keys(IMPORTED_WORLD.signs).length})</span>
                      </div>
                      <span className="text-[10px] text-slate-400">Işınlanmak için tıkla</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {Object.entries(IMPORTED_WORLD.signs).map(([coord, text]) => {
                        const [sx, sy, sz] = coord.split(',').map(Number);
                        return (
                          <div
                            key={coord}
                            className="bg-slate-900/80 border border-slate-700/60 rounded-xl p-2.5 flex items-start justify-between gap-2 hover:border-slate-500 transition"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{text}</div>
                              <div className="text-[10px] font-mono-tabular text-slate-400">
                                Konum: ({sx}, {sy}, {sz})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleTeleportToChildHouse(sx, sz, sy, text)}
                              className="px-2 py-1 text-[11px] font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/30 rounded-lg cursor-pointer transition shrink-0"
                            >
                              Işınlan
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Şövale Resimleri */}
                  {Object.keys(IMPORTED_WORLD.easels).length > 0 && (
                    <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
                      <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Çocukların Çizdiği Şövale Tabloları ({Object.keys(IMPORTED_WORLD.easels).length})</span>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
                        {Object.entries(IMPORTED_WORLD.easels).map(([coord, dataUrl]) => {
                          const [ex, ey, ez] = coord.split(',').map(Number);
                          return (
                            <div
                              key={coord}
                              onClick={() => handleTeleportToChildHouse(ex, ez, ey, 'Şövale Tablosu')}
                              className="bg-slate-900 border border-slate-700 rounded-xl p-1.5 flex flex-col items-center gap-1 cursor-pointer hover:border-emerald-400 transition group"
                              title={`Konum: ${coord} - Işınlanmak için tıkla`}
                            >
                              <img
                                src={dataUrl}
                                alt="Şövale"
                                className="w-full h-14 object-contain rounded bg-white/5 border border-white/10"
                              />
                              <span className="text-[9px] font-mono-tabular text-slate-400 group-hover:text-emerald-300 truncate w-full text-center">
                                ({ex},{ez})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Yedekleme & Geri Yükleme */}
                  <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      <span>Dünya Yedekleme &amp; Güvenli Depolama</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadWorldJson}
                        className="px-3 py-2 bg-slate-900 hover:bg-slate-750 border border-slate-600 rounded-xl text-xs font-semibold text-white cursor-pointer transition flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5 text-sky-400" />
                        <span>Dünyayı İndir (.json)</span>
                      </button>

                      <label className="px-3 py-2 bg-slate-900 hover:bg-slate-750 border border-slate-600 rounded-xl text-xs font-semibold text-white cursor-pointer transition flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Yedek Dosyası Yükle</span>
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleUploadWorldJson}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={handleResetToImportedBaseline}
                        className="px-3 py-2 bg-slate-900 hover:bg-rose-950/40 border border-slate-600 hover:border-rose-500/50 rounded-xl text-xs font-semibold text-slate-300 hover:text-rose-200 cursor-pointer transition flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                        <span>Orijinal Çocuk Dünyasına Sıfırla</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      Tüm değişiklikler sunucunun diskinde <code className="text-slate-300">data/room_ana-dunya.json</code> dosyasında ve tarayıcının yerel hafızasında anında kaydedilir.
                    </p>
                  </div>
                </div>
              )}

              {menuTab === 'character' && (
                <CharacterStudio
                  appearance={appearanceInput}
                  playerName={playerNameInput}
                  isOwner={isOwner}
                  onChangeName={setPlayerNameInput}
                  onUpdateAppearance={(next) => setAppearanceInput(next)}
                  onSave={handleSaveCharacterProfile}
                  saveLabel="Karakteri Kaydet ve Uygula"
                />
              )}

              {menuTab === 'settings' && (
                <div className="space-y-4">
                  <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-amber-300">Gece / Gündüz Döngüsü</div>
                        <div className="text-[11px] text-slate-400">
                          Aktif Zaman: <strong className="text-white">{timeLabel}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleDayNightAuto}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          dayNightAuto
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-600 text-slate-300'
                        }`}
                      >
                        {dayNightAuto ? 'Otomatik Akış: Açık' : 'Otomatik Akış: Duraklatıldı'}
                      </button>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={0.99}
                      step={0.01}
                      value={timeOfDay}
                      onChange={(e) => handleSetTimeOfDay(Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />

                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSetTimeOfDay(0.25)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        <Sunrise className="w-3.5 h-3.5 text-orange-300" />
                        <span>Şafak</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTimeOfDay(0.48)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        <Sun className="w-3.5 h-3.5 text-amber-300" />
                        <span>Öğle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTimeOfDay(0.75)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        <Sunset className="w-3.5 h-3.5 text-rose-300" />
                        <span>Akşam</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTimeOfDay(0.0)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        <Moon className="w-3.5 h-3.5 text-indigo-300" />
                        <span>Gece</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 space-y-3.5">
                    <div className="text-xs font-bold text-sky-300">Ses & Müzik Ayarları</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                            <Music className={`w-4 h-4 ${musicEnabled ? 'text-amber-300' : 'text-slate-500'}`} />
                            <span>Müzik (Piyano & Arp)</span>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleMusic}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              musicEnabled
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                                : 'bg-slate-800 border-slate-600 text-slate-400 hover:bg-slate-700'
                            }`}
                          >
                            {musicEnabled ? 'Açık' : 'Kapalı'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(musicVolume * 100)}
                            onChange={(e) => handleMusicVolumeChange(Number(e.target.value) / 100)}
                            aria-label="Müzik seviyesi"
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold text-slate-300 w-9 text-right">
                            %{Math.round(musicVolume * 100)}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                            {sfxEnabled ? (
                              <Volume2 className="w-4 h-4 text-sky-300" />
                            ) : (
                              <VolumeX className="w-4 h-4 text-rose-300" />
                            )}
                            <span>Efekt & Doğa Sesleri</span>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleSfx}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              sfxEnabled
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                                : 'bg-slate-800 border-slate-600 text-slate-400 hover:bg-slate-700'
                            }`}
                          >
                            {sfxEnabled ? 'Açık' : 'Kapalı'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(sfxVolume * 100)}
                            onChange={(e) => handleSfxVolumeChange(Number(e.target.value) / 100)}
                            aria-label="Efekt seviyesi"
                            className="w-full accent-sky-400 cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold text-slate-300 w-9 text-right">
                            %{Math.round(sfxVolume * 100)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleTouchHud}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 text-xs font-semibold">
                      <SlidersHorizontal className="w-4 h-4 text-sky-300" />
                      <span>Dokunmatik / Ekran Kontrolleri</span>
                    </div>
                    <span className="text-xs font-bold text-slate-200">
                      {touchHudVisible ? 'Açık' : 'Kapalı'}
                    </span>
                  </button>

                  <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-4 space-y-3">
                    <div className="text-xs font-bold text-sky-300">Yedekleme & Hafıza (Asla Kaybetme)</div>
                    <div className="text-[11px] text-slate-400">
                      Tüm ilerlemen, envanterin, karakterin ve dünya kayıtların iki katlı (localStorage + IndexedDB) olarak korunur.
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const json = exportGameBackupJson();
                          const blob = new Blob([json], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `voxel_eduengine_yedek_${Date.now()}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          engineRef.current?.eventBus.emit('ui:toast', 'Oyun ilerlemesi yedek olarak indirildi!');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>İlerlemeyi Dışa Aktar (Yedek İndir)</span>
                      </button>

                      <label className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-300" />
                        <span>İlerlemeyi Yükle (Yedek Geri Yükle)</span>
                        <input
                          type="file"
                          accept=".json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const reader = new FileReader();
                            reader.onload = (evt) => {
                              const content = evt.target?.result as string;
                              if (content && importGameBackupJson(content)) {
                                engineRef.current?.eventBus.emit('ui:toast', 'Yedek başarıyla yüklendi! Sayfa yenileniyor...');
                                setTimeout(() => window.location.reload(), 1200);
                              } else {
                                engineRef.current?.eventBus.emit('ui:toast', 'Geçersiz yedek dosyası!');
                              }
                            };
                            reader.readAsText(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Container Modal (Buzdolabı, Gardırop, Çekmece, Sandık) */}
      {containerModal && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => handleCloseContainerModal(hasDoorState)}
        >
          <div
            className="bg-slate-900 border-2 border-sky-400/70 rounded-2xl p-5 text-white max-w-md w-full shadow-2xl max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <PackageOpen className="w-5 h-5 text-sky-300" />
                <div>
                  <h2 className="text-base font-bold">{containerModal.title}</h2>
                  <p className="text-[11px] text-slate-400 font-mono-tabular">
                    Konum: {containerModal.x}, {containerModal.y}, {containerModal.z} · {containerModal.items.length}/16 Eşya
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCloseContainerModal(hasDoorState)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-300 mb-2">İçindeki Eşyalar</div>
              {containerModal.items.length === 0 ? (
                <div className="text-xs text-slate-400 bg-slate-800/60 border border-slate-700 rounded-xl p-3 text-center">
                  {isPlayerChestModal
                    ? 'Sandık boş. Aşağıdan çantandaki eşyaları buraya koyabilirsin.'
                    : 'İçerisi boş. Aşağıdan eşya veya yiyecek ekleyebilirsin.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[30vh] overflow-y-auto pr-1">
                  {containerModal.items.map((item, idx) => {
                    const foodInfo = item.itemId ? FOOD_META[item.itemId] : undefined;
                    return (
                      <div
                        key={`${item.name}-${idx}`}
                        className="flex items-center justify-between gap-2 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {item.itemId && blockPreviews[item.itemId] ? (
                            <img
                              src={blockPreviews[item.itemId]}
                              alt={item.name}
                              className="w-5 h-5 rounded-sm shrink-0"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          ) : (
                            <span
                              className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{item.name}</div>
                            {foodInfo && (
                              <div className="text-[10px] text-emerald-300 font-mono-tabular">
                                +{foodInfo.health} Can · +{foodInfo.energy} Enerji
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isFridgeModal && foodInfo && (
                            <button
                              type="button"
                              onClick={() => handleEatFromFridge(idx)}
                              title="Hemen Ye"
                              className="px-2 py-1 rounded-md bg-rose-500 hover:bg-rose-400 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Ye
                            </button>
                          )}
                          {isPlayerChestModal ? (
                            <button
                              type="button"
                              onClick={() => {
                                const eng = engineRef.current;
                                if (!eng) return;
                                eng.withdrawContainerItemToBag(
                                  containerModal.key,
                                  idx,
                                  containerModal.blockId
                                );
                                setContainerModal({
                                  ...containerModal,
                                  items: eng.network.getContainerItems(
                                    containerModal.key,
                                    containerModal.blockId
                                  ),
                                });
                              }}
                              title="Çantaya Al"
                              className="px-2 py-1 rounded-md bg-sky-500/25 hover:bg-sky-500/45 border border-sky-400/40 text-sky-200 text-[10px] font-bold cursor-pointer"
                            >
                              Al
                            </button>
                          ) : item.itemId ? (
                            <button
                              type="button"
                              onClick={() => handleTakeContainerItem(idx, true)}
                              title="Çantaya Al"
                              className="px-2 py-1 rounded-md bg-sky-500/25 hover:bg-sky-500/45 border border-sky-400/40 text-sky-200 text-[10px] font-bold cursor-pointer"
                            >
                              Al
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleTakeContainerItem(idx, false)}
                              title="Çıkar"
                              className="p-1 rounded-md bg-slate-700 hover:bg-rose-500/80 text-slate-200 hover:text-white cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-slate-700 pt-3 mb-4">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                {isPlayerChestModal
                  ? 'Çantandan Sandığa Koy (Yalnızca Sahip Olduğun Eşyalar)'
                  : isFridgeModal
                    ? 'Buzdolabına Yiyecek / İçecek Koy'
                    : 'İçine Eşya Koy'}
              </div>
              {isPlayerChestModal ? (
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                  {Object.entries(playerBag).filter(([, count]) => count > 0).length === 0 ? (
                    <span className="text-xs text-slate-400">
                      Çantanda sandığa konulabilecek eşya kalmadı.
                    </span>
                  ) : (
                    Object.entries(playerBag)
                      .filter(([, count]) => count > 0)
                      .map(([idStr, count]) => {
                        const id = Number(idStr);
                        const meta = BLOCK_META[id];
                        if (!meta) return null;
                        return (
                          <button
                            key={`chest-bag-${id}`}
                            type="button"
                            disabled={containerModal.items.length >= 16}
                            onClick={() => {
                              const eng = engineRef.current;
                              if (!eng) return;
                              if (containerModal.items.length >= 16) {
                                eng.eventBus.emit('ui:toast', 'Sandık dolu (maks. 16)');
                                return;
                              }
                              if (eng.depositBagItemToContainer(containerModal.key, id)) {
                                setContainerModal({
                                  ...containerModal,
                                  items: eng.network.getContainerItems(
                                    containerModal.key,
                                    containerModal.blockId
                                  ),
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-45 border border-slate-600 px-2.5 py-1.5 rounded-lg cursor-pointer transition-transform active:scale-95"
                          >
                            {blockPreviews[id] && (
                              <img
                                src={blockPreviews[id]}
                                alt={meta.name}
                                className="w-4 h-4 rounded-sm"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            )}
                            <span>{meta.name}</span>
                            <span className="text-[10px] text-amber-300 font-mono-tabular">({count})</span>
                            <Plus className="w-3 h-3 text-sky-300" />
                          </button>
                        );
                      })
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {containerPresets.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handleAddContainerItem(preset)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2.5 py-1.5 rounded-lg cursor-pointer transition-transform active:scale-95"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span>{preset.name}</span>
                      <Plus className="w-3 h-3 text-sky-300" />
                    </button>
                  ))}
                  {activeBlockMeta && (
                    <button
                      type="button"
                      onClick={() =>
                        handleAddContainerItem({
                          name: activeBlockMeta.name,
                          color: activeBlockMeta.color,
                          itemId: activeBlockId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 px-2.5 py-1.5 rounded-lg cursor-pointer transition-transform active:scale-95"
                    >
                      <span>Eldeki: {activeBlockMeta.name}</span>
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              {hasDoorState && (
                <button
                  type="button"
                  onClick={() => handleCloseContainerModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Kapağı Açık Bırak
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCloseContainerModal(hasDoorState)}
                className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {hasDoorState ? 'Kapağı Kapat ve Çık' : 'Kapat'}
              </button>
            </div>
          </div>
        </div>
      )}





      {/* Voice Chat & Iframe Permission Warning Modal */}
      {voiceModal?.open && (
        <div
          className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4"
          onClick={() => setVoiceModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-md w-full p-5 shadow-2xl text-white space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-400">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Sesli Sohbet &amp; Mikrofon İzni</h3>
                  <p className="text-[11px] text-slate-400 font-mono-tabular">
                    WebRTC Çok Oyunculu Ses
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVoiceModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {voiceModal.reason === 'iframe' && (
              <div className="space-y-3">
                {voiceModal.isSpecialUrl ? (
                  <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-3.5 space-y-2 text-xs text-amber-200">
                    <div className="flex items-center gap-2 font-bold text-amber-300">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>Önizleme Penceresi Kısıtlaması</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-amber-200/90">
                      Tarayıcı güvenlik kuralları gereği önizleme penceresi (iframe) içinden mikrofona doğrudan erişilememektedir.
                    </p>
                    <p className="text-[11px] leading-relaxed text-white font-medium bg-slate-950/70 p-2.5 rounded-lg border border-amber-500/30 flex items-start gap-1.5">
                      <ArrowUpRight className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        Sesli sohbet için lütfen AI Studio önizleme ekranının <strong>sağ üst köşesindeki Yeni Sekmede Aç</strong> simgesine tıklayın.
                      </span>
                    </p>
                  </div>
                ) : (
                  <>
                    {voiceModal.popupOpened ? (
                      <div className="bg-emerald-950/40 border border-emerald-500/50 rounded-xl p-3 text-xs text-emerald-200 flex items-center gap-2.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                        <span>Oyun mikrofon erişimi için yeni sekmede açıldı! Açılan yeni sekmede mikrofona izin vererek sohbete katılabilirsiniz.</span>
                      </div>
                    ) : (
                      <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-3 text-xs text-amber-200 flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                        <span>Tarayıcınız otomatik yeni sekme açılışını engellemiş olabilir. Lütfen aşağıdaki butona dokunun:</span>
                      </div>
                    )}

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Tarayıcılar gömülü iframe içinde mikrofon erişimini güvenlik nedeniyle kısıtlar. Çok oyunculu sesli sohbet için oyunu tam ekranda / yeni sekmede açabilirsiniz:
                    </p>

                    <a
                      href={voiceModal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-lg shadow-sky-400/20 active:scale-[0.98]"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>Tam Ekranda / Yeni Sekmede Aç</span>
                    </a>
                  </>
                )}
              </div>
            )}

            {voiceModal.reason === 'denied' && (
              <div className="space-y-3">
                <div className="bg-rose-950/40 border border-rose-500/50 rounded-xl p-3.5 space-y-1.5 text-xs text-rose-200">
                  <div className="flex items-center gap-2 font-bold text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>Mikrofon İzni Verilmedi</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-rose-200/90">
                    Tarayıcınız mikrofon erişimini reddetti veya cihazınızda mikrofon bulunamadı.
                  </p>
                </div>

                <div className="text-xs text-slate-300 space-y-1 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <div className="font-semibold text-white">Nasıl izin verilir?</div>
                  <p className="text-[11px] text-slate-400">
                    1. Tarayıcınızın adres çubuğunun solundaki kilit veya site izinleri simgesine tıklayın.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    2. <strong>Mikrofon</strong> iznini <strong>İzin Ver</strong> olarak değiştirin.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    3. Sayfayı yenileyip mikrofon butonuna tekrar basın.
                  </p>
                </div>

                {!voiceModal.isSpecialUrl && voiceModal.url && (
                  <a
                    href={voiceModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors cursor-pointer border border-slate-600"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Tam Ekranda Açmayı Dene</span>
                  </a>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              {voiceModal.reason === 'iframe' && (
                <button
                  type="button"
                  onClick={handleTryMicAnyway}
                  className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Bu pencerede yine de dene
                </button>
              )}
              <div className="ml-auto">
                <button
                  type="button"
                  onClick={() => setVoiceModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Villager Trading (Takas) Modal */}
      {villagerModal && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => setVillagerModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-emerald-500/70 rounded-2xl p-5 text-white max-w-md w-full shadow-2xl max-h-[90dvh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-slate-950 border border-white/20 shrink-0"
                  style={{
                    backgroundColor:
                      VILLAGER_PROFESSION_META[villagerModal.profession]?.accentColor ?? '#4ade80',
                  }}
                >
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold">
                    {villagerModal.title} {villagerModal.name}
                  </h2>
                  <p className="text-[11px] text-emerald-300 font-semibold">Köy Takas &amp; Ticaret</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVillagerModal(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 italic leading-relaxed">
              &ldquo;{villagerModal.greeting}&rdquo;
            </div>

            {/* Player Current Bag Resources */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 text-[11px]">
              {Array.from(
                new Set<number>([
                  ...(VILLAGER_TRADES[villagerModal.profession] ?? []).map((t) => t.costItemId),
                  BLOCKS.EMERALD,
                  BLOCKS.DIAMOND_ITEM,
                  BLOCKS.WHEAT_ITEM,
                  BLOCKS.CARROT_ITEM,
                  BLOCKS.POTATO_ITEM,
                  BLOCKS.RAW_FISH,
                  BLOCKS.EGG,
                ])
              ).map((itemId) => (
                <span
                  key={`trade-bag-${itemId}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-tabular"
                >
                  {blockPreviews[itemId] && (
                    <img
                      src={blockPreviews[itemId]}
                      alt={BLOCK_META[itemId]?.name}
                      className="w-3.5 h-3.5"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  )}
                  <span className="text-slate-300">{BLOCK_META[itemId]?.name}:</span>
                  <strong className="text-amber-300">{playerBag[itemId] ?? 0}</strong>
                </span>
              ))}
            </div>

            {/* Available Trades */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">Teklifler</div>
              {(VILLAGER_TRADES[villagerModal.profession] ?? []).map((trade: VillagerTrade) => {
                const haveCount = playerBag[trade.costItemId] ?? 0;
                const canAfford = haveCount >= trade.costCount;
                const costMeta = BLOCK_META[trade.costItemId];
                const rewardMeta = BLOCK_META[trade.rewardItemId];
                const rewardTag =
                  trade.rewardItemId === BLOCKS.JUMP_POTION ||
                  trade.rewardItemId === BLOCKS.SPEED_POTION ||
                  trade.rewardItemId === BLOCKS.WATER_BREATHING_POTION
                    ? { text: 'İksir', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' }
                    : trade.rewardItemId === BLOCKS.PRINCESS_WAND ||
                        trade.rewardItemId === BLOCKS.MERMAID_NECKLACE ||
                        trade.rewardItemId === BLOCKS.MERMAID_NECKLACE_PINK ||
                        trade.rewardItemId === BLOCKS.MERMAID_NECKLACE_PURPLE ||
                        trade.rewardItemId === BLOCKS.MERMAID_NECKLACE_GOLD
                      ? { text: 'Prenses', cls: 'bg-pink-500/20 text-pink-300 border-pink-400/40' }
                      : rewardMeta?.category === 'Ev Eşyaları' ||
                          trade.rewardItemId === BLOCKS.GARDEN_LANTERN ||
                          trade.rewardItemId === BLOCKS.AQUARIUM ||
                          trade.rewardItemId === BLOCKS.EASEL ||
                          trade.rewardItemId === BLOCKS.ROYAL_CHANDELIER
                        ? { text: 'Dekor', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/40' }
                        : rewardMeta?.isTool || rewardMeta?.isWeapon
                          ? { text: 'Alet', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40' }
                          : null;
                return (
                  <div
                    key={trade.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                      canAfford
                        ? 'bg-slate-800/90 border-emerald-500/40'
                        : 'bg-slate-900/60 border-slate-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 text-xs">
                      <div className="flex items-center gap-1.5 bg-slate-950/70 px-2 py-1 rounded-lg border border-slate-700 shrink-0">
                        {blockPreviews[trade.costItemId] && (
                          <img
                            src={blockPreviews[trade.costItemId]}
                            alt={costMeta?.name}
                            className="w-5 h-5"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        <span className="font-bold text-amber-300 font-mono-tabular">
                          {trade.costCount}x
                        </span>
                        <span className="text-slate-200 truncate">{costMeta?.name}</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <div className="flex items-center gap-1.5 bg-slate-950/70 px-2 py-1 rounded-lg border border-slate-700 min-w-0">
                        {blockPreviews[trade.rewardItemId] && (
                          <img
                            src={blockPreviews[trade.rewardItemId]}
                            alt={rewardMeta?.name}
                            className="w-5 h-5 shrink-0"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        <span className="font-bold text-emerald-300 font-mono-tabular shrink-0">
                          {trade.rewardCount}x
                        </span>
                        <span className="text-white font-semibold truncate">{rewardMeta?.name}</span>
                        {rewardTag && (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${rewardTag.cls}`}>
                            {rewardTag.text}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => engineRef.current?.requestTrade(trade)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                        canAfford
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer active:scale-95'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Takas
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Minecraft-Style Writable Sign Modal */}
      {signModal && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => setSignModal(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              engineRef.current?.saveSignText(signModal.x, signModal.y, signModal.z, signTextInput);
              setSignModal(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-amber-500/75 rounded-2xl p-5 text-white max-w-sm w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-amber-300">Tabela Yazısını Düzenle</h2>
              <button
                type="button"
                onClick={() => setSignModal(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#c89b63] border-4 border-[#6b421f] rounded-xl p-3 shadow-inner">
              <textarea
                value={signTextInput}
                onChange={(e) => setSignTextInput(e.target.value)}
                rows={3}
                maxLength={120}
                autoFocus
                placeholder="Tabelaya yazmak istediğin metni gir..."
                className="w-full bg-transparent text-[#2e1a09] placeholder-[#6b421f]/60 font-bold text-sm text-center resize-none focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.saveSignText(signModal.x, signModal.y, signModal.z, '');
                  setSignModal(null);
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Temizle
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Tabelaya Yaz
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Harbor City <-> Main Village Travel Signpost Modal */}
      {travelSignModal && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => setTravelSignModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-sky-400/80 rounded-2xl p-5 text-white max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center shrink-0">
                  <Anchor className="w-5 h-5 text-sky-300" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-sky-200 leading-tight">
                    {travelSignModal.sign.title}
                  </h2>
                  <p className="text-xs text-slate-400">{travelSignModal.sign.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTravelSignModal(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {travelSignModal.sign.destinations && travelSignModal.sign.destinations.length > 0 ? (
              <div className="space-y-2.5">
                {travelSignModal.sign.destinations.map((dest) => {
                  const dist = Math.round(
                    Math.hypot(dest.x - hudPos.x, dest.z - hudPos.z)
                  );
                  return (
                    <div
                      key={dest.id}
                      className="bg-slate-800/85 border border-slate-700 hover:border-sky-400/70 rounded-xl p-3 space-y-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0">{dest.badge}</span>
                          <span className="font-bold text-sm text-sky-200 truncate">{dest.name}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-amber-300 font-mono-tabular shrink-0">
                          {dist} blok
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{dest.hint}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setTravelSignModal(null);
                          engineRef.current?.teleportToCoordinates(dest.x, dest.z, dest.y, dest.name);
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shadow cursor-pointer transition-colors"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{dest.name} — Hızlı Yolculuk Yap</span>
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setTravelSignModal(null)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Compass className="w-4 h-4 text-emerald-300" />
                  Yürüyerek / Atla Keşfet
                </button>
              </div>
            ) : (
              <>
                <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Hedef Bölge</span>
                    <span className="font-bold text-sky-300">{travelSignModal.sign.destinationName}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Uzaklık</span>
                    <span className="font-semibold text-amber-300 font-mono-tabular">
                      {travelSignModal.distanceMeters} blok
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-slate-700/70">
                    {travelSignModal.sign.destinationHint}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const s = travelSignModal.sign;
                      setTravelSignModal(null);
                      engineRef.current?.teleportToCoordinates(
                        s.destinationX,
                        s.destinationZ,
                        s.destinationY,
                        s.destinationName
                      );
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shadow-lg cursor-pointer transition-colors"
                  >
                    <Zap className="w-4 h-4" />
                    Hızlı Yolculuk Yap
                  </button>
                  <button
                    type="button"
                    onClick={() => setTravelSignModal(null)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Compass className="w-4 h-4 text-emerald-300" />
                    Yürüyerek / Atla Keşfet
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Wardrobe Costume & Armor Selector Modal */}
      {wardrobeModal && (
        <div
          className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-4"
          onClick={() => {
            engineRef.current?.closeContainerBlock(
              wardrobeModal.x,
              wardrobeModal.y,
              wardrobeModal.z,
              BLOCKS.WARDROBE_OPEN
            );
            setWardrobeModal(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-amber-400/75 rounded-2xl p-5 text-white max-w-md w-full shadow-2xl max-h-[90dvh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Shirt className="w-5 h-5 text-amber-300" />
                <div>
                  <h2 className="text-base font-bold">Gardırop · Kıyafet &amp; Zırh</h2>
                  <p className="text-[11px] text-slate-400">
                    Seçtiğin kıyafet karakterine giydirilir (3. şahıs &amp; çoklu oyuncuda görünür)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.closeContainerBlock(
                    wardrobeModal.x,
                    wardrobeModal.y,
                    wardrobeModal.z,
                    BLOCKS.WARDROBE_OPEN
                  );
                  setWardrobeModal(null);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {OUTFIT_CATALOG.map((outfit) => {
                const active = (appearanceInput.outfitId ?? 'casual') === outfit.id;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    onClick={() => {
                      engineRef.current?.setOutfit(outfit.id);
                      setAppearanceInput((prev) => ({
                        ...prev,
                        outfitId: outfit.id,
                        shirtColor: outfit.shirtColor,
                        pantsColor: outfit.pantsColor,
                      }));
                    }}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-400/20 border-amber-400'
                        : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg border border-white/20 flex flex-col overflow-hidden shrink-0">
                        <div className="flex-1" style={{ backgroundColor: outfit.shirtColor }} />
                        <div className="h-3.5" style={{ backgroundColor: outfit.pantsColor }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          {outfit.id === 'super_explorer' || outfit.id.startsWith('princess_') || outfit.id === 'fairy_queen' ? (
                            <Crown className="w-3.5 h-3.5" style={{ color: outfit.accentColor }} />
                          ) : (
                            <Shield className="w-3.5 h-3.5" style={{ color: outfit.accentColor }} />
                          )}
                          <span>{outfit.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {outfit.description}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0 inline-flex items-center gap-1 ${
                        active ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-200'
                      }`}
                    >
                      {active ? 'Giyli' : 'Giy'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const w = wardrobeModal;
                    setWardrobeModal(null);
                    engineRef.current?.openContainerDirect(
                      w.x,
                      w.y,
                      w.z,
                      BLOCKS.WARDROBE_OPEN,
                      'Gardırop Eşyaları'
                    );
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer"
                >
                  Dolap Eşyaları
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.closeContainerBlock(
                      wardrobeModal.x,
                      wardrobeModal.y,
                      wardrobeModal.z,
                      BLOCKS.WARDROBE_OPEN
                    );
                    setWardrobeModal(null);
                    setStudioModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/60 text-pink-200 text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Prenses Gardırobu</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.closeContainerBlock(
                    wardrobeModal.x,
                    wardrobeModal.y,
                    wardrobeModal.z,
                    BLOCKS.WARDROBE_OPEN
                  );
                  setWardrobeModal(null);
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Chef Kitchen, Fast-Food, Bakery & Furnace Modal */}
      {kitchenModal && (
        <KitchenModal
          payload={kitchenModal}
          playerBag={playerBag}
          blockPreviews={blockPreviews}
          engine={engineRef.current}
          onClose={() => {
            engineRef.current?.closeKitchenModal();
            setKitchenModal(null);
          }}
        />
      )}

      {shipyardModal && (
        <ShipyardModal
          payload={shipyardModal}
          playerBag={playerBag}
          blockPreviews={blockPreviews}
          engine={engineRef.current}
          onClose={() => setShipyardModal(null)}
        />
      )}

      {/* Smart TV Modal with Real YouTube Embed + Remote Control + Live Search */}
      {tvModal && (
        <div
          className="fixed inset-0 bg-slate-950/85 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setTvModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-slate-600 rounded-2xl text-white max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-950 border-b border-slate-700">
              <div className="flex items-center gap-2 min-w-0">
                <Tv className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs sm:text-sm font-bold truncate">
                  Akıllı TV · {tvVideo.title}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.powerOffTv(tvModal.x, tvModal.y, tvModal.z);
                    setTvModal(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 cursor-pointer"
                >
                  <Power className="w-3 h-3" />
                  <span>TV&apos;yi Kapat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTvModal(null)}
                  className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-y-auto flex-1">
              {/* Real YouTube Player Screen */}
              <div className="lg:col-span-2 flex flex-col gap-2.5">
                <div className="relative w-full aspect-video rounded-xl overflow-hidden border-2 border-slate-700 bg-black">
                  <iframe
                    key={tvVideo.videoId}
                    src={`https://www.youtube.com/embed/${tvVideo.videoId}?autoplay=1&rel=0`}
                    title={tvVideo.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-300 px-1">
                  <span className="font-semibold truncate">{tvVideo.title}</span>
                  <span className="text-slate-400 shrink-0">{tvVideo.channel}</span>
                </div>
              </div>

              {/* Remote Control & YouTube Search */}
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3 flex flex-col gap-3">
                <div className="text-xs font-bold text-sky-300">TV Kumandası &amp; Kanallar</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TV_CHANNELS.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setTvVideo(ch.video);
                        if (ch.searchQuery) {
                          setTvSearchQuery(ch.searchQuery);
                          void handleTvSearch(ch.searchQuery, true);
                        }
                      }}
                      className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-sky-500/20 border border-slate-600 hover:border-sky-400 text-xs font-bold text-white cursor-pointer transition-colors"
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleTvSearch(undefined, false);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={tvSearchQuery}
                    onChange={(e) => setTvSearchQuery(e.target.value)}
                    placeholder="YouTube video ara / link yapıştır..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={tvSearching}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{tvSearching ? '...' : 'Ara'}</span>
                  </button>
                </form>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {tvResults.map((vid, idx) => (
                    <button
                      key={`${vid.videoId}-${idx}`}
                      type="button"
                      onClick={() => setTvVideo(vid)}
                      className={`w-full text-left p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        tvVideo.videoId === vid.videoId && tvVideo.title === vid.title
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-slate-900/80 border-slate-700 hover:border-slate-500 text-slate-200'
                      }`}
                    >
                      <div className="font-semibold line-clamp-1">{vid.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{vid.channel}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bonus Quest Picker Modal (Opened via Top Star Progress Bar) */}
      {bonusPickerOpen && (
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setBonusPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-slate-900 border-4 border-amber-400 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Ezgi Ada&apos;nın Günlük Yıldızları
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {dailyGoalDone
                      ? 'Bugünün tüm hedefleri tamam! İstersen ekstra elmas kazan.'
                      : '10 İngilizce + 5 Matematik tamamla, Süper Kaşif ol!'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBonusPickerOpen(false)}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3 text-center">
                <div className="text-xs font-bold text-sky-700">İngilizce Kelimeler</div>
                <div className="text-2xl font-extrabold font-mono-tabular text-sky-900 mt-1">
                  {questProgress.englishDone}/{DAILY_ENGLISH_GOAL}
                </div>
              </div>
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3 text-center">
                <div className="text-xs font-bold text-emerald-700">2. Sınıf Matematik</div>
                <div className="text-2xl font-extrabold font-mono-tabular text-emerald-900 mt-1">
                  {questProgress.mathDone}/{DAILY_MATH_GOAL}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleOpenBonusQuest('ENGLISH')}
                className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-sm sm:text-base flex items-center justify-between shadow-md cursor-pointer transition-transform active:scale-[0.98]"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-200" />
                  <span>İngilizce Kelime Oyunu</span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs bg-white/25 px-2.5 py-1 rounded-xl font-bold">
                  <span>+1 Elmas</span>
                  <Gem className="w-3.5 h-3.5 text-cyan-200" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenBonusQuest('MATH')}
                className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm sm:text-base flex items-center justify-between shadow-md cursor-pointer transition-transform active:scale-[0.98]"
              >
                <span className="flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-sky-100" />
                  <span>2. Sınıf Matematik Oyunu</span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs bg-white/25 px-2.5 py-1 rounded-xl font-bold">
                  <span>+1 Elmas</span>
                  <Gem className="w-3.5 h-3.5 text-cyan-200" />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lingokids-Style English & 2nd-Grade Math Magic Key Quest Modal */}
      {activeQuest && (
        <QuestModal
          quest={activeQuest}
          progress={questProgress}
          onSuccess={handleQuestSuccess}
          onClose={() => {
            setActiveQuest(null);
            eduCoordsRef.current = null;
            engineRef.current?.education.cancelGate();
          }}
          onGentleErrorSound={() => engineRef.current?.sound.playGentleTryAgain()}
          onSuccessSound={() => engineRef.current?.sound.playTradeSuccess()}
          onPronunciationBonus={(word) => {
            engineRef.current?.addBagItem(BLOCKS.DIAMOND_ITEM, 1);
            engineRef.current?.eventBus.emit(
              'ui:toast',
              `"${word}" harika telaffuz! +1 Elmas kazandın`
            );
          }}
        />
      )}

      {/* Daily Goal Complete: "Günün Süper Kaşifi!" Celebration Modal */}
      {superCelebrationOpen && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-[65] flex items-center justify-center p-4"
          onClick={() => setSuperCelebrationOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-gradient-to-b from-amber-50 to-white text-slate-900 border-4 border-amber-400 rounded-3xl max-w-md w-full p-6 text-center shadow-2xl space-y-4"
          >
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-400/25 border-2 border-amber-400 flex items-center justify-center shadow-inner">
              <Crown className="w-11 h-11 text-amber-500" />
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-amber-700">Günün Süper Kaşifi!</h2>
              <p className="text-sm font-bold text-slate-700">
                Harikasın Ezgi Ada! Bugünün 10 İngilizce ve 5 Matematik görevini tamamladın.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3 flex flex-col items-center">
                <Gem className="w-7 h-7 text-cyan-500" />
                <div className="text-sm font-extrabold text-sky-900 mt-1">+5 Elmas</div>
                <div className="text-[11px] font-semibold text-sky-700">Çantana eklendi</div>
              </div>
              <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-3 flex flex-col items-center">
                <Crown className="w-7 h-7 text-amber-500" />
                <div className="text-sm font-extrabold text-purple-900 mt-1">Süper Kaşif Tacı</div>
                <div className="text-[11px] font-semibold text-purple-700">Kıyafetin giyildi</div>
              </div>
            </div>

            <p className="text-xs font-semibold text-slate-500">
              Bugünün geri kalanında hiçbir kilit çıkmadan özgürce oynayabilirsin! İstersen üstteki yıldız çubuğundan ekstra elmas kazanabilirsin.
            </p>

            <button
              type="button"
              onClick={() => setSuperCelebrationOpen(false)}
              className="w-full py-3.5 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-base shadow-md cursor-pointer transition-transform active:scale-95"
            >
              Ödülü Al ve Oynamaya Devam Et!
            </button>
          </div>
        </div>
      )}

      {treasureChestModal && (
        <TreasureChestModal
          chest={treasureChestModal}
          blockPreviews={blockPreviews}
          onClaim={(useKey) => {
            engineRef.current?.claimTreasureChest(
              treasureChestModal.x,
              treasureChestModal.y,
              treasureChestModal.z,
              useKey
            );
          }}
          onClose={() => setTreasureChestModal(null)}
        />
      )}

      {oreChallengeModal && (
        <OreChallengeModal
          offer={oreChallengeModal}
          blockPreviews={blockPreviews}
          onAccept={() => {
            const offer = oreChallengeModal;
            setOreChallengeModal(null);
            engineRef.current?.startOreBonusChallenge(offer);
          }}
          onDecline={() => setOreChallengeModal(null)}
        />
      )}

      {studioModalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setStudioModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-pink-400/75 rounded-2xl text-white max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-950 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-pink-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">Prenses Gardırobu · 3D Karakter Tasarımı</h2>
                  <p className="text-[11px] text-slate-400">
                    Prenses saçları, elmas taçlar, balo elbiseleri, kanatlar ve deniz kızı yüzüşünü 360° dene
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStudioModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <CharacterStudio
                appearance={appearanceInput}
                playerName={playerNameInput}
                isOwner={isOwner}
                onChangeName={setPlayerNameInput}
                onUpdateAppearance={(next) => setAppearanceInput(next)}
                onSave={() => {
                  handleSaveCharacterProfile();
                  setStudioModalOpen(false);
                }}
                saveLabel="Görünümü Uygula ve Kapat"
              />
            </div>
          </div>
        </div>
      )}

      {guideOpen && (
        <GuideModal
          blockPreviews={blockPreviews}
          playerBag={playerBag}
          onCraft={(recipeId) => {
            engineRef.current?.craftItem(recipeId);
          }}
          onOpenCrafting={() => {
            setGuideOpen(false);
            setInventoryCategory('Üretim');
            setInventoryOpen(true);
          }}
          onClose={() => setGuideOpen(false)}
        />
      )}

      {modManagerOpen && (
        <ModManagerModal
          enabledMods={enabledMods}
          blockPreviews={blockPreviews}
          onToggleMod={handleToggleMod}
          onClose={() => setModManagerOpen(false)}
        />
      )}

      {examModalOpen && (
        <ExamModal
          blockPreviews={blockPreviews}
          onClose={() => setExamModalOpen(false)}
          onSuccessReward={() => {
            engineRef.current?.addBagItem(BLOCKS.DIAMOND_ITEM, 5);
            engineRef.current?.addBagItem(BLOCKS.TREASURE_KEY, 2);
            engineRef.current?.addBagItem(BLOCKS.GOLD_CHAMPION_TROPHY, 1);
            engineRef.current?.grantTreasureMap('Büyük Kaşif Sınavı', false);
            engineRef.current?.sound.playCelebrationApplause();
            setConfettiActive(true);
            if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
            confettiTimerRef.current = window.setTimeout(() => {
              setConfettiActive(false);
            }, 8000);
            setBigExamReady(isBigExamReady());
            setBigExamProgress(getBigExamProgress());
            engineRef.current?.eventBus.emit(
              'ui:toast',
              'Büyük Kaşif Sınavı Tamamlandı! Define Haritası, Kupa ve Kanatlar senin!'
            );
          }}
        />
      )}

      {teleportModalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setTeleportModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border-2 border-violet-400/75 rounded-2xl text-white max-w-md w-full p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center">
                  <Compass className="w-5 h-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-violet-100">Eve Işınlanma Taşı</h2>
                  <p className="text-[11px] text-slate-400">
                    Gitmek istediğin kayıtlı ev noktasını seç
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTeleportModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {homeMarkers.length === 0 ? (
              <div className="rounded-xl bg-slate-800/70 border border-slate-700 p-4 text-center space-y-3">
                <MapPin className="w-8 h-8 text-rose-400 mx-auto" />
                <p className="text-xs text-slate-300 leading-relaxed">
                  Henüz işaretli bir evin yok. Harita ekranından bulunduğun noktayı ev olarak kaydedebilirsin.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTeleportModalOpen(false);
                    setMapModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-xs cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Haritayı Aç</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {homeMarkers.map((home) => (
                  <div
                    key={home.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-800/80 border border-slate-700 hover:border-violet-400/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Home className="w-4 h-4 text-rose-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{home.name}</div>
                        <div className="text-[11px] font-mono-tabular text-slate-400">
                          X: {home.x} · Y: {home.y} · Z: {home.z}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.teleportToHomeMarker(home.id);
                        setTeleportModalOpen(false);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white font-bold text-xs shrink-0 cursor-pointer active:scale-95"
                    >
                      <span>Işınlan</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setTeleportModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      )}

      {frameModal && (
        <PhotoFrameModal
          x={frameModal.x}
          y={frameModal.y}
          z={frameModal.z}
          currentDataUrl={frameModal.currentDataUrl}
          onSelectPhoto={(dataUrl) => {
            engineRef.current?.saveFramePhoto(frameModal.x, frameModal.y, frameModal.z, dataUrl);
          }}
          onClearFrame={() => {
            engineRef.current?.saveFramePhoto(frameModal.x, frameModal.y, frameModal.z, '');
          }}
          onTakePhotoNow={() => {
            const shot = engineRef.current?.takePhotoSnapshot();
            if (shot) {
              engineRef.current?.saveFramePhoto(frameModal.x, frameModal.y, frameModal.z, shot);
              setFrameModal((prev) => (prev ? { ...prev, currentDataUrl: shot } : prev));
            }
          }}
          onClose={() => setFrameModal(null)}
        />
      )}

      {easelModal && (
        <PaintingEaselModal
          x={easelModal.x}
          y={easelModal.y}
          z={easelModal.z}
          initialDataUrl={easelModal.currentDataUrl}
          onSave={(dataUrl) => {
            engineRef.current?.saveEaselDrawing(easelModal.x, easelModal.y, easelModal.z, dataUrl);
          }}
          onClose={() => setEaselModal(null)}
        />
      )}

      {treasureMapModal && (
        <TreasureMapModal
          hunt={activeTreasureHunt ?? treasureMapModal}
          playerX={hudPos.x}
          playerZ={hudPos.z}
          onClose={() => setTreasureMapModal(null)}
        />
      )}

      <ConfettiCelebration active={confettiActive} />
    </div>
  );
}
