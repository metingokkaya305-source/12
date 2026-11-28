import * as THREE from 'three';
import { SoundEngine } from './SoundEngine';

export type ParkRideKind = 'ferris' | 'carousel';

export interface ParkSeatTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const FERRIS_CENTER = new THREE.Vector3(25.0, 20.0, 62.0);
const CAROUSEL_CENTER = new THREE.Vector3(39.0, 20.0, 62.0);
const FERRIS_HUB_Y = 8.6;
const FERRIS_RADIUS = 6.5;

const _seatVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

function createParkBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#ec4899');
    grad.addColorStop(0.5, '#8b5cf6');
    grad.addColorStop(1, '#06b6d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ RENKLİ LUNAPARK ★', 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AmusementParkSystem {
  public readonly root = new THREE.Group();

  private ferrisRoot = new THREE.Group();
  private ferrisWheelRotor = new THREE.Group();
  private ferrisCabins: Array<{ pivot: THREE.Group; seat: THREE.Object3D; phase: number }> = [];
  private ferrisLightsMesh!: THREE.InstancedMesh;
  private ferrisAngle = 0;

  private carouselRoot = new THREE.Group();
  private carouselRotor = new THREE.Group();
  private carouselHorses: Array<{ group: THREE.Group; baseY: number; phase: number; seat: THREE.Object3D }> = [];
  private carouselLightsMesh!: THREE.InstancedMesh;
  private carouselAngle = 0;
  private carouselNoteStep = 0;
  private carouselNoteTimer = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private parkLampMats: THREE.MeshStandardMaterial[] = [];

  constructor(private scene: THREE.Scene) {
    this._buildFerrisWheel();
    this._buildCarousel();
    this._buildEntranceGate();
    this.root.add(this.ferrisRoot, this.carouselRoot);
    this.scene.add(this.root);
  }

  private _trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private _trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private _buildFerrisWheel(): void {
    this.ferrisRoot.position.copy(FERRIS_CENTER);

    const steelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.78 }));
    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.84 }));
    const deckMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.65 }));

    // Base platform
    const platform = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(4.4, 4.7, 0.26, 20)), deckMat);
    platform.position.y = 0.13;
    platform.receiveShadow = true;
    this.ferrisRoot.add(platform);

    // Dual A-frame steel legs supporting hub along Z axle
    for (const sz of [-1.4, 1.4]) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 9.6, 10)), steelMat);
        leg.position.set(side * 2.1, 4.3, sz);
        leg.rotation.z = side * 0.44;
        leg.castShadow = true;
        this.ferrisRoot.add(leg);
      }
      const axleCap = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 16)), goldMat);
      axleCap.rotation.x = Math.PI / 2;
      axleCap.position.set(0, FERRIS_HUB_Y, sz);
      this.ferrisRoot.add(axleCap);
    }

    // Rotating wheel hub & twin steel rims
    this.ferrisWheelRotor.position.set(0, FERRIS_HUB_Y, 0);
    this.ferrisRoot.add(this.ferrisWheelRotor);

    const centralAxle = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 3.1, 14)), goldMat);
    centralAxle.rotation.x = Math.PI / 2;
    this.ferrisWheelRotor.add(centralAxle);

    for (const rz of [-0.95, 0.95]) {
      const rim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(FERRIS_RADIUS, 0.11, 10, 48)), steelMat);
      rim.position.z = rz;
      const innerRim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(FERRIS_RADIUS * 0.56, 0.07, 8, 36)), goldMat);
      innerRim.position.z = rz;
      this.ferrisWheelRotor.add(rim, innerRim);
    }

    // 8 Radial Spokes + 8 Gravity-Upright Pastel Passenger Gondolas
    const cabinColors = [0xf472b6, 0x38bdf8, 0x34d399, 0xa78bfa, 0xfbbf24, 0xfb7185, 0x2dd4bf, 0xc084fc];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const px = Math.cos(ang) * FERRIS_RADIUS;
      const py = Math.sin(ang) * FERRIS_RADIUS;

      for (const rz of [-0.95, 0.95]) {
        const spoke = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.055, 0.055, FERRIS_RADIUS, 8)), steelMat);
        spoke.position.set(px * 0.5, py * 0.5, rz);
        spoke.rotation.z = ang - Math.PI / 2;
        this.ferrisWheelRotor.add(spoke);
      }

      const bar = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.95, 8)), goldMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(px, py, 0);
      this.ferrisWheelRotor.add(bar);

      // Gondola Cabin suspended at (px, py, 0)
      const cabinPivot = new THREE.Group();
      cabinPivot.position.set(px, py, 0);
      const cabinMat = this._trackMat(new THREE.MeshStandardMaterial({ color: cabinColors[i], roughness: 0.42, metalness: 0.12 }));

      const hangerL = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6)), goldMat);
      hangerL.position.set(-0.45, -0.34, 0);
      const hangerR = hangerL.clone();
      hangerR.position.x = 0.45;

      const roof = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.76, 0.44, 8)), cabinMat);
      roof.position.y = -0.58;
      const tub = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.18, 0.65, 1.32)), cabinMat);
      tub.position.y = -1.42;
      const bench = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.92, 0.18, 1.05)), deckMat);
      bench.position.y = -1.3;

      const seatAnchor = new THREE.Object3D();
      seatAnchor.position.set(0, -1.24, 0);
      cabinPivot.add(hangerL, hangerR, roof, tub, bench, seatAnchor);
      this.ferrisWheelRotor.add(cabinPivot);
      this.ferrisCabins.push({ pivot: cabinPivot, seat: seatAnchor, phase: i * 0.8 });
    }

    // Chasing Pastel Lights around both rims (48 bulbs InstancedMesh)
    const bulbGeo = this._trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
    const bulbMat = this._trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.ferrisLightsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, 48);
    for (let i = 0; i < 48; i++) {
      const side = i < 24 ? -0.98 : 0.98;
      const idx = i % 24;
      const a = (idx / 24) * Math.PI * 2;
      _dummy.position.set(Math.cos(a) * (FERRIS_RADIUS + 0.12), Math.sin(a) * (FERRIS_RADIUS + 0.12), side);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.ferrisLightsMesh.setMatrixAt(i, _dummy.matrix);
      _col.setHex(cabinColors[idx % cabinColors.length]);
      this.ferrisLightsMesh.setColorAt(i, _col);
    }
    this.ferrisLightsMesh.instanceMatrix.needsUpdate = true;
    if (this.ferrisLightsMesh.instanceColor) this.ferrisLightsMesh.instanceColor.needsUpdate = true;
    this.ferrisLightsMesh.computeBoundingSphere();
    this.ferrisWheelRotor.add(this.ferrisLightsMesh);
  }

  private _buildCarousel(): void {
    this.carouselRoot.position.copy(CAROUSEL_CENTER);

    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 }));
    const creamMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.45, metalness: 0.06 }));
    const redMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.48, metalness: 0.08 }));
    const stageMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.52, metalness: 0.08 }));
    const whiteHorseMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 }));
    const pinkHorseMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.35, metalness: 0.05 }));
    const saddleMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 }));

    // Base plinth step
    const plinth = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(4.85, 5.0, 0.22, 24)), creamMat);
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    this.carouselRoot.add(plinth);

    this.carouselRoot.add(this.carouselRotor);

    // Rotating stage
    const stage = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(4.35, 4.45, 0.22, 24)), stageMat);
    stage.position.y = 0.32;
    stage.receiveShadow = true;
    this.carouselRotor.add(stage);

    // Central mirrored column
    const core = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 3.6, 16)), goldMat);
    core.position.y = 2.2;
    this.carouselRotor.add(core);

    // Striped Circus Cone Canopy Roof (12 alternating pink/cream wedges)
    for (let s = 0; s < 12; s++) {
      const a0 = (s / 12) * Math.PI * 2;
      const sliceGeo = this._trackGeo(
        new THREE.ConeGeometry(4.75, 2.2, 2, 1, false, a0, Math.PI / 6 + 0.01)
      );
      const slice = new THREE.Mesh(sliceGeo, s % 2 === 0 ? redMat : creamMat);
      slice.position.y = 5.05;
      slice.castShadow = true;
      this.carouselRotor.add(slice);
    }
    const canopyTrim = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(4.76, 4.76, 0.42, 24, 1, true)), goldMat);
    canopyTrim.position.y = 3.82;
    const crownTip = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.32, 12, 10)), goldMat);
    crownTip.position.y = 6.25;
    this.carouselRotor.add(canopyTrim, crownTip);

    // 24 Chasing Rim Fairy Lights
    const lightGeo = this._trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
    const lightMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.carouselLightsMesh = new THREE.InstancedMesh(lightGeo, lightMat, 24);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      _dummy.position.set(Math.cos(a) * 4.82, 3.82, Math.sin(a) * 4.82);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.carouselLightsMesh.setMatrixAt(i, _dummy.matrix);
      _col.setHex(i % 2 === 0 ? 0xfef08a : 0xf472b6);
      this.carouselLightsMesh.setColorAt(i, _col);
    }
    this.carouselLightsMesh.instanceMatrix.needsUpdate = true;
    if (this.carouselLightsMesh.instanceColor) this.carouselLightsMesh.instanceColor.needsUpdate = true;
    this.carouselLightsMesh.computeBoundingSphere();
    this.carouselRotor.add(this.carouselLightsMesh);

    // 6 Golden Brass Poles & Sculpted White/Pink Bobbing Horses
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const hx = Math.cos(ang) * 3.1;
      const hz = Math.sin(ang) * 3.1;

      const pole = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 3.5, 8)), goldMat);
      pole.position.set(hx, 2.15, hz);
      this.carouselRotor.add(pole);

      const hGroup = new THREE.Group();
      hGroup.position.set(hx, 1.35, hz);
      // Tangent facing clockwise/counter-clockwise around circle
      hGroup.rotation.y = -ang;

      const bodyMat = i % 2 === 0 ? whiteHorseMat : pinkHorseMat;
      const body = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.96)), bodyMat);
      const neck = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.28, 0.56, 0.28)), bodyMat);
      neck.position.set(0, 0.38, -0.38);
      neck.rotation.x = 0.34;
      const head = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.42)), bodyMat);
      head.position.set(0, 0.62, -0.56);
      head.rotation.x = 0.25;
      const saddle = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.44)), saddleMat);
      saddle.position.set(0, 0.22, 0.02);
      const tail = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.11, 0.52, 6)), goldMat);
      tail.position.set(0, 0.02, 0.6);
      tail.rotation.x = -0.65;

      for (const [lx, lz, rx] of [
        [-0.14, -0.34, -0.3],
        [0.14, -0.34, -0.4],
        [-0.14, 0.34, 0.35],
        [0.14, 0.34, 0.25],
      ]) {
        const leg = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.1)), bodyMat);
        leg.position.set(lx, -0.34, lz);
        leg.rotation.x = rx;
        hGroup.add(leg);
      }

      const seatAnchor = new THREE.Object3D();
      seatAnchor.position.set(0, 0.26, 0.04);
      hGroup.add(body, neck, head, saddle, tail, seatAnchor);
      this.carouselRotor.add(hGroup);
      this.carouselHorses.push({ group: hGroup, baseY: 1.35, phase: i * ((Math.PI * 2) / 3), seat: seatAnchor });
    }
  }

  private _buildEntranceGate(): void {
    const poleMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 }));
    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.84 }));
    const bannerTex = createParkBannerTexture();
    this.textures.push(bannerTex);
    const bannerMat = this._trackMat(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45 }));

    const gate = new THREE.Group();
    gate.position.set(32.0, 20.0, 50.2);

    const postL = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 3.8, 12)), poleMat);
    postL.position.set(-2.3, 1.9, 0);
    const postR = postL.clone();
    postR.position.x = 2.3;
    const ballL = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), goldMat);
    ballL.position.set(-2.3, 3.95, 0);
    const ballR = ballL.clone();
    ballR.position.x = 2.3;
    const sign = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(4.8, 1.1, 0.24)), bannerMat);
    sign.position.set(0, 3.45, 0);
    gate.add(postL, postR, ballL, ballR, sign);

    // 4 Corner Glowing Park Lamps
    for (const [lx, lz] of [
      [20.5, 51.5],
      [43.5, 51.5],
      [20.5, 72.5],
      [43.5, 72.5],
    ]) {
      const lp = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 10)), goldMat);
      lp.position.set(lx, 21.4, lz);
      const glow = this._trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf472b6, emissiveIntensity: 0.65, roughness: 0.2 })
      );
      this.parkLampMats.push(glow);
      const orb = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), glow);
      orb.position.set(lx, 22.95, lz);
      this.root.add(lp, orb);
    }

    this.root.add(gate);
  }

  public getSeatWorld(kind: ParkRideKind, index: number, outPos: THREE.Vector3): ParkSeatTransform | null {
    if (kind === 'ferris') {
      const cabin = this.ferrisCabins[index % this.ferrisCabins.length];
      cabin.seat.updateMatrixWorld(true);
      _seatVec.setFromMatrixPosition(cabin.seat.matrixWorld);
      outPos.copy(_seatVec);
      return { x: _seatVec.x, y: _seatVec.y, z: _seatVec.z, yaw: Math.PI };
    }
    const horse = this.carouselHorses[index % this.carouselHorses.length];
    horse.seat.updateMatrixWorld(true);
    _seatVec.setFromMatrixPosition(horse.seat.matrixWorld);
    outPos.copy(_seatVec);
    const horseYaw = this.carouselAngle + horse.group.rotation.y;
    return { x: _seatVec.x, y: _seatVec.y, z: _seatVec.z, yaw: horseYaw };
  }

  public getSafeDisembarkPos(kind: ParkRideKind, outPos: THREE.Vector3): void {
    if (kind === 'ferris') {
      outPos.set(FERRIS_CENTER.x, 20.1, FERRIS_CENTER.z - 5.2);
    } else {
      outPos.set(CAROUSEL_CENTER.x, 20.1, CAROUSEL_CENTER.z - 5.4);
    }
  }

  public findNearestInteract(px: number, py: number, pz: number, maxDist = 6.2): { kind: ParkRideKind; index: number; label: string; action: string } | null {
    const df = Math.hypot(px - FERRIS_CENTER.x, pz - FERRIS_CENTER.z);
    const dc = Math.hypot(px - CAROUSEL_CENTER.x, pz - CAROUSEL_CENTER.z);
    if (df <= maxDist && df <= dc && Math.abs(py - 20.0) < 4.5) {
      // Pick cabin closest to bottom (-PI/2)
      let bestIdx = 0;
      let bestY = Infinity;
      for (let i = 0; i < this.ferrisCabins.length; i++) {
        this.ferrisCabins[i].seat.updateMatrixWorld(true);
        _seatVec.setFromMatrixPosition(this.ferrisCabins[i].seat.matrixWorld);
        if (_seatVec.y < bestY) {
          bestY = _seatVec.y;
          bestIdx = i;
        }
      }
      return { kind: 'ferris', index: bestIdx, label: 'Dönme Dolap · Kabine Bin', action: 'Dönme Dolaba Bin' };
    }
    if (dc <= maxDist && Math.abs(py - 20.0) < 4.5) {
      let bestIdx = 0;
      let bestD = Infinity;
      for (let i = 0; i < this.carouselHorses.length; i++) {
        this.carouselHorses[i].seat.updateMatrixWorld(true);
        _seatVec.setFromMatrixPosition(this.carouselHorses[i].seat.matrixWorld);
        const hd = Math.hypot(_seatVec.x - px, _seatVec.z - pz);
        if (hd < bestD) {
          bestD = hd;
          bestIdx = i;
        }
      }
      return { kind: 'carousel', index: bestIdx, label: 'Atlıkarınca · Ata Bin', action: 'Atlıkarıncaya Bin' };
    }
    return null;
  }

  public raycastInteract(raycaster: THREE.Raycaster, maxDist = 8.5): { kind: ParkRideKind; index: number; label: string; action: string } | null {
    const hits = raycaster.intersectObjects([this.ferrisRoot, this.carouselRoot], true);
    if (hits.length === 0 || hits[0].distance > maxDist) return null;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      if (obj === this.ferrisRoot) {
        let bestIdx = 0;
        let bestY = Infinity;
        for (let i = 0; i < this.ferrisCabins.length; i++) {
          this.ferrisCabins[i].seat.updateMatrixWorld(true);
          _seatVec.setFromMatrixPosition(this.ferrisCabins[i].seat.matrixWorld);
          if (_seatVec.y < bestY) {
            bestY = _seatVec.y;
            bestIdx = i;
          }
        }
        return { kind: 'ferris', index: bestIdx, label: 'Dönme Dolap · Kabine Bin', action: 'Dönme Dolaba Bin' };
      }
      if (obj === this.carouselRoot) {
        return { kind: 'carousel', index: 0, label: 'Atlıkarınca · Ata Bin', action: 'Atlıkarıncaya Bin' };
      }
      obj = obj.parent;
    }
    return null;
  }

  public update(dt: number, elapsed: number, nightFactor: number, playerPos: THREE.Vector3, sound: SoundEngine, isRidingCarousel: boolean): void {
    const clampedDt = Math.min(dt, 0.05);

    // 1. Ferris Wheel smooth rotation + gravity-upright cabins
    this.ferrisAngle = (this.ferrisAngle + clampedDt * 0.26) % (Math.PI * 2);
    this.ferrisWheelRotor.rotation.z = this.ferrisAngle;
    for (const c of this.ferrisCabins) {
      c.pivot.rotation.z = -this.ferrisAngle + Math.sin(elapsed * 1.4 + c.phase) * 0.035;
    }

    // 2. Carousel rotation + sinusoidal up/down horse motion + calliope melody
    this.carouselAngle = (this.carouselAngle + clampedDt * 0.52) % (Math.PI * 2);
    this.carouselRotor.rotation.y = this.carouselAngle;
    for (const h of this.carouselHorses) {
      h.group.position.y = h.baseY + Math.sin(elapsed * 2.6 + h.phase) * 0.34;
    }

    // Chasing pastel bulb pulse at night / day
    const chaseStep = Math.floor(elapsed * 4.5);
    for (let i = 0; i < 48; i++) {
      const lit = (i + chaseStep) % 3 === 0 ? 1.0 : 0.45 + nightFactor * 0.3;
      _col.setHSL(((i % 8) / 8 + elapsed * 0.03) % 1, 0.85, 0.52 * lit + 0.18);
      this.ferrisLightsMesh.setColorAt(i, _col);
    }
    if (this.ferrisLightsMesh.instanceColor) this.ferrisLightsMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < 24; i++) {
      const lit = (i + chaseStep) % 2 === 0 ? 1.0 : 0.48;
      _col.setHex(i % 2 === 0 ? 0xfef08a : 0xf472b6).multiplyScalar(lit + nightFactor * 0.25);
      this.carouselLightsMesh.setColorAt(i, _col);
    }
    if (this.carouselLightsMesh.instanceColor) this.carouselLightsMesh.instanceColor.needsUpdate = true;

    for (const lm of this.parkLampMats) {
      lm.emissiveIntensity = 0.45 + nightFactor * 1.05;
    }

    // Gentle procedural calliope music when nearby or riding Carousel
    const distCarousel = Math.hypot(playerPos.x - CAROUSEL_CENTER.x, playerPos.z - CAROUSEL_CENTER.z);
    if (isRidingCarousel || distCarousel < 22) {
      this.carouselNoteTimer -= clampedDt;
      if (this.carouselNoteTimer <= 0) {
        this.carouselNoteTimer = 0.44;
        sound.playCarouselTick(this.carouselNoteStep++);
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
