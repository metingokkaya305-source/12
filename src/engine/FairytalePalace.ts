import * as THREE from 'three';

export type PalaceInteractKind =
  | 'door'
  | 'piano'
  | 'throne1'
  | 'throne2'
  | 'bed'
  | 'bed2'
  | 'chair'
  | 'spellbook'
  | 'telescope'
  | 'tower_chest';

export interface PalaceInteractTarget {
  kind: PalaceInteractKind;
  label: string;
  action: string;
  seatPos?: { x: number; y: number; z: number; yaw: number };
  effectPos?: { x: number; y: number; z: number };
  telescopeView?: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    title: string;
  };
  chestCoord?: { x: number; y: number; z: number };
}

const PALACE_CENTER_X = 16.5;
const PALACE_CENTER_Z = -127.0;
const PALACE_MIN_X = 8.5;
const PALACE_MAX_X = 24.5;
const PALACE_MIN_Z = -134.5;
const PALACE_MAX_Z = -119.5;
const FLOOR_Y = 22.0;
const LOFT_Y = 28.0;
const TOWER_DECK_Y = 35.6;

// Secret shaft voxel (10, y, -127) occupies X: 10..11, Z: -127..-126
const SECRET_SHAFT_MIN_X = 10.0;
const SECRET_SHAFT_MAX_X = 11.0;
const SECRET_SHAFT_MIN_Z = -127.0;
const SECRET_SHAFT_MAX_Z = -126.0;

interface TowerDef {
  id: string;
  name: string;
  x: number;
  z: number;
  spireIsTurquoise: boolean;
  inwardAngle: number;
  outwardAngle: number;
  landmarkLabel: string;
}

const TOWER_DEFS: TowerDef[] = [
  {
    id: 'sw',
    name: 'Güneybatı Kulesi',
    x: PALACE_MIN_X,
    z: PALACE_MAX_Z,
    spireIsTurquoise: true,
    inwardAngle: Math.atan2(PALACE_CENTER_Z - PALACE_MAX_Z, PALACE_CENTER_X - PALACE_MIN_X),
    outwardAngle: Math.atan2(PALACE_MAX_Z - PALACE_CENTER_Z, PALACE_MIN_X - PALACE_CENTER_X),
    landmarkLabel: 'Güneybatı · Baboş Villası, Sahil Köyü & Açık Deniz',
  },
  {
    id: 'se',
    name: 'Güneydoğu Kulesi',
    x: PALACE_MAX_X,
    z: PALACE_MAX_Z,
    spireIsTurquoise: false,
    inwardAngle: Math.atan2(PALACE_CENTER_Z - PALACE_MAX_Z, PALACE_CENTER_X - PALACE_MAX_X),
    outwardAngle: Math.atan2(PALACE_MAX_Z - PALACE_CENTER_Z, PALACE_MAX_X - PALACE_CENTER_X),
    landmarkLabel: 'Güneydoğu · Lunapark, Demiryolu & Kristal Maden Şehri',
  },
  {
    id: 'nw',
    name: 'Kuzeybatı Kulesi',
    x: PALACE_MIN_X,
    z: PALACE_MIN_Z,
    spireIsTurquoise: false,
    inwardAngle: Math.atan2(PALACE_CENTER_Z - PALACE_MIN_Z, PALACE_CENTER_X - PALACE_MIN_X),
    outwardAngle: Math.atan2(PALACE_MIN_Z - PALACE_CENTER_Z, PALACE_MIN_X - PALACE_CENTER_X),
    landmarkLabel: 'Kuzeybatı · Kuzey Kıyısı & Mercan Adası',
  },
  {
    id: 'ne',
    name: 'Kuzeydoğu Kulesi',
    x: PALACE_MAX_X,
    z: PALACE_MIN_Z,
    spireIsTurquoise: true,
    inwardAngle: Math.atan2(PALACE_CENTER_Z - PALACE_MIN_Z, PALACE_CENTER_X - PALACE_MAX_X),
    outwardAngle: Math.atan2(PALACE_MIN_Z - PALACE_CENTER_Z, PALACE_MAX_X - PALACE_CENTER_X),
    landmarkLabel: 'Kuzeydoğu · Yeşil Seyir Tepesi & Çam Ormanları',
  },
];

interface SpiralStepCollision {
  towerX: number;
  towerZ: number;
  angle: number;
  halfSweep: number;
  topY: number;
}

interface SeatInteractRecord {
  mesh: THREE.Object3D;
  kind: PalaceInteractKind;
  target: PalaceInteractTarget;
}

function normalizeAngle(a: number): number {
  let res = a % (Math.PI * 2);
  if (res > Math.PI) res -= Math.PI * 2;
  if (res < -Math.PI) res += Math.PI * 2;
  return res;
}

function createRoyalCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(4, 0, 8, 256);
    ctx.fillRect(116, 0, 8, 256);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(15, 0, 3, 256);
    ctx.fillRect(110, 0, 3, 256);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    for (let y = 32; y < 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(64, y - 20);
      ctx.lineTo(88, y);
      ctx.lineTo(64, y + 20);
      ctx.lineTo(40, y);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(64, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function createCreamWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff5ee';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#f3dfd3';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x < 128; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createMarbleCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#fff7f9' : '#fbcfe8';
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export class FairytalePalace {
  public readonly root = new THREE.Group();
  public doorsOpen = false;

  private doorOpenT = 0;
  private leftDoorPivot!: THREE.Group;
  private rightDoorPivot!: THREE.Group;
  private chandelierGroup!: THREE.Group;
  private ballroomChandelierGroup!: THREE.Group;
  private chandelierLight!: THREE.PointLight;
  private upperLight!: THREE.PointLight;
  private magicOrb!: THREE.Mesh;
  private floatingBook!: THREE.Group;
  private bridgeLanternGlows: THREE.MeshStandardMaterial[] = [];
  private flags: THREE.Mesh[] = [];
  private interactRecords: SeatInteractRecord[] = [];
  private spiralSteps: SpiralStepCollision[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor(private scene: THREE.Scene) {
    this._buildPalace();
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

  private _addInteract(mesh: THREE.Object3D, target: PalaceInteractTarget): void {
    this.interactRecords.push({ mesh, kind: target.kind, target });
  }

  private _buildPalace(): void {
    const creamTex = createCreamWallTexture();
    this.textures.push(creamTex);
    const carpetTex = createRoyalCarpetTexture();
    this.textures.push(carpetTex);
    const marbleTex = createMarbleCheckerTexture();
    this.textures.push(marbleTex);

    const creamWallMat = this._trackMat(
      new THREE.MeshStandardMaterial({ map: creamTex, color: 0xfff5ec, roughness: 0.72, metalness: 0.04 })
    );
    const pastelPinkMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.65, metalness: 0.06 })
    );
    const lavenderMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd8b4fe, roughness: 0.62, metalness: 0.06 })
    );
    const deepLavenderMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.55, metalness: 0.1 })
    );
    const softRoseMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.52, metalness: 0.1 })
    );
    const goldMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.85 })
    );
    const brassMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.82 })
    );
    const turquoiseSpireMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.38, metalness: 0.18 })
    );
    const purpleSpireMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.38, metalness: 0.18 })
    );
    const darkWoodMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.08 })
    );
    const warmWoodMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.58, metalness: 0.06 })
    );
    const whiteGlossMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.12 })
    );
    const marbleDeckMat = this._trackMat(
      new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.35, metalness: 0.08 })
    );
    const blackKeyMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.1 })
    );
    const stainedGlassMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbcfe8,
        emissive: 0xf472b6,
        emissiveIntensity: 0.18,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.82,
      })
    );
    const tullePinkMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbcfe8,
        emissive: 0xf472b6,
        emissiveIntensity: 0.1,
        roughness: 0.4,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
      })
    );
    const tulleLavMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe9d5ff,
        emissive: 0xc084fc,
        emissiveIntensity: 0.12,
        roughness: 0.4,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
      })
    );
    const velvetMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.78, metalness: 0.06 })
    );
    const royalCarpetMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map: carpetTex,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const crystalMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0xfef08a,
        emissiveIntensity: 0.55,
        roughness: 0.1,
        metalness: 0.25,
        transparent: true,
        opacity: 0.9,
      })
    );
    const magicOrbMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0xa855f7,
        emissiveIntensity: 0.75,
        roughness: 0.12,
        metalness: 0.3,
        transparent: true,
        opacity: 0.92,
      })
    );
    const mirrorMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.05, metalness: 0.92 })
    );

    const wallH = 11.4; // FLOOR_Y (22) -> 33.4

    const addBox = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
      return m;
    };

    // =========================================================================
    // 1. EXTERIOR WALLS & BALCONY DOORWAY (Z = -119.8, X: 8.5..24.5)
    // =========================================================================
    // Front South Facade: lower wings around main doorway (X: 14.9..18.1, Y: 22..26.5)
    // Upper floor front facade leaves Balcony archway open (X: 15.5..17.5, Y: 28..31.4)
    addBox(11.7, FLOOR_Y + wallH / 2, PALACE_MAX_Z - 0.3, 6.4, wallH, 0.7, creamWallMat);
    addBox(21.3, FLOOR_Y + wallH / 2, PALACE_MAX_Z - 0.3, 6.4, wallH, 0.7, creamWallMat);
    // Spandrel between main door (Y=26.2) and balcony doorway (Y=28.0)
    addBox(PALACE_CENTER_X, FLOOR_Y + 5.1, PALACE_MAX_Z - 0.3, 3.6, 1.8, 0.7, creamWallMat);
    // Above balcony doorway (Y=31.4..33.4)
    addBox(PALACE_CENTER_X, FLOOR_Y + 10.4, PALACE_MAX_Z - 0.3, 3.6, 2.0, 0.7, creamWallMat);
    // Flanking piers beside balcony doorway
    addBox(15.0, LOFT_Y + 1.7, PALACE_MAX_Z - 0.3, 0.8, 3.4, 0.7, creamWallMat);
    addBox(18.0, LOFT_Y + 1.7, PALACE_MAX_Z - 0.3, 0.8, 3.4, 0.7, creamWallMat);

    // Front Plinth & Cornice Trim
    addBox(11.6, FLOOR_Y + 0.65, PALACE_MAX_Z - 0.28, 6.5, 1.3, 0.82, pastelPinkMat);
    addBox(21.4, FLOOR_Y + 0.65, PALACE_MAX_Z - 0.28, 6.5, 1.3, 0.82, pastelPinkMat);
    addBox(PALACE_CENTER_X, FLOOR_Y + wallH + 0.25, PALACE_MAX_Z - 0.28, 16.4, 0.55, 0.9, pastelPinkMat);
    addBox(PALACE_CENTER_X, FLOOR_Y + wallH + 0.62, PALACE_MAX_Z - 0.28, 16.6, 0.24, 0.96, goldMat);

    // Front Triangular Gable Pediment + Golden Crown
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-4.8, 0);
    gableShape.lineTo(4.8, 0);
    gableShape.lineTo(0, 3.2);
    gableShape.closePath();
    const gableGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.75, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08 })
    );
    const gableMesh = new THREE.Mesh(gableGeo, pastelPinkMat);
    gableMesh.position.set(PALACE_CENTER_X, FLOOR_Y + wallH + 0.7, PALACE_MAX_Z - 0.68);
    gableMesh.castShadow = true;
    this.root.add(gableMesh);

    const crestRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.68, 0.12, 10, 24)), goldMat);
    crestRing.position.set(PALACE_CENTER_X, FLOOR_Y + wallH + 1.95, PALACE_MAX_Z + 0.15);
    this.root.add(crestRing);

    // Side & Rear Walls
    addBox(PALACE_MIN_X + 0.25, FLOOR_Y + wallH / 2, -127.0, 0.7, wallH, 15.0, creamWallMat);
    addBox(PALACE_MAX_X - 0.25, FLOOR_Y + wallH / 2, -127.0, 0.7, wallH, 15.0, creamWallMat);
    addBox(PALACE_CENTER_X, FLOOR_Y + wallH / 2, PALACE_MIN_Z + 0.25, 16.0, wallH, 0.7, creamWallMat);

    addBox(PALACE_MIN_X + 0.24, FLOOR_Y + 0.65, -127.0, 0.82, 1.3, 15.1, pastelPinkMat);
    addBox(PALACE_MAX_X - 0.24, FLOOR_Y + 0.65, -127.0, 0.82, 1.3, 15.1, pastelPinkMat);
    addBox(PALACE_CENTER_X, FLOOR_Y + 0.65, PALACE_MIN_Z + 0.24, 16.1, 1.3, 0.82, pastelPinkMat);

    addBox(PALACE_MIN_X + 0.24, FLOOR_Y + wallH + 0.25, -127.0, 0.9, 0.55, 15.4, pastelPinkMat);
    addBox(PALACE_MAX_X - 0.24, FLOOR_Y + wallH + 0.25, -127.0, 0.9, 0.55, 15.4, pastelPinkMat);
    addBox(PALACE_CENTER_X, FLOOR_Y + wallH + 0.25, PALACE_MIN_Z + 0.24, 16.4, 0.55, 0.9, pastelPinkMat);

    // Pitched Roof Vault & Central Spire
    addBox(PALACE_CENTER_X, FLOOR_Y + wallH + 0.8, -127.0, 15.6, 0.5, 14.4, purpleSpireMat);
    const centerTowerBase = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(2.2, 2.5, 3.6, 20)),
      creamWallMat
    );
    centerTowerBase.position.set(PALACE_CENTER_X, FLOOR_Y + wallH + 2.6, -127.0);
    this.root.add(centerTowerBase);
    const centerSpire = new THREE.Mesh(
      this._trackGeo(new THREE.ConeGeometry(2.65, 6.2, 20)),
      turquoiseSpireMat
    );
    centerSpire.position.set(PALACE_CENTER_X, FLOOR_Y + wallH + 7.4, -127.0);
    centerSpire.castShadow = true;
    this.root.add(centerSpire);
    this._addGoldenFlag(PALACE_CENTER_X, FLOOR_Y + wallH + 10.6, -127.0, goldMat, softRoseMat);

    // Arched Stained-Glass Windows on Facade & Side Walls
    const addArchWindow = (wx: number, wy: number, wz: number, rotY: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const pane = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.4, 2.2, 0.14)), stainedGlassMat);
      wg.add(pane);
      const topArch = new THREE.Mesh(
        this._trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 14)),
        stainedGlassMat
      );
      topArch.rotation.x = Math.PI / 2;
      topArch.position.y = 1.1;
      wg.add(topArch);
      const frameL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 2.3, 0.22)), goldMat);
      frameL.position.x = -0.74;
      const frameR = frameL.clone();
      frameR.position.x = 0.74;
      const sill = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.75, 0.18, 0.34)), pastelPinkMat);
      sill.position.y = -1.16;
      wg.add(frameL, frameR, sill);
      this.root.add(wg);
    };

    addArchWindow(11.8, FLOOR_Y + 3.0, PALACE_MAX_Z + 0.08, 0);
    addArchWindow(21.2, FLOOR_Y + 3.0, PALACE_MAX_Z + 0.08, 0);
    addArchWindow(11.8, FLOOR_Y + 8.3, PALACE_MAX_Z + 0.08, 0);
    addArchWindow(21.2, FLOOR_Y + 8.3, PALACE_MAX_Z + 0.08, 0);
    addArchWindow(PALACE_MIN_X - 0.1, FLOOR_Y + 3.2, -124.0, Math.PI / 2);
    addArchWindow(PALACE_MIN_X - 0.1, FLOOR_Y + 3.2, -130.0, Math.PI / 2);
    addArchWindow(PALACE_MIN_X - 0.1, LOFT_Y + 2.5, -124.0, Math.PI / 2);
    addArchWindow(PALACE_MIN_X - 0.1, LOFT_Y + 2.5, -130.0, Math.PI / 2);
    addArchWindow(PALACE_MAX_X + 0.1, FLOOR_Y + 3.2, -124.0, Math.PI / 2);
    addArchWindow(PALACE_MAX_X + 0.1, FLOOR_Y + 3.2, -130.0, Math.PI / 2);
    addArchWindow(PALACE_MAX_X + 0.1, LOFT_Y + 2.5, -124.0, Math.PI / 2);
    addArchWindow(PALACE_MAX_X + 0.1, LOFT_Y + 2.5, -130.0, Math.PI / 2);
    addArchWindow(11.8, LOFT_Y + 2.5, PALACE_MIN_Z + 0.65, 0);
    addArchWindow(17.5, LOFT_Y + 2.5, PALACE_MIN_Z + 0.65, 0);

    // =========================================================================
    // 2. FOUR CLIMBABLE HOLLOW CORNER TOWERS WITH SPIRAL STAIRS, TELESCOPES & CHESTS
    // =========================================================================
    this._buildClimbableTowers(
      creamWallMat,
      pastelPinkMat,
      softRoseMat,
      goldMat,
      brassMat,
      turquoiseSpireMat,
      purpleSpireMat,
      darkWoodMat,
      crystalMat
    );

    // =========================================================================
    // 3. GOLDEN-ARCHED GRAND DOUBLE DOORS & FLORAL STONE BRIDGE
    // =========================================================================
    const doorArch = new THREE.Mesh(
      this._trackGeo(new THREE.TorusGeometry(1.75, 0.22, 10, 22, Math.PI)),
      goldMat
    );
    doorArch.position.set(PALACE_CENTER_X, FLOOR_Y + 3.25, PALACE_MAX_Z + 0.08);
    this.root.add(doorArch);

    addBox(14.75, FLOOR_Y + 1.65, PALACE_MAX_Z + 0.06, 0.34, 3.3, 0.36, goldMat);
    addBox(18.25, FLOOR_Y + 1.65, PALACE_MAX_Z + 0.06, 0.34, 3.3, 0.36, goldMat);

    this.leftDoorPivot = new THREE.Group();
    this.leftDoorPivot.position.set(14.95, FLOOR_Y, PALACE_MAX_Z - 0.15);
    const leftLeaf = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.52, 3.9, 0.2)), darkWoodMat);
    leftLeaf.position.set(0.76, 1.95, 0);
    const leftTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.32, 3.5, 0.24)), goldMat);
    leftTrim.position.set(0.76, 1.95, 0);
    const leftPanel = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.12, 3.2, 0.26)), pastelPinkMat);
    leftPanel.position.set(0.76, 1.95, 0);
    const leftKnob = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), goldMat);
    leftKnob.position.set(1.36, 1.55, 0.16);
    this.leftDoorPivot.add(leftLeaf, leftTrim, leftPanel, leftKnob);
    this.root.add(this.leftDoorPivot);

    this.rightDoorPivot = new THREE.Group();
    this.rightDoorPivot.position.set(18.05, FLOOR_Y, PALACE_MAX_Z - 0.15);
    const rightLeaf = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.52, 3.9, 0.2)), darkWoodMat);
    rightLeaf.position.set(-0.76, 1.95, 0);
    const rightTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.32, 3.5, 0.24)), goldMat);
    rightTrim.position.set(-0.76, 1.95, 0);
    const rightPanel = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.12, 3.2, 0.26)), pastelPinkMat);
    rightPanel.position.set(-0.76, 1.95, 0);
    const rightKnob = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), goldMat);
    rightKnob.position.set(-1.36, 1.55, 0.16);
    this.rightDoorPivot.add(rightLeaf, rightTrim, rightPanel, rightKnob);
    this.root.add(this.rightDoorPivot);

    this._addInteract(leftPanel, this.getInteractTargetInfo('door'));
    this._addInteract(rightPanel, this.getInteractTargetInfo('door'));

    // Pink-Flower-Decorated Stone Arch Bridge over Moat
    const bridgeGroup = new THREE.Group();
    const archCurvePts = [
      new THREE.Vector3(0, 0, -2.6),
      new THREE.Vector3(0, 0.95, -1.2),
      new THREE.Vector3(0, 1.15, 0),
      new THREE.Vector3(0, 0.95, 1.2),
      new THREE.Vector3(0, 0, 2.6),
    ];
    const archSpline = new THREE.CatmullRomCurve3(archCurvePts);
    for (const bx of [14.35, 18.65]) {
      const railGeo = this._trackGeo(new THREE.TubeGeometry(archSpline, 20, 0.22, 8, false));
      const railMesh = new THREE.Mesh(railGeo, whiteGlossMat);
      railMesh.position.set(bx, FLOOR_Y + 1.35, -109.0);
      bridgeGroup.add(railMesh);

      for (let i = -2; i <= 2; i++) {
        const bz = -109.0 + i * 1.15;
        const archLift = Math.max(0, 1.0 - i * i * 0.2);
        const post = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.32, 1.1, 0.32)), creamWallMat);
        post.position.set(bx, FLOOR_Y + 0.8 + archLift, bz);
        bridgeGroup.add(post);

        const leafPad = new THREE.Mesh(
          this._trackGeo(new THREE.SphereGeometry(0.28, 8, 6)),
          this._trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 }))
        );
        leafPad.position.set(bx, FLOOR_Y + 1.38 + archLift, bz);
        const flower = new THREE.Mesh(
          this._trackGeo(new THREE.DodecahedronGeometry(0.22, 0)),
          i % 2 === 0 ? softRoseMat : pastelPinkMat
        );
        flower.position.set(bx, FLOOR_Y + 1.56 + archLift, bz);
        bridgeGroup.add(leafPad, flower);
      }
    }
    for (const [lx, lz] of [
      [14.35, -111.5],
      [18.65, -111.5],
      [14.35, -106.5],
      [18.65, -106.5],
    ]) {
      const pillar = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 1.8, 10)), goldMat);
      pillar.position.set(lx, FLOOR_Y + 1.0, lz);
      const glowMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.9, roughness: 0.2 })
      );
      this.bridgeLanternGlows.push(glowMat);
      const bulb = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), glowMat);
      bulb.position.set(lx, FLOOR_Y + 2.02, lz);
      bridgeGroup.add(pillar, bulb);
    }
    this.root.add(bridgeGroup);

    // =========================================================================
    // 4. GROUND FLOOR INTERIOR: THRONE ROOM, BALLROOM, ROYAL BANQUET & GRAND STAIRS
    // =========================================================================
    // Royal Red-Gold Carpet Runner
    const carpet = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(3.0, 12.2)), royalCarpetMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(PALACE_CENTER_X, FLOOR_Y + 0.04, -126.2);
    carpet.receiveShadow = true;
    this.root.add(carpet);

    // 6 Fluted Marble & Gold Columns along the Throne Hall
    for (const cx of [14.1, 18.9]) {
      for (const cz of [-121.6, -125.6, -129.8]) {
        const colBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.68, 0.36, 0.68)), goldMat);
        colBase.position.set(cx, FLOOR_Y + 0.18, cz);
        const colShaft = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 5.1, 14)), whiteGlossMat);
        colShaft.position.set(cx, FLOOR_Y + 2.85, cz);
        const colCap = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.68, 0.32, 0.68)), goldMat);
        colCap.position.set(cx, FLOOR_Y + 5.5, cz);
        this.root.add(colBase, colShaft, colCap);
      }
    }

    // Ground Floor Partition Walls (leaving golden-trimmed open archways)
    const addPartitionWallX = (x: number, yBase: number, height: number, zMin: number, zMax: number) => {
      const len = zMax - zMin;
      addBox(x, yBase + height / 2, (zMin + zMax) / 2, 0.28, height, len, creamWallMat);
      addBox(x, yBase + 0.2, (zMin + zMax) / 2, 0.32, 0.4, len, pastelPinkMat);
      addBox(x, yBase + height - 0.12, (zMin + zMax) / 2, 0.34, 0.24, len, goldMat);
    };
    const addPartitionWallZ = (z: number, yBase: number, height: number, xMin: number, xMax: number) => {
      const len = xMax - xMin;
      addBox((xMin + xMax) / 2, yBase + height / 2, z, len, height, 0.28, creamWallMat);
      addBox((xMin + xMax) / 2, yBase + 0.2, z, len, 0.4, 0.32, pastelPinkMat);
      addBox((xMin + xMax) / 2, yBase + height - 0.12, z, len, 0.24, 0.34, goldMat);
    };
    const addArchHeaderZ = (x: number, yBase: number, zMin: number, zMax: number, headerBottom = 3.2, totalH = 5.65) => {
      const len = zMax - zMin;
      const h = totalH - headerBottom;
      addBox(x, yBase + headerBottom + h / 2, (zMin + zMax) / 2, 0.3, h, len, pastelPinkMat);
      addBox(x, yBase + headerBottom, (zMin + zMax) / 2, 0.36, 0.16, len, goldMat);
    };
    const addArchHeaderX = (z: number, yBase: number, xMin: number, xMax: number, headerBottom = 3.2, totalH = 5.65) => {
      const len = xMax - xMin;
      const h = totalH - headerBottom;
      addBox((xMin + xMax) / 2, yBase + headerBottom + h / 2, z, len, h, 0.3, pastelPinkMat);
      addBox((xMin + xMax) / 2, yBase + headerBottom, z, len, 0.16, 0.36, goldMat);
    };

    // West Partition X = 13.8 (Ballroom <-> Throne Room), archway Z: -127.0..-123.5
    addPartitionWallX(13.8, FLOOR_Y, 5.65, -134.1, -127.0);
    addArchHeaderZ(13.8, FLOOR_Y, -127.0, -123.5, 3.2, 5.65);
    addPartitionWallX(13.8, FLOOR_Y, 5.65, -123.5, -120.0);

    // East Partition X = 19.2 (Throne Room <-> Dining Hall & Grand Staircase), archways Z: -130.5..-127.5 and Z: -124.2..-121.0
    addPartitionWallX(19.2, FLOOR_Y, 5.65, -134.1, -130.5);
    addArchHeaderZ(19.2, FLOOR_Y, -130.5, -127.5, 3.2, 5.65);
    addPartitionWallX(19.2, FLOOR_Y, 5.65, -127.5, -124.2);
    addArchHeaderZ(19.2, FLOOR_Y, -124.2, -121.0, 3.2, 5.65);
    addPartitionWallX(19.2, FLOOR_Y, 5.65, -121.0, -120.0);

    // East Cross Divider Z = -125.4 (Dining Hall <-> Stair Foyer), archway X: 20.6..22.8
    addPartitionWallZ(-125.4, FLOOR_Y, 5.65, 19.2, 20.6);
    addArchHeaderX(-125.4, FLOOR_Y, 20.6, 22.8, 3.2, 5.65);
    addPartitionWallZ(-125.4, FLOOR_Y, 5.65, 22.8, 24.1);

    // 4A. THRONE ROOM DAIS, 2 GOLDEN THRONES & ROYAL CROWN DISPLAY
    const dais = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(4.8, 0.34, 2.5)), pastelPinkMat);
    dais.position.set(PALACE_CENTER_X, FLOOR_Y + 0.17, -132.4);
    dais.receiveShadow = true;
    const daisTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(4.96, 0.12, 2.66)), goldMat);
    daisTrim.position.set(PALACE_CENTER_X, FLOOR_Y + 0.32, -132.4);
    this.root.add(dais, daisTrim);

    const buildThrone = (tx: number, kind: 'throne1' | 'throne2') => {
      const tg = new THREE.Group();
      tg.position.set(tx, FLOOR_Y + 0.35, -132.4);
      const frame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.18, 0.45, 1.0)), goldMat);
      frame.position.y = 0.22;
      const seatCushion = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.98, 0.22, 0.86)), velvetMat);
      seatCushion.position.set(0, 0.52, 0.04);
      const backFrame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.16, 1.75, 0.22)), goldMat);
      backFrame.position.set(0, 1.25, -0.4);
      const backVelvet = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.9, 1.42, 0.24)), velvetMat);
      backVelvet.position.set(0, 1.25, -0.37);
      const crownTop = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.32, 0.45, 6)), goldMat);
      crownTop.position.set(0, 2.3, -0.4);
      const armL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.16, 0.4, 0.85)), goldMat);
      armL.position.set(-0.52, 0.65, 0.02);
      const armR = armL.clone();
      armR.position.x = 0.52;
      tg.add(frame, seatCushion, backFrame, backVelvet, crownTop, armL, armR);
      this.root.add(tg);
      const info = this.getInteractTargetInfo(kind);
      this._addInteract(seatCushion, info);
      this._addInteract(backVelvet, info);
    };
    buildThrone(15.2, 'throne1');
    buildThrone(17.8, 'throne2');

    // Royal Tapestry Banners flanking rear Throne wall
    for (const bx of [14.7, 18.3]) {
      addBox(bx, FLOOR_Y + 2.9, -134.02, 0.85, 2.5, 0.08, velvetMat);
      addBox(bx, FLOOR_Y + 4.18, -134.0, 1.05, 0.12, 0.12, goldMat);
    }

    // Sparkling Crystal Chandelier in Throne Hall (lowered neatly beneath 2nd floor ceiling)
    this.chandelierGroup = new THREE.Group();
    this.chandelierGroup.position.set(PALACE_CENTER_X, FLOOR_Y + 4.75, -126.2);
    const chain = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8)), goldMat);
    chain.position.y = 0.55;
    const upperRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.95, 0.06, 8, 24)), goldMat);
    upperRing.rotation.x = Math.PI / 2;
    const lowerRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(1.48, 0.07, 8, 28)), goldMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = -0.45;
    this.chandelierGroup.add(chain, upperRing, lowerRing);

    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const cx = Math.cos(ang) * 1.48;
      const cz = Math.sin(ang) * 1.48;
      const prism = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.16, 0)), crystalMat);
      prism.position.set(cx, -0.78, cz);
      const candle = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8)), whiteGlossMat);
      candle.position.set(cx, -0.28, cz);
      const flame = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.07, 8, 6)), crystalMat);
      flame.position.set(cx, -0.12, cz);
      this.chandelierGroup.add(prism, candle, flame);
    }
    const centerCrystal = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.34, 0)), crystalMat);
    centerCrystal.position.y = -0.95;
    this.chandelierGroup.add(centerCrystal);

    this.chandelierLight = new THREE.PointLight(0xffe9b3, 1.35, 24, 1.5);
    this.chandelierLight.position.set(0, -0.9, 0);
    this.chandelierGroup.add(this.chandelierLight);
    this.root.add(this.chandelierGroup);

    // 4B. BALLROOM (WEST WING X: 8.9..13.6, Z: -134.1..-119.9)
    const ballroomFloor = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(4.5, 13.8)), marbleDeckMat);
    ballroomFloor.rotation.x = -Math.PI / 2;
    ballroomFloor.position.set(11.3, FLOOR_Y + 0.03, -127.0);
    ballroomFloor.receiveShadow = true;
    this.root.add(ballroomFloor);

    // Secret Shaft Marble Hearth Pillar Housing in Ballroom (wraps X: 9.7..11.3, Z: -127.3..-125.7)
    // Leaves voxel (10, y, -127) cleanly enclosed on Ground Floor without visible shaft hole
    addBox(10.5, FLOOR_Y + 2.82, -127.25, 1.65, 5.65, 0.32, creamWallMat);
    addBox(10.5, FLOOR_Y + 2.82, -125.75, 1.65, 5.65, 0.32, creamWallMat);
    addBox(9.75, FLOOR_Y + 2.82, -126.5, 0.32, 5.65, 1.5, creamWallMat);
    addBox(11.25, FLOOR_Y + 2.82, -126.5, 0.32, 5.65, 1.5, creamWallMat);
    addBox(10.5, FLOOR_Y + 1.0, -125.56, 1.3, 1.9, 0.14, goldMat);
    addBox(10.5, FLOOR_Y + 0.9, -125.5, 0.9, 1.3, 0.16, velvetMat);

    // Playable White Grand Piano in South Ballroom (X = 11.4, Z = -122.6)
    const pianoGroup = new THREE.Group();
    pianoGroup.position.set(11.4, FLOOR_Y, -122.6);
    pianoGroup.rotation.y = Math.PI * 0.25;
    const pianoShape = new THREE.Shape();
    pianoShape.moveTo(-0.82, -0.52);
    pianoShape.lineTo(0.82, -0.52);
    pianoShape.lineTo(0.82, 0.42);
    pianoShape.bezierCurveTo(0.82, 1.18, -0.1, 1.38, -0.48, 0.9);
    pianoShape.bezierCurveTo(-0.82, 0.52, -0.82, 0.1, -0.82, -0.52);
    const bodyGeo = this._trackGeo(
      new THREE.ExtrudeGeometry(pianoShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 })
    );
    const pianoBody = new THREE.Mesh(bodyGeo, whiteGlossMat);
    pianoBody.rotation.x = Math.PI / 2;
    pianoBody.position.y = 1.04;
    pianoBody.castShadow = true;
    pianoGroup.add(pianoBody);

    const pianoLid = new THREE.Mesh(bodyGeo, whiteGlossMat);
    pianoLid.scale.set(0.95, 0.95, 0.14);
    pianoLid.rotation.x = Math.PI / 2;
    pianoLid.rotation.y = -0.36;
    pianoLid.position.set(0.05, 1.36, 0);
    pianoGroup.add(pianoLid);
    const lidProp = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8)), goldMat);
    lidProp.position.set(0.52, 1.26, 0.14);
    lidProp.rotation.z = -0.25;
    pianoGroup.add(lidProp);

    for (const [lx, lz] of [
      [-0.65, -0.38],
      [0.65, -0.38],
      [0.05, 0.82],
    ]) {
      const leg = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.075, 0.05, 0.74, 10)), whiteGlossMat);
      leg.position.set(lx, 0.37, lz);
      pianoGroup.add(leg);
    }
    const keyBed = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.48, 0.08, 0.34)), whiteGlossMat);
    keyBed.position.set(0, 0.85, -0.65);
    pianoGroup.add(keyBed);
    for (let k = -6; k <= 6; k++) {
      if (k === -3 || k === 1 || k === 5) continue;
      const bk = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.19)), blackKeyMat);
      bk.position.set(k * 0.105, 0.91, -0.61);
      pianoGroup.add(bk);
    }
    const bench = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.92, 0.12, 0.4)), whiteGlossMat);
    bench.position.set(0, 0.54, -1.2);
    const benchCushion = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.85, 0.08, 0.34)), pastelPinkMat);
    benchCushion.position.set(0, 0.63, -1.2);
    pianoGroup.add(bench, benchCushion);
    this.root.add(pianoGroup);
    const pianoInfo = this.getInteractTargetInfo('piano');
    this._addInteract(pianoBody, pianoInfo);
    this._addInteract(keyBed, pianoInfo);

    // Golden Harp & Velvet Ballroom Lounge Sofa in North Ballroom (X: 11.4, Z: -130.5)
    const harpGroup = new THREE.Group();
    harpGroup.position.set(10.2, FLOOR_Y, -132.4);
    const harpBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.7, 0.2, 0.4)), goldMat);
    harpBase.position.y = 0.1;
    const harpCol = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 1.85, 10)), goldMat);
    harpCol.position.set(-0.26, 1.0, 0);
    const harpNeck = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.78, 0.14, 0.12)), goldMat);
    harpNeck.position.set(0.08, 1.88, 0);
    harpNeck.rotation.z = -0.22;
    const harpSoundboard = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 1.7, 0.24)), warmWoodMat);
    harpSoundboard.position.set(0.24, 0.92, 0);
    harpSoundboard.rotation.z = 0.22;
    harpGroup.add(harpBase, harpCol, harpNeck, harpSoundboard);
    for (let s = -2; s <= 2; s++) {
      const str = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 1.5, 6)), crystalMat);
      str.position.set(s * 0.08, 0.98, 0);
      harpGroup.add(str);
    }
    this.root.add(harpGroup);
    this._addInteract(harpGroup, pianoInfo);

    // Velvet Settee Lounge in North-East Ballroom
    const settee = new THREE.Group();
    settee.position.set(12.2, FLOOR_Y, -132.2);
    const sSeat = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.6, 0.34, 0.72)), velvetMat);
    sSeat.position.y = 0.34;
    const sBack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.6, 0.68, 0.2)), velvetMat);
    sBack.position.set(0, 0.72, -0.28);
    const sFrame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.68, 0.12, 0.78)), goldMat);
    sFrame.position.y = 0.14;
    settee.add(sSeat, sBack, sFrame);
    this.root.add(settee);
    this._addInteract(sSeat, {
      kind: 'chair',
      label: 'Balo Salonu Koltuğu · Otur',
      action: 'Koltuğa Otur',
      seatPos: { x: 12.2, y: FLOOR_Y + 0.5, z: -132.1, yaw: 0 },
    });

    // Wall Mirrors & Mini Chandelier in Ballroom
    addBox(9.05, FLOOR_Y + 2.4, -129.8, 0.08, 2.4, 1.5, goldMat);
    addBox(9.1, FLOOR_Y + 2.4, -129.8, 0.06, 2.1, 1.25, mirrorMat);
    addBox(9.05, FLOOR_Y + 2.4, -122.8, 0.08, 2.4, 1.5, goldMat);
    addBox(9.1, FLOOR_Y + 2.4, -122.8, 0.06, 2.1, 1.25, mirrorMat);

    this.ballroomChandelierGroup = new THREE.Group();
    this.ballroomChandelierGroup.position.set(11.4, FLOOR_Y + 4.8, -129.6);
    const bRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.72, 0.05, 8, 20)), goldMat);
    bRing.rotation.x = Math.PI / 2;
    const bGem = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.24, 0)), crystalMat);
    bGem.position.y = -0.35;
    this.ballroomChandelierGroup.add(bRing, bGem);
    this.root.add(this.ballroomChandelierGroup);

    // 4C. ROYAL BANQUET DINING HALL (EAST-NORTH WING X: 19.4..24.1, Z: -134.1..-125.6)
    const banquetX = 21.3;
    const banquetZ = -129.8;
    // Long Oak & Gold Banquet Table
    addBox(banquetX, FLOOR_Y + 0.82, banquetZ, 1.35, 0.14, 5.2, warmWoodMat);
    addBox(banquetX, FLOOR_Y + 0.91, banquetZ, 0.88, 0.04, 4.95, whiteGlossMat);
    addBox(banquetX, FLOOR_Y + 0.92, banquetZ, 0.34, 0.045, 4.98, velvetMat);
    for (const tz of [-132.0, -129.8, -127.6]) {
      addBox(banquetX, FLOOR_Y + 0.4, tz, 0.9, 0.78, 0.16, goldMat);
    }

    // Golden Candelabras, Plates, Goblets & Feast Dishes on Banquet Table
    for (const tz of [-131.5, -129.8, -128.1]) {
      const stem = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.05, 0.12, 0.45, 8)), goldMat);
      stem.position.set(banquetX, FLOOR_Y + 1.15, tz);
      const flame = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.08, 8, 6)), crystalMat);
      flame.position.set(banquetX, FLOOR_Y + 1.42, tz);
      this.root.add(stem, flame);
    }
    for (const dz of [-1.8, -0.9, 0, 0.9, 1.8]) {
      for (const side of [-0.42, 0.42]) {
        const plate = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.04, 12)), whiteGlossMat);
        plate.position.set(banquetX + side, FLOOR_Y + 0.94, banquetZ + dz);
        const goblet = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.16, 8)), goldMat);
        goblet.position.set(banquetX + side * 0.65, FLOOR_Y + 1.0, banquetZ + dz + 0.14);
        this.root.add(plate, goblet);
      }
    }
    // Royal Roast & Multi-tier Feast Cake Centerpieces
    const roast = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), darkWoodMat);
    roast.scale.set(1.2, 0.65, 1.4);
    roast.position.set(banquetX, FLOOR_Y + 1.05, -130.65);
    const feastCake1 = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.2, 12)), pastelPinkMat);
    feastCake1.position.set(banquetX, FLOOR_Y + 1.04, -128.95);
    const feastCake2 = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 12)), whiteGlossMat);
    feastCake2.position.set(banquetX, FLOOR_Y + 1.22, -128.95);
    this.root.add(roast, feastCake1, feastCake2);

    // 6 Sittable Crimson Dining Chairs
    for (const cz of [-131.6, -129.8, -128.0]) {
      for (const [cx, yaw] of [
        [20.25, -Math.PI / 2],
        [22.35, Math.PI / 2],
      ]) {
        const chairGroup = new THREE.Group();
        chairGroup.position.set(cx, FLOOR_Y, cz);
        chairGroup.rotation.y = yaw;
        const cSeat = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.52)), velvetMat);
        cSeat.position.y = 0.48;
        const cBack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.52, 0.72, 0.1)), goldMat);
        cBack.position.set(0, 0.86, -0.22);
        const cLegs = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.46)), darkWoodMat);
        cLegs.position.y = 0.22;
        chairGroup.add(cSeat, cBack, cLegs);
        this.root.add(chairGroup);
        this._addInteract(cSeat, {
          kind: 'chair',
          label: 'Şölen Sandalyesi · Otur',
          action: 'Şölen Masasına Otur',
          seatPos: { x: cx, y: FLOOR_Y + 0.52, z: cz, yaw },
        });
      }
    }

    // Royal Buffet Credenza along East Dining Wall
    addBox(23.65, FLOOR_Y + 0.55, -129.8, 0.7, 1.1, 3.2, darkWoodMat);
    addBox(23.65, FLOOR_Y + 1.12, -129.8, 0.74, 0.08, 3.25, goldMat);

    // 4D. GRAND CARPETED STAIRCASE (East-South Wing X: 20.6..23.9, Z: -120.4 -> -125.5, Y: 22.0 -> 28.0)
    const numGrandSteps = 12;
    for (let i = 0; i < numGrandSteps; i++) {
      const t = (i + 1) / numGrandSteps;
      const sy = FLOOR_Y + t * (LOFT_Y - FLOOR_Y);
      const sz = -120.5 - (i / numGrandSteps) * 4.8;
      addBox(22.25, sy - 0.25, sz, 2.9, 0.5, 0.48, whiteGlossMat);
      addBox(22.25, sy + 0.015, sz, 1.9, 0.03, 0.46, velvetMat);
    }
    // Golden Banisters on Staircase
    addBox(20.75, FLOOR_Y + 3.4, -122.9, 0.14, 1.1, 5.2, goldMat).rotation.x = 0.78;
    addBox(23.75, FLOOR_Y + 3.4, -122.9, 0.14, 1.1, 5.2, goldMat).rotation.x = 0.78;

    // =========================================================================
    // 5. 2ND FLOOR DECK (LOFT_Y = 28.0), BALCONY TERRACE & ROOMS
    // =========================================================================
    // 2nd Floor Panels (leaving Stairwell cutout X:20.4..24.1, Z:-125.6..-120.2 AND Secret Shaft X:10..11, Z:-127..-126)
    const addDeckPanel = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material) => {
      const w = x1 - x0;
      const d = z1 - z0;
      addBox((x0 + x1) / 2, LOFT_Y - 0.18, (z0 + z1) / 2, w, 0.36, d, mat);
    };
    // North band behind shaft (Z: -134.2..-127.0, X: 8.8..24.2)
    addDeckPanel(8.8, 24.2, -134.2, -127.0, marbleDeckMat);
    // Mid band around shaft (Z: -127.0..-126.0)
    addDeckPanel(8.8, 10.0, -127.0, -126.0, marbleDeckMat);
    addDeckPanel(11.0, 24.2, -127.0, -126.0, marbleDeckMat);
    // South-West band (X: 8.8..20.5, Z: -126.0..-119.8)
    addDeckPanel(8.8, 20.5, -126.0, -119.8, marbleDeckMat);
    // South-East beside stair (X: 20.5..24.2, Z: -126.0..-125.6)
    addDeckPanel(20.5, 24.2, -126.0, -125.6, marbleDeckMat);

    // Safety Railings around Grand Staircase Opening on 2nd Floor
    addBox(20.45, LOFT_Y + 0.55, -122.9, 0.14, 1.1, 5.4, goldMat);
    addBox(22.25, LOFT_Y + 0.55, -120.25, 3.6, 1.1, 0.14, goldMat);

    // 2nd Floor Partition Walls (LOFT_Y = 28.0 -> 33.4, height = 5.4)
    // E-W Divider at Z = -127.1 (separating 2 Princess Bedrooms North from Library & Hall South)
    // Archway 1 (West Bedroom): X = 12.1..13.9, Archway 2 (East Bedroom): X = 16.6..18.4
    addPartitionWallZ(-127.1, LOFT_Y, 5.3, 8.9, 12.1);
    addArchHeaderX(-127.1, LOFT_Y, 12.1, 13.9, 3.1, 5.3);
    addPartitionWallZ(-127.1, LOFT_Y, 5.3, 13.9, 16.6);
    addArchHeaderX(-127.1, LOFT_Y, 16.6, 18.4, 3.1, 5.3);
    addPartitionWallZ(-127.1, LOFT_Y, 5.3, 18.4, 24.1);

    // N-S Divider between the 2 Princess Bedrooms at X = 15.2 (Z: -134.1..-127.1), archway Z: -131.6..-129.8
    addPartitionWallX(15.2, LOFT_Y, 5.3, -134.1, -131.6);
    addArchHeaderZ(15.2, LOFT_Y, -131.6, -129.8, 3.1, 5.3);
    addPartitionWallX(15.2, LOFT_Y, 5.3, -129.8, -127.1);

    // N-S Divider between Sihirli Kütüphane & Upper Landing at X = 15.0 (Z: -127.1..-119.9), archway Z: -124.2..-121.6
    addPartitionWallX(15.0, LOFT_Y, 5.3, -127.1, -124.2);
    addArchHeaderZ(15.0, LOFT_Y, -124.2, -121.6, 3.1, 5.3);
    addPartitionWallX(15.0, LOFT_Y, 5.3, -121.6, -119.9);

    // 5A. 1. PRENSES YATAK ODASI — PEMBE RÜYA (NW 2nd Floor X: 8.9..15.0, Z: -134.1..-127.2)
    this._buildPrincessBedroom({
      bedX: 11.4,
      bedZ: -132.1,
      vanityX: 13.9,
      vanityZ: -132.4,
      wardrobeX: 9.6,
      wardrobeZ: -129.2,
      bedKind: 'bed',
      quiltMat: pastelPinkMat,
      accentMat: softRoseMat,
      tulleMat: tullePinkMat,
      goldMat,
      whiteGlossMat,
      mirrorMat,
      velvetMat,
    });

    // 5B. 2. PRENSES YATAK ODASI — LAVANTA YILDIZ (NE 2nd Floor X: 15.4..24.0, Z: -134.1..-127.2)
    this._buildPrincessBedroom({
      bedX: 19.6,
      bedZ: -132.1,
      vanityX: 16.5,
      vanityZ: -132.5,
      wardrobeX: 23.1,
      wardrobeZ: -129.6,
      bedKind: 'bed2',
      quiltMat: lavenderMat,
      accentMat: deepLavenderMat,
      tulleMat: tulleLavMat,
      goldMat,
      whiteGlossMat,
      mirrorMat,
      velvetMat,
    });

    // Princess Writing Desk in NE Bedroom (X = 22.3, Z = -132.6)
    addBox(22.3, LOFT_Y + 0.76, -132.6, 1.3, 0.1, 0.72, whiteGlossMat);
    addBox(21.75, LOFT_Y + 0.36, -132.6, 0.12, 0.72, 0.62, goldMat);
    addBox(22.85, LOFT_Y + 0.36, -132.6, 0.12, 0.72, 0.62, goldMat);
    const diary = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.36, 0.06, 0.28)), deepLavenderMat);
    diary.position.set(22.3, LOFT_Y + 0.84, -132.6);
    this.root.add(diary);

    // 5C. SİHİRLİ KÜTÜPHANE (SW 2nd Floor X: 8.9..14.8, Z: -127.0..-119.9)
    // Note: Secret shaft is at X: 10..11, Z: -127..-126, covered on South Z = -125.95 by SecretWorldSystem's Sliding Bookcase!
    // Flanking magical bookcases along West & North Library walls
    const buildLibraryBookcase = (bx: number, bz: number, rotY: number) => {
      const bg = new THREE.Group();
      bg.position.set(bx, LOFT_Y, bz);
      bg.rotation.y = rotY;
      const frame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.7, 2.8, 0.45)), darkWoodMat);
      frame.position.y = 1.4;
      const trim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.76, 0.14, 0.5)), goldMat);
      trim.position.y = 2.84;
      bg.add(frame, trim);
      const bookColors = [0xef4444, 0x3b82f6, 0xa855f7, 0x10b981, 0xf59e0b, 0xec4899];
      for (let row = 0; row < 4; row++) {
        for (let col = -3; col <= 3; col++) {
          const bMat = this._trackMat(
            new THREE.MeshStandardMaterial({
              color: bookColors[(row * 3 + col + 9) % bookColors.length],
              roughness: 0.6,
            })
          );
          const book = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.18, 0.44, 0.32)), bMat);
          book.position.set(col * 0.21, 0.42 + row * 0.62, 0.1);
          bg.add(book);
        }
      }
      this.root.add(bg);
    };
    buildLibraryBookcase(9.15, -123.6, Math.PI / 2);
    buildLibraryBookcase(9.15, -121.4, Math.PI / 2);
    buildLibraryBookcase(12.6, -126.75, 0);

    // Magical Arcane Lectern with Floating Glowing Spellbook & Crystal Orb (X = 12.2, Z = -122.8)
    const lectern = new THREE.Group();
    lectern.position.set(12.2, LOFT_Y, -122.8);
    const lPedestal = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 1.05, 10)), goldMat);
    lPedestal.position.y = 0.52;
    lectern.add(lPedestal);
    this.magicOrb = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.26, 1)), magicOrbMat);
    this.magicOrb.position.set(0, 1.55, 0);
    lectern.add(this.magicOrb);
    this.floatingBook = new THREE.Group();
    this.floatingBook.position.set(0, 1.18, 0);
    const pageL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.32, 0.04, 0.4)), whiteGlossMat);
    pageL.position.x = -0.15;
    pageL.rotation.z = 0.25;
    const pageR = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.32, 0.04, 0.4)), whiteGlossMat);
    pageR.position.x = 0.15;
    pageR.rotation.z = -0.25;
    this.floatingBook.add(pageL, pageR);
    lectern.add(this.floatingBook);
    this.root.add(lectern);
    this._addInteract(this.magicOrb, this.getInteractTargetInfo('spellbook'));
    this._addInteract(pageL, this.getInteractTargetInfo('spellbook'));
    this._addInteract(pageR, this.getInteractTargetInfo('spellbook'));

    // Reading Armchair & Lantern Table in Library (X = 11.8, Z = -121.0)
    const rTable = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.45, 0.35, 0.65, 12)), darkWoodMat);
    rTable.position.set(13.2, LOFT_Y + 0.33, -120.8);
    const rLamp = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), crystalMat);
    rLamp.position.set(13.2, LOFT_Y + 0.78, -120.8);
    this.root.add(rTable, rLamp);

    this.upperLight = new THREE.PointLight(0xfde68a, 1.15, 22, 1.6);
    this.upperLight.position.set(16.0, LOFT_Y + 3.8, -126.5);
    this.root.add(this.upperLight);

    // 5D. ROYAL BALCONY TERRACE (X: 14.2..18.8, Z: -119.5..-116.2, LOFT_Y = 28.0)
    addBox(16.5, LOFT_Y - 0.18, -117.85, 4.6, 0.36, 3.3, marbleDeckMat);
    // Support marble-gold pillars under balcony corners (X = 14.5 & 18.5, Z = -116.5)
    for (const px of [14.5, 18.5]) {
      const pCol = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 5.8, 12)), whiteGlossMat);
      pCol.position.set(px, FLOOR_Y + 2.9, -116.5);
      const pCap = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.54, 0.28, 0.54)), goldMat);
      pCap.position.set(px, LOFT_Y - 0.2, -116.5);
      this.root.add(pCol, pCap);
    }
    // Balcony Balustrade Railings
    addBox(16.5, LOFT_Y + 0.52, -116.25, 4.6, 1.0, 0.18, whiteGlossMat);
    addBox(16.5, LOFT_Y + 1.06, -116.25, 4.7, 0.12, 0.24, goldMat);
    addBox(14.28, LOFT_Y + 0.52, -117.85, 0.18, 1.0, 3.3, whiteGlossMat);
    addBox(14.28, LOFT_Y + 1.06, -117.85, 0.24, 0.12, 3.35, goldMat);
    addBox(18.72, LOFT_Y + 0.52, -117.85, 0.18, 1.0, 3.3, whiteGlossMat);
    addBox(18.72, LOFT_Y + 1.06, -117.85, 0.24, 0.12, 3.35, goldMat);

    // Balcony Tea Table, 2 Chairs & Rose Planters
    const bTable = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.48, 0.22, 0.68, 14)), goldMat);
    bTable.position.set(16.5, LOFT_Y + 0.34, -117.5);
    const bTeaTop = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 14)), whiteGlossMat);
    bTeaTop.position.set(16.5, LOFT_Y + 0.7, -117.5);
    const teaPot = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), softRoseMat);
    teaPot.position.set(16.5, LOFT_Y + 0.82, -117.5);
    this.root.add(bTable, bTeaTop, teaPot);

    for (const [cx, yaw] of [
      [15.65, -Math.PI / 2],
      [17.35, Math.PI / 2],
    ]) {
      const bcSeat = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 10)), pastelPinkMat);
      bcSeat.position.set(cx, LOFT_Y + 0.45, -117.5);
      const bcLeg = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.42, 8)), goldMat);
      bcLeg.position.set(cx, LOFT_Y + 0.21, -117.5);
      this.root.add(bcSeat, bcLeg);
      this._addInteract(bcSeat, {
        kind: 'chair',
        label: 'Balkon Terası · Çay Masasına Otur',
        action: 'Balkonda Otur',
        seatPos: { x: cx, y: LOFT_Y + 0.48, z: -117.5, yaw },
      });
    }
    for (const fx of [14.7, 18.3]) {
      const fBox = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.65, 0.36, 0.45)), pastelPinkMat);
      fBox.position.set(fx, LOFT_Y + 0.2, -116.65);
      const fBloom = new THREE.Mesh(this._trackGeo(new THREE.DodecahedronGeometry(0.24, 0)), softRoseMat);
      fBloom.position.set(fx, LOFT_Y + 0.5, -116.65);
      this.root.add(fBox, fBloom);
    }
  }

  private _buildPrincessBedroom(opts: {
    bedX: number;
    bedZ: number;
    vanityX: number;
    vanityZ: number;
    wardrobeX: number;
    wardrobeZ: number;
    bedKind: 'bed' | 'bed2';
    quiltMat: THREE.Material;
    accentMat: THREE.Material;
    tulleMat: THREE.Material;
    goldMat: THREE.Material;
    whiteGlossMat: THREE.Material;
    mirrorMat: THREE.Material;
    velvetMat: THREE.Material;
  }): void {
    // Heart/Star Rug under bed
    const rug = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(1.45, 1.45, 0.03, 20)), opts.accentMat);
    rug.position.set(opts.bedX, LOFT_Y + 0.02, opts.bedZ + 0.4);
    this.root.add(rug);

    // Canopy Princess Bed with sheer tulle drapes
    const bedGroup = new THREE.Group();
    bedGroup.position.set(opts.bedX, LOFT_Y, opts.bedZ);
    const mattress = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.85, 0.42, 2.4)), opts.whiteGlossMat);
    mattress.position.y = 0.42;
    const quilt = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.92, 0.22, 1.7)), opts.quiltMat);
    quilt.position.set(0, 0.56, 0.34);
    const pillow = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.25, 0.18, 0.46)), opts.accentMat);
    pillow.position.set(0, 0.68, -0.84);
    bedGroup.add(mattress, quilt, pillow);

    for (const [px, pz] of [
      [-0.9, -1.16],
      [0.9, -1.16],
      [-0.9, 1.16],
      [0.9, 1.16],
    ]) {
      const post = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 2.35, 10)), opts.goldMat);
      post.position.set(px, 1.18, pz);
      bedGroup.add(post);
      // Corner sheer tulle curtain drape
      const drape = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 2.05, 8, 1, true)), opts.tulleMat);
      drape.position.set(px * 0.94, 1.25, pz * 0.94);
      bedGroup.add(drape);
    }
    const canopyRoof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.0, 0.15, 2.5)), opts.accentMat);
    canopyRoof.position.y = 2.36;
    const canopyCrown = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(0.34, 0.44, 8)), opts.goldMat);
    canopyCrown.position.y = 2.65;
    bedGroup.add(canopyRoof, canopyCrown);
    this.root.add(bedGroup);
    const bedInfo = this.getInteractTargetInfo(opts.bedKind);
    this._addInteract(quilt, bedInfo);
    this._addInteract(mattress, bedInfo);

    // Vanity Table & Mirror
    const vanity = new THREE.Group();
    vanity.position.set(opts.vanityX, LOFT_Y, opts.vanityZ);
    const vDesk = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.4, 0.76, 0.64)), opts.whiteGlossMat);
    vDesk.position.y = 0.38;
    const vMirrorFrame = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.5, 0.065, 8, 22)), opts.goldMat);
    vMirrorFrame.position.set(0, 1.32, -0.2);
    const vMirrorGlass = new THREE.Mesh(this._trackGeo(new THREE.CircleGeometry(0.45, 20)), opts.mirrorMat);
    vMirrorGlass.position.set(0, 1.32, -0.18);
    const vStool = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.26, 0.22, 0.48, 12)), opts.quiltMat);
    vStool.position.set(0, 0.24, 0.64);
    vanity.add(vDesk, vMirrorFrame, vMirrorGlass, vStool);
    this.root.add(vanity);
    this._addInteract(vStool, {
      kind: 'chair',
      label: 'Makyaj Masası · Otur',
      action: 'Makyaj Taburesine Otur',
      seatPos: { x: opts.vanityX, y: LOFT_Y + 0.48, z: opts.vanityZ + 0.64, yaw: 0 },
    });

    // Princess Wardrobe (Dolap)
    const wardrobe = new THREE.Group();
    wardrobe.position.set(opts.wardrobeX, LOFT_Y, opts.wardrobeZ);
    const wBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.75, 2.35, 1.45)), opts.whiteGlossMat);
    wBody.position.y = 1.18;
    const wTrim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.8, 0.16, 1.52)), opts.goldMat);
    wTrim.position.y = 2.38;
    const wDoors = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.78, 2.05, 1.25)), opts.quiltMat);
    wDoors.position.y = 1.16;
    wardrobe.add(wBody, wTrim, wDoors);
    this.root.add(wardrobe);
  }

  private _buildClimbableTowers(
    creamWallMat: THREE.Material,
    pastelPinkMat: THREE.Material,
    softRoseMat: THREE.Material,
    goldMat: THREE.Material,
    brassMat: THREE.Material,
    turquoiseSpireMat: THREE.Material,
    purpleSpireMat: THREE.Material,
    darkWoodMat: THREE.Material,
    crystalMat: THREE.Material
  ): void {
    const outerR = 2.35;
    const innerR = 1.95;
    const segCount = 16;
    const towerHeight = TOWER_DECK_Y - FLOOR_Y; // 13.6m (22.0 -> 35.6)

    for (const tw of TOWER_DEFS) {
      // Hollow Cylindrical Shell built from radial wall segments, leaving arched doorways at Ground & 2nd Floor
      for (let s = 0; s < segCount; s++) {
        const segAngle = (s / segCount) * Math.PI * 2;
        const diffInward = Math.abs(normalizeAngle(segAngle - tw.inwardAngle));
        const isDoorArc = diffInward < 0.62;
        const segArc = (Math.PI * 2) / segCount;
        const segWidth = 2 * outerR * Math.sin(segArc / 2) + 0.12;
        const wallThick = outerR - innerR;
        const midR = (outerR + innerR) / 2;
        const wx = tw.x + Math.cos(segAngle) * midR;
        const wz = tw.z + Math.sin(segAngle) * midR;

        const addSegPiece = (y0: number, y1: number, mat: THREE.Material) => {
          const h = y1 - y0;
          if (h <= 0.05) return;
          const m = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(wallThick, h, segWidth)), mat);
          m.position.set(wx, y0 + h / 2, wz);
          m.rotation.y = -segAngle;
          m.castShadow = true;
          m.receiveShadow = true;
          this.root.add(m);
        };

        if (isDoorArc) {
          // Ground floor doorway open: 22.0 -> 25.4; wall 25.4 -> 28.0; 2nd floor doorway open: 28.0 -> 31.4; wall 31.4 -> 35.6
          addSegPiece(FLOOR_Y + 3.4, LOFT_Y, pastelPinkMat);
          addSegPiece(LOFT_Y + 3.4, TOWER_DECK_Y, creamWallMat);
        } else {
          // Base plinth + main cream wall with stained slit at 30..31.5
          addSegPiece(FLOOR_Y, FLOOR_Y + 1.4, pastelPinkMat);
          addSegPiece(FLOOR_Y + 1.4, TOWER_DECK_Y, creamWallMat);
        }
      }

      // Central Golden Pole inside Tower
      const centerPole = new THREE.Mesh(
        this._trackGeo(new THREE.CylinderGeometry(0.22, 0.26, towerHeight + 0.4, 12)),
        goldMat
      );
      centerPole.position.set(tw.x, FLOOR_Y + towerHeight / 2, tw.z);
      this.root.add(centerPole);

      // 28-Step Spiral Staircase (Y = 22.0 -> 35.6)
      const stepCount = 28;
      const startAngle = tw.inwardAngle + 0.45;
      const totalSweep = Math.PI * 4; // 2 full turns
      for (let i = 0; i < stepCount; i++) {
        const frac = (i + 1) / stepCount;
        const stepY = FLOOR_Y + frac * (TOWER_DECK_Y - FLOOR_Y);
        const angle = startAngle + frac * totalSweep;
        const stepGroup = new THREE.Group();
        stepGroup.position.set(tw.x, stepY - 0.12, tw.z);
        stepGroup.rotation.y = -angle;
        const tread = new THREE.Mesh(
          this._trackGeo(new THREE.BoxGeometry(1.62, 0.24, 0.68)),
          i % 2 === 0 ? pastelPinkMat : creamWallMat
        );
        tread.position.set(1.06, 0, 0);
        tread.castShadow = true;
        tread.receiveShadow = true;
        const trim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.64, 0.06, 0.7)), goldMat);
        trim.position.set(1.06, 0.11, 0);
        stepGroup.add(tread, trim);
        this.root.add(stepGroup);

        this.spiralSteps.push({
          towerX: tw.x,
          towerZ: tw.z,
          angle: normalizeAngle(angle),
          halfSweep: 0.42,
          topY: stepY,
        });
      }

      // Tower Top Open-Air Observation Deck (Y = 35.6) with Spiral Exit Cutout
      // Built as 12 radial wedge sectors; leave 2 sectors open right where top spiral steps arrive!
      const topStepEndAngle = normalizeAngle(startAngle + totalSweep);
      const deckR = 2.45;
      const sectorCount = 12;
      for (let i = 0; i < sectorCount; i++) {
        const ang = (i / sectorCount) * Math.PI * 2;
        const diffFromExit = Math.abs(normalizeAngle(ang - (topStepEndAngle - 0.28)));
        if (diffFromExit < 0.56) continue; // Staircase arrival opening
        const sectorW = (2 * Math.PI * 1.35) / sectorCount + 0.16;
        const secMesh = new THREE.Mesh(
          this._trackGeo(new THREE.BoxGeometry(deckR - 0.22, 0.34, sectorW)),
          i % 2 === 0 ? creamWallMat : pastelPinkMat
        );
        const rMid = (deckR + 0.24) / 2;
        secMesh.position.set(tw.x + Math.cos(ang) * rMid, TOWER_DECK_Y - 0.17, tw.z + Math.sin(ang) * rMid);
        secMesh.rotation.y = -ang;
        secMesh.receiveShadow = true;
        this.root.add(secMesh);
      }

      // Tower Deck Parapet Railing + 6 Pillars Supporting Elevated Cone Roof
      const parapetRing = new THREE.Mesh(
        this._trackGeo(new THREE.TorusGeometry(deckR - 0.12, 0.12, 8, 24)),
        goldMat
      );
      parapetRing.rotation.x = Math.PI / 2;
      parapetRing.position.set(tw.x, TOWER_DECK_Y + 0.92, tw.z);
      this.root.add(parapetRing);

      for (let p = 0; p < 6; p++) {
        const pang = (p / 6) * Math.PI * 2;
        const px = tw.x + Math.cos(pang) * (deckR - 0.18);
        const pz = tw.z + Math.sin(pang) * (deckR - 0.18);
        const post = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 8)), pastelPinkMat);
        post.position.set(px, TOWER_DECK_Y + 1.55, pz);
        this.root.add(post);
      }

      // Elevated Cone Spire & Golden Flag
      const spireMat = tw.spireIsTurquoise ? turquoiseSpireMat : purpleSpireMat;
      const eaveCollar = new THREE.Mesh(
        this._trackGeo(new THREE.CylinderGeometry(2.55, 2.4, 0.45, 20)),
        pastelPinkMat
      );
      eaveCollar.position.set(tw.x, TOWER_DECK_Y + 3.25, tw.z);
      const cone = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(2.72, 5.4, 20)), spireMat);
      cone.position.set(tw.x, TOWER_DECK_Y + 6.15, tw.z);
      cone.castShadow = true;
      const finial = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), goldMat);
      finial.position.set(tw.x, TOWER_DECK_Y + 8.9, tw.z);
      this.root.add(eaveCollar, cone, finial);
      this._addGoldenFlag(tw.x, TOWER_DECK_Y + 8.95, tw.z, goldMat, softRoseMat);

      // OUTWARD OBSERVATION TELESCOPE (Dürbün) ON TOWER DECK
      const teleX = tw.x + Math.cos(tw.outwardAngle) * 1.45;
      const teleZ = tw.z + Math.sin(tw.outwardAngle) * 1.45;
      const teleGroup = new THREE.Group();
      teleGroup.position.set(teleX, TOWER_DECK_Y, teleZ);
      // Orient +Z along outwardAngle: in Three.js, rotation.y = -outwardAngle + PI/2 aligns +Z with (cos, sin)
      const teleYawWorld = Math.atan2(-Math.cos(tw.outwardAngle), -Math.sin(tw.outwardAngle));
      teleGroup.rotation.y = teleYawWorld;

      const tripod = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.08, 0.34, 1.08, 8)), brassMat);
      tripod.position.y = 0.54;
      const tube = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.92, 12)), goldMat);
      tube.rotation.x = Math.PI / 2 - 0.14;
      tube.position.set(0, 1.18, -0.08);
      const lens = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.08, 12)), crystalMat);
      lens.rotation.x = Math.PI / 2 - 0.14;
      lens.position.set(0, 1.24, -0.52);
      teleGroup.add(tripod, tube, lens);
      this.root.add(teleGroup);

      this._addInteract(tube, {
        kind: 'telescope',
        label: `${tw.name} Dürbünü · Manzara İzle`,
        action: 'Dürbünden Bak',
        telescopeView: {
          x: teleX,
          y: TOWER_DECK_Y + 1.35,
          z: teleZ,
          yaw: teleYawWorld,
          pitch: -0.14,
          title: tw.landmarkLabel,
        },
      });
      this._addInteract(tripod, {
        kind: 'telescope',
        label: `${tw.name} Dürbünü · Manzara İzle`,
        action: 'Dürbünden Bak',
        telescopeView: {
          x: teleX,
          y: TOWER_DECK_Y + 1.35,
          z: teleZ,
          yaw: teleYawWorld,
          pitch: -0.14,
          title: tw.landmarkLabel,
        },
      });

      // ROYAL TOWER CHEST ON TOWER DECK (90 deg from telescope)
      const chestAng = tw.outwardAngle + Math.PI * 0.52;
      const chestX = tw.x + Math.cos(chestAng) * 1.35;
      const chestZ = tw.z + Math.sin(chestAng) * 1.35;
      const chestGroup = new THREE.Group();
      chestGroup.position.set(chestX, TOWER_DECK_Y, chestZ);
      chestGroup.rotation.y = Math.atan2(-Math.cos(chestAng), -Math.sin(chestAng));
      const cBox = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.76, 0.56, 0.54)), darkWoodMat);
      cBox.position.y = 0.28;
      const cBand = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.8, 0.12, 0.58)), goldMat);
      cBand.position.y = 0.44;
      const cLock = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.14, 0.18, 0.08)), crystalMat);
      cLock.position.set(0, 0.4, 0.29);
      chestGroup.add(cBox, cBand, cLock);
      this.root.add(chestGroup);

      const chestInfo: PalaceInteractTarget = {
        kind: 'tower_chest',
        label: `${tw.name} Kraliyet Sandığı · Aç`,
        action: 'Kule Sandığını Aç',
        chestCoord: { x: Math.round(chestX), y: 36, z: Math.round(chestZ) },
        effectPos: { x: chestX, y: TOWER_DECK_Y + 0.5, z: chestZ },
      };
      this._addInteract(cBox, chestInfo);
      this._addInteract(cBand, chestInfo);
    }
  }

  private _addGoldenFlag(x: number, y: number, z: number, poleMat: THREE.Material, trimMat: THREE.Material): void {
    const pole = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.85, 8)), poleMat);
    pole.position.set(x, y + 0.9, z);
    this.root.add(pole);

    const flagGeo = this._trackGeo(new THREE.PlaneGeometry(1.45, 0.62, 6, 2));
    flagGeo.translate(0.72, 0, 0);
    const flagMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        side: THREE.DoubleSide,
      })
    );
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(x, y + 1.48, z);
    this.root.add(flagMesh);
    this.flags.push(flagMesh);

    const pennantTip = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.09, 8, 6)), trimMat);
    pennantTip.position.set(x, y + 1.85, z);
    this.root.add(pennantTip);
  }

  public toggleDoors(): boolean {
    this.doorsOpen = !this.doorsOpen;
    return this.doorsOpen;
  }

  public getInteractTargetInfo(kind: PalaceInteractKind): PalaceInteractTarget {
    if (kind === 'door') {
      return {
        kind: 'door',
        label: this.doorsOpen ? 'Saray Kapısı · Kapat' : 'Saray Kapısı · Aç',
        action: this.doorsOpen ? 'Kapıyı Kapat' : 'Saray Kapısını Aç',
        effectPos: { x: PALACE_CENTER_X, y: FLOOR_Y + 2.0, z: PALACE_MAX_Z },
      };
    }
    if (kind === 'piano') {
      return {
        kind: 'piano',
        label: 'Balo Salonu · Kuyruklu Piyano',
        action: 'Piyano Çal',
        effectPos: { x: 11.4, y: FLOOR_Y + 1.2, z: -122.6 },
      };
    }
    if (kind === 'throne1') {
      return {
        kind: 'throne1',
        label: 'Kraliçe Tahtı · Otur',
        action: 'Tahta Otur',
        seatPos: { x: 15.2, y: FLOOR_Y + 0.55, z: -132.15, yaw: Math.PI },
      };
    }
    if (kind === 'throne2') {
      return {
        kind: 'throne2',
        label: 'Kraliyet Tahtı · Otur',
        action: 'Tahta Otur',
        seatPos: { x: 17.8, y: FLOOR_Y + 0.55, z: -132.15, yaw: Math.PI },
      };
    }
    if (kind === 'bed2') {
      return {
        kind: 'bed2',
        label: 'Lavanta Prenses Yatağı · Dinlen',
        action: 'Yatakta Dinlen',
        seatPos: { x: 19.6, y: LOFT_Y + 0.65, z: -132.1, yaw: Math.PI },
      };
    }
    if (kind === 'spellbook') {
      return {
        kind: 'spellbook',
        label: 'Sihirli Büyü Kitabı & Küre',
        action: 'Büyü Kitabını Oku',
        effectPos: { x: 12.2, y: LOFT_Y + 1.4, z: -122.8 },
      };
    }
    return {
      kind: 'bed',
      label: 'Pembe Prenses Yatağı · Dinlen',
      action: 'Yatakta Dinlen',
      seatPos: { x: 11.4, y: LOFT_Y + 0.65, z: -132.1, yaw: Math.PI },
    };
  }

  public raycastInteract(raycaster: THREE.Raycaster, maxDist = 6.5): PalaceInteractTarget | null {
    const objs = this.interactRecords.map((i) => i.mesh);
    const hits = raycaster.intersectObjects(objs, false);
    if (hits.length === 0 || hits[0].distance > maxDist) return null;
    const found = this.interactRecords.find((item) => item.mesh === hits[0].object);
    if (!found) return null;
    if (found.kind === 'door') return this.getInteractTargetInfo('door');
    return found.target;
  }

  public findNearestInteract(pos: THREE.Vector3): PalaceInteractTarget | null {
    if (Math.hypot(pos.x - PALACE_CENTER_X, pos.z - PALACE_MAX_Z) <= 3.6 && Math.abs(pos.y - FLOOR_Y) < 2.2) {
      return this.getInteractTargetInfo('door');
    }
    let best: PalaceInteractTarget | null = null;
    let bestDist = 2.8;
    for (const rec of this.interactRecords) {
      const t = rec.target;
      const refPos = t.seatPos ?? t.telescopeView ?? t.effectPos ?? t.chestCoord;
      if (!refPos) continue;
      if (Math.abs(pos.y - (t.chestCoord ? TOWER_DECK_Y : refPos.y)) > 2.2) continue;
      const d = Math.hypot(pos.x - refPos.x, pos.z - refPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = rec.kind === 'door' ? this.getInteractTargetInfo('door') : t;
      }
    }
    return best;
  }

  /**
   * Returns exact walkable elevation Y for the 2nd floor, Balcony Terrace,
   * Grand Staircase, all 4 Tower Spiral Staircases, and all 4 Tower Observation Decks.
   */
  public getFloorSupportY(x: number, y: number, z: number): number | null {
    if (x < PALACE_MIN_X - 3.5 || x > PALACE_MAX_X + 3.5 || z < PALACE_MIN_Z - 3.5 || z > PALACE_MAX_Z + 4.5) {
      return null;
    }

    let bestY: number | null = null;
    const consider = (candY: number) => {
      if (candY <= y + 0.72 && (bestY === null || candY > bestY)) {
        bestY = candY;
      }
    };

    // 1. Tower Observation Decks (Y = 35.6) & Spiral Staircases (22.0 -> 35.6)
    for (const tw of TOWER_DEFS) {
      const dx = x - tw.x;
      const dz = z - tw.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 2.55) {
        if (y >= TOWER_DECK_Y - 0.85) {
          // Check if over the staircase entry cutout
          const ang = normalizeAngle(Math.atan2(dz, dx));
          const topStepEndAngle = normalizeAngle(tw.inwardAngle + 0.45 + Math.PI * 4);
          const diffExit = Math.abs(normalizeAngle(ang - (topStepEndAngle - 0.28)));
          if (diffExit >= 0.5 || dist < 0.3) {
            consider(TOWER_DECK_Y);
          }
        }
        // Spiral treads (radius 0.24..1.95)
        if (dist >= 0.2 && dist <= 1.98) {
          const ang = normalizeAngle(Math.atan2(dz, dx));
          for (const st of this.spiralSteps) {
            if (st.towerX !== tw.x || st.towerZ !== tw.z) continue;
            if (Math.abs(normalizeAngle(ang - st.angle)) <= st.halfSweep) {
              consider(st.topY);
            }
          }
        }
      }
    }

    // 2. Grand Staircase (X: 20.6..23.9, Z: -125.6..-120.2)
    if (x >= 20.55 && x <= 23.95 && z >= -125.6 && z <= -120.2) {
      const frac = Math.max(0, Math.min(1, (-120.3 - z) / 5.0));
      const stairY = FLOOR_Y + frac * (LOFT_Y - FLOOR_Y);
      consider(stairY);
    }

    // 3. 2nd Floor Deck (X: 8.8..24.2, Z: -134.2..-119.8) excluding stair opening & secret shaft
    if (x >= 8.8 && x <= 24.2 && z >= -134.2 && z <= -119.8) {
      const inStairOpening = x >= 20.4 && x <= 24.1 && z >= -125.6 && z <= -120.2;
      const inSecretShaft =
        x >= SECRET_SHAFT_MIN_X &&
        x <= SECRET_SHAFT_MAX_X &&
        z >= SECRET_SHAFT_MIN_Z &&
        z <= SECRET_SHAFT_MAX_Z;
      if (!inStairOpening && !inSecretShaft) {
        consider(LOFT_Y);
      }
    }

    // 4. Royal Balcony Terrace (X: 14.2..18.8, Z: -119.8..-116.2)
    if (x >= 14.2 && x <= 18.8 && z >= -119.8 && z <= -116.2) {
      consider(LOFT_Y);
    }

    return bestY;
  }

  /**
   * Solid wall, closed-door, interior partition, balcony railing & hollow tower collision.
   */
  public resolvePlayerCollision(pos: THREE.Vector3, radius: number, velY?: { y: number }): void {
    if (
      pos.x < PALACE_MIN_X - 3.5 ||
      pos.x > PALACE_MAX_X + 3.5 ||
      pos.z < PALACE_MIN_Z - 3.5 ||
      pos.z > PALACE_MAX_Z + 4.5 ||
      pos.y < FLOOR_Y - 1 ||
      pos.y > TOWER_DECK_Y + 4
    ) {
      return;
    }

    const pushWallZ = (wallZ: number, halfThick: number, minX: number, maxX: number) => {
      if (pos.x + radius <= minX || pos.x - radius >= maxX) return;
      const dist = pos.z - wallZ;
      const minGap = halfThick + radius;
      if (Math.abs(dist) < minGap) {
        pos.z = wallZ + (dist >= 0 ? minGap : -minGap);
      }
    };

    const pushWallX = (wallX: number, halfThick: number, minZ: number, maxZ: number) => {
      if (pos.z + radius <= minZ || pos.z - radius >= maxZ) return;
      const dist = pos.x - wallX;
      const minGap = halfThick + radius;
      if (Math.abs(dist) < minGap) {
        pos.x = wallX + (dist >= 0 ? minGap : -minGap);
      }
    };

    // 2nd Floor Underside Headroom Clamp (when on Ground Floor beneath deck)
    if (pos.y < LOFT_Y - 0.5 && pos.x >= 8.8 && pos.x <= 24.2 && pos.z >= -134.2 && pos.z <= -119.8) {
      const inStairOpening = pos.x >= 20.4 && pos.x <= 24.1 && pos.z >= -125.6 && pos.z <= -120.2;
      const inShaft =
        pos.x >= SECRET_SHAFT_MIN_X &&
        pos.x <= SECRET_SHAFT_MAX_X &&
        pos.z >= SECRET_SHAFT_MIN_Z &&
        pos.z <= SECRET_SHAFT_MAX_Z;
      if (!inStairOpening && !inShaft && pos.y + 1.75 > LOFT_Y - 0.36) {
        pos.y = LOFT_Y - 0.36 - 1.75;
        if (velY && velY.y > 0) velY.y = 0;
      }
    }

    // Hollow Corner Tower Collisions (allow doorway entry on Ground & 2nd floor, keep safe on top deck)
    for (const tw of TOWER_DEFS) {
      const dx = pos.x - tw.x;
      const dz = pos.z - tw.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.75) {
        const ang = Math.atan2(dz, dx);
        if (pos.y >= TOWER_DECK_Y - 0.4) {
          // Keep player inside top observation deck parapet (R <= 2.1)
          const maxR = 2.15 - radius;
          if (dist > maxR && dist > 0.001) {
            pos.x = tw.x + (dx / dist) * maxR;
            pos.z = tw.z + (dz / dist) * maxR;
          }
          // Central pole
          if (dist < 0.24 + radius && dist > 0.001) {
            pos.x = tw.x + (dx / dist) * (0.24 + radius);
            pos.z = tw.z + (dz / dist) * (0.24 + radius);
          }
        } else {
          // Central pole inside tower
          if (dist < 0.22 + radius && dist > 0.001) {
            pos.x = tw.x + (dx / dist) * (0.22 + radius);
            pos.z = tw.z + (dz / dist) * (0.22 + radius);
          }
          const inDoorArc = Math.abs(normalizeAngle(ang - tw.inwardAngle)) < 0.56;
          const atGroundDoor = pos.y >= FLOOR_Y - 0.2 && pos.y < FLOOR_Y + 2.5;
          const atUpperDoor = pos.y >= LOFT_Y - 0.2 && pos.y < LOFT_Y + 2.5;
          const doorwayOpen = inDoorArc && (atGroundDoor || atUpperDoor);
          if (!doorwayOpen) {
            // Cylindrical shell wall occupies r = 1.95..2.35
            if (dist < 2.15 && dist > 1.95 - radius) {
              const targetR = 1.92 - radius;
              pos.x = tw.x + (dx / dist) * targetR;
              pos.z = tw.z + (dz / dist) * targetR;
            } else if (dist >= 2.15 && dist < 2.38 + radius) {
              const targetR = 2.4 + radius;
              pos.x = tw.x + (dx / dist) * targetR;
              pos.z = tw.z + (dz / dist) * targetR;
            }
          }
        }
      }
    }

    // Exterior Palace Perimeter Walls (Y < 33.4, skip corner tower doorway sectors)
    if (pos.y < FLOOR_Y + 11.4) {
      const inTowerZone = TOWER_DEFS.some((tw) => Math.hypot(pos.x - tw.x, pos.z - tw.z) < 2.3);
      if (!inTowerZone) {
        pushWallZ(PALACE_MIN_Z + 0.25, 0.38, PALACE_MIN_X, PALACE_MAX_X);
        pushWallX(PALACE_MIN_X + 0.25, 0.38, PALACE_MIN_Z, PALACE_MAX_Z);
        pushWallX(PALACE_MAX_X - 0.25, 0.38, PALACE_MIN_Z, PALACE_MAX_Z);
      }

      // Front South Wall (Ground floor door X: 14.95..18.05, 2nd floor balcony archway X: 15.4..17.6)
      if (pos.y < LOFT_Y - 0.3) {
        pushWallZ(PALACE_MAX_Z - 0.3, 0.38, PALACE_MIN_X, 14.95);
        pushWallZ(PALACE_MAX_Z - 0.3, 0.38, 18.05, PALACE_MAX_X);
        if (!this.doorsOpen && pos.y < FLOOR_Y + 3.8) {
          pushWallZ(PALACE_MAX_Z - 0.15, 0.22, 14.95, 18.05);
        }
      } else {
        pushWallZ(PALACE_MAX_Z - 0.3, 0.38, PALACE_MIN_X, 15.4);
        pushWallZ(PALACE_MAX_Z - 0.3, 0.38, 17.6, PALACE_MAX_X);
      }
    }

    // Ground Floor Interior Partitions & Ballroom Hearth Shaft Housing
    if (pos.y < LOFT_Y - 0.3) {
      // Ballroom marble hearth casing around secret ladder shaft (X: 9.7..11.3, Z: -127.3..-125.7)
      // Exclude the inner shaft core so climbing the ladder from below isn't blocked!
      const insideShaftCore =
        pos.x >= SECRET_SHAFT_MIN_X + 0.05 &&
        pos.x <= SECRET_SHAFT_MAX_X - 0.05 &&
        pos.z >= SECRET_SHAFT_MIN_Z + 0.05 &&
        pos.z <= SECRET_SHAFT_MAX_Z - 0.05;
      if (!insideShaftCore) {
        pushWallZ(-127.25, 0.18, 9.7, 11.3);
        pushWallZ(-125.75, 0.18, 9.7, 11.3);
        pushWallX(9.75, 0.18, -127.3, -125.7);
        pushWallX(11.25, 0.18, -127.3, -125.7);
      }

      // West partition X=13.8 (archway Z: -127.0..-123.5)
      pushWallX(13.8, 0.16, -134.1, -127.0);
      pushWallX(13.8, 0.16, -123.5, -120.0);
      // East partition X=19.2 (archways Z: -130.5..-127.5 & -124.2..-121.0)
      pushWallX(19.2, 0.16, -134.1, -130.5);
      pushWallX(19.2, 0.16, -127.5, -124.2);
      pushWallX(19.2, 0.16, -121.0, -120.0);
      // Cross divider Z=-125.4 (archway X: 20.6..22.8)
      pushWallZ(-125.4, 0.16, 19.2, 20.6);
      pushWallZ(-125.4, 0.16, 22.8, 24.1);
    } else if (pos.y < TOWER_DECK_Y - 0.5) {
      // 2nd Floor Partitions & Railings
      pushWallZ(-127.1, 0.16, 8.9, 12.1);
      pushWallZ(-127.1, 0.16, 13.9, 16.6);
      pushWallZ(-127.1, 0.16, 18.4, 24.1);
      pushWallX(15.2, 0.16, -134.1, -131.6);
      pushWallX(15.2, 0.16, -129.8, -127.1);
      pushWallX(15.0, 0.16, -127.1, -124.2);
      pushWallX(15.0, 0.16, -121.6, -119.9);
      // Stairwell safety railings
      pushWallX(20.45, 0.12, -125.6, -120.2);
      pushWallZ(-120.25, 0.12, 20.45, 24.1);
      // Balcony Terrace railings
      pushWallZ(-116.25, 0.15, 14.2, 18.8);
      pushWallX(14.28, 0.15, -119.5, -116.2);
      pushWallX(18.72, 0.15, -119.5, -116.2);
    }
  }

  public update(dt: number, elapsed: number, nightFactor: number, playerPos: THREE.Vector3): void {
    const targetDoor = this.doorsOpen ? 1 : 0;
    this.doorOpenT = THREE.MathUtils.damp(this.doorOpenT, targetDoor, 7.5, dt);
    const swingAngle = this.doorOpenT * (Math.PI * 0.52);
    this.leftDoorPivot.rotation.y = swingAngle;
    this.rightDoorPivot.rotation.y = -swingAngle;

    this.chandelierGroup.rotation.y = elapsed * 0.24;
    this.ballroomChandelierGroup.rotation.y = -elapsed * 0.3;
    this.magicOrb.rotation.y = elapsed * 1.1;
    this.magicOrb.position.y = 1.55 + Math.sin(elapsed * 2.4) * 0.08;
    this.floatingBook.position.y = 1.18 + Math.sin(elapsed * 2.4 + 1.0) * 0.04;

    const distToPalace = Math.hypot(playerPos.x - PALACE_CENTER_X, playerPos.z + 127);
    const insideOrNear = distToPalace < 32;
    this.chandelierLight.intensity = insideOrNear ? 1.15 + nightFactor * 1.35 + Math.sin(elapsed * 3.1) * 0.08 : 0;
    this.upperLight.intensity = insideOrNear && playerPos.y >= LOFT_Y - 1.5 ? 1.05 + nightFactor * 1.15 : 0;

    for (const glow of this.bridgeLanternGlows) {
      glow.emissiveIntensity = 0.45 + nightFactor * 0.95;
    }

    for (let i = 0; i < this.flags.length; i++) {
      const f = this.flags[i];
      f.rotation.y = Math.sin(elapsed * 3.2 + i * 1.3) * 0.24;
      f.rotation.z = Math.cos(elapsed * 2.6 + i * 0.9) * 0.06;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
