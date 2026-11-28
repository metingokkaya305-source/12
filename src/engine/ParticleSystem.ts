import * as THREE from 'three';
import { AssetCache } from './AssetCache';

const MAX_PARTICLES = 160;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _tmpColor = new THREE.Color();

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  scale: number;
  gravity: number;
  maxY: number;
}

export class ParticleSystem {
  private mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    const geo = AssetCache.getBoxGeo(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 0.5,
        scale: 0.1,
        gravity: 14.0,
        maxY: 999,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    scene.add(this.mesh);
  }

  emitChips(
    bx: number,
    by: number,
    bz: number,
    nx: number,
    ny: number,
    nz: number,
    hexColor: string,
    count = 3
  ): void {
    _color.set(hexColor);
    const hasNormal = nx !== 0 || ny !== 0 || nz !== 0;

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.28;
      p.scale = 0.08 + Math.random() * 0.08;
      p.gravity = 14.0;
      p.maxY = 999;

      if (hasNormal) {
        p.x = bx + 0.5 + nx * 0.52 + (nx === 0 ? (Math.random() - 0.5) * 0.7 : 0);
        p.y = by + 0.5 + ny * 0.52 + (ny === 0 ? (Math.random() - 0.5) * 0.7 : 0);
        p.z = bz + 0.5 + nz * 0.52 + (nz === 0 ? (Math.random() - 0.5) * 0.7 : 0);
        p.vx = nx * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 1.8;
        p.vy = ny * (1.4 + Math.random() * 1.6) + 1.2 + Math.random() * 1.4;
        p.vz = nz * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 1.8;
      } else {
        p.x = bx + 0.2 + Math.random() * 0.6;
        p.y = by + 0.2 + Math.random() * 0.6;
        p.z = bz + 0.2 + Math.random() * 0.6;
        p.vx = (Math.random() - 0.5) * 3.4;
        p.vy = 1.5 + Math.random() * 2.5;
        p.vz = (Math.random() - 0.5) * 3.4;
      }

      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;

      // Slight tint variation per chip
      const shade = 0.85 + Math.random() * 0.3;
      this.mesh.setColorAt(
        (this.cursor - 1 + MAX_PARTICLES) % MAX_PARTICLES,
        _tmpColor.copy(_color).multiplyScalar(shade)
      );
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitShatter(bx: number, by: number, bz: number, hexColor: string): void {
    this.emitChips(bx, by, bz, 0, 0, 0, hexColor, 14);
  }

  emitBurst(wx: number, wy: number, wz: number, hexColor: string, count = 10): void {
    this.emitChips(wx - 0.5, wy - 0.5, wz - 0.5, 0, 0.4, 0, hexColor, count);
  }

  emitHearts(wx: number, wy: number, wz: number, count = 6): void {
    const heartColors = ['#f43f5e', '#fb7185', '#ec4899'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.75 + Math.random() * 0.4;
      p.scale = 0.12 + Math.random() * 0.06;
      p.gravity = 0.4;
      p.maxY = 999;
      p.x = wx + (Math.random() - 0.5) * 0.7;
      p.y = wy + 0.3 + Math.random() * 0.4;
      p.z = wz + (Math.random() - 0.5) * 0.7;
      p.vx = (Math.random() - 0.5) * 0.6;
      p.vy = 1.0 + Math.random() * 0.7;
      p.vz = (Math.random() - 0.5) * 0.6;
      p.rx = 0;
      p.ry = Math.random() * Math.PI;
      _color.set(heartColors[i % heartColors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitSplash(wx: number, wy: number, wz: number, count = 12): void {
    const waterColors = ['#38bdf8', '#7dd3fc', '#e0f2fe'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.25;
      p.scale = 0.08 + Math.random() * 0.06;
      p.gravity = 12.0;
      p.maxY = 999;
      p.x = wx + (Math.random() - 0.5) * 0.4;
      p.y = wy + 0.15;
      p.z = wz + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * 2.6;
      p.vy = 2.2 + Math.random() * 2.1;
      p.vz = (Math.random() - 0.5) * 2.6;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(waterColors[i % waterColors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitBubbles(wx: number, wy: number, wz: number, count = 4, maxSurfaceY = 16.05): void {
    const bubbleColors = ['#a5f3fc', '#e0f2fe', '#67e8f9', '#f0fdff'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.9 + Math.random() * 0.85;
      p.scale = 0.075 + Math.random() * 0.075;
      p.gravity = -1.65;
      p.maxY = maxSurfaceY;
      p.x = wx + (Math.random() - 0.5) * 0.55;
      p.y = wy + (Math.random() - 0.5) * 0.3;
      p.z = wz + (Math.random() - 0.5) * 0.55;
      p.vx = (Math.random() - 0.5) * 0.55;
      p.vy = 0.9 + Math.random() * 1.1;
      p.vz = (Math.random() - 0.5) * 0.55;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(bubbleColors[i % bubbleColors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitRocketExhaust(wx: number, wy: number, wz: number, count = 7): void {
    const exhaustColors = ['#f97316', '#facc15', '#ef4444', '#94a3b8'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.25;
      p.scale = i % 3 === 0 ? 0.22 + Math.random() * 0.12 : 0.14 + Math.random() * 0.08;
      p.gravity = 2.0;
      p.maxY = 999;
      p.x = wx + (Math.random() - 0.5) * 0.35;
      p.y = wy;
      p.z = wz + (Math.random() - 0.5) * 0.35;
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = -3.8 - Math.random() * 2.6;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(exhaustColors[i % exhaustColors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitOvenCookingFx(wx: number, wy: number, wz: number, count = 5): void {
    const colors = ['#f8fafc', '#cbd5e1', '#fef08a', '#fb923c', '#facc15'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      const isSparkle = i % 2 === 1;
      p.active = true;
      p.life = 0;
      p.maxLife = isSparkle ? 0.55 + Math.random() * 0.25 : 0.85 + Math.random() * 0.35;
      p.scale = isSparkle ? 0.09 + Math.random() * 0.06 : 0.15 + Math.random() * 0.08;
      p.gravity = -1.6;
      p.maxY = wy + 1.8;
      p.x = wx + (Math.random() - 0.5) * 0.45;
      p.y = wy + Math.random() * 0.15;
      p.z = wz + (Math.random() - 0.5) * 0.45;
      p.vx = (Math.random() - 0.5) * 0.5;
      p.vy = 0.7 + Math.random() * 0.65;
      p.vz = (Math.random() - 0.5) * 0.5;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(isSparkle ? colors[2 + (i % 3)] : colors[i % 2]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitCandleSmoke(wx: number, wy: number, wz: number, count = 10): void {
    const colors = ['#f8fafc', '#e2e8f0', '#fef08a', '#f472b6', '#38bdf8'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.4;
      p.scale = i < 4 ? 0.14 : 0.10;
      p.gravity = -1.2;
      p.maxY = wy + 2.0;
      p.x = wx + (Math.random() - 0.5) * 0.38;
      p.y = wy;
      p.z = wz + (Math.random() - 0.5) * 0.38;
      p.vx = (Math.random() - 0.5) * 1.1;
      p.vy = 0.85 + Math.random() * 0.85;
      p.vz = (Math.random() - 0.5) * 1.1;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(colors[i % colors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitWakeFoam(wx: number, wy: number, wz: number, vx = 0, vz = 0, count = 4): void {
    const colors = ['#ffffff', '#e0f2fe', '#bae6fd', '#7dd3fc'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.45;
      p.scale = 0.14 + Math.random() * 0.11;
      p.gravity = 0.6;
      p.maxY = wy + 0.85;
      p.x = wx + (Math.random() - 0.5) * 0.75;
      p.y = wy + 0.04;
      p.z = wz + (Math.random() - 0.5) * 0.75;
      p.vx = vx * 0.25 + (Math.random() - 0.5) * 1.1;
      p.vy = 0.35 + Math.random() * 0.45;
      p.vz = vz * 0.25 + (Math.random() - 0.5) * 1.1;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(colors[i % colors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitSteamSmoke(wx: number, wy: number, wz: number, count = 3): void {
    const colors = ['#ffffff', '#f1f5f9', '#e2e8f0'];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 1.05 + Math.random() * 0.55;
      p.scale = 0.18 + Math.random() * 0.14;
      p.gravity = -1.35;
      p.maxY = wy + 5.0;
      p.x = wx + (Math.random() - 0.5) * 0.28;
      p.y = wy;
      p.z = wz + (Math.random() - 0.5) * 0.28;
      p.vx = (Math.random() - 0.5) * 0.65;
      p.vy = 1.45 + Math.random() * 0.85;
      p.vz = (Math.random() - 0.5) * 0.65;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      _color.set(colors[i % colors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitMusicNote(wx: number, wy: number, wz: number): void {
    const colors = ['#fde047', '#f472b6', '#38bdf8', '#c084fc'];
    for (let i = 0; i < 3; i++) {
      const idx = this.cursor;
      const p = this.particles[idx];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.85 + Math.random() * 0.35;
      p.scale = 0.11 + Math.random() * 0.05;
      p.gravity = -0.9;
      p.maxY = wy + 2.4;
      p.x = wx + (Math.random() - 0.5) * 0.55;
      p.y = wy;
      p.z = wz + (Math.random() - 0.5) * 0.55;
      p.vx = (Math.random() - 0.5) * 0.5;
      p.vy = 1.15 + Math.random() * 0.45;
      p.vz = (Math.random() - 0.5) * 0.5;
      p.rx = 0;
      p.ry = Math.random() * Math.PI;
      _color.set(colors[i % colors.length]);
      this.mesh.setColorAt(idx, _tmpColor.copy(_color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let anyChanged = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife || p.y >= p.maxY) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vy -= p.gravity * dt;
      if (p.gravity < 0) {
        p.vy = Math.min(2.8, p.vy);
        p.x += (p.vx + Math.sin(p.life * 7.5 + i) * 0.35) * dt;
        p.z += (p.vz + Math.cos(p.life * 6.5 + i) * 0.35) * dt;
      } else {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
      }
      p.y += p.vy * dt;
      p.rx += dt * 4.5;
      p.ry += dt * 4.0;

      const t = 1 - p.life / p.maxLife;
      const s = p.gravity < 0 ? p.scale * (0.75 + 0.35 * Math.sin((1 - t) * Math.PI)) : p.scale * (0.4 + 0.6 * t);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }

    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    (this.mesh.material as THREE.Material).dispose();
  }
}
