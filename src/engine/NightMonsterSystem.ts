import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, SEA_LEVEL } from './constants';
import { ParticleSystem } from './ParticleSystem';
import { World } from './World';

export type NightMonsterKind = 'zombie' | 'skeleton' | 'creeper';

export interface NightMonster {
  id: string;
  kind: NightMonsterKind;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headMesh: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  legFL: THREE.Object3D;
  legFR: THREE.Object3D;
  legBL?: THREE.Object3D;
  legBR?: THREE.Object3D;
  flashMesh?: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
  attackCooldown: number;
  fuseTimer: number;
  isFusing: boolean;
  onFire: boolean;
  burnTimer: number;
  hurtFlash: number;
  wanderAngle: number;
  wanderTimer: number;
  alive: boolean;
}

export interface MonsterArrow {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  fromPlayer: boolean;
  damage: number;
}

export interface NightMonsterCallbacks {
  onPlayerDamaged?: (damage: number, knockX: number, knockZ: number, reason: string) => void;
  onCreeperHiss?: (x: number, y: number, z: number) => void;
  onCreeperExplode?: (x: number, y: number, z: number) => void;
  onBowShoot?: (x: number, y: number, z: number) => void;
  onMonsterHurt?: (x: number, y: number, z: number) => void;
  onMonsterKilled?: (monster: NightMonster, byPlayer: boolean) => void;
  onBotDamaged?: (botId: string, damage: number) => void;
}

const MAX_NIGHT_MONSTERS = 5;
const LIGHT_SAFE_RADIUS = 7.4;

export class NightMonsterSystem {
  private scene: THREE.Scene;
  private particles: ParticleSystem;
  public monsters: NightMonster[] = [];
  public arrows: MonsterArrow[] = [];
  private spawnTimer = 3.0;
  private idCounter = 1;

  constructor(scene: THREE.Scene, particles: ParticleSystem) {
    this.scene = scene;
    this.particles = particles;
  }

  public isNightTime(timeOfDay: number): boolean {
    return timeOfDay < 0.22 || timeOfDay > 0.78;
  }

  public isPositionLit(world: World, x: number, y: number, z: number, radius = LIGHT_SAFE_RADIUS): boolean {
    const lamps = world.getNearestLamps(x, y, z, 6);
    const rSq = radius * radius;
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      const dx = l.x + 0.5 - x;
      const dy = l.y + 0.5 - y;
      const dz = l.z + 0.5 - z;
      if (dx * dx + dy * dy * 0.5 + dz * dz < rSq) {
        return true;
      }
    }
    return false;
  }

  private _isBlockedAt(world: World, bx: number, by: number, bz: number): boolean {
    const b = world.getBlock(bx, by, bz);
    if (b === BLOCKS.DOOR_OPEN) return false;
    if (b === BLOCKS.DOOR_CLOSED) return true;
    if (b !== BLOCKS.AIR && BLOCK_META[b]?.solid) return true;
    if (b === BLOCKS.AIR && by > 1) {
      const below = world.getBlock(bx, by - 1, bz);
      if (below === BLOCKS.DOOR_CLOSED || below === BLOCKS.FENCE) {
        return true;
      }
    }
    return false;
  }

  private _canStandAt(world: World, wx: number, wy: number, wz: number): boolean {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const iy = Math.floor(wy);
    const below = world.getBlock(ix, iy - 1, iz);
    if (below === BLOCKS.AIR || below === BLOCKS.WATER) return false;
    if (below !== BLOCKS.DOOR_OPEN && !BLOCK_META[below]?.solid) return false;
    if (this._isBlockedAt(world, ix, iy, iz)) return false;
    if (this._isBlockedAt(world, ix, iy + 1, iz)) return false;
    return true;
  }

  private _findGroundY(world: World, wx: number, curY: number, wz: number): number | null {
    const start = Math.min(48, Math.floor(curY) + 1);
    const minY = Math.max(2, Math.floor(curY) - 2);
    for (let y = start; y >= minY; y--) {
      if (this._canStandAt(world, wx, y, wz)) {
        return y;
      }
    }
    return null;
  }

  private _buildMonsterMesh(kind: NightMonsterKind): {
    root: THREE.Group;
    bodyGroup: THREE.Group;
    headMesh: THREE.Object3D;
    armL?: THREE.Object3D;
    armR?: THREE.Object3D;
    legFL: THREE.Object3D;
    legFR: THREE.Object3D;
    legBL?: THREE.Object3D;
    legBR?: THREE.Object3D;
    flashMesh?: THREE.Mesh;
  } {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const blackMat = AssetCache.getLambertMat('#0f172a');

    if (kind === 'zombie') {
      const skinMat = AssetCache.getLambertMat('#4d7c3f');
      const darkSkinMat = AssetCache.getLambertMat('#36592b');
      const shirtMat = AssetCache.getLambertMat('#0284c7');
      const pantsMat = AssetCache.getLambertMat('#312e81');

      const head = new THREE.Group();
      head.position.set(0, 1.56, 0);
      const skull = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.46, 0.46), skinMat);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.09, 0.06, 0.04), blackMat);
      eyeL.position.set(-0.1, 0.03, 0.23);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.09, 0.06, 0.04), blackMat);
      eyeR.position.set(0.1, 0.03, 0.23);
      const nose = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.06, 0.04), darkSkinMat);
      nose.position.set(0, -0.04, 0.23);
      head.add(skull, eyeL, eyeR, nose);

      const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.66, 0.26), shirtMat);
      torso.position.set(0, 1.0, 0);

      // Zombie outstretched arms
      const armL = new THREE.Group();
      armL.position.set(-0.32, 1.26, 0);
      const armLMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.18, 0.56), skinMat);
      armLMesh.position.set(0, 0, 0.22);
      const sleeveL = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.2, 0.2), shirtMat);
      sleeveL.position.set(0, 0, 0.04);
      armL.add(armLMesh, sleeveL);

      const armR = new THREE.Group();
      armR.position.set(0.32, 1.26, 0);
      const armRMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.18, 0.56), skinMat);
      armRMesh.position.set(0, 0, 0.22);
      const sleeveR = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.2, 0.2), shirtMat);
      sleeveR.position.set(0, 0, 0.04);
      armR.add(armRMesh, sleeveR);

      const legFL = new THREE.Group();
      legFL.position.set(-0.12, 0.66, 0);
      const legLMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.66, 0.22), pantsMat);
      legLMesh.position.set(0, -0.33, 0);
      legFL.add(legLMesh);

      const legFR = new THREE.Group();
      legFR.position.set(0.12, 0.66, 0);
      const legRMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.66, 0.22), pantsMat);
      legRMesh.position.set(0, -0.33, 0);
      legFR.add(legRMesh);

      bodyGroup.add(head, torso, armL, armR, legFL, legFR);
      return { root, bodyGroup, headMesh: head, armL, armR, legFL, legFR };
    }

    if (kind === 'skeleton') {
      const boneMat = AssetCache.getLambertMat('#e2e8f0');
      const boneDarkMat = AssetCache.getLambertMat('#94a3b8');
      const bowWoodMat = AssetCache.getLambertMat('#78350f');

      const head = new THREE.Group();
      head.position.set(0, 1.56, 0);
      const skull = new THREE.Mesh(AssetCache.getBoxGeo(0.44, 0.44, 0.44), boneMat);
      const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.08, 0.04), blackMat);
      eyeL.position.set(-0.1, 0.02, 0.22);
      const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.08, 0.04), blackMat);
      eyeR.position.set(0.1, 0.02, 0.22);
      const mouth = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.05, 0.04), blackMat);
      mouth.position.set(0, -0.1, 0.22);
      head.add(skull, eyeL, eyeR, mouth);

      const spine = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.64, 0.14), boneDarkMat);
      spine.position.set(0, 1.0, 0);
      const rib1 = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.08, 0.22), boneMat);
      rib1.position.set(0, 1.2, 0);
      const rib2 = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.08, 0.22), boneMat);
      rib2.position.set(0, 1.04, 0);
      const rib3 = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.08, 0.22), boneMat);
      rib3.position.set(0, 0.88, 0);

      const armL = new THREE.Group();
      armL.position.set(-0.28, 1.24, 0);
      const armLMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.1, 0.48), boneMat);
      armLMesh.position.set(0, 0, 0.2);
      armL.add(armLMesh);

      const armR = new THREE.Group();
      armR.position.set(0.28, 1.24, 0);
      const armRMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.1, 0.5), boneMat);
      armRMesh.position.set(0, 0, 0.22);
      // Blocky Bow held in right hand
      const bowFrame = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.52, 0.12), bowWoodMat);
      bowFrame.position.set(0, 0.02, 0.48);
      armR.add(armRMesh, bowFrame);

      const legFL = new THREE.Group();
      legFL.position.set(-0.11, 0.66, 0);
      const legLMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.66, 0.11), boneMat);
      legLMesh.position.set(0, -0.33, 0);
      legFL.add(legLMesh);

      const legFR = new THREE.Group();
      legFR.position.set(0.11, 0.66, 0);
      const legRMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.11, 0.66, 0.11), boneMat);
      legRMesh.position.set(0, -0.33, 0);
      legFR.add(legRMesh);

      bodyGroup.add(head, spine, rib1, rib2, rib3, armL, armR, legFL, legFR);
      return { root, bodyGroup, headMesh: head, armL, armR, legFL, legFR };
    }

    // Creeper: iconic blocky green 4-legged creeper with sad pixel face + flash overlay
    const creeperGreen = AssetCache.getLambertMat('#22c55e');
    const creeperMoss = AssetCache.getLambertMat('#15803d');

    const head = new THREE.Group();
    head.position.set(0, 1.44, 0);
    const headCube = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.46, 0.46), creeperGreen);
    const eyeL = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.1, 0.04), blackMat);
    eyeL.position.set(-0.1, 0.06, 0.23);
    const eyeR = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.1, 0.04), blackMat);
    eyeR.position.set(0.1, 0.06, 0.23);
    const mouthCenter = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.1, 0.04), blackMat);
    mouthCenter.position.set(0, -0.06, 0.23);
    const mouthL = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.1, 0.04), blackMat);
    mouthL.position.set(-0.08, -0.13, 0.23);
    const mouthR = new THREE.Mesh(AssetCache.getBoxGeo(0.06, 0.1, 0.04), blackMat);
    mouthR.position.set(0.08, -0.13, 0.23);
    head.add(headCube, eyeL, eyeR, mouthCenter, mouthL, mouthR);

    const torso = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.78, 0.28), creeperGreen);
    torso.position.set(0, 0.84, 0);
    const spot1 = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.2, 0.3), creeperMoss);
    spot1.position.set(-0.1, 0.92, 0);
    const spot2 = new THREE.Mesh(AssetCache.getBoxGeo(0.16, 0.18, 0.3), creeperMoss);
    spot2.position.set(0.1, 0.68, 0);

    const legFL = new THREE.Group();
    legFL.position.set(-0.13, 0.44, 0.16);
    const lflMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.44, 0.18), creeperMoss);
    lflMesh.position.set(0, -0.22, 0);
    legFL.add(lflMesh);

    const legFR = new THREE.Group();
    legFR.position.set(0.13, 0.44, 0.16);
    const lfrMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.44, 0.18), creeperMoss);
    lfrMesh.position.set(0, -0.22, 0);
    legFR.add(lfrMesh);

    const legBL = new THREE.Group();
    legBL.position.set(-0.13, 0.44, -0.16);
    const lblMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.44, 0.18), creeperGreen);
    lblMesh.position.set(0, -0.22, 0);
    legBL.add(lblMesh);

    const legBR = new THREE.Group();
    legBR.position.set(0.13, 0.44, -0.16);
    const lbrMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.44, 0.18), creeperGreen);
    lbrMesh.position.set(0, -0.22, 0);
    legBR.add(lbrMesh);

    const flashMat = AssetCache.getStandardMat('#ffffff', {
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    const flashMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 1.72, 0.56), flashMat);
    flashMesh.position.set(0, 0.88, 0);
    flashMesh.visible = false;

    bodyGroup.add(head, torso, spot1, spot2, legFL, legFR, legBL, legBR, flashMesh);
    return { root, bodyGroup, headMesh: head, legFL, legFR, legBL, legBR, flashMesh };
  }

  private _spawnOneNightMonster(world: World, playerPos: THREE.Vector3): void {
    const kinds: NightMonsterKind[] = ['zombie', 'skeleton', 'creeper'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];

    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 20;
      const sx = Math.round(playerPos.x + Math.cos(ang) * dist) + 0.5;
      const sz = Math.round(playerPos.z + Math.sin(ang) * dist) + 0.5;
      const sy = world.findSurfaceY(Math.floor(sx), Math.floor(sz));
      if (sy <= SEA_LEVEL) continue;
      if (this.isPositionLit(world, sx, sy + 0.5, sz, LIGHT_SAFE_RADIUS + 1.5)) continue;
      if (!this._canStandAt(world, sx, sy, sz)) continue;

      const built = this._buildMonsterMesh(kind);
      built.root.position.set(sx, sy, sz);
      this.scene.add(built.root);

      const maxHp = kind === 'creeper' ? 24 : kind === 'skeleton' ? 22 : 28;
      this.monsters.push({
        id: `nm-${this.idCounter++}`,
        kind,
        root: built.root,
        bodyGroup: built.bodyGroup,
        headMesh: built.headMesh,
        armL: built.armL,
        armR: built.armR,
        legFL: built.legFL,
        legFR: built.legFR,
        legBL: built.legBL,
        legBR: built.legBR,
        flashMesh: built.flashMesh,
        position: new THREE.Vector3(sx, sy, sz),
        yaw: Math.random() * Math.PI * 2,
        hp: maxHp,
        maxHp,
        walkPhase: Math.random() * Math.PI * 2,
        attackCooldown: 1.0,
        fuseTimer: 0,
        isFusing: false,
        onFire: false,
        burnTimer: 0,
        hurtFlash: 0,
        wanderAngle: Math.random() * Math.PI * 2,
        wanderTimer: 2 + Math.random() * 3,
        alive: true,
      });
      return;
    }
  }

  public spawnPlayerArrow(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed = 34,
    damage = 14,
    tintHex = '#cbd5e1'
  ): void {
    const arrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      AssetCache.getBoxGeo(0.05, 0.05, 0.52),
      AssetCache.getLambertMat('#92400e')
    );
    const tip = new THREE.Mesh(
      AssetCache.getBoxGeo(0.09, 0.09, 0.14),
      AssetCache.getStandardMat(tintHex, { emissive: tintHex, emissiveIntensity: 0.25 })
    );
    tip.position.z = 0.28;
    const fletch = new THREE.Mesh(
      AssetCache.getBoxGeo(0.11, 0.11, 0.08),
      AssetCache.getLambertMat('#f8fafc')
    );
    fletch.position.z = -0.24;
    arrowGroup.add(shaft, tip, fletch);

    const pos = origin.clone();
    const vel = dir.clone().normalize().multiplyScalar(speed);
    arrowGroup.position.copy(pos);
    arrowGroup.lookAt(pos.x + vel.x, pos.y + vel.y, pos.z + vel.z);
    this.scene.add(arrowGroup);

    this.arrows.push({
      mesh: arrowGroup,
      pos,
      vel,
      life: 2.8,
      fromPlayer: true,
      damage,
    });
  }

  private _spawnSkeletonArrow(from: NightMonster, targetPos: THREE.Vector3): void {
    const origin = new THREE.Vector3(from.position.x, from.position.y + 1.32, from.position.z);
    const aim = new THREE.Vector3(
      targetPos.x - origin.x,
      targetPos.y + 1.05 - origin.y + 0.15,
      targetPos.z - origin.z
    ).normalize();

    const arrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      AssetCache.getBoxGeo(0.05, 0.05, 0.48),
      AssetCache.getLambertMat('#e2e8f0')
    );
    const tip = new THREE.Mesh(
      AssetCache.getBoxGeo(0.08, 0.08, 0.12),
      AssetCache.getLambertMat('#64748b')
    );
    tip.position.z = 0.24;
    arrowGroup.add(shaft, tip);
    arrowGroup.position.copy(origin);
    arrowGroup.lookAt(origin.x + aim.x, origin.y + aim.y, origin.z + aim.z);
    this.scene.add(arrowGroup);

    this.arrows.push({
      mesh: arrowGroup,
      pos: origin,
      vel: aim.multiplyScalar(19),
      life: 2.6,
      fromPlayer: false,
      damage: 5,
    });
  }

  public damageMonsterAt(
    x: number,
    y: number,
    z: number,
    radius: number,
    damage: number,
    byPlayer = true,
    callbacks?: NightMonsterCallbacks
  ): NightMonster | null {
    let hitMonster: NightMonster | null = null;
    let bestDist = radius;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.position.x - x, (m.position.y + 0.8 - y) * 0.7, m.position.z - z);
      if (d <= bestDist) {
        bestDist = d;
        hitMonster = m;
      }
    }
    if (hitMonster) {
      this._applyDamage(hitMonster, damage, x, z, byPlayer, callbacks);
    }
    return hitMonster;
  }

  public damageMonsterAlongRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    damage: number,
    callbacks?: NightMonsterCallbacks
  ): NightMonster | null {
    let best: NightMonster | null = null;
    let bestDist = maxDist;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const cx = m.position.x - origin.x;
      const cy = m.position.y + 0.9 - origin.y;
      const cz = m.position.z - origin.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.2) continue;
      const dot = (cx * dir.x + cy * dir.y + cz * dir.z) / dist;
      if (dot > 0.84) {
        bestDist = dist;
        best = m;
      }
    }
    if (best) {
      this._applyDamage(best, damage, origin.x, origin.z, true, callbacks);
    }
    return best;
  }

  private _applyDamage(
    m: NightMonster,
    damage: number,
    attackerX: number,
    attackerZ: number,
    byPlayer: boolean,
    callbacks?: NightMonsterCallbacks
  ): void {
    m.hp -= damage;
    m.hurtFlash = 0.25;
    // Gentle knockback
    const kx = m.position.x - attackerX;
    const kz = m.position.z - attackerZ;
    const kl = Math.hypot(kx, kz) || 1;
    m.position.x += (kx / kl) * 0.45;
    m.position.z += (kz / kl) * 0.45;
    this.particles.emitBurst(m.position.x, m.position.y + 1.0, m.position.z, '#ef4444', 6);
    callbacks?.onMonsterHurt?.(m.position.x, m.position.y + 1.0, m.position.z);

    if (m.hp <= 0) {
      m.alive = false;
      this.particles.emitBurst(
        m.position.x,
        m.position.y + 0.9,
        m.position.z,
        m.kind === 'skeleton' ? '#e2e8f0' : '#4ade80',
        16
      );
      callbacks?.onMonsterKilled?.(m, byPlayer);
    }
  }

  public clearAll(): void {
    for (const m of this.monsters) {
      this.scene.remove(m.root);
    }
    this.monsters = [];
    for (const a of this.arrows) {
      this.scene.remove(a.mesh);
    }
    this.arrows = [];
  }

  public update(
    dt: number,
    world: World,
    timeOfDay: number,
    playerPos: THREE.Vector3,
    playerInvisible: boolean,
    botTargets: Array<{ id: string; x: number; y: number; z: number }>,
    callbacks: NightMonsterCallbacks
  ): void {
    const isNight = this.isNightTime(timeOfDay);

    // 1. Night spawning (only 4-5 monsters max, away from light)
    if (isNight) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 4.5 + Math.random() * 3.5;
        if (this.monsters.length < MAX_NIGHT_MONSTERS) {
          this._spawnOneNightMonster(world, playerPos);
        }
      }
    }

    // 2. Update arrows (player + skeleton)
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i];
      arrow.life -= dt;
      arrow.vel.y -= 6.5 * dt;
      arrow.pos.addScaledVector(arrow.vel, dt);
      arrow.mesh.position.copy(arrow.pos);
      arrow.mesh.lookAt(
        arrow.pos.x + arrow.vel.x,
        arrow.pos.y + arrow.vel.y,
        arrow.pos.z + arrow.vel.z
      );

      let remove = arrow.life <= 0;
      const b = world.getBlock(Math.floor(arrow.pos.x), Math.floor(arrow.pos.y), Math.floor(arrow.pos.z));
      if (b !== BLOCKS.AIR && b !== BLOCKS.WATER && b !== BLOCKS.DOOR_OPEN && BLOCK_META[b]?.solid) {
        this.particles.emitBurst(arrow.pos.x, arrow.pos.y, arrow.pos.z, '#cbd5e1', 4);
        remove = true;
      }

      if (!remove && arrow.fromPlayer) {
        for (const m of this.monsters) {
          if (!m.alive) continue;
          const d = Math.hypot(
            m.position.x - arrow.pos.x,
            m.position.y + 0.9 - arrow.pos.y,
            m.position.z - arrow.pos.z
          );
          if (d < 0.72) {
            this._applyDamage(
              m,
              arrow.damage,
              arrow.pos.x - arrow.vel.x,
              arrow.pos.z - arrow.vel.z,
              true,
              callbacks
            );
            remove = true;
            break;
          }
        }
      } else if (!remove && !arrow.fromPlayer) {
        if (!playerInvisible) {
          const dp = Math.hypot(
            playerPos.x - arrow.pos.x,
            playerPos.y + 0.9 - arrow.pos.y,
            playerPos.z - arrow.pos.z
          );
          if (dp < 0.65) {
            const kLen = Math.hypot(arrow.vel.x, arrow.vel.z) || 1;
            callbacks.onPlayerDamaged?.(
              arrow.damage,
              (arrow.vel.x / kLen) * 3.0,
              (arrow.vel.z / kLen) * 3.0,
              'Okçu İskelet oku isabet etti!'
            );
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(arrow.mesh);
        this.arrows.splice(i, 1);
      }
    }

    // 3. Update active monsters
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      if (!m.alive) {
        this.scene.remove(m.root);
        this.monsters.splice(i, 1);
        continue;
      }

      // Despawn very far monsters
      const distPlayer = Math.hypot(m.position.x - playerPos.x, m.position.z - playerPos.z);
      if (distPlayer > 55) {
        this.scene.remove(m.root);
        this.monsters.splice(i, 1);
        continue;
      }

      // Sunrise Burn: catch fire and vanish cleanly!
      if (!isNight) {
        if (!m.onFire) {
          m.onFire = true;
          m.isFusing = false;
          if (m.flashMesh) m.flashMesh.visible = false;
        }
        m.burnTimer += dt;
        if (Math.random() < dt * 14) {
          this.particles.emitBurst(m.position.x, m.position.y + 1.0, m.position.z, '#f97316', 3);
        }
        m.bodyGroup.rotation.z = Math.sin(m.burnTimer * 24) * 0.14;
        if (m.burnTimer >= 1.7) {
          this.particles.emitBurst(m.position.x, m.position.y + 0.9, m.position.z, '#fb923c', 14);
          this.scene.remove(m.root);
          this.monsters.splice(i, 1);
          continue;
        }
      }

      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.hurtFlash > 0) {
        m.hurtFlash = Math.max(0, m.hurtFlash - dt);
      }

      // Check nearby torches/lanterns/lamps — monsters cannot enter lit zones and flee away from light
      const nearestLamps = world.getNearestLamps(m.position.x, m.position.y + 0.5, m.position.z, 3);
      let repelX = 0;
      let repelZ = 0;
      let inLight = false;
      for (const lamp of nearestLamps) {
        const dx = m.position.x - (lamp.x + 0.5);
        const dy = m.position.y - lamp.y;
        const dz = m.position.z - (lamp.z + 0.5);
        const d = Math.hypot(dx, dy * 0.45, dz);
        if (d < LIGHT_SAFE_RADIUS) {
          inLight = true;
          const push = (LIGHT_SAFE_RADIUS - d) / LIGHT_SAFE_RADIUS;
          const horizD = Math.hypot(dx, dz) || 1;
          repelX += (dx / horizD) * (1.2 + push * 2.5);
          repelZ += (dz / horizD) * (1.2 + push * 2.5);
        }
      }

      // Choose target (respect invisibility potion!)
      let targetPos: THREE.Vector3 | null = null;
      let targetBotId: string | null = null;
      let targetDist = 999;

      if (!playerInvisible && distPlayer < 22) {
        // Don't chase player if player stands right inside a brightly lit safe zone
        const playerLit = this.isPositionLit(world, playerPos.x, playerPos.y, playerPos.z, LIGHT_SAFE_RADIUS - 0.8);
        if (!playerLit || distPlayer < 4.5) {
          targetPos = playerPos;
          targetDist = distPlayer;
        }
      }

      if (!targetPos) {
        for (const bt of botTargets) {
          const dBot = Math.hypot(bt.x - m.position.x, bt.z - m.position.z);
          if (dBot < 16 && dBot < targetDist && !this.isPositionLit(world, bt.x, bt.y, bt.z, LIGHT_SAFE_RADIUS - 0.8)) {
            targetDist = dBot;
            targetPos = new THREE.Vector3(bt.x, bt.y, bt.z);
            targetBotId = bt.id;
          }
        }
      }

      // Creeper fuse behavior (NO block damage!)
      if (m.kind === 'creeper' && !m.onFire) {
        if (targetPos && targetDist < 2.65 && !inLight) {
          if (!m.isFusing) {
            m.isFusing = true;
            m.fuseTimer = 0;
            callbacks.onCreeperHiss?.(m.position.x, m.position.y + 0.9, m.position.z);
          }
          m.fuseTimer += dt;
          const swell = 1 + Math.sin(m.fuseTimer * 28) * 0.12 + m.fuseTimer * 0.16;
          m.bodyGroup.scale.set(swell, 1 + m.fuseTimer * 0.1, swell);
          if (m.flashMesh) {
            m.flashMesh.visible = Math.floor(m.fuseTimer * 10) % 2 === 0;
          }
          if (m.fuseTimer >= 1.45) {
            // NON-DESTRUCTIVE explosion (zero block modifications!)
            this.particles.emitBurst(m.position.x, m.position.y + 0.8, m.position.z, '#4ade80', 22);
            this.particles.emitBurst(m.position.x, m.position.y + 1.0, m.position.z, '#f97316', 18);
            callbacks.onCreeperExplode?.(m.position.x, m.position.y + 0.8, m.position.z);
            if (!playerInvisible && distPlayer < 3.8) {
              const kx = playerPos.x - m.position.x;
              const kz = playerPos.z - m.position.z;
              const kl = Math.hypot(kx, kz) || 1;
              callbacks.onPlayerDamaged?.(
                12,
                (kx / kl) * 5.2,
                (kz / kl) * 5.2,
                'Creeper patladı! (Binalar zarar görmedi)'
              );
            }
            if (targetBotId && targetDist < 3.6) {
              callbacks.onBotDamaged?.(targetBotId, 12);
            }
            m.alive = false;
            this.scene.remove(m.root);
            this.monsters.splice(i, 1);
            continue;
          }
        } else if (m.isFusing) {
          m.isFusing = false;
          m.fuseTimer = 0;
          m.bodyGroup.scale.set(1, 1, 1);
          if (m.flashMesh) m.flashMesh.visible = false;
        }
      }

      // Movement vector
      let moveX = 0;
      let moveZ = 0;
      let speed = m.kind === 'creeper' ? 2.6 : m.kind === 'skeleton' ? 2.3 : 2.55;

      if (inLight) {
        // Flee out of torch/lantern radius
        moveX = repelX;
        moveZ = repelZ;
        speed = 3.6;
      } else if (m.onFire) {
        // Panic run at sunrise
        m.wanderTimer -= dt;
        if (m.wanderTimer <= 0) {
          m.wanderTimer = 0.5;
          m.wanderAngle = Math.random() * Math.PI * 2;
        }
        moveX = Math.sin(m.wanderAngle);
        moveZ = Math.cos(m.wanderAngle);
        speed = 3.2;
      } else if (targetPos) {
        const dx = targetPos.x - m.position.x;
        const dz = targetPos.z - m.position.z;
        const d = Math.hypot(dx, dz) || 1;
        if (m.kind === 'skeleton' && d < 9.5 && d > 5.0) {
          // Strafe / stand to shoot bow
          moveX = (-dz / d) * 0.45;
          moveZ = (dx / d) * 0.45;
          m.yaw = Math.atan2(dx, dz);
          if (m.attackCooldown <= 0) {
            m.attackCooldown = 2.4;
            this._spawnSkeletonArrow(m, targetPos);
            callbacks.onBowShoot?.(m.position.x, m.position.y + 1.3, m.position.z);
          }
        } else if (m.kind === 'skeleton' && d <= 5.0) {
          moveX = -(dx / d);
          moveZ = -(dz / d);
          m.yaw = Math.atan2(dx, dz);
          if (m.attackCooldown <= 0) {
            m.attackCooldown = 2.3;
            this._spawnSkeletonArrow(m, targetPos);
            callbacks.onBowShoot?.(m.position.x, m.position.y + 1.3, m.position.z);
          }
        } else {
          moveX = dx / d;
          moveZ = dz / d;
        }

        // Zombie melee strike
        if (m.kind === 'zombie' && targetDist < 1.55 && m.attackCooldown <= 0) {
          m.attackCooldown = 1.45;
          if (!targetBotId && !playerInvisible) {
            const kl = Math.hypot(dx, dz) || 1;
            callbacks.onPlayerDamaged?.(6, (dx / kl) * 2.5, (dz / kl) * 2.5, 'Zombi saldırdı!');
          } else if (targetBotId) {
            callbacks.onBotDamaged?.(targetBotId, 6);
          }
        }
      } else {
        m.wanderTimer -= dt;
        if (m.wanderTimer <= 0) {
          m.wanderTimer = 2.5 + Math.random() * 3.5;
          m.wanderAngle = Math.random() * Math.PI * 2;
        }
        moveX = Math.sin(m.wanderAngle) * 0.55;
        moveZ = Math.cos(m.wanderAngle) * 0.55;
        speed = 1.5;
      }

      const mLen = Math.hypot(moveX, moveZ);
      let moved = false;
      if (mLen > 0.05 && !m.isFusing) {
        const nx = moveX / mLen;
        const nz = moveZ / mLen;
        if (!(m.kind === 'skeleton' && targetPos && targetDist < 9.5)) {
          m.yaw = Math.atan2(nx, nz);
        }

        const candX = m.position.x + nx * speed * dt;
        const candZ = m.position.z + nz * speed * dt;
        // Never step into a lit torch/lantern block unless currently escaping light
        const stepIntoLight = !inLight && this.isPositionLit(world, candX, m.position.y, candZ, LIGHT_SAFE_RADIUS - 0.3);
        if (!stepIntoLight) {
          const gy = this._findGroundY(world, candX, m.position.y, candZ);
          if (gy !== null) {
            m.position.set(candX, gy, candZ);
            moved = true;
          } else {
            // Slide along X or Z if hitting a closed door / wall
            const gyX = this._findGroundY(world, candX, m.position.y, m.position.z);
            const gyZ = this._findGroundY(world, m.position.x, m.position.y, candZ);
            if (gyX !== null) {
              m.position.set(candX, gyX, m.position.z);
              moved = true;
            } else if (gyZ !== null) {
              m.position.set(m.position.x, gyZ, candZ);
              moved = true;
            } else {
              m.wanderAngle += Math.PI * 0.65;
            }
          }
        } else {
          m.wanderAngle += Math.PI * 0.75;
        }
      }

      // Limb walk animation
      if (moved) {
        m.walkPhase += dt * 8.5;
        const swing = Math.sin(m.walkPhase) * 0.65;
        m.legFL.rotation.x = swing;
        m.legFR.rotation.x = -swing;
        if (m.legBL && m.legBR) {
          m.legBL.rotation.x = -swing;
          m.legBR.rotation.x = swing;
        }
      } else {
        m.legFL.rotation.x *= 0.85;
        m.legFR.rotation.x *= 0.85;
        if (m.legBL && m.legBR) {
          m.legBL.rotation.x *= 0.85;
          m.legBR.rotation.x *= 0.85;
        }
      }

      m.root.position.copy(m.position);
      m.root.rotation.y = m.yaw;
    }
  }
}
