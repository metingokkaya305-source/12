import * as THREE from 'three';
import {
  ComputedRailStation,
  getRailCurve,
  getRailCurveLength,
  RAIL_COMPUTED_STATIONS,
} from './railLayout';
import { ParticleSystem } from './ParticleSystem';
import { SoundEngine } from './SoundEngine';

export type TrainSchedulePhase = 'cruising' | 'approaching' | 'stopped' | 'departing';

export interface TrainSeatTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface TrainHudStatus {
  phase: TrainSchedulePhase;
  stationName: string;
  countdownSec: number;
  speed: number;
}

export interface TrainCarInfo {
  index: number;
  name: string;
  group: THREE.Group;
  width: number;
  length: number;
  floorLocalY: number;
}

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _seatVec = new THREE.Vector3();
const _smokeVec = new THREE.Vector3();
const _carLocal = new THREE.Vector3();

function createStationSignTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TrainSystem {
  public readonly root = new THREE.Group();
  public readonly stations: ReadonlyArray<ComputedRailStation> = RAIL_COMPUTED_STATIONS;

  public phase: TrainSchedulePhase = 'cruising';
  public stopTimer = 0;
  public currentStationIdx = 1;

  private curve = getRailCurve();
  private curveLen = getRailCurveLength();
  private headDist = 0;
  private speed = 7.5;
  private doorOpenT = 0;
  private wheelAngle = 0;
  private steamTimer = 0;
  private chugTimer = 0;
  private whistlePlayedForStop = false;

  public readonly locoGroup = new THREE.Group();
  public readonly coach1Group = new THREE.Group(); // 1. Yolcu Vagonu
  public readonly coach2Group = new THREE.Group(); // Restoran & Oyun Vagonu
  public readonly cargoGroup = new THREE.Group();  // Açık Yük Vagonu

  private locoChimneyLocal = new THREE.Vector3(0, 2.75, -1.75);
  private locoHeadlight!: THREE.PointLight;
  private headlightLensMat!: THREE.MeshStandardMaterial;

  private coachDoorMeshes: Array<{ mesh: THREE.Mesh; sideSign: 1 | -1; baseZ: number }> = [];
  private wheelMeshes: THREE.Object3D[] = [];
  private stationClockHands: Array<{ hour: THREE.Object3D; minute: THREE.Object3D }> = [];
  private stationLampMats: THREE.MeshStandardMaterial[] = [];
  private interiorLampMats: THREE.MeshStandardMaterial[] = [];
  private interiorLights: THREE.PointLight[] = [];

  // Interactive Jukebox & Buffet Props in Coach 2
  public jukeboxMesh: THREE.Object3D | null = null;
  public buffetCounterMesh: THREE.Object3D | null = null;
  private musicNotesGroup: THREE.Group = new THREE.Group();
  public isMusicPlaying = false;
  private musicPlayTimer = 0;

  // Dynamic Under-Bridge Coaster Ship
  private underBridgeShip: THREE.Group = new THREE.Group();
  private underBridgeShipZ = -30.0;
  private bridgeShipHornPlayed = false;

  // Mert & Can Cookie Heist in Cargo Car
  private heistGroup: THREE.Group = new THREE.Group();
  public heistActive = false;
  private heistSpeechTimer = 0;

  // Track position delta for carrying walkable players inside train
  private prevLocoPos = new THREE.Vector3();
  public trainDeltaPos = new THREE.Vector3();

  // Seat coordinates local to each Passenger Coach
  private readonly coach1Seats: Array<{ pos: THREE.Vector3; faceDir: number }> = [
    { pos: new THREE.Vector3(-1.15, 0.92, -2.2), faceDir: 0 },
    { pos: new THREE.Vector3(1.15, 0.92, -2.2), faceDir: 0 },
    { pos: new THREE.Vector3(-1.15, 0.92, -0.7), faceDir: Math.PI },
    { pos: new THREE.Vector3(1.15, 0.92, -0.7), faceDir: Math.PI },
    { pos: new THREE.Vector3(-1.15, 0.92, 0.8), faceDir: 0 },
    { pos: new THREE.Vector3(1.15, 0.92, 0.8), faceDir: 0 },
    { pos: new THREE.Vector3(-1.15, 0.92, 2.3), faceDir: Math.PI },
    { pos: new THREE.Vector3(1.15, 0.92, 2.3), faceDir: Math.PI },
  ];

  // Dining Booth seats in Restaurant Coach 2
  private readonly coach2Seats: Array<{ pos: THREE.Vector3; faceDir: number }> = [
    { pos: new THREE.Vector3(-1.15, 0.92, -1.8), faceDir: 0 },
    { pos: new THREE.Vector3(-1.15, 0.92, -0.6), faceDir: Math.PI },
    { pos: new THREE.Vector3(-1.15, 0.92, 0.9), faceDir: 0 },
    { pos: new THREE.Vector3(-1.15, 0.92, 2.1), faceDir: Math.PI },
    { pos: new THREE.Vector3(1.15, 0.92, 1.8), faceDir: 0 },
    { pos: new THREE.Vector3(1.15, 0.92, 2.6), faceDir: Math.PI },
  ];

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor(private scene: THREE.Scene) {
    const townSt = this.stations.find((s) => s.id === 'town') ?? this.stations[0];
    this.currentStationIdx = this.stations.indexOf(townSt);
    this.headDist = ((townSt.t * this.curveLen) + this.curveLen) % this.curveLen;
    this.phase = 'stopped';
    this.stopTimer = 15.0;
    this.speed = 0;
    this.doorOpenT = 1;

    this._buildTracks();
    this._buildStations();
    this._buildTrainCars();
    this._buildUnderBridgeShip();

    this.root.add(this.locoGroup, this.coach1Group, this.coach2Group, this.cargoGroup, this.underBridgeShip);
    this._syncCarTransforms(0);
    this.prevLocoPos.copy(this.locoGroup.position);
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

  private _buildTracks(): void {
    const sleeperCount = 520;
    const sleeperGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 0.1, 0.24));
    const sleeperMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.84, metalness: 0.04 }));
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    sleeperInst.receiveShadow = true;

    const railCount = 520;
    const segLen = (this.curveLen / railCount) * 1.04;
    const railGeo = this._trackGeo(new THREE.BoxGeometry(0.12, 0.14, segLen));
    const railMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.85 }));
    const leftRailInst = new THREE.InstancedMesh(railGeo, railMat, railCount);
    const rightRailInst = new THREE.InstancedMesh(railGeo, railMat, railCount);

    for (let i = 0; i < railCount; i++) {
      const t = i / railCount;
      this.curve.getPointAt(t, _pt);
      this.curve.getTangentAt(t, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      const pitch = -Math.asin(Math.max(-0.45, Math.min(0.45, _tan.y)));

      _dummy.position.set(_pt.x, _pt.y - 0.03, _pt.z);
      _dummy.rotation.set(pitch, yaw, 0, 'YXZ');
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, _dummy.matrix);

      const hLen = Math.hypot(_tan.x, _tan.z) || 1;
      const rx = -_tan.z / hLen;
      const rz = _tan.x / hLen;

      _dummy.position.set(_pt.x + rx * 0.72, _pt.y + 0.07, _pt.z + rz * 0.72);
      _dummy.updateMatrix();
      leftRailInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(_pt.x - rx * 0.72, _pt.y + 0.07, _pt.z - rz * 0.72);
      _dummy.updateMatrix();
      rightRailInst.setMatrixAt(i, _dummy.matrix);
    }

    sleeperInst.instanceMatrix.needsUpdate = true;
    leftRailInst.instanceMatrix.needsUpdate = true;
    rightRailInst.instanceMatrix.needsUpdate = true;
    sleeperInst.computeBoundingSphere();
    leftRailInst.computeBoundingSphere();
    rightRailInst.computeBoundingSphere();

    this.root.add(sleeperInst, leftRailInst, rightRailInst);
  }

  private _buildStations(): void {
    const stoneMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.05 }));
    const woodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.68, metalness: 0.06 }));
    const canopyMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.14 }));
    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.82 }));
    const clockFaceMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.35 }));
    const handMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));

    for (const st of this.stations) {
      const sg = new THREE.Group();
      const sideOffset = 3.5 * st.platformSide;
      sg.position.set(st.x + st.rx * sideOffset, st.y - 0.08, st.z + st.rz * sideOffset);
      sg.rotation.y = st.yaw;

      // Platform
      const deck = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.8, 0.52, 16.4)), stoneMat);
      deck.position.y = 0.26;
      deck.receiveShadow = true;
      sg.add(deck);

      // Canopy Pillars & Roof
      for (const pz of [-6.4, 0, 6.4]) {
        for (const px of [-1.35, 1.35]) {
          const post = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.26, 3.4, 0.26)), woodMat);
          post.position.set(px, 2.2, pz);
          post.castShadow = true;
          sg.add(post);
        }
      }

      const roofL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.55, 0.16, 15.8)), canopyMat);
      roofL.position.set(-1.1, 4.1, 0);
      roofL.rotation.z = 0.28;
      const roofR = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.55, 0.16, 15.8)), canopyMat);
      roofR.position.set(1.1, 4.1, 0);
      roofR.rotation.z = -0.28;
      const ridge = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.35, 0.2, 15.9)), goldMat);
      ridge.position.set(0, 4.42, 0);
      sg.add(roofL, roofR, ridge);

      // Signboard
      const signTex = createStationSignTexture(st.name);
      this.textures.push(signTex);
      const signMat = this._trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }));
      const signBoard = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.18, 0.82, 4.2)), signMat);
      signBoard.position.set(-1.45 * st.platformSide, 3.35, 0);
      sg.add(signBoard);

      // Clock
      const clockGroup = new THREE.Group();
      clockGroup.position.set(0, 3.25, 3.4);
      const casing = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.18, 20)), goldMat);
      casing.rotation.z = Math.PI / 2;
      const dialA = new THREE.Mesh(this._trackGeo(new THREE.CircleGeometry(0.38, 20)), clockFaceMat);
      dialA.rotation.y = Math.PI / 2;
      dialA.position.x = 0.1;
      const dialB = new THREE.Mesh(this._trackGeo(new THREE.CircleGeometry(0.38, 20)), clockFaceMat);
      dialB.rotation.y = -Math.PI / 2;
      dialB.position.x = -0.1;
      const minutePivot = new THREE.Group();
      minutePivot.position.x = 0.11;
      const minHand = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.03, 0.28, 0.03)), handMat);
      minHand.position.y = 0.11;
      minutePivot.add(minHand);
      const hourPivot = new THREE.Group();
      hourPivot.position.x = 0.12;
      const hrHand = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.03, 0.19, 0.04)), handMat);
      hrHand.position.y = 0.07;
      hourPivot.add(hrHand);
      clockGroup.add(casing, dialA, dialB, minutePivot, hourPivot);
      sg.add(clockGroup);
      this.stationClockHands.push({ hour: hourPivot, minute: minutePivot });

      // Waiting Benches
      for (const bz of [-3.6, 3.6]) {
        const seat = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.68, 0.12, 2.2)), woodMat);
        seat.position.set(0.7 * st.platformSide, 0.94, bz);
        const back = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.12, 0.56, 2.2)), woodMat);
        back.position.set(1.0 * st.platformSide, 1.24, bz);
        sg.add(seat, back);
      }

      // Station Lamps
      const lampMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.7, roughness: 0.2 })
      );
      this.stationLampMats.push(lampMat);
      for (const lz of [-6.4, 6.4]) {
        const bulb = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.2, 10, 8)), lampMat);
        bulb.position.set(-1.35 * st.platformSide, 3.65, lz);
        sg.add(bulb);
      }

      this.root.add(sg);
    }
  }

  private _addFlangedWheelPair(parent: THREE.Group, zPos: number, radius: number, wheelMat: THREE.Material, rimMat: THREE.Material): void {
    const axle = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8)), rimMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, radius, zPos);
    parent.add(axle);

    for (const wx of [-0.74, 0.74]) {
      const wheel = new THREE.Group();
      wheel.position.set(wx, radius, zPos);
      const disc = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(radius, radius, 0.11, 16)), wheelMat);
      disc.rotation.z = Math.PI / 2;
      const flange = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(radius + 0.06, radius + 0.06, 0.04, 16)), rimMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.x = wx < 0 ? 0.04 : -0.04;
      wheel.add(disc, flange);
      parent.add(wheel);
      this.wheelMeshes.push(wheel);
    }
  }

  private _buildTrainCars(): void {
    const blackBoilerMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 }));
    const redIronMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.35 }));
    const brassMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 }));
    const steelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 }));
    const darkChassisMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.35 }));
    const creamRoofMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 }));
    const floorMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 }));
    const velvetMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 }));
    const glassMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false })
    );

    // 1. STEAM LOCOMOTIVE
    const chassis = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.1, 0.36, 6.2)), darkChassisMat);
    chassis.position.set(0, 0.66, 0);
    chassis.castShadow = true;
    this.locoGroup.add(chassis);

    const bufferBeam = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.3, 0.38, 0.34)), redIronMat);
    bufferBeam.position.set(0, 0.66, -3.15);
    const cowcatcher = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(1.05, 1.05, 4)), redIronMat);
    cowcatcher.rotation.x = -Math.PI / 2;
    cowcatcher.rotation.y = Math.PI / 4;
    cowcatcher.position.set(0, 0.45, -3.45);
    this.locoGroup.add(bufferBeam, cowcatcher);

    const boiler = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 3.6, 20)), blackBoilerMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.62, -1.05);
    boiler.castShadow = true;
    this.locoGroup.add(boiler);

    for (const bz of [-2.3, -1.1, 0.1]) {
      const band = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.86, 0.04, 8, 22)), brassMat);
      band.position.set(0, 1.62, bz);
      this.locoGroup.add(band);
    }
    const dome = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.36, 12, 10)), brassMat);
    dome.position.set(0, 2.45, -0.65);
    this.locoGroup.add(dome);

    const headlightHousing = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.38, 14)), brassMat);
    headlightHousing.rotation.x = Math.PI / 2;
    headlightHousing.position.set(0, 1.95, -2.95);
    this.headlightLensMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4, roughness: 0.1 })
    );
    const headlightLens = new THREE.Mesh(this._trackGeo(new THREE.CircleGeometry(0.22, 14)), this.headlightLensMat);
    headlightLens.rotation.y = Math.PI;
    headlightLens.position.set(0, 1.95, -3.15);
    this.locoHeadlight = new THREE.PointLight(0xfef08a, 1.4, 25, 1.5);
    this.locoHeadlight.position.set(0, 2.0, -3.4);
    this.locoGroup.add(headlightHousing, headlightLens, this.locoHeadlight);

    const chimney = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.26, 0.18, 0.96, 14)), blackBoilerMat);
    chimney.position.set(0, 2.55, -1.85);
    const chimneyRim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.26, 0.05, 8, 16)), brassMat);
    chimneyRim.rotation.x = Math.PI / 2;
    chimneyRim.position.set(0, 3.0, -1.85);
    this.locoGroup.add(chimney, chimneyRim);

    const cabBack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.3, 2.15, 2.15)), redIronMat);
    cabBack.position.set(0, 1.92, 1.85);
    cabBack.castShadow = true;
    const cabRoof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.5, 0.18, 2.4)), blackBoilerMat);
    cabRoof.position.set(0, 3.05, 1.85);
    this.locoGroup.add(cabBack, cabRoof);

    this._addFlangedWheelPair(this.locoGroup, -2.2, 0.38, redIronMat, steelMat);
    this._addFlangedWheelPair(this.locoGroup, -0.8, 0.52, redIronMat, steelMat);
    this._addFlangedWheelPair(this.locoGroup, 0.6, 0.52, redIronMat, steelMat);
    this._addFlangedWheelPair(this.locoGroup, 2.0, 0.44, redIronMat, steelMat);

    // ==========================================================
    // 2. COACH 1: EXPANDED 1. YOLCU VAGONU (Wide aisle, walk-through)
    // Width: 3.2m, Length: 7.6m. Wide central aisle: X = -0.6..0.6
    // ==========================================================
    const buildSpaciousCoachShell = (group: THREE.Group, bodyColor: number) => {
      const bodyMat = this._trackMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.15 }));
      // Chassis & Walkable Floor (Floor top surface is at local Y = 0.76)
      const uFrame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.1, 0.32, 7.5)), darkChassisMat);
      uFrame.position.y = 0.52;
      const floor = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.04, 0.14, 7.4)), floorMat);
      floor.position.y = 0.72;
      floor.receiveShadow = true;
      group.add(uFrame, floor);

      // End bulkheads with central gangway opening (for walking between cars!)
      for (const ez of [-3.65, 3.65]) {
        const wallL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.0, 2.1, 0.14)), bodyMat);
        wallL.position.set(-1.0, 1.82, ez);
        const wallR = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.0, 2.1, 0.14)), bodyMat);
        wallR.position.set(1.0, 1.82, ez);
        const topHeader = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.04, 0.32, 0.14)), bodyMat);
        topHeader.position.set(0, 2.76, ez);
        // Inter-car accordion rubber bellows / gangway threshold
        const bellows = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.2, 2.0, 0.32)), darkChassisMat);
        bellows.position.set(0, 1.8, ez + (ez > 0 ? 0.2 : -0.2));
        group.add(wallL, wallR, topHeader, bellows);
      }

      // Side Walls with Panoramic Windows
      for (const sx of [-1.52, 1.52]) {
        const lowerSide = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 0.76, 6.2)), bodyMat);
        lowerSide.position.set(sx, 1.14, -0.42);
        const upperHeader = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 0.34, 7.3)), bodyMat);
        upperHeader.position.set(sx, 2.72, 0);

        // Window Pillars
        for (const pz of [-3.4, -2.1, -0.8, 0.5, 1.8]) {
          const pillar = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.16, 1.1, 0.2)), bodyMat);
          pillar.position.set(sx, 2.02, pz);
          group.add(pillar);
        }

        // Curved Observation Glass Windows
        const winGlass = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.06, 1.05, 5.8)), glassMat);
        winGlass.position.set(sx, 2.02, -0.45);
        group.add(lowerSide, upperHeader, winGlass);

        // Sliding platform exit doors at rear side (Z = 2.8)
        const doorMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.12, 1.86, 0.95)), brassMat);
        doorMesh.position.set(sx * 0.99, 1.72, 2.8);
        group.add(doorMesh);
        this.coachDoorMeshes.push({ mesh: doorMesh, sideSign: sx < 0 ? -1 : 1, baseZ: 2.8 });
      }

      // Arched Cream Roof
      const roof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.28, 0.24, 7.6)), creamRoofMat);
      roof.position.y = 2.96;
      roof.castShadow = true;
      const roofRidge = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.6, 0.22, 6.8)), bodyMat);
      roofRidge.position.y = 3.16;
      group.add(roof, roofRidge);

      // Warm interior ceiling lamps
      const ceilingLampMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.8, roughness: 0.2 })
      );
      this.interiorLampMats.push(ceilingLampMat);
      for (const lz of [-2.2, 0.2, 2.4]) {
        const lamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), ceilingLampMat);
        lamp.position.set(0, 2.82, lz);
        group.add(lamp);
      }
      const coachLight = new THREE.PointLight(0xfef08a, 0.9, 14, 1.5);
      coachLight.position.set(0, 2.7, 0);
      group.add(coachLight);
      this.interiorLights.push(coachLight);

      this._addFlangedWheelPair(group, -2.5, 0.38, redIronMat, steelMat);
      this._addFlangedWheelPair(group, 2.5, 0.38, redIronMat, steelMat);
    };

    buildSpaciousCoachShell(this.coach1Group, 0x059669); // Emerald Coach 1

    // Coach 1 Seats & Tables along flanks (Wide 1.2m central walk corridor!)
    for (const s of this.coach1Seats) {
      const chairBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.24, 0.58)), velvetMat);
      chairBase.position.set(s.pos.x, s.pos.y, s.pos.z);
      const chairBack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.62, 0.16)), velvetMat);
      chairBack.position.set(s.pos.x, s.pos.y + 0.36, s.pos.z + (s.faceDir === 0 ? 0.24 : -0.24));
      this.coach1Group.add(chairBase, chairBack);
    }
    // 2 Polished Mahogany Tables between facing seats
    for (const tz of [-1.45, 1.55]) {
      for (const tx of [-1.15, 1.15]) {
        const table = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.68, 0.65, 0.52)), floorMat);
        table.position.set(tx, 1.12, tz);
        const lamp = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8)), brassMat);
        lamp.position.set(tx, 1.55, tz);
        this.coach1Group.add(table, lamp);
      }
    }

    // ==========================================================
    // 3. COACH 2: RESTORAN & OYUN VAGONU (Dining & Lounge Coach)
    // Buffet Counter, Jukebox, Dining Booths, Observation Windows
    // ==========================================================
    buildSpaciousCoachShell(this.coach2Group, 0xd97706); // Warm Amber / Royal Gold

    // A) Snack Buffet Counter (Mahogany & Brass with treats display)
    const buffetGroup = new THREE.Group();
    buffetGroup.position.set(0.95, 0.76, -1.8);
    const counterBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.85, 0.95, 2.6)), floorMat);
    counterBase.position.set(0, 0.48, 0);
    const counterTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.92, 0.08, 2.7)), brassMat);
    counterTop.position.set(0, 0.98, 0);
    buffetGroup.add(counterBase, counterTop);

    // Cake & Snack Displays on counter
    const foodMat1 = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })); // Croissant
    const foodMat2 = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 })); // Cupcake
    const foodMat3 = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })); // Pizza slice
    const drinkMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.2 })); // Milkshake bottle

    const foodDisplays: Array<{ ox: number; oz: number; fMat: THREE.Material }> = [
      { ox: 0, oz: -0.85, fMat: foodMat1 },
      { ox: 0, oz: -0.3, fMat: foodMat2 },
      { ox: 0, oz: 0.3, fMat: foodMat3 },
      { ox: 0, oz: 0.85, fMat: drinkMat },
    ];

    for (const item of foodDisplays) {
      const plate = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12)), brassMat);
      plate.position.set(item.ox, 1.02, item.oz);
      const foodItem = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.12, 8, 8)), item.fMat);
      foodItem.position.set(item.ox, 1.14, item.oz);
      buffetGroup.add(plate, foodItem);
    }
    this.coach2Group.add(buffetGroup);
    this.buffetCounterMesh = buffetGroup;

    // B) Retro Jukebox / Music Box (Retro Müzik Kutusu)
    const jukeGroup = new THREE.Group();
    jukeGroup.position.set(0.95, 0.76, 0.2);
    const jukeBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 1.45, 0.82)), darkChassisMat);
    jukeBody.position.set(0, 0.72, 0);
    const jukeArch = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.41, 0.41, 0.72, 16)), redIronMat);
    jukeArch.rotation.z = Math.PI / 2;
    jukeArch.position.set(0, 1.42, 0);
    const neonGrille = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.08, 0.75, 0.55)), brassMat);
    neonGrille.position.set(-0.35, 0.8, 0);
    jukeGroup.add(jukeBody, jukeArch, neonGrille);
    this.coach2Group.add(jukeGroup);
    this.jukeboxMesh = jukeGroup;

    // C) Dining Booths with Red-Checkered Tables on opposite flank (X = -1.15)
    for (const s of this.coach2Seats) {
      const chairBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.24, 0.58)), velvetMat);
      chairBase.position.set(s.pos.x, s.pos.y, s.pos.z);
      const chairBack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.62, 0.16)), velvetMat);
      chairBack.position.set(s.pos.x, s.pos.y + 0.36, s.pos.z + (s.faceDir === 0 ? 0.24 : -0.24));
      this.coach2Group.add(chairBase, chairBack);
    }
    // 2 Dining Tables with lamps
    for (const tz of [-1.2, 1.5]) {
      const dTable = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.65, 0.72)), floorMat);
      dTable.position.set(-1.15, 1.12, tz);
      const tCloth = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.76, 0.04, 0.76)), redIronMat);
      tCloth.position.set(-1.15, 1.46, tz);
      const lamp = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8)), brassMat);
      lamp.position.set(-1.15, 1.62, tz);
      this.coach2Group.add(dTable, tCloth, lamp);
    }

    // D) Conductor Osman (Kondüktör Osman) stationed in Restaurant Coach
    const conductorGroup = new THREE.Group();
    conductorGroup.position.set(0.7, 0.76, 1.6);
    const cBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.45, 0.72, 0.28)), darkChassisMat);
    cBody.position.y = 0.82;
    const cHead = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.26)), this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf3c6a5 })));
    cHead.position.y = 1.34;
    const cCap = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12)), darkChassisMat);
    cCap.position.y = 1.52;
    const cBadge = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.04)), brassMat);
    cBadge.position.set(0, 1.52, -0.16);
    conductorGroup.add(cBody, cHead, cCap, cBadge);
    this.coach2Group.add(conductorGroup);

    // ==========================================================
    // 4. CARGO WAGON (Yük Vagonu) with Mert & Can Cookie Heist!
    // ==========================================================
    const woodCrateMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
    const oakBarrelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }));
    const cargoBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.6, 0.32, 6.2)), darkChassisMat);
    cargoBase.position.y = 0.52;
    const cargoFloor = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.54, 0.12, 6.1)), woodCrateMat);
    cargoFloor.position.y = 0.72;
    this.cargoGroup.add(cargoBase, cargoFloor);

    // Wooden slat walls
    for (const sx of [-1.22, 1.22]) {
      const side = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 0.85, 6.1)), woodCrateMat);
      side.position.set(sx, 1.15, 0);
      this.cargoGroup.add(side);
    }
    for (const ez of [-2.95, 2.95]) {
      const end = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.54, 0.85, 0.14)), woodCrateMat);
      end.position.set(0, 1.15, ez);
      this.cargoGroup.add(end);
    }

    // Cargo Crates & Barrels
    for (const [cx, cy, cz, sc] of [
      [-0.65, 1.25, -1.8, 0.95],
      [0.65, 1.2, -1.7, 0.85],
      [0, 2.05, -1.75, 0.75],
      [-0.6, 1.2, 1.4, 0.85],
    ]) {
      const crate = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(sc, sc, sc)), woodCrateMat);
      crate.position.set(cx, cy, cz);
      crate.castShadow = true;
      this.cargoGroup.add(crate);
    }
    for (const [bx, bz] of [
      [0.65, 0.9],
      [0.65, 1.8],
    ]) {
      const barrel = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.36, 0.38, 0.95, 12)), oakBarrelMat);
      barrel.position.set(bx, 1.25, bz);
      this.cargoGroup.add(barrel);
    }

    // Mert & Can Cookie Heist Animated Diorama inside Cargo Car!
    this.heistGroup.position.set(-0.3, 0.76, 0.2);
    // Can holding cookie
    const canAvatar = new THREE.Group();
    canAvatar.position.set(-0.35, 0, 0);
    const canBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.36, 0.55, 0.24)), this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7 })));
    canBody.position.y = 0.65;
    const canHead = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)), this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf3c6a5 })));
    canHead.position.y = 1.05;
    const cookie = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8)), foodMat1);
    cookie.rotation.x = Math.PI / 2;
    cookie.position.set(0.18, 0.75, -0.15);
    canAvatar.add(canBody, canHead, cookie);

    // Mert sneaking with apple
    const mertAvatar = new THREE.Group();
    mertAvatar.position.set(0.35, 0, -0.2);
    const mertBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.36, 0.55, 0.24)), redIronMat);
    mertBody.position.y = 0.65;
    const mertHead = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)), this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf3c6a5 })));
    mertHead.position.y = 1.05;
    const apple = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), redIronMat);
    apple.position.set(-0.16, 0.75, -0.15);
    mertAvatar.add(mertBody, mertHead, apple);

    this.heistGroup.add(canAvatar, mertAvatar);
    this.cargoGroup.add(this.heistGroup);

    this._addFlangedWheelPair(this.cargoGroup, -2.1, 0.38, redIronMat, steelMat);
    this._addFlangedWheelPair(this.cargoGroup, 2.1, 0.38, redIronMat, steelMat);
  }

  // Under-Bridge Cargo Coaster Ship that sails below the Eastern River trestle bridge
  private _buildUnderBridgeShip(): void {
    const woodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3f18, roughness: 0.65 }));
    const sailMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.7, side: THREE.DoubleSide }));
    const hull = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 1.4, 7.8)), woodMat);
    hull.position.y = 16.8;
    const mast = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 5.5, 8)), woodMat);
    mast.position.set(0, 19.8, -0.8);
    const sail = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(2.8, 3.2)), sailMat);
    sail.position.set(0, 20.2, -0.75);
    this.underBridgeShip.add(hull, mast, sail);
    // River position below Eastern Trestle Bridge (X: 84, Y: 16.5, Z: -16)
    this.underBridgeShip.position.set(84, 0, -32);
    this.underBridgeShip.rotation.y = Math.PI / 2;
  }

  private _wrapDist(d: number): number {
    return ((d % this.curveLen) + this.curveLen) % this.curveLen;
  }

  private _placeCarAtDist(group: THREE.Group, dist: number): void {
    const t = this._wrapDist(dist) / this.curveLen;
    this.curve.getPointAt(t, _pt);
    this.curve.getTangentAt(t, _tan);
    const yaw = Math.atan2(-_tan.x, -_tan.z);
    const pitch = Math.asin(Math.max(-0.4, Math.min(0.4, _tan.y)));
    group.position.copy(_pt);
    group.rotation.order = 'YXZ';
    group.rotation.y = yaw;
    group.rotation.x = pitch;
  }

  private _syncCarTransforms(dt: number): void {
    this._placeCarAtDist(this.locoGroup, this.headDist);
    this._placeCarAtDist(this.coach1Group, this.headDist - 7.5);
    this._placeCarAtDist(this.coach2Group, this.headDist - 15.3);
    this._placeCarAtDist(this.cargoGroup, this.headDist - 22.8);

    this.wheelAngle += this.speed * dt * 2.2;
    for (const w of this.wheelMeshes) {
      w.rotation.x = -this.wheelAngle;
    }

    const targetDoor = this.phase === 'stopped' ? 1 : 0;
    this.doorOpenT = THREE.MathUtils.damp(this.doorOpenT, targetDoor, 7.0, Math.max(0.016, dt));
    for (const d of this.coachDoorMeshes) {
      d.mesh.position.z = d.baseZ - this.doorOpenT * 0.88;
    }
  }

  // Check if a world point is inside any of the train cars (for free walking inside the train!)
  public getCarAtWorldPos(p: THREE.Vector3): {
    carIdx: number;
    group: THREE.Group;
    localPos: THREE.Vector3;
    floorWorldY: number;
    isInside: boolean;
  } | null {
    const cars = [
      { idx: 0, grp: this.coach1Group, width: 3.1, length: 7.5 },
      { idx: 1, grp: this.coach2Group, width: 3.1, length: 7.5 },
      { idx: 2, grp: this.cargoGroup, width: 2.6, length: 6.2 },
    ];
    for (const c of cars) {
      c.grp.updateMatrixWorld(true);
      _carLocal.copy(p).applyMatrix4(c.grp.matrixWorld.clone().invert());
      const inX = Math.abs(_carLocal.x) <= c.width / 2 + 0.1;
      const inZ = Math.abs(_carLocal.z) <= c.length / 2 + 0.3;
      const inY = _carLocal.y >= 0.5 && _carLocal.y <= 3.2;
      if (inX && inZ && inY) {
        _dummy.position.set(0, 0.76, 0);
        _dummy.applyMatrix4(c.grp.matrixWorld);
        return {
          carIdx: c.idx,
          group: c.grp,
          localPos: _carLocal.clone(),
          floorWorldY: _dummy.position.y,
          isInside: true,
        };
      }
    }
    return null;
  }

  public getCoachSeatWorld(coachIdx: number, seatIdx: number, outPos: THREE.Vector3): TrainSeatTransform | null {
    const isCoach2 = coachIdx === 1;
    const group = isCoach2 ? this.coach2Group : this.coach1Group;
    const seats = isCoach2 ? this.coach2Seats : this.coach1Seats;
    const seat = seats[seatIdx % seats.length];
    group.updateMatrixWorld(true);
    _seatVec.copy(seat.pos).applyMatrix4(group.matrixWorld);
    outPos.copy(_seatVec);
    return {
      x: _seatVec.x,
      y: _seatVec.y,
      z: _seatVec.z,
      yaw: group.rotation.y + seat.faceDir,
    };
  }

  public getSafeDisembarkPos(coachIdx: number, outPos: THREE.Vector3): void {
    const group = coachIdx === 1 ? this.coach2Group : this.coach1Group;
    group.updateMatrixWorld(true);
    const st = this.stations[this.currentStationIdx];
    const sideOffset = this.phase === 'stopped' ? 2.8 * st.platformSide : 2.5;
    _seatVec.set(sideOffset, 0.35, 2.8).applyMatrix4(group.matrixWorld);
    outPos.copy(_seatVec);
  }

  public findNearestInteract(
    px: number,
    py: number,
    pz: number,
    maxDist = 6.2
  ): {
    coachIdx: number;
    seatIdx: number;
    label: string;
    action: string;
    isBuffet?: boolean;
    isJukebox?: boolean;
  } | null {
    // 1. Check if player is near Jukebox or Buffet inside Coach 2
    if (this.jukeboxMesh) {
      _dummy.position.set(0.95, 1.2, 0.2).applyMatrix4(this.coach2Group.matrixWorld);
      if (Math.hypot(_dummy.position.x - px, _dummy.position.z - pz) < 2.4 && Math.abs(_dummy.position.y - py) < 2.0) {
        return {
          coachIdx: 1,
          seatIdx: 0,
          label: 'Tren Müzik Kutusu · Şarkı Çal',
          action: 'Tren Müzik Kutusu · Şarkı Çal',
          isJukebox: true,
        };
      }
    }
    if (this.buffetCounterMesh) {
      _dummy.position.set(0.95, 1.2, -1.8).applyMatrix4(this.coach2Group.matrixWorld);
      if (Math.hypot(_dummy.position.x - px, _dummy.position.z - pz) < 2.6 && Math.abs(_dummy.position.y - py) < 2.0) {
        return {
          coachIdx: 1,
          seatIdx: 0,
          label: 'Atıştırmalık Büfesi · İkram Al',
          action: 'Atıştırmalık Büfesi · İkram Al',
          isBuffet: true,
        };
      }
    }

    // 2. Train boarding
    const coaches = [
      { idx: 0, grp: this.coach1Group, title: '1. Yolcu Vagonu' },
      { idx: 1, grp: this.coach2Group, title: 'Restoran & Oyun Vagonu' },
    ];
    let best: { coachIdx: number; seatIdx: number; dist: number; title: string } | null = null;
    for (const c of coaches) {
      const d = Math.hypot(c.grp.position.x - px, c.grp.position.z - pz);
      if (d <= maxDist && Math.abs(py - c.grp.position.y) < 5.0) {
        if (!best || d < best.dist) {
          best = { coachIdx: c.idx, seatIdx: 0, dist: d, title: c.title };
        }
      }
    }
    if (!best) return null;
    return {
      coachIdx: best.coachIdx,
      seatIdx: best.seatIdx,
      label: `${best.title} · Vagona Bin & Gez`,
      action: `Vagona Bin (${best.title})`,
    };
  }

  public raycastInteract(
    raycaster: THREE.Raycaster,
    maxDist = 9.0
  ): {
    coachIdx: number;
    seatIdx: number;
    label: string;
    action: string;
    isBuffet?: boolean;
    isJukebox?: boolean;
  } | null {
    const hits = raycaster.intersectObjects([this.coach1Group, this.coach2Group, this.locoGroup, this.cargoGroup], true);
    if (hits.length === 0 || hits[0].distance > maxDist) return null;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      if (obj === this.jukeboxMesh) {
        return {
          coachIdx: 1,
          seatIdx: 0,
          label: 'Tren Müzik Kutusu · Şarkı Çal',
          action: 'Tren Müzik Kutusu · Şarkı Çal',
          isJukebox: true,
        };
      }
      if (obj === this.buffetCounterMesh) {
        return {
          coachIdx: 1,
          seatIdx: 0,
          label: 'Atıştırmalık Büfesi · İkram Al',
          action: 'Atıştırmalık Büfesi · İkram Al',
          isBuffet: true,
        };
      }
      if (obj === this.coach1Group || obj === this.locoGroup) {
        return { coachIdx: 0, seatIdx: 0, label: '1. Yolcu Vagonu · Vagona Bin', action: 'Vagona Bin (1. Vagon)' };
      }
      if (obj === this.coach2Group) {
        return { coachIdx: 1, seatIdx: 0, label: 'Restoran & Oyun Vagonu · Bin', action: 'Restoran Vagonuna Bin' };
      }
      obj = obj.parent;
    }
    return null;
  }

  public getTrainHudStatus(): TrainHudStatus {
    const st = this.stations[this.currentStationIdx];
    return {
      phase: this.phase,
      stationName: st.shortName,
      countdownSec: Math.ceil(this.stopTimer),
      speed: this.speed,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    nightFactor: number,
    playerPos: THREE.Vector3,
    particles: ParticleSystem,
    sound: SoundEngine
  ): void {
    const clampedDt = Math.min(dt, 0.05);
    const nextStation = this.stations[this.currentStationIdx];
    const targetDist = nextStation.t * this.curveLen;
    const distToStation = this._wrapDist(targetDist - this.headDist);

    const distPlayerToLoco = Math.hypot(
      this.locoGroup.position.x - playerPos.x,
      this.locoGroup.position.z - playerPos.z
    );

    if (this.phase === 'stopped') {
      this.speed = 0;
      this.stopTimer -= clampedDt;
      if (this.stopTimer <= 0) {
        this.phase = 'departing';
        this.whistlePlayedForStop = false;
        this.currentStationIdx = (this.currentStationIdx + 1) % this.stations.length;
        if (distPlayerToLoco < 58) {
          sound.playTrainWhistle();
        }
      }
    } else if (this.phase === 'departing') {
      this.speed = THREE.MathUtils.damp(this.speed, 9.2, 1.35, clampedDt);
      this.headDist = this._wrapDist(this.headDist + this.speed * clampedDt);
      if (this.speed > 7.6) {
        this.phase = 'cruising';
      }
    } else if (this.phase === 'cruising') {
      this.speed = THREE.MathUtils.damp(this.speed, 9.4, 2.2, clampedDt);
      this.headDist = this._wrapDist(this.headDist + this.speed * clampedDt);
      if (distToStation < 28.0 && distToStation > 0.5) {
        this.phase = 'approaching';
        if (!this.whistlePlayedForStop) {
          this.whistlePlayedForStop = true;
          if (distPlayerToLoco < 72) {
            sound.playTrainWhistle();
          }
        }
      }
    } else {
      const desiredSpeed = Math.max(1.4, (distToStation / 28.0) * 8.8);
      this.speed = THREE.MathUtils.damp(this.speed, desiredSpeed, 3.6, clampedDt);
      const step = this.speed * clampedDt;
      if (distToStation <= step + 0.35) {
        this.headDist = targetDist;
        this.speed = 0;
        this.phase = 'stopped';
        this.stopTimer = 15.0;
      } else {
        this.headDist = this._wrapDist(this.headDist + step);
      }
    }

    this._syncCarTransforms(clampedDt);

    // Compute delta position of locomotive for relative walking
    this.trainDeltaPos.subVectors(this.locoGroup.position, this.prevLocoPos);
    this.prevLocoPos.copy(this.locoGroup.position);

    // Dynamic Event 1: Mountain Tunnel Warm Lighting
    // Eastern mountain section: Z between -80 and -30
    const inTunnel = this.locoGroup.position.z > -82 && this.locoGroup.position.z < -34 && this.locoGroup.position.x > 62;
    const lampGlow = inTunnel ? 1.6 : 0.6 + nightFactor * 0.9;
    for (const lm of this.interiorLampMats) {
      lm.emissiveIntensity = lampGlow;
    }
    for (const lt of this.interiorLights) {
      lt.intensity = inTunnel ? 1.5 : 0.8 + nightFactor * 0.8;
    }

    // Dynamic Event 2: Under-Bridge Cargo Coaster Ship
    // Approaches and sails underneath River Trestle Bridge (X: 84, Z: -16)
    if (this.speed > 1.0) {
      this.underBridgeShipZ += clampedDt * 2.8;
      if (this.underBridgeShipZ > 10.0) this.underBridgeShipZ = -42.0;
      this.underBridgeShip.position.z = this.underBridgeShipZ;
      if (Math.abs(this.underBridgeShipZ - -16.0) < 4.0 && !this.bridgeShipHornPlayed) {
        this.bridgeShipHornPlayed = true;
        if (Math.hypot(this.underBridgeShip.position.x - playerPos.x, this.underBridgeShip.position.z - playerPos.z) < 65) {
          sound.playShipHorn();
        }
      } else if (Math.abs(this.underBridgeShipZ - -16.0) > 12.0) {
        this.bridgeShipHornPlayed = false;
      }
    }

    // Dynamic Event 3: Mert & Can Cookie Heist Animation
    if (this.speed > 2.0) {
      this.heistActive = true;
      this.heistGroup.rotation.y = Math.sin(elapsed * 4.5) * 0.12;
    } else {
      this.heistActive = false;
    }

    // Periodic Steam Smoke from Locomotive
    this.steamTimer -= clampedDt;
    const puffInterval = this.speed > 0.5 ? 0.15 : 0.45;
    if (this.steamTimer <= 0) {
      this.steamTimer = puffInterval;
      if (distPlayerToLoco < 75) {
        this.locoGroup.updateMatrixWorld(true);
        _smokeVec.copy(this.locoChimneyLocal).applyMatrix4(this.locoGroup.matrixWorld);
        particles.emitSteamSmoke(_smokeVec.x, _smokeVec.y, _smokeVec.z, this.speed > 0.5 ? 3 : 2);
      }
    }

    // Rhythmic Steam Chug SFX
    if (this.speed > 1.2 && distPlayerToLoco < 38) {
      this.chugTimer -= clampedDt;
      if (this.chugTimer <= 0) {
        this.chugTimer = Math.max(0.22, 1.35 / Math.max(1.5, this.speed));
        sound.playTrainChug();
      }
    }

    // Headlight & Station Lamps
    this.locoHeadlight.intensity = distPlayerToLoco < 48 ? 0.8 + nightFactor * 1.9 : 0;
    this.headlightLensMat.emissiveIntensity = 0.7 + nightFactor * 1.1;
    for (const lm of this.stationLampMats) {
      lm.emissiveIntensity = 0.4 + nightFactor * 1.05;
    }
    for (const ch of this.stationClockHands) {
      ch.minute.rotation.x = -elapsed * 0.35;
      ch.hour.rotation.x = -elapsed * 0.04;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
