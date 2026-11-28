import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { World } from './World';

export type PollinatorKind = 'butterfly' | 'bee';

interface ButterflyPalette {
  primary: string;
  accent: string;
}

const BUTTERFLY_PALETTES: ButterflyPalette[] = [
  { primary: '#fb923c', accent: '#fef08a' }, // Monarch orange & gold
  { primary: '#38bdf8', accent: '#bae6fd' }, // Sky morpho blue
  { primary: '#f472b6', accent: '#fbcfe8' }, // Rose pink
  { primary: '#facc15', accent: '#fef9c3' }, // Sunny sulphur yellow
  { primary: '#c084fc', accent: '#e9d5ff' }, // Lavender violet
  { primary: '#34d399', accent: '#a7f3d0' }, // Mint emerald
];

const _nearbyFlowerScratch: Array<{ x: number; y: number; z: number }> = [];

class PollinatorEntity {
  public readonly id: string;
  public readonly kind: PollinatorKind;
  public readonly root: THREE.Group;
  public readonly position = new THREE.Vector3();

  private readonly anchorX: number;
  private readonly anchorZ: number;
  private readonly leftWingPivot: THREE.Group;
  private readonly rightWingPivot: THREE.Group;
  private readonly target = new THREE.Vector3();
  private phase: number;
  private retargetTimer = 0;
  private hoverTimer = 0;
  private wingPhase = 0;
  private readonly speed: number;

  constructor(
    id: string,
    kind: PollinatorKind,
    anchorX: number,
    anchorZ: number,
    paletteIdx: number,
    world: World,
    scene: THREE.Scene
  ) {
    this.id = id;
    this.kind = kind;
    this.anchorX = anchorX;
    this.anchorZ = anchorZ;
    this.phase = ((paletteIdx * 1.73) % (Math.PI * 2));
    this.wingPhase = this.phase * 2.1;
    this.speed = kind === 'bee' ? 2.55 : 1.75;

    this.root = new THREE.Group();
    this.leftWingPivot = new THREE.Group();
    this.rightWingPivot = new THREE.Group();

    if (kind === 'butterfly') {
      const pal = BUTTERFLY_PALETTES[paletteIdx % BUTTERFLY_PALETTES.length];
      const bodyMat = AssetCache.getStandardMat('#1e293b', { roughness: 0.7 });
      const wingMat = AssetCache.getStandardMat(pal.primary, {
        roughness: 0.42,
        emissive: pal.primary,
        emissiveIntensity: 0.14,
      });
      const spotMat = AssetCache.getStandardMat(pal.accent, {
        roughness: 0.4,
        emissive: pal.accent,
        emissiveIntensity: 0.18,
      });

      // Slender body + tiny antennae
      const body = new THREE.Mesh(AssetCache.getBoxGeo(0.055, 0.055, 0.24), bodyMat);
      const antL = new THREE.Mesh(AssetCache.getBoxGeo(0.018, 0.05, 0.018), bodyMat);
      antL.position.set(-0.025, 0.045, 0.12);
      antL.rotation.x = 0.45;
      const antR = new THREE.Mesh(AssetCache.getBoxGeo(0.018, 0.05, 0.018), bodyMat);
      antR.position.set(0.025, 0.045, 0.12);
      antR.rotation.x = 0.45;
      this.root.add(body, antL, antR);

      // Left forewing & hindwing
      this.leftWingPivot.position.set(-0.028, 0.02, 0);
      const lwFore = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.018, 0.14), wingMat);
      lwFore.position.set(-0.095, 0, 0.045);
      const lwSpot = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.022, 0.06), spotMat);
      lwSpot.position.set(-0.11, 0.002, 0.05);
      const lwHind = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.018, 0.11), wingMat);
      lwHind.position.set(-0.075, 0, -0.065);
      this.leftWingPivot.add(lwFore, lwSpot, lwHind);

      // Right forewing & hindwing
      this.rightWingPivot.position.set(0.028, 0.02, 0);
      const rwFore = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.018, 0.14), wingMat);
      rwFore.position.set(0.095, 0, 0.045);
      const rwSpot = new THREE.Mesh(AssetCache.getBoxGeo(0.07, 0.022, 0.06), spotMat);
      rwSpot.position.set(0.11, 0.002, 0.05);
      const rwHind = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.018, 0.11), wingMat);
      rwHind.position.set(0.075, 0, -0.065);
      this.rightWingPivot.add(rwFore, rwSpot, rwHind);

      this.root.add(this.leftWingPivot, this.rightWingPivot);
    } else {
      // Fuzzy tiny golden & dark-striped bee
      const yellowMat = AssetCache.getStandardMat('#facc15', {
        roughness: 0.5,
        emissive: '#eab308',
        emissiveIntensity: 0.12,
      });
      const stripeMat = AssetCache.getStandardMat('#1c1917', { roughness: 0.65 });
      const wingMat = AssetCache.getBasicMat('#f8fafc', {
        transparent: true,
        opacity: 0.72,
      });

      const head = new THREE.Mesh(AssetCache.getBoxGeo(0.095, 0.09, 0.075), stripeMat);
      head.position.set(0, 0, 0.09);
      const thorax = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.10, 0.07), yellowMat);
      thorax.position.set(0, 0, 0.02);
      const stripe = new THREE.Mesh(AssetCache.getBoxGeo(0.112, 0.098, 0.055), stripeMat);
      stripe.position.set(0, 0, -0.04);
      const tail = new THREE.Mesh(AssetCache.getBoxGeo(0.095, 0.085, 0.06), yellowMat);
      tail.position.set(0, -0.005, -0.095);
      this.root.add(head, thorax, stripe, tail);

      this.leftWingPivot.position.set(-0.04, 0.055, 0.02);
      const lw = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.012, 0.07), wingMat);
      lw.position.set(-0.06, 0, -0.01);
      this.leftWingPivot.add(lw);

      this.rightWingPivot.position.set(0.04, 0.055, 0.02);
      const rw = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.012, 0.07), wingMat);
      rw.position.set(0.06, 0, -0.01);
      this.rightWingPivot.add(rw);

      this.root.add(this.leftWingPivot, this.rightWingPivot);
    }

    const baseH = world.findSurfaceY(anchorX, anchorZ);
    this.position.set(anchorX, baseH + 1.5, anchorZ);
    this.target.copy(this.position);
    this.root.position.copy(this.position);
    scene.add(this.root);
  }

  private _pickNextTarget(world: World): void {
    world.getNearbyFlowers(this.anchorX, this.anchorZ, 12, _nearbyFlowerScratch);
    if (_nearbyFlowerScratch.length > 0 && Math.random() < 0.78) {
      const pick =
        _nearbyFlowerScratch[Math.floor(Math.random() * _nearbyFlowerScratch.length)];
      const hoverHeight = this.kind === 'bee' ? 0.85 + Math.random() * 0.65 : 1.05 + Math.random() * 1.15;
      this.target.set(
        pick.x + 0.25 + Math.random() * 0.5,
        pick.y + hoverHeight,
        pick.z + 0.25 + Math.random() * 0.5
      );
      this.hoverTimer = 1.4 + Math.random() * 2.1;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.5 + Math.random() * 7.5;
      const tx = this.anchorX + Math.cos(ang) * rad;
      const tz = this.anchorZ + Math.sin(ang) * rad;
      const surf = world.findSurfaceY(tx, tz);
      this.target.set(tx, Math.max(20.5, surf + 1.2 + Math.random() * 1.6), tz);
      this.hoverTimer = 0.6 + Math.random() * 1.2;
    }
    this.retargetTimer = 2.6 + Math.random() * 2.8;
  }

  update(dt: number, world: World, isNight: boolean): void {
    this.phase += dt * (this.kind === 'bee' ? 4.2 : 2.3);
    const wingFreq = this.kind === 'bee' ? 38.0 : 12.5;
    this.wingPhase += dt * wingFreq * (isNight ? 0.78 : 1);

    this.retargetTimer -= dt;
    const dx = this.target.x - this.position.x;
    const dy = this.target.y - this.position.y;
    const dz = this.target.z - this.position.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 0.25) {
      this.hoverTimer -= dt;
      if (this.hoverTimer <= 0 || this.retargetTimer <= 0) {
        this._pickNextTarget(world);
      }
    } else {
      if (this.retargetTimer <= 0) {
        this._pickNextTarget(world);
      }
      const activeSpeed = isNight ? this.speed * 0.7 : this.speed;
      const step = Math.min(dist, activeSpeed * dt);
      const inv = step / Math.max(0.001, dist);
      this.position.x += dx * inv;
      this.position.y += dy * inv;
      this.position.z += dz * inv;

      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * Math.min(1, dt * 6.0);
    }

    // Gentle organic bobbing & side-to-side flutter
    const bobY = Math.sin(this.phase) * (this.kind === 'bee' ? 0.08 : 0.14);
    const sway = Math.cos(this.phase * 0.7) * 0.05;
    this.root.position.set(this.position.x + sway, this.position.y + bobY, this.position.z);

    if (this.kind === 'butterfly') {
      const flap = Math.sin(this.wingPhase) * 0.88 + 0.18;
      this.leftWingPivot.rotation.z = -flap;
      this.rightWingPivot.rotation.z = flap;
      this.root.rotation.x = Math.sin(this.phase * 0.8) * 0.12;
    } else {
      const buzz = Math.sin(this.wingPhase) * 0.65 + 0.28;
      this.leftWingPivot.rotation.z = -buzz;
      this.rightWingPivot.rotation.z = buzz;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
  }
}

export class PollinatorSwarm {
  private readonly entities: PollinatorEntity[] = [];

  spawnAll(world: World, scene: THREE.Scene): void {
    if (this.entities.length > 0) return;

    const gardenAnchors: Array<{ x: number; z: number; butterflies: number; bees: number }> = [
      // Starter house & Ezgi Villa flower gardens
      { x: 2, z: 10, butterflies: 2, bees: 1 },
      { x: -16, z: 4, butterflies: 2, bees: 2 },
      { x: -32, z: 8, butterflies: 2, bees: 1 },
      // Main village plaza & neighbor yards
      { x: 11, z: -20, butterflies: 2, bees: 1 },
      { x: 30, z: 22, butterflies: 2, bees: 2 },
      { x: 10, z: 40, butterflies: 1, bees: 1 },
      { x: 44, z: 2, butterflies: 1, bees: 1 },
      // East & North villages
      { x: 70, z: 24, butterflies: 2, bees: 1 },
      { x: 14, z: -66, butterflies: 2, bees: 1 },
      // Harbor City & Crystal City sunlit plazas
      { x: 10, z: 124, butterflies: 2, bees: 1 },
      { x: 22, z: 142, butterflies: 1, bees: 1 },
      { x: 108, z: 98, butterflies: 2, bees: 1 },
    ];

    let idx = 0;
    for (const a of gardenAnchors) {
      for (let b = 0; b < a.butterflies; b++) {
        this.entities.push(
          new PollinatorEntity(
            `butterfly-${idx}`,
            'butterfly',
            a.x + (b - 0.5) * 3.2,
            a.z + ((idx % 3) - 1) * 2.5,
            idx,
            world,
            scene
          )
        );
        idx++;
      }
      for (let bee = 0; bee < a.bees; bee++) {
        this.entities.push(
          new PollinatorEntity(
            `bee-${idx}`,
            'bee',
            a.x + (bee % 2 === 0 ? 1.8 : -1.8),
            a.z + 1.5,
            idx,
            world,
            scene
          )
        );
        idx++;
      }
    }
  }

  update(dt: number, world: World, playerPos: THREE.Vector3, timeOfDay: number): void {
    const isNight = timeOfDay < 0.22 || timeOfDay > 0.78;
    const CULL_VIS_SQ = 3600; // 60m
    const CULL_SIM_SQ = 2800; // ~53m

    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      const dx = e.position.x - playerPos.x;
      const dz = e.position.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      e.root.visible = dSq <= CULL_VIS_SQ;
      if (dSq <= CULL_SIM_SQ) {
        e.update(dt, world, isNight);
      }
    }
  }

  dispose(scene: THREE.Scene): void {
    for (const e of this.entities) {
      e.dispose(scene);
    }
    this.entities.length = 0;
  }
}
