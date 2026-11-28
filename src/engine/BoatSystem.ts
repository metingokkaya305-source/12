import * as THREE from 'three';
import { BLOCKS, BLOCK_META, SEA_LEVEL } from './constants';
import { ParticleSystem } from './ParticleSystem';
import { SoundEngine } from './SoundEngine';
import { World } from './World';

export type BoatKind = 'sailboat' | 'speedboat' | 'ferry' | 'trawler';

export interface BoatSeatTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface BoatWaypoint {
  x: number;
  z: number;
  speed: number;
}

export interface BoatInfo {
  id: string;
  kind: BoatKind;
  label: string;
  root: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  helmWheel: THREE.Object3D;
  sailMesh?: THREE.Mesh;
  lanternGlowMats: THREE.MeshStandardMaterial[];
  bowLight?: THREE.PointLight;
  driverLocalSeat: THREE.Vector3;
  passengerLocalSeats: THREE.Vector3[];
  halfBeam: number;
  halfLength: number;
  phase: number;
  isAutonomous?: boolean;
  // Autonomous route state
  schedulePhase?: 'docked' | 'cruising' | 'arriving' | 'departing';
  stopTimer?: number;
  dockDuration?: number;
  waypoints?: BoatWaypoint[];
  waypointIndex?: number;
  funnelSmokeLocal?: THREE.Vector3;
  netGroup?: THREE.Group;
}

const _tmpVec = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();

export class BoatSystem {
  public readonly boats: BoatInfo[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private wakeTimer = 0;
  private splashTimer = 0;
  private smokeTimer = 0;
  private bellTimer = 0;

  constructor(private scene: THREE.Scene) {
    this._createSailboat();
    this._createSpeedboat();
    this._createPassengerCargoSteamer();
    this._createDockedFishingTrawler();
    this._createOffshoreFishingTrawler();
  }

  private _trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private _trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  // ==========================================
  // 1. DRIVABLE YELKENLİ GEZİ GEMİSİ (Sailboat)
  // ==========================================
  private _createSailboat(): void {
    const root = new THREE.Group();
    const richWood = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3f18, roughness: 0.62, metalness: 0.08 }));
    const darkTimber = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.68, metalness: 0.05 }));
    const plankDeckMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xc28549, roughness: 0.7, metalness: 0.04 }));
    const brassMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.82 }));
    const whiteTrim = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.08 }));
    const redMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, metalness: 0.08 }));
    const sailMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide })
    );
    const cushionMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6, metalness: 0.05 }));

    // Curved Pointed-Bow Wooden Hull
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -5.8);
    hullShape.quadraticCurveTo(1.9, -3.2, 2.05, 0.2);
    hullShape.quadraticCurveTo(2.0, 3.6, 1.55, 5.1);
    hullShape.lineTo(-1.55, 5.1);
    hullShape.quadraticCurveTo(-2.0, 3.6, -2.05, 0.2);
    hullShape.quadraticCurveTo(-1.9, -3.2, 0, -5.8);

    const hullGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 1.55,
        bevelEnabled: true,
        bevelThickness: 0.22,
        bevelSize: 0.16,
        bevelSegments: 2,
      })
    );
    hullGeo.rotateX(Math.PI / 2);
    const hullMesh = new THREE.Mesh(hullGeo, richWood);
    hullMesh.position.y = 1.15;
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    root.add(hullMesh);

    // Waterline white trim
    const trimGeo = this._trackGeo(new THREE.ExtrudeGeometry(hullShape, { depth: 0.16, bevelEnabled: false }));
    trimGeo.rotateX(Math.PI / 2);
    const trimMesh = new THREE.Mesh(trimGeo, whiteTrim);
    trimMesh.scale.set(1.03, 1, 1.02);
    trimMesh.position.y = 0.72;
    root.add(trimMesh);

    // Plank Deck inset (local Y = 1.46)
    const deckGeo = this._trackGeo(new THREE.ExtrudeGeometry(hullShape, { depth: 0.14, bevelEnabled: false }));
    deckGeo.rotateX(Math.PI / 2);
    const deckMesh = new THREE.Mesh(deckGeo, plankDeckMat);
    deckMesh.scale.set(0.92, 1, 0.94);
    deckMesh.position.y = 1.46;
    deckMesh.receiveShadow = true;
    root.add(deckMesh);

    // Wooden boarding gangway connected to starboard side (local +X) to reach pier flush!
    const gangwayMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.6, 0.12, 1.4)), darkTimber);
    gangwayMesh.position.set(2.4, 1.46, 0.2);
    gangwayMesh.rotation.z = -0.06;
    const gangRopeL = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6)), brassMat);
    gangRopeL.rotation.z = Math.PI / 2 - 0.06;
    gangRopeL.position.set(2.4, 2.05, 0.85);
    const gangRopeR = gangRopeL.clone();
    gangRopeR.position.z = -0.45;
    root.add(gangwayMesh, gangRopeL, gangRopeR);

    // Deck Railings
    const railPts: Array<[number, number]> = [
      [0, -5.3],
      [1.45, -2.8],
      [1.82, 0.2],
      [1.72, 3.2],
      [1.38, 4.75],
      [-1.38, 4.75],
      [-1.72, 3.2],
      [-1.82, 0.2],
      [-1.45, -2.8],
    ];
    for (let i = 0; i < railPts.length; i++) {
      const [rx, rz] = railPts[i];
      const post = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.78, 8)), darkTimber);
      post.position.set(rx, 1.75, rz);
      root.add(post);
      const next = railPts[(i + 1) % railPts.length];
      if (i === 2) continue; // Boarding gap on starboard side!
      const dx = next[0] - rx;
      const dz = next[1] - rz;
      const len = Math.hypot(dx, dz);
      const railBar = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.1, 0.08, len)), darkTimber);
      railBar.position.set((rx + next[0]) / 2, 2.1, (rz + next[1]) / 2);
      railBar.rotation.y = Math.atan2(dx, dz);
      root.add(railBar);
    }

    // Bowsprit spar
    const bowsprit = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 2.5, 10)), darkTimber);
    bowsprit.rotation.x = Math.PI / 2 - 0.22;
    bowsprit.position.set(0, 1.85, -6.2);
    root.add(bowsprit);

    // Aft Captain Cabin
    const cabin = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.6, 1.65, 2.35)), richWood);
    cabin.position.set(0, 2.15, 3.6);
    cabin.castShadow = true;
    const cabinRoof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.85, 0.18, 2.55)), whiteTrim);
    cabinRoof.position.set(0, 3.02, 3.6);
    const cabinWindowL = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 2.66, 12)), brassMat);
    cabinWindowL.rotation.z = Math.PI / 2;
    cabinWindowL.position.set(0, 2.32, 3.6);
    root.add(cabin, cabinRoof, cabinWindowL);

    // Steering Helm Wheel
    const helmStand = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 1.15, 10)), darkTimber);
    helmStand.position.set(0, 1.98, 2.05);
    root.add(helmStand);

    const helmWheel = new THREE.Group();
    helmWheel.position.set(0, 2.45, 1.88);
    const wheelRim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.42, 0.05, 8, 20)), darkTimber);
    const wheelHub = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 10)), brassMat);
    wheelHub.rotation.x = Math.PI / 2;
    helmWheel.add(wheelRim, wheelHub);
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.98, 6)), brassMat);
      spoke.rotation.z = ang;
      helmWheel.add(spoke);
    }
    root.add(helmWheel);

    // Mast & Billowing White Fabric Sail
    const mast = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.13, 0.19, 8.8, 12)), darkTimber);
    mast.position.set(0, 5.7, -0.9);
    mast.castShadow = true;
    const yard = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 10)), darkTimber);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, 8.3, -0.9);
    const boom = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 4.9, 10)), darkTimber);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(0, 3.65, -0.9);
    root.add(mast, yard, boom);

    const sailGeo = this._trackGeo(new THREE.PlaneGeometry(4.5, 4.5, 12, 10));
    const sailPos = sailGeo.attributes.position;
    for (let i = 0; i < sailPos.count; i++) {
      const sx = sailPos.getX(i);
      const sy = sailPos.getY(i);
      const nx = 1 - (sx / 2.25) ** 2;
      const ny = 1 - (sy / 2.25) ** 2;
      const belly = -0.68 * Math.max(0, nx) * Math.max(0, ny);
      sailPos.setZ(i, belly);
    }
    sailGeo.computeVertexNormals();
    const sailMesh = new THREE.Mesh(sailGeo, sailMat);
    sailMesh.position.set(0, 5.95, -1.05);
    sailMesh.castShadow = true;
    root.add(sailMesh);

    const pennant = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.28, 1.15, 4)), redMat);
    pennant.rotation.x = Math.PI / 2;
    pennant.position.set(0, 9.95, -0.35);
    root.add(pennant);

    // Lifebuoys
    for (const [bx, bz] of [
      [1.92, -0.6],
      [1.92, 1.5],
      [-1.92, -0.6],
      [-1.92, 1.5],
    ]) {
      const buoyGroup = new THREE.Group();
      buoyGroup.position.set(bx, 1.85, bz);
      buoyGroup.rotation.y = Math.PI / 2;
      const ringW = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.3, 0.09, 8, 16)), whiteTrim);
      const stripe1 = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.3, 0.095, 8, 6, Math.PI * 0.4)), redMat);
      const stripe2 = stripe1.clone();
      stripe2.rotation.z = Math.PI;
      buoyGroup.add(ringW, stripe1, stripe2);
      root.add(buoyGroup);
    }

    // Yellow Bow Lanterns
    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    for (const lx of [-0.9, 0.9]) {
      const lampMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.65, roughness: 0.2 })
      );
      lanternGlowMats.push(lampMat);
      const post = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8)), brassMat);
      post.position.set(lx, 2.05, -4.1);
      const bulb = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), lampMat);
      bulb.position.set(lx, 2.42, -4.1);
      root.add(post, bulb);
    }
    const bowLight = new THREE.PointLight(0xfde047, 0.9, 14, 1.6);
    bowLight.position.set(0, 2.6, -4.2);
    root.add(bowLight);

    // Deck Passenger Benches
    const passengerLocalSeats: THREE.Vector3[] = [
      new THREE.Vector3(-1.05, 1.58, -1.8),
      new THREE.Vector3(1.05, 1.58, -1.8),
      new THREE.Vector3(-1.05, 1.58, 0.3),
      new THREE.Vector3(1.05, 1.58, 0.3),
    ];
    for (const s of passengerLocalSeats) {
      const bench = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.75, 0.26, 1.1)), darkTimber);
      bench.position.set(s.x, 1.5, s.z);
      const cushion = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.68, 0.1, 1.0)), cushionMat);
      cushion.position.set(s.x, 1.66, s.z);
      root.add(bench, cushion);
    }

    // Docked flush beside Main Pier gangplank 1 (wx: -33..-30, wz: 120..122)
    // Boat deck sitting at 17.52 + 1.46 = 18.98 (flush with pier top y = 19.0!)
    const pos = new THREE.Vector3(-32.0, 17.52, 118.5);
    const yaw = Math.PI / 2;
    root.position.copy(pos);
    root.rotation.y = yaw;
    this.scene.add(root);

    this.boats.push({
      id: 'boat-sailboat',
      kind: 'sailboat',
      label: 'Yelkenli Gezi Gemisi',
      root,
      position: pos,
      yaw,
      speed: 0,
      steerAngle: 0,
      helmWheel,
      sailMesh,
      lanternGlowMats,
      bowLight,
      driverLocalSeat: new THREE.Vector3(0, 1.68, 2.38),
      passengerLocalSeats,
      halfBeam: 2.1,
      halfLength: 5.5,
      phase: 0,
    });
  }

  // ==========================================
  // 2. DRIVABLE SÜRAT TEKNESİ (Speedboat)
  // ==========================================
  private _createSpeedboat(): void {
    const root = new THREE.Group();
    const whiteMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.16 }));
    const turquoiseMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.28, metalness: 0.22 }));
    const chromeMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.9 }));
    const leatherMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.58, metalness: 0.05 }));
    const darkConsoleMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 }));
    const glassMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.62 })
    );

    // Aerodynamic White & Turquoise Hull
    const shape = new THREE.Shape();
    shape.moveTo(0, -3.7);
    shape.quadraticCurveTo(1.38, -1.6, 1.4, 1.2);
    shape.lineTo(1.22, 3.4);
    shape.lineTo(-1.22, 3.4);
    shape.lineTo(-1.4, 1.2);
    shape.quadraticCurveTo(-1.38, -1.6, 0, -3.7);

    const hullGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(shape, { depth: 0.98, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.12 })
    );
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, whiteMat);
    hull.position.y = 0.88;
    hull.castShadow = true;
    root.add(hull);

    const stripeGeo = this._trackGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false }));
    stripeGeo.rotateX(Math.PI / 2);
    const stripe = new THREE.Mesh(stripeGeo, turquoiseMat);
    stripe.scale.set(1.03, 1, 1.01);
    stripe.position.y = 0.72;
    root.add(stripe);

    const cockpitFloor = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.05, 0.14, 3.7)), turquoiseMat);
    cockpitFloor.position.set(0, 0.96, 1.05);
    root.add(cockpitFloor);

    // Wooden boarding step connecting port side (local -X) to South Pier gangplank 2
    const stepMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.4, 0.12, 1.2)), whiteMat);
    stepMesh.position.set(-1.8, 1.42, 0.8);
    stepMesh.rotation.z = 0.08;
    const stepTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.42, 0.04, 1.22)), turquoiseMat);
    stepTrim.position.set(-1.8, 1.48, 0.8);
    root.add(stepMesh, stepTrim);

    // Swept Windshield
    const windshield = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.2, 0.68, 0.1)), glassMat);
    windshield.position.set(0, 1.38, -0.58);
    windshield.rotation.x = 0.42;
    const frameTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.26, 0.08, 0.12)), chromeMat);
    frameTop.position.set(0, 1.68, -0.45);
    root.add(windshield, frameTop);

    // Console & Steering Wheel
    const consoleBox = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.92, 0.62, 0.58)), darkConsoleMat);
    consoleBox.position.set(0.42, 1.25, -0.05);
    root.add(consoleBox);

    const helmWheel = new THREE.Group();
    helmWheel.position.set(0.42, 1.46, 0.28);
    helmWheel.rotation.x = -0.35;
    const rim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.24, 0.038, 8, 18)), chromeMat);
    const spoke = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.46, 0.05, 0.03)), darkConsoleMat);
    const spokeV = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.05, 0.24, 0.03)), darkConsoleMat);
    spokeV.position.y = -0.11;
    helmWheel.add(rim, spoke, spokeV);
    root.add(helmWheel);

    // Leather Seats
    const makeSeat = (x: number, z: number) => {
      const base = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.7, 0.24, 0.68)), leatherMat);
      base.position.set(x, 1.12, z);
      const back = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.7, 0.58, 0.18)), leatherMat);
      back.position.set(x, 1.42, z + 0.26);
      root.add(base, back);
    };
    makeSeat(0.42, 0.82); // Captain
    makeSeat(-0.48, 0.82); // Co-pilot
    makeSeat(-0.45, 2.25); // Rear L
    makeSeat(0.45, 2.25); // Rear R

    // Twin Outboard Motors
    for (const mx of [-0.45, 0.45]) {
      const motorHead = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.36, 0.52, 0.48)), darkConsoleMat);
      motorHead.position.set(mx, 1.16, 3.6);
      const motorTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.38, 0.12, 0.5)), turquoiseMat);
      motorTrim.position.set(mx, 1.32, 3.6);
      const shaft = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.22)), chromeMat);
      shaft.position.set(mx, 0.58, 3.66);
      root.add(motorHead, motorTrim, shaft);
    }

    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    const bowGlow = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.75, roughness: 0.15 })
    );
    lanternGlowMats.push(bowGlow);
    const bowLamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), bowGlow);
    bowLamp.position.set(0, 1.08, -3.2);
    root.add(bowLamp);

    // Docked flush against South Pier gangplank 2 (wx: -31..-27, wz: 139..141)
    const pos = new THREE.Vector3(-29.5, 17.55, 140.2);
    const yaw = Math.PI / 2;
    root.position.copy(pos);
    root.rotation.y = yaw;
    this.scene.add(root);

    this.boats.push({
      id: 'boat-speedboat',
      kind: 'speedboat',
      label: 'Modern Motorlu Sürat Teknesi',
      root,
      position: pos,
      yaw,
      speed: 0,
      steerAngle: 0,
      helmWheel,
      lanternGlowMats,
      driverLocalSeat: new THREE.Vector3(0.42, 1.18, 0.8),
      passengerLocalSeats: [
        new THREE.Vector3(-0.48, 1.18, 0.8),
        new THREE.Vector3(-0.45, 1.18, 2.22),
        new THREE.Vector3(0.45, 1.18, 2.22),
      ],
      halfBeam: 1.45,
      halfLength: 3.65,
      phase: 1.7,
    });
  }

  // ==============================================================
  // 3. BÜYÜK YOLCU & KARGO VAPURU (Passenger & Cargo Steamer)
  // ==============================================================
  private _createPassengerCargoSteamer(): void {
    const root = new THREE.Group();
    const navyHullMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.15 }));
    const crimsonWaterlineMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45, metalness: 0.1 }));
    const whiteCabinMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 }));
    const woodDeckMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xc28549, roughness: 0.72, metalness: 0.04 }));
    const darkWoodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x5c2b09, roughness: 0.65, metalness: 0.05 }));
    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 }));
    const brassMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.8 }));
    const blackFunnelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.3 }));
    const redFunnelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.2 }));
    const benchCushionMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
    const glassMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false })
    );

    // 1. Two-Deck Steamship Hull (Length: 14.8m, Beam: 4.8m, Height: 2.3m)
    const steamerShape = new THREE.Shape();
    steamerShape.moveTo(0, -7.4); // Bow
    steamerShape.quadraticCurveTo(2.35, -4.2, 2.4, 0.5);
    steamerShape.quadraticCurveTo(2.35, 4.8, 1.85, 7.2); // Rounded Stern
    steamerShape.lineTo(-1.85, 7.2);
    steamerShape.quadraticCurveTo(-2.35, 4.8, -2.4, 0.5);
    steamerShape.quadraticCurveTo(-2.35, -4.2, 0, -7.4);

    const hullGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(steamerShape, { depth: 1.85, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.18 })
    );
    hullGeo.rotateX(Math.PI / 2);
    const hullMesh = new THREE.Mesh(hullGeo, navyHullMat);
    hullMesh.position.y = 1.35;
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    root.add(hullMesh);

    // Crimson Waterline band
    const waterlineGeo = this._trackGeo(new THREE.ExtrudeGeometry(steamerShape, { depth: 0.32, bevelEnabled: false }));
    waterlineGeo.rotateX(Math.PI / 2);
    const waterlineMesh = new THREE.Mesh(waterlineGeo, crimsonWaterlineMat);
    waterlineMesh.scale.set(1.025, 1, 1.015);
    waterlineMesh.position.y = 0.72;
    root.add(waterlineMesh);

    // Lower Cargo Deck (Plank decking at Y = 1.48)
    const lowerDeckGeo = this._trackGeo(new THREE.ExtrudeGeometry(steamerShape, { depth: 0.16, bevelEnabled: false }));
    lowerDeckGeo.rotateX(Math.PI / 2);
    const lowerDeck = new THREE.Mesh(lowerDeckGeo, woodDeckMat);
    lowerDeck.scale.set(0.94, 1, 0.95);
    lowerDeck.position.y = 1.48;
    lowerDeck.receiveShadow = true;
    root.add(lowerDeck);

    // Boarding Gangway ramp on port side (local -X) connecting to Main Pier planks!
    const gangway = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.2, 0.14, 1.6)), darkWoodMat);
    gangway.position.set(-2.8, 1.5, 0.5);
    gangway.rotation.z = 0.04;
    const gangRail1 = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8)), goldMat);
    gangRail1.rotation.z = Math.PI / 2 + 0.04;
    gangRail1.position.set(-2.8, 2.12, 1.25);
    const gangRail2 = gangRail1.clone();
    gangRail2.position.z = -0.25;
    root.add(gangway, gangRail1, gangRail2);

    // 2. Cargo hold crates & strapped barrels on forward lower deck (Z: -5.2..-1.8)
    const crateMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }));
    const barrelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
    for (const [cx, cz, sc, rot] of [
      [-0.8, -3.8, 0.95, 0.1],
      [0.65, -3.6, 0.85, -0.15],
      [-0.1, -2.7, 1.1, 0.05],
      [0.85, -2.4, 0.75, 0.25],
      [-0.75, -2.6, 0.8, -0.1],
    ]) {
      const cr = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(sc, sc, sc)), crateMat);
      cr.position.set(cx, 1.55 + sc / 2, cz);
      cr.rotation.y = rot;
      cr.castShadow = true;
      root.add(cr);
    }
    // Barrels
    for (const [bx, bz] of [
      [1.4, -4.6],
      [-1.4, -4.6],
      [1.35, -1.8],
      [-1.35, -1.8],
    ]) {
      const b = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.35, 0.38, 0.92, 12)), barrelMat);
      b.position.set(bx, 2.05, bz);
      const h1 = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.38, 0.025, 6, 14)), goldMat);
      h1.rotation.x = Math.PI / 2;
      h1.position.set(bx, 2.05, bz);
      root.add(b, h1);
    }

    // Cargo Derrick Crane on forward deck
    const cranePost = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 3.2, 8)), darkWoodMat);
    cranePost.position.set(0, 3.1, -4.9);
    const craneBoom = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.5, 8)), darkWoodMat);
    craneBoom.position.set(0, 4.2, -3.6);
    craneBoom.rotation.x = 0.55;
    root.add(cranePost, craneBoom);

    // 3. Upper Passenger Promenade Deck & Cabin Superstructure (Z: -0.6..6.2)
    const cabinMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.6, 2.1, 6.8)), whiteCabinMat);
    cabinMesh.position.set(0, 2.55, 2.8);
    cabinMesh.castShadow = true;
    root.add(cabinMesh);

    // Upper Promenade Roof / Sun Deck (Y = 3.65)
    const upperDeck = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.9, 0.18, 7.2)), woodDeckMat);
    upperDeck.position.set(0, 3.65, 2.8);
    upperDeck.receiveShadow = true;
    root.add(upperDeck);

    // Canvas Awning Sunroof over upper deck
    const awningMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
    const awning = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.7, 0.08, 5.6)), awningMat);
    awning.position.set(0, 5.4, 2.8);
    root.add(awning);
    for (const [px, pz] of [
      [-1.75, 0.2],
      [1.75, 0.2],
      [-1.75, 2.8],
      [1.75, 2.8],
      [-1.75, 5.4],
      [1.75, 5.4],
    ]) {
      const stanchion = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 6)), goldMat);
      stanchion.position.set(px, 4.55, pz);
      root.add(stanchion);
    }

    // Upper Promenade Railings
    const upperRailBar = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.85, 0.1, 7.15)), darkWoodMat);
    upperRailBar.position.set(0, 4.55, 2.8);
    // root.add(upperRailBar);

    // 4. Elevated Bridge / Wheelhouse (Z = -0.5, Y = 3.7..5.5)
    const bridgeMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 1.7, 2.2)), whiteCabinMat);
    bridgeMesh.position.set(0, 4.5, -0.3);
    const bridgeRoof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.4, 0.15, 2.4)), navyHullMat);
    bridgeRoof.position.set(0, 5.4, -0.3);
    const bridgeGlass = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.26, 0.72, 2.26)), glassMat);
    bridgeGlass.position.set(0, 4.6, -0.3);
    root.add(bridgeMesh, bridgeRoof, bridgeGlass);

    // Helm Wheel inside wheelhouse
    const helmWheel = new THREE.Group();
    helmWheel.position.set(0, 4.55, -1.25);
    const wheelRim = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.38, 0.04, 8, 16)), brassMat);
    const wheelHub = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8)), goldMat);
    wheelHub.rotation.x = Math.PI / 2;
    helmWheel.add(wheelRim, wheelHub);
    root.add(helmWheel);

    // 5. Tall Smoking Steam Funnel (Black & Crimson with Brass Rings)
    const funnel = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.48, 0.55, 2.6, 16)), blackFunnelMat);
    funnel.position.set(0, 6.2, 1.6);
    funnel.rotation.x = 0.1; // Raked back slightly
    const funnelBand1 = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.52, 0.05, 8, 18)), redFunnelMat);
    funnelBand1.rotation.x = Math.PI / 2 + 0.1;
    funnelBand1.position.set(0, 6.35, 1.6);
    const funnelBand2 = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.5, 0.04, 8, 18)), goldMat);
    funnelBand2.rotation.x = Math.PI / 2 + 0.1;
    funnelBand2.position.set(0, 6.75, 1.6);
    root.add(funnel, funnelBand1, funnelBand2);

    // 6. Brass Ship Bell & Navigation Lights
    const shipBell = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.18, 0.28, 12)), goldMat);
    shipBell.rotation.x = Math.PI;
    shipBell.position.set(0, 5.65, -1.35);
    root.add(shipBell);

    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    // Starboard Green Light (+X)
    const greenMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x86efac, emissive: 0x22c55e, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    lanternGlowMats.push(greenMat);
    const greenLamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), greenMat);
    greenLamp.position.set(1.9, 4.6, -0.3);
    // Port Red Light (-X)
    const redLampMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfca5a5, emissive: 0xef4444, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    lanternGlowMats.push(redLampMat);
    const redLamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), redLampMat);
    redLamp.position.set(-1.9, 4.6, -0.3);
    // Masthead White Light
    const whiteGlow = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9, roughness: 0.2 })
    );
    lanternGlowMats.push(whiteGlow);
    const mastLamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), whiteGlow);
    mastLamp.position.set(0, 7.6, -0.3);
    root.add(greenLamp, redLamp, mastLamp);

    const bowLight = new THREE.PointLight(0xfef08a, 1.2, 28, 1.4);
    bowLight.position.set(0, 7.6, -0.3);
    root.add(bowLight);

    // 7. Upper Promenade Benches (8 passenger seats for player & villager commuters)
    const passengerLocalSeats: THREE.Vector3[] = [
      new THREE.Vector3(-1.3, 3.8, 1.2),
      new THREE.Vector3(1.3, 3.8, 1.2),
      new THREE.Vector3(-1.3, 3.8, 2.8),
      new THREE.Vector3(1.3, 3.8, 2.8),
      new THREE.Vector3(-1.3, 3.8, 4.4),
      new THREE.Vector3(1.3, 3.8, 4.4),
      new THREE.Vector3(-0.8, 3.8, 5.8),
      new THREE.Vector3(0.8, 3.8, 5.8),
    ];
    for (const s of passengerLocalSeats) {
      const bench = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.7, 0.24, 0.95)), darkWoodMat);
      bench.position.set(s.x, s.y - 0.08, s.z);
      const cushion = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.64, 0.1, 0.88)), benchCushionMat);
      cushion.position.set(s.x, s.y + 0.08, s.z);
      root.add(bench, cushion);
    }

    // 8. Autonomous Coastal Steamer Schedule & Waypoints
    // Connects Harbor City Main Pier Slip (-37.5, 121.5) <-> North Coast Fisher Village Pier (-16.0, -68.0)
    const waypoints: BoatWaypoint[] = [
      { x: -37.5, z: 121.5, speed: 0 }, // Station 1: Liman Şehri İskelesi
      { x: -48.0, z: 115.0, speed: 4.2 },
      { x: -68.0, z: 85.0, speed: 6.2 },
      { x: -78.0, z: 40.0, speed: 6.5 },
      { x: -75.0, z: -10.0, speed: 6.5 },
      { x: -58.0, z: -45.0, speed: 6.0 },
      { x: -32.0, z: -64.0, speed: 4.5 },
      { x: -16.0, z: -68.0, speed: 0 }, // Station 2: Kuzey Sahil Balıkçı İskelesi
      { x: -32.0, z: -64.0, speed: 4.5 },
      { x: -58.0, z: -45.0, speed: 6.0 },
      { x: -75.0, z: -10.0, speed: 6.5 },
      { x: -78.0, z: 40.0, speed: 6.5 },
      { x: -68.0, z: 85.0, speed: 6.2 },
      { x: -48.0, z: 115.0, speed: 4.2 },
    ];

    const pos = new THREE.Vector3(-37.5, 17.52, 121.5);
    const yaw = Math.PI / 2;
    root.position.copy(pos);
    root.rotation.y = yaw;
    this.scene.add(root);

    this.boats.push({
      id: 'boat-ferry',
      kind: 'ferry',
      label: 'Büyük Ada & Liman Vapuru',
      root,
      position: pos,
      yaw,
      speed: 0,
      steerAngle: 0,
      helmWheel,
      lanternGlowMats,
      bowLight,
      driverLocalSeat: new THREE.Vector3(0, 4.65, -0.6), // Beside Captain Bahri
      passengerLocalSeats,
      halfBeam: 2.4,
      halfLength: 7.4,
      phase: 0.8,
      isAutonomous: true,
      schedulePhase: 'docked',
      stopTimer: 25.0,
      dockDuration: 25.0,
      waypoints,
      waypointIndex: 0,
      funnelSmokeLocal: new THREE.Vector3(0, 7.6, 1.6),
    });
  }

  // ==============================================================
  // 4. BALIKÇI TEKNESİ - İSKELEYE YANAŞIK (Docked Fishing Trawler)
  // ==============================================================
  private _createDockedFishingTrawler(): void {
    const root = new THREE.Group();
    const hullMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.1 }));
    const whiteTrimMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    const woodDeckMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 }));
    const timberMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.65 }));
    const brassMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 }));
    const fishMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, metalness: 0.6 }));

    // Trawler hull (Length: 9.2m, Beam: 3.4m)
    const tShape = new THREE.Shape();
    tShape.moveTo(0, -4.6);
    tShape.quadraticCurveTo(1.65, -2.5, 1.7, 0.8);
    tShape.quadraticCurveTo(1.6, 3.8, 1.25, 4.6);
    tShape.lineTo(-1.25, 4.6);
    tShape.quadraticCurveTo(-1.6, 3.8, -1.7, 0.8);
    tShape.quadraticCurveTo(-1.65, -2.5, 0, -4.6);

    const hGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(tShape, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.15 })
    );
    hGeo.rotateX(Math.PI / 2);
    const hMesh = new THREE.Mesh(hGeo, hullMat);
    hMesh.position.y = 1.15;
    hMesh.castShadow = true;
    root.add(hMesh);

    const dGeo = this._trackGeo(new THREE.ExtrudeGeometry(tShape, { depth: 0.12, bevelEnabled: false }));
    dGeo.rotateX(Math.PI / 2);
    const dMesh = new THREE.Mesh(dGeo, woodDeckMat);
    dMesh.scale.set(0.92, 1, 0.94);
    dMesh.position.y = 1.46;
    root.add(dMesh);

    // Wooden boarding ramp connecting port side to North Pier planks at wz = 111..112
    const ramp = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.6, 0.12, 1.5)), timberMat);
    ramp.position.set(-2.2, 1.48, 0.2);
    root.add(ramp);

    // Small aft wheelhouse
    const cab = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.1, 1.6, 2.2)), whiteTrimMat);
    cab.position.set(0, 2.15, 2.6);
    root.add(cab);

    // Mast with hauling winch boom
    const mast = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8)), timberMat);
    mast.position.set(0, 3.9, -0.6);
    const boom = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8)), timberMat);
    boom.position.set(0, 3.8, 0.8);
    boom.rotation.x = 0.45;
    root.add(mast, boom);

    // 4 Crates loaded with shiny fresh fish on deck
    for (const [fx, fz] of [
      [-0.65, -2.2],
      [0.65, -2.2],
      [-0.65, -1.0],
      [0.65, -1.0],
    ]) {
      const crate = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.38, 0.72)), timberMat);
      crate.position.set(fx, 1.62, fz);
      const fishTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.64, 0.1, 0.64)), fishMat);
      fishTop.position.set(fx, 1.82, fz);
      root.add(crate, fishTop);
    }

    const helmWheel = new THREE.Group();
    helmWheel.position.set(0, 2.1, 1.6);
    root.add(helmWheel);

    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    const lampMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7, roughness: 0.2 })
    );
    lanternGlowMats.push(lampMat);
    const lamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), lampMat);
    lamp.position.set(0, 4.8, -0.6);
    root.add(lamp);

    // Moored flush beside North Pier slip (wx: -54..-49, wz: 110..111)
    const pos = new THREE.Vector3(-52.0, 17.52, 109.5);
    const yaw = Math.PI / 2;
    root.position.copy(pos);
    root.rotation.y = yaw;
    this.scene.add(root);

    this.boats.push({
      id: 'boat-trawler-docked',
      kind: 'trawler',
      label: 'Balıkçı Hasan\'ın Teknesi',
      root,
      position: pos,
      yaw,
      speed: 0,
      steerAngle: 0,
      helmWheel,
      lanternGlowMats,
      driverLocalSeat: new THREE.Vector3(0, 1.65, 2.2),
      passengerLocalSeats: [
        new THREE.Vector3(-0.6, 1.55, 0.2),
        new THREE.Vector3(0.6, 1.55, 0.2),
      ],
      halfBeam: 1.7,
      halfLength: 4.6,
      phase: 2.2,
      isAutonomous: true,
      schedulePhase: 'docked',
      stopTimer: 999999,
    });
  }

  // ==============================================================
  // 5. BALIKÇI TEKNESİ - AÇIK DENİZ PATROLÜ (Active Sea Trawler)
  // ==============================================================
  private _createOffshoreFishingTrawler(): void {
    const root = new THREE.Group();
    const hullMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.52, metalness: 0.12 }));
    const woodDeckMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xc28549, roughness: 0.7 }));
    const timberMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x3e1d05, roughness: 0.68 }));
    const netMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9, wireframe: true })
    );
    const goldMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 }));

    const tShape = new THREE.Shape();
    tShape.moveTo(0, -4.6);
    tShape.quadraticCurveTo(1.65, -2.5, 1.7, 0.8);
    tShape.quadraticCurveTo(1.6, 3.8, 1.25, 4.6);
    tShape.lineTo(-1.25, 4.6);
    tShape.quadraticCurveTo(-1.6, 3.8, -1.7, 0.8);
    tShape.quadraticCurveTo(-1.65, -2.5, 0, -4.6);

    const hGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(tShape, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.15 })
    );
    hGeo.rotateX(Math.PI / 2);
    const hMesh = new THREE.Mesh(hGeo, hullMat);
    hMesh.position.y = 1.15;
    hMesh.castShadow = true;
    root.add(hMesh);

    const dGeo = this._trackGeo(new THREE.ExtrudeGeometry(tShape, { depth: 0.12, bevelEnabled: false }));
    dGeo.rotateX(Math.PI / 2);
    const dMesh = new THREE.Mesh(dGeo, woodDeckMat);
    dMesh.scale.set(0.92, 1, 0.94);
    dMesh.position.y = 1.46;
    root.add(dMesh);

    // Cab
    const cab = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.1, 1.6, 2.2)), woodDeckMat);
    cab.position.set(0, 2.15, 2.6);
    root.add(cab);

    // Outrigger booms extending over port & starboard with trailing green fishing nets!
    const netGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const boom = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8)), timberMat);
      boom.position.set(side * 2.2, 2.2, 0.2);
      boom.rotation.z = side * 0.72;
      const netMesh = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.85, 2.8, 8, 4, true)), netMat);
      netMesh.position.set(side * 3.4, 0.6, 0.5);
      netMesh.rotation.x = Math.PI / 2 + 0.35;
      netGroup.add(boom, netMesh);
    }
    root.add(netGroup);

    const helmWheel = new THREE.Group();
    helmWheel.position.set(0, 2.1, 1.6);
    root.add(helmWheel);

    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    const lampMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    lanternGlowMats.push(lampMat);
    const lamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), lampMat);
    lamp.position.set(0, 3.4, 2.6);
    root.add(lamp);

    // Offshore fishing patrol circuit in the western bay
    const waypoints: BoatWaypoint[] = [
      { x: -75.0, z: 95.0, speed: 4.5 },
      { x: -92.0, z: 125.0, speed: 4.8 },
      { x: -108.0, z: 110.0, speed: 5.0 },
      { x: -102.0, z: 80.0, speed: 4.8 },
      { x: -84.0, z: 72.0, speed: 4.5 },
    ];

    const pos = new THREE.Vector3(-75.0, 17.52, 95.0);
    const yaw = 0;
    root.position.copy(pos);
    this.scene.add(root);

    this.boats.push({
      id: 'boat-trawler-sea',
      kind: 'trawler',
      label: 'Açık Deniz Balıkçı Gemisi',
      root,
      position: pos,
      yaw,
      speed: 4.5,
      steerAngle: 0,
      helmWheel,
      lanternGlowMats,
      driverLocalSeat: new THREE.Vector3(0, 1.65, 2.2),
      passengerLocalSeats: [
        new THREE.Vector3(-0.6, 1.55, 0.2),
        new THREE.Vector3(0.6, 1.55, 0.2),
      ],
      halfBeam: 1.7,
      halfLength: 4.6,
      phase: 3.1,
      isAutonomous: true,
      schedulePhase: 'cruising',
      waypoints,
      waypointIndex: 0,
      netGroup,
    });
  }

  public getBoatById(id: string): BoatInfo | null {
    return this.boats.find((b) => b.id === id) ?? null;
  }

  public getDriverSeatWorld(id: string, outPos: THREE.Vector3): BoatSeatTransform | null {
    const boat = this.getBoatById(id);
    if (!boat) return null;
    _tmpVec.copy(boat.driverLocalSeat).applyAxisAngle(THREE.Object3D.DEFAULT_UP, boat.yaw).add(boat.position);
    outPos.copy(_tmpVec);
    return { x: _tmpVec.x, y: _tmpVec.y, z: _tmpVec.z, yaw: boat.yaw };
  }

  public getPassengerSeatWorld(id: string, seatIndex: number, outPos: THREE.Vector3): BoatSeatTransform | null {
    const boat = this.getBoatById(id);
    if (!boat || boat.passengerLocalSeats.length === 0) return null;
    const local = boat.passengerLocalSeats[seatIndex % boat.passengerLocalSeats.length];
    _tmpVec.copy(local).applyAxisAngle(THREE.Object3D.DEFAULT_UP, boat.yaw).add(boat.position);
    outPos.copy(_tmpVec);
    return { x: _tmpVec.x, y: _tmpVec.y, z: _tmpVec.z, yaw: boat.yaw };
  }

  public getSafeDisembarkPos(id: string, world: World, outPos: THREE.Vector3): void {
    const boat = this.getBoatById(id);
    if (!boat) return;
    // Try right/left sides first (closest pier or shore)
    _tmpRight.set(Math.cos(boat.yaw), 0, -Math.sin(boat.yaw));
    const distances = [3.4, -3.4, 4.8, -4.8];
    for (const d of distances) {
      const tx = boat.position.x + _tmpRight.x * d;
      const tz = boat.position.z + _tmpRight.z * d;
      const surf = world.findSurfaceY(tx, tz);
      if (surf >= SEA_LEVEL + 1 && surf <= 24) {
        outPos.set(tx, surf + 0.06, tz);
        return;
      }
    }
    outPos.set(boat.position.x + _tmpRight.x * 2.8, SEA_LEVEL + 0.8, boat.position.z + _tmpRight.z * 2.8);
  }

  public findNearestInteract(
    px: number,
    py: number,
    pz: number,
    maxDist = 6.4
  ): { boat: BoatInfo; label: string; action: string } | null {
    let best: BoatInfo | null = null;
    let bestD = maxDist;
    for (const b of this.boats) {
      const d = Math.hypot(b.position.x - px, b.position.z - pz);
      const dy = Math.abs(py - b.position.y);
      if (d < bestD && dy < 6.5) {
        bestD = d;
        best = b;
      }
    }
    if (!best) return null;
    const actionLabel =
      best.kind === 'ferry'
        ? 'Vapura Bin / Güvertede Gez'
        : best.kind === 'trawler'
          ? 'Balıkçı Teknesine Bin'
          : `Dümeni Tut / Bin (${best.kind === 'sailboat' ? 'Yelkenli' : 'Sürat Teknesi'})`;
    return {
      boat: best,
      label: `${best.label} · ${actionLabel}`,
      action: actionLabel,
    };
  }

  public raycastInteract(
    raycaster: THREE.Raycaster,
    maxDist = 9.0
  ): { boat: BoatInfo; label: string; action: string } | null {
    const hits = raycaster.intersectObjects(
      this.boats.map((b) => b.root),
      true
    );
    if (hits.length === 0 || hits[0].distance > maxDist) return null;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      const found = this.boats.find((b) => b.root === obj);
      if (found) {
        const actionLabel =
          found.kind === 'ferry'
            ? 'Vapura Bin / Güvertede Gez'
            : found.kind === 'trawler'
              ? 'Balıkçı Teknesine Bin'
              : `Dümeni Tut / Bin (${found.kind === 'sailboat' ? 'Yelkenli' : 'Sürat Teknesi'})`;
        return {
          boat: found,
          label: `${found.label} · ${actionLabel}`,
          action: actionLabel,
        };
      }
      obj = obj.parent;
    }
    return null;
  }

  private _isWaterClearForHull(cx: number, cz: number, yaw: number, boat: BoatInfo, world: World): boolean {
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const probes: Array<[number, number]> = [
      [0, 0],
      [fx * (boat.halfLength - 0.6), fz * (boat.halfLength - 0.6)],
      [-fx * (boat.halfLength - 0.8), -fz * (boat.halfLength - 0.8)],
      [rx * boat.halfBeam * 0.9, rz * boat.halfBeam * 0.9],
      [-rx * boat.halfBeam * 0.9, -rz * boat.halfBeam * 0.9],
      [fx * 2.5 + rx * boat.halfBeam * 0.75, fz * 2.5 + rz * boat.halfBeam * 0.75],
      [fx * 2.5 - rx * boat.halfBeam * 0.75, fz * 2.5 - rz * boat.halfBeam * 0.75],
    ];
    for (const [ox, oz] of probes) {
      const ix = Math.floor(cx + ox);
      const iz = Math.floor(cz + oz);
      if (world.getBlock(ix, SEA_LEVEL, iz) !== BLOCKS.WATER) return false;
      const above = world.getBlock(ix, SEA_LEVEL + 1, iz);
      if (above !== BLOCKS.AIR && above !== BLOCKS.WATER && BLOCK_META[above]?.solid) return false;
      const deckAbove = world.getBlock(ix, SEA_LEVEL + 2, iz);
      if (deckAbove !== BLOCKS.AIR && deckAbove !== BLOCKS.WATER && BLOCK_META[deckAbove]?.solid) return false;
    }
    for (const other of this.boats) {
      if (other.id === boat.id) continue;
      if (Math.hypot(cx - other.position.x, cz - other.position.z) < 6.0) {
        return false;
      }
    }
    return true;
  }

  public driveBoat(
    id: string,
    throttle: number,
    steer: number,
    dt: number,
    world: World,
    particles: ParticleSystem,
    sound: SoundEngine
  ): BoatInfo | null {
    const boat = this.getBoatById(id);
    if (!boat || boat.isAutonomous) return null;
    const clampedDt = Math.min(dt, 0.05);

    const maxSpeed = boat.kind === 'sailboat' ? 7.8 : 14.2;
    const accel = boat.kind === 'sailboat' ? 5.2 : 11.5;
    const targetSpeed = throttle > 0.05 ? maxSpeed * throttle : throttle < -0.05 ? -maxSpeed * 0.42 : 0;

    if (Math.abs(throttle) > 0.05) {
      boat.speed += (targetSpeed - boat.speed) * Math.min(1, clampedDt * (accel / 4));
    } else {
      boat.speed *= Math.exp(-clampedDt * 2.2);
      if (Math.abs(boat.speed) < 0.05) boat.speed = 0;
    }

    const turnRate = boat.kind === 'sailboat' ? 1.15 : 1.75;
    const steerInput = -steer;
    const speedTurnScale = 0.38 + 0.62 * Math.min(1, Math.abs(boat.speed) / 3.5);
    boat.yaw += steerInput * turnRate * speedTurnScale * clampedDt;
    boat.steerAngle = THREE.MathUtils.damp(boat.steerAngle, steerInput * 1.45, 8, clampedDt);

    const fx = -Math.sin(boat.yaw);
    const fz = -Math.cos(boat.yaw);
    const nextX = boat.position.x + fx * boat.speed * clampedDt;
    const nextZ = boat.position.z + fz * boat.speed * clampedDt;

    if (this._isWaterClearForHull(nextX, nextZ, boat.yaw, boat, world)) {
      boat.position.x = nextX;
      boat.position.z = nextZ;
    } else if (this._isWaterClearForHull(nextX, boat.position.z, boat.yaw, boat, world)) {
      boat.position.x = nextX;
      boat.speed *= 0.65;
    } else if (this._isWaterClearForHull(boat.position.x, nextZ, boat.yaw, boat, world)) {
      boat.position.z = nextZ;
      boat.speed *= 0.65;
    } else {
      boat.speed *= -0.15;
    }

    // Wake foam trail
    if (Math.abs(boat.speed) > 0.9) {
      this.wakeTimer -= clampedDt;
      if (this.wakeTimer <= 0) {
        this.wakeTimer = boat.kind === 'speedboat' ? 0.045 : 0.085;
        const sternDist = boat.halfLength - 0.35;
        particles.emitWakeFoam(
          boat.position.x - fx * sternDist,
          SEA_LEVEL + 0.98,
          boat.position.z - fz * sternDist,
          -fx * Math.abs(boat.speed) * 0.22,
          -fz * Math.abs(boat.speed) * 0.22,
          boat.kind === 'speedboat' ? 5 : 4
        );
      }
      this.splashTimer -= clampedDt;
      if (this.splashTimer <= 0) {
        this.splashTimer = boat.kind === 'speedboat' ? 0.55 : 0.85;
        sound.playBoatWaveSplash();
      }
    }

    return boat;
  }

  public update(
    dt: number,
    elapsed: number,
    nightFactor: number,
    activeBoatId: string | null,
    particles?: ParticleSystem,
    sound?: SoundEngine
  ): void {
    const clampedDt = Math.min(dt, 0.05);

    for (const boat of this.boats) {
      // 1. Autonomous Navigation for Steamer & Offshore Trawler
      if (boat.isAutonomous && boat.waypoints && boat.waypoints.length > 0) {
        if (boat.schedulePhase === 'docked') {
          boat.speed = 0;
          boat.stopTimer = (boat.stopTimer ?? 25.0) - clampedDt;
          if ((boat.stopTimer ?? 0) <= 0) {
            boat.schedulePhase = 'departing';
            boat.waypointIndex = ((boat.waypointIndex ?? 0) + 1) % boat.waypoints.length;
            if (sound) {
              sound.playShipHorn();
            }
          }
        } else {
          // Cruising / Navigating toward current waypoint
          const wpIdx = boat.waypointIndex ?? 0;
          const targetWp = boat.waypoints[wpIdx];
          const dx = targetWp.x - boat.position.x;
          const dz = targetWp.z - boat.position.z;
          const dist = Math.hypot(dx, dz);
          const desiredYaw = Math.atan2(-dx, -dz);

          // Smooth turning toward target waypoint
          let diffYaw = desiredYaw - boat.yaw;
          while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
          while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
          boat.yaw += Math.sign(diffYaw) * Math.min(Math.abs(diffYaw), clampedDt * 0.85);

          const desiredSpeed = targetWp.speed > 0 ? targetWp.speed : 5.8;
          boat.speed = THREE.MathUtils.damp(boat.speed, desiredSpeed, 1.5, clampedDt);

          const fx = -Math.sin(boat.yaw);
          const fz = -Math.cos(boat.yaw);
          boat.position.x += fx * boat.speed * clampedDt;
          boat.position.z += fz * boat.speed * clampedDt;

          if (dist < 4.5) {
            if (targetWp.speed === 0) {
              // Reached port dock!
              boat.schedulePhase = 'docked';
              boat.stopTimer = boat.dockDuration ?? 25.0;
              boat.speed = 0;
              if (sound) {
                sound.playShipBell();
              }
            } else {
              boat.waypointIndex = (wpIdx + 1) % boat.waypoints.length;
            }
          }

          // Emit wake foam behind moving vessels
          if (boat.speed > 0.8 && particles) {
            const sternDist = boat.halfLength - 0.4;
            particles.emitWakeFoam(
              boat.position.x - fx * sternDist,
              SEA_LEVEL + 0.98,
              boat.position.z - fz * sternDist,
              -fx * 0.8,
              -fz * 0.8,
              boat.kind === 'ferry' ? 6 : 3
            );
          }
        }

        // Steamer smoke puffs from funnel
        if (boat.kind === 'ferry' && boat.funnelSmokeLocal && particles) {
          this.smokeTimer -= clampedDt;
          if (this.smokeTimer <= 0) {
            this.smokeTimer = boat.speed > 1.0 ? 0.22 : 0.55;
            _tmpVec.copy(boat.funnelSmokeLocal).applyAxisAngle(THREE.Object3D.DEFAULT_UP, boat.yaw).add(boat.position);
            particles.emitSteamSmoke(_tmpVec.x, _tmpVec.y, _tmpVec.z, boat.speed > 1.0 ? 3 : 2);
          }
        }

        // Offshore fishing trawler animated nets
        if (boat.netGroup) {
          boat.netGroup.rotation.x = Math.sin(elapsed * 1.8) * 0.08;
          boat.netGroup.rotation.z = Math.cos(elapsed * 1.5) * 0.04;
        }
      } else if (boat.id !== activeBoatId) {
        boat.speed *= Math.exp(-clampedDt * 2.5);
        boat.steerAngle = THREE.MathUtils.damp(boat.steerAngle, 0, 6, clampedDt);
      }

      // Gentle realistic wave bobbing
      const waveY = 17.52 + Math.sin(elapsed * 1.85 + boat.phase) * 0.055;
      const waveRoll = Math.sin(elapsed * 1.45 + boat.phase) * 0.02 + boat.steerAngle * 0.055;
      const wavePitch = Math.cos(elapsed * 1.7 + boat.phase) * 0.018 + (boat.speed / 14) * 0.03;

      boat.position.y = waveY;
      boat.root.position.copy(boat.position);
      boat.root.rotation.order = 'YXZ';
      boat.root.rotation.y = boat.yaw;
      boat.root.rotation.z = waveRoll;
      boat.root.rotation.x = wavePitch;

      // Helm wheel rotation
      boat.helmWheel.rotation.z = boat.steerAngle * 1.6;

      // Gentle sail wind billow
      if (boat.sailMesh) {
        const sScale = 1.0 + Math.sin(elapsed * 2.4) * 0.045 + Math.min(0.18, Math.abs(boat.speed) * 0.02);
        boat.sailMesh.scale.set(1, 1, sScale);
      }

      for (const m of boat.lanternGlowMats) {
        m.emissiveIntensity = 0.45 + nightFactor * 1.15;
      }
      if (boat.bowLight) {
        boat.bowLight.intensity = 0.35 + nightFactor * 1.45;
      }
    }
  }

  public addCustomBoat(id: string, label: string, kind: BoatKind, pos: THREE.Vector3, yaw = Math.PI / 2): BoatInfo {
    const root = new THREE.Group();
    const richWood = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3f18, roughness: 0.6 }));
    const hullMesh = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.2, 1.2, 4.2)), richWood);
    hullMesh.position.y = 1.0;
    root.add(hullMesh);

    const helmWheel = new THREE.Group();
    helmWheel.position.set(0, 2.0, 1.2);
    root.add(helmWheel);

    const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
    const passengerLocalSeats: THREE.Vector3[] = [
      new THREE.Vector3(0, 1.4, -0.8),
      new THREE.Vector3(0, 1.4, 0.8),
    ];

    root.position.copy(pos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const info: BoatInfo = {
      id,
      kind,
      label,
      root,
      position: pos.clone(),
      yaw,
      speed: 0,
      steerAngle: 0,
      helmWheel,
      lanternGlowMats,
      driverLocalSeat: new THREE.Vector3(0, 1.5, 1.5),
      passengerLocalSeats,
      halfBeam: 1.5,
      halfLength: 2.5,
      phase: Math.random() * 5,
    };
    this.boats.push(info);
    return info;
  }

  public dispose(): void {
    for (const b of this.boats) {
      this.scene.remove(b.root);
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
