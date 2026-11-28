import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, CHUNK_SIZE, VILLAGER_PROFESSION_META, VillagerProfession } from './constants';
import { World } from './World';

export type VillagerWorkMode =
  | 'none'
  | 'fishing'
  | 'mining'
  | 'sailor'
  | 'crate'
  | 'farming'
  | 'vendor'
  | 'smithing';

export interface VillagerConfig {
  id: string;
  name: string;
  profession: VillagerProfession;
  dayAnchor: { x: number; z: number };
  homePos: { x: number; z: number };
  doorPos: { x: number; z: number };
  roamRadius?: number;
  greeting?: string;
  villageName?: string;
  fishingSpot?: { x: number; z: number; yaw: number };
  minWalkY?: number;
  maxWalkY?: number;
  preferredY?: number;
  workMode?: VillagerWorkMode;
  workSpot?: { x: number; z: number; yaw: number };
  stayAwakeAtNight?: boolean;
  allowGrassOrDirt?: boolean;
}

export class VillagerNPC {
  public readonly id: string;
  public readonly name: string;
  public readonly profession: VillagerProfession;
  public readonly dayAnchor: { x: number; z: number };
  public readonly homePos: { x: number; z: number };
  public readonly doorPos: { x: number; z: number };
  public readonly roamRadius: number;
  public readonly customGreeting?: string;
  public readonly villageName?: string;
  public readonly fishingSpot?: { x: number; z: number; yaw: number };
  public readonly workMode: VillagerWorkMode;
  public readonly workSpot?: { x: number; z: number; yaw: number };
  public readonly minWalkY: number;
  public readonly maxWalkY: number;
  public readonly preferredY: number;
  public readonly stayAwakeAtNight: boolean;
  public readonly allowGrassOrDirt: boolean;

  public readonly root = new THREE.Group();
  public position = new THREE.Vector3();

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private fishingRodGroup: THREE.Group | null = null;
  private workToolGroup: THREE.Group | null = null;
  private crateGroup: THREE.Group | null = null;

  private walkPhase = 0;
  private wanderTimer = 0;
  private targetX = 0;
  private targetZ = 0;
  private isWalking = false;
  private speed = 1.45;
  private yaw = 0;
  private greetTimer = 0;
  private waveTimer = 0;
  private fishingClock = 0;
  private workClock = 0;
  private idleClock = Math.random() * Math.PI * 2;
  private hasChunkSnapped = false;
  private lastSafeGround = new THREE.Vector3();
  private cratePatrolState: 'to_pier' | 'loading' | 'to_warehouse' | 'unloading' = 'to_pier';
  private crateTimer = 0;
  private fishermanRestockTimer = Math.random() * 15;
  private isDeliveringFish = false;

  private uniqueMaterials: THREE.Material[] = [];
  private uniqueTextures: THREE.Texture[] = [];

  constructor(config: VillagerConfig, world: World) {
    this.id = config.id;
    this.name = config.name;
    this.profession = config.profession;
    this.dayAnchor = { ...config.dayAnchor };
    this.homePos = { ...config.homePos };
    this.doorPos = { ...config.doorPos };
    this.roamRadius = config.roamRadius ?? 6;
    this.customGreeting = config.greeting;
    this.villageName = config.villageName;
    this.fishingSpot = config.fishingSpot ? { ...config.fishingSpot } : undefined;
    this.workMode = config.workMode ?? (this.fishingSpot ? 'fishing' : this.profession === 'miner' ? 'mining' : 'none');
    this.workSpot = config.workSpot ? { ...config.workSpot } : undefined;
    this.preferredY = config.preferredY ?? (this.profession === 'miner' ? 12 : 20);
    this.minWalkY = config.minWalkY ?? (this.preferredY <= 14 ? 10 : 17);
    this.maxWalkY = config.maxWalkY ?? (this.preferredY >= 25 ? 32 : 23.5);
    this.stayAwakeAtNight = config.stayAwakeAtNight ?? (this.profession === 'miner' || this.workMode === 'sailor');
    this.allowGrassOrDirt = config.allowGrassOrDirt ?? (this.profession === 'farmer' || this.workMode === 'farming');

    const anchorChunkLoaded = Boolean(
      world.getChunk(Math.floor(this.dayAnchor.x / CHUNK_SIZE), Math.floor(this.dayAnchor.z / CHUNK_SIZE))
    );
    this.hasChunkSnapped = anchorChunkLoaded;

    const spawnPos = this._findInitialGroundSpawn(world, this.dayAnchor.x, this.dayAnchor.z);
    this.position.set(spawnPos.x, spawnPos.y + 0.05, spawnPos.z);
    this.lastSafeGround.copy(this.position);
    this.root.position.copy(this.position);
    this.targetX = spawnPos.x;
    this.targetZ = spawnPos.z;
    if (this.fishingSpot) {
      this.yaw = this.fishingSpot.yaw;
      this.root.rotation.y = this.yaw;
    }

    const profMeta = VILLAGER_PROFESSION_META[this.profession];
    const robeMat = AssetCache.getLambertMat(profMeta.robeColor);
    const accentMat = AssetCache.getLambertMat(profMeta.accentColor);
    const apronMat = AssetCache.getLambertMat(
      this.profession === 'blacksmith'
        ? '#1e293b'
        : this.profession === 'fisherman'
          ? '#bae6fd'
          : this.profession === 'harbor_merchant'
            ? '#fef3c7'
            : this.profession === 'decorator'
              ? '#fbcfe8'
              : '#f8fafc'
    );
    const skinMat = AssetCache.getLambertMat('#f3c6a5');
    const noseMat = AssetCache.getLambertMat('#d99b72');
    const scleraMat = AssetCache.getLambertMat('#ffffff');
    const eyeMat = AssetCache.getLambertMat('#10b981');
    const browMat = AssetCache.getLambertMat('#3b2416');
    const bootMat = AssetCache.getLambertMat('#292524');

    // Legs & boots
    const legGeo = AssetCache.getBoxGeo(0.2, 0.56, 0.2);
    const bootGeo = AssetCache.getBoxGeo(0.21, 0.14, 0.22);
    const lLeg = new THREE.Mesh(legGeo, robeMat);
    lLeg.position.y = -0.28;
    const lBoot = new THREE.Mesh(bootGeo, bootMat);
    lBoot.position.set(0, -0.61, 0.01);
    this.leftLeg.position.set(-0.11, 0.68, 0);
    this.leftLeg.add(lLeg, lBoot);

    const rLeg = new THREE.Mesh(legGeo, robeMat);
    rLeg.position.y = -0.28;
    const rBoot = new THREE.Mesh(bootGeo, bootMat);
    rBoot.position.set(0, -0.61, 0.01);
    this.rightLeg.position.set(0.11, 0.68, 0);
    this.rightLeg.add(rLeg, rBoot);

    // Torso / Layered Robe + Profession Apron & Belt
    const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.74, 0.28), robeMat);
    torso.position.y = 1.04;
    const sash = new THREE.Mesh(AssetCache.getBoxGeo(0.50, 0.12, 0.30), accentMat);
    sash.position.y = 0.86;
    const apron = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.48, 0.04), apronMat);
    apron.position.set(0, 0.96, 0.14);

    // Arms with sleeve + skin hands
    const armGeo = AssetCache.getBoxGeo(0.16, 0.38, 0.16);
    const handGeo = AssetCache.getBoxGeo(0.15, 0.16, 0.15);
    const lArm = new THREE.Mesh(armGeo, robeMat);
    lArm.position.y = -0.17;
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.y = -0.43;
    this.leftArm.position.set(-0.32, 1.32, 0);
    this.leftArm.add(lArm, lHand);

    const rArm = new THREE.Mesh(armGeo, robeMat);
    rArm.position.y = -0.17;
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.y = -0.43;
    this.rightArm.position.set(0.32, 1.32, 0);
    this.rightArm.add(rArm, rHand);

    // Detailed Villager Head: sclera + emerald eyes + unibrow + iconic sculpted nose
    const scleraGeo = AssetCache.getBoxGeo(0.10, 0.07, 0.03);
    const pupilGeo = AssetCache.getBoxGeo(0.055, 0.07, 0.04);

    const headMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.46, 0.42), skinMat);
    const noseMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.18, 0.14), noseMat);
    noseMesh.position.set(0, -0.07, 0.24);

    const leftSclera = new THREE.Mesh(scleraGeo, scleraMat);
    leftSclera.position.set(-0.1, 0.04, 0.205);
    const rightSclera = new THREE.Mesh(scleraGeo, scleraMat);
    rightSclera.position.set(0.1, 0.04, 0.205);

    const leftEye = new THREE.Mesh(pupilGeo, eyeMat);
    leftEye.position.set(-0.085, 0.04, 0.212);
    const rightEye = new THREE.Mesh(pupilGeo, eyeMat);
    rightEye.position.set(0.085, 0.04, 0.212);

    const unibrow = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.045, 0.04), browMat);
    unibrow.position.set(0, 0.105, 0.215);

    this.headGroup.position.set(0, 1.62, 0);
    this.headGroup.add(headMesh, noseMesh, leftSclera, rightSclera, leftEye, rightEye, unibrow);

    if (this.profession === 'farmer') {
      const brim = new THREE.Mesh(AssetCache.getBoxGeo(0.68, 0.05, 0.68), accentMat);
      brim.position.y = 0.23;
      const crown = new THREE.Mesh(AssetCache.getBoxGeo(0.44, 0.14, 0.44), accentMat);
      crown.position.y = 0.31;
      const ribbon = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.04, 0.46), robeMat);
      ribbon.position.y = 0.26;
      this.headGroup.add(brim, crown, ribbon);
    } else if (this.profession === 'merchant') {
      const hat = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.16, 0.48), accentMat);
      hat.position.y = 0.25;
      const gem = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.11, 0.06), eyeMat);
      gem.position.set(0, 0.26, 0.25);
      this.headGroup.add(hat, gem);
    } else if (this.profession === 'blacksmith') {
      const band = new THREE.Mesh(AssetCache.getBoxGeo(0.45, 0.09, 0.45), accentMat);
      band.position.y = 0.16;
      const goggleGeo = AssetCache.getBoxGeo(0.14, 0.09, 0.06);
      const gLeft = new THREE.Mesh(goggleGeo, bootMat);
      gLeft.position.set(-0.10, 0.17, 0.22);
      const gRight = new THREE.Mesh(goggleGeo, bootMat);
      gRight.position.set(0.10, 0.17, 0.22);
      this.headGroup.add(band, gLeft, gRight);
    } else if (this.profession === 'fisherman') {
      const brim = new THREE.Mesh(AssetCache.getBoxGeo(0.62, 0.05, 0.62), accentMat);
      brim.position.y = 0.23;
      const cap = new THREE.Mesh(AssetCache.getBoxGeo(0.44, 0.15, 0.44), robeMat);
      cap.position.y = 0.31;
      const emblem = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.08, 0.05), AssetCache.getLambertMat('#facc15'));
      emblem.position.set(0, 0.31, 0.23);
      this.headGroup.add(brim, cap, emblem);
    } else if (this.profession === 'harbor_merchant') {
      const brim = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.05, 0.56), robeMat);
      brim.position.y = 0.23;
      const cap = new THREE.Mesh(AssetCache.getBoxGeo(0.44, 0.16, 0.44), accentMat);
      cap.position.y = 0.32;
      const pearl = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.11, 0.06), AssetCache.getLambertMat('#2dd4bf'));
      pearl.position.set(0, 0.32, 0.23);
      this.headGroup.add(brim, cap, pearl);
    } else if (this.profession === 'decorator') {
      const band = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.07, 0.46), accentMat);
      band.position.y = 0.22;
      const flowerMat = AssetCache.getLambertMat('#fde047');
      const petalLeft = new THREE.Mesh(AssetCache.getBoxGeo(0.13, 0.13, 0.08), accentMat);
      petalLeft.position.set(-0.16, 0.27, 0.18);
      const petalRight = new THREE.Mesh(AssetCache.getBoxGeo(0.13, 0.13, 0.08), accentMat);
      petalRight.position.set(0.16, 0.27, 0.18);
      const centerGem = new THREE.Mesh(AssetCache.getBoxGeo(0.10, 0.10, 0.09), flowerMat);
      centerGem.position.set(0, 0.28, 0.21);
      this.headGroup.add(band, petalLeft, petalRight, centerGem);
    } else if (this.profession === 'miner') {
      const helmet = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.16, 0.46), AssetCache.getLambertMat('#334155'));
      helmet.position.y = 0.25;
      const lampRim = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.14, 0.06), AssetCache.getLambertMat('#475569'));
      lampRim.position.set(0, 0.25, 0.24);
      const lampLight = new THREE.Mesh(AssetCache.getBoxGeo(0.10, 0.10, 0.08), AssetCache.getLambertMat('#facc15'));
      lampLight.position.set(0, 0.25, 0.25);
      this.headGroup.add(helmet, lampRim, lampLight);
    }

    if (this.profession === 'fisherman' && this.fishingSpot) {
      const rodGroup = new THREE.Group();
      const rodMat = AssetCache.getLambertMat('#78350f');
      const reelMat = AssetCache.getLambertMat('#facc15');
      const lineMat = AssetCache.getLambertMat('#e2e8f0');
      const bobberMat = AssetCache.getLambertMat('#ef4444');
      const pole = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.05, 1.35), rodMat);
      pole.position.set(0, -0.36, 0.68);
      pole.rotation.x = -0.32;
      const reel = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.08, 0.08), reelMat);
      reel.position.set(0, -0.40, 0.24);
      const line = new THREE.Mesh(AssetCache.getBoxGeo(0.015, 1.25, 0.015), lineMat);
      line.position.set(0, -0.78, 1.28);
      const bobber = new THREE.Mesh(AssetCache.getBoxGeo(0.09, 0.12, 0.09), bobberMat);
      bobber.position.set(0, -1.42, 1.28);
      rodGroup.add(pole, reel, line, bobber);
      rodGroup.visible = false;
      this.fishingRodGroup = rodGroup;
      this.rightArm.add(rodGroup);
    } else if (this.workMode === 'mining' || this.profession === 'miner') {
      const pickaxeGroup = new THREE.Group();
      const handleMat = AssetCache.getLambertMat('#78350f');
      const headMat = AssetCache.getLambertMat('#94a3b8');
      const handle = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.65, 0.04), handleMat);
      handle.position.set(0, -0.15, 0.18);
      handle.rotation.x = 0.4;
      const pickHead = new THREE.Mesh(AssetCache.getBoxGeo(0.34, 0.08, 0.08), headMat);
      pickHead.position.set(0, 0.14, 0.30);
      pickaxeGroup.add(handle, pickHead);
      this.workToolGroup = pickaxeGroup;
      this.rightArm.add(pickaxeGroup);
    } else if (this.workMode === 'smithing') {
      const hammerGroup = new THREE.Group();
      const handleMat = AssetCache.getLambertMat('#78350f');
      const headMat = AssetCache.getLambertMat('#475569');
      const handle = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.46, 0.04), handleMat);
      handle.position.set(0, -0.12, 0.15);
      handle.rotation.x = 0.3;
      const headMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.12, 0.22), headMat);
      headMesh.position.set(0, 0.08, 0.26);
      hammerGroup.add(handle, headMesh);
      this.workToolGroup = hammerGroup;
      this.rightArm.add(hammerGroup);
    } else if (this.workMode === 'farming') {
      const hoeGroup = new THREE.Group();
      const handleMat = AssetCache.getLambertMat('#78350f');
      const bladeMat = AssetCache.getLambertMat('#94a3b8');
      const handle = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.68, 0.04), handleMat);
      handle.position.set(0, -0.15, 0.18);
      handle.rotation.x = 0.35;
      const blade = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.12, 0.04), bladeMat);
      blade.position.set(0, 0.14, 0.30);
      hoeGroup.add(handle, blade);
      this.workToolGroup = hoeGroup;
      this.rightArm.add(hoeGroup);
    }

    if (this.workMode === 'crate') {
      const crate = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.34, 0.38), AssetCache.getLambertMat('#b45309'));
      crate.position.set(0, 0.98, 0.32);
      const band1 = new THREE.Mesh(AssetCache.getBoxGeo(0.40, 0.04, 0.40), AssetCache.getLambertMat('#78350f'));
      band1.position.set(0, 1.08, 0.32);
      const band2 = new THREE.Mesh(AssetCache.getBoxGeo(0.40, 0.04, 0.40), AssetCache.getLambertMat('#78350f'));
      band2.position.set(0, 0.88, 0.32);
      const cGroup = new THREE.Group();
      cGroup.add(crate, band1, band2);
      this.crateGroup = cGroup;
      this.bodyGroup.add(cGroup);
    }

    const nameSprite = this._createVillagerNameplate(`${profMeta.title} ${this.name}`, profMeta.accentColor);

    this.bodyGroup.add(this.leftLeg, this.rightLeg, torso, sash, apron, this.leftArm, this.rightArm, this.headGroup);
    this.root.add(this.bodyGroup, nameSprite);
  }

  private _findInitialGroundSpawn(world: World, ax: number, az: number): { x: number; y: number; z: number } {
    // 1. Prefer exact road/plaza/pier ground near anchor
    for (let r = 0; r <= 5; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const tx = Math.floor(ax + dx) + 0.5;
          const tz = Math.floor(az + dz) + 0.5;
          const sy = world.findWalkableGroundY(tx, tz, this.preferredY);
          if (sy !== null && sy >= this.minWalkY && sy <= this.maxWalkY) {
            const ground = world.getBlock(Math.floor(tx), sy - 1, Math.floor(tz));
            if (this._isRoadOrPlazaGround(ground, sy)) {
              return { x: tx, y: sy, z: tz };
            }
          }
        }
      }
    }
    // 2. Secondary search: find ANY solid walkable block nearby (pier planks, stone, boardwalk)
    for (let r = 0; r <= 8; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const tx = Math.floor(ax + dx) + 0.5;
          const tz = Math.floor(az + dz) + 0.5;
          const sy = world.findWalkableGroundY(tx, tz, this.preferredY);
          if (sy !== null && sy >= this.minWalkY - 1 && sy <= this.maxWalkY + 1) {
            return { x: tx, y: sy, z: tz };
          }
        }
      }
    }
    const fallbackY = world.findWalkableGroundY(ax, az, this.preferredY);
    return {
      x: ax,
      y: fallbackY !== null ? fallbackY : this.preferredY,
      z: az,
    };
  }

  private _isRoadOrPlazaGround(blockId: number, groundSurfaceY: number): boolean {
    if (groundSurfaceY > this.maxWalkY || groundSurfaceY < this.minWalkY) return false;
    if (
      blockId === BLOCKS.COBBLESTONE ||
      blockId === BLOCKS.STONE ||
      blockId === BLOCKS.SAND ||
      blockId === BLOCKS.RAIL_TRACK
    ) {
      return true;
    }
    // Wooden piers/bridges, ship decks, white quartz, shell mosaic & prismarine plaza tiles
    if (
      blockId === BLOCKS.PLANKS ||
      blockId === BLOCKS.BIRCH_WOOD ||
      blockId === BLOCKS.WHITE_QUARTZ ||
      blockId === BLOCKS.SHELL_MOSAIC ||
      blockId === BLOCKS.PRISMARINE_BLOCK
    ) {
      return true;
    }
    // Farmers and outdoor villagers can walk on grass, dirt, and farmland
    if (this.allowGrassOrDirt) {
      if (
        blockId === BLOCKS.GRASS ||
        blockId === BLOCKS.DIRT ||
        blockId === BLOCKS.FARMLAND
      ) {
        return true;
      }
    }
    return false;
  }

  private _isBodyPassable(blockId: number): boolean {
    return (
      blockId === BLOCKS.AIR ||
      blockId === BLOCKS.DOOR_OPEN ||
      (!BLOCK_META[blockId]?.solid && blockId !== BLOCKS.WATER)
    );
  }

  private _canStepTo(
    world: World,
    wx: number,
    wz: number,
    roadOnly: boolean,
    allowNearDoor: boolean
  ): number | null {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const sy = world.findWalkableGroundY(ix, iz, Math.round(this.position.y));
    if (sy === null || sy < this.minWalkY || sy > this.maxWalkY) return null;
    if (Math.abs(sy - this.position.y) > 1.25) return null;

    const ground = world.getBlock(ix, sy - 1, iz);
    const nearDoor = Math.hypot(wx - this.doorPos.x, wz - this.doorPos.z) < 2.2;
    const nearHome = Math.hypot(wx - this.homePos.x, wz - this.homePos.z) < 2.6;
    if (roadOnly && !(allowNearDoor && (nearDoor || nearHome))) {
      if (!this._isRoadOrPlazaGround(ground, sy)) return null;
    }

    const r = 0.28;
    const offsets: Array<[number, number]> = [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ];
    for (const [ox, oz] of offsets) {
      const cx = Math.floor(wx + ox);
      const cz = Math.floor(wz + oz);
      const body = world.getBlock(cx, sy, cz);
      const head = world.getBlock(cx, sy + 1, cz);
      if (!this._isBodyPassable(body) || !this._isBodyPassable(head)) {
        return null;
      }
    }
    return sy;
  }

  private _pickRoadTarget(world: World): { x: number; z: number } | null {
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 1.2 + Math.random() * this.roamRadius;
      const tx = this.dayAnchor.x + Math.cos(angle) * dist;
      const tz = this.dayAnchor.z + Math.sin(angle) * dist;
      const sy = world.findWalkableGroundY(tx, tz, Math.round(this.position.y));
      if (sy === null || sy < this.minWalkY || sy > this.maxWalkY) continue;
      if (Math.abs(sy - this.position.y) > 2.2) continue;
      const ground = world.getBlock(Math.floor(tx), sy - 1, Math.floor(tz));
      if (!this._isRoadOrPlazaGround(ground, sy)) continue;
      const body = world.getBlock(Math.floor(tx), sy, Math.floor(tz));
      const head = world.getBlock(Math.floor(tx), sy + 1, Math.floor(tz));
      if (!this._isBodyPassable(body) || !this._isBodyPassable(head)) continue;
      return { x: tx, z: tz };
    }
    return null;
  }

  private _createVillagerNameplate(text: string, accentColor: string): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 52;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.beginPath();
    ctx.roundRect(10, 6, 236, 40, 10);
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 26);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.uniqueTextures.push(tex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.uniqueMaterials.push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 2.25, 0);
    sprite.scale.set(1.45, 0.32, 1);
    return sprite;
  }

  greet(playerPos: THREE.Vector3): void {
    this.greetTimer = 4.2;
    this.waveTimer = 2.0;
    this.isWalking = false;
    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.yaw = Math.atan2(dx, dz);
    }
  }

  update(dt: number, world: World, timeOfDay = 0.42, playerPos?: THREE.Vector3): void {
    const anchorChunkLoaded = Boolean(
      world.getChunk(Math.floor(this.dayAnchor.x / CHUNK_SIZE), Math.floor(this.dayAnchor.z / CHUNK_SIZE))
    );
    if (!anchorChunkLoaded) {
      if (this.fishingRodGroup) this.fishingRodGroup.visible = false;
      return;
    }
    if (!this.hasChunkSnapped) {
      this.hasChunkSnapped = true;
      const snapPos = this._findInitialGroundSpawn(world, this.dayAnchor.x, this.dayAnchor.z);
      this.position.set(snapPos.x, snapPos.y + 0.05, snapPos.z);
      this.lastSafeGround.copy(this.position);
      this.targetX = snapPos.x;
      this.targetZ = snapPos.z;
      this.root.position.copy(this.position);
    }

    // Strict ground snapping: never allow a villager to hover in air or sink below ground
    const curGroundY = world.findWalkableGroundY(this.position.x, this.position.z, Math.round(this.position.y));
    if (curGroundY !== null && curGroundY >= this.minWalkY - 1.5 && curGroundY <= this.maxWalkY + 1.5) {
      this.position.y = THREE.MathUtils.damp(this.position.y, curGroundY + 0.05, 18, dt);
      this.lastSafeGround.copy(this.position);
    } else {
      this.position.copy(this.lastSafeGround);
      this.isWalking = false;
      this.targetX = this.dayAnchor.x;
      this.targetZ = this.dayAnchor.z;
    }

    this.idleClock += dt;

    if (this.greetTimer > 0) {
      if (this.fishingRodGroup) this.fishingRodGroup.visible = false;
      this.greetTimer = Math.max(0, this.greetTimer - dt);
      if (playerPos) {
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        if (Math.hypot(dx, dz) > 0.05) {
          this.yaw = Math.atan2(dx, dz);
        }
      }
      if (this.waveTimer > 0) {
        this.waveTimer = Math.max(0, this.waveTimer - dt);
        this.rightArm.rotation.x = -2.35 + Math.sin(this.waveTimer * 12) * 0.45;
        this.rightArm.rotation.z = -0.35 - Math.cos(this.waveTimer * 12) * 0.22;
        this.headGroup.rotation.x = Math.sin(this.waveTimer * 6) * 0.1;
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.4 + Math.sin(this.idleClock * 2.1) * 0.04, 10, dt);
        this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0, 10, dt);
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, Math.sin(this.idleClock * 1.4) * 0.04, 10, dt);
      }
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 10, dt);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, Math.sin(this.idleClock * 2.2) * 0.014, 10, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.45 + Math.sin(this.idleClock * 2.1) * 0.04, 10, dt);
      this.root.position.copy(this.position);
      this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, this.yaw, dt * 10);
      return;
    }

    this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0, 10, dt);

    const isNight = timeOfDay < 0.23 || timeOfDay >= 0.77;
    let isActivelyFishing = false;
    let isActivelyWorking = false;

    // 1. Dynamic Harbor Porter Routine: Pier cargo loading <-> Liman Deposu delivery!
    if (this.workMode === 'crate') {
      isActivelyWorking = true;
      if (this.cratePatrolState === 'to_pier') {
        const dPier = Math.hypot(this.dayAnchor.x - this.position.x, this.dayAnchor.z - this.position.z);
        if (dPier > 0.6) {
          this.isWalking = true;
          this.targetX = this.dayAnchor.x;
          this.targetZ = this.dayAnchor.z;
        } else {
          this.isWalking = false;
          this.cratePatrolState = 'loading';
          this.crateTimer = 2.0;
        }
      } else if (this.cratePatrolState === 'loading') {
        this.isWalking = false;
        this.crateTimer -= dt;
        if (this.crateGroup) this.crateGroup.visible = false;
        if (this.crateTimer <= 0) {
          if (this.crateGroup) this.crateGroup.visible = true;
          this.cratePatrolState = 'to_warehouse';
        }
      } else if (this.cratePatrolState === 'to_warehouse') {
        if (this.crateGroup) this.crateGroup.visible = true;
        const dWh = Math.hypot(this.homePos.x - this.position.x, this.homePos.z - this.position.z);
        if (dWh > 0.8) {
          this.isWalking = true;
          this.targetX = this.homePos.x;
          this.targetZ = this.homePos.z;
        } else {
          this.isWalking = false;
          this.cratePatrolState = 'unloading';
          this.crateTimer = 2.5;
        }
      } else if (this.cratePatrolState === 'unloading') {
        this.isWalking = false;
        this.crateTimer -= dt;
        if (this.crateTimer <= 0) {
          if (this.crateGroup) this.crateGroup.visible = false;
          this.cratePatrolState = 'to_pier';
        }
      }
    } else if (this.fishingSpot) {
      // 2. Dynamic Fisherman Routine: Fishing at pier <-> Restocking market stalls!
      this.fishermanRestockTimer += dt;
      if (this.fishermanRestockTimer > 35.0 && !this.isDeliveringFish) {
        this.isDeliveringFish = true;
      }
      if (this.isDeliveringFish) {
        const dStall = Math.hypot(this.homePos.x - this.position.x, this.homePos.z - this.position.z);
        if (dStall > 0.8) {
          this.isWalking = true;
          this.targetX = this.homePos.x;
          this.targetZ = this.homePos.z;
        } else {
          this.isWalking = false;
          if (this.fishermanRestockTimer > 42.0) {
            this.isDeliveringFish = false;
            this.fishermanRestockTimer = 0;
          }
        }
      } else {
        const distSpot = Math.hypot(this.fishingSpot.x - this.position.x, this.fishingSpot.z - this.position.z);
        if (distSpot > 0.5) {
          this.isWalking = true;
          this.targetX = this.fishingSpot.x;
          this.targetZ = this.fishingSpot.z;
        } else {
          this.isWalking = false;
          this.yaw = this.fishingSpot.yaw;
          isActivelyFishing = true;
        }
      }
    } else if (this.workSpot) {
      const distSpot = Math.hypot(this.workSpot.x - this.position.x, this.workSpot.z - this.position.z);
      if (distSpot > 0.5) {
        this.isWalking = true;
        this.targetX = this.workSpot.x;
        this.targetZ = this.workSpot.z;
      } else {
        this.isWalking = false;
        this.yaw = this.workSpot.yaw;
        isActivelyWorking = true;
      }
    } else {
      const distHome = Math.hypot(this.homePos.x - this.position.x, this.homePos.z - this.position.z);
      const distAnchor = Math.hypot(this.dayAnchor.x - this.position.x, this.dayAnchor.z - this.position.z);
      this.wanderTimer -= dt;
      if (distHome < 2.2) {
        const doorX = Math.floor(this.doorPos.x);
        const doorY = Math.round(this.position.y);
        const doorZ = Math.floor(this.doorPos.z);
        if (world.getBlock(doorX, doorY, doorZ) === BLOCKS.DOOR_CLOSED) {
          world.setBlock(doorX, doorY, doorZ, BLOCKS.DOOR_OPEN, false, true);
        }
        this.isWalking = true;
        this.targetX = this.doorPos.x;
        this.targetZ = this.doorPos.z;
        this.wanderTimer = 1.6;
      } else if (distAnchor > this.roamRadius + 2.5) {
        this.isWalking = true;
        this.targetX = this.dayAnchor.x;
        this.targetZ = this.dayAnchor.z;
        this.wanderTimer = 2.0;
      } else if (this.wanderTimer <= 0) {
        this.wanderTimer = 2.4 + Math.random() * 3.2;
        if (Math.random() > 0.22) {
          const picked = this._pickRoadTarget(world);
          if (picked) {
            this.isWalking = true;
            this.targetX = picked.x;
            this.targetZ = picked.z;
          } else {
            this.isWalking = false;
          }
        } else {
          this.isWalking = false;
        }
      }
    }

    if (this.fishingRodGroup) {
      this.fishingRodGroup.visible = isActivelyFishing;
    }

    if (this.isWalking) {
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0, 12, dt);
      const dx = this.targetX - this.position.x;
      const dz = this.targetZ - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        this.isWalking = false;
      } else {
        const nx = dx / dist;
        const nz = dz / dist;
        const activeSpeed = isNight ? this.speed * 0.86 : this.speed;
        const step = Math.min(dist, activeSpeed * dt);
        const candX = this.position.x + nx * step;
        const candZ = this.position.z + nz * step;
        this.yaw = Math.atan2(nx, nz);

        const nextGroundY = this._canStepTo(world, candX, candZ, true, true);
        if (nextGroundY !== null) {
          this.position.x = candX;
          this.position.z = candZ;
          this.position.y = THREE.MathUtils.damp(this.position.y, nextGroundY + 0.05, 12, dt);
          const groundBlock = world.getBlock(Math.floor(candX), nextGroundY - 1, Math.floor(candZ));
          if (this._isRoadOrPlazaGround(groundBlock, nextGroundY)) {
            this.lastSafeGround.set(candX, nextGroundY + 0.05, candZ);
          }

          this.walkPhase += dt * (isNight ? 7.4 : 8.5);
          const swing = Math.sin(this.walkPhase) * 0.52;
          this.leftLeg.rotation.x = swing;
          this.rightLeg.rotation.x = -swing;

          if (this.workMode === 'crate') {
            this.leftArm.rotation.x = -1.25;
            this.rightArm.rotation.x = -1.25;
          } else {
            this.leftArm.rotation.x = -swing * 0.55;
            this.rightArm.rotation.x = swing * 0.55;
          }
          this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, Math.sin(this.idleClock * 0.85) * 0.14, 8, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 10, dt);
        } else {
          this.isWalking = false;
          this.wanderTimer = 0.15;
        }
      }
    } else if (isActivelyFishing) {
      this.fishingClock += dt;
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, Math.sin(this.idleClock * 2.1) * 0.015, 10, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.35 + Math.sin(this.idleClock * 2.1) * 0.03, 10, dt);
      const targetArmX = -0.78 + Math.sin(this.fishingClock * 2.1) * 0.07;
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, targetArmX, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, Math.sin(this.idleClock * 0.7) * 0.18, 8, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, Math.sin(this.idleClock * 1.2) * 0.04, 8, dt);
    } else if (isActivelyWorking || this.workMode === 'mining' || this.workMode === 'smithing' || this.workMode === 'farming' || this.workMode === 'sailor' || this.workMode === 'crate') {
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, Math.sin(this.idleClock * 2.2) * 0.015, 10, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 10, dt);

      if (this.workMode === 'crate') {
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -1.25, 10, dt);
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -1.25, 10, dt);
      } else if (this.workMode === 'mining' || this.profession === 'miner') {
        this.workClock += dt * 3.8;
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.4, 10, dt);
        const swing = -1.25 + Math.sin(this.workClock) * 0.75;
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, swing, 15, dt);
        this.headGroup.rotation.x = Math.sin(this.workClock) * 0.12;
      } else if (this.workMode === 'smithing') {
        this.workClock += dt * 4.2;
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.4, 10, dt);
        const tap = -1.1 + Math.sin(this.workClock) * 0.65;
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, tap, 15, dt);
      } else if (this.workMode === 'farming') {
        this.workClock += dt * 3.0;
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.3, 10, dt);
        const stroke = -0.9 + Math.sin(this.workClock) * 0.5;
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, stroke, 12, dt);
      } else if (this.workMode === 'sailor') {
        this.workClock += dt * 1.5;
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.45 + Math.sin(this.workClock * 1.4) * 0.08, 10, dt);
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.45 - Math.sin(this.workClock * 1.4) * 0.08, 10, dt);
        this.headGroup.rotation.y = Math.sin(this.workClock) * 0.45;
      }
    } else {
      // Smooth continuous idle breathing, head look-around & arm sway (never frozen)
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, Math.sin(this.idleClock * 2.3) * 0.018, 10, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
      const armBreath = Math.sin(this.idleClock * 2.3) * 0.055;
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.52 + armBreath, 10, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.52 - armBreath, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, Math.sin(this.idleClock * 0.85) * 0.34, 8, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, Math.sin(this.idleClock * 1.35) * 0.06, 8, dt);
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, this.yaw, dt * 8);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.uniqueTextures.forEach((t) => t.dispose());
    this.uniqueMaterials.forEach((m) => m.dispose());
    this.uniqueTextures = [];
    this.uniqueMaterials = [];
  }
}


