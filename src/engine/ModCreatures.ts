import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, SEA_LEVEL } from './constants';
import { World } from './World';

export type PetSpecies = 'cat' | 'dog' | 'unicorn';
export type DinoSpecies = 'brachiosaurus' | 'triceratops';

const PET_LABEL: Record<PetSpecies, string> = {
  cat: 'Yavru Kedi',
  dog: 'Yavru Köpek',
  unicorn: 'Sihirli Unicorn',
};

const DINO_LABEL: Record<DinoSpecies, string> = {
  brachiosaurus: 'Uzun Boyunlu Dino',
  triceratops: 'Boynuzlu Dino',
};

export class PetCompanion {
  public readonly id: string;
  public readonly species: PetSpecies;
  public readonly position = new THREE.Vector3();
  public readonly root = new THREE.Group();
  public yaw = 0;

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private tailMesh: THREE.Mesh | null = null;
  private legs: THREE.Mesh[] = [];
  private hornMesh: THREE.Mesh | null = null;
  private walkPhase = Math.random() * Math.PI * 2;
  private idleClock = Math.random() * Math.PI * 2;
  private heartPulseTimer = 0;
  private followOffsetAngle: number;
  private bodyHeight = 0.7;

  constructor(
    id: string,
    species: PetSpecies,
    startX: number,
    startZ: number,
    world: World,
    scene: THREE.Scene
  ) {
    this.id = id;
    this.species = species;
    this.followOffsetAngle =
      species === 'cat' ? -2.2 : species === 'dog' ? 2.2 : 3.0;

    const sy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(startX, startZ));
    this.position.set(startX, sy + 0.05, startZ);

    this._buildMesh();
    this.root.position.copy(this.position);
    scene.add(this.root);
  }

  private _buildMesh(): void {
    this.root.add(this.bodyPivot);

    if (this.species === 'cat') {
      this.bodyHeight = 0.52;
      const furMat = AssetCache.getLambertMat('#fbcfe8');
      const earMat = AssetCache.getLambertMat('#f472b6');
      const bellyMat = AssetCache.getLambertMat('#fff1f2');
      const eyeMat = AssetCache.getBasicMat('#1e1b2e');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.24, 0.48), furMat);
      torso.position.set(0, 0.28, 0);
      const belly = new THREE.Mesh(AssetCache.getBoxGeo(0.26, 0.08, 0.36), bellyMat);
      belly.position.set(0, 0.18, 0);

      this.headGroup.position.set(0, 0.44, 0.24);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.24, 0.26), furMat);
      const earL = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.12, 0.06), earMat);
      earL.position.set(-0.09, 0.16, 0.02);
      const earR = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.12, 0.06), earMat);
      earR.position.set(0.09, 0.16, 0.02);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.05, 0.03), eyeMat);
      eyeL.position.set(-0.06, 0.03, 0.13);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.05, 0.03), eyeMat);
      eyeR.position.set(0.06, 0.03, 0.13);
      const nose = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.03, 0.03), earMat);
      nose.position.set(0, -0.02, 0.14);
      this.headGroup.add(head, earL, earR, eyeL, eyeR, nose);

      this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.07, 0.34), earMat);
      this.tailMesh.position.set(0, 0.34, -0.34);
      this.tailMesh.rotation.x = 0.55;

      const legGeo = AssetCache.getBoxGeo(0.08, 0.18, 0.08);
      for (const [lx, lz] of [
        [-0.1, 0.16],
        [0.1, 0.16],
        [-0.1, -0.16],
        [0.1, -0.16],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, bellyMat);
        leg.position.set(lx, 0.09, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, belly, this.headGroup, this.tailMesh);
    } else if (this.species === 'dog') {
      this.bodyHeight = 0.6;
      const coatMat = AssetCache.getLambertMat('#d97706');
      const creamMat = AssetCache.getLambertMat('#fef3c7');
      const earMat = AssetCache.getLambertMat('#78350f');
      const collarMat = AssetCache.getLambertMat('#ec4899');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.28, 0.54), coatMat);
      torso.position.set(0, 0.32, 0);
      const collar = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.08, 0.1), collarMat);
      collar.position.set(0, 0.37, 0.22);

      this.headGroup.position.set(0, 0.48, 0.28);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.3, 0.26, 0.28), coatMat);
      const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.12, 0.12), creamMat);
      snout.position.set(0, -0.05, 0.16);
      const nose = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.05, 0.04), eyeMat);
      nose.position.set(0, -0.02, 0.22);
      const earL = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.16, 0.12), earMat);
      earL.position.set(-0.16, 0.02, 0);
      const earR = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.16, 0.12), earMat);
      earR.position.set(0.16, 0.02, 0);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.05, 0.03), eyeMat);
      eyeL.position.set(-0.07, 0.04, 0.14);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.05, 0.03), eyeMat);
      eyeR.position.set(0.07, 0.04, 0.14);
      this.headGroup.add(head, snout, nose, earL, earR, eyeL, eyeR);

      this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.08, 0.26), creamMat);
      this.tailMesh.position.set(0, 0.38, -0.34);
      this.tailMesh.rotation.x = 0.7;

      const legGeo = AssetCache.getBoxGeo(0.1, 0.2, 0.1);
      for (const [lx, lz] of [
        [-0.12, 0.18],
        [0.12, 0.18],
        [-0.12, -0.18],
        [0.12, -0.18],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, creamMat);
        leg.position.set(lx, 0.1, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, collar, this.headGroup, this.tailMesh);
    } else {
      // Magical Unicorn (rideable!)
      this.bodyHeight = 1.45;
      const bodyMat = AssetCache.getLambertMat('#fdf4ff');
      const maneMat = AssetCache.getLambertMat('#ec4899');
      const maneAltMat = AssetCache.getLambertMat('#38bdf8');
      const hoofMat = AssetCache.getLambertMat('#a855f7');
      const hornMat = AssetCache.getStandardMat('#facc15', {
        emissive: '#eab308',
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.2,
      });
      const eyeMat = AssetCache.getBasicMat('#312e81');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.52, 1.06), bodyMat);
      torso.position.set(0, 0.78, 0);

      const saddle = new THREE.Mesh(AssetCache.getBoxGeo(0.6, 0.09, 0.42), maneMat);
      saddle.position.set(0, 1.06, -0.04);

      const neck = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.46, 0.3), bodyMat);
      neck.position.set(0, 1.12, 0.42);
      neck.rotation.x = 0.28;

      const mane = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.44, 0.12), maneAltMat);
      mane.position.set(0, 1.14, 0.26);
      mane.rotation.x = 0.28;

      this.headGroup.position.set(0, 1.38, 0.56);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.3, 0.44), bodyMat);
      const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.2, 0.16), maneMat);
      snout.position.set(0, -0.04, 0.26);
      this.hornMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.36, 0.08), hornMat);
      this.hornMesh.position.set(0, 0.3, 0.12);
      this.hornMesh.rotation.x = 0.25;
      const earL = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.12, 0.07), bodyMat);
      earL.position.set(-0.1, 0.2, -0.1);
      const earR = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.12, 0.07), bodyMat);
      earR.position.set(0.1, 0.2, -0.1);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.06, 0.04), eyeMat);
      eyeL.position.set(-0.16, 0.04, 0.08);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.06, 0.04), eyeMat);
      eyeR.position.set(0.16, 0.04, 0.08);
      this.headGroup.add(head, snout, this.hornMesh, earL, earR, eyeL, eyeR);

      this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.42, 0.14), maneMat);
      this.tailMesh.position.set(0, 0.72, -0.6);
      this.tailMesh.rotation.x = 0.45;

      const legGeo = AssetCache.getBoxGeo(0.16, 0.56, 0.16);
      for (const [lx, lz] of [
        [-0.18, 0.36],
        [0.18, 0.36],
        [-0.18, -0.36],
        [0.18, -0.36],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, hoofMat);
        leg.position.set(lx, 0.28, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, saddle, neck, mane, this.headGroup, this.tailMesh);
    }
  }

  getInteractLabel(isMounted: boolean): string {
    if (this.species === 'unicorn') {
      return isMounted
        ? 'Unicorn (İnmek için İn butonuna bas)'
        : 'Sihirli Unicorn · Tıkla: Bin ve Hızlı Sür';
    }
    return `${PET_LABEL[this.species]} · Tıkla: Sev ve Kalp Çıkar`;
  }

  interact(isMounted: boolean): { action: 'heart' | 'mount' | 'dismount'; message: string } {
    this.heartPulseTimer = 0.55;
    if (this.species === 'unicorn') {
      if (isMounted) {
        return { action: 'dismount', message: 'Unicorn üzerinden indin!' };
      }
      return { action: 'mount', message: 'Sihirli Unicorn sırtına bindin! Çok hızlı gidiyorsun!' };
    }
    return {
      action: 'heart',
      message: `${PET_LABEL[this.species]} seni çok sevdi ve peşinden geliyor!`,
    };
  }

  getCenterHeight(): number {
    return this.bodyHeight * 0.55;
  }

  update(
    dt: number,
    world: World,
    playerPos: THREE.Vector3,
    playerYaw: number,
    isMounted: boolean,
    playerMoving: boolean
  ): void {
    this.idleClock += dt;
    if (this.heartPulseTimer > 0) {
      this.heartPulseTimer = Math.max(0, this.heartPulseTimer - dt);
    }

    if (this.species === 'unicorn' && isMounted) {
      this.position.set(playerPos.x, playerPos.y - 0.05, playerPos.z);
      this.yaw = playerYaw + Math.PI;
      this.root.rotation.y = this.yaw;
      this.root.position.copy(this.position);

      if (playerMoving) {
        this.walkPhase += dt * 13;
        const swing = Math.sin(this.walkPhase) * 0.55;
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
        this.legs[2].rotation.x = -swing;
        this.legs[3].rotation.x = swing;
      } else {
        for (const leg of this.legs) leg.rotation.x *= 0.82;
      }
      if (this.tailMesh) {
        this.tailMesh.rotation.z = Math.sin(performance.now() * 0.006) * 0.2;
      }
      return;
    }

    const desiredRadius = this.species === 'unicorn' ? 3.8 : 2.3;
    const goalX = playerPos.x + Math.sin(this.followOffsetAngle) * desiredRadius;
    const goalZ = playerPos.z + Math.cos(this.followOffsetAngle) * desiredRadius;

    const dx = goalX - this.position.x;
    const dz = goalZ - this.position.z;
    const dist = Math.hypot(dx, dz);

    // Teleport gently nearby if too far behind
    if (dist > 26) {
      const sy = Math.max(SEA_LEVEL + 1, world.findSurfaceY(goalX, goalZ));
      this.position.set(goalX, sy + 0.05, goalZ);
      this.root.position.copy(this.position);
      return;
    }

    let moving = false;
    if (dist > 1.25) {
      moving = true;
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 8);

      const speed = Math.min(5.6, Math.max(2.2, dist * 1.1));
      const nx = this.position.x + (dx / dist) * speed * dt;
      const nz = this.position.z + (dz / dist) * speed * dt;

      const curBlockY = Math.floor(this.position.y);
      const footBlock = world.getBlock(Math.floor(nx), curBlockY, Math.floor(nz));
      const headBlock = world.getBlock(Math.floor(nx), curBlockY + 1, Math.floor(nz));

      if (!BLOCK_META[footBlock]?.solid) {
        let floorY = curBlockY;
        while (floorY > 1 && !BLOCK_META[world.getBlock(Math.floor(nx), floorY - 1, Math.floor(nz))]?.solid) {
          floorY--;
        }
        this.position.x = nx;
        this.position.z = nz;
        this.position.y += (floorY - this.position.y) * Math.min(1, dt * 10);
      } else if (!BLOCK_META[headBlock]?.solid) {
        this.position.x = nx;
        this.position.z = nz;
        this.position.y += (curBlockY + 1 - this.position.y) * Math.min(1, dt * 10);
      }
    } else {
      const lookYaw = Math.atan2(playerPos.x - this.position.x, playerPos.z - this.position.z);
      let diff = lookYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 4);
    }

    this.root.rotation.y = this.yaw;

    if (moving) {
      this.walkPhase += dt * 11;
      const swing = Math.sin(this.walkPhase) * 0.45;
      if (this.legs.length >= 4) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
        this.legs[2].rotation.x = -swing;
        this.legs[3].rotation.x = swing;
      }
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 8, dt);
    } else {
      for (const leg of this.legs) leg.rotation.x *= 0.84;
      this.bodyPivot.position.y = THREE.MathUtils.damp(
        this.bodyPivot.position.y,
        Math.sin(this.idleClock * 2.5) * 0.015,
        10,
        dt
      );
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        Math.sin(this.idleClock * 0.95) * 0.24,
        8,
        dt
      );
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        Math.sin(this.idleClock * 1.6) * 0.07,
        8,
        dt
      );
    }

    if (this.tailMesh) {
      this.tailMesh.rotation.z = Math.sin(this.idleClock * 4.2 + this.walkPhase) * 0.28;
    }

    const bounce = this.heartPulseTimer > 0 ? Math.sin(this.heartPulseTimer * Math.PI * 4) * 0.16 : 0;
    this.root.position.set(this.position.x, this.position.y + bounce, this.position.z);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials are owned by AssetCache.
  }
}

export class DinosaurMob {
  public readonly id: string;
  public readonly species: DinoSpecies;
  public readonly homeCenter = new THREE.Vector3();
  public readonly position = new THREE.Vector3();
  public readonly root = new THREE.Group();
  public yaw = Math.random() * Math.PI * 2;

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private tailMesh!: THREE.Mesh;
  private legs: THREE.Mesh[] = [];
  private walkPhase = Math.random() * Math.PI * 2;
  private idleClock = Math.random() * Math.PI * 2;
  private wanderTimer = 1 + Math.random() * 2;
  private wallTurnCooldown = 0;
  private targetYaw = this.yaw;
  private isMoving = false;
  private heartPulseTimer = 0;
  private bodyHeight = 2.0;

  constructor(
    id: string,
    species: DinoSpecies,
    homeX: number,
    homeZ: number,
    world: World,
    scene: THREE.Scene
  ) {
    this.id = id;
    this.species = species;
    const sy = Math.max(SEA_LEVEL + 2, world.findSurfaceY(homeX, homeZ));
    this.homeCenter.set(homeX, sy, homeZ);
    this.position.set(homeX, sy + 0.05, homeZ);

    this._buildMesh();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  private _buildMesh(): void {
    this.root.add(this.bodyPivot);

    if (this.species === 'brachiosaurus') {
      this.bodyHeight = 2.45;
      const bodyMat = AssetCache.getLambertMat('#4ade80');
      const spotMat = AssetCache.getLambertMat('#16a34a');
      const bellyMat = AssetCache.getLambertMat('#bbf7d0');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.92, 0.84, 1.38), bodyMat);
      torso.position.set(0, 1.02, 0);
      const spot = new THREE.Mesh(AssetCache.getBoxGeo(0.95, 0.34, 0.44), spotMat);
      spot.position.set(0, 1.18, -0.15);
      const belly = new THREE.Mesh(AssetCache.getBoxGeo(0.76, 0.16, 1.12), bellyMat);
      belly.position.set(0, 0.58, 0);

      const neck = new THREE.Mesh(AssetCache.getBoxGeo(0.34, 1.25, 0.36), bodyMat);
      neck.position.set(0, 1.72, 0.62);
      neck.rotation.x = 0.15;

      this.headGroup.position.set(0, 2.38, 0.78);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.34, 0.52), bodyMat);
      const crest = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.12, 0.24), spotMat);
      crest.position.set(0, 0.2, -0.06);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.07, 0.05), eyeMat);
      eyeL.position.set(-0.21, 0.04, 0.1);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.07, 0.05), eyeMat);
      eyeR.position.set(0.21, 0.04, 0.1);
      this.headGroup.add(head, crest, eyeL, eyeR);

      this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.28, 0.92), spotMat);
      this.tailMesh.position.set(0, 0.92, -1.04);
      this.tailMesh.rotation.x = -0.2;

      const legGeo = AssetCache.getBoxGeo(0.28, 0.64, 0.28);
      for (const [lx, lz] of [
        [-0.28, 0.44],
        [0.28, 0.44],
        [-0.28, -0.44],
        [0.28, -0.44],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, spotMat);
        leg.position.set(lx, 0.32, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, spot, belly, neck, this.headGroup, this.tailMesh);
    } else {
      // Triceratops
      this.bodyHeight = 1.35;
      const bodyMat = AssetCache.getLambertMat('#fb923c');
      const frillMat = AssetCache.getLambertMat('#ea580c');
      const hornMat = AssetCache.getLambertMat('#fef3c7');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.84, 0.68, 1.16), bodyMat);
      torso.position.set(0, 0.72, 0);

      this.headGroup.position.set(0, 0.82, 0.72);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.46, 0.52), bodyMat);
      const frill = new THREE.Mesh(AssetCache.getBoxGeo(0.84, 0.66, 0.14), frillMat);
      frill.position.set(0, 0.18, -0.22);
      const hornL = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.08, 0.34), hornMat);
      hornL.position.set(-0.18, 0.18, 0.32);
      const hornR = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.08, 0.34), hornMat);
      hornR.position.set(0.18, 0.18, 0.32);
      const noseHorn = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.16, 0.08), hornMat);
      noseHorn.position.set(0, 0.1, 0.28);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.07, 0.05), eyeMat);
      eyeL.position.set(-0.28, 0.04, 0.12);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.07, 0.05), eyeMat);
      eyeR.position.set(0.28, 0.04, 0.12);
      this.headGroup.add(head, frill, hornL, hornR, noseHorn, eyeL, eyeR);

      this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.24, 0.68), frillMat);
      this.tailMesh.position.set(0, 0.68, -0.82);

      const legGeo = AssetCache.getBoxGeo(0.24, 0.44, 0.24);
      for (const [lx, lz] of [
        [-0.26, 0.36],
        [0.26, 0.36],
        [-0.26, -0.36],
        [0.26, -0.36],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, frillMat);
        leg.position.set(lx, 0.22, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, this.headGroup, this.tailMesh);
    }
  }

  getRiderHeightOffset(): number {
    return this.species === 'brachiosaurus' ? 1.38 : 1.02;
  }

  getInteractLabel(isMounted = false): string {
    if (isMounted) {
      return `${DINO_LABEL[this.species]} (İnmek için İn butonuna bas)`;
    }
    return `${DINO_LABEL[this.species]} · Tıkla: Sırtına Bin ve Gez`;
  }

  interact(isMounted = false): { action: 'mount' | 'dismount'; message: string } {
    this.heartPulseTimer = 0.6;
    if (isMounted) {
      return { action: 'dismount', message: `${DINO_LABEL[this.species]} üzerinden indin!` };
    }
    return {
      action: 'mount',
      message: `${DINO_LABEL[this.species]} sırtına bindin! Dev dinozorla dünyayı gez!`,
    };
  }

  getCenterHeight(): number {
    return this.bodyHeight * 0.5;
  }

  update(
    dt: number,
    world: World,
    playerPos?: THREE.Vector3,
    playerYaw = 0,
    isMounted = false,
    playerMoving = false
  ): void {
    this.idleClock += dt;
    if (this.wallTurnCooldown > 0) {
      this.wallTurnCooldown = Math.max(0, this.wallTurnCooldown - dt);
    }
    if (this.heartPulseTimer > 0) {
      this.heartPulseTimer = Math.max(0, this.heartPulseTimer - dt);
    }

    if (isMounted && playerPos) {
      this.position.set(playerPos.x, playerPos.y - 0.05, playerPos.z);
      this.yaw = playerYaw + Math.PI;
      this.root.rotation.y = this.yaw;
      this.root.position.copy(this.position);

      if (playerMoving) {
        this.walkPhase += dt * 8.5;
        const swing = Math.sin(this.walkPhase) * 0.45;
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
        this.legs[2].rotation.x = -swing;
        this.legs[3].rotation.x = swing;
      } else {
        for (const leg of this.legs) leg.rotation.x *= 0.85;
      }
      this.tailMesh.rotation.y = Math.sin(performance.now() * 0.004 + this.walkPhase) * 0.24;
      return;
    }

    this.wanderTimer -= dt;
    if (this.wanderTimer <= 0) {
      const distHome = Math.hypot(this.position.x - this.homeCenter.x, this.position.z - this.homeCenter.z);
      if (distHome > 16) {
        this.targetYaw = Math.atan2(this.homeCenter.x - this.position.x, this.homeCenter.z - this.position.z);
        this.isMoving = true;
        this.wanderTimer = 2.4 + Math.random() * 1.5;
      } else if (Math.random() < 0.65) {
        this.targetYaw = Math.random() * Math.PI * 2;
        this.isMoving = true;
        this.wanderTimer = 2.0 + Math.random() * 2.4;
      } else {
        this.isMoving = false;
        this.wanderTimer = 1.6 + Math.random() * 2.5;
      }
    }

    let diff = this.targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 4);
    this.root.rotation.y = this.yaw;

    if (this.isMoving) {
      const speed = 1.35;
      const nx = this.position.x + Math.sin(this.yaw) * speed * dt;
      const nz = this.position.z + Math.cos(this.yaw) * speed * dt;
      const curBlockY = Math.floor(this.position.y);
      const aheadFoot = world.getBlock(Math.floor(nx), curBlockY, Math.floor(nz));
      const aheadHead = world.getBlock(Math.floor(nx), curBlockY + 1, Math.floor(nz));
      const groundAhead = world.getBlock(Math.floor(nx), curBlockY - 1, Math.floor(nz));

      if (groundAhead === BLOCKS.WATER || aheadFoot === BLOCKS.WATER) {
        if (this.wallTurnCooldown <= 0) {
          this.targetYaw += Math.PI * (0.68 + Math.random() * 0.45);
          this.wallTurnCooldown = 0.45;
        }
      } else if (!BLOCK_META[aheadFoot]?.solid) {
        let floorY = curBlockY;
        while (floorY > 1 && !BLOCK_META[world.getBlock(Math.floor(nx), floorY - 1, Math.floor(nz))]?.solid) {
          floorY--;
        }
        if (Math.abs(floorY - this.position.y) <= 2.2) {
          this.position.x = nx;
          this.position.z = nz;
          this.position.y += (floorY - this.position.y) * Math.min(1, dt * 8);
        } else if (this.wallTurnCooldown <= 0) {
          this.targetYaw += Math.PI * (0.6 + Math.random() * 0.45);
          this.wallTurnCooldown = 0.45;
        }
      } else if (!BLOCK_META[aheadHead]?.solid) {
        this.position.x = nx;
        this.position.z = nz;
        this.position.y += (curBlockY + 1 - this.position.y) * Math.min(1, dt * 8);
      } else if (this.wallTurnCooldown <= 0) {
        this.targetYaw += Math.PI * (0.65 + Math.random() * 0.45);
        this.wallTurnCooldown = 0.45;
      }

      this.walkPhase += dt * 6;
      const swing = Math.sin(this.walkPhase) * 0.35;
      this.legs[0].rotation.x = swing;
      this.legs[1].rotation.x = -swing;
      this.legs[2].rotation.x = -swing;
      this.legs[3].rotation.x = swing;
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 8, dt);
    } else {
      for (const leg of this.legs) leg.rotation.x *= 0.88;
      this.bodyPivot.position.y = THREE.MathUtils.damp(
        this.bodyPivot.position.y,
        Math.sin(this.idleClock * 2.1) * 0.018,
        8,
        dt
      );
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        Math.sin(this.idleClock * 0.8) * 0.24,
        6,
        dt
      );
    }

    this.tailMesh.rotation.y = Math.sin(this.idleClock * 2.4 + this.walkPhase) * 0.2;
    this.headGroup.rotation.x = Math.sin(this.idleClock * 1.6 + this.walkPhase) * 0.07;
    const bounce = this.heartPulseTimer > 0 ? Math.sin(this.heartPulseTimer * Math.PI * 4) * 0.18 : 0;
    this.root.position.set(this.position.x, this.position.y + bounce, this.position.z);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials are owned by AssetCache.
  }
}

export class DolphinMob {
  public readonly id: string;
  public readonly position = new THREE.Vector3();
  public readonly root = new THREE.Group();
  public yaw = 0;

  private bodyPivot = new THREE.Group();
  private tailPivot = new THREE.Group();
  private swimPhase = Math.random() * Math.PI * 2;
  private leapTimer = 2 + Math.random() * 4;
  private leapProgress = 0;
  private heartPulseTimer = 0;
  private shoreTurnCooldown = 0;
  private homeCenter: { x: number; z: number };

  constructor(id: string, startX: number, startZ: number, scene: THREE.Scene) {
    this.id = id;
    this.homeCenter = { x: startX, z: startZ };
    this.position.set(startX, SEA_LEVEL - 0.65, startZ);
    this.yaw = Math.random() * Math.PI * 2;
    this._buildMesh();
    this.root.position.copy(this.position);
    scene.add(this.root);
  }

  private _buildMesh(): void {
    this.root.add(this.bodyPivot);

    const bodyMat = AssetCache.getLambertMat('#93c5fd');
    const bellyMat = AssetCache.getLambertMat('#f8fafc');
    const finMat = AssetCache.getLambertMat('#38bdf8');
    const eyeMat = AssetCache.getBasicMat('#0f172a');

    const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.34, 0.96), bodyMat);
    const belly = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.10, 0.88), bellyMat);
    belly.position.set(0, -0.15, 0);

    const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.22, 0.16, 0.34), bodyMat);
    snout.position.set(0, -0.04, 0.58);

    const dorsal = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.28, 0.24), finMat);
    dorsal.position.set(0, 0.28, -0.05);
    dorsal.rotation.x = -0.35;

    const flipL = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.06, 0.18), finMat);
    flipL.position.set(-0.30, -0.06, 0.16);
    flipL.rotation.z = -0.25;
    const flipR = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.06, 0.18), finMat);
    flipR.position.set(0.30, -0.06, 0.16);
    flipR.rotation.z = 0.25;

    const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.06, 0.06), eyeMat);
    eyeL.position.set(-0.21, 0.04, 0.34);
    const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.06, 0.06), eyeMat);
    eyeR.position.set(0.21, 0.04, 0.34);

    this.tailPivot.position.set(0, 0, -0.48);
    const tailShaft = new THREE.Mesh(AssetCache.getBoxGeo(0.20, 0.18, 0.36), bodyMat);
    tailShaft.position.set(0, 0, -0.16);
    const tailFluke = new THREE.Mesh(AssetCache.getBoxGeo(0.54, 0.06, 0.22), finMat);
    tailFluke.position.set(0, 0, -0.36);
    this.tailPivot.add(tailShaft, tailFluke);

    this.bodyPivot.add(torso, belly, snout, dorsal, flipL, flipR, eyeL, eyeR, this.tailPivot);
  }

  getInteractLabel(): string {
    return 'Dost Yunus · Tıkla: Sev ve Hız Gücü Al';
  }

  interact(): string {
    this.heartPulseTimer = 0.7;
    this.leapProgress = 0.01;
    return 'Dost Yunus neşeyle zıpladı ve seninle yüzüyor!';
  }

  getCenterHeight(): number {
    return 0.22;
  }

  update(dt: number, world: World, playerPos?: THREE.Vector3, playerInWater?: boolean): void {
    if (this.heartPulseTimer > 0) {
      this.heartPulseTimer = Math.max(0, this.heartPulseTimer - dt);
    }

    this.swimPhase += dt * 4.5;
    const distToPlayer = playerPos ? Math.hypot(this.position.x - playerPos.x, this.position.z - playerPos.z) : 999;
    const followPlayer = Boolean(playerPos && playerInWater && distToPlayer < 24);

    if (followPlayer && playerPos) {
      // Playfully follow and circle the player in water
      const targetYaw = Math.atan2(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const orbitOffset = distToPlayer < 4.5 ? 0.85 : 0;
      let diff = (targetYaw + orbitOffset) - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 3.5);
    } else {
      const distHome = Math.hypot(this.position.x - this.homeCenter.x, this.position.z - this.homeCenter.z);
      if (distHome > 16) {
        const targetYaw = Math.atan2(this.homeCenter.x - this.position.x, this.homeCenter.z - this.position.z);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 2.5);
      } else {
        this.yaw += Math.sin(this.swimPhase * 0.22) * 0.65 * dt;
      }
    }

    if (this.shoreTurnCooldown > 0) {
      this.shoreTurnCooldown = Math.max(0, this.shoreTurnCooldown - dt);
    }
    const speed = followPlayer ? 3.4 : 2.6;
    const nx = this.position.x + Math.sin(this.yaw) * speed * dt;
    const nz = this.position.z + Math.cos(this.yaw) * speed * dt;
    const aheadWater =
      world.getBlock(Math.floor(nx), SEA_LEVEL - 1, Math.floor(nz)) === BLOCKS.WATER ||
      world.getBlock(Math.floor(nx), SEA_LEVEL, Math.floor(nz)) === BLOCKS.WATER;
    if (aheadWater) {
      this.position.x = nx;
      this.position.z = nz;
    } else if (this.shoreTurnCooldown <= 0) {
      this.yaw += Math.PI * (0.75 + Math.random() * 0.45);
      this.shoreTurnCooldown = 0.35;
    }

    this.leapTimer -= dt;
    if (this.leapTimer <= 0 && this.leapProgress === 0) {
      this.leapProgress = 0.01;
      this.leapTimer = 4.5 + Math.random() * 5.0;
    }

    let leapY = 0;
    let pitch = 0;
    if (this.leapProgress > 0) {
      this.leapProgress += dt * 0.95;
      if (this.leapProgress >= 1) {
        this.leapProgress = 0;
      } else {
        leapY = Math.sin(this.leapProgress * Math.PI) * 1.65;
        pitch = -Math.cos(this.leapProgress * Math.PI) * 0.55;
      }
    }

    this.tailPivot.rotation.x = Math.sin(this.swimPhase * 1.4) * 0.35;
    this.bodyPivot.rotation.x = pitch;
    this.root.rotation.y = this.yaw;
    this.root.position.set(
      this.position.x,
      SEA_LEVEL - 0.55 + Math.sin(this.swimPhase * 0.7) * 0.16 + leapY,
      this.position.z
    );
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials are owned by AssetCache.
  }
}

