import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META } from './constants';
import { EventBus } from './EventBus';
import { ParticleSystem } from './ParticleSystem';
import { SoundEngine } from './SoundEngine';
import { World } from './World';

export interface OreDropEntity {
  id: number;
  itemId: number;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  bobSeed: number;
}

const ORE_DROP_COLORS: Record<number, { core: string; emissive: string; halo: string }> = {
  [BLOCKS.DIAMOND_ITEM]: { core: '#22d3ee', emissive: '#0891b2', halo: '#67e8f9' },
  [BLOCKS.EMERALD]: { core: '#10b981', emissive: '#047857', halo: '#6ee7b7' },
  [BLOCKS.GOLD_ORE]: { core: '#facc15', emissive: '#ca8a04', halo: '#fef08a' },
  [BLOCKS.GOLD_INGOT]: { core: '#fbbf24', emissive: '#b45309', halo: '#fde047' },
};

export class OreDropSystem {
  private scene: THREE.Scene;
  private world: World;
  private eventBus: EventBus;
  private sound: SoundEngine;
  private particles: ParticleSystem;

  private drops: OreDropEntity[] = [];
  private nextId = 1;
  private sparkleTimer = 0;

  private crystalGeo = AssetCache.getOctGeo(0.18, 0);
  private haloGeo = AssetCache.getOctGeo(0.28, 0);
  private nuggetGeo = AssetCache.getBoxGeo(0.24, 0.2, 0.24);
  private materialsByItem = new Map<
    number,
    { core: THREE.MeshStandardMaterial; halo: THREE.MeshBasicMaterial }
  >();

  constructor(
    scene: THREE.Scene,
    world: World,
    eventBus: EventBus,
    sound: SoundEngine,
    particles: ParticleSystem
  ) {
    this.scene = scene;
    this.world = world;
    this.eventBus = eventBus;
    this.sound = sound;
    this.particles = particles;
  }

  private _getMaterials(itemId: number): {
    core: THREE.MeshStandardMaterial;
    halo: THREE.MeshBasicMaterial;
  } {
    const existing = this.materialsByItem.get(itemId);
    if (existing) return existing;

    const style = ORE_DROP_COLORS[itemId] ?? {
      core: BLOCK_META[itemId]?.color ?? '#facc15',
      emissive: '#92400e',
      halo: '#fde047',
    };

    const core = AssetCache.getStandardMat(style.core, {
      emissive: style.emissive,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.55,
    });
    const halo = AssetCache.getBasicMat(style.halo, {
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pair = { core, halo };
    this.materialsByItem.set(itemId, pair);
    return pair;
  }

  spawnDrop(itemId: number, x: number, y: number, z: number, count = 1): void {
    const { core, halo } = this._getMaterials(itemId);
    const isGem = itemId === BLOCKS.DIAMOND_ITEM || itemId === BLOCKS.EMERALD;

    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const coreMesh = new THREE.Mesh(isGem ? this.crystalGeo : this.nuggetGeo, core);
      const haloMesh = new THREE.Mesh(this.haloGeo, halo);
      group.add(coreMesh, haloMesh);

      const angle = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.8;
      const spread = count > 1 ? 1.55 : 0.9;
      const pos = new THREE.Vector3(x, y, z);
      const vel = new THREE.Vector3(
        Math.cos(angle) * spread,
        3.4 + Math.random() * 1.4,
        Math.sin(angle) * spread
      );
      group.position.copy(pos);
      this.scene.add(group);

      this.drops.push({
        id: this.nextId++,
        itemId,
        group,
        coreMesh,
        haloMesh,
        pos,
        vel,
        age: 0,
        bobSeed: Math.random() * Math.PI * 2,
      });
    }
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    onCollect: (itemId: number) => void
  ): void {
    const clampedDt = Math.min(dt, 0.05);
    this.sparkleTimer += clampedDt;
    const emitSparkle = this.sparkleTimer >= 0.35;
    if (emitSparkle) this.sparkleTimer = 0;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.age += clampedDt;

      // Gravity & simple collision
      drop.vel.y -= 15.0 * clampedDt;
      const nextX = drop.pos.x + drop.vel.x * clampedDt;
      const nextZ = drop.pos.z + drop.vel.z * clampedDt;

      const blockAtXZ = this.world.getBlock(
        Math.floor(nextX),
        Math.floor(drop.pos.y + 0.1),
        Math.floor(nextZ)
      );
      if (!BLOCK_META[blockAtXZ]?.solid) {
        drop.pos.x = nextX;
        drop.pos.z = nextZ;
      } else {
        drop.vel.x *= -0.35;
        drop.vel.z *= -0.35;
      }

      const nextY = drop.pos.y + drop.vel.y * clampedDt;
      const floorBlock = this.world.getBlock(
        Math.floor(drop.pos.x),
        Math.floor(nextY - 0.18),
        Math.floor(drop.pos.z)
      );
      if (drop.vel.y < 0 && BLOCK_META[floorBlock]?.solid) {
        drop.pos.y = Math.floor(nextY - 0.18) + 1.24;
        drop.vel.y = Math.abs(drop.vel.y) > 2.2 ? -drop.vel.y * 0.32 : 0;
        drop.vel.x *= 0.65;
        drop.vel.z *= 0.65;
      } else {
        drop.pos.y = nextY;
        drop.vel.x *= Math.max(0, 1 - 2.4 * clampedDt);
        drop.vel.z *= Math.max(0, 1 - 2.4 * clampedDt);
      }

      const bob = Math.sin(drop.age * 3.4 + drop.bobSeed) * 0.08;
      drop.group.position.set(drop.pos.x, drop.pos.y + bob, drop.pos.z);
      drop.coreMesh.rotation.y += clampedDt * 2.4;
      drop.haloMesh.rotation.y -= clampedDt * 1.6;
      const pulse = 1.0 + Math.sin(drop.age * 5.0 + drop.bobSeed) * 0.12;
      drop.haloMesh.scale.setScalar(pulse);

      if (emitSparkle) {
        const col = ORE_DROP_COLORS[drop.itemId]?.core ?? '#facc15';
        this.particles.emitBurst(drop.pos.x, drop.pos.y + 0.1, drop.pos.z, col, 2);
      }

      // Magnetic pull & pickup when player is close (after brief bounce delay 0.32s)
      const dx = playerPos.x - drop.pos.x;
      const dy = playerPos.y + 0.85 - drop.pos.y;
      const dz = playerPos.z - drop.pos.z;
      const dist = Math.hypot(dx, dy, dz);

      if (drop.age >= 0.32) {
        if (dist < 2.6 && dist > 0.1) {
          const pull = (1 - dist / 2.6) * 7.5 * clampedDt;
          drop.pos.x += (dx / dist) * pull;
          drop.pos.y += (dy / dist) * pull;
          drop.pos.z += (dz / dist) * pull;
        }
        if (dist < 1.35 || (drop.age > 0.5 && Math.hypot(dx, dz) < 1.45 && Math.abs(dy) < 1.5)) {
          const itemId = drop.itemId;
          const label = BLOCK_META[itemId]?.name ?? 'Cevher';
          const burstColor = ORE_DROP_COLORS[itemId]?.core ?? '#22d3ee';
          this.particles.emitBurst(drop.pos.x, drop.pos.y + 0.2, drop.pos.z, burstColor, 12);
          this.sound.playTradeSuccess();
          this.scene.remove(drop.group);
          this.drops.splice(i, 1);
          onCollect(itemId);
          this.eventBus.emit('ui:toast', `+1 ${label} toplandı!`);
          continue;
        }
      }

      // Despawn very old drops (5 minutes)
      if (drop.age > 300) {
        this.scene.remove(drop.group);
        this.drops.splice(i, 1);
      }
    }
  }

  clearAll(): void {
    for (const drop of this.drops) {
      this.scene.remove(drop.group);
    }
    this.drops = [];
  }

  dispose(): void {
    this.clearAll();
    this.materialsByItem.clear();
  }
}
