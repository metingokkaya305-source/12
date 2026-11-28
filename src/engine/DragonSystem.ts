import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { ParticleSystem } from './ParticleSystem';
import { SoundEngine } from './SoundEngine';
import { World } from './World';
import { BLOCKS, CHUNK_HEIGHT, SEA_LEVEL, isWeaponBlockId } from './constants';
import { HOUSE_STRUCTURES, RivalBot } from './RivalBots';

export type DragonSpecies =
  | 'red_death'
  | 'monstrous_nightmare'
  | 'deadly_nadder'
  | 'gronckle'
  | 'zippleback'
  | 'terrible_terror'
  | 'night_fury';

export interface TamedAllySummary {
  id: string;
  name: string;
  species: DragonSpecies;
  ownerId: string;
  ownerName: string;
  hp: number;
  maxHp: number;
}

export interface DragonHudState {
  raidActive: boolean;
  wildCount: number;
  bossActive: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  closestWildId: string | null;
  closestWildName: string | null;
  closestWildSpecies: DragonSpecies | null;
  closestWildHp: number;
  closestWildMaxHp: number;
  closestWildDist: number;
  canAttemptCatch: boolean;
  peacefulCount: number;
  nearbyPeacefulId: string | null;
  nearbyPeacefulName: string | null;
  nearbyPeacefulDist: number;
  wildToothlessVisible: boolean;
  wildToothlessNearby: boolean;
  wildToothlessDist: number;
  wildToothlessTrust: number;
  wildToothlessIsEzgi: boolean;
  hasTamedDragon: boolean;
  tamedName: string;
  tamedHp: number;
  tamedHappiness: number;
  mountedDragon: boolean;
  supersonicActive: boolean;
  nearbyTamedDragon: boolean;
  tamedAllies: TamedAllySummary[];
  lastRaidMonth: number;
}

export interface DragonSystemCallbacks {
  onToast: (msg: string) => void;
  onSystemChat: (text: string) => void;
  onPlayerDamage: (
    amount: number,
    blockedByShield: boolean,
    usedWoodenShield?: boolean,
    rawProjectileDamage?: number
  ) => void;
  onWildDragonDefeated: (species: DragonSpecies, wasBoss: boolean) => void;
  onCatchSuccess: () => void;
  onBlockBrokenByFireball: (x: number, y: number, z: number) => void;
  onDeterNaughtyBot: (bot: RivalBot) => void;
}

interface SpeciesConfig {
  displayName: string;
  scale: number;
  maxHp: number;
  speed: number;
  wingFreq: number;
  canBeTamed: boolean;
  isBoss: boolean;
  fireInterval: [number, number];
}

export const DRAGON_SPECIES_META: Record<DragonSpecies, SpeciesConfig> = {
  red_death: {
    displayName: 'Kızıl Ölüm (Dev Patron)',
    scale: 2.35,
    maxHp: 1600,
    speed: 6.8,
    wingFreq: 4.5,
    canBeTamed: false,
    isBoss: true,
    fireInterval: [2.6, 4.0],
  },
  monstrous_nightmare: {
    displayName: 'Korkunç Kabus',
    scale: 1.12,
    maxHp: 460,
    speed: 8.6,
    wingFreq: 8.0,
    canBeTamed: true,
    isBoss: false,
    fireInterval: [3.2, 5.0],
  },
  deadly_nadder: {
    displayName: 'Ölümcül Nadder',
    scale: 0.96,
    maxHp: 380,
    speed: 9.4,
    wingFreq: 9.0,
    canBeTamed: true,
    isBoss: false,
    fireInterval: [2.8, 4.4],
  },
  gronckle: {
    displayName: 'Gronckle',
    scale: 0.96,
    maxHp: 440,
    speed: 6.2,
    wingFreq: 16.5,
    canBeTamed: true,
    isBoss: false,
    fireInterval: [3.6, 5.4],
  },
  zippleback: {
    displayName: 'İki Başlı Zippleback',
    scale: 1.08,
    maxHp: 480,
    speed: 8.2,
    wingFreq: 7.5,
    canBeTamed: true,
    isBoss: false,
    fireInterval: [3.4, 5.0],
  },
  terrible_terror: {
    displayName: 'Korkunç Dehşet',
    scale: 0.45,
    maxHp: 140,
    speed: 11.2,
    wingFreq: 14.5,
    canBeTamed: true,
    isBoss: false,
    fireInterval: [2.5, 4.2],
  },
  night_fury: {
    displayName: 'Dişsiz (Gece Öfkesi)',
    scale: 0.94,
    maxHp: 420,
    speed: 12.0,
    wingFreq: 8.8,
    canBeTamed: false,
    isBoss: false,
    fireInterval: [999, 999],
  },
};

export function isEzgiAdaName(playerName?: string | null): boolean {
  if (!playerName) return false;
  return playerName.trim().toLocaleLowerCase('tr-TR').includes('ezgi');
}

export function isToothlessTrustedName(playerName?: string | null): boolean {
  if (!playerName) return false;
  const lower = playerName.trim().toLocaleLowerCase('tr-TR');
  return lower.includes('ezgi') || lower.includes('baboş') || lower.includes('babos');
}

export const GOOD_DRAGON_SPECIES: DragonSpecies[] = ['gronckle', 'deadly_nadder', 'terrible_terror'];

export function isGoodDragonSpecies(species: DragonSpecies): boolean {
  return species === 'gronckle' || species === 'deadly_nadder' || species === 'terrible_terror';
}

interface DragonMeshParts {
  root: THREE.Group;
  body: THREE.Mesh;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  tailPivot: THREE.Group;
  headLeftPivot?: THREE.Group;
  headRightPivot?: THREE.Group;
  flameAuraGroup?: THREE.Group;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

interface WildDragon {
  id: string;
  name: string;
  species: DragonSpecies;
  isPeaceful: boolean;
  combatPhase: 'swoop' | 'retreat' | 'high_circle' | 'peaceful_roam';
  phaseTimer: number;
  firedInSwoop: boolean;
  scale: number;
  hp: number;
  maxHp: number;
  position: THREE.Vector3;
  yaw: number;
  wingPhase: number;
  fireCooldown: number;
  slowTimer: number;
  stunTimer: number;
  igniteTimer: number;
  isAblaze: boolean;
  orbitAngle: number;
  orbitRadius: number;
  targetHouseIdx: number;
  parts: DragonMeshParts;
}

interface WildToothless {
  position: THREE.Vector3;
  yaw: number;
  wingPhase: number;
  orbitAngle: number;
  trust: number; // 0..100
  fleeCooldown: number;
  parts: DragonMeshParts;
}

interface TamedDragon {
  name: string;
  hp: number;
  maxHp: number;
  happiness: number;
  position: THREE.Vector3;
  yaw: number;
  wingPhase: number;
  attackCooldown: number;
  botWarnCooldown: number;
  parts: DragonMeshParts;
}

interface TamedAllyDragon {
  id: string;
  name: string;
  species: DragonSpecies;
  ownerId: string;
  ownerName: string;
  hp: number;
  maxHp: number;
  position: THREE.Vector3;
  yaw: number;
  wingPhase: number;
  orbitOffset: number;
  attackCooldown: number;
  parts: DragonMeshParts;
}

type ProjectileKind =
  | 'fireball'
  | 'boss_fireball'
  | 'tail_spike'
  | 'lava_ball'
  | 'gas_cloud'
  | 'spark'
  | 'ember_dart'
  | 'ice_arrow'
  | 'stone_arrow'
  | 'iron_spear'
  | 'plasma'
  | 'ally_blast';

interface Projectile {
  kind: ProjectileKind;
  fromFriendly: boolean;
  damage: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  radius: number;
  mesh: THREE.Mesh;
}

// Pooled scratch vectors (Zero per-frame allocations)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();

// Shared procedural geometries for rich anatomical silhouettes (reused across all dragons)
let _coneGeo: THREE.ConeGeometry | null = null;
let _sphereGeo: THREE.SphereGeometry | null = null;
let _cylGeo: THREE.CylinderGeometry | null = null;
function getConeGeo(): THREE.ConeGeometry {
  if (!_coneGeo) _coneGeo = new THREE.ConeGeometry(0.14, 0.55, 6);
  return _coneGeo;
}
function getSphereGeo(): THREE.SphereGeometry {
  if (!_sphereGeo) _sphereGeo = new THREE.SphereGeometry(0.32, 10, 8);
  return _sphereGeo;
}
function getCylGeo(): THREE.CylinderGeometry {
  if (!_cylGeo) _cylGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.7, 7);
  return _cylGeo;
}

const BREAKABLE_EXTERIOR_WALLS = new Set<number>([
  BLOCKS.PLANKS,
  BLOCKS.WHITE_QUARTZ,
  BLOCKS.BRICK,
  BLOCKS.GLASS,
  BLOCKS.COBBLESTONE,
  BLOCKS.FENCE,
  BLOCKS.BIRCH_WOOD,
  BLOCKS.WOOD,
  BLOCKS.LEAVES,
]);

const PROTECTED_INTERIOR_BLOCKS = new Set<number>([
  BLOCKS.DOOR_CLOSED,
  BLOCKS.DOOR_OPEN,
  BLOCKS.CHEST,
  BLOCKS.LOCKED_CHEST,
  BLOCKS.DIAMOND_CHEST,
  BLOCKS.BED,
  BLOCKS.HEART_BED,
  BLOCKS.ROYAL_BED,
  BLOCKS.OVEN,
  BLOCKS.OVEN_ON,
  BLOCKS.FRIDGE,
  BLOCKS.FRIDGE_OPEN,
  BLOCKS.WARDROBE,
  BLOCKS.WARDROBE_OPEN,
  BLOCKS.SIGN,
  BLOCKS.GRAND_PIANO,
  BLOCKS.CINEMA_SCREEN,
  BLOCKS.OBSERVATION_TELESCOPE,
  BLOCKS.GOLDEN_NEST,
  BLOCKS.AQUARIUM,
  BLOCKS.FIREPLACE,
  BLOCKS.BILLIARDS_TABLE,
]);

function buildHttydDragonMesh(
  species: DragonSpecies,
  scale: number,
  isFriendlyOrTamed: boolean
): DragonMeshParts {
  const root = new THREE.Group();
  let headLeftPivot: THREE.Group | undefined;
  let headRightPivot: THREE.Group | undefined;
  let flameAuraGroup: THREE.Group | undefined;

  const paletteMap: Record<
    DragonSpecies,
    { body: string; belly: string; wing: string; eye: string; spike: string; metal?: number; rough?: number }
  > = {
    night_fury: {
      body: '#090d16',
      belly: '#172033',
      wing: '#030712',
      eye: '#22c55e', // Signature Toothless bright emerald green eyes
      spike: '#1e293b',
      metal: 0.22,
      rough: 0.36,
    },
    red_death: {
      body: '#3b0a0a',
      belly: '#7f1d1d',
      wing: '#450a0a',
      eye: '#facc15', // 6 glowing amber-yellow eyes
      spike: '#1c1917',
      metal: 0.28,
      rough: 0.68,
    },
    monstrous_nightmare: {
      body: '#b91c1c',
      belly: '#f97316',
      wing: '#7f1d1d',
      eye: isFriendlyOrTamed ? '#34d399' : '#fef08a',
      spike: '#450a0a',
      metal: 0.14,
      rough: 0.48,
    },
    deadly_nadder: {
      body: '#0284c7',
      belly: '#facc15',
      wing: '#0369a1',
      eye: isFriendlyOrTamed ? '#4ade80' : '#fde047',
      spike: '#eab308',
      metal: 0.18,
      rough: 0.42,
    },
    gronckle: {
      body: '#78350f',
      belly: '#a16207',
      wing: '#57534e',
      eye: isFriendlyOrTamed ? '#4ade80' : '#facc15',
      spike: '#44403c',
      metal: 0.05,
      rough: 0.88,
    },
    zippleback: {
      body: '#15803d',
      belly: '#86efac',
      wing: '#14532d',
      eye: isFriendlyOrTamed ? '#67e8f9' : '#fde047',
      spike: '#052e16',
      metal: 0.12,
      rough: 0.52,
    },
    terrible_terror: {
      body: '#22c55e',
      belly: '#fef08a',
      wing: '#16a34a',
      eye: isFriendlyOrTamed ? '#38bdf8' : '#facc15',
      spike: '#ef4444',
      metal: 0.08,
      rough: 0.46,
    },
  };

  const pal = paletteMap[species];
  const bodyMat = AssetCache.getStandardMat(pal.body, {
    roughness: pal.rough ?? 0.5,
    metalness: pal.metal ?? 0.15,
  });
  const bellyMat = AssetCache.getStandardMat(pal.belly, { roughness: 0.6 });
  const wingMat = AssetCache.getStandardMat(pal.wing, { roughness: 0.55 });
  const spikeMat = AssetCache.getStandardMat(pal.spike, { roughness: 0.42, metalness: 0.15 });
  const eyeMat = AssetCache.getBasicMat(pal.eye);
  const pupilMat = AssetCache.getBasicMat('#020617');

  // --- 1. TORSO (Species-Specific Proportions) ---
  const isGronckle = species === 'gronckle';
  const isRedDeath = species === 'red_death';
  const isNadder = species === 'deadly_nadder';
  const isZippleback = species === 'zippleback';
  const isNightFury = species === 'night_fury';
  const isNightmare = species === 'monstrous_nightmare';

  const bodyW = isGronckle ? 1.25 : isRedDeath ? 1.38 : isNadder ? 0.78 : 0.9;
  const bodyH = isGronckle ? 0.92 : isRedDeath ? 0.96 : isNadder ? 0.64 : 0.58;
  const bodyD = isGronckle ? 1.35 : isRedDeath ? 2.05 : isNadder ? 1.45 : 1.68;

  const body = new THREE.Mesh(AssetCache.getBoxGeo(bodyW, bodyH, bodyD), bodyMat);
  root.add(body);

  const chest = new THREE.Mesh(AssetCache.getBoxGeo(bodyW * 0.78, 0.18, bodyD * 0.82), bellyMat);
  chest.position.set(0, -bodyH * 0.5 - 0.03, 0.04);
  root.add(chest);

  // Species back detail: rocky nodules for Gronckle, spikes/fins for others
  if (isGronckle) {
    const bumpPositions: Array<[number, number, number, number]> = [
      [-0.35, 0.46, -0.3, 0.72],
      [0.32, 0.44, -0.15, 0.68],
      [0, 0.52, 0.15, 0.85],
      [-0.28, 0.45, 0.42, 0.62],
      [0.3, 0.42, 0.35, 0.64],
    ];
    for (const [bx, by, bz, bs] of bumpPositions) {
      const wart = new THREE.Mesh(getSphereGeo(), spikeMat);
      wart.scale.setScalar(bs);
      wart.position.set(bx, by, bz);
      root.add(wart);
    }
  } else {
    const ridgeCount = isRedDeath ? 6 : 4;
    for (let i = 0; i < ridgeCount; i++) {
      const ridge = new THREE.Mesh(
        AssetCache.getBoxGeo(isRedDeath ? 0.18 : 0.11, isRedDeath ? 0.36 : 0.22, 0.2),
        spikeMat
      );
      ridge.position.set(0, bodyH * 0.5 + 0.12, -bodyD * 0.36 + i * (bodyD * 0.22));
      root.add(ridge);
    }
  }

  // --- 2. NECK & HEAD(S) ---
  if (isZippleback) {
    // Twin separate articulated necks & heads for Hideous Zippleback!
    const buildSingleZippleHead = (sideSign: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * 0.28, 0.12, -0.78);

      const neck1 = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.3, 0.85), bodyMat);
      neck1.position.set(sideSign * 0.12, 0.18, -0.4);
      neck1.rotation.set(0.22, -sideSign * 0.24, 0);
      pivot.add(neck1);

      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.36, 0.62), bodyMat);
      head.position.set(sideSign * 0.24, 0.36, -0.95);
      pivot.add(head);

      const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.22, 0.35), bodyMat);
      snout.position.set(sideSign * 0.24, 0.32, -1.32);
      pivot.add(snout);

      const jaw = new THREE.Mesh(AssetCache.getBoxGeo(0.34, 0.11, 0.32), bellyMat);
      jaw.position.set(sideSign * 0.24, 0.19, -1.28);
      pivot.add(jaw);

      // Swept curved horns on each head
      const hornL = new THREE.Mesh(getConeGeo(), spikeMat);
      hornL.scale.set(0.75, 0.9, 0.75);
      hornL.position.set(sideSign * 0.24 - 0.18, 0.58, -0.82);
      hornL.rotation.x = -0.7;
      const hornR = new THREE.Mesh(getConeGeo(), spikeMat);
      hornR.scale.set(0.75, 0.9, 0.75);
      hornR.position.set(sideSign * 0.24 + 0.18, 0.58, -0.82);
      hornR.rotation.x = -0.7;
      pivot.add(hornL, hornR);

      // Eyes
      const eL = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.09, 0.08), eyeMat);
      eL.position.set(sideSign * 0.24 - 0.17, 0.4, -1.24);
      const eR = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.09, 0.08), eyeMat);
      eR.position.set(sideSign * 0.24 + 0.17, 0.4, -1.24);
      pivot.add(eL, eR);

      // Visual indicator: Left head = Gas (lime glow), Right head = Spark (orange glow)
      const tipMat = AssetCache.getBasicMat(sideSign < 0 ? '#4ade80' : '#fb923c');
      const nost = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.06, 0.08), tipMat);
      nost.position.set(sideSign * 0.24, 0.38, -1.5);
      pivot.add(nost);

      return pivot;
    };

    headLeftPivot = buildSingleZippleHead(-1);
    headRightPivot = buildSingleZippleHead(1);
    root.add(headLeftPivot, headRightPivot);
  } else {
    const neckLen = isNightmare ? 0.95 : isGronckle ? 0.38 : 0.68;
    const neck = new THREE.Mesh(
      AssetCache.getBoxGeo(bodyW * 0.48, bodyH * 0.62, neckLen),
      bodyMat
    );
    neck.position.set(0, 0.22, -bodyD * 0.5 - neckLen * 0.38);
    neck.rotation.x = isNightmare ? 0.38 : 0.22;
    root.add(neck);

    const headZ = -bodyD * 0.5 - neckLen * 0.88 - 0.22;
    const headY = isNightmare ? 0.52 : isGronckle ? 0.22 : 0.4;
    const headW = isRedDeath ? 1.05 : isGronckle ? 0.78 : isNightFury ? 0.72 : 0.62;
    const headH = isRedDeath ? 0.68 : isGronckle ? 0.56 : 0.44;
    const headD = isRedDeath ? 0.98 : isGronckle ? 0.66 : 0.72;

    const head = new THREE.Mesh(AssetCache.getBoxGeo(headW, headH, headD), bodyMat);
    head.position.set(0, headY, headZ);
    root.add(head);

    const snout = new THREE.Mesh(
      AssetCache.getBoxGeo(headW * 0.78, headH * 0.55, headD * 0.52),
      bodyMat
    );
    snout.position.set(0, headY - 0.06, headZ - headD * 0.66);
    root.add(snout);

    const jaw = new THREE.Mesh(
      AssetCache.getBoxGeo(headW * 0.72, headH * 0.28, headD * 0.48),
      bellyMat
    );
    jaw.position.set(0, headY - headH * 0.45, headZ - headD * 0.62);
    root.add(jaw);

    if (isNightFury) {
      // Toothless: 4 expressive ear-like head flaps/nubs + wide glowing green eyes
      const earL = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.14, 0.52), bodyMat);
      earL.position.set(-0.36, headY + 0.18, headZ + 0.22);
      earL.rotation.set(0.32, -0.28, 0.34);
      const earR = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.14, 0.52), bodyMat);
      earR.position.set(0.36, headY + 0.18, headZ + 0.22);
      earR.rotation.set(0.32, 0.28, -0.34);
      const nubL = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.11, 0.32), spikeMat);
      nubL.position.set(-0.22, headY + 0.24, headZ + 0.14);
      nubL.rotation.set(0.45, -0.15, 0.2);
      const nubR = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.11, 0.32), spikeMat);
      nubR.position.set(0.22, headY + 0.24, headZ + 0.14);
      nubR.rotation.set(0.45, 0.15, -0.2);
      root.add(earL, earR, nubL, nubR);

      // Bright green eyes + slit pupils
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.14, 0.08), eyeMat);
      eyeL.position.set(-0.24, headY + 0.06, headZ - headD * 0.49);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.14, 0.08), eyeMat);
      eyeR.position.set(0.24, headY + 0.06, headZ - headD * 0.49);
      const pupL = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.11, 0.09), pupilMat);
      pupL.position.set(-0.24, headY + 0.06, headZ - headD * 0.5);
      const pupR = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.11, 0.09), pupilMat);
      pupR.position.set(0.24, headY + 0.06, headZ - headD * 0.5);
      root.add(eyeL, eyeR, pupL, pupR);
    } else if (isRedDeath) {
      // RED DEATH: Massive armored head frill + SIX glowing eyes (3 per side)!
      const frill = new THREE.Mesh(AssetCache.getBoxGeo(1.65, 0.92, 0.24), spikeMat);
      frill.position.set(0, headY + 0.28, headZ + 0.38);
      frill.rotation.x = -0.22;
      root.add(frill);

      // Frill spikes
      for (let s = -2; s <= 2; s++) {
        const sp = new THREE.Mesh(getConeGeo(), spikeMat);
        sp.scale.set(1.2, 1.4, 1.2);
        sp.position.set(s * 0.34, headY + 0.82, headZ + 0.42);
        sp.rotation.x = -0.35;
        root.add(sp);
      }

      // 6 glowing yellow eyes (3 pairs along side of skull)
      for (let pair = 0; pair < 3; pair++) {
        const ey = headY + 0.12 - pair * 0.04;
        const ez = headZ - 0.15 - pair * 0.22;
        const ex = 0.51 - pair * 0.04;
        const eL = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.13, 0.13), eyeMat);
        eL.position.set(-ex, ey, ez);
        const eR = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.13, 0.13), eyeMat);
        eR.position.set(ex, ey, ez);
        root.add(eL, eR);
      }
    } else {
      // Eyes for other species
      const eyeSize = species === 'terrible_terror' ? 0.16 : 0.13;
      const eL = new THREE.Mesh(AssetCache.getBoxGeo(eyeSize, eyeSize * 0.85, 0.08), eyeMat);
      eL.position.set(-headW * 0.34, headY + 0.07, headZ - headD * 0.48);
      const eR = new THREE.Mesh(AssetCache.getBoxGeo(eyeSize, eyeSize * 0.85, 0.08), eyeMat);
      eR.position.set(headW * 0.34, headY + 0.07, headZ - headD * 0.48);
      root.add(eL, eR);

      if (isNadder) {
        // Deadly Nadder: Curved nasal horn + yellow crown spikes!
        const nasalHorn = new THREE.Mesh(getConeGeo(), spikeMat);
        nasalHorn.scale.set(0.75, 1.15, 0.75);
        nasalHorn.position.set(0, headY + 0.28, headZ - headD * 0.62);
        nasalHorn.rotation.x = 0.28;
        root.add(nasalHorn);
        for (let c = -2; c <= 2; c++) {
          const crown = new THREE.Mesh(getConeGeo(), spikeMat);
          crown.scale.set(0.6, 1.0, 0.6);
          crown.position.set(c * 0.14, headY + 0.36, headZ + 0.28);
          crown.rotation.x = -0.6;
          root.add(crown);
        }
      } else if (isNightmare) {
        // Monstrous Nightmare: Long swept horns + nasal horn
        const hL = new THREE.Mesh(getConeGeo(), spikeMat);
        hL.scale.set(0.85, 1.65, 0.85);
        hL.position.set(-0.24, headY + 0.44, headZ + 0.32);
        hL.rotation.x = -0.95;
        const hR = new THREE.Mesh(getConeGeo(), spikeMat);
        hR.scale.set(0.85, 1.65, 0.85);
        hR.position.set(0.24, headY + 0.44, headZ + 0.32);
        hR.rotation.x = -0.95;
        root.add(hL, hR);
      } else if (isGronckle) {
        // Gronckle tusks + stubby horns
        const tL = new THREE.Mesh(getConeGeo(), AssetCache.getBasicMat('#fef3c7'));
        tL.scale.set(0.55, 0.65, 0.55);
        tL.position.set(-0.22, headY - 0.1, headZ - headD * 0.82);
        const tR = new THREE.Mesh(getConeGeo(), AssetCache.getBasicMat('#fef3c7'));
        tR.scale.set(0.55, 0.65, 0.55);
        tR.position.set(0.22, headY - 0.1, headZ - headD * 0.82);
        root.add(tL, tR);
      }
    }
  }

  // --- 3. SADDLE FOR TAMED TOOTHLESS ---
  if (isNightFury && isFriendlyOrTamed) {
    const saddleMat = AssetCache.getStandardMat('#b91c1c', { roughness: 0.45 });
    const strapMat = AssetCache.getStandardMat('#451a03', { roughness: 0.6 });
    const saddle = new THREE.Mesh(AssetCache.getBoxGeo(0.96, 0.14, 0.68), saddleMat);
    saddle.position.set(0, 0.33, -0.05);
    const buckle = new THREE.Mesh(AssetCache.getBoxGeo(0.98, 0.18, 0.12), strapMat);
    buckle.position.set(0, 0.18, -0.18);
    root.add(saddle, buckle);
  }

  // --- 4. MONSTROUS NIGHTMARE SELF-IGNITING FLAME AURA ---
  if (isNightmare) {
    flameAuraGroup = new THREE.Group();
    const flameMat = AssetCache.getBasicMat('#fb923c', {
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameCoreMat = AssetCache.getBasicMat('#fde047', {
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fTorso = new THREE.Mesh(AssetCache.getBoxGeo(1.18, 0.88, 1.95), flameMat);
    const fBack = new THREE.Mesh(AssetCache.getBoxGeo(0.55, 0.58, 1.55), flameCoreMat);
    fBack.position.set(0, 0.42, 0);
    flameAuraGroup.add(fTorso, fBack);
    flameAuraGroup.visible = false;
    root.add(flameAuraGroup);
  }

  // --- 5. LEGS (Nadder is bipedal raptor-like; others 4 tucked legs) ---
  if (isNadder) {
    const legGeo = AssetCache.getBoxGeo(0.24, 0.54, 0.28);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.34, -0.46, 0.28);
    const legR = new THREE.Mesh(legGeo, bodyMat);
    legR.position.set(0.34, -0.46, 0.28);
    root.add(legL, legR);
  } else {
    const legGeo = AssetCache.getBoxGeo(isGronckle ? 0.28 : 0.21, 0.4, 0.24);
    const legPositions: Array<[number, number, number]> = [
      [-bodyW * 0.4, -bodyH * 0.65, -bodyD * 0.28],
      [bodyW * 0.4, -bodyH * 0.65, -bodyD * 0.28],
      [-bodyW * 0.4, -bodyH * 0.65, bodyD * 0.3],
      [bodyW * 0.4, -bodyH * 0.65, bodyD * 0.3],
    ];
    for (const [lx, ly, lz] of legPositions) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, ly, lz);
      root.add(leg);
    }
  }

  // --- 6. ARTICULATED WINGS (Size varies: tiny fast wings for Gronckle, huge wings for Red Death / Night Fury) ---
  const wingSpan = isGronckle ? 0.92 : isRedDeath ? 2.45 : isNightFury ? 1.95 : 1.72;
  const wingChord = isGronckle ? 0.56 : isRedDeath ? 1.45 : 1.05;

  const buildWingPivot = (side: -1 | 1): THREE.Group => {
    const wp = new THREE.Group();
    wp.position.set(side * (bodyW * 0.48), 0.16, -0.14);
    const bone = new THREE.Mesh(AssetCache.getBoxGeo(wingSpan, 0.1, 0.16), bodyMat);
    bone.position.set(side * (wingSpan * 0.5), 0, -0.14);
    const membrane = new THREE.Mesh(AssetCache.getBoxGeo(wingSpan * 0.96, 0.045, wingChord), wingMat);
    membrane.position.set(side * (wingSpan * 0.5), -0.02, 0.28);
    const tip = new THREE.Mesh(
      AssetCache.getBoxGeo(wingSpan * 0.42, 0.045, wingChord * 0.68),
      isNadder ? spikeMat : wingMat
    );
    tip.position.set(side * (wingSpan * 1.08), 0.04, 0.22);
    tip.rotation.y = -side * 0.25;
    wp.add(bone, membrane, tip);
    return wp;
  };

  const leftWingPivot = buildWingPivot(-1);
  const rightWingPivot = buildWingPivot(1);
  root.add(leftWingPivot, rightWingPivot);

  // --- 7. ARTICULATED TAIL (Signature Tail Features!) ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.02, bodyD * 0.48);

  const tailSeg1 = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.26, 0.96), bodyMat);
  tailSeg1.position.set(0, 0, 0.45);
  const tailSeg2 = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.18, 0.88), bodyMat);
  tailSeg2.position.set(0, -0.02, 1.25);
  tailPivot.add(tailSeg1, tailSeg2);

  if (isNightFury) {
    // Toothless: LEFT tail fin is his iconic RED PROSTHETIC FIN (#dc2626)! Right is black!
    const redProstheticMat = AssetCache.getStandardMat('#dc2626', { roughness: 0.35, metalness: 0.15 });
    const prostheticFinL = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.045, 0.46), redProstheticMat);
    prostheticFinL.position.set(-0.26, 0.02, 1.58);
    prostheticFinL.rotation.y = 0.34;
    const emblemStripe = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.055, 0.14), AssetCache.getBasicMat('#f8fafc'));
    emblemStripe.position.set(-0.26, 0.025, 1.58);
    emblemStripe.rotation.y = 0.34;
    const naturalFinR = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.045, 0.46), wingMat);
    naturalFinR.position.set(0.26, 0.02, 1.58);
    naturalFinR.rotation.y = -0.34;
    tailPivot.add(prostheticFinL, emblemStripe, naturalFinR);
  } else if (isRedDeath || isGronckle) {
    // Spiked Mace / Club Tail!
    const club = new THREE.Mesh(getSphereGeo(), spikeMat);
    club.scale.set(isRedDeath ? 1.55 : 1.15, isRedDeath ? 1.55 : 1.15, isRedDeath ? 1.75 : 1.25);
    club.position.set(0, 0, 1.72);
    tailPivot.add(club);
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2;
      const sp = new THREE.Mesh(getConeGeo(), spikeMat);
      sp.scale.set(0.9, 1.1, 0.9);
      sp.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, 1.72);
      sp.rotation.z = ang - Math.PI / 2;
      tailPivot.add(sp);
    }
  } else if (isNadder) {
    // Fanned bristling tail spikes!
    for (let s = -2; s <= 2; s++) {
      const sp = new THREE.Mesh(getConeGeo(), spikeMat);
      sp.scale.set(0.6, 1.0, 0.6);
      sp.position.set(s * 0.14, 0.12, 1.55);
      sp.rotation.set(-1.1, s * 0.25, 0);
      tailPivot.add(sp);
    }
  } else {
    const finL = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.04, 0.38), wingMat);
    finL.position.set(-0.2, 0.02, 1.55);
    finL.rotation.y = 0.35;
    const finR = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.04, 0.38), wingMat);
    finR.position.set(0.2, 0.02, 1.55);
    finR.rotation.y = -0.35;
    tailPivot.add(finL, finR);
  }
  root.add(tailPivot);

  // --- 8. OVERHEAD HP BAR ---
  const hpBarBg = new THREE.Mesh(
    AssetCache.getBoxGeo(1.6, 0.15, 0.06),
    AssetCache.getBasicMat('#0f172a')
  );
  hpBarBg.position.set(0, bodyH * 0.5 + 0.92, -0.3);
  const hpBarFill = new THREE.Mesh(
    AssetCache.getBoxGeo(1.52, 0.1, 0.08),
    AssetCache.getBasicMat(isFriendlyOrTamed ? '#34d399' : isRedDeath ? '#dc2626' : '#f43f5e')
  );
  hpBarFill.position.set(0, bodyH * 0.5 + 0.92, -0.29);
  hpBarBg.visible = !isFriendlyOrTamed;
  hpBarFill.visible = !isFriendlyOrTamed;
  root.add(hpBarBg, hpBarFill);

  root.scale.setScalar(scale);
  return {
    root,
    body,
    leftWingPivot,
    rightWingPivot,
    tailPivot,
    headLeftPivot,
    headRightPivot,
    flameAuraGroup,
    hpBarBg,
    hpBarFill,
  };
}

function disposeDragonParts(scene: THREE.Scene, parts: DragonMeshParts): void {
  scene.remove(parts.root);
}

export class DragonSystem {
  private scene: THREE.Scene;
  private roomId: string;

  public wildDragons: WildDragon[] = [];
  public wildToothless: WildToothless | null = null;
  public tamedDragon: TamedDragon | null = null;
  public tamedAllies: TamedAllyDragon[] = [];
  public mountedDragon = false;
  public supersonicActive = false;
  public lastRaidMonth = -1;

  private rareToothlessCheckTimer = 3.5;
  private naturalRaidTimer = 48;
  private peacefulSpawnTimer = 2.5;
  private toothlessRetreatToastCooldown = 0;
  private projectiles: Projectile[] = [];
  private lightningMesh: THREE.Mesh;
  private lightningMat: THREE.MeshBasicMaterial;
  private lightningTimer = 0;

  private houseDamageCounters = new Map<number, number>();
  private dragonSeq = 0;

  // Reusable projectile geometries & materials
  private fireballGeo = new THREE.SphereGeometry(0.32, 8, 8);
  private bossFireballGeo = new THREE.SphereGeometry(0.68, 10, 10);
  private lavaGeo = new THREE.DodecahedronGeometry(0.36, 0);
  private spikeGeo = new THREE.ConeGeometry(0.11, 0.65, 5);
  private gasGeo = new THREE.SphereGeometry(0.62, 8, 8);
  private sparkGeo = new THREE.OctahedronGeometry(0.2, 0);
  private iceGeo = new THREE.OctahedronGeometry(0.24, 0);
  private stoneArrowGeo = new THREE.ConeGeometry(0.09, 0.55, 5);
  private spearGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.05, 6);
  private plasmaGeo = new THREE.SphereGeometry(0.32, 10, 8);

  private fireballMat = new THREE.MeshBasicMaterial({ color: '#f97316' });
  private bossFireMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  private lavaMat = new THREE.MeshBasicMaterial({ color: '#ea580c' });
  private spikeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  private gasMat = new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.55 });
  private sparkMat = new THREE.MeshBasicMaterial({ color: '#fb923c' });
  private iceMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  private stoneArrowMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1' });
  private spearMat = new THREE.MeshBasicMaterial({ color: '#b45309' });
  private plasmaMat = new THREE.MeshBasicMaterial({ color: '#a855f7' });
  private allyBlastMat = new THREE.MeshBasicMaterial({ color: '#34d399' });

  constructor(scene: THREE.Scene, roomId: string) {
    this.scene = scene;
    this.roomId = roomId;

    this.lightningMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.9,
    });
    this.lightningMesh = new THREE.Mesh(getCylGeo(), this.lightningMat);
    this.lightningMesh.scale.set(1.5, 52, 1.5);
    this.lightningMesh.visible = false;
    this.scene.add(this.lightningMesh);

    this.loadPersistence(roomId);
  }

  public setRoomId(roomId: string): void {
    if (this.roomId === roomId) return;
    this.clearWildRaid();
    this._clearWildToothless();
    this.dismount(true);
    if (this.tamedDragon) {
      disposeDragonParts(this.scene, this.tamedDragon.parts);
      this.tamedDragon = null;
    }
    this._clearTamedAllies();
    this.roomId = roomId;
    this.loadPersistence(roomId);
  }

  public loadPersistence(roomId: string): void {
    this.lastRaidMonth = -1;
    if (typeof window === 'undefined') return;
    try {
      const mRaw = localStorage.getItem(`voxel_dragon_month_${roomId}`);
      if (mRaw !== null) {
        const parsed = Number(mRaw);
        if (Number.isFinite(parsed)) this.lastRaidMonth = parsed;
      }
      const tRaw = localStorage.getItem(`voxel_tamed_dragon_${roomId}`);
      if (tRaw) {
        const parsed = JSON.parse(tRaw) as { name?: string; hp?: number; happiness?: number };
        if (parsed && typeof parsed.name === 'string') {
          this._spawnTamedDragon(
            parsed.name,
            typeof parsed.hp === 'number' ? parsed.hp : 100,
            typeof parsed.happiness === 'number' ? parsed.happiness : 90,
            -16,
            24,
            5
          );
        }
      }
      const aRaw = localStorage.getItem(`voxel_dragon_allies_${roomId}`);
      if (aRaw) {
        const parsedAllies = JSON.parse(aRaw) as Array<{
          species?: DragonSpecies;
          name?: string;
          ownerId?: string;
          ownerName?: string;
          hp?: number;
        }>;
        if (Array.isArray(parsedAllies)) {
          for (const a of parsedAllies.slice(0, 6)) {
            if (a.species && DRAGON_SPECIES_META[a.species]) {
              this._spawnTamedAlly(
                a.species,
                -14 + Math.random() * 6,
                23,
                8 + Math.random() * 6,
                a.ownerId || 'player',
                a.ownerName || 'Oyuncu',
                false
              );
            }
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  private _savePersistence(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(`voxel_dragon_month_${this.roomId}`, String(this.lastRaidMonth));
      if (this.tamedDragon) {
        localStorage.setItem(
          `voxel_tamed_dragon_${this.roomId}`,
          JSON.stringify({
            name: this.tamedDragon.name,
            hp: Math.round(this.tamedDragon.hp),
            happiness: Math.round(this.tamedDragon.happiness),
          })
        );
      } else {
        localStorage.removeItem(`voxel_tamed_dragon_${this.roomId}`);
      }
      localStorage.setItem(
        `voxel_dragon_allies_${this.roomId}`,
        JSON.stringify(
          this.tamedAllies.map((a) => ({
            species: a.species,
            name: a.name,
            ownerId: a.ownerId,
            ownerName: a.ownerName,
            hp: Math.round(a.hp),
          }))
        )
      );
    } catch {
      // ignore
    }
  }

  private _spawnTamedDragon(
    name: string,
    hp: number,
    happiness: number,
    x: number,
    y: number,
    z: number
  ): void {
    if (this.tamedDragon) {
      disposeDragonParts(this.scene, this.tamedDragon.parts);
    }
    const parts = buildHttydDragonMesh('night_fury', DRAGON_SPECIES_META.night_fury.scale, true);
    parts.root.position.set(x, y, z);
    this.scene.add(parts.root);
    this.tamedDragon = {
      name,
      hp: Math.max(20, Math.min(100, hp)),
      maxHp: 100,
      happiness: Math.max(10, Math.min(100, happiness)),
      position: new THREE.Vector3(x, y, z),
      yaw: 0,
      wingPhase: 0,
      attackCooldown: 0,
      botWarnCooldown: 0,
      parts,
    };
  }

  private _spawnTamedAlly(
    species: DragonSpecies,
    x: number,
    y: number,
    z: number,
    ownerId = 'player',
    ownerName = 'Oyuncu',
    saveNow = true
  ): TamedAllyDragon {
    if (this.tamedAllies.length >= 6) {
      const oldest = this.tamedAllies.shift()!;
      disposeDragonParts(this.scene, oldest.parts);
    }
    this.dragonSeq += 1;
    const cfg = DRAGON_SPECIES_META[species];
    const parts = buildHttydDragonMesh(species, cfg.scale * 0.78, true);
    parts.root.position.set(x, y, z);
    this.scene.add(parts.root);
    const ally: TamedAllyDragon = {
      id: `ally-dragon-${this.dragonSeq}`,
      name: `${ownerName} · ${cfg.displayName}`,
      species,
      ownerId,
      ownerName,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      position: new THREE.Vector3(x, y, z),
      yaw: 0,
      wingPhase: Math.random() * Math.PI * 2,
      orbitOffset: this.tamedAllies.length * 1.4 + 0.8,
      attackCooldown: 0.8,
      parts,
    };
    this.tamedAllies.push(ally);
    if (saveNow) this._savePersistence();
    return ally;
  }

  private _clearTamedAllies(): void {
    for (const a of this.tamedAllies) {
      disposeDragonParts(this.scene, a.parts);
    }
    this.tamedAllies = [];
  }

  private _clearWildToothless(): void {
    if (this.wildToothless) {
      disposeDragonParts(this.scene, this.wildToothless.parts);
      this.wildToothless = null;
    }
  }

  public exportSnapshot(): {
    name: string;
    hp: number;
    happiness: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    lastRaidMonth: number;
  } | null {
    if (!this.tamedDragon) return null;
    return {
      name: this.tamedDragon.name,
      hp: Math.round(this.tamedDragon.hp),
      happiness: Math.round(this.tamedDragon.happiness),
      x: Number(this.tamedDragon.position.x.toFixed(2)),
      y: Number(this.tamedDragon.position.y.toFixed(2)),
      z: Number(this.tamedDragon.position.z.toFixed(2)),
      yaw: Number(this.tamedDragon.yaw.toFixed(3)),
      lastRaidMonth: this.lastRaidMonth,
    };
  }

  public importSnapshot(
    data: {
      name: string;
      hp: number;
      happiness: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
      lastRaidMonth: number;
    } | null
  ): void {
    this.clearWildRaid();
    this._clearWildToothless();
    this.dismount(true);
    if (!data) {
      if (this.tamedDragon) {
        disposeDragonParts(this.scene, this.tamedDragon.parts);
        this.tamedDragon = null;
      }
      this._savePersistence();
      return;
    }
    this.lastRaidMonth = typeof data.lastRaidMonth === 'number' ? data.lastRaidMonth : this.lastRaidMonth;
    this._spawnTamedDragon(
      data.name,
      typeof data.hp === 'number' ? data.hp : 100,
      typeof data.happiness === 'number' ? data.happiness : 90,
      typeof data.x === 'number' ? data.x : -16,
      typeof data.y === 'number' ? data.y : 24,
      typeof data.z === 'number' ? data.z : 5
    );
    if (this.tamedDragon && typeof data.yaw === 'number') {
      this.tamedDragon.yaw = data.yaw;
      this.tamedDragon.parts.root.rotation.y = data.yaw;
    }
    this._savePersistence();
  }

  public checkNaturalCyclicRaid(
    dt: number,
    totalGameDays: number,
    playerPos: THREE.Vector3,
    sound: SoundEngine,
    callbacks: DragonSystemCallbacks
  ): void {
    const activeHostiles = this.wildDragons.filter((d) => !d.isPeaceful).length;
    if (activeHostiles > 0) return;

    this.naturalRaidTimer -= dt;
    const monthIndex = totalGameDays > 0 ? Math.floor(totalGameDays / 30) : 0;
    const monthlyDue = monthIndex >= 1 && monthIndex > this.lastRaidMonth;

    if (monthlyDue || this.naturalRaidTimer <= 0) {
      if (monthlyDue) {
        this.lastRaidMonth = monthIndex;
        this._savePersistence();
      }
      this.naturalRaidTimer = 155 + Math.random() * 55;
      this.triggerRaid(playerPos, sound, callbacks, 'Gökyüzü Ejderha Saldırısı', false);
    }
  }

  public triggerRaid(
    playerPos: THREE.Vector3,
    sound: SoundEngine,
    callbacks: DragonSystemCallbacks,
    reasonLabel = 'Gökyüzü Ejderha Saldırısı',
    forceIncludeRedDeath = false
  ): boolean {
    const existingHostiles = this.wildDragons.filter((d) => !d.isPeaceful).length;
    if (existingHostiles >= 2) {
      return false;
    }

    this.houseDamageCounters.clear();

    const spawnRedDeath = forceIncludeRedDeath || Math.random() < 0.16;
    const raiderCount = spawnRedDeath ? 1 : Math.random() < 0.45 ? 1 : 2;
    const hostilePool: DragonSpecies[] = ['monstrous_nightmare', 'zippleback'];

    if (spawnRedDeath) {
      this._spawnWildRaider('red_death', playerPos, Math.random() * Math.PI * 2, false);
    } else {
      const slotsLeft = Math.min(raiderCount, 2 - existingHostiles);
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < slotsLeft; i++) {
        const sp = hostilePool[i % hostilePool.length];
        this._spawnWildRaider(sp, playerPos, baseAngle + i * 2.5, false);
      }
    }

    sound.playDragonRoar(false);
    const bossTxt = spawnRedDeath
      ? ' Dev Patron Kızıl Ölüm gökyüzünden tek seferlik dalışa geçiyor!'
      : ` ${raiderCount} saldırgan ejderha vur-kaç dalışına geliyor! (Tek ateş sonrası yüksek gökyüzünde 15-20 sn tur atarlar.)`;
    const msg = `🐉 ${reasonLabel}!${bossTxt}`;
    callbacks.onToast(msg);
    callbacks.onSystemChat(msg);
    return true;
  }

  private _spawnPeacefulRoamer(species: DragonSpecies, world: World): void {
    this.dragonSeq += 1;
    const cfg = DRAGON_SPECIES_META[species];
    const ang = Math.random() * Math.PI * 2;
    const radius = 16 + Math.random() * 12;
    // Patrol around open village meadow & valley near Ezgi's house / central village
    const centerX = 0;
    const centerZ = 14;
    const ox = centerX + Math.cos(ang) * radius;
    const oz = centerZ + Math.sin(ang) * radius;
    const surfY = world.findSurfaceY(ox, oz);
    const oy = Math.max(SEA_LEVEL + 3.2, surfY + 3.0);

    const parts = buildHttydDragonMesh(species, cfg.scale, true);
    parts.root.position.set(ox, oy, oz);
    this.scene.add(parts.root);

    this.wildDragons.push({
      id: `peaceful-dragon-${this.dragonSeq}`,
      name: cfg.displayName,
      species,
      isPeaceful: true,
      combatPhase: 'peaceful_roam',
      phaseTimer: 0,
      firedInSwoop: false,
      scale: cfg.scale,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      position: new THREE.Vector3(ox, oy, oz),
      yaw: ang,
      wingPhase: Math.random() * Math.PI * 2,
      fireCooldown: 999,
      slowTimer: 0,
      stunTimer: 0,
      igniteTimer: 0,
      isAblaze: false,
      orbitAngle: ang,
      orbitRadius: radius,
      targetHouseIdx: 0,
      parts,
    });
  }

  private _spawnWildRaider(
    species: DragonSpecies,
    playerPos: THREE.Vector3,
    angle: number,
    isPeaceful = false
  ): void {
    this.dragonSeq += 1;
    const cfg = DRAGON_SPECIES_META[species];
    const radius = species === 'red_death' ? 38 : 34;
    const ox = playerPos.x + Math.cos(angle) * radius;
    const oz = playerPos.z + Math.sin(angle) * radius;
    const oy = Math.max(SEA_LEVEL + (species === 'red_death' ? 28 : 26), playerPos.y + 18);

    const parts = buildHttydDragonMesh(species, cfg.scale, isPeaceful);
    parts.root.position.set(ox, oy, oz);
    this.scene.add(parts.root);

    this.wildDragons.push({
      id: `wild-dragon-${this.dragonSeq}`,
      name: cfg.displayName,
      species,
      isPeaceful,
      combatPhase: isPeaceful ? 'peaceful_roam' : 'swoop',
      phaseTimer: isPeaceful ? 0 : 12,
      firedInSwoop: false,
      scale: cfg.scale,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      position: new THREE.Vector3(ox, oy, oz),
      yaw: angle,
      wingPhase: Math.random() * Math.PI * 2,
      fireCooldown: 2.5,
      slowTimer: 0,
      stunTimer: 0,
      igniteTimer: species === 'monstrous_nightmare' ? 2.5 : 0,
      isAblaze: false,
      orbitAngle: angle,
      orbitRadius: species === 'red_death' ? 24 : 18,
      targetHouseIdx: Math.floor(Math.random() * 2),
      parts,
    });
  }

  public spawnWildToothlessAtTwilight(
    _playerPos: THREE.Vector3,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks,
    world?: World
  ): boolean {
    if (this.tamedDragon || this.wildToothless) return false;

    // Always place wild Dişsiz on the open hill/valley right beside Ezgi Ada's house (-10, 26)
    const valleyX = -10;
    const valleyZ = 26;
    const ang = Math.random() * Math.PI * 2;
    const ox = valleyX + Math.cos(ang) * 7;
    const oz = valleyZ + Math.sin(ang) * 7;
    const surfY = world ? world.findSurfaceY(ox, oz) : SEA_LEVEL + 2;
    const oy = Math.max(SEA_LEVEL + 3.5, surfY + 2.6);
    const parts = buildHttydDragonMesh('night_fury', DRAGON_SPECIES_META.night_fury.scale, false);
    parts.root.position.set(ox, oy, oz);
    this.scene.add(parts.root);

    this.wildToothless = {
      position: new THREE.Vector3(ox, oy, oz),
      yaw: 0,
      wingPhase: ang,
      orbitAngle: ang,
      trust: 0,
      fleeCooldown: 0,
      parts,
    };

    sound.playDiscovery();
    particles.emitBurst(ox, oy, oz, '#a855f7', 16);
    const msg =
      "🖤✨ GECE ÖFKESİ DİŞSİZ GÖRÜLDÜ! Ezgi Ada'nın evinin yanındaki açık vadide süzülüyor! (Ezgi Ada veya Baboş Taze Balık ile evcilleştirebilir!)";
    callbacks.onToast(msg);
    callbacks.onSystemChat(msg);
    return true;
  }

  public callTamedToothless(
    playerPos: THREE.Vector3,
    playerName: string,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!isToothlessTrustedName(playerName) || !this.tamedDragon) {
      return false;
    }
    this.tamedDragon.position.set(playerPos.x + 2.2, Math.max(SEA_LEVEL + 2.5, playerPos.y + 1.8), playerPos.z + 2.2);
    sound.playDragonRoar(true);
    particles.emitHearts(
      this.tamedDragon.position.x,
      this.tamedDragon.position.y + 0.8,
      this.tamedDragon.position.z,
      12
    );
    callbacks.onToast('🖤 Dişsiz çağrını duydu ve yanına süzüldü!');
    return true;
  }

  public interactWildToothless(
    playerPos: THREE.Vector3,
    playerName: string,
    heldBlockId: number,
    playerHorizSpeed: number,
    consumeFreshFish: () => boolean,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!this.wildToothless) {
      return false;
    }

    const wt = this.wildToothless;
    if (!isToothlessTrustedName(playerName)) {
      sound.playToolBlocked();
      _v1.copy(wt.position).sub(playerPos).setY(0).normalize();
      wt.position.addScaledVector(_v1, 7.5);
      wt.position.y += 2.2;
      callbacks.onToast(
        '🖤 Dişsiz yalnızca Ezgi Ada ve Baboş’a güvenir! Başkası yaklaşınca geri çekildi.'
      );
      return false;
    }

    const dist = wt.position.distanceTo(playerPos);
    if (dist > 10.5) {
      callbacks.onToast(`🖤 Dişsiz'e biraz daha yaklaş! (${Math.round(dist)}m)`);
      return false;
    }

    if (isWeaponBlockId(heldBlockId)) {
      sound.playToolBlocked();
      callbacks.onToast('🖤 Elinde silah varken Dişsiz ürküyor! Silahını bırak ve eline Taze Balık al.');
      return false;
    }

    if (playerHorizSpeed > 7.5) {
      sound.playToolBlocked();
      callbacks.onToast('🖤 Çok hızlı hareket ediyorsun! Biraz yavaşlayıp elinde Taze Balık ile uzat.');
      return false;
    }

    if (heldBlockId !== BLOCKS.RAW_FISH) {
      callbacks.onToast('🐟 Eline Taze Balık al ve Dişsiz’e uzat!');
      return false;
    }

    if (!consumeFreshFish()) {
      callbacks.onToast('🐟 Çantanda Taze Balık kalmadı!');
      return false;
    }

    // Trusted player (Ezgi Ada or Baboş) feeds Taze Balık -> Toothless is tamed!
    const tx = wt.position.x;
    const ty = Math.max(SEA_LEVEL + 2.5, wt.position.y);
    const tz = wt.position.z;
    this._clearWildToothless();
    this._spawnTamedDragon('Dişsiz', 100, 100, tx, ty, tz);
    this._savePersistence();

    sound.playDragonTamed();
    particles.emitHearts(tx, ty + 0.8, tz, 24);
    particles.emitBurst(tx, ty + 0.5, tz, '#a855f7', 18);
    callbacks.onCatchSuccess();
    const who = playerName?.trim() || 'Ezgi Ada';
    const msg = `🐟🤚🖤 DİŞSİZ EVCİLLEŞTİ! ${who} Taze Balık verdi ve Dişsiz sadık dostu oldu! Sağ üstteki 'Dişsiz'i Çağır' simgesi açıldı!`;
    callbacks.onToast(msg);
    callbacks.onSystemChat(msg);
    return true;
  }

  public attemptTameWeakDragon(
    playerPos: THREE.Vector3,
    playerName: string,
    heldBlockId: number,
    consumeFreshFish: () => boolean,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks,
    targetDragonId?: string
  ): boolean {
    if (this.wildDragons.length === 0) return false;

    let target: WildDragon | null = null;
    let bestDist = 14.5;
    for (const d of this.wildDragons) {
      if (targetDragonId && d.id !== targetDragonId) continue;
      const dist = d.position.distanceTo(playerPos);
      if (dist <= bestDist) {
        bestDist = dist;
        target = d;
      }
    }

    if (!target) {
      callbacks.onToast('🐟 Zayıflamış ejderhaya biraz daha yaklaş!');
      return false;
    }

    const cfg = DRAGON_SPECIES_META[target.species];
    if (!cfg.canBeTamed) {
      sound.playToolBlocked();
      callbacks.onToast(`🔥 ${target.name} dev bir patrondur, evcilleştirilemez!`);
      return false;
    }

    if (!target.isPeaceful && target.hp / target.maxHp >= 0.15) {
      callbacks.onToast(
        `⚔️ ${target.name} henüz çok güçlü (%${Math.round((target.hp / target.maxHp) * 100)} Can)! Canını %15 altına indirip Taze Balık ver!`
      );
      return false;
    }

    if (heldBlockId !== BLOCKS.RAW_FISH) {
      callbacks.onToast('🐟 Ejderhayı eğitmek için eline Taze Balık al!');
      return false;
    }

    if (!consumeFreshFish()) {
      callbacks.onToast('🐟 Taze Balık kalmadı!');
      return false;
    }

    particles.emitBurst(target.position.x, target.position.y + 0.5, target.position.z, '#38bdf8', 10);

    // 45% easy chance for peaceful good dragons (Gronckle, Deadly Nadder, Terrible Terror); 8% for weakened raiders
    const chance = target.isPeaceful ? 0.45 : 0.08;
    const pctLabel = target.isPeaceful ? '%45' : '%8';
    if (Math.random() < chance) {
      const idx = this.wildDragons.indexOf(target);
      if (idx >= 0) this.wildDragons.splice(idx, 1);
      const sx = target.position.x;
      const sy = Math.max(SEA_LEVEL + 3, target.position.y);
      const sz = target.position.z;
      const species = target.species;
      const wildName = target.name;
      disposeDragonParts(this.scene, target.parts);

      const owner = playerName?.trim() || 'Oyuncu';
      const ally = this._spawnTamedAlly(species, sx, sy, sz, 'player', owner, true);
      sound.playDragonTamed();
      particles.emitHearts(sx, sy + 0.6, sz, 18);
      callbacks.onCatchSuccess();
      const msg = `🐟💚 HARİKA (${pctLabel})! ${owner}, Taze Balık ile iyi kalpli ${wildName} ejderhasını evcilleştirdi! (${ally.name} artık dostun!)`;
      callbacks.onToast(msg);
      callbacks.onSystemChat(msg);
      return true;
    }

    sound.playSwordSwing();
    callbacks.onToast(
      `🐟 ${target.name} Taze Balığı sevdi ama henüz ikna olmadı (${pctLabel} şans) — tekrar dene!`
    );
    return false;
  }

  public attemptBotTameWeakDragon(
    botId: string,
    botName: string,
    dragonId: string,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    const target = this.wildDragons.find((d) => d.id === dragonId);
    if (!target) return false;
    const cfg = DRAGON_SPECIES_META[target.species];
    if (!cfg.canBeTamed || target.hp <= 0) return false;
    if (!target.isPeaceful && target.hp / target.maxHp >= 0.15) return false;

    const chance = target.isPeaceful ? 0.45 : 0.08;
    const pctLabel = target.isPeaceful ? '%45' : '%8';
    if (Math.random() < chance) {
      const idx = this.wildDragons.indexOf(target);
      if (idx >= 0) this.wildDragons.splice(idx, 1);
      const sx = target.position.x;
      const sy = Math.max(SEA_LEVEL + 3, target.position.y);
      const sz = target.position.z;
      const species = target.species;
      const wildName = target.name;
      disposeDragonParts(this.scene, target.parts);

      const ally = this._spawnTamedAlly(species, sx, sy, sz, botId, botName, true);
      sound.playDragonTamed();
      particles.emitHearts(sx, sy + 0.6, sz, 16);
      const msg = `🐟🐉 ${botName}, ${wildName} ejderhasına Taze Balık verdi ve ${pctLabel} şansla evcilleştirdi! (${ally.name})`;
      callbacks.onToast(msg);
      callbacks.onSystemChat(msg);
      return true;
    }
    return false;
  }

  public findLookedAtWildDragon(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDist = 8.5
  ): { dragon: WildDragon; distance: number } | null {
    let best: WildDragon | null = null;
    let bestDist = maxDist;
    for (const d of this.wildDragons) {
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > bestDist || dist < 0.2) continue;
      _v1.divideScalar(dist);
      if (_v1.dot(lookDir) > 0.72) {
        bestDist = dist;
        best = d;
      }
    }
    return best ? { dragon: best, distance: bestDist } : null;
  }

  public strikeWildDragon(
    dragon: WildDragon,
    damage: number,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): void {
    sound.playSwordSwing();
    particles.emitBurst(dragon.position.x, dragon.position.y, dragon.position.z, '#fb923c', 12);
    this._damageWildDragon(dragon, damage, sound, particles, callbacks);
  }

  public clearWildRaid(): void {
    for (const d of this.wildDragons) {
      disposeDragonParts(this.scene, d.parts);
    }
    this.wildDragons = [];
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.scene.remove(this.projectiles[i].mesh);
      this.projectiles.splice(i, 1);
    }
  }

  public fireIceArrow(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (this.wildDragons.length === 0) {
      sound.playIceArrow();
      particles.emitBurst(
        origin.x + lookDir.x * 2,
        origin.y + lookDir.y * 2,
        origin.z + lookDir.z * 2,
        '#38bdf8',
        8
      );
      callbacks.onToast('❄️ Buz Oku fırlatıldı! (Ejderha saldırısı yok)');
      return true;
    }

    let bestDragon: WildDragon | null = null;
    let bestScore = -1;
    for (const d of this.wildDragons) {
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > 64 || dist < 0.5) continue;
      _v1.divideScalar(dist);
      const dot = _v1.dot(lookDir);
      if (dot > 0.6 && dot > bestScore) {
        bestScore = dot;
        bestDragon = d;
      }
    }

    const dir = _v2.copy(lookDir).normalize();
    if (bestDragon) {
      dir.copy(bestDragon.position).sub(origin).normalize();
    }

    const mesh = new THREE.Mesh(this.iceGeo, this.iceMat);
    mesh.position.copy(origin).addScaledVector(dir, 0.85);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'ice_arrow',
      fromFriendly: true,
      damage: 32,
      position: mesh.position.clone(),
      velocity: dir.clone().multiplyScalar(36),
      life: 2.4,
      radius: 0.4,
      mesh,
    });
    sound.playIceArrow();
    return true;
  }

  public fireStoneArrow(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    sound: SoundEngine,
    particles: ParticleSystem,
    damage = 14
  ): boolean {
    let bestDragon: WildDragon | null = null;
    let bestScore = -1;
    for (const d of this.wildDragons) {
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > 56 || dist < 0.5) continue;
      _v1.divideScalar(dist);
      const dot = _v1.dot(lookDir);
      if (dot > 0.65 && dot > bestScore) {
        bestScore = dot;
        bestDragon = d;
      }
    }

    const dir = _v2.copy(lookDir).normalize();
    if (bestDragon) {
      dir.copy(bestDragon.position).sub(origin).normalize();
    }

    this._spawnProjectile('stone_arrow', true, damage, _v3.copy(origin).addScaledVector(dir, 0.8), _v4.copy(dir).multiplyScalar(32), 2.1, 0.36);
    sound.playSwordSwing();
    particles.emitBurst(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z, '#cbd5e1', 5);
    return true;
  }

  public throwIronSpear(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    sound: SoundEngine,
    particles: ParticleSystem,
    damage = 18
  ): boolean {
    let bestDragon: WildDragon | null = null;
    let bestScore = -1;
    for (const d of this.wildDragons) {
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > 46 || dist < 0.5) continue;
      _v1.divideScalar(dist);
      const dot = _v1.dot(lookDir);
      if (dot > 0.62 && dot > bestScore) {
        bestScore = dot;
        bestDragon = d;
      }
    }

    const dir = _v2.copy(lookDir).normalize();
    if (bestDragon) {
      dir.copy(bestDragon.position).sub(origin).normalize();
    }

    this._spawnProjectile('iron_spear', true, damage, _v3.copy(origin).addScaledVector(dir, 0.9), _v4.copy(dir).multiplyScalar(28), 2.0, 0.42);
    sound.playSwordSwing();
    particles.emitBurst(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z, '#e2e8f0', 6);
    return true;
  }

  public attackDragonFromBot(
    botPos: THREE.Vector3,
    weaponId: number,
    dragonId: string,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): void {
    const target = this.wildDragons.find((d) => d.id === dragonId);
    if (!target) return;

    _v2.copy(target.position).sub(_v1.set(botPos.x, botPos.y + 1.35, botPos.z)).normalize();
    _v3.set(botPos.x, botPos.y + 1.35, botPos.z).addScaledVector(_v2, 0.9);

    if (weaponId === BLOCKS.ICE_BOW) {
      this._spawnProjectile('stone_arrow', true, 10, _v3, _v4.copy(_v2).multiplyScalar(30), 2.1, 0.4);
      sound.playSwordSwing();
    } else if (weaponId === BLOCKS.LIGHTNING_STAFF) {
      this._spawnProjectile('iron_spear', true, 13, _v3, _v4.copy(_v2).multiplyScalar(26), 2.0, 0.45);
      sound.playSwordSwing();
    } else {
      // Sword or diamond axe (short melee / hurled shockwave if dragon hovers)
      const dmg =
        weaponId === BLOCKS.SWORD_DIAMOND || weaponId === BLOCKS.SWORD_IRON
          ? 12
          : weaponId === BLOCKS.SWORD_WOOD
            ? 11
            : 10;
      const dist = target.position.distanceTo(botPos);
      if (dist <= 9) {
        particles.emitBurst(target.position.x, target.position.y, target.position.z, '#cbd5e1', 8);
        this._damageWildDragon(target, dmg, sound, particles, callbacks);
      } else {
        this._spawnProjectile('stone_arrow', true, dmg, _v3, _v4.copy(_v2).multiplyScalar(24), 1.8, 0.4);
      }
      sound.playSwordSwing();
    }
  }

  public fireMountedPlasma(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    playerName: string,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!this.tamedDragon || !this.mountedDragon || !isToothlessTrustedName(playerName)) {
      return false;
    }

    let bestDragon: WildDragon | null = null;
    let bestScore = -1;
    for (const d of this.wildDragons) {
      if (d.isPeaceful) continue;
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > 68 || dist < 0.5) continue;
      _v1.divideScalar(dist);
      const dot = _v1.dot(lookDir);
      if (dot > 0.65 && dot > bestScore) {
        bestScore = dot;
        bestDragon = d;
      }
    }

    const dir = _v2.copy(lookDir).normalize();
    if (bestDragon) {
      dir.copy(bestDragon.position).sub(origin).normalize();
    }

    const mesh = new THREE.Mesh(this.plasmaGeo, this.plasmaMat);
    mesh.position.copy(origin).addScaledVector(dir, 1.5);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'plasma',
      fromFriendly: true,
      damage: 44,
      position: mesh.position.clone(),
      velocity: dir.clone().multiplyScalar(44),
      life: 2.4,
      radius: 0.55,
      mesh,
    });
    sound.playDragonRoar(true);
    particles.emitBurst(mesh.position.x, mesh.position.y, mesh.position.z, '#a855f7', 10);
    return true;
  }

  public castLightningStrike(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    let target: WildDragon | null = null;
    let bestScore = -1;
    for (const d of this.wildDragons) {
      if (d.isPeaceful) continue;
      _v1.copy(d.position).sub(origin);
      const dist = _v1.length();
      if (dist > 60) continue;
      _v1.normalize();
      const dot = _v1.dot(lookDir);
      if (dot > 0.5 && dot > bestScore) {
        bestScore = dot;
        target = d;
      }
    }

    if (!target) {
      let minDist = 38;
      for (const d of this.wildDragons) {
        if (d.isPeaceful) continue;
        const dist = d.position.distanceTo(origin);
        if (dist < minDist) {
          minDist = dist;
          target = d;
        }
      }
    }

    sound.playLightningStrike();
    if (!target) {
      const strikePos = _v3.copy(origin).addScaledVector(lookDir, 10);
      this.lightningMesh.position.set(strikePos.x, strikePos.y + 12, strikePos.z);
      this.lightningMesh.visible = true;
      this.lightningTimer = 0.22;
      particles.emitBurst(strikePos.x, strikePos.y, strikePos.z, '#fde047', 12);
      callbacks.onToast('⚡ Yıldırım çaktı!');
      return true;
    }

    this.lightningMesh.position.set(target.position.x, target.position.y + 14, target.position.z);
    this.lightningMesh.visible = true;
    this.lightningTimer = 0.26;
    particles.emitBurst(target.position.x, target.position.y, target.position.z, '#fde047', 22);
    target.stunTimer = 2.6;
    this._damageWildDragon(target, 48, sound, particles, callbacks);
    return true;
  }

  private _damageWildDragon(
    dragon: WildDragon,
    dmg: number,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): void {
    const prevRatio = dragon.hp / dragon.maxHp;
    dragon.hp = Math.max(0, dragon.hp - dmg);
    const ratio = Math.max(0.02, dragon.hp / dragon.maxHp);
    dragon.parts.hpBarFill.scale.x = ratio;
    dragon.parts.hpBarFill.position.x = -(1 - ratio) * 0.76;

    const cfg = DRAGON_SPECIES_META[dragon.species];
    if (dragon.hp > 0 && cfg.canBeTamed && !dragon.isPeaceful && prevRatio >= 0.15 && dragon.hp / dragon.maxHp < 0.15) {
      const mat = dragon.parts.hpBarFill.material as THREE.MeshBasicMaterial;
      mat.color.set('#34d399');
      callbacks.onToast(
        `🐟 ${dragon.name} zayıfladı (%15 altı)! Taze Balık ile %8 şansla evcilleştirilebilir!`
      );
    }

    if (dragon.hp <= 0) {
      const idx = this.wildDragons.indexOf(dragon);
      if (idx >= 0) this.wildDragons.splice(idx, 1);

      const spawnX = dragon.position.x;
      const spawnY = Math.max(SEA_LEVEL + 3, dragon.position.y);
      const spawnZ = dragon.position.z;
      disposeDragonParts(this.scene, dragon.parts);

      particles.emitBurst(spawnX, spawnY, spawnZ, cfg.isBoss ? '#ef4444' : '#f97316', cfg.isBoss ? 36 : 22);
      callbacks.onWildDragonDefeated(dragon.species, cfg.isBoss);
      const msg = cfg.isBoss
        ? '🏆🔥 DEV PATRON KIZIL ÖLÜM YENİLDİ! Köy kahramanı sensin!'
        : `⚔️ ${dragon.name} yenildi!`;
      callbacks.onToast(msg);
      if (cfg.isBoss) {
        callbacks.onSystemChat(msg);
      } else if (this.wildDragons.filter((d) => !d.isPeaceful).length === 0) {
        callbacks.onSystemChat('🎉 Köydeki tüm saldırgan ejderhalar püskürtüldü!');
      }
    }
  }

  public feedTamedDragon(
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!this.tamedDragon) return false;
    this.tamedDragon.hp = Math.min(100, this.tamedDragon.hp + 25);
    this.tamedDragon.happiness = Math.min(100, this.tamedDragon.happiness + 18);
    this._savePersistence();
    sound.playDragonRoar(true);
    sound.playHeart();
    particles.emitHearts(
      this.tamedDragon.position.x,
      this.tamedDragon.position.y + 0.8,
      this.tamedDragon.position.z,
      10
    );
    callbacks.onToast(
      `🐟 Dişsiz balığını afiyetle yedi! (Can: %${Math.round(this.tamedDragon.hp)} · Mutluluk: %${Math.round(this.tamedDragon.happiness)})`
    );
    return true;
  }

  public mountTamedDragon(
    playerPos: THREE.Vector3,
    playerName: string,
    sound: SoundEngine,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!this.tamedDragon) return false;
    if (!isToothlessTrustedName(playerName)) {
      sound.playToolBlocked();
      callbacks.onToast('🖤 Dişsiz sadece Ezgi Ada ve Baboş’un sırtına binmesine izin verir!');
      return false;
    }
    if (this.tamedDragon.position.distanceTo(playerPos) > 10) {
      this.tamedDragon.position.set(playerPos.x + 1.5, playerPos.y + 1.5, playerPos.z + 1.5);
    }
    this.mountedDragon = true;
    sound.playDragonRoar(true);
    callbacks.onToast("🐉 Dişsiz'e bindin! Zıpla ile yüksel, Eğil/Shift ile alçal, ⚡ Ses Hızı ile şimşek gibi uç!");
    return true;
  }

  public toggleSupersonic(
    playerName: string,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): boolean {
    if (!this.mountedDragon || !this.tamedDragon || !isToothlessTrustedName(playerName)) {
      this.supersonicActive = false;
      return false;
    }
    this.supersonicActive = !this.supersonicActive;
    if (this.supersonicActive) {
      sound.playDragonRoar(true);
      particles.emitBurst(
        this.tamedDragon.position.x,
        this.tamedDragon.position.y,
        this.tamedDragon.position.z,
        '#c084fc',
        26
      );
      callbacks.onToast('💨⚡ SES HIZI (MACH) UÇUŞU AKTİF! Dişsiz son hızla süzülüyor!');
    } else {
      callbacks.onToast('🐉 Normal süzülme hızına geçildi');
    }
    return this.supersonicActive;
  }

  public dismount(silent = false): boolean {
    if (!this.mountedDragon) return false;
    this.mountedDragon = false;
    this.supersonicActive = false;
    if (!silent && this.tamedDragon) {
      this.tamedDragon.position.y = Math.max(SEA_LEVEL + 2, this.tamedDragon.position.y);
    }
    return true;
  }

  private _impactHostileAt(
    hitPos: THREE.Vector3,
    world: World,
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks,
    breakRadius = 1,
    maxBreak = 2,
    burstColor = '#f97316'
  ): void {
    sound.playFireballExplosion();
    particles.emitBurst(hitPos.x, hitPos.y + 0.3, hitPos.z, burstColor, 18);

    const cx = Math.floor(hitPos.x);
    const cy = Math.floor(hitPos.y);
    const cz = Math.floor(hitPos.z);

    let houseIdx = -1;
    for (let i = 0; i < HOUSE_STRUCTURES.length; i++) {
      const h = HOUSE_STRUCTURES[i];
      if (cx >= h.minX - 1 && cx <= h.maxX + 1 && cz >= h.minZ - 1 && cz <= h.maxZ + 1) {
        houseIdx = i;
        break;
      }
    }

    let brokenNow = 0;
    const prevBroken = houseIdx >= 0 ? this.houseDamageCounters.get(houseIdx) ?? 0 : 0;
    if (houseIdx >= 0 && prevBroken >= 8) {
      return;
    }

    for (let dx = -breakRadius; dx <= breakRadius; dx++) {
      for (let dy = 0; dy <= 1; dy++) {
        for (let dz = -breakRadius; dz <= breakRadius; dz++) {
          if (brokenNow >= maxBreak) break;
          if (houseIdx >= 0 && prevBroken + brokenNow >= 8) break;
          const bx = cx + dx;
          const by = cy + dy;
          const bz = cz + dz;
          if (by <= SEA_LEVEL + 1 || by >= CHUNK_HEIGHT - 2) continue;
          const blockId = world.getBlock(bx, by, bz);
          if (PROTECTED_INTERIOR_BLOCKS.has(blockId)) continue;
          if (BREAKABLE_EXTERIOR_WALLS.has(blockId)) {
            world.setBlock(bx, by, bz, BLOCKS.AIR, false, true);
            callbacks.onBlockBrokenByFireball(bx, by, bz);
            brokenNow += 1;
          }
        }
      }
    }

    if (houseIdx >= 0 && brokenNow > 0) {
      this.houseDamageCounters.set(houseIdx, prevBroken + brokenNow);
    }
  }

  private _spawnProjectile(
    kind: ProjectileKind,
    fromFriendly: boolean,
    damage: number,
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    life: number,
    radius: number
  ): void {
    let geo: THREE.BufferGeometry = this.fireballGeo;
    let mat: THREE.Material = this.fireballMat;
    if (kind === 'boss_fireball') {
      geo = this.bossFireballGeo;
      mat = this.bossFireMat;
    } else if (kind === 'lava_ball') {
      geo = this.lavaGeo;
      mat = this.lavaMat;
    } else if (kind === 'tail_spike') {
      geo = this.spikeGeo;
      mat = this.spikeMat;
    } else if (kind === 'gas_cloud') {
      geo = this.gasGeo;
      mat = this.gasMat;
    } else if (kind === 'spark' || kind === 'ember_dart') {
      geo = this.sparkGeo;
      mat = this.sparkMat;
    } else if (kind === 'ice_arrow') {
      geo = this.iceGeo;
      mat = this.iceMat;
    } else if (kind === 'stone_arrow') {
      geo = this.stoneArrowGeo;
      mat = this.stoneArrowMat;
    } else if (kind === 'iron_spear') {
      geo = this.spearGeo;
      mat = this.spearMat;
    } else if (kind === 'plasma') {
      geo = this.plasmaGeo;
      mat = this.plasmaMat;
    } else if (kind === 'ally_blast') {
      geo = this.fireballGeo;
      mat = this.allyBlastMat;
    }

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    if (kind === 'tail_spike' || kind === 'stone_arrow' || kind === 'iron_spear') {
      _v4.copy(origin).add(velocity);
      mesh.lookAt(_v4);
      mesh.rotateX(Math.PI / 2);
    }
    this.scene.add(mesh);

    this.projectiles.push({
      kind,
      fromFriendly,
      damage,
      position: origin.clone(),
      velocity: velocity.clone(),
      life,
      radius,
      mesh,
    });
  }

  public update(
    dt: number,
    world: World,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerName: string,
    heldBlockId: number,
    _timeOfDay: number,
    bots: RivalBot[],
    sound: SoundEngine,
    particles: ParticleSystem,
    callbacks: DragonSystemCallbacks
  ): void {
    const isTrusted = isToothlessTrustedName(playerName);
    this.toothlessRetreatToastCooldown = Math.max(0, this.toothlessRetreatToastCooldown - dt);

    if (this.mountedDragon && !isTrusted) {
      this.dismount(true);
    }

    if (this.lightningTimer > 0) {
      this.lightningTimer = Math.max(0, this.lightningTimer - dt);
      if (this.lightningTimer <= 0) {
        this.lightningMesh.visible = false;
      }
    }

    // Reliable Night Fury (Dişsiz) spawn in the open valley/hill near Ezgi Ada's house (-10, 26)
    if (!this.tamedDragon && !this.wildToothless) {
      this.rareToothlessCheckTimer -= dt;
      if (this.rareToothlessCheckTimer <= 0) {
        this.rareToothlessCheckTimer = 18;
        this.spawnWildToothlessAtTwilight(playerPos, sound, particles, callbacks, world);
      }
    }

    // Keep 2-3 peaceful good dragons (Gronckle, Deadly Nadder, Terrible Terror) roaming gently nearby
    const peacefulCount = this.wildDragons.filter((d) => d.isPeaceful).length;
    if (peacefulCount < 3) {
      this.peacefulSpawnTimer -= dt;
      if (this.peacefulSpawnTimer <= 0) {
        this.peacefulSpawnTimer = peacefulCount === 0 ? 3.5 : 16;
        const missing = GOOD_DRAGON_SPECIES.find(
          (sp) => !this.wildDragons.some((wd) => wd.isPeaceful && wd.species === sp)
        );
        const pick = missing ?? GOOD_DRAGON_SPECIES[Math.floor(Math.random() * GOOD_DRAGON_SPECIES.length)];
        this._spawnPeacefulRoamer(pick, world);
      }
    }

    // Update Wild Toothless (patrols open hill/valley near Ezgi Ada's house, approaches Ezgi Ada & Baboş)
    if (this.wildToothless) {
      const wt = this.wildToothless;
      wt.parts.root.visible = true;
      wt.wingPhase += dt * 7.6;
      wt.parts.leftWingPivot.rotation.z = Math.sin(wt.wingPhase) * 0.48;
      wt.parts.rightWingPivot.rotation.z = -Math.sin(wt.wingPhase) * 0.48;
      wt.parts.tailPivot.rotation.y = Math.sin(wt.wingPhase * 0.5) * 0.24;
      wt.fleeCooldown = Math.max(0, wt.fleeCooldown - dt);

      const closeBot = bots.find((b) => b.active && b.isOnline && b.position.distanceTo(wt.position) < 9.5);
      if (closeBot && wt.fleeCooldown <= 0) {
        wt.fleeCooldown = 2.2;
        _v1.copy(wt.position).sub(closeBot.position).setY(0).normalize();
        wt.position.addScaledVector(_v1, 5.0);
        wt.position.y = Math.max(wt.position.y, SEA_LEVEL + 5);
      }

      const distToPlayer = wt.position.distanceTo(playerPos);
      if (!isTrusted && distToPlayer < 12.5) {
        if (wt.fleeCooldown <= 0) {
          wt.fleeCooldown = 2.2;
          _v1.copy(wt.position).sub(playerPos).setY(0);
          if (_v1.lengthSq() < 0.01) _v1.set(1, 0, 1);
          _v1.normalize();
          wt.position.addScaledVector(_v1, 7.5);
          wt.position.y = Math.max(playerPos.y + 5.5, wt.position.y + 2.0);
          if (this.toothlessRetreatToastCooldown <= 0) {
            this.toothlessRetreatToastCooldown = 5.0;
            sound.playDragonRoar(true);
            callbacks.onToast('🖤 Dişsiz yalnızca Ezgi Ada ve Baboş’a güvenir! Başkası yaklaşınca geri çekildi.');
          }
        }
        wt.yaw = Math.atan2(-(wt.position.x - playerPos.x), -(wt.position.z - playerPos.z));
      } else {
        wt.orbitAngle += dt * 0.42;
        const nearTrusted = isTrusted && distToPlayer < 22;
        const anchorX = nearTrusted ? playerPos.x : -10;
        const anchorZ = nearTrusted ? playerPos.z : 26;
        const desiredDist = nearTrusted
          ? isWeaponBlockId(heldBlockId)
            ? 9.0
            : heldBlockId === BLOCKS.RAW_FISH
              ? 4.0
              : 6.0
          : 8.5;
        const tx = anchorX + Math.cos(wt.orbitAngle) * desiredDist;
        const tz = anchorZ + Math.sin(wt.orbitAngle) * desiredDist;
        const surfY = world.findSurfaceY(tx, tz);
        const baseY = nearTrusted ? Math.max(playerPos.y + 1.4, surfY + 2.0) : surfY + 2.6;
        const ty = Math.max(SEA_LEVEL + 2.5, baseY) + Math.sin(wt.wingPhase * 0.4) * 0.35;

        _v1.set(tx - wt.position.x, ty - wt.position.y, tz - wt.position.z);
        const dLen = _v1.length();
        if (dLen > 0.2) {
          const step = Math.min(dLen, (dLen > 14 ? 10.5 : 5.4) * dt);
          wt.position.addScaledVector(_v1.divideScalar(dLen), step);
          if (nearTrusted && distToPlayer < 10) {
            wt.yaw = Math.atan2(-(playerPos.x - wt.position.x), -(playerPos.z - wt.position.z));
          } else {
            wt.yaw = Math.atan2(-_v1.x, -_v1.z);
          }
        }
      }
      wt.parts.root.position.copy(wt.position);
      wt.parts.root.rotation.y = wt.yaw;
    }

    // Update Peaceful Roamers + Hit-and-Run Raiders
    for (let i = 0; i < this.wildDragons.length; i++) {
      const d = this.wildDragons[i];
      const cfg = DRAGON_SPECIES_META[d.species];
      d.wingPhase += dt * (d.stunTimer > 0 ? 2.5 : cfg.wingFreq);
      d.parts.leftWingPivot.rotation.z = Math.sin(d.wingPhase) * (d.species === 'gronckle' ? 0.68 : 0.52);
      d.parts.rightWingPivot.rotation.z = -Math.sin(d.wingPhase) * (d.species === 'gronckle' ? 0.68 : 0.52);
      d.parts.tailPivot.rotation.y = Math.sin(d.wingPhase * 0.5) * 0.24;

      if (d.parts.headLeftPivot && d.parts.headRightPivot) {
        d.parts.headLeftPivot.rotation.y = Math.sin(d.wingPhase * 0.45) * 0.24 + 0.14;
        d.parts.headRightPivot.rotation.y = -Math.sin(d.wingPhase * 0.45 + 0.8) * 0.24 - 0.14;
      }

      if (d.isPeaceful) {
        // Peaceful good dragons (Gronckle, Deadly Nadder, Terrible Terror) glide gently around village meadows
        d.orbitAngle += dt * (d.species === 'terrible_terror' ? 0.52 : 0.34);
        const cx = d.species === 'gronckle' ? -6 : d.species === 'deadly_nadder' ? 14 : 2;
        const cz = d.species === 'gronckle' ? 24 : d.species === 'deadly_nadder' ? 16 : -6;
        const tx = cx + Math.cos(d.orbitAngle) * 11;
        const tz = cz + Math.sin(d.orbitAngle) * 11;
        const surfY = world.findSurfaceY(tx, tz);
        const ty = Math.max(SEA_LEVEL + 2.8, surfY + 3.2) + Math.sin(d.wingPhase * 0.35) * 0.7;

        _v1.set(tx - d.position.x, ty - d.position.y, tz - d.position.z);
        const dist = _v1.length();
        if (dist > 0.2) {
          const spd = Math.min(dist, cfg.speed * 0.62 * dt);
          d.position.addScaledVector(_v1.divideScalar(dist), spd);
          d.yaw = Math.atan2(-_v1.x, -_v1.z);
        }
        d.parts.root.position.copy(d.position);
        d.parts.root.rotation.y = d.yaw;
        d.parts.hpBarBg.lookAt(playerPos);
        d.parts.hpBarFill.lookAt(playerPos);
        continue;
      }

      // Monstrous Nightmare self-igniting flame cloak!
      if (d.species === 'monstrous_nightmare' && d.parts.flameAuraGroup) {
        d.igniteTimer -= dt;
        if (d.igniteTimer <= 0) {
          d.isAblaze = !d.isAblaze;
          d.igniteTimer = d.isAblaze ? 5.0 : 4.0;
        }
        d.parts.flameAuraGroup.visible = d.isAblaze;
        if (d.isAblaze && Math.random() < dt * 8) {
          particles.emitBurst(d.position.x, d.position.y + 0.2, d.position.z, '#fb923c', 2);
        }
      }

      if (d.stunTimer > 0) {
        d.stunTimer = Math.max(0, d.stunTimer - dt);
        d.parts.root.position.copy(d.position);
        d.parts.hpBarBg.lookAt(playerPos);
        d.parts.hpBarFill.lookAt(playerPos);
        continue;
      }

      const slowFactor = d.slowTimer > 0 ? 0.45 : 1.0;
      if (d.slowTimer > 0) d.slowTimer = Math.max(0, d.slowTimer - dt);

      const focusX = d.targetHouseIdx === 0 ? -16 : 8;
      const focusZ = d.targetHouseIdx === 0 ? 6 : 10;

      // Hit-and-Run Tactics:
      // 1. 'swoop': dive toward village/player, fire 1 single shot, then immediately switch to 'retreat'
      // 2. 'retreat': climb to high sky (SEA_LEVEL + 35) and outer radius (~48m)
      // 3. 'high_circle': circle high in the sky for 15-20s with ZERO fire before next swoop
      let targetX = focusX;
      let targetY = SEA_LEVEL + 36;
      let targetZ = focusZ;
      let speedMult = 1.0;

      if (d.combatPhase === 'swoop') {
        d.phaseTimer -= dt;
        d.orbitAngle += dt * 0.42 * slowFactor;
        const diveRadius = d.species === 'red_death' ? 20 : 15;
        targetX = focusX + Math.cos(d.orbitAngle) * diveRadius;
        targetZ = focusZ + Math.sin(d.orbitAngle) * diveRadius;
        const surfY = world.findSurfaceY(targetX, targetZ);
        targetY = Math.max(SEA_LEVEL + (d.species === 'red_death' ? 15 : 10), surfY + (d.species === 'red_death' ? 13 : 8));
        speedMult = 1.25;

        const distToSwoopTarget = Math.hypot(targetX - d.position.x, targetZ - d.position.z);
        if (!d.firedInSwoop && (distToSwoopTarget < 16 || d.phaseTimer <= 6.0)) {
          const aimPlayer = d.position.distanceTo(playerPos) < 46 && Math.random() < 0.65;
          if (aimPlayer) {
            _v2.set(playerPos.x, playerPos.y + 1.0, playerPos.z).sub(d.position).normalize();
          } else {
            const wallX = -22 + (Math.random() - 0.5) * 10;
            const wallZ = 5 + (Math.random() - 0.5) * 10;
            _v2.set(wallX, SEA_LEVEL + 4, wallZ).sub(d.position).normalize();
          }

          _v3.copy(d.position).addScaledVector(_v2, 1.5 * d.scale);
          if (d.species === 'red_death') {
            this._spawnProjectile('boss_fireball', false, 22, _v3, _v4.copy(_v2).multiplyScalar(19), 4.0, 0.7);
            sound.playDragonRoar(false);
          } else if (d.species === 'zippleback') {
            this._spawnProjectile('gas_cloud', false, 6, _v3, _v4.copy(_v2).multiplyScalar(12), 3.2, 0.75);
            const sparkOrigin = _v4.copy(_v3).addScaledVector(_v2, -0.9);
            this._spawnProjectile('spark', false, 14, sparkOrigin, _v1.copy(_v2).multiplyScalar(17.5), 3.0, 0.35);
            sound.playDragonRoar(false);
          } else {
            this._spawnProjectile('fireball', false, 14, _v3, _v4.copy(_v2).multiplyScalar(18), 3.4, 0.42);
            sound.playDragonRoar(false);
          }

          d.firedInSwoop = true;
          d.combatPhase = 'retreat';
          d.phaseTimer = 4.5;
        } else if (d.phaseTimer <= 0) {
          d.combatPhase = 'retreat';
          d.phaseTimer = 4.5;
        }
      } else if (d.combatPhase === 'retreat') {
        d.phaseTimer -= dt;
        d.orbitAngle += dt * 0.36 * slowFactor;
        targetX = focusX + Math.cos(d.orbitAngle) * 48;
        targetZ = focusZ + Math.sin(d.orbitAngle) * 48;
        targetY = SEA_LEVEL + 37;
        speedMult = 1.45;
        if (d.position.y >= SEA_LEVEL + 32 || d.phaseTimer <= 0) {
          d.combatPhase = 'high_circle';
          d.phaseTimer = 15 + Math.random() * 5; // 15-20 seconds circling high in the sky
        }
      } else {
        // 'high_circle': circle high up for 15-20s with NO fire
        d.phaseTimer -= dt;
        d.orbitAngle += dt * 0.26 * slowFactor;
        targetX = focusX + Math.cos(d.orbitAngle) * 50;
        targetZ = focusZ + Math.sin(d.orbitAngle) * 50;
        targetY = SEA_LEVEL + 38 + Math.sin(d.wingPhase * 0.25) * 1.5;
        speedMult = 0.9;
        if (d.phaseTimer <= 0) {
          d.combatPhase = 'swoop';
          d.firedInSwoop = false;
          d.phaseTimer = 12;
        }
      }

      _v1.set(targetX - d.position.x, targetY - d.position.y, targetZ - d.position.z);
      const dist = _v1.length();
      if (dist > 0.2) {
        const spd = Math.min(dist, cfg.speed * speedMult * slowFactor * dt);
        d.position.addScaledVector(_v1.divideScalar(dist), spd);
        d.yaw = Math.atan2(-_v1.x, -_v1.z);
      }

      d.parts.root.position.copy(d.position);
      d.parts.root.rotation.y = d.yaw;
      d.parts.hpBarBg.lookAt(playerPos);
      d.parts.hpBarFill.lookAt(playerPos);
    }

    // Update Tamed Regular Dragon Allies
    for (let i = 0; i < this.tamedAllies.length; i++) {
      const ally = this.tamedAllies[i];
      const cfg = DRAGON_SPECIES_META[ally.species];
      ally.wingPhase += dt * cfg.wingFreq;
      ally.parts.leftWingPivot.rotation.z = Math.sin(ally.wingPhase) * 0.48;
      ally.parts.rightWingPivot.rotation.z = -Math.sin(ally.wingPhase) * 0.48;
      ally.parts.tailPivot.rotation.y = Math.sin(ally.wingPhase * 0.5) * 0.22;
      if (ally.parts.headLeftPivot && ally.parts.headRightPivot) {
        ally.parts.headLeftPivot.rotation.y = Math.sin(ally.wingPhase * 0.45) * 0.2 + 0.12;
        ally.parts.headRightPivot.rotation.y = -Math.sin(ally.wingPhase * 0.45 + 0.7) * 0.2 - 0.12;
      }
      ally.attackCooldown = Math.max(0, ally.attackCooldown - dt);

      const ownerBot =
        ally.ownerId !== 'player'
          ? bots.find((b) => b.profile.id === ally.ownerId && b.active && b.isOnline)
          : null;
      const anchorPos = ownerBot ? ownerBot.position : playerPos;
      const anchorYaw = ownerBot ? ownerBot.yaw : playerYaw;

      const angle = anchorYaw + 2.1 + ally.orbitOffset;
      const fx = anchorPos.x + Math.sin(angle) * (4.2 + (i % 3) * 1.1);
      const fz = anchorPos.z + Math.cos(angle) * (4.2 + (i % 3) * 1.1);
      const fy = Math.max(anchorPos.y + 2.4, world.findSurfaceY(fx, fz) + 2.8) + Math.sin(ally.wingPhase * 0.4) * 0.35;

      _v1.set(fx - ally.position.x, fy - ally.position.y, fz - ally.position.z);
      const fDist = _v1.length();
      if (fDist > 0.25) {
        const step = Math.min(fDist, Math.max(7.0, fDist * 2.1) * dt);
        ally.position.addScaledVector(_v1.divideScalar(fDist), step);
        ally.yaw = Math.atan2(-_v1.x, -_v1.z);
      } else {
        ally.yaw = anchorYaw;
      }
      ally.parts.root.position.copy(ally.position);
      ally.parts.root.rotation.y = ally.yaw;

      const hostileEnemy = this.wildDragons.find((d) => !d.isPeaceful);
      if (hostileEnemy && ally.attackCooldown <= 0) {
        if (hostileEnemy.position.distanceTo(ally.position) <= 46) {
          ally.attackCooldown = 2.0;
          _v2.copy(hostileEnemy.position).sub(ally.position).normalize();
          _v3.copy(ally.position).addScaledVector(_v2, 1.2);
          this._spawnProjectile('ally_blast', true, 24, _v3, _v4.copy(_v2).multiplyScalar(28), 2.2, 0.42);
        }
      }
    }

    // Update Tamed Legendary Dragon (Dişsiz — follows/flies with Ezgi Ada AND Baboş)
    if (this.tamedDragon) {
      const td = this.tamedDragon;
      td.parts.root.visible = isTrusted || !this.mountedDragon;
      td.wingPhase += dt * (this.mountedDragon ? (this.supersonicActive ? 15.0 : 9.5) : 6.8);
      td.parts.leftWingPivot.rotation.z = Math.sin(td.wingPhase) * 0.48;
      td.parts.rightWingPivot.rotation.z = -Math.sin(td.wingPhase) * 0.48;
      td.parts.tailPivot.rotation.y = Math.sin(td.wingPhase * 0.5) * 0.25;
      td.attackCooldown = Math.max(0, td.attackCooldown - dt);
      td.botWarnCooldown = Math.max(0, td.botWarnCooldown - dt);

      if (this.mountedDragon && isTrusted) {
        td.position.set(playerPos.x, playerPos.y - 0.15, playerPos.z);
        td.yaw = playerYaw;
        if (this.supersonicActive && Math.random() < dt * 18) {
          particles.emitBurst(td.position.x, td.position.y + 0.1, td.position.z, '#a855f7', 2);
        }
      } else if (isTrusted) {
        const followX = playerPos.x + Math.sin(playerYaw + 1.1) * 3.0;
        const followZ = playerPos.z + Math.cos(playerYaw + 1.1) * 3.0;
        const followY = Math.max(playerPos.y + 1.8, world.findSurfaceY(followX, followZ) + 2.4) + Math.sin(td.wingPhase * 0.4) * 0.3;
        _v1.set(followX - td.position.x, followY - td.position.y, followZ - td.position.z);
        const fDist = _v1.length();
        if (fDist > 0.25) {
          const step = Math.min(fDist, Math.max(7.2, fDist * 2.3) * dt);
          td.position.addScaledVector(_v1.divideScalar(fDist), step);
          td.yaw = Math.atan2(-_v1.x, -_v1.z);
        } else {
          td.yaw = playerYaw;
        }
      }

      td.parts.root.position.copy(td.position);
      td.parts.root.rotation.y = td.yaw;

      const hostileEnemy = this.wildDragons.find((d) => !d.isPeaceful);
      if (isTrusted && hostileEnemy && td.attackCooldown <= 0) {
        if (hostileEnemy.position.distanceTo(td.position) <= 46) {
          td.attackCooldown = 1.6;
          _v2.copy(hostileEnemy.position).sub(td.position).normalize();
          _v3.copy(td.position).addScaledVector(_v2, 1.3);
          this._spawnProjectile('plasma', true, 28, _v3, _v4.copy(_v2).multiplyScalar(32), 2.1, 0.45);
          sound.playDragonRoar(true);
        }
      } else if (isTrusted && td.botWarnCooldown <= 0) {
        const naughtyThreat = bots.find(
          (b) =>
            b.active &&
            b.isOnline &&
            !b.profile.isHelper &&
            (b.state === 'sneak_steal' || b.state === 'flee_with_loot') &&
            b.position.distanceTo(playerPos) <= 24
        );
        if (naughtyThreat) {
          td.botWarnCooldown = 7.5;
          particles.emitBurst(
            naughtyThreat.position.x,
            naughtyThreat.position.y + 1.2,
            naughtyThreat.position.z,
            '#a855f7',
            16
          );
          sound.playDragonRoar(true);
          callbacks.onDeterNaughtyBot(naughtyThreat);
        }
      }
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.position.addScaledVector(pr.velocity, dt);
      pr.mesh.position.copy(pr.position);

      let remove = pr.life <= 0;

      if (!remove && !pr.fromFriendly) {
        if (pr.kind === 'spark') {
          for (let g = 0; g < this.projectiles.length; g++) {
            const other = this.projectiles[g];
            if (other.kind === 'gas_cloud' && other.position.distanceTo(pr.position) < 2.2) {
              particles.emitBurst(pr.position.x, pr.position.y, pr.position.z, '#4ade80', 18);
              sound.playFireballExplosion();
              other.life = 0;
              pr.damage = 20;
              break;
            }
          }
        }

        if (pr.position.distanceTo(playerPos) < 1.85 + pr.radius) {
          const dragonShielded = heldBlockId === BLOCKS.DRAGON_SHIELD;
          const woodShielded = false;
          if (dragonShielded || woodShielded) {
            particles.emitBurst(
              playerPos.x,
              playerPos.y + 1.2,
              playerPos.z,
              woodShielded ? '#d97706' : '#38bdf8',
              14
            );
            sound.playDoorLockToggle(true);
            callbacks.onPlayerDamage(0, true, woodShielded, pr.damage);
          } else {
            const burstColor =
              pr.kind === 'gas_cloud'
                ? '#4ade80'
                : pr.kind === 'tail_spike'
                  ? '#facc15'
                  : '#ef4444';
            particles.emitBurst(playerPos.x, playerPos.y + 1.0, playerPos.z, burstColor, 14);
            sound.playFireballExplosion();
            callbacks.onPlayerDamage(pr.damage, false, false, pr.damage);
          }
          remove = true;
        } else {
          const b = world.getBlock(
            Math.floor(pr.position.x),
            Math.floor(pr.position.y),
            Math.floor(pr.position.z)
          );
          if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
            if (pr.kind === 'boss_fireball' || pr.kind === 'lava_ball' || pr.kind === 'fireball') {
              this._impactHostileAt(
                pr.position,
                world,
                sound,
                particles,
                callbacks,
                pr.kind === 'boss_fireball' ? 2 : 1,
                pr.kind === 'boss_fireball' ? 3 : 2,
                pr.kind === 'lava_ball' ? '#ea580c' : '#f97316'
              );
            } else {
              particles.emitBurst(
                pr.position.x,
                pr.position.y + 0.2,
                pr.position.z,
                pr.kind === 'gas_cloud' ? '#4ade80' : '#facc15',
                8
              );
            }
            remove = true;
          }
        }
      } else if (!remove && pr.fromFriendly) {
        for (const wd of this.wildDragons) {
          if (wd.isPeaceful) continue;
          if (pr.position.distanceTo(wd.position) < 2.2 * wd.scale + pr.radius) {
            if (pr.kind === 'ice_arrow') {
              wd.slowTimer = 4.5;
              particles.emitBurst(wd.position.x, wd.position.y, wd.position.z, '#38bdf8', 14);
            } else if (pr.kind === 'plasma') {
              particles.emitBurst(wd.position.x, wd.position.y, wd.position.z, '#a855f7', 18);
            } else {
              particles.emitBurst(wd.position.x, wd.position.y, wd.position.z, '#34d399', 12);
            }
            this._damageWildDragon(wd, pr.damage, sound, particles, callbacks);
            remove = true;
            break;
          }
        }
        if (!remove && pr.kind === 'plasma') {
          const b = world.getBlock(
            Math.floor(pr.position.x),
            Math.floor(pr.position.y),
            Math.floor(pr.position.z)
          );
          if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
            particles.emitBurst(pr.position.x, pr.position.y + 0.2, pr.position.z, '#a855f7', 16);
            sound.playFireballExplosion();
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  public getHudState(playerPos: THREE.Vector3, playerName = 'Ezgi Ada'): DragonHudState {
    const isTrusted = isToothlessTrustedName(playerName);
    let closestHostile: WildDragon | null = null;
    let closestHostileDist = Infinity;
    let hostileCount = 0;
    let boss: WildDragon | null = null;

    let peacefulCount = 0;
    let closestPeaceful: WildDragon | null = null;
    let closestPeacefulDist = Infinity;

    for (const d of this.wildDragons) {
      const dist = d.position.distanceTo(playerPos);
      if (d.isPeaceful) {
        peacefulCount += 1;
        if (dist < closestPeacefulDist) {
          closestPeacefulDist = dist;
          closestPeaceful = d;
        }
      } else {
        hostileCount += 1;
        if (d.species === 'red_death') boss = d;
        if (dist < closestHostileDist) {
          closestHostileDist = dist;
          closestHostile = d;
        }
      }
    }

    const wtDist = this.wildToothless ? this.wildToothless.position.distanceTo(playerPos) : Infinity;

    return {
      raidActive: hostileCount > 0,
      wildCount: hostileCount,
      bossActive: Boolean(boss),
      bossName: boss?.name ?? null,
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss?.maxHp ?? 1600,
      closestWildId: closestHostile?.id ?? null,
      closestWildName: closestHostile?.name ?? null,
      closestWildSpecies: closestHostile?.species ?? null,
      closestWildHp: closestHostile ? Math.round(closestHostile.hp) : 0,
      closestWildMaxHp: closestHostile?.maxHp ?? 440,
      closestWildDist: Number.isFinite(closestHostileDist) ? Math.round(closestHostileDist) : 999,
      canAttemptCatch: Boolean(
        closestHostile &&
          DRAGON_SPECIES_META[closestHostile.species].canBeTamed &&
          closestHostileDist <= 14.5 &&
          closestHostile.hp > 0 &&
          closestHostile.hp / closestHostile.maxHp < 0.15
      ),
      peacefulCount,
      nearbyPeacefulId: closestPeaceful && closestPeacefulDist <= 14.5 ? closestPeaceful.id : null,
      nearbyPeacefulName: closestPeaceful && closestPeacefulDist <= 14.5 ? closestPeaceful.name : null,
      nearbyPeacefulDist: Number.isFinite(closestPeacefulDist) ? Math.round(closestPeacefulDist) : 999,
      wildToothlessVisible: Boolean(this.wildToothless),
      wildToothlessNearby: Boolean(isTrusted && this.wildToothless && wtDist <= 10.5),
      wildToothlessDist: Number.isFinite(wtDist) ? Math.round(wtDist) : 0,
      wildToothlessTrust: this.wildToothless ? this.wildToothless.trust : 0,
      wildToothlessIsEzgi: isTrusted,
      hasTamedDragon: Boolean(this.tamedDragon && isTrusted),
      tamedName: this.tamedDragon?.name ?? 'Dişsiz',
      tamedHp: this.tamedDragon ? Math.round(this.tamedDragon.hp) : 0,
      tamedHappiness: this.tamedDragon ? Math.round(this.tamedDragon.happiness) : 0,
      mountedDragon: Boolean(this.mountedDragon && isTrusted),
      supersonicActive: Boolean(this.supersonicActive && this.mountedDragon && isTrusted),
      nearbyTamedDragon: Boolean(
        isTrusted &&
          this.tamedDragon &&
          !this.mountedDragon &&
          this.tamedDragon.position.distanceTo(playerPos) <= 10
      ),
      tamedAllies: this.tamedAllies.map((a) => ({
        id: a.id,
        name: a.name,
        species: a.species,
        ownerId: a.ownerId,
        ownerName: a.ownerName,
        hp: Math.round(a.hp),
        maxHp: a.maxHp,
      })),
      lastRaidMonth: this.lastRaidMonth,
    };
  }

  public dispose(): void {
    this.clearWildRaid();
    this._clearWildToothless();
    this._clearTamedAllies();
    if (this.tamedDragon) {
      disposeDragonParts(this.scene, this.tamedDragon.parts);
      this.tamedDragon = null;
    }
    this.scene.remove(this.lightningMesh);
    this.lightningMat.dispose();
    this.fireballGeo.dispose();
    this.bossFireballGeo.dispose();
    this.lavaGeo.dispose();
    this.spikeGeo.dispose();
    this.gasGeo.dispose();
    this.sparkGeo.dispose();
    this.iceGeo.dispose();
    this.stoneArrowGeo.dispose();
    this.spearGeo.dispose();
    this.plasmaGeo.dispose();
    this.fireballMat.dispose();
    this.bossFireMat.dispose();
    this.lavaMat.dispose();
    this.spikeMat.dispose();
    this.gasMat.dispose();
    this.sparkMat.dispose();
    this.iceMat.dispose();
    this.stoneArrowMat.dispose();
    this.spearMat.dispose();
    this.plasmaMat.dispose();
    this.allyBlastMat.dispose();
  }
}
