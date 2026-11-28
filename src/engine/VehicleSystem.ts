import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, SEA_LEVEL } from './constants';
import { World } from './World';

export type VehicleType = 'car' | 'hoverboard' | 'rocket' | 'minecart';

export interface PlacedVehicleData {
  id: string;
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  ownerId?: string;
}

export class PlacedVehicleEntity {
  public readonly id: string;
  public readonly type: VehicleType;
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = 0;
  public ownerId?: string;
  public phase = Math.random() * Math.PI * 2;
  private wheelMeshes: THREE.Mesh[] = [];
  private thrusterGlow: THREE.Mesh[] = [];

  constructor(data: PlacedVehicleData, scene: THREE.Scene) {
    this.id = data.id;
    this.type = data.type;
    this.yaw = data.yaw;
    this.ownerId = data.ownerId;
    this.position.set(data.x, data.y, data.z);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this._buildMesh();
    scene.add(this.root);
  }

  private _buildMesh(): void {
    if (this.type === 'car') {
      const redMat = AssetCache.getStandardMat('#ef4444', { roughness: 0.3, metalness: 0.25 });
      const darkRedMat = AssetCache.getStandardMat('#b91c1c', { roughness: 0.4, metalness: 0.2 });
      const tireMat = AssetCache.getLambertMat('#1e293b');
      const hubMat = AssetCache.getStandardMat('#e2e8f0', { roughness: 0.25, metalness: 0.7 });
      const glassMat = AssetCache.getStandardMat('#7dd3fc', { roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.78 });
      const seatMat = AssetCache.getLambertMat('#334155');
      const headLightMat = AssetCache.getStandardMat('#fef08a', { emissive: '#fde047', emissiveIntensity: 0.9 });
      const tailLightMat = AssetCache.getStandardMat('#fb7185', { emissive: '#e11d48', emissiveIntensity: 0.8 });
      const stripeMat = AssetCache.getLambertMat('#facc15');

      const chassis = new THREE.Mesh(AssetCache.getBoxGeo(1.12, 0.34, 1.88), redMat);
      chassis.position.set(0, 0.34, 0);
      chassis.castShadow = false;

      const hood = new THREE.Mesh(AssetCache.getBoxGeo(0.98, 0.16, 0.65), darkRedMat);
      hood.position.set(0, 0.56, -0.54);
      hood.castShadow = false;

      const stripe = new THREE.Mesh(AssetCache.getBoxGeo(0.22, 0.02, 1.82), stripeMat);
      stripe.position.set(0, 0.52, -0.02);

      const seat = new THREE.Mesh(AssetCache.getBoxGeo(0.76, 0.24, 0.52), seatMat);
      seat.position.set(0, 0.54, 0.22);

      const windshield = new THREE.Mesh(AssetCache.getBoxGeo(0.92, 0.32, 0.08), glassMat);
      windshield.position.set(0, 0.72, -0.22);
      windshield.rotation.x = -0.3;

      const spoilerPostL = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.22, 0.12), darkRedMat);
      spoilerPostL.position.set(-0.36, 0.62, 0.82);
      const spoilerPostR = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.22, 0.12), darkRedMat);
      spoilerPostR.position.set(0.36, 0.62, 0.82);
      const spoilerWing = new THREE.Mesh(AssetCache.getBoxGeo(1.08, 0.07, 0.24), stripeMat);
      spoilerWing.position.set(0, 0.74, 0.84);

      const hlL = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.12, 0.05), headLightMat);
      hlL.position.set(-0.36, 0.36, -0.95);
      const hlR = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.12, 0.05), headLightMat);
      hlR.position.set(0.36, 0.36, -0.95);

      const tlL = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.1, 0.05), tailLightMat);
      tlL.position.set(-0.36, 0.36, 0.95);
      const tlR = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.1, 0.05), tailLightMat);
      tlR.position.set(0.36, 0.36, 0.95);

      this.root.add(chassis, hood, stripe, seat, windshield, spoilerPostL, spoilerPostR, spoilerWing, hlL, hlR, tlL, tlR);

      const wheelOffsets: Array<[number, number]> = [
        [-0.58, -0.58],
        [0.58, -0.58],
        [-0.58, 0.58],
        [0.58, 0.58],
      ];
      for (const [wx, wz] of wheelOffsets) {
        const wGroup = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.36, 0.36), tireMat);
        wGroup.position.set(wx, 0.18, wz);
        const hub = new THREE.Mesh(AssetCache.getBoxGeo(0.2, 0.16, 0.16), hubMat);
        wGroup.add(hub);
        this.root.add(wGroup);
        this.wheelMeshes.push(wGroup);
      }
      return;
    }

    if (this.type === 'hoverboard') {
      const deckMat = AssetCache.getStandardMat('#a855f7', { roughness: 0.25, metalness: 0.4 });
      const neonMat = AssetCache.getStandardMat('#22d3ee', { emissive: '#06b6d4', emissiveIntensity: 0.9 });
      const coreMat = AssetCache.getLambertMat('#0f172a');

      const deck = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.1, 1.32), deckMat);
      deck.position.set(0, 0.24, 0);
      deck.castShadow = false;
      const trim = new THREE.Mesh(AssetCache.getBoxGeo(0.62, 0.05, 1.2), neonMat);
      trim.position.set(0, 0.22, 0);
      const padF = new THREE.Mesh(AssetCache.getBoxGeo(0.4, 0.04, 0.28), coreMat);
      padF.position.set(0, 0.3, -0.32);
      const padB = new THREE.Mesh(AssetCache.getBoxGeo(0.4, 0.04, 0.28), coreMat);
      padB.position.set(0, 0.3, 0.32);

      const podF = new THREE.Mesh(AssetCache.getBoxGeo(0.34, 0.09, 0.34), neonMat);
      podF.position.set(0, 0.14, -0.44);
      const podB = new THREE.Mesh(AssetCache.getBoxGeo(0.34, 0.09, 0.34), neonMat);
      podB.position.set(0, 0.14, 0.44);

      this.root.add(deck, trim, padF, padB, podF, podB);
      this.thrusterGlow.push(podF, podB);
      return;
    }

    if (this.type === 'minecart') {
      const ironMat = AssetCache.getStandardMat('#475569', { roughness: 0.38, metalness: 0.65 });
      const darkIronMat = AssetCache.getLambertMat('#1e293b');
      const rimMat = AssetCache.getStandardMat('#94a3b8', { roughness: 0.3, metalness: 0.72 });
      const wheelMat = AssetCache.getLambertMat('#0f172a');

      const floor = new THREE.Mesh(AssetCache.getBoxGeo(0.86, 0.12, 1.12), darkIronMat);
      floor.position.set(0, 0.16, 0);
      const wallL = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.46, 1.16), ironMat);
      wallL.position.set(-0.42, 0.42, 0);
      const wallR = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.46, 1.16), ironMat);
      wallR.position.set(0.42, 0.42, 0);
      const wallF = new THREE.Mesh(AssetCache.getBoxGeo(0.92, 0.46, 0.1), ironMat);
      wallF.position.set(0, 0.42, -0.54);
      const wallB = new THREE.Mesh(AssetCache.getBoxGeo(0.92, 0.46, 0.1), ironMat);
      wallB.position.set(0, 0.42, 0.54);
      const rimF = new THREE.Mesh(AssetCache.getBoxGeo(0.96, 0.06, 0.12), rimMat);
      rimF.position.set(0, 0.66, -0.54);
      const rimB = new THREE.Mesh(AssetCache.getBoxGeo(0.96, 0.06, 0.12), rimMat);
      rimB.position.set(0, 0.66, 0.54);
      const rimL = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.06, 1.18), rimMat);
      rimL.position.set(-0.42, 0.66, 0);
      const rimR = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.06, 1.18), rimMat);
      rimR.position.set(0.42, 0.66, 0);

      this.root.add(floor, wallL, wallR, wallF, wallB, rimF, rimB, rimL, rimR);

      for (const [wx, wz] of [
        [-0.38, -0.36],
        [0.38, -0.36],
        [-0.38, 0.36],
        [0.38, 0.36],
      ]) {
        const w = new THREE.Mesh(AssetCache.getBoxGeo(0.1, 0.22, 0.22), wheelMat);
        w.position.set(wx, 0.11, wz);
        this.root.add(w);
        this.wheelMeshes.push(w);
      }
      return;
    }

    // Rocket
    const whiteMat = AssetCache.getStandardMat('#f8fafc', { roughness: 0.25, metalness: 0.2 });
    const orangeMat = AssetCache.getStandardMat('#f97316', { roughness: 0.35, metalness: 0.15 });
    const slateMat = AssetCache.getStandardMat('#334155', { roughness: 0.4, metalness: 0.6 });
    const glassMat = AssetCache.getStandardMat('#38bdf8', { emissive: '#0284c7', emissiveIntensity: 0.7 });
    const nozzleGlow = AssetCache.getStandardMat('#facc15', { emissive: '#f97316', emissiveIntensity: 0.9 });

    const body = new THREE.Mesh(AssetCache.getBoxGeo(0.96, 1.85, 0.96), whiteMat);
    body.position.set(0, 1.15, 0);
    body.castShadow = false;

    const band = new THREE.Mesh(AssetCache.getBoxGeo(1.0, 0.28, 1.0), orangeMat);
    band.position.set(0, 0.55, 0);

    const nose1 = new THREE.Mesh(AssetCache.getBoxGeo(0.72, 0.42, 0.72), orangeMat);
    nose1.position.set(0, 2.28, 0);
    const nose2 = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.42, 0.42), orangeMat);
    nose2.position.set(0, 2.66, 0);
    const tip = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.28, 0.18), whiteMat);
    tip.position.set(0, 2.96, 0);

    const windowMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.42, 0.42, 0.12), glassMat);
    windowMesh.position.set(0, 1.48, -0.46);

    const engineBell = new THREE.Mesh(AssetCache.getBoxGeo(0.54, 0.32, 0.54), slateMat);
    engineBell.position.set(0, 0.18, 0);
    const glowCore = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.12, 0.36), nozzleGlow);
    glowCore.position.set(0, 0.04, 0);

    this.root.add(body, band, nose1, nose2, tip, windowMesh, engineBell, glowCore);
    this.thrusterGlow.push(glowCore);

    const finOffsets: Array<[number, number]> = [
      [-0.58, 0],
      [0.58, 0],
      [0, -0.58],
      [0, 0.58],
    ];
    for (const [fx, fz] of finOffsets) {
      const fin = new THREE.Mesh(
        AssetCache.getBoxGeo(fx !== 0 ? 0.32 : 0.14, 0.75, fz !== 0 ? 0.32 : 0.14),
        orangeMat
      );
      fin.position.set(fx, 0.42, fz);
      this.root.add(fin);
    }
  }

  getCenterHeight(): number {
    if (this.type === 'rocket') return 1.25;
    if (this.type === 'car') return 0.45;
    if (this.type === 'minecart') return 0.36;
    return 0.28;
  }

  getInteractLabel(isMounted: boolean): string {
    if (isMounted) {
      if (this.type === 'minecart') return 'Maden Vagonu · İnmek için butona dokun';
      return this.type === 'rocket' ? 'Roket · İnmek için butona dokun' : 'Araç · İnmek için butona dokun';
    }
    if (this.type === 'car') return 'Mini Yarış Arabası · Sağ Tık / Dokun: Bin & Sür';
    if (this.type === 'hoverboard') return 'Uçan Kaykay · Sağ Tık / Dokun: Bin & Sür';
    if (this.type === 'minecart') return 'Maden Vagonu · Sağ Tık / Dokun: Bin & Rayda Sür';
    return 'Uzay Roketi · Sağ Tık / Dokun: Rokete Bin';
  }

  updateIdle(dt: number, isMounted: boolean): void {
    this.phase += dt * 3.2;
    if (this.type === 'hoverboard' && !isMounted) {
      this.root.position.y = this.position.y + Math.sin(this.phase) * 0.07;
    } else if (!isMounted) {
      this.root.position.copy(this.position);
      this.root.rotation.y = this.yaw;
    }
  }

  syncMounted(px: number, py: number, pz: number, yaw: number, speed: number, dt: number): void {
    this.position.set(px, py, pz);
    this.yaw = yaw;
    if (this.type === 'hoverboard') {
      this.phase += dt * 5.0;
      this.root.position.set(px, py + Math.sin(this.phase) * 0.04, pz);
    } else {
      this.root.position.set(px, py, pz);
    }
    this.root.rotation.y = yaw;
    if ((this.type === 'car' || this.type === 'minecart') && speed > 0.2) {
      for (const w of this.wheelMeshes) {
        w.rotation.x -= speed * dt * 2.2;
      }
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    // Shared geometries and materials come from AssetCache; do NOT dispose them here.
  }
}

export class VehicleSystem {
  private scene: THREE.Scene;
  private world: World;
  public vehicles = new Map<string, PlacedVehicleEntity>();
  private roomId = 'ana-dunya';
  private saveTimer: number | null = null;

  constructor(scene: THREE.Scene, world: World, initialRoomId = 'ana-dunya') {
    this.scene = scene;
    this.world = world;
    this.loadLocal(initialRoomId);
  }

  scheduleSave(): void {
    if (typeof window === 'undefined') return;
    if (this.saveTimer !== null) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.saveLocal();
    }, 3000);
  }

  private _storageKey(roomId: string): string {
    return `voxel_vehicles_${roomId || 'ana-dunya'}`;
  }

  loadLocal(roomId: string): void {
    this.clearAll();
    this.roomId = roomId || 'ana-dunya';
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(this._storageKey(this.roomId));
      if (!raw) return;
      const list = JSON.parse(raw) as PlacedVehicleData[];
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item && item.id && item.type) {
            this.upsertVehicle(item, true);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  saveLocal(): void {
    if (typeof window === 'undefined') return;
    try {
      const list: PlacedVehicleData[] = Array.from(this.vehicles.values()).map((v) => ({
        id: v.id,
        type: v.type,
        x: Number(v.position.x.toFixed(2)),
        y: Number(v.position.y.toFixed(2)),
        z: Number(v.position.z.toFixed(2)),
        yaw: Number(v.yaw.toFixed(3)),
        ownerId: v.ownerId,
      }));
      localStorage.setItem(this._storageKey(this.roomId), JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  serializeAll(): PlacedVehicleData[] {
    return Array.from(this.vehicles.values()).map((v) => ({
      id: v.id,
      type: v.type,
      x: Number(v.position.x.toFixed(2)),
      y: Number(v.position.y.toFixed(2)),
      z: Number(v.position.z.toFixed(2)),
      yaw: Number(v.yaw.toFixed(3)),
      ownerId: v.ownerId,
    }));
  }

  applyNetworkList(list: PlacedVehicleData[]): void {
    const incomingIds = new Set<string>();
    for (const item of list) {
      if (!item?.id || !item?.type) continue;
      incomingIds.add(item.id);
      this.upsertVehicle(item, true);
    }
    for (const id of Array.from(this.vehicles.keys())) {
      if (!incomingIds.has(id)) {
        this.removeVehicle(id, true);
      }
    }
    this.scheduleSave();
  }

  upsertVehicle(data: PlacedVehicleData, fromNetwork = false): PlacedVehicleEntity {
    const existing = this.vehicles.get(data.id);
    if (existing) {
      existing.position.set(data.x, data.y, data.z);
      existing.yaw = data.yaw;
      existing.root.position.set(data.x, data.y, data.z);
      existing.root.rotation.y = data.yaw;
      if (!fromNetwork) this.scheduleSave();
      return existing;
    }
    const entity = new PlacedVehicleEntity(data, this.scene);
    this.vehicles.set(data.id, entity);
    if (!fromNetwork) this.scheduleSave();
    return entity;
  }

  removeVehicle(id: string, fromNetwork = false): PlacedVehicleEntity | null {
    const entity = this.vehicles.get(id);
    if (!entity) return null;
    entity.dispose(this.scene);
    this.vehicles.delete(id);
    if (!fromNetwork) this.scheduleSave();
    return entity;
  }

  snapGroundY(wx: number, wy: number, wz: number, type: VehicleType): number {
    if (type === 'hoverboard') {
      const b = this.world.getBlock(Math.floor(wx), Math.floor(wy - 0.1), Math.floor(wz));
      if (b === BLOCKS.WATER) return Math.max(SEA_LEVEL - 0.05, wy);
    }
    if (type === 'minecart') {
      return Math.floor(wy) + 0.12;
    }
    return wy;
  }

  findLookedAt(camPos: THREE.Vector3, rayDir: THREE.Vector3, maxDist = 5.2, excludeId: string | null = null): { vehicle: PlacedVehicleEntity; distance: number } | null {
    let best: PlacedVehicleEntity | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles.values()) {
      if (v.id === excludeId) continue;
      const cx = v.position.x - camPos.x;
      const cy = v.position.y + v.getCenterHeight() - camPos.y;
      const cz = v.position.z - camPos.z;
      const dist = Math.hypot(cx, cy, cz);
      if (dist > bestDist || dist < 0.25) continue;
      const dot = (cx * rayDir.x + cy * rayDir.y + cz * rayDir.z) / dist;
      const threshold = v.type === 'rocket' ? 0.86 : 0.89;
      if (dot > threshold) {
        bestDist = dist;
        best = v;
      }
    }
    return best ? { vehicle: best, distance: bestDist } : null;
  }

  findNearest(px: number, py: number, pz: number, maxDist = 4.0, excludeId: string | null = null): PlacedVehicleEntity | null {
    let best: PlacedVehicleEntity | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles.values()) {
      if (v.id === excludeId) continue;
      const d = Math.hypot(v.position.x - px, (v.position.y - py) * 0.6, v.position.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  updateIdle(dt: number, mountedId: string | null, playerPos: THREE.Vector3): void {
    for (const v of this.vehicles.values()) {
      const dx = v.position.x - playerPos.x;
      const dz = v.position.z - playerPos.z;
      const visible = dx * dx + dz * dz <= 4600;
      v.root.visible = visible;
      if (!visible) continue;
      v.updateIdle(dt, v.id === mountedId);
    }
  }

  clearAll(): void {
    for (const v of this.vehicles.values()) {
      v.dispose(this.scene);
    }
    this.vehicles.clear();
  }

  dispose(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
      this.saveLocal();
    }
    this.clearAll();
  }
}
