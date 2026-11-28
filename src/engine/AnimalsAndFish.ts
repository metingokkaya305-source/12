import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, SEA_LEVEL } from './constants';
import { World } from './World';

export type AnimalSpecies = 'cow' | 'chicken' | 'sheep' | 'pig';

const SPECIES_LABEL: Record<AnimalSpecies, string> = {
  cow: 'İnek',
  chicken: 'Tavuk',
  sheep: 'Koyun',
  pig: 'Domuz',
};

export class EggPickup {
  public readonly id: string;
  public readonly position: THREE.Vector3;
  public readonly root: THREE.Group;
  private phase = Math.random() * Math.PI * 2;
  private disposed = false;

  constructor(x: number, y: number, z: number, scene: THREE.Scene) {
    this.id = `egg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.position = new THREE.Vector3(x, y, z);
    this.root = new THREE.Group();
    this.root.position.copy(this.position);

    const shellMat = AssetCache.getLambertMat('#fef3c7');
    const tipMat = AssetCache.getLambertMat('#fde68a');

    const body = new THREE.Mesh(AssetCache.getBoxGeo(0.22, 0.26, 0.22), shellMat);
    body.position.y = 0.16;
    const top = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.08, 0.14), tipMat);
    top.position.y = 0.31;

    this.root.add(body, top);
    scene.add(this.root);
  }

  update(dt: number): void {
    if (this.disposed) return;
    this.phase += dt * 3.4;
    this.root.position.set(
      this.position.x,
      this.position.y + Math.sin(this.phase) * 0.05,
      this.position.z
    );
    this.root.rotation.y += dt * 1.4;
  }

  dispose(scene: THREE.Scene): void {
    if (this.disposed) return;
    this.disposed = true;
    scene.remove(this.root);
  }
}

export class FarmAnimal {
  public readonly id: string;
  public readonly species: AnimalSpecies;
  public readonly position: THREE.Vector3;
  public readonly homeCenter: THREE.Vector3;
  public readonly root = new THREE.Group();
  public yaw = Math.random() * Math.PI * 2;
  public followTimer = 0;
  public milkCooldown = 0;
  public woolCooldown = 0;
  public eggTimer = 14 + Math.random() * 20;
  public alive = true;
  public respawnTimer = 0;
  public hp: number;
  public maxHp: number;

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private wings: THREE.Mesh[] = [];
  private walkPhase = Math.random() * Math.PI * 2;
  private idleClock = Math.random() * Math.PI * 2;
  private wanderTimer = 1 + Math.random() * 3;
  private wallTurnCooldown = 0;
  private isMoving = false;
  private targetYaw = this.yaw;
  private hitFlashTimer = 0;
  private heartPulseTimer = 0;
  private bodyHeight = 0.9;

  constructor(
    id: string,
    species: AnimalSpecies,
    homeX: number,
    homeZ: number,
    world: World,
    scene: THREE.Scene
  ) {
    this.id = id;
    this.species = species;
    this.maxHp = species === 'chicken' ? 2 : 3;
    this.hp = this.maxHp;

    const surfY = Math.max(SEA_LEVEL + 2, world.findSurfaceY(homeX, homeZ));
    this.homeCenter = new THREE.Vector3(homeX, surfY, homeZ);
    this.position = new THREE.Vector3(homeX, surfY + 0.05, homeZ);

    this._buildMesh();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  private _buildMesh(): void {
    this.root.add(this.bodyPivot);

    if (this.species === 'cow') {
      this.bodyHeight = 1.05;
      const whiteMat = AssetCache.getLambertMat('#f8fafc');
      const spotMat = AssetCache.getLambertMat('#451a03');
      const snoutMat = AssetCache.getLambertMat('#fbcfe8');
      const hornMat = AssetCache.getLambertMat('#e2e8f0');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.62, 0.56, 0.92), whiteMat);
      torso.position.set(0, 0.62, 0);
      const spot1 = new THREE.Mesh(AssetCache.getBoxGeo(0.64, 0.28, 0.34), spotMat);
      spot1.position.set(0, 0.72, -0.15);
      const spot2 = new THREE.Mesh(AssetCache.getBoxGeo(0.64, 0.22, 0.26), spotMat);
      spot2.position.set(0, 0.56, 0.26);

      this.headGroup.position.set(0, 0.84, 0.52);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.4, 0.42), spotMat);
      const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.18, 0.14), snoutMat);
      snout.position.set(0, -0.09, 0.22);
      const hornL = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.14, 0.08), hornMat);
      hornL.position.set(-0.2, 0.22, 0.02);
      const hornR = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.14, 0.08), hornMat);
      hornR.position.set(0.2, 0.22, 0.02);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeL.position.set(-0.12, 0.07, 0.21);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeR.position.set(0.12, 0.07, 0.21);
      this.headGroup.add(head, snout, hornL, hornR, eyeL, eyeR);

      const legGeo = AssetCache.getBoxGeo(0.18, 0.38, 0.18);
      const legCoords: Array<[number, number]> = [
        [-0.19, 0.3],
        [0.19, 0.3],
        [-0.19, -0.3],
        [0.19, -0.3],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(legGeo, spotMat);
        leg.position.set(lx, 0.19, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, spot1, spot2, this.headGroup);
    } else if (this.species === 'sheep') {
      this.bodyHeight = 0.9;
      const woolMat = AssetCache.getLambertMat('#f1f5f9');
      const faceMat = AssetCache.getLambertMat('#fed7aa');
      const hoofMat = AssetCache.getLambertMat('#94a3b8');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const wool = new THREE.Mesh(AssetCache.getBoxGeo(0.64, 0.52, 0.82), woolMat);
      wool.position.set(0, 0.56, 0);

      this.headGroup.position.set(0, 0.68, 0.46);
      const woolTop = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.16, 0.34), woolMat);
      woolTop.position.set(0, 0.18, -0.02);
      const face = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.3, 0.34), faceMat);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeL.position.set(-0.09, 0.04, 0.17);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeR.position.set(0.09, 0.04, 0.17);
      this.headGroup.add(woolTop, face, eyeL, eyeR);

      const legGeo = AssetCache.getBoxGeo(0.16, 0.34, 0.16);
      for (const [lx, lz] of [
        [-0.18, 0.25],
        [0.18, 0.25],
        [-0.18, -0.25],
        [0.18, -0.25],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, hoofMat);
        leg.position.set(lx, 0.17, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(wool, this.headGroup);
    } else if (this.species === 'pig') {
      this.bodyHeight = 0.78;
      const pinkMat = AssetCache.getLambertMat('#f9a8d4');
      const snoutMat = AssetCache.getLambertMat('#f472b6');
      const nostrilMat = AssetCache.getBasicMat('#831843');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.54, 0.44, 0.76), pinkMat);
      torso.position.set(0, 0.46, 0);

      this.headGroup.position.set(0, 0.55, 0.44);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.4, 0.36, 0.38), pinkMat);
      const snout = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.16, 0.12), snoutMat);
      snout.position.set(0, -0.05, 0.21);
      const nosL = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.06, 0.03), nostrilMat);
      nosL.position.set(-0.05, -0.05, 0.27);
      const nosR = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.06, 0.03), nostrilMat);
      nosR.position.set(0.05, -0.05, 0.27);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeL.position.set(-0.12, 0.07, 0.19);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.06, 0.04), eyeMat);
      eyeR.position.set(0.12, 0.07, 0.19);
      this.headGroup.add(head, snout, nosL, nosR, eyeL, eyeR);

      const legGeo = AssetCache.getBoxGeo(0.16, 0.26, 0.16);
      for (const [lx, lz] of [
        [-0.17, 0.24],
        [0.17, 0.24],
        [-0.17, -0.24],
        [0.17, -0.24],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, pinkMat);
        leg.position.set(lx, 0.13, lz);
        this.legs.push(leg);
        this.bodyPivot.add(leg);
      }

      this.bodyPivot.add(torso, this.headGroup);
    } else {
      // chicken
      this.bodyHeight = 0.56;
      const whiteMat = AssetCache.getLambertMat('#ffffff');
      const wingMat = AssetCache.getLambertMat('#e2e8f0');
      const beakMat = AssetCache.getLambertMat('#f59e0b');
      const combMat = AssetCache.getLambertMat('#ef4444');
      const eyeMat = AssetCache.getBasicMat('#0f172a');

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.32, 0.28, 0.42), whiteMat);
      torso.position.set(0, 0.28, 0);

      const wingL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.18, 0.28), wingMat);
      wingL.position.set(-0.19, 0.29, 0);
      const wingR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.18, 0.28), wingMat);
      wingR.position.set(0.19, 0.29, 0);
      this.wings.push(wingL, wingR);

      this.headGroup.position.set(0, 0.48, 0.18);
      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.22, 0.22, 0.22), whiteMat);
      const beak = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.08, 0.12), beakMat);
      beak.position.set(0, -0.02, 0.14);
      const comb = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.08, 0.14), combMat);
      comb.position.set(0, 0.14, 0.02);
      const wattle = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.07, 0.06), combMat);
      wattle.position.set(0, -0.08, 0.11);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.04, 0.04), eyeMat);
      eyeL.position.set(-0.09, 0.04, 0.1);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.04, 0.04), eyeMat);
      eyeR.position.set(0.09, 0.04, 0.1);
      this.headGroup.add(head, beak, comb, wattle, eyeL, eyeR);

      const legGeo = AssetCache.getBoxGeo(0.06, 0.16, 0.06);
      const legL = new THREE.Mesh(legGeo, beakMat);
      legL.position.set(-0.08, 0.08, 0);
      const legR = new THREE.Mesh(legGeo, beakMat);
      legR.position.set(0.08, 0.08, 0);
      this.legs.push(legL, legR);

      this.bodyPivot.add(torso, wingL, wingR, legL, legR, this.headGroup);
    }
  }

  getInteractLabel(heldId: number): string {
    const base = SPECIES_LABEL[this.species];
    if (this.species === 'cow') {
      if (heldId === BLOCKS.BUCKET) {
        return this.milkCooldown > 0
          ? `${base} (Süt hazırlanıyor)`
          : `${base} · Tıkla: Süt Sağ`;
      }
      if (heldId === BLOCKS.WHEAT_ITEM) {
        return `${base} · Tıkla: Buğdayla Besle`;
      }
      return `${base} (Kova ile süt sağ / Buğdayla sev)`;
    }
    if (this.species === 'sheep') {
      if (heldId === BLOCKS.WHEAT_ITEM) {
        return `${base} · Tıkla: Buğdayla Besle`;
      }
      return this.woolCooldown > 0
        ? `${base} (Yünü uzuyor)`
        : `${base} · Tıkla: Yün Topla`;
    }
    if (this.species === 'pig') {
      if (heldId === BLOCKS.CARROT_ITEM || heldId === BLOCKS.POTATO_ITEM) {
        return `${base} · Tıkla: Besle`;
      }
      return `${base}`;
    }
    return `${base} (Yumurta bırakır)`;
  }

  triggerHeart(): void {
    this.followTimer = 14.0;
    this.heartPulseTimer = 0.5;
  }

  triggerHurt(): boolean {
    this.hp -= 1;
    this.hitFlashTimer = 0.25;
    if (this.hp <= 0) {
      this.alive = false;
      this.respawnTimer = 22.0;
      this.root.visible = false;
      return true;
    }
    return false;
  }

  update(
    dt: number,
    world: World,
    playerPos: THREE.Vector3
  ): { laidEggAt?: { x: number; y: number; z: number } } {
    this.idleClock += dt;
    if (this.wallTurnCooldown > 0) this.wallTurnCooldown = Math.max(0, this.wallTurnCooldown - dt);
    if (this.milkCooldown > 0) this.milkCooldown = Math.max(0, this.milkCooldown - dt);
    if (this.woolCooldown > 0) this.woolCooldown = Math.max(0, this.woolCooldown - dt);
    if (this.followTimer > 0) this.followTimer = Math.max(0, this.followTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.heartPulseTimer > 0) this.heartPulseTimer = Math.max(0, this.heartPulseTimer - dt);

    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.alive = true;
        this.hp = this.maxHp;
        const rx = this.homeCenter.x + (Math.random() - 0.5) * 4;
        const rz = this.homeCenter.z + (Math.random() - 0.5) * 4;
        const ry = Math.max(SEA_LEVEL + 2, world.findSurfaceY(rx, rz));
        this.position.set(rx, ry + 0.05, rz);
        this.root.position.copy(this.position);
        this.root.visible = true;
      }
      return {};
    }

    const result: { laidEggAt?: { x: number; y: number; z: number } } = {};

    // Chickens periodically lay eggs on dry grass/dirt
    if (this.species === 'chicken') {
      this.eggTimer -= dt;
      if (this.eggTimer <= 0) {
        this.eggTimer = 28 + Math.random() * 24;
        const groundB = world.getBlock(
          Math.floor(this.position.x),
          Math.floor(this.position.y - 0.5),
          Math.floor(this.position.z)
        );
        if (groundB === BLOCKS.GRASS || groundB === BLOCKS.DIRT) {
          result.laidEggAt = {
            x: this.position.x,
            y: this.position.y + 0.02,
            z: this.position.z,
          };
        }
      }
    }

    const distToPlayer = Math.hypot(
      playerPos.x - this.position.x,
      playerPos.z - this.position.z
    );

    if (this.followTimer > 0 && distToPlayer > 2.2 && distToPlayer < 24) {
      this.targetYaw = Math.atan2(
        playerPos.x - this.position.x,
        playerPos.z - this.position.z
      );
      this.isMoving = true;
    } else if (this.followTimer > 0 && distToPlayer <= 2.2) {
      this.targetYaw = Math.atan2(
        playerPos.x - this.position.x,
        playerPos.z - this.position.z
      );
      this.isMoving = false;
    } else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        const distHome = Math.hypot(
          this.position.x - this.homeCenter.x,
          this.position.z - this.homeCenter.z
        );
        if (distHome > 14) {
          this.targetYaw = Math.atan2(
            this.homeCenter.x - this.position.x,
            this.homeCenter.z - this.position.z
          );
          this.isMoving = true;
          this.wanderTimer = 2.0 + Math.random() * 1.5;
        } else if (Math.random() < 0.58) {
          this.targetYaw = Math.random() * Math.PI * 2;
          this.isMoving = true;
          this.wanderTimer = 1.6 + Math.random() * 2.4;
        } else {
          this.isMoving = false;
          this.wanderTimer = 1.8 + Math.random() * 3.0;
        }
      }
    }

    // Smooth rotation
    let diff = this.targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 6);
    this.root.rotation.y = this.yaw;

    if (this.isMoving) {
      const speed = this.followTimer > 0 ? 2.45 : this.species === 'chicken' ? 1.5 : 1.25;
      const nx = this.position.x + Math.sin(this.yaw) * speed * dt;
      const nz = this.position.z + Math.cos(this.yaw) * speed * dt;

      const curBlockY = Math.floor(this.position.y);
      const aheadFoot = world.getBlock(Math.floor(nx), curBlockY, Math.floor(nz));
      const aheadHead = world.getBlock(Math.floor(nx), curBlockY + 1, Math.floor(nz));
      const groundAhead = world.getBlock(Math.floor(nx), curBlockY - 1, Math.floor(nz));

      const footMeta = BLOCK_META[aheadFoot];
      const headMeta = BLOCK_META[aheadHead];

      // Avoid deep water and walls smoothly without rapid spinning
      if (groundAhead === BLOCKS.WATER || aheadFoot === BLOCKS.WATER) {
        if (this.wallTurnCooldown <= 0) {
          this.targetYaw += Math.PI * (0.7 + Math.random() * 0.45);
          this.wallTurnCooldown = 0.45;
        }
      } else if (!footMeta?.solid) {
        // Check step down safely
        let floorY = curBlockY;
        while (floorY > 1 && !BLOCK_META[world.getBlock(Math.floor(nx), floorY - 1, Math.floor(nz))]?.solid) {
          floorY--;
        }
        if (Math.abs(floorY - this.position.y) <= 2.2) {
          this.position.x = nx;
          this.position.z = nz;
          this.position.y += (floorY - this.position.y) * Math.min(1, dt * 10);
        } else if (this.wallTurnCooldown <= 0) {
          this.targetYaw += Math.PI * (0.65 + Math.random() * 0.4);
          this.wallTurnCooldown = 0.45;
        }
      } else if (!headMeta?.solid) {
        // Step up 1 block
        this.position.x = nx;
        this.position.z = nz;
        this.position.y += (curBlockY + 1 - this.position.y) * Math.min(1, dt * 10);
      } else if (this.wallTurnCooldown <= 0) {
        this.targetYaw += Math.PI * (0.65 + Math.random() * 0.45);
        this.wallTurnCooldown = 0.45;
      }
    }

    // Leg & wing animation
    if (this.isMoving) {
      this.walkPhase += dt * (this.species === 'chicken' ? 11 : 7.5);
      const swing = Math.sin(this.walkPhase) * 0.45;
      if (this.legs.length >= 4) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
        this.legs[2].rotation.x = -swing;
        this.legs[3].rotation.x = swing;
      } else if (this.legs.length === 2) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
      }
      if (this.wings.length === 2) {
        this.wings[0].rotation.z = Math.abs(Math.sin(this.walkPhase)) * 0.35;
        this.wings[1].rotation.z = -Math.abs(Math.sin(this.walkPhase)) * 0.35;
      }
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0, 10, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 8, dt);
    } else {
      for (const leg of this.legs) leg.rotation.x *= 0.85;
      for (const wing of this.wings) wing.rotation.z *= 0.85;
      this.bodyPivot.position.y = THREE.MathUtils.damp(
        this.bodyPivot.position.y,
        Math.sin(this.idleClock * 2.4) * 0.014,
        10,
        dt
      );
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        Math.sin(this.idleClock * 0.9) * 0.28,
        8,
        dt
      );
    }

    this.headGroup.rotation.x = Math.sin(this.idleClock * 1.8) * 0.09;
    const bounce = this.heartPulseTimer > 0 ? Math.sin(this.heartPulseTimer * Math.PI * 4) * 0.14 : 0;
    const hurtScale = this.hitFlashTimer > 0 ? 1.08 : 1.0;
    this.root.position.set(this.position.x, this.position.y + bounce, this.position.z);
    this.root.scale.setScalar(hurtScale);

    return result;
  }

  getCenterHeight(): number {
    return this.bodyHeight * 0.55;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials are owned by AssetCache.
  }
}

export class SwimmingFish {
  public readonly position = new THREE.Vector3();
  public readonly anchor = new THREE.Vector3();
  public readonly root = new THREE.Group();
  private tailMesh!: THREE.Mesh;
  private yaw = Math.random() * Math.PI * 2;
  private phase = Math.random() * Math.PI * 2;
  private speed: number;
  private targetDepth: number;

  constructor(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    stripeHex: string,
    scene: THREE.Scene
  ) {
    this.anchor.set(x, y, z);
    this.position.set(x, y, z);
    this.targetDepth = y;
    this.speed = 1.2 + Math.random() * 0.9;

    const bodyMat = AssetCache.getLambertMat(colorHex);
    const stripeMat = AssetCache.getLambertMat(stripeHex);
    const eyeMat = AssetCache.getBasicMat('#0f172a');

    const body = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.2, 0.38), bodyMat);
    const stripe = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.22, 0.1), stripeMat);
    stripe.position.z = 0.02;
    const finTop = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.1, 0.16), stripeMat);
    finTop.position.set(0, 0.13, -0.02);

    this.tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.18, 0.16), stripeMat);
    this.tailMesh.position.set(0, 0, -0.25);

    const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.04, 0.04), eyeMat);
    eyeL.position.set(-0.09, 0.03, 0.13);
    const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.04, 0.04, 0.04), eyeMat);
    eyeR.position.set(0.09, 0.03, 0.13);

    this.root.add(body, stripe, finTop, this.tailMesh, eyeL, eyeR);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  update(dt: number, world: World): void {
    this.phase += dt * 7.5;
    this.tailMesh.rotation.y = Math.sin(this.phase) * 0.45;
    this.yaw += Math.sin(this.phase * 0.18) * dt * 0.55;

    const nx = this.position.x + Math.sin(this.yaw) * this.speed * dt;
    const nz = this.position.z + Math.cos(this.yaw) * this.speed * dt;
    const ny = this.targetDepth + Math.sin(this.phase * 0.35) * 0.18;

    const bAt = world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
    const bAbove = world.getBlock(Math.floor(nx), Math.floor(ny + 0.55), Math.floor(nz));
    const distAnchor = Math.hypot(nx - this.anchor.x, nz - this.anchor.z);

    if ((bAt === BLOCKS.WATER || bAbove === BLOCKS.WATER) && distAnchor < 18) {
      this.position.set(nx, ny, nz);
    } else {
      this.yaw = Math.atan2(this.anchor.x - this.position.x, this.anchor.z - this.position.z) + (Math.random() - 0.5) * 0.8;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials are owned by AssetCache.
  }
}
