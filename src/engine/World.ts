import * as THREE from 'three';
import {
  BLOCKS,
  BLOCK_META,
  CHUNK_HEIGHT,
  CHUNK_SIZE,
  FACES,
  FLOWER_BLOCK_IDS,
  MAX_REACH_DISTANCE,
  RENDER_DISTANCE,
  SEA_LEVEL,
  VASE_TO_FLOWER,
  getTravelSignAt,
  isFlowerBlockId,
  isPizzaBlockId,
  isPlaceableFoodBlockId,
  isVaseBlockId,
} from './constants';
import { EventBus } from './EventBus';
import { TextureAtlas } from './TextureAtlas';
import { IMPORTED_WORLD } from '../data/importedWorld';
import { sampleRailProximity } from './railLayout';

export interface RaycastHit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  blockId: number;
  distance: number;
}

export class TerrainNoise {
  private seed: number;

  constructor(seed = 2026) {
    this.seed = seed;
  }

  hash2D(x: number, z: number): number {
    const n = Math.sin(x * 127.1 + z * 311.7 + this.seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  private _hash3D(x: number, y: number, z: number): number {
    const n = Math.sin(x * 127.1 + y * 269.5 + z * 311.7 + this.seed * 53.3) * 43758.5453123;
    return n - Math.floor(n);
  }

  private _smoothNoise(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);

    const a = this.hash2D(ix, iz);
    const b = this.hash2D(ix + 1, iz);
    const c = this.hash2D(ix, iz + 1);
    const d = this.hash2D(ix + 1, iz + 1);

    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  smoothNoise3D(x: number, y: number, z: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);

    const n000 = this._hash3D(ix, iy, iz);
    const n100 = this._hash3D(ix + 1, iy, iz);
    const n010 = this._hash3D(ix, iy + 1, iz);
    const n110 = this._hash3D(ix + 1, iy + 1, iz);
    const n001 = this._hash3D(ix, iy, iz + 1);
    const n101 = this._hash3D(ix + 1, iy, iz + 1);
    const n011 = this._hash3D(ix, iy + 1, iz + 1);
    const n111 = this._hash3D(ix + 1, iy + 1, iz + 1);

    const nx00 = n000 + (n100 - n000) * ux;
    const nx10 = n010 + (n110 - n010) * ux;
    const nx01 = n001 + (n101 - n001) * ux;
    const nx11 = n011 + (n111 - n011) * ux;

    const nxy0 = nx00 + (nx10 - nx00) * uy;
    const nxy1 = nx01 + (nx11 - nx01) * uy;

    return nxy0 + (nxy1 - nxy0) * uz;
  }

  fbm(x: number, z: number, octaves = 4): number {
    let value = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      value += amp * this._smoothNoise(x * freq, z * freq);
      norm += amp;
      freq *= 2.02;
      amp *= 0.5;
    }
    return value / norm;
  }

  ridgedFbm(x: number, z: number, octaves = 3): number {
    let value = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = this._smoothNoise(x * freq, z * freq);
      const ridge = 1 - Math.abs(n * 2 - 1);
      value += amp * ridge * ridge;
      norm += amp;
      freq *= 2.05;
      amp *= 0.5;
    }
    return value / norm;
  }
}

interface MeshBuffers {
  pos: number[];
  norm: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

function createMeshBuffers(): MeshBuffers {
  return { pos: [], norm: [], uv: [], col: [], idx: [] };
}

function resetMeshBuffers(buf: MeshBuffers): void {
  buf.pos.length = 0;
  buf.norm.length = 0;
  buf.uv.length = 0;
  buf.col.length = 0;
  buf.idx.length = 0;
}

const _opaqueScratch = createMeshBuffers();
const _cropScratch = createMeshBuffers();
const _glassScratch = createMeshBuffers();
const _waterScratch = createMeshBuffers();
const _chunkHeights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);

const BLOCK_TRANSPARENT_LUT = new Uint8Array(256);
for (let id = 0; id < 256; id++) {
  if (BLOCK_META[id]?.transparent) {
    BLOCK_TRANSPARENT_LUT[id] = 1;
  }
}

const _lampResultPool: Array<{ x: number; y: number; z: number; color: number; d2: number }> = [];
const _lampOutPool: Array<{ x: number; y: number; z: number; color: number }> = [];

function buildMergedLayerMesh(
  buf: MeshBuffers,
  material: THREE.Material,
  renderOrder: number,
  scene: THREE.Scene
): THREE.Mesh | null {
  const idxCount = buf.idx.length;
  if (idxCount === 0) return null;

  const vertFloatCount = buf.pos.length;
  const posArr = new Float32Array(vertFloatCount);
  posArr.set(buf.pos);
  const normArr = new Float32Array(vertFloatCount);
  normArr.set(buf.norm);
  const colArr = new Float32Array(vertFloatCount);
  colArr.set(buf.col);
  const uvArr = new Float32Array(buf.uv.length);
  uvArr.set(buf.uv);

  const vertCount = vertFloatCount / 3;
  const idxArr = vertCount > 65535 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
  idxArr.set(buf.idx);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  if (renderOrder > 0) mesh.renderOrder = renderOrder;
  scene.add(mesh);
  return mesh;
}

function packCoordKey(a: number, b: number): number {
  return (a & 0xffff) | ((b & 0xffff) << 16);
}

function packWorldColKey(wx: number, wz: number): number {
  return (wx + 1048576) * 2097152 + (wz + 1048576);
}

export class Chunk {
  readonly cx: number;
  readonly cz: number;
  private world: World;
  public data: Uint8Array;
  public opaqueMesh: THREE.Mesh | null = null;
  public cropMesh: THREE.Mesh | null = null;
  public glassMesh: THREE.Mesh | null = null;
  public waterMesh: THREE.Mesh | null = null;
  public lampCoords: Array<{ x: number; y: number; z: number; color: number }> = [];
  public signCoords: Array<{ x: number; y: number; z: number }> = [];
  public frameCoords: Array<{ x: number; y: number; z: number; facing: 'pz' | 'nz' | 'px' | 'nx' | 'floor' }> = [];
  public easelCoords: Array<{ x: number; y: number; z: number }> = [];
  public flowerCoords: Array<{ x: number; y: number; z: number }> = [];
  public cropIndices = new Set<number>();
  public farmlandIndices = new Set<number>();
  public generatedChestKeys = new Set<string>();
  public dirty = true;

  constructor(cx: number, cz: number, world: World) {
    this.cx = cx;
    this.cz = cz;
    this.world = world;
    this.data = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
  }

  private _idx(x: number, y: number, z: number): number {
    return x + z * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
  }

  private _trackBlockIndex(idx: number, id: number): void {
    this.cropIndices.delete(idx);
    this.farmlandIndices.delete(idx);
    if (BLOCK_META[id]?.isCrop) {
      this.cropIndices.add(idx);
    } else if (id === BLOCKS.FARMLAND || id === BLOCKS.FARMLAND_WET) {
      this.farmlandIndices.add(idx);
    }
  }

  getBlock(x: number, y: number, z: number): number {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
      return BLOCKS.AIR;
    }
    return this.data[this._idx(x, y, z)];
  }

  setBlock(x: number, y: number, z: number, id: number): void {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) return;
    const idx = this._idx(x, y, z);
    this.data[idx] = id;
    this._trackBlockIndex(idx, id);
    this.dirty = true;
  }

  static computeColumnHeight(noise: TerrainNoise, wx: number, wz: number): number {
    const coastWarp = (noise.fbm(wx * 0.02 + 3.7, wz * 0.02 - 8.2, 3) - 0.5) * 9;
    const detail = noise.fbm(wx * 0.038, wz * 0.038, 3);
    const ridge = noise.ridgedFbm(wx * 0.028 - 4.2, wz * 0.028 + 9.4, 3);

    // Baboş's 4-Story Villa & Estate grounds (X: -35..-6, Z: -8..20): guaranteed level at y = 19
    if (wx >= -35 && wx <= -6 && wz >= -8 && wz <= 20) {
      return 19;
    }

    // Deep ocean shelf on the west (wx < -2) transitions smoothly onto wide coastal plain (15-16 blocks deep)
    const shiftedX = wx + coastWarp * 0.45;
    let base: number;
    if (shiftedX < -4) {
      const seaDepth = Math.min(16, (-4 - shiftedX) * 1.15);
      base = SEA_LEVEL - 1 - seaDepth + detail * 1.2;
    } else if (shiftedX < 0) {
      const beachT = (shiftedX + 4) / 4;
      base = SEA_LEVEL + beachT * 3 + detail * 1.2;
    } else {
      // Broad walkable coastal plain (19..21) in X: -10..75, Z: -40..60
      const plainDetail = (detail - 0.5) * 3.0;
      base = 19.6 + plainDetail;
    }

    // Outside the protected coastal plain (X: -10..75, Z: -40..60), lush gentle meadows & scenic rolling hills
    const dxPlain = wx < -10 ? -10 - wx : wx > 75 ? wx - 75 : 0;
    const dzPlain = wz < -40 ? -40 - wz : wz > 60 ? wz - 60 : 0;
    const distOutsidePlain = Math.hypot(dxPlain, dzPlain);
    if (distOutsidePlain > 0) {
      const outsideFactor = Math.min(1, distOutsidePlain / 22);
      const continent = noise.fbm(wx * 0.011 + 14.2, wz * 0.011 - 9.6, 3);
      let outerH = 19.6 + (continent - 0.38) * 8.5 + detail * 2.6;
      if (shiftedX < -4) {
        outerH = Math.min(outerH, base);
      } else {
        outerH = Math.max(SEA_LEVEL + 2.4, Math.min(27.5, outerH));
      }
      base = base * (1 - outsideFactor) + outerH * outsideFactor;
    }

    // Green Scenic Lookout Hill at (108, -64) — Yeşil Seyir Tepesi (gentle grassy hill, not barren gray stone)
    const distLookout = Math.hypot(wx - 108, wz + 64);
    if (distLookout < 16) {
      const t = 1 - distLookout / 16;
      const smooth = t * t * (3 - 2 * t);
      base = base * (1 - smooth) + 24.4 * smooth;
    }

    // Scenic Meandering Meadow Rivers (clear blue rivers with sandy banks outside towns & roads)
    if (wx >= 44 && wx <= 152 && wz >= -54 && wz <= -8) {
      const inProtected =
        (wx >= 51 && wx <= 65 && wz >= -64 && wz <= -49) ||
        (wx >= 103 && wx <= 113 && wz >= -69 && wz <= -59);
      if (!inProtected) {
        const riverCenterZ = -31 + Math.sin(wx * 0.055) * 9.5;
        const dRiv = Math.abs(wz - riverCenterZ);
        if (dRiv < 7.2) {
          const t = Math.max(0, 1 - dRiv / 7.2);
          const smooth = t * t * (3 - 2 * t);
          const targetRiv = dRiv < 3.6 ? SEA_LEVEL - 1.6 : SEA_LEVEL + 1.2;
          base = base * (1 - smooth) + targetRiv * smooth;
        }
      }
    }
    if (wx >= -76 && wx <= -10 && wz >= -128 && wz <= -84) {
      const riverCenterZ = -104 + Math.sin(wx * 0.065) * 8.5;
      const dRiv = Math.abs(wz - riverCenterZ);
      if (dRiv < 7.0) {
        const t = Math.max(0, 1 - dRiv / 7.0);
        const smooth = t * t * (3 - 2 * t);
        const targetRiv = dRiv < 3.4 ? SEA_LEVEL - 1.6 : SEA_LEVEL + 1.2;
        base = base * (1 - smooth) + targetRiv * smooth;
      }
    }

    // Keep starter house, farm, and village coastal plain flat & buildable at y = 19
    const dxFlat = wx < 1 ? 1 - wx : wx > 49 ? wx - 49 : 0;
    const dzFlat = wz < -3 ? -3 - wz : wz > 45 ? wz - 45 : 0;
    const distFlat = Math.hypot(dxFlat, dzFlat);
    if (distFlat < 10) {
      const flatFactor = 1 - distFlat / 10;
      const smoothFlat = flatFactor * flatFactor * (3 - 2 * flatFactor);
      base = base * (1 - smoothFlat) + 19.4 * smoothFlat;
    }

    // POI 1: Distant Coral Island in western ocean (-54, -26)
    const distIsland = Math.hypot(wx + 54, wz + 26);
    if (distIsland < 16) {
      const t = 1 - distIsland / 16;
      const smooth = t * t * (3 - 2 * t);
      const islandH = SEA_LEVEL + 1.2 + smooth * 4.4 + detail * 1.1;
      base = Math.max(base, islandH);
    }

    // POI 2: North Pine & Coastal Fisherman Village plateau (X: 5..27, Z: -78..-58) + Coastal Shore (X: -2..5, Z: -76..-57)
    const dxNV = wx < 5 ? 5 - wx : wx > 27 ? wx - 27 : 0;
    const dzNV = wz < -78 ? -78 - wz : wz > -58 ? wz + 58 : 0;
    const distNV = Math.hypot(dxNV, dzNV);
    if (distNV < 10) {
      const f = 1 - distNV / 10;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 21.4 * smooth;
    }
    if (wx >= -2 && wx <= 4 && wz >= -76 && wz <= -57) {
      const targetCoastH = wx <= 1 ? 18.4 : wx <= 3 ? 19.4 : 20.4;
      base = base * 0.15 + targetCoastH * 0.85;
    }

    // POI 2B: East Forest Farmer Village plateau (X: 60..92, Z: 14..42)
    const dxFV = wx < 60 ? 60 - wx : wx > 92 ? wx - 92 : 0;
    const dzFV = wz < 14 ? 14 - wz : wz > 42 ? wz - 42 : 0;
    const distFV = Math.hypot(dxFV, dzFV);
    if (distFV < 10) {
      const f = 1 - distFV / 10;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 19.4 * smooth;
    }

    // POI 3: Forest Temple courtyard plateau (X: -24..-12, Z: 62..74)
    const dxFT = wx < -24 ? -24 - wx : wx > -12 ? wx + 12 : 0;
    const dzFT = wz < 62 ? 62 - wz : wz > 74 ? wz - 74 : 0;
    const distFT = Math.hypot(dxFT, dzFT);
    if (distFT < 8) {
      const f = 1 - distFT / 8;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 21.4 * smooth;
    }

    // POI 4: Crystal Mine mound (58, -56)
    const distMine = Math.hypot(wx - 58, wz + 58);
    if (distMine < 13 && wz < -51) {
      const f = 1 - distMine / 13;
      const smooth = f * f * (3 - 2 * f);
      base = Math.max(base, 22 + smooth * 8 + detail * 2);
    }

    // Cradle seabed gently around the Sunken Shipwreck (wx: -62..-38, wz: 18..34)
    const dxShip = wx < -62 ? -62 - wx : wx > -38 ? wx + 38 : 0;
    const dzShip = wz < 18 ? 18 - wz : wz > 34 ? wz - 34 : 0;
    const distShipBed = Math.hypot(dxShip, dzShip);
    if (distShipBed < 6) {
      const f = 1 - distShipBed / 6;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 1.0 * smooth;
    }

    // Deepen inland lakes well below character height
    if (base < SEA_LEVEL && Math.hypot(wx + 54, wz + 26) >= 16) {
      base = Math.min(base, SEA_LEVEL - 8 + detail * 1.4);
    }

    // POI: Deniz & Liman Şehri (Distant SW Ocean Coastline: X: -78..40, Z: 88..178)
    const dxHarbor = wx < -78 ? -78 - wx : wx > 40 ? wx - 40 : 0;
    const dzHarbor = wz < 88 ? 88 - wz : wz > 178 ? wz - 178 : 0;
    const distHarbor = Math.hypot(dxHarbor, dzHarbor);
    if (distHarbor === 0) {
      if (wx <= -12) {
        if (Math.hypot(wx + 16, wz - 103) <= 5.2) {
          base = 20; // Lighthouse Rocky Promontory
        } else {
          base = 9 + detail * 2.2; // Deep Harbor Bay seabed (water level = 16)
        }
      } else {
        base = 19; // Level Grand Harbor Town Terrace
      }
    } else if (distHarbor < 10) {
      const f = 1 - distHarbor / 10;
      const smooth = f * f * (3 - 2 * f);
      const edgeTarget = wx <= -12 ? 9.5 : 19.2;
      base = base * (1 - smooth) + edgeTarget * smooth;
    }

    // POI: Kristal Maden Şehri & Dağ Yamacı (Distant SE Mountain Region: X: 76..168, Z: 64..152)
    const dxCrystal = wx < 76 ? 76 - wx : wx > 168 ? wx - 168 : 0;
    const dzCrystal = wz < 64 ? 64 - wz : wz > 152 ? wz - 152 : 0;
    const distCrystal = Math.hypot(dxCrystal, dzCrystal);
    if (distCrystal === 0) {
      const isMountainCliff = wx >= 158 || wz >= 136 || wz <= 76;
      if (isMountainCliff) {
        const peakT =
          Math.max(0, wx - 156) * 0.75 +
          Math.max(0, wz - 134) * 0.55 +
          Math.max(0, 78 - wz) * 0.55;
        base = Math.min(54, 38 + peakT + detail * 3.5);
      } else if (wx >= 118 && wx <= 123 && wz >= 76 && wz <= 136) {
        // Waterfall Gorge bed
        base = 24;
      } else if (wx <= 96) {
        // Lower Terrace at y = 25
        base = 25;
      } else if (wx >= 132) {
        // Upper Royal Palace Terrace at y = 33
        base = 33;
      } else {
        // Middle Plaza Terrace at y = 28
        base = 28;
      }
    } else if (distCrystal < 12) {
      const f = 1 - distCrystal / 12;
      const smooth = f * f * (3 - 2 * f);
      const isMountainCliff = wx >= 158 || wz >= 136 || wz <= 76;
      const edgeTarget = isMountainCliff ? 36 : wx <= 96 ? 25 : wx >= 132 ? 33 : 28;
      base = base * (1 - smooth) + edgeTarget * smooth;
    }

    // POI: Kuzeyde Peri Sarayı (X: -6..38, Z: -146..-102) + South approach road
    const dxCastle = wx < -8 ? -8 - wx : wx > 40 ? wx - 40 : 0;
    const dzCastle = wz < -148 ? -148 - wz : wz > -98 ? wz + 98 : 0;
    const distCastle = Math.hypot(dxCastle, dzCastle);
    if (distCastle === 0) {
      base = 21.4;
    } else if (distCastle < 10) {
      const f = 1 - distCastle / 10;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 21.4 * smooth;
    }
    if (wx >= 13 && wx <= 19 && wz >= -102 && wz <= -76) {
      base = 21.4;
    }

    // POI: Ana Kasaba Yanı Renkli Lunapark (X: 18..46, Z: 48..76, Ground Y = 19)
    const dxPark = wx < 18 ? 18 - wx : wx > 46 ? wx - 46 : 0;
    const dzPark = wz < 48 ? 48 - wz : wz > 76 ? wz - 76 : 0;
    const distPark = Math.hypot(dxPark, dzPark);
    if (distPark === 0) {
      base = 19.4;
    } else if (distPark < 8) {
      const f = 1 - distPark / 8;
      const smooth = f * f * (3 - 2 * f);
      base = base * (1 - smooth) + 19.4 * smooth;
    }

    // Scenic Closed-Loop Railway Grading (smooth land grade, preserves rivers for trestle bridges)
    const railInfo = sampleRailProximity(wx, wz, 5.2);
    if (railInfo && base >= SEA_LEVEL + 0.5) {
      const targetBed = railInfo.trackY - 0.6;
      if (railInfo.dist <= 2.4 || railInfo.isStationPlaza) {
        base = targetBed;
      } else {
        const rf = 1 - (railInfo.dist - 2.4) / 2.8;
        const rs = rf * rf * (3 - 2 * rf);
        base = base * (1 - rs) + targetBed * rs;
      }
    }

    const minFloor = base < SEA_LEVEL - 4 ? 0 : 2;
    return Math.max(minFloor, Math.min(CHUNK_HEIGHT - 8, Math.floor(base)));
  }

  private _getColumnHeight(noise: TerrainNoise, wx: number, wz: number): number {
    return Chunk.computeColumnHeight(noise, wx, wz);
  }

  private _isCaveAir(noise: TerrainNoise, wx: number, y: number, wz: number, surfaceH: number): boolean {
    if (y <= 2 || y > surfaceH - 1) return false;
    if (this.world.isProtected(wx, wz)) return false;
    // Keep Baboş's Villa, starter/farm/village surface solid and safe
    if (wx >= -35 && wx <= 52 && wz >= -8 && wz <= 48 && y >= 15) {
      return false;
    }
    // Keep Deniz & Liman Şehri harbor bay, lighthouse cape, and town terrace free of caves
    if (wx >= -80 && wx <= 44 && wz >= 84 && wz <= 182 && y >= 5) {
      return false;
    }
    // Keep Kristal Maden Şehri and Büyük Maden Ocağı free of random noise cave air
    if (wx >= 74 && wx <= 172 && wz >= 62 && wz <= 156 && y >= 5) {
      return false;
    }
    // Keep Kuzeyde Peri Sarayı, Ana Kasaba Lunapark & Demiryolu hattı solid
    if (wx >= -10 && wx <= 42 && wz >= -150 && wz <= -98 && y >= 5) {
      return false;
    }
    if (wx >= 16 && wx <= 48 && wz >= 46 && wz <= 78 && y >= 5) {
      return false;
    }
    if (y >= 10 && sampleRailProximity(wx, wz, 4.5)) {
      return false;
    }
    // Keep Kasaba Hastanesi & Secret Underground Tunnels/Vault/Bunker shell clean from random cave noise
    if (wx >= 3 && wx <= 16 && wz >= 50 && wz <= 64 && y >= 4) {
      return false;
    }
    if (y >= 3 && y <= 11 && wx >= 2 && wx <= 31 && wz >= -131 && wz <= 180) {
      return false;
    }

    const n1 = noise.smoothNoise3D(wx * 0.08, y * 0.1, wz * 0.08);
    const n2 = noise.smoothNoise3D(wx * 0.04 + 19, y * 0.06 + 7, wz * 0.04 - 13);
    const tunnel = Math.abs(n1 - 0.5) < 0.075 && n2 > 0.45;
    // Occasional deep cavern chasms / vertical pits below y = 22 outside village
    const chasmN = noise.smoothNoise3D(wx * 0.055 - 11, 0.3, wz * 0.055 + 23);
    const deepChasm = y >= 5 && y <= 22 && surfaceH > 22 && chasmN > 0.725 && !(wx >= -35 && wx <= 54 && wz >= -8 && wz <= 50);
    return (tunnel || deepChasm) && y > 3;
  }

  generateTerrain(noise: TerrainNoise, overrides: Map<string, number>): void {
    const wxBase = this.cx * CHUNK_SIZE;
    const wzBase = this.cz * CHUNK_SIZE;

    const heights = _chunkHeights;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        heights[lx + lz * CHUNK_SIZE] = this._getColumnHeight(noise, wxBase + lx, wzBase + lz);
      }
    }

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        const height = heights[lx + lz * CHUNK_SIZE];

        const hL = lx > 0 ? heights[lx - 1 + lz * CHUNK_SIZE] : this._getColumnHeight(noise, wx - 1, wz);
        const hR = lx < CHUNK_SIZE - 1 ? heights[lx + 1 + lz * CHUNK_SIZE] : this._getColumnHeight(noise, wx + 1, wz);
        const hD = lz > 0 ? heights[lx + (lz - 1) * CHUNK_SIZE] : this._getColumnHeight(noise, wx, wz - 1);
        const hU = lz < CHUNK_SIZE - 1 ? heights[lx + (lz + 1) * CHUNK_SIZE] : this._getColumnHeight(noise, wx, wz + 1);
        const maxSlope = Math.max(
          Math.abs(height - hL),
          Math.abs(height - hR),
          Math.abs(height - hD),
          Math.abs(height - hU)
        );

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          let block = BLOCKS.AIR;

          if (y === 0) {
            block = height <= SEA_LEVEL - 4 ? BLOCKS.SAND : BLOCKS.STONE;
          } else if (y <= height) {
            if (this._isCaveAir(noise, wx, y, wz, height)) {
              block = y <= SEA_LEVEL && height <= SEA_LEVEL ? BLOCKS.WATER : BLOCKS.AIR;
            } else if (y < height - 5) {
              // Deep underground veins
              const oreVal = noise.smoothNoise3D(wx * 0.28 + 3.1, y * 0.28, wz * 0.28 - 5.4);
              const wetVal = noise.smoothNoise3D(wx * 0.16 - 4.7, y * 0.14, wz * 0.16 + 8.3);
              if (y <= 14 && oreVal > 0.785) {
                block = BLOCKS.DIAMOND_ORE;
              } else if (y <= 18 && oreVal > 0.766) {
                block = BLOCKS.EMERALD_ORE;
              } else if (y <= 22 && oreVal > 0.742) {
                block = BLOCKS.GOLD_ORE;
              } else if (y <= 34 && oreVal > 0.702) {
                block = BLOCKS.IRON_ORE;
              } else if (y <= 44 && oreVal > 0.655) {
                block = BLOCKS.COAL_ORE;
              } else if (y <= 22 && wetVal > 0.68) {
                block = BLOCKS.SLIPPERY_STONE;
              } else {
                block = BLOCKS.STONE;
              }
            } else if (y < height - 3 || (wx >= 76 && wx <= 168 && wz >= 64 && wz <= 152 && maxSlope >= 3 && y >= height - 3)) {
              const oreVal = noise.smoothNoise3D(wx * 0.28 + 3.1, y * 0.28, wz * 0.28 - 5.4);
              if (y <= 44 && oreVal > 0.67) {
                block = BLOCKS.COAL_ORE;
              } else {
                block = BLOCKS.STONE;
              }
            } else if (y < height) {
              block = height <= SEA_LEVEL + 2 ? BLOCKS.SAND : BLOCKS.DIRT;
            } else {
              const inCrystalMountain = wx >= 76 && wx <= 168 && wz >= 64 && wz <= 152;
              if (inCrystalMountain && height >= 36) {
                block = BLOCKS.SNOW;
              } else if (inCrystalMountain && maxSlope >= 3 && height > 26) {
                block = BLOCKS.STONE;
              } else if (height <= SEA_LEVEL + 2) {
                block = BLOCKS.SAND;
              } else {
                block = BLOCKS.GRASS;
              }
            }
          } else if (y <= SEA_LEVEL) {
            block = BLOCKS.WATER;
          }

          this.data[this._idx(lx, y, lz)] = block;
        }
      }
    }

    // Remove any isolated floating dirt/stone blocks left by cliff/cave carving
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let y = SEA_LEVEL + 1; y < CHUNK_HEIGHT - 2; y++) {
          const b = this.getBlock(lx, y, lz);
          if (b === BLOCKS.AIR || b === BLOCKS.WATER) continue;
          const below = this.getBlock(lx, y - 1, lz);
          if (below === BLOCKS.AIR || below === BLOCKS.WATER) {
            let horizSolid = 0;
            if (lx > 0 && this.getBlock(lx - 1, y, lz) !== BLOCKS.AIR) horizSolid++;
            if (lx < CHUNK_SIZE - 1 && this.getBlock(lx + 1, y, lz) !== BLOCKS.AIR) horizSolid++;
            if (lz > 0 && this.getBlock(lx, y, lz - 1) !== BLOCKS.AIR) horizSolid++;
            if (lz < CHUNK_SIZE - 1 && this.getBlock(lx, y, lz + 1) !== BLOCKS.AIR) horizSolid++;
            if (horizSolid <= 1) {
              this.data[this._idx(lx, y, lz)] = BLOCKS.AIR;
            }
          }
        }
      }
    }

    const layFoundation = (lx: number, baseH: number, lz: number, matId: number) => {
      const colH = heights[lx + lz * CHUNK_SIZE];
      const startY = Math.max(1, Math.min(colH, baseH - 2));
      for (let fy = startY; fy < baseH; fy++) {
        this.data[this._idx(lx, fy, lz)] = matId;
      }
    };

    const getStructBaseH = (cx: number, cz: number) =>
      Math.max(SEA_LEVEL + 2, this._getColumnHeight(noise, cx, cz));

    // Warm lanterns inside mountain cave mouth
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (wx === 20 && wz === -3 && this.getBlock(lx, 20, lz) === BLOCKS.AIR && this.getBlock(lx, 19, lz) !== BLOCKS.AIR) {
          this.data[this._idx(lx, 20, lz)] = BLOCKS.LAMP;
        }
        if (wx === 26 && wz === -5 && this.getBlock(lx, 21, lz) === BLOCKS.AIR && this.getBlock(lx, 20, lz) !== BLOCKS.AIR) {
          this.data[this._idx(lx, 21, lz)] = BLOCKS.LAMP;
        }
      }
    }

    // Lush Procedural Oak & Birch Forests (skip starter, farm, village & POI zones)
    for (let lx = 2; lx <= CHUNK_SIZE - 3; lx++) {
      for (let lz = 2; lz <= CHUNK_SIZE - 3; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (this.world.isProtected(wx, wz)) continue;
        if (Math.hypot(wx - 8, wz - 8) < 10) continue;
        if (wx >= 0 && wx <= 50 && wz >= -3 && wz <= 45) continue;
        if (wx >= -35 && wx <= -5 && wz >= -9 && wz <= 21) continue; // Baboş's Luxury Villa & Estate (-20, 6)
        if (Math.hypot(wx - 10, wz + 28) < 8) continue; // Pelin's House (10, -28)
        if (Math.hypot(wx - 46, wz + 4) < 8) continue;  // Mert's House (46, -4)
        if (Math.hypot(wx - 8, wz - 46) < 8) continue;  // Can's House (8, 46)
        if (Math.hypot(wx - 16, wz + 68) < 16) continue;
        if (wx >= -16 && wx <= 36 && wz >= -82 && wz <= -55) continue; // Sahil Balıkçı Köyü & Pazarı
        if (
          (wx >= 17 && wx <= 20 && wz >= -20 && wz <= 3) ||
          (wx >= 17 && wx <= 35 && wz >= -20 && wz <= -17) ||
          (wx >= 32 && wx <= 35 && wz >= -69 && wz <= -17)
        ) {
          continue; // North connecting stone path
        }
        if ((wx >= 43 && wx <= 94 && wz >= 25 && wz <= 30) || (wx >= 59 && wx <= 93 && wz >= 13 && wz <= 43)) {
          continue; // East Forest Farmer Village & connecting stone road
        }
        if (Math.hypot(wx + 18, wz - 68) < 11) continue;
        if (Math.hypot(wx - 58, wz + 56) < 11) continue;
        if (Math.hypot(wx - 108, wz + 64) < 9) continue;
        if (wx >= -72 && wx <= 24 && wz >= 92 && wz <= 160) continue; // Deniz & Liman Şehri
        if (wx >= -10 && wx <= 42 && wz >= -150 && wz <= -76) continue; // Peri Sarayı & yolu
        if (wx >= 16 && wx <= 48 && wz >= 46 && wz <= 78) continue; // Ana Kasaba Renkli Lunapark
        if (sampleRailProximity(wx, wz, 3.6)) continue; // Demiryolu hattı ve istasyonlar

        const h = heights[lx + lz * CHUNK_SIZE];
        if (h <= SEA_LEVEL + 2 || h >= 34) continue;
        if (this.getBlock(lx, h, lz) !== BLOCKS.GRASS) continue;

        const forestDensity = noise.fbm(wx * 0.05 - 3.1, wz * 0.05 + 6.7, 2);
        const treeHash = noise.hash2D(wx * 1.37, wz * 2.91);
        const threshold = forestDensity > 0.42 ? 0.895 : 0.938;
        if (treeHash > threshold && Math.abs(wx) % 3 === 0 && Math.abs(wz) % 3 === 0) {
          const isBirch = noise.hash2D(wx * 5.1, wz * 3.7) > 0.55;
          const trunkBlock = isBirch ? BLOCKS.BIRCH_WOOD : BLOCKS.WOOD;
          const trunkH = isBirch ? 5 : 4;

          if (h + trunkH + 2 < CHUNK_HEIGHT) {
            for (let ty = 1; ty <= trunkH; ty++) {
              this.data[this._idx(lx, h + ty, lz)] = trunkBlock;
            }
            const leafBase = h + trunkH - 1;
            for (let dy = 0; dy <= 2; dy++) {
              const rad = dy === 2 ? 1 : 2;
              for (let ox = -rad; ox <= rad; ox++) {
                for (let oz = -rad; oz <= rad; oz++) {
                  if (dy === 2 && Math.abs(ox) === 1 && Math.abs(oz) === 1) continue;
                  if (ox === 0 && oz === 0 && dy < 2) continue;
                  const tx = lx + ox;
                  const tz = lz + oz;
                  if (this.getBlock(tx, leafBase + dy, tz) === BLOCKS.AIR) {
                    this.data[this._idx(tx, leafBase + dy, tz)] = BLOCKS.LEAVES;
                  }
                }
              }
            }
          }
        }
      }
    }

    // Dynamic structure base heights grounded directly onto terrain
    const starterBaseH = getStructBaseH(8, 9);
    const farmBaseH = getStructBaseH(31, 6);
    const wellBaseH = getStructBaseH(28, 23);
    const marketBaseH = getStructBaseH(36, 23);
    const house1BaseH = getStructBaseH(22, 19);
    const house2BaseH = getStructBaseH(39, 17);
    const house3BaseH = getStructBaseH(23, 34);
    const house4BaseH = getStructBaseH(39, 34);
    const northVBaseH = getStructBaseH(16, -68);
    const eastVBaseH = getStructBaseH(76, 28);
    const templeBaseH = getStructBaseH(-18, 68);
    const mineBaseH = getStructBaseH(58, -52);
    const islandBaseH = Math.max(SEA_LEVEL + 2, this._getColumnHeight(noise, -54, -26));
    const peakBaseH = getStructBaseH(108, -64);

    // 1. Spacious Furnished Starter House (wx: 4..13, wz: 5..13)
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;

        if (wx >= 4 && wx <= 13 && wz >= 5 && wz <= 13) {
          layFoundation(lx, starterBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, starterBaseH, lz)] = BLOCKS.PLANKS;
          for (let cy = starterBaseH + 1; cy <= starterBaseH + 4; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }

          const isEdgeX = wx === 4 || wx === 13;
          const isEdgeZ = wz === 5 || wz === 13;
          const isDoorSpot = wx === 8 && wz === 5;

          if (isDoorSpot) {
            this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.DOOR_CLOSED;
            this.data[this._idx(lx, starterBaseH + 3, lz)] = BLOCKS.PLANKS;
          } else if (isEdgeX || isEdgeZ) {
            const isCorner = isEdgeX && isEdgeZ;
            this.data[this._idx(lx, starterBaseH + 1, lz)] = isCorner ? BLOCKS.WOOD : BLOCKS.COBBLESTONE;
            this.data[this._idx(lx, starterBaseH + 2, lz)] = isCorner ? BLOCKS.WOOD : (wx === 4 || wx === 13 ? BLOCKS.GLASS : BLOCKS.PLANKS);
            this.data[this._idx(lx, starterBaseH + 3, lz)] = BLOCKS.WOOD;
          }

          this.data[this._idx(lx, starterBaseH + 4, lz)] = BLOCKS.PLANKS;

          if (wx === 5 && wz === 12) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.BED;
          if (wx === 7 && wz === 12) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.WARDROBE;
          if (wx === 9 && wz === 12) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.TV;
          if (wx === 9 && wz === 9) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.SOFA;
          if (wx === 11 && wz === 12) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.COMPUTER;
          if (wx === 11 && wz === 11) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.CHAIR;
          if (wx === 12 && wz === 10) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.DRAWER;

          if (wx === 6 && wz === 10) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.TABLE;
          if (wx === 5 && wz === 10) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.CHAIR;

          if (wx === 5 && wz === 6) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.FRIDGE;
          if (wx === 5 && wz === 7) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.OVEN;
          if (wx === 5 && wz === 8) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.COUNTER;

          if (wx === 10 && wz === 6) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.BATHTUB;
          if (wx === 12 && wz === 6) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.FAUCET;
          if (wx === 12 && wz === 8) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.TOILET;

          if (wx === 7 && wz === 8) this.data[this._idx(lx, starterBaseH + 1, lz)] = BLOCKS.LAMP;
        }

        if (wx === 3 && wz === 4) {
          const gH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, gH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, gH + 1, lz)] = BLOCKS.GATE;
        }
        if (wx === 7 && wz === 4) {
          const sH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, sH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, sH + 1, lz)] = BLOCKS.SIGN;
        }
      }
    }

    // 1.5 Ezgi Ada'nın 4 Katlı Lüks Villası, Yüzme Havuzu ve Çiçekli Bahçesi (wx: -32..-8, wz: -5..17)
    const ezgiVillaBaseH = 19;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;

        // Connecting stone road between Villa east archway (-8, 5..6) and village path (X: -7..4, Z: 5..6)
        if (wx >= -7 && wx <= 4 && (wz === 5 || wz === 6)) {
          layFoundation(lx, ezgiVillaBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.AIR;
          this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.AIR;
        }

        // Entire Ezgi Ada estate grounds (X: -32..-8, Z: -5..17)
        if (wx >= -32 && wx <= -8 && wz >= -5 && wz <= 17) {
          layFoundation(lx, ezgiVillaBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.GRASS;

          // Garden perimeter wall & illuminated archway entrance
          const isEastWall = wx === -8;
          const isWestWall = wx === -32;
          const isNorthWall = wz === -5;
          const isSouthWall = wz === 17;
          const isWallEdge = isEastWall || isWestWall || isNorthWall || isSouthWall;

          if (isWallEdge) {
            const isGateCol = isEastWall && (wz === 5 || wz === 6);
            const isGatePillar = isEastWall && (wz === 4 || wz === 7);
            const isCornerPillar = (isEastWall || isWestWall) && (isNorthWall || isSouthWall);
            const isPeriodicPillar = (Math.abs(wx) % 4 === 0 || Math.abs(wz) % 4 === 0);

            if (isGateCol) {
              this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.AIR;
              this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.AIR;
            } else if (isGatePillar) {
              this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 3, lz)] = BLOCKS.GARDEN_LANTERN;
            } else if (isCornerPillar || isPeriodicPillar) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 3, lz)] = BLOCKS.GARDEN_LANTERN;
            } else {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.FENCE;
            }
          }

          // Sign at front gate
          if (wx === -7 && wz === 4) {
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
            this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.SIGN;
          }

          // Cobblestone walk inside estate (from east entrance -8, 5..6 to front door -18, 2..3)
          if ((wz === 5 || wz === 6) && wx >= -18 && wx <= -8) {
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
          }
          if ((wx === -18 || wx === -17) && wz >= 2 && wz <= 6) {
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
          }
          if ((wx === -16 || wx === -15) && (wz === 2 || wz === 3)) {
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.COBBLESTONE;
          }

          // Garden Flowers around walkways
          if (
            ((wx === -14 || wx === -12) && (wz === 1 || wz === 7)) ||
            ((wx === -25 || wx === -20) && wz === 12) ||
            (wx === -11 && wz === 1)
          ) {
            this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] =
              (wx + wz) % 2 === 0 ? BLOCKS.CORAL_PINK : BLOCKS.CORAL_BLUE;
          }

          // Real Blue Swimming Pool (X: -16..-11, Z: 10..15)
          const inPoolBasin = wx >= -16 && wx <= -11 && wz >= 10 && wz <= 15;
          const isPoolRim =
            (wx >= -17 && wx <= -10 && (wz === 9 || wz === 16)) ||
            (wz >= 9 && wz <= 16 && (wx === -17 || wx === -10));

          if (isPoolRim) {
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.WHITE_QUARTZ;
            // Garden lanterns on pool corners
            if ((wx === -17 || wx === -10) && (wz === 9 || wz === 16)) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.GARDEN_LANTERN;
            }
          } else if (inPoolBasin) {
            // Pool basin floor at y = 16
            this.data[this._idx(lx, ezgiVillaBaseH - 3, lz)] = BLOCKS.WHITE_QUARTZ;
            // Pool water at y = 17, 18
            this.data[this._idx(lx, ezgiVillaBaseH - 2, lz)] = BLOCKS.WATER;
            this.data[this._idx(lx, ezgiVillaBaseH - 1, lz)] = BLOCKS.WATER;
            // Clear above water (y = 19..22)
            for (let cy = ezgiVillaBaseH; cy <= ezgiVillaBaseH + 3; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }
          }

          // Poolside Sun Loungers (Şezlonglar) at X = -9, Z = 11, 12, 14
          if (wx === -9 && (wz === 11 || wz === 12 || wz === 14)) {
            this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.SUN_BED;
          }
          if (wx === -9 && wz === 13) {
            this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.TABLE;
          }

          // Lush Blooming Flower Trees (Çiçek Açan Bahçe Ağaçları)
          if (
            (wx === -29 && wz === 13) ||
            (wx === -12 && wz === -2) ||
            (wx === -22 && wz === 13) ||
            (wx === -27 && wz === 11)
          ) {
            for (let ty = 1; ty <= 4; ty++) {
              this.data[this._idx(lx, ezgiVillaBaseH + ty, lz)] = BLOCKS.BIRCH_WOOD;
            }
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                if (Math.abs(ox) === 1 && Math.abs(oz) === 1) continue;
                const nlx = lx + ox;
                const nlz = lz + oz;
                if (nlx >= 0 && nlx < CHUNK_SIZE && nlz >= 0 && nlz < CHUNK_SIZE) {
                  this.data[this._idx(nlx, ezgiVillaBaseH + 5, nlz)] = BLOCKS.LEAVES;
                  if (Math.abs(ox) + Math.abs(oz) === 1) {
                    this.data[this._idx(nlx, ezgiVillaBaseH + 6, nlz)] =
                      (ox + oz) % 2 === 0 ? BLOCKS.CORAL_PINK : BLOCKS.CORAL_BLUE;
                  }
                }
              }
            }
            this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.LEAVES;
            this.data[this._idx(lx, ezgiVillaBaseH + 7, lz)] = BLOCKS.CORAL_PINK;
          }

          // 4-KATLI EZGİ ADA VİLLA BİNASI (X: -30..-18, Z: -4..8)
          if (wx >= -30 && wx <= -18 && wz >= -4 && wz <= 8) {
            // Solid foundation beneath villa down to y = 1
            layFoundation(lx, ezgiVillaBaseH, lz, BLOCKS.COBBLESTONE);

            const isVxEdge = wx === -30 || wx === -18;
            const isVzEdge = wz === -4 || wz === 8;
            const isVillaWall = isVxEdge || isVzEdge;
            const isVillaCorner = isVxEdge && isVzEdge;
            const isFrontDoor = wx === -18 && (wz === 2 || wz === 3);
            const isWindowCol =
              !isVillaCorner &&
              !isFrontDoor &&
              ((wx === -30 && (wz === -1 || wz === 0 || wz === 3 || wz === 4)) ||
               (wx === -18 && (wz === -1 || wz === 0 || wz === 5 || wz === 6)) ||
               (wz === -4 && (wx === -27 || wx === -26 || wx === -22 || wx === -21)) ||
               (wz === 8 && (wx === -27 || wx === -26 || wx === -22 || wx === -21)));

            // Clear internal air volume up to roof (y = 20..36)
            for (let cy = ezgiVillaBaseH + 1; cy <= ezgiVillaBaseH + 17; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }

            // === KAT 1 (Salon & Ada Mutfak): y = 20..23 (Floor at 19, Ceiling at 24) ===
            this.data[this._idx(lx, ezgiVillaBaseH, lz)] = BLOCKS.WHITE_QUARTZ;

            if (isVillaWall) {
              if (isFrontDoor) {
                this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.DOOR_CLOSED;
                this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.AIR;
                this.data[this._idx(lx, ezgiVillaBaseH + 3, lz)] = BLOCKS.WHITE_QUARTZ;
                this.data[this._idx(lx, ezgiVillaBaseH + 4, lz)] = BLOCKS.WHITE_QUARTZ;
              } else {
                this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.WHITE_QUARTZ;
                this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
                this.data[this._idx(lx, ezgiVillaBaseH + 3, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
                this.data[this._idx(lx, ezgiVillaBaseH + 4, lz)] = BLOCKS.WHITE_QUARTZ;
              }
            }

            // Kat 1 Mobilyaları:
            if (
              (wx === -21 && wz === -2) ||
              (wx === -22 && wz === -2) ||
              (wx === -23 && wz === -2) ||
              (wx === -23 && wz === -1) ||
              (wx === -23 && wz === 0)
            ) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.SOFA;
            }
            if (wx === -21 && wz === -1) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.TABLE;
            }
            if (wx === -26 && wz === -3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.FIREPLACE;
              for (let cy = ezgiVillaBaseH + 2; cy <= ezgiVillaBaseH + 14; cy++) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.BRICK;
              }
            }
            if (wx === -20 && wz === 6) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.AQUARIUM;
              this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.AQUARIUM;
            }
            if ((wx === -25 || wx === -24 || wx === -23) && wz === 4) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.COUNTER;
            }
            if (wx === -24 && wz === 4) {
              this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.FAUCET;
            }
            if ((wx === -25 || wx === -24 || wx === -23) && wz === 3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.CHAIR;
            }
            if (wx === -26 && wz === 5) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.FRIDGE;
            }
            if (wx === -26 && wz === 4) {
              this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.OVEN;
            }
            if (wx === -22 && wz === 2) {
              this.data[this._idx(lx, ezgiVillaBaseH + 4, lz)] = BLOCKS.LAMP;
            }

            // Merdiven 1 (Kat 1 -> Kat 2, y = 20..24)
            if (wx === -29 && wz === 1) this.data[this._idx(lx, ezgiVillaBaseH + 1, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 2) this.data[this._idx(lx, ezgiVillaBaseH + 2, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 3) this.data[this._idx(lx, ezgiVillaBaseH + 3, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 4) this.data[this._idx(lx, ezgiVillaBaseH + 4, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -28 && wz >= 1 && wz <= 4) {
              this.data[this._idx(lx, ezgiVillaBaseH + (wz - 1) + 2, lz)] = BLOCKS.FENCE;
            }

            // === KAT 2 (Dev Sinema, Piyano & Cici Kuş'un Özel Altın Yuvası): y = 24..27 ===
            const isStair1Void = (wx === -29 || wx === -28) && wz >= 1 && wz <= 4;
            if (!isStair1Void) {
              this.data[this._idx(lx, ezgiVillaBaseH + 5, lz)] = BLOCKS.PLANKS;
            }

            if (isVillaWall) {
              this.data[this._idx(lx, ezgiVillaBaseH + 5, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 7, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 8, lz)] = BLOCKS.WHITE_QUARTZ;
            }

            if (wx === -19 && (wz === -1 || wz === 0 || wz === 1 || wz === 2)) {
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.CINEMA_SCREEN;
              this.data[this._idx(lx, ezgiVillaBaseH + 7, lz)] = BLOCKS.CINEMA_SCREEN;
            }
            if (wx === -22 && (wz === 0 || wz === 1)) {
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.CHAIR;
            }
            if (wx === -22 && wz === 5) {
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.GRAND_PIANO;
            }
            // Cici Kuş Limon'un Özel Altın Yuvası (Kat 2)
            if (wx === -24 && wz === 6) {
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.GOLDEN_NEST;
            }
            if (wx === -25 && wz === 1) {
              this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.BILLIARDS_TABLE;
            }
            if (wx === -20 && wz === 6) {
              this.data[this._idx(lx, ezgiVillaBaseH + 8, lz)] = BLOCKS.STAR_LAMP;
            }

            // Merdiven 2 (Kat 2 -> Kat 3, y = 25..28)
            if (wx === -28 && wz === 4) this.data[this._idx(lx, ezgiVillaBaseH + 6, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -28 && wz === 3) this.data[this._idx(lx, ezgiVillaBaseH + 7, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -28 && wz === 2) this.data[this._idx(lx, ezgiVillaBaseH + 8, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -28 && wz === 1) this.data[this._idx(lx, ezgiVillaBaseH + 9, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -27 && wz >= 1 && wz <= 4) {
              this.data[this._idx(lx, ezgiVillaBaseH + (4 - wz) + 7, lz)] = BLOCKS.FENCE;
            }

            // === KAT 3 (Kraliyet Yatağı & Ezgi Ada'nın Kilitli Elmas Sandıkları): y = 28..31 ===
            const isStair2Void = (wx === -28 || wx === -27) && wz >= 1 && wz <= 4;
            if (!isStair2Void) {
              this.data[this._idx(lx, ezgiVillaBaseH + 9, lz)] = BLOCKS.PLANKS;
            }

            if (isVillaWall) {
              this.data[this._idx(lx, ezgiVillaBaseH + 9, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 11, lz)] = isWindowCol ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 12, lz)] = BLOCKS.WHITE_QUARTZ;
            }

            if (wz === 8 && wx === -22) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.DOOR_CLOSED;
              this.data[this._idx(lx, ezgiVillaBaseH + 11, lz)] = BLOCKS.AIR;
            }

            if (wx === -21 && wz === -2) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.ROYAL_BED;
            }
            if ((wx === -25 || wx === -26) && wz === -3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.WARDROBE;
            }
            if (wx === -24 && wz === -3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.DRAWER;
            }
            // Ezgi Ada'nın Özel Kilitli Elmas Sandıkları
            if (wx === -25 && wz === 3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.DIAMOND_CHEST;
            }
            if (wx === -24 && wz === 3) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.DIAMOND_CHEST;
            }
            if (wx === -20 && wz === -2) {
              this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.LAMP;
            }

            // Merdiven 3 (Kat 3 -> Kat 4 Çatı Terası, y = 29..32)
            if (wx === -29 && wz === 1) this.data[this._idx(lx, ezgiVillaBaseH + 10, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 2) this.data[this._idx(lx, ezgiVillaBaseH + 11, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 3) this.data[this._idx(lx, ezgiVillaBaseH + 12, lz)] = BLOCKS.WHITE_QUARTZ;
            if (wx === -29 && wz === 4) this.data[this._idx(lx, ezgiVillaBaseH + 13, lz)] = BLOCKS.WHITE_QUARTZ;

            // === KAT 4 (Çatı Terası & Gözlem Teleskobu): y = 32..36 ===
            const isStair3Void = wx === -29 && wz >= 1 && wz <= 4;
            if (!isStair3Void) {
              this.data[this._idx(lx, ezgiVillaBaseH + 13, lz)] = BLOCKS.WHITE_QUARTZ;
            }

            if (isVillaWall) {
              this.data[this._idx(lx, ezgiVillaBaseH + 14, lz)] = BLOCKS.GLASS;
            }

            const isPergolaCol =
              (wx === -28 || wx === -25) && (wz === -2 || wz === 2);
            if (isPergolaCol) {
              this.data[this._idx(lx, ezgiVillaBaseH + 14, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 15, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 16, lz)] = BLOCKS.WHITE_QUARTZ;
            }
            if (wx >= -28 && wx <= -25 && wz >= -2 && wz <= 2 && (wx % 2 === 0 || wz % 2 === 0)) {
              this.data[this._idx(lx, ezgiVillaBaseH + 17, lz)] = BLOCKS.WHITE_QUARTZ;
            }
            if (wx === -26 && wz === 0) {
              this.data[this._idx(lx, ezgiVillaBaseH + 14, lz)] = BLOCKS.SUN_BED;
            }

            // Gözlem Teleskobu
            if (wx === -19 && wz === 2) {
              this.data[this._idx(lx, ezgiVillaBaseH + 14, lz)] = BLOCKS.WHITE_QUARTZ;
              this.data[this._idx(lx, ezgiVillaBaseH + 15, lz)] = BLOCKS.OBSERVATION_TELESCOPE;
            }

            if (isVillaCorner) {
              this.data[this._idx(lx, ezgiVillaBaseH + 15, lz)] = BLOCKS.GARDEN_LANTERN;
            }
          }
        }
      }
    }

    // 2. Irrigated Village Farm Fields & Structured Coastal Village + Distant POIs
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;

        // Starter-to-Farm & Village Cobblestone Roads (grounded onto actual column height)
        const onStarterPath =
          (wx === 8 && wz >= 3 && wz <= 4) ||
          (wz >= 2 && wz <= 3 && wx >= 8 && wx <= 17) ||
          (wx >= 16 && wx <= 17 && wz >= 2 && wz <= 28) ||
          (wz >= 6 && wz <= 7 && wx >= 16 && wx <= 20);
        const onVillageAvenueEW = wz >= 27 && wz <= 28 && wx >= 17 && wx <= 44;
        const onVillageAvenueNS = wx >= 31 && wx <= 32 && wz >= 12 && wz <= 40;
        const onHouseConnector =
          (wx === 22 && wz >= 23 && wz <= 26) ||
          (wx === 39 && wz >= 20 && wz <= 26) ||
          (wx === 23 && wz >= 29 && wz <= 30) ||
          (wx === 39 && wz >= 29 && wz <= 30);

        const onNorthRoad =
          (wx >= 18 && wx <= 19 && wz >= -18 && wz <= 2) ||
          (wz >= -19 && wz <= -18 && wx >= 18 && wx <= 34) ||
          (wx >= 33 && wx <= 34 && wz >= -68 && wz <= -18) ||
          (wz >= -68 && wz <= -67 && wx >= 0 && wx <= 34) ||
          (wx >= 15 && wx <= 17 && wz >= -101 && wz <= -76);
        const onEastRoad = wz >= 27 && wz <= 28 && wx >= 44 && wx <= 89;
        const onLunaparkPath = wx >= 31 && wx <= 32 && wz >= 40 && wz <= 48;

        if (onStarterPath || onVillageAvenueEW || onVillageAvenueNS || onHouseConnector || onLunaparkPath) {
          const roadH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, roadH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, roadH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, roadH + 1, lz)] = BLOCKS.AIR;
          this.data[this._idx(lx, roadH + 2, lz)] = BLOCKS.AIR;
        } else if ((onNorthRoad || onEastRoad) && !this.world.isProtected(wx, wz)) {
          const roadH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, roadH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, roadH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, roadH + 1, lz)] = BLOCKS.AIR;
          this.data[this._idx(lx, roadH + 2, lz)] = BLOCKS.AIR;
          this.data[this._idx(lx, roadH + 3, lz)] = BLOCKS.AIR;
        }

        // Periodic Street Lamps along North & East stone paths
        const isNorthEastRoadLamp =
          (wx === 17 && wz === -8) ||
          (wx === 26 && wz === -17) ||
          (wx === 35 && wz === -30) ||
          (wx === 35 && wz === -44) ||
          (wx === 35 && wz === -58) ||
          (wx === 14 && wz === -84) ||
          (wx === 18 && wz === -92) ||
          (wx === 52 && wz === 26) ||
          (wx === 60 && wz === 26) ||
          (wx === 68 && wz === 26) ||
          (wx === 84 && wz === 26) ||
          (wx === 30 && wz === 46) ||
          (wx === 33 && wz === 46);
        if (isNorthEastRoadLamp && !this.world.isProtected(wx, wz)) {
          const lampH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, lampH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, lampH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, lampH + 1, lz)] = BLOCKS.GARDEN_LANTERN;
        }

        // Farm Fields (X: 20..42, Z: 0..12)
        if (wx >= 20 && wx <= 42 && wz >= 0 && wz <= 12) {
          layFoundation(lx, farmBaseH, lz, BLOCKS.DIRT);
          for (let cy = farmBaseH + 1; cy <= farmBaseH + 3; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
          this.data[this._idx(lx, farmBaseH, lz)] = BLOCKS.GRASS;

          const isFenceEdge = wx === 20 || wx === 42 || wz === 0 || wz === 12;
          const isWestGate = wx === 20 && (wz === 6 || wz === 7);
          const isSouthGate = wz === 12 && (wx === 31 || wx === 32);

          if (isWestGate || isSouthGate) {
            this.data[this._idx(lx, farmBaseH, lz)] = BLOCKS.COBBLESTONE;
          } else if (isFenceEdge) {
            this.data[this._idx(lx, farmBaseH + 1, lz)] = BLOCKS.FENCE;
          }

          if (wz === 6 && wx >= 21 && wx <= 41) {
            this.data[this._idx(lx, farmBaseH - 1, lz)] = BLOCKS.SAND;
            this.data[this._idx(lx, farmBaseH, lz)] = BLOCKS.WATER;
          }

          if ((wx === 21 && wz === 7) || ((wx === 31 || wx === 32) && wz === 11)) {
            this.data[this._idx(lx, farmBaseH, lz)] = BLOCKS.COBBLESTONE;
          }

          const inCropBed = wx >= 22 && wx <= 40 && ((wz >= 2 && wz <= 5) || (wz >= 7 && wz <= 10));
          if (inCropBed) {
            this.data[this._idx(lx, farmBaseH, lz)] = BLOCKS.FARMLAND_WET;
            const stageOffset = (wx + wz * 2) % 2;
            let cropId: number;
            if (wx <= 29) {
              cropId = BLOCKS.WHEAT_0 + stageOffset;
            } else if (wx <= 35) {
              cropId = BLOCKS.CARROT_0 + stageOffset;
            } else {
              cropId = BLOCKS.POTATO_0 + stageOffset;
            }
            this.data[this._idx(lx, farmBaseH + 1, lz)] = cropId;
          }
        }

        // Village Street Lamps
        const isStreetLamp =
          (wx === 18 && wz === 26) ||
          (wx === 30 && wz === 13) ||
          (wx === 33 && wz === 13) ||
          (wx === 29 && wz === 26) ||
          (wx === 33 && wz === 26) ||
          (wx === 44 && wz === 26) ||
          (wx === 30 && wz === 38);
        if (isStreetLamp) {
          const lampH = Math.max(SEA_LEVEL + 2, heights[lx + lz * CHUNK_SIZE]);
          layFoundation(lx, lampH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, lampH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, lampH + 1, lz)] = BLOCKS.LAMP;
        }

        // Main Village Pazar Meydanı Paving (X: 27..41, Z: 20..26 & Flower Plaza X: 27..30, Z: 29..34)
        if (
          ((wx >= 27 && wx <= 41 && wz >= 20 && wz <= 26) || (wx >= 27 && wx <= 30 && wz >= 29 && wz <= 34)) &&
          !this.world.isProtected(wx, wz)
        ) {
          const isInWell = wx >= 27 && wx <= 29 && wz >= 22 && wz <= 24;
          const isInMainStall = wx >= 34 && wx <= 39 && wz >= 21 && wz <= 25;
          const isInFlowerStall = wx >= 27 && wx <= 30 && wz >= 30 && wz <= 34;
          if (!isInWell && !isInMainStall && !isInFlowerStall) {
            layFoundation(lx, marketBaseH, lz, BLOCKS.COBBLESTONE);
            this.data[this._idx(lx, marketBaseH, lz)] =
              (wx === 30 || wx === 33) && (wz === 21 || wz === 25) ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE;
            this.data[this._idx(lx, marketBaseH + 1, lz)] = BLOCKS.AIR;
            this.data[this._idx(lx, marketBaseH + 2, lz)] = BLOCKS.AIR;
            this.data[this._idx(lx, marketBaseH + 3, lz)] = BLOCKS.AIR;
          }
        }

        // Village Water Well (X: 27..29, Z: 22..24) with secret stone hatch & hidden ladder shaft below
        if (wx >= 27 && wx <= 29 && wz >= 22 && wz <= 24) {
          layFoundation(lx, wellBaseH, lz, BLOCKS.COBBLESTONE);
          for (let cy = wellBaseH + 1; cy <= wellBaseH + 4; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
          const isCenter = wx === 28 && wz === 23;
          if (isCenter) {
            this.data[this._idx(lx, wellBaseH, lz)] = BLOCKS.WATER;
            this.data[this._idx(lx, wellBaseH - 1, lz)] = BLOCKS.AIR;
            for (let sy = 6; sy <= wellBaseH - 2; sy++) {
              this.data[this._idx(lx, sy, lz)] = BLOCKS.LADDER;
            }
            this.data[this._idx(lx, 5, lz)] = BLOCKS.COBBLESTONE;
          } else {
            for (let sy = 5; sy <= wellBaseH + 1; sy++) {
              this.data[this._idx(lx, sy, lz)] = BLOCKS.COBBLESTONE;
            }
          }
          if ((wx === 27 || wx === 29) && wz === 23) {
            this.data[this._idx(lx, wellBaseH + 2, lz)] = BLOCKS.WOOD;
            this.data[this._idx(lx, wellBaseH + 3, lz)] = BLOCKS.WOOD;
          }
          this.data[this._idx(lx, wellBaseH + 4, lz)] = BLOCKS.PLANKS;
        }

        // Main Village Market Stall — Striped Red & White Tent + Crates & Flower Display (X: 34..39, Z: 21..25)
        if (wx >= 34 && wx <= 39 && wz >= 21 && wz <= 25 && !this.world.isProtected(wx, wz)) {
          layFoundation(lx, marketBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeMarketStallCell(
            lx,
            lz,
            wx,
            wz,
            marketBaseH,
            34,
            39,
            21,
            25,
            'S',
            BLOCKS.CORAL_RED,
            BLOCKS.WHITE_QUARTZ,
            BLOCKS.CORAL_PINK
          );
        }

        // Main Village Flower & Boutique Stand — Purple & White Tent (X: 27..30, Z: 30..34)
        if (wx >= 27 && wx <= 30 && wz >= 30 && wz <= 34 && !this.world.isProtected(wx, wz)) {
          layFoundation(lx, marketBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeMarketStallCell(
            lx,
            lz,
            wx,
            wz,
            marketBaseH,
            27,
            30,
            30,
            34,
            'N',
            BLOCKS.CORAL_PURPLE,
            BLOCKS.WHITE_QUARTZ,
            BLOCKS.CORAL_BLUE
          );
        }

        // Main Village -> Deniz & Liman Şehri Seyahat Tabelası (33, 20, 25)
        if (wx === 33 && wz === 25) {
          layFoundation(lx, marketBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, marketBaseH, lz)] = BLOCKS.WHITE_QUARTZ;
          this.data[this._idx(lx, marketBaseH + 1, lz)] = BLOCKS.SIGN;
          this.data[this._idx(lx, marketBaseH + 2, lz)] = BLOCKS.AIR;
        }

        // 4 Furnished Coastal Village Houses
        if (wx >= 19 && wx <= 25 && wz >= 16 && wz <= 22) {
          layFoundation(lx, house1BaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, house1BaseH, 19, 25, 16, 22, 22, 22, 'farmer');
        }
        if (wx >= 36 && wx <= 43 && wz >= 14 && wz <= 19) {
          layFoundation(lx, house2BaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, house2BaseH, 36, 43, 14, 19, 39, 19, 'merchant');
        }
        if (wx >= 19 && wx <= 26 && wz >= 31 && wz <= 38) {
          layFoundation(lx, house3BaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, house3BaseH, 19, 26, 31, 38, 23, 31, 'blacksmith');
        }
        if (wx >= 36 && wx <= 43 && wz >= 31 && wz <= 37) {
          layFoundation(lx, house4BaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, house4BaseH, 36, 43, 31, 37, 39, 31, 'villager');
        }

        // POI: Kuzey Sahil Balıkçı Köyü & Pazarı (X: -14..26, Z: -78..-56)
        // Fisherman Wooden Pier into Northern Sea (X: -14..-1, Z: -69..-66)
        if (wx >= -14 && wx <= -1 && wz >= -69 && wz <= -66 && !this.world.isProtected(wx, wz)) {
          const pierY = 18;
          const isPostCol = (wx === -14 || wx === -9 || wx === -4) && (wz === -69 || wz === -66);
          if (isPostCol) {
            for (let py = 6; py < pierY; py++) {
              this.data[this._idx(lx, py, lz)] = BLOCKS.WOOD;
            }
          }
          this.data[this._idx(lx, pierY, lz)] = BLOCKS.PLANKS;
          for (let cy = pierY + 1; cy <= pierY + 3; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
          if ((wz === -69 || wz === -66) && wx % 3 === 0) {
            this.data[this._idx(lx, pierY + 1, lz)] = BLOCKS.FENCE;
          }
          if ((wx === -13 || wx === -5) && wz === -69) {
            this.data[this._idx(lx, pierY + 1, lz)] = BLOCKS.GARDEN_LANTERN;
          }
          if (wx === -12 && wz === -67) {
            this.data[this._idx(lx, pierY + 1, lz)] = BLOCKS.CHEST;
          }
          if (wx === -12 && wz === -68) {
            this.data[this._idx(lx, pierY + 1, lz)] = BLOCKS.TABLE;
          }
        }
        // Beach Cobblestone Ramp connecting Pier (y=18) -> Coastal Square (y=19..21)
        if (wx >= 0 && wx <= 5 && wz >= -69 && wz <= -66 && !this.world.isProtected(wx, wz)) {
          const rampH = wx <= 2 ? 19 : 20;
          layFoundation(lx, rampH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, rampH, lz)] = BLOCKS.COBBLESTONE;
          for (let cy = rampH + 1; cy <= rampH + 3; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
        }
        // North Market Plaza Paving (X: 6..24, Z: -69..-58)
        if (wx >= 6 && wx <= 24 && wz >= -69 && wz <= -58 && !this.world.isProtected(wx, wz)) {
          const inWell = wx >= 15 && wx <= 17 && wz >= -65 && wz <= -63;
          const inStall1 = wx >= 5 && wx <= 9 && wz >= -62 && wz <= -58;
          const inStall2 = wx >= 19 && wx <= 23 && wz >= -62 && wz <= -58;
          if (!inWell && !inStall1 && !inStall2) {
            layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
            this.data[this._idx(lx, northVBaseH, lz)] =
              wz === -68 || wz === -67 || (wx >= 11 && wx <= 14) ? BLOCKS.COBBLESTONE : BLOCKS.WHITE_QUARTZ;
            for (let cy = northVBaseH + 1; cy <= northVBaseH + 3; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }
          }
        }
        // Sahil Balıkçı Pazarı Stalls (Blue/White Fish Stall & Yellow/Red Fruit-Flower Stall)
        if (wx >= 6 && wx <= 10 && wz >= -62 && wz <= -58 && !this.world.isProtected(wx, wz)) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeMarketStallCell(
            lx,
            lz,
            wx,
            wz,
            northVBaseH,
            6,
            10,
            -62,
            -58,
            'N',
            BLOCKS.PRISMARINE_BLOCK,
            BLOCKS.WHITE_QUARTZ,
            BLOCKS.CORAL_BLUE
          );
        }
        if (wx >= 19 && wx <= 23 && wz >= -62 && wz <= -58 && !this.world.isProtected(wx, wz)) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeMarketStallCell(
            lx,
            lz,
            wx,
            wz,
            northVBaseH,
            19,
            23,
            -62,
            -58,
            'N',
            BLOCKS.CORAL_YELLOW,
            BLOCKS.CORAL_RED,
            BLOCKS.CORAL_PINK
          );
        }
        // Fisherman Coastal Cottage (X: 0..5, Z: -76..-70, door at 3, -70)
        if (wx >= 0 && wx <= 5 && wz >= -76 && wz <= -70 && !this.world.isProtected(wx, wz)) {
          const fishHouseH = 20;
          layFoundation(lx, fishHouseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, fishHouseH, 0, 5, -76, -70, 3, -70, 'villager');
        }
        if (wx >= 7 && wx <= 13 && wz >= -76 && wz <= -70) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, northVBaseH, 7, 13, -76, -70, 10, -70, 'villager');
        }
        if (wx >= 18 && wx <= 25 && wz >= -76 && wz <= -70) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          this._placeVillageHouseCell(lx, lz, wx, wz, northVBaseH, 18, 25, -76, -70, 21, -70, 'merchant');
        }
        if ((wx === 14 && wz === -66) || (wx === 18 && wz === -66)) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, northVBaseH, lz)] = BLOCKS.COBBLESTONE;
          this.data[this._idx(lx, northVBaseH + 1, lz)] = BLOCKS.LAMP;
        }
        if (wx >= 15 && wx <= 17 && wz >= -65 && wz <= -63) {
          layFoundation(lx, northVBaseH, lz, BLOCKS.COBBLESTONE);
          for (let cy = northVBaseH + 1; cy <= northVBaseH + 4; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
          if (wx === 16 && wz === -64) {
            this.data[this._idx(lx, northVBaseH - 1, lz)] = BLOCKS.WATER;
            this.data[this._idx(lx, northVBaseH, lz)] = BLOCKS.WATER;
          } else {
            this.data[this._idx(lx, northVBaseH, lz)] = BLOCKS.COBBLESTONE;
            this.data[this._idx(lx, northVBaseH + 1, lz)] = BLOCKS.COBBLESTONE;
          }
          this.data[this._idx(lx, northVBaseH + 4, lz)] = BLOCKS.PLANKS;
        }

        // POI: Doğu Orman Çiftçi Köyü & Pazarı (X: 61..91, Z: 15..41)
        if (wx >= 61 && wx <= 91 && wz >= 15 && wz <= 41 && !this.world.isProtected(wx, wz)) {
          // Cross Avenues & Orman Pazarı Plaza (X: 70..81, Z: 22..33)
          const onEastVillageCrossNS = wx >= 75 && wx <= 76 && wz >= 16 && wz <= 40;
          const onEastPlaza = wx >= 70 && wx <= 81 && wz >= 22 && wz <= 33;
          const onEastHouseConnector =
            (wx === 66 && wz >= 22 && wz <= 26) ||
            (wx === 85 && wz >= 22 && wz <= 26) ||
            (wx === 66 && wz >= 29 && wz <= 32);

          if (onEastVillageCrossNS || onEastPlaza || onEastHouseConnector) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this.data[this._idx(lx, eastVBaseH, lz)] =
              onEastPlaza && (wx === 75 || wx === 76 || wz === 27 || wz === 28)
                ? BLOCKS.COBBLESTONE
                : onEastPlaza && (wx === 70 || wx === 81 || wz === 22 || wz === 33)
                  ? BLOCKS.WHITE_QUARTZ
                  : BLOCKS.COBBLESTONE;
            for (let cy = eastVBaseH + 1; cy <= eastVBaseH + 3; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }
          }

          // 3 Colorful Market Stalls in Orman Pazarı Meydanı
          if (wx >= 70 && wx <= 74 && wz >= 21 && wz <= 25) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeMarketStallCell(
              lx,
              lz,
              wx,
              wz,
              eastVBaseH,
              70,
              74,
              21,
              25,
              'S',
              BLOCKS.CORAL_RED,
              BLOCKS.CORAL_YELLOW,
              BLOCKS.CORAL_PINK
            );
          }
          if (wx >= 78 && wx <= 82 && wz >= 21 && wz <= 25) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeMarketStallCell(
              lx,
              lz,
              wx,
              wz,
              eastVBaseH,
              78,
              82,
              21,
              25,
              'S',
              BLOCKS.CORAL_PURPLE,
              BLOCKS.WHITE_QUARTZ,
              BLOCKS.CORAL_BLUE
            );
          }
          if (wx >= 70 && wx <= 74 && wz >= 30 && wz <= 34) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeMarketStallCell(
              lx,
              lz,
              wx,
              wz,
              eastVBaseH,
              70,
              74,
              30,
              34,
              'N',
              BLOCKS.BRICK,
              BLOCKS.SAND,
              BLOCKS.CORAL_PINK
            );
          }

          // Plaza Lanterns
          if (
            (wx === 74 && wz === 26) ||
            (wx === 77 && wz === 26) ||
            (wx === 74 && wz === 29) ||
            (wx === 77 && wz === 29)
          ) {
            this.data[this._idx(lx, eastVBaseH, lz)] = BLOCKS.COBBLESTONE;
            this.data[this._idx(lx, eastVBaseH + 1, lz)] = BLOCKS.GARDEN_LANTERN;
          }

          // 3 Forest Farmer Cottages
          if (wx >= 63 && wx <= 69 && wz >= 15 && wz <= 21) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeVillageHouseCell(lx, lz, wx, wz, eastVBaseH, 63, 69, 15, 21, 66, 21, 'farmer');
          }
          if (wx >= 82 && wx <= 88 && wz >= 15 && wz <= 21) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeVillageHouseCell(lx, lz, wx, wz, eastVBaseH, 82, 88, 15, 21, 85, 21, 'merchant');
          }
          if (wx >= 63 && wx <= 69 && wz >= 33 && wz <= 39) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.COBBLESTONE);
            this._placeVillageHouseCell(lx, lz, wx, wz, eastVBaseH, 63, 69, 33, 39, 66, 33, 'villager');
          }

          // Irrigated Forest Farm Garden (X: 81..89, Z: 32..40)
          if (wx >= 81 && wx <= 89 && wz >= 32 && wz <= 40) {
            layFoundation(lx, eastVBaseH, lz, BLOCKS.DIRT);
            for (let cy = eastVBaseH + 1; cy <= eastVBaseH + 3; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }
            this.data[this._idx(lx, eastVBaseH, lz)] = BLOCKS.GRASS;
            const isEdge = wx === 81 || wx === 89 || wz === 32 || wz === 40;
            const isGate = wz === 32 && wx === 85;
            if (isGate) {
              this.data[this._idx(lx, eastVBaseH, lz)] = BLOCKS.COBBLESTONE;
            } else if (isEdge) {
              this.data[this._idx(lx, eastVBaseH + 1, lz)] = BLOCKS.FENCE;
            } else if (wx === 85 && wz >= 33 && wz <= 39) {
              this.data[this._idx(lx, eastVBaseH - 1, lz)] = BLOCKS.SAND;
              this.data[this._idx(lx, eastVBaseH, lz)] = BLOCKS.WATER;
            } else if (wx >= 82 && wx <= 88 && wz >= 33 && wz <= 39) {
              this.data[this._idx(lx, eastVBaseH, lz)] = BLOCKS.FARMLAND_WET;
              this.data[this._idx(lx, eastVBaseH + 1, lz)] =
                wz <= 35 ? BLOCKS.WHEAT_2 : wz <= 37 ? BLOCKS.CARROT_2 : BLOCKS.POTATO_2;
            }
          }

          // Framing Forest Trees at village corners (well off roads & houses)
          if (
            (wx === 61 && wz === 15) ||
            (wx === 90 && wz === 15) ||
            (wx === 61 && wz === 41) ||
            (wx === 91 && wz === 41)
          ) {
            const isBirch = wx === 90 || wx === 61;
            const trunk = isBirch ? BLOCKS.BIRCH_WOOD : BLOCKS.WOOD;
            for (let ty = 1; ty <= 4; ty++) {
              this.data[this._idx(lx, eastVBaseH + ty, lz)] = trunk;
            }
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                const tx = lx + ox;
                const tz = lz + oz;
                if (tx >= 0 && tx < CHUNK_SIZE && tz >= 0 && tz < CHUNK_SIZE) {
                  if (this.getBlock(tx, eastVBaseH + 4, tz) === BLOCKS.AIR) {
                    this.data[this._idx(tx, eastVBaseH + 4, tz)] = BLOCKS.LEAVES;
                  }
                  if (Math.abs(ox) + Math.abs(oz) <= 1) {
                    this.data[this._idx(tx, eastVBaseH + 5, tz)] = BLOCKS.LEAVES;
                  }
                }
              }
            }
          }
        }

        // POI: Gizli Orman Tapınağı (-18, 68)
        if (wx >= -23 && wx <= -13 && wz >= 63 && wz <= 73) {
          layFoundation(lx, templeBaseH, lz, BLOCKS.COBBLESTONE);
          this.data[this._idx(lx, templeBaseH, lz)] = (wx + wz) % 2 === 0 ? BLOCKS.COBBLESTONE : BLOCKS.BRICK;
          for (let cy = templeBaseH + 1; cy <= templeBaseH + 5; cy++) {
            this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
          }
          const isCornerPillar = (wx === -23 || wx === -13) && (wz === 63 || wz === 73);
          const isInnerPillar = (wx === -21 || wx === -15) && (wz === 65 || wz === 71);
          if (isCornerPillar || isInnerPillar) {
            for (let cy = templeBaseH + 1; cy <= templeBaseH + 4; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.COBBLESTONE;
            }
          }
          if (wx === -22 && wz === 64) this.data[this._idx(lx, templeBaseH + 1, lz)] = BLOCKS.LAMP;
          if (wx === -14 && wz === 64) this.data[this._idx(lx, templeBaseH + 1, lz)] = BLOCKS.LAMP;
          if (wx === -18 && wz === 68) this.data[this._idx(lx, templeBaseH + 1, lz)] = BLOCKS.GOLD_ORE;
          if (wx === -18 && wz === 70) this.data[this._idx(lx, templeBaseH + 1, lz)] = BLOCKS.CHEST;
          if ((wx === -23 || wx === -13 || wz === 73) && (wx >= -21 && wx <= -15) && wz >= 65) {
            this.data[this._idx(lx, templeBaseH + 5, lz)] = BLOCKS.COBBLESTONE;
          }
        }

        // POI: Zengin Maden Mağarası (58, -56) — Upper gallery + deep vertical mine chasm (down to y=6) with slippery steps & rich veins
        if (wx >= 54 && wx <= 62 && wz >= -62 && wz <= -52) {
          layFoundation(lx, mineBaseH, lz, BLOCKS.STONE);
          const isSideWall = wx === 54 || wx === 62 || wz === -62;
          const inShaftPit = wx >= 56 && wx <= 60 && wz >= -60 && wz <= -55;
          const isShaftWall = !inShaftPit && wx >= 55 && wx <= 61 && wz >= -61 && wz <= -54;

          // Carve deep mine chasm from y=6 up to mineBaseH + 4
          if (inShaftPit) {
            this.data[this._idx(lx, 5, lz)] = BLOCKS.STONE;
            this.data[this._idx(lx, 6, lz)] =
              (wx === 57 || wx === 59) && wz >= -59 ? BLOCKS.SLIPPERY_STONE : BLOCKS.COBBLESTONE;

            for (let cy = 7; cy <= mineBaseH + 4; cy++) {
              this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
            }

            // Slippery stepped ledges along shaft edges creating real fall-risk descent
            if (wx === 56 && wz === -56) {
              for (let cy = 7; cy <= mineBaseH - 3; cy++) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.SLIPPERY_STONE;
              }
              this.data[this._idx(lx, mineBaseH - 2, lz)] = BLOCKS.SLIPPERY_STONE;
            }
            if (wx === 60 && wz === -57) {
              for (let cy = 7; cy <= mineBaseH - 6; cy++) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.SLIPPERY_STONE;
              }
            }
            if (wx === 57 && wz === -59 && mineBaseH > 15) {
              for (let cy = 7; cy <= 12; cy++) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.SLIPPERY_STONE;
              }
            }
            // Top wooden safety ledge overlooking chasm + partial starter ladder down first 3 blocks
            if (wx === 56 && wz === -55) {
              this.data[this._idx(lx, mineBaseH, lz)] = BLOCKS.PLANKS;
            }
            if (wx === 56 && wz === -57) {
              for (let cy = Math.max(8, mineBaseH - 2); cy <= mineBaseH; cy++) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.LADDER;
              }
            }
            // Deep bottom lamps & treasure chest at y=7
            if (wx === 58 && wz === -60) {
              this.data[this._idx(lx, 7, lz)] = BLOCKS.CHEST;
            }
            if (wx === 56 && wz === -60) {
              this.data[this._idx(lx, 7, lz)] = BLOCKS.LAMP;
            }
            if (wx === 60 && wz === -55) {
              this.data[this._idx(lx, 7, lz)] = BLOCKS.LAMP;
            }
            // Exposed deep emerald/diamond vein blocks at cavern floor
            if (wx === 59 && wz === -60) {
              this.data[this._idx(lx, 7, lz)] = BLOCKS.DIAMOND_ORE;
            }
            if (wx === 57 && wz === -60) {
              this.data[this._idx(lx, 7, lz)] = BLOCKS.EMERALD_ORE;
            }
          } else {
            this.data[this._idx(lx, mineBaseH, lz)] =
              wx === 55 && wz >= -59 && wz <= -55 ? BLOCKS.SLIPPERY_STONE : BLOCKS.COBBLESTONE;

            if (isShaftWall) {
              for (let cy = 7; cy < mineBaseH; cy++) {
                const veinHash = Math.abs((wx * 31 + cy * 17 + wz * 13) % 19);
                if (cy <= 13 && veinHash === 0) this.data[this._idx(lx, cy, lz)] = BLOCKS.DIAMOND_ORE;
                else if (cy <= 17 && veinHash === 1) this.data[this._idx(lx, cy, lz)] = BLOCKS.EMERALD_ORE;
                else if (cy <= 21 && veinHash === 2) this.data[this._idx(lx, cy, lz)] = BLOCKS.GOLD_ORE;
                else if (veinHash <= 5) this.data[this._idx(lx, cy, lz)] = BLOCKS.IRON_ORE;
                else if (cy <= 15 && veinHash === 6) this.data[this._idx(lx, cy, lz)] = BLOCKS.SLIPPERY_STONE;
                else this.data[this._idx(lx, cy, lz)] = BLOCKS.STONE;
              }
            }

            for (let cy = mineBaseH + 1; cy <= mineBaseH + 4; cy++) {
              if (isSideWall) {
                if ((wx + cy + wz) % 9 === 0) this.data[this._idx(lx, cy, lz)] = BLOCKS.EMERALD_ORE;
                else if ((wx + cy + wz) % 7 === 0) this.data[this._idx(lx, cy, lz)] = BLOCKS.DIAMOND_ORE;
                else if ((wx + cy) % 5 === 0) this.data[this._idx(lx, cy, lz)] = BLOCKS.GOLD_ORE;
                else if ((wz + cy) % 3 === 0) this.data[this._idx(lx, cy, lz)] = BLOCKS.IRON_ORE;
                else this.data[this._idx(lx, cy, lz)] = BLOCKS.STONE;
              } else if (cy === mineBaseH + 4) {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.STONE;
              } else {
                this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
              }
            }
          }

          if ((wx === 55 || wx === 61) && (wz === -53 || wz === -58)) {
            this.data[this._idx(lx, mineBaseH + 1, lz)] = BLOCKS.WOOD;
            this.data[this._idx(lx, mineBaseH + 2, lz)] = BLOCKS.WOOD;
            this.data[this._idx(lx, mineBaseH + 3, lz)] = BLOCKS.WOOD;
          }
          if (wx === 56 && wz === -53) this.data[this._idx(lx, mineBaseH + 1, lz)] = BLOCKS.LAMP;
          if (wx === 61 && wz === -56) this.data[this._idx(lx, mineBaseH + 1, lz)] = BLOCKS.LAMP;
          if (wx === 55 && wz === -54) this.data[this._idx(lx, mineBaseH + 1, lz)] = BLOCKS.SIGN;
        }

        // POI: Uzak Mercan Adası (-54, -26)
        if (wx === -54 && wz === -26) {
          layFoundation(lx, islandBaseH, lz, BLOCKS.SAND);
          this.data[this._idx(lx, islandBaseH + 1, lz)] = BLOCKS.CHEST;
        }
        if (wx === -52 && wz === -25) {
          layFoundation(lx, islandBaseH, lz, BLOCKS.SAND);
          this.data[this._idx(lx, islandBaseH + 1, lz)] = BLOCKS.WOOD;
          this.data[this._idx(lx, islandBaseH + 2, lz)] = BLOCKS.WOOD;
          this.data[this._idx(lx, islandBaseH + 3, lz)] = BLOCKS.WOOD;
          this.data[this._idx(lx, islandBaseH + 4, lz)] = BLOCKS.LEAVES;
        }
        if (wx === -55 && wz === -27) {
          layFoundation(lx, islandBaseH, lz, BLOCKS.SAND);
          this.data[this._idx(lx, islandBaseH + 1, lz)] = BLOCKS.LAMP;
        }

        // POI: Yeşil Seyir Tepesi Gözlem Feneri (108, -64)
        if (wx >= 106 && wx <= 110 && wz >= -66 && wz <= -62) {
          layFoundation(lx, peakBaseH, lz, BLOCKS.DIRT);
          this.data[this._idx(lx, peakBaseH, lz)] = (wx === 108 && wz === -64) ? BLOCKS.COBBLESTONE : BLOCKS.GRASS;
          this.data[this._idx(lx, peakBaseH + 1, lz)] = BLOCKS.AIR;
          this.data[this._idx(lx, peakBaseH + 2, lz)] = BLOCKS.AIR;
          if (wx === 108 && wz === -64) {
            this.data[this._idx(lx, peakBaseH + 1, lz)] = BLOCKS.WHITE_QUARTZ;
            this.data[this._idx(lx, peakBaseH + 2, lz)] = BLOCKS.STAR_LAMP;
          }
          if (wx === 107 && wz === -64) {
            this.data[this._idx(lx, peakBaseH + 1, lz)] = BLOCKS.CHEST;
          }
        }
      }
    }

    // POI: Batık Gemi (Sunken Shipwreck at wx: -59..-41, wz: 22..30) & Deep Seabed Coral Reefs
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (this.world.isProtected(wx, wz)) continue;

        const inShipFootprint = wx >= -59 && wx <= -41 && wz >= 22 && wz <= 30;
        if (inShipFootprint) {
          const shipBaseY = 1;
          const dz = Math.abs(wz - 26);
          const halfWidth = wx <= -56 ? Math.max(1, 4 - (-56 - wx)) : wx >= -44 ? 3 : 4;
          if (dz <= halfWidth) {
            const isBow = wx <= -55;
            const isStern = wx >= -45;
            const deckY = isStern ? shipBaseY + 4 : isBow ? shipBaseY + 3 : shipBaseY + 1;
            const rimY = isStern ? shipBaseY + 6 : isBow ? shipBaseY + 5 : shipBaseY + 3;
            const isHullEdge =
              dz === halfWidth ||
              wx === -41 ||
              (wx === -59 && dz === 0) ||
              (wx === -45 && dz >= 1);

            for (let y = 1; y < shipBaseY; y++) {
              this.data[this._idx(lx, y, lz)] = BLOCKS.SAND;
            }
            for (let y = shipBaseY; y <= Math.max(SEA_LEVEL, rimY + 10); y++) {
              this.data[this._idx(lx, y, lz)] = y <= SEA_LEVEL ? BLOCKS.WATER : BLOCKS.AIR;
            }

            // Keel & lower hold walls
            if (isHullEdge || dz <= 1) {
              this.data[this._idx(lx, shipBaseY, lz)] = BLOCKS.WOOD;
            } else {
              this.data[this._idx(lx, shipBaseY, lz)] = BLOCKS.PLANKS;
            }

            // Hold walls / open ruined hull planks
            for (let y = shipBaseY + 1; y < deckY; y++) {
              if (isHullEdge) {
                const holeNoise = noise.hash2D(wx * 2.1 + y, wz * 3.7);
                if (holeNoise < 0.84) {
                  this.data[this._idx(lx, y, lz)] = (wx + y) % 4 === 0 ? BLOCKS.WOOD : BLOCKS.PLANKS;
                }
              }
            }

            // Deck floor (with weathered holes amidships so players can swim into the hold)
            const holdOpen = !isBow && !isStern && dz <= 1 && wx >= -52 && wx <= -48;
            if (!holdOpen) {
              this.data[this._idx(lx, deckY, lz)] = (wx + wz) % 5 === 0 ? BLOCKS.BIRCH_WOOD : BLOCKS.PLANKS;
            }

            // Gunwale / railing
            if (isHullEdge) {
              const railHole = noise.hash2D(wx * 4.3, wz * 2.9) > 0.78;
              if (!railHole) {
                this.data[this._idx(lx, deckY + 1, lz)] = BLOCKS.PLANKS;
                if (rimY >= deckY + 2 && (wx + wz) % 2 === 0) {
                  this.data[this._idx(lx, deckY + 2, lz)] = BLOCKS.FENCE;
                }
              }
            }

            // Broken masts & crow's nest spars
            if (wx === -53 && wz === 26) {
              for (let my = shipBaseY + 1; my <= 10; my++) {
                this.data[this._idx(lx, my, lz)] = BLOCKS.WOOD;
              }
            }
            if (wx === -46 && wz === 26) {
              for (let my = shipBaseY + 1; my <= 12; my++) {
                this.data[this._idx(lx, my, lz)] = BLOCKS.WOOD;
              }
            }
            if ((wx === -53 || wx === -46) && wz >= 24 && wz <= 28 && wz !== 26) {
              const yardY = wx === -53 ? 8 : 10;
              this.data[this._idx(lx, yardY, lz)] = BLOCKS.WOOD;
            }

            // Shipwreck glow lanterns & treasure chests
            if ((wx === -55 && wz === 26) || (wx === -47 && wz === 24) || (wx === -42 && wz === 26)) {
              this.data[this._idx(lx, deckY + 1, lz)] = BLOCKS.SEA_LANTERN;
            }
            if (wx === -50 && wz === 27) {
              this.data[this._idx(lx, shipBaseY + 1, lz)] = BLOCKS.SEA_LANTERN;
            }
            if (wx === -56 && wz === 26) {
              this.data[this._idx(lx, deckY + 1, lz)] = BLOCKS.CHEST;
            }
            if (wx === -50 && wz === 25) {
              this.data[this._idx(lx, shipBaseY + 1, lz)] = BLOCKS.CHEST;
            }
            if (wx === -43 && wz === 26) {
              this.data[this._idx(lx, deckY + 1, lz)] = BLOCKS.CHEST;
            }
          }
          continue;
        }

        // Deep Seabed Coral Reefs (sparse isolated reef islets ~80% thinned so most seabed stays sandy & clear)
        const height = heights[lx + lz * CHUNK_SIZE];
        const distIsland = Math.hypot(wx + 54, wz + 26);
        if (
          height <= SEA_LEVEL - 4 &&
          distIsland >= 18 &&
          this.getBlock(lx, height + 1, lz) === BLOCKS.WATER
        ) {
          const reefIslandMask = noise.fbm(wx * 0.042 + 9.1, wz * 0.042 - 6.4, 2);
          const reefNoise = noise.fbm(wx * 0.12 + 4.3, wz * 0.12 - 7.1, 2);
          const pick = noise.hash2D(wx * 1.93, wz * 3.17);
          const corals = [
            BLOCKS.CORAL_RED,
            BLOCKS.CORAL_PURPLE,
            BLOCKS.CORAL_YELLOW,
            BLOCKS.CORAL_PINK,
            BLOCKS.CORAL_BLUE,
          ];

          if (reefIslandMask > 0.65 && reefNoise > 0.56 && pick > 0.66) {
            const coralId = corals[Math.floor((pick * 37) % corals.length)];
            const clusterH = pick > 0.89 ? 2 : 1;
            for (let cy = 1; cy <= clusterH; cy++) {
              if (height + cy < SEA_LEVEL - 1) {
                this.data[this._idx(lx, height + cy, lz)] = coralId;
              }
            }
            if (pick > 0.94 && height + clusterH + 1 < SEA_LEVEL - 1) {
              this.data[this._idx(lx, height + clusterH + 1, lz)] = BLOCKS.SEA_LANTERN;
            }
          } else if (reefIslandMask > 0.64 && reefNoise > 0.55 && pick < 0.045 && height + 1 < SEA_LEVEL - 1) {
            this.data[this._idx(lx, height + 1, lz)] = BLOCKS.PRISMARINE_BLOCK;
          } else if (pick > 0.34 && pick < 0.40) {
            const grassH = pick > 0.38 ? 2 : 1;
            for (let gy = 1; gy <= grassH; gy++) {
              if (height + gy < SEA_LEVEL - 1) {
                this.data[this._idx(lx, height + gy, lz)] = BLOCKS.SEAGRASS;
              }
            }
          } else if (reefIslandMask > 0.62 && pick >= 0.44 && pick < 0.452 && height + 1 < SEA_LEVEL - 1) {
            this.data[this._idx(lx, height + 1, lz)] = BLOCKS.SEA_LANTERN;
          }
        }
      }
    }

    // POI: Masalsı Deniz & Liman Şehri (X: -66..18, Z: 96..156)
    this._generateHarborCity(wxBase, wzBase, heights, noise);

    // POI: Masalsı Kristal Maden Şehri & Büyük Maden Ocağı (X: 84..148, Z: 74..138)
    this._generateCrystalCity(wxBase, wzBase, heights, noise);

    // POI: Kuzeyde Peri Sarayı (X: -6..38, Z: -146..-102)
    this._generateFairytaleCastle(wxBase, wzBase);

    // Ana Kasaba Yanı Renkli Lunapark (X: 18..46, Z: 48..76) + Demiryolu Ray Yatağı & Nehir Köprüleri
    this._generateTownLunaparkAndRails(wxBase, wzBase, heights);

    // Kasaba Hastanesi, Liman Deposu & Haritada Görünmeyen Gizli Yeraltı Tünelleri / Mahzen / Sığınak
    this._generateHospitalWarehouseAndSecretTunnels(wxBase, wzBase);

    // Natural Flower Meadows, Roadside Borders & House/City Gardens (never overwrites structures or user overrides)
    this._populateFlowers(wxBase, wzBase, heights, noise);

    // Record naturally generated world chests BEFORE user overrides, then apply saved edits
    this.generatedChestKeys.clear();
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          const idx = this._idx(lx, y, lz);
          if (this.data[idx] === BLOCKS.CHEST) {
            this.generatedChestKeys.add(`${wx},${y},${wz}`);
          }
          const override = overrides.get(`${wx},${y},${wz}`);
          if (override !== undefined) {
            this.data[idx] = override;
          }
          this._trackBlockIndex(idx, this.data[idx]);
        }
      }
    }

    this.dirty = true;
  }

  private _placeVillageHouseCell(
    lx: number,
    lz: number,
    wx: number,
    wz: number,
    baseH: number,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    doorX: number,
    doorZ: number,
    type: 'farmer' | 'merchant' | 'blacksmith' | 'villager'
  ): void {
    this.data[this._idx(lx, baseH, lz)] = BLOCKS.PLANKS;
    for (let cy = baseH + 1; cy <= baseH + 4; cy++) {
      this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
    }

    const isEdgeX = wx === x0 || wx === x1;
    const isEdgeZ = wz === z0 || wz === z1;
    const isDoor = wx === doorX && wz === doorZ;

    if (isDoor) {
      this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.DOOR_CLOSED;
      this.data[this._idx(lx, baseH + 3, lz)] = BLOCKS.PLANKS;
    } else if (isEdgeX || isEdgeZ) {
      const isCorner = isEdgeX && isEdgeZ;
      const wallBase = type === 'blacksmith' ? BLOCKS.COBBLESTONE : BLOCKS.PLANKS;
      this.data[this._idx(lx, baseH + 1, lz)] = isCorner ? BLOCKS.WOOD : BLOCKS.COBBLESTONE;
      const isWindow =
        !isCorner &&
        ((isEdgeX && Math.abs(wz - Math.floor((z0 + z1) / 2)) === 0) ||
          (isEdgeZ && Math.abs(wx - Math.floor((x0 + x1) / 2)) === 1));
      this.data[this._idx(lx, baseH + 2, lz)] = isCorner ? BLOCKS.WOOD : isWindow ? BLOCKS.GLASS : wallBase;
      this.data[this._idx(lx, baseH + 3, lz)] = BLOCKS.WOOD;
    }

    this.data[this._idx(lx, baseH + 4, lz)] = type === 'merchant' ? BLOCKS.BRICK : BLOCKS.PLANKS;

    const dx = wx - x0;
    const dz = wz - z0;
    if (type === 'farmer') {
      if (dx === 1 && dz === 1) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.BED;
      if (dx === 5 && dz === 1) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      if (dx === 5 && dz === 2) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.DRAWER;
      if (dx === 1 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.TABLE;
      if (dx === 2 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHAIR;
      if (dx === 5 && dz === 4) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.LAMP;
    } else if (type === 'merchant') {
      if (dx === 1 && dz === 1) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.BED;
      if (dx === 5 && dz === 1) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.WARDROBE;
      if (dx === 6 && dz === 1) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      if (dx === 1 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.COUNTER;
      if (dx === 4 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.TABLE;
      if (dx === 6 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.LAMP;
    } else if (type === 'blacksmith') {
      if (dx === 1 && dz === 6) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.OVEN_ON;
      if (dx === 2 && dz === 6) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.OVEN_ON;
      if (dx === 3 && dz === 6) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.COUNTER;
      if (dx === 6 && dz === 6) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      if (dx === 6 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.BED;
      if (dx === 1 && dz === 2) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.LAMP;
      if (dx === 2 && dz === 3) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.TABLE;
    } else {
      if (dx === 1 && dz === 5) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.BED;
      if (dx === 4 && dz === 5) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.SOFA;
      if (dx === 1 && dz === 2) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.TABLE;
      if (dx === 2 && dz === 2) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHAIR;
      if (dx === 5 && dz === 2) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      if (dx === 5 && dz === 4) this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.LAMP;
    }
  }

  private _placeMarketStallCell(
    lx: number,
    lz: number,
    wx: number,
    wz: number,
    baseH: number,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    openSide: 'N' | 'S',
    awningA: number,
    awningB: number,
    flowerBlock: number
  ): void {
    this.data[this._idx(lx, baseH, lz)] = BLOCKS.COBBLESTONE;
    for (let cy = baseH + 1; cy <= baseH + 4; cy++) {
      this.data[this._idx(lx, cy, lz)] = BLOCKS.AIR;
    }

    const isPost = (wx === x0 || wx === x1) && (wz === z0 || wz === z1);
    if (isPost) {
      this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.WOOD;
      this.data[this._idx(lx, baseH + 2, lz)] = BLOCKS.WOOD;
      this.data[this._idx(lx, baseH + 3, lz)] = BLOCKS.WOOD;
    }

    const frontZ = openSide === 'S' ? z1 : z0;
    const backZ = openSide === 'S' ? z0 : z1;
    const midZ = Math.floor((z0 + z1) / 2);

    // Front counter with colorful displays & crates
    if (wz === frontZ && wx > x0 && wx < x1) {
      this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.COUNTER;
      if (wx === x0 + 1) {
        this.data[this._idx(lx, baseH + 2, lz)] = BLOCKS.CAKE_STAND;
      } else if (wx === x1 - 1) {
        this.data[this._idx(lx, baseH + 2, lz)] = flowerBlock;
      }
    }

    // Back crates, flower planters & lanterns
    if (wz === backZ && wx > x0 && wx < x1) {
      if (wx === x0 + 1) {
        this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      } else if (wx === x0 + 2) {
        this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.TABLE;
        this.data[this._idx(lx, baseH + 2, lz)] = flowerBlock;
      } else if (wx === x1 - 1) {
        this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.GARDEN_LANTERN;
      } else {
        this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.CHEST;
      }
    }

    // Side flower stand shelf
    if (wz === midZ && wx === x0 + 1) {
      this.data[this._idx(lx, baseH + 1, lz)] = BLOCKS.STAR_LAMP;
    }

    // Striped colorful tent canopy overhead
    this.data[this._idx(lx, baseH + 4, lz)] = (wx + wz) % 2 === 0 ? awningA : awningB;
  }

  private _generateHarborCity(
    wxBase: number,
    wzBase: number,
    heights: Int16Array,
    noise: TerrainNoise
  ): void {
    // Skip entire chunk immediately if outside expanded Deniz & Liman Şehri footprint (X: -78..42, Z: 88..178)
    if (
      wxBase + CHUNK_SIZE - 1 < -78 ||
      wxBase > 42 ||
      wzBase + CHUNK_SIZE - 1 < 88 ||
      wzBase > 178
    ) {
      return;
    }

    const setAt = (lx: number, y: number, lz: number, id: number) => {
      if (y >= 1 && y < CHUNK_HEIGHT) {
        this.data[this._idx(lx, y, lz)] = id;
      }
    };

    const placeHarborHouseCell = (
      lx: number,
      lz: number,
      wx: number,
      wz: number,
      baseH: number,
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      doorX: number,
      doorZ: number,
      kind: 'villa' | 'inn' | 'boutique' | 'keeper' | 'mansion' | 'bakery' | 'studio'
    ) => {
      const stories = kind === 'villa' || kind === 'mansion' ? 2 : 1;
      const topWallY = baseH + (stories === 2 ? 8 : 4);

      for (let fy = Math.max(1, baseH - 2); fy < baseH; fy++) {
        setAt(lx, fy, lz, BLOCKS.COBBLESTONE);
      }
      setAt(lx, baseH, lz, BLOCKS.PLANKS);
      for (let cy = baseH + 1; cy <= topWallY + 4; cy++) {
        setAt(lx, cy, lz, BLOCKS.AIR);
      }

      const isEdgeX = wx === x0 || wx === x1;
      const isEdgeZ = wz === z0 || wz === z1;
      const isCorner = isEdgeX && isEdgeZ;
      const isDoor = wx === doorX && wz === doorZ;
      const midX = Math.floor((x0 + x1) / 2);
      const midZ = Math.floor((z0 + z1) / 2);

      // Floor 1 Walls (white quartz + prismarine corners + large windows)
      if (isDoor) {
        setAt(lx, baseH + 1, lz, BLOCKS.DOOR_CLOSED);
        setAt(lx, baseH + 3, lz, BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseH + 4, lz, BLOCKS.WHITE_QUARTZ);
      } else if (isEdgeX || isEdgeZ) {
        const isWin =
          !isCorner &&
          ((isEdgeX && Math.abs(wz - midZ) <= 1) || (isEdgeZ && Math.abs(wx - midX) <= 1));
        setAt(lx, baseH + 1, lz, isCorner ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseH + 2, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseH + 3, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseH + 4, lz, BLOCKS.WHITE_QUARTZ);
      }

      // Second story for Villas & Mansions
      if (stories === 2) {
        const isStairHole = wx === x1 - 1 && (wz === z0 + 1 || wz === z0 + 2);
        if (!isStairHole) {
          setAt(lx, baseH + 4, lz, isEdgeX || isEdgeZ ? BLOCKS.WHITE_QUARTZ : BLOCKS.PLANKS);
        }
        if (isEdgeX || isEdgeZ) {
          const isWin2 =
            !isCorner &&
            ((isEdgeX && Math.abs(wz - midZ) <= 1) || (isEdgeZ && Math.abs(wx - midX) <= 1));
          setAt(lx, baseH + 5, lz, isCorner ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.WHITE_QUARTZ);
          setAt(lx, baseH + 6, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin2 ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
          setAt(lx, baseH + 7, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin2 ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
          setAt(lx, baseH + 8, lz, BLOCKS.WHITE_QUARTZ);
        } else {
          setAt(lx, baseH + 8, lz, BLOCKS.PLANKS);
        }
      }

      // Stepped Fairytale Blue Tile Roof
      const distEdge = Math.min(wx - x0, x1 - wx, wz - z0, z1 - wz);
      const roofBaseY = topWallY + 1;
      setAt(lx, roofBaseY, lz, BLOCKS.BLUE_ROOF_TILE);
      if (distEdge >= 1) {
        setAt(lx, roofBaseY + 1, lz, BLOCKS.BLUE_ROOF_TILE);
      }
      if (distEdge >= 2) {
        setAt(lx, roofBaseY + 2, lz, BLOCKS.BLUE_ROOF_TILE);
      }
      if (wx === midX && wz === midZ) {
        setAt(lx, roofBaseY + 3, lz, BLOCKS.GARDEN_LANTERN);
      }

      // Furnished Interior
      const dx = wx - x0;
      const dz = wz - z0;
      if (kind === 'villa' || kind === 'mansion') {
        if (dx === 1 && dz === 1) setAt(lx, baseH + 1, lz, BLOCKS.AQUARIUM);
        if (dx === 2 && dz === 1) setAt(lx, baseH + 1, lz, BLOCKS.COUNTER);
        if (dx === 3 && dz === 3) setAt(lx, baseH + 1, lz, BLOCKS.TABLE);
        if (dx === 2 && dz === 3) setAt(lx, baseH + 1, lz, BLOCKS.CHAIR);
        if (dx === 4 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.SOFA);
        if (dx === 5 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
        if (dx === 1 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.LAMP);
        if (wx === x1 - 1 && wz === z0 + 1) {
          for (let ly = baseH + 1; ly <= baseH + 4; ly++) {
            setAt(lx, ly, lz, BLOCKS.LADDER);
          }
        }
        if (dx === 2 && dz === 5) setAt(lx, baseH + 5, lz, BLOCKS.ROYAL_BED);
        if (dx === 1 && dz === 4) setAt(lx, baseH + 5, lz, BLOCKS.WARDROBE);
        if (dx === 3 && dz === 2) setAt(lx, baseH + 5, lz, BLOCKS.CHEST);
        if (dx === 4 && dz === 3) setAt(lx, baseH + 5, lz, BLOCKS.STAR_LAMP);
      } else if (kind === 'inn' || kind === 'bakery') {
        if (dx === 1 && dz === 1) setAt(lx, baseH + 1, lz, BLOCKS.OVEN_ON);
        if (dx === 2 && dz === 1) setAt(lx, baseH + 1, lz, BLOCKS.FRIDGE);
        if (dx === 3 && dz === 1) setAt(lx, baseH + 1, lz, BLOCKS.COUNTER);
        if (dx === 3 && dz === 2) setAt(lx, baseH + 2, lz, BLOCKS.CAKE_STAND);
        if (dx === 4 && dz === 3) setAt(lx, baseH + 1, lz, BLOCKS.TABLE);
        if (dx === 5 && dz === 3) setAt(lx, baseH + 1, lz, BLOCKS.CHAIR);
        if (dx === 5 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.BED);
        if (dx === 3 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
        if (dx === 1 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.LAMP);
      } else if (kind === 'boutique' || kind === 'studio') {
        if (dx === 1 && dz === 2) setAt(lx, baseH + 1, lz, kind === 'studio' ? BLOCKS.GRAND_PIANO : BLOCKS.AQUARIUM);
        if (dx === 5 && dz === 2) setAt(lx, baseH + 1, lz, BLOCKS.COUNTER);
        if (dx === 4 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.WARDROBE);
        if (dx === 2 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
        if (dx === 3 && dz === 4) setAt(lx, baseH + 1, lz, kind === 'boutique' ? BLOCKS.SHIPYARD_TABLE : BLOCKS.TABLE);
        if (dx === 4 && dz === 4) setAt(lx, baseH + 1, lz, BLOCKS.STAR_LAMP);
      } else {
        if (dx === 1 && dz === 2) setAt(lx, baseH + 1, lz, BLOCKS.FIREPLACE);
        if (dx === 2 && dz === 2) setAt(lx, baseH + 1, lz, BLOCKS.SOFA);
        if (dx === 4 && dz === 2) setAt(lx, baseH + 1, lz, BLOCKS.BED);
        if (dx === 5 && dz === 4) setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
        if (dx === 2 && dz === 4) setAt(lx, baseH + 1, lz, BLOCKS.TABLE);
        if (dx === 1 && dz === 5) setAt(lx, baseH + 1, lz, BLOCKS.LAMP);
      }
    };

    const placeHarborStallCell = (
      lx: number,
      lz: number,
      wx: number,
      wz: number,
      baseH: number,
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      openSide: 'N' | 'S',
      awningA: number,
      awningB: number,
      decorBlock: number
    ) => {
      setAt(lx, baseH, lz, BLOCKS.SHELL_MOSAIC);
      for (let cy = baseH + 1; cy <= baseH + 4; cy++) {
        setAt(lx, cy, lz, BLOCKS.AIR);
      }
      const isPost = (wx === x0 || wx === x1) && (wz === z0 || wz === z1);
      if (isPost) {
        setAt(lx, baseH + 1, lz, BLOCKS.BIRCH_WOOD);
        setAt(lx, baseH + 2, lz, BLOCKS.BIRCH_WOOD);
        setAt(lx, baseH + 3, lz, BLOCKS.BIRCH_WOOD);
      }
      const frontZ = openSide === 'S' ? z1 : z0;
      const backZ = openSide === 'S' ? z0 : z1;
      if (wz === frontZ && wx > x0 && wx < x1) {
        setAt(lx, baseH + 1, lz, BLOCKS.COUNTER);
        if (wx === x0 + 1) setAt(lx, baseH + 2, lz, decorBlock);
        if (wx === x1 - 1) setAt(lx, baseH + 2, lz, BLOCKS.GARDEN_LANTERN);
      }
      if (wz === backZ && wx > x0 && wx < x1) {
        if (wx === x0 + 1) setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
        else if (wx === x1 - 1) setAt(lx, baseH + 1, lz, BLOCKS.AQUARIUM);
        else setAt(lx, baseH + 1, lz, BLOCKS.TABLE);
      }
      setAt(lx, baseH + 4, lz, (wx + wz) % 2 === 0 ? awningA : awningB);
    };

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (wx < -76 || wx > 39 || wz < 89 || wz > 179) continue;
        if (this.world.isProtected(wx, wz)) continue;

        // 1. Expanded Harbor Town Terrace (X: -11..38, Z: 90..178)
        if (wx >= -11 && wx <= 38 && wz >= 90 && wz <= 178) {
          const baseH = 19;
          for (let fy = 15; fy < baseH; fy++) {
            setAt(lx, fy, lz, BLOCKS.DIRT);
          }
          setAt(lx, baseH, lz, BLOCKS.GRASS);
          for (let cy = baseH + 1; cy <= 48; cy++) {
            setAt(lx, cy, lz, BLOCKS.AIR);
          }

          // Waterfront Quay Wall (wx === -11, wz: 92..172)
          if (wx === -11 && wz >= 92 && wz <= 172) {
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            if (wz % 6 === 4) {
              setAt(lx, baseH + 1, lz, BLOCKS.GARDEN_LANTERN);
            }
          }

          // Stone & Shell-Mosaic Avenues connecting all 22 buildings
          const onAveNS1 = wx >= 2 && wx <= 3 && wz >= 91 && wz <= 173;
          const onAveNS2 = wx >= 13 && wx <= 14 && wz >= 91 && wz <= 173;
          const onAveNS3 = wx >= 24 && wx <= 25 && wz >= 91 && wz <= 173;
          const onStreetEW1 = wz >= 99 && wz <= 100 && wx >= -10 && wx <= 36;
          const onStreetEW2 = wz >= 107 && wz <= 108 && wx >= -10 && wx <= 14;
          const onStreetEW3 = wz >= 117 && wz <= 118 && wx >= -10 && wx <= 36;
          const onStreetEW4 = wz >= 131 && wz <= 132 && wx >= -10 && wx <= 36;
          const onStreetEW5 = wz >= 141 && wz <= 142 && wx >= -10 && wx <= 14;
          const onStreetEW6 = wz >= 148 && wz <= 149 && wx >= -10 && wx <= 36;
          const onStreetEW7 = wz >= 160 && wz <= 161 && wx >= -10 && wx <= 36;
          const inGrandSquare = wx >= -11 && wx <= 2 && wz >= 116 && wz <= 134;

          if (inGrandSquare) {
            const isRim = wx === -11 || wx === 2 || wz === 116 || wz === 134;
            const isRadial = Math.abs(wx + 4) === Math.abs(wz - 125) || wx === -4 || wz === 125;
            setAt(
              lx,
              baseH,
              lz,
              isRim ? BLOCKS.WHITE_QUARTZ : isRadial ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.SHELL_MOSAIC
            );
          } else if (
            onAveNS1 ||
            onAveNS2 ||
            onAveNS3 ||
            onStreetEW1 ||
            onStreetEW2 ||
            onStreetEW3 ||
            onStreetEW4 ||
            onStreetEW5 ||
            onStreetEW6 ||
            onStreetEW7
          ) {
            setAt(
              lx,
              baseH,
              lz,
              (wx + wz) % 4 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.SHELL_MOSAIC
            );
          }

          // Lighthouse Causeway
          if (wx === -11 && wz >= 102 && wz <= 104) {
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, baseH + 1, lz, BLOCKS.AIR);
          }

          // Central Pearl & Coral Fountain (-5..-3, 124..126)
          if (wx >= -5 && wx <= -3 && wz >= 124 && wz <= 126) {
            if (wx === -4 && wz === 125) {
              setAt(lx, baseH - 1, lz, BLOCKS.SEA_LANTERN);
              setAt(lx, baseH, lz, BLOCKS.WATER);
              setAt(lx, baseH + 1, lz, BLOCKS.PRISMARINE_BLOCK);
              setAt(lx, baseH + 2, lz, BLOCKS.SEA_LANTERN);
            } else {
              const isCorner = (wx === -5 || wx === -3) && (wz === 124 || wz === 126);
              setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
              setAt(lx, baseH + 1, lz, isCorner ? BLOCKS.CORAL_PINK : BLOCKS.PRISMARINE_BLOCK);
            }
          }

          // Harbor Travel Signpost at (-10, 20, 125) flanked by lanterns
          if (wx === -10 && wz === 125) {
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, baseH + 1, lz, BLOCKS.SIGN);
          }
          if (wx === -10 && (wz === 123 || wz === 127)) {
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, baseH + 1, lz, BLOCKS.GARDEN_LANTERN);
          }

          // Boulevard Lanterns & Coral Beds
          if (
            (wx === 1 && (wz === 116 || wz === 121 || wz === 129 || wz === 134)) ||
            (wx === 14 && (wz === 101 || wz === 119 || wz === 130 || wz === 150)) ||
            (wx === 24 && (wz === 101 || wz === 119 || wz === 133 || wz === 150))
          ) {
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, baseH + 1, lz, BLOCKS.GARDEN_LANTERN);
          }
          if (((wx === -9 || wx === -7) && (wz === 118 || wz === 132))) {
            setAt(lx, baseH + 1, lz, (wx + wz) % 2 === 0 ? BLOCKS.CORAL_PINK : BLOCKS.CORAL_BLUE);
          }

          // Grand Square Stalls
          if (wx >= -5 && wx <= -1 && wz >= 117 && wz <= 121) {
            placeHarborStallCell(lx, lz, wx, wz, baseH, -5, -1, 117, 121, 'S', BLOCKS.BLUE_ROOF_TILE, BLOCKS.WHITE_QUARTZ, BLOCKS.CORAL_PINK);
          }
          if (wx >= -5 && wx <= -1 && wz >= 130 && wz <= 134) {
            placeHarborStallCell(lx, lz, wx, wz, baseH, -5, -1, 130, 134, 'N', BLOCKS.PRISMARINE_BLOCK, BLOCKS.WHITE_QUARTZ, BLOCKS.CAKE_STAND);
          }

          // === 20+ FAIRYTALE HARBOR BUILDINGS ===
          // Core 4 Original Mansions & Houses
          if (wx >= 4 && wx <= 12 && wz >= 104 && wz <= 113) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 4, 12, 104, 113, 4, 108, 'villa');
          }
          if (wx >= 4 && wx <= 12 && wz >= 137 && wz <= 146) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 4, 12, 137, 146, 4, 141, 'inn');
          }
          if (wx >= -8 && wx <= -1 && wz >= 139 && wz <= 147) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, -8, -1, 139, 147, -4, 139, 'boutique');
          }
          if (wx >= -8 && wx <= -1 && wz >= 102 && wz <= 110) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, -8, -1, 102, 110, -4, 110, 'keeper');
          }

          // Building 5: Liman Saat Kulesi (Grand Harbor Clock Tower, X: 16..22, Z: 121..127)
          if (wx >= 16 && wx <= 22 && wz >= 121 && wz <= 127) {
            const isEdgeX = wx === 16 || wx === 22;
            const isEdgeZ = wz === 121 || wz === 127;
            const isCorner = isEdgeX && isEdgeZ;
            const dxC = Math.abs(wx - 19);
            const dzC = Math.abs(wz - 124);
            setAt(lx, baseH, lz, BLOCKS.WHITE_QUARTZ);
            for (let y = baseH + 1; y <= baseH + 19; y++) {
              if (y <= baseH + 12) {
                // Tower Shaft
                if (wx === 16 && wz === 124 && y <= baseH + 2) {
                  setAt(lx, y, lz, y === baseH + 1 ? BLOCKS.DOOR_CLOSED : BLOCKS.AIR);
                } else if (isCorner) {
                  setAt(lx, y, lz, BLOCKS.PRISMARINE_BLOCK);
                } else if (isEdgeX || isEdgeZ) {
                  const isWin = y === baseH + 5 || y === baseH + 6 || y === baseH + 9;
                  setAt(lx, y, lz, isWin && (dxC === 0 || dzC === 0) ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
                } else {
                  setAt(lx, y, lz, BLOCKS.AIR);
                }
                if (wx === 21 && wz === 124 && y <= baseH + 12) {
                  setAt(lx, y, lz, BLOCKS.LADDER);
                }
              } else if (y <= baseH + 15) {
                // Clock Face Tier with Glowing Gold & Lanterns
                if (isEdgeX || isEdgeZ) {
                  const isClockCenter = y === baseH + 14 && (dxC <= 1 && dzC <= 1) && !(dxC === 1 && dzC === 1);
                  setAt(lx, y, lz, isClockCenter ? BLOCKS.GOLD_BLOCK : isCorner ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.WHITE_QUARTZ);
                  if (y === baseH + 14 && (dxC === 0 || dzC === 0) && !isCorner) {
                    setAt(lx, y, lz, BLOCKS.SEA_LANTERN);
                  }
                } else {
                  setAt(lx, y, lz, y === baseH + 13 ? BLOCKS.PLANKS : BLOCKS.LAMP);
                }
              } else {
                // Tall Blue Roof Spire
                const tier = y - (baseH + 16);
                if (dxC <= 3 - tier && dzC <= 3 - tier) {
                  setAt(lx, y, lz, tier === 3 ? BLOCKS.GOLD_BLOCK : BLOCKS.BLUE_ROOF_TILE);
                }
              }
            }
            setAt(lx, baseH + 20, lz, dxC === 0 && dzC === 0 ? BLOCKS.GARDEN_LANTERN : BLOCKS.AIR);
          }

          // Building 6: Kapalı Çarşı (Grand Covered Bazaar, X: 16..35, Z: 102..116)
          if (wx >= 16 && wx <= 35 && wz >= 102 && wz <= 116) {
            const isEdgeX = wx === 16 || wx === 35;
            const isEdgeZ = wz === 102 || wz === 116;
            const isWestGate = wx === 16 && wz >= 107 && wz <= 111;
            const isEastGate = wx === 35 && wz >= 107 && wz <= 111;
            const isNorthGate = wz === 102 && wx >= 23 && wx <= 27;
            const isSouthGate = wz === 116 && wx >= 23 && wx <= 27;
            setAt(lx, baseH, lz, (wx + wz) % 2 === 0 ? BLOCKS.SHELL_MOSAIC : BLOCKS.WHITE_QUARTZ);
            if (isEdgeX || isEdgeZ) {
              if (!isWestGate && !isEastGate && !isNorthGate && !isSouthGate) {
                for (let y = baseH + 1; y <= baseH + 5; y++) {
                  const isArchWin = (y === baseH + 3 || y === baseH + 4) && (wx % 3 === 1 || wz % 3 === 1);
                  setAt(lx, y, lz, isArchWin ? BLOCKS.GLASS : (wx + wz) % 4 === 0 ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.WHITE_QUARTZ);
                }
              } else {
                // Open Arched Entrance
                setAt(lx, baseH + 5, lz, BLOCKS.PRISMARINE_BLOCK);
              }
            }
            // Vaulted Bazaar Roof (y = baseH + 6..8)
            const distEdgeZ = Math.min(wz - 102, 116 - wz);
            setAt(lx, baseH + 6, lz, BLOCKS.BLUE_ROOF_TILE);
            if (distEdgeZ >= 2) setAt(lx, baseH + 7, lz, (wx + wz) % 3 === 0 ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.BLUE_ROOF_TILE);
            if (distEdgeZ >= 4) setAt(lx, baseH + 8, lz, wx % 4 === 0 ? BLOCKS.SEA_LANTERN : BLOCKS.WHITE_QUARTZ);
            // Interior Bazaar Stalls
            if ((wz === 105 || wz === 113) && wx >= 19 && wx <= 32 && wx !== 25) {
              setAt(lx, baseH + 1, lz, BLOCKS.COUNTER);
              if (wx % 4 === 0) setAt(lx, baseH + 2, lz, BLOCKS.GARDEN_LANTERN);
              if (wx % 4 === 2) setAt(lx, baseH + 2, lz, BLOCKS.CAKE_STAND);
            }
            if ((wz === 104 || wz === 114) && (wx === 20 || wx === 29)) {
              setAt(lx, baseH + 1, lz, BLOCKS.CHEST);
            }
          }

          // Building 7: Denizcilik Akademisi (2-story Mansion, X: 16..23, Z: 134..143)
          if (wx >= 16 && wx <= 23 && wz >= 134 && wz <= 143) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 16, 23, 134, 143, 16, 138, 'mansion');
          }
          // Building 8: Mavi Çatılı Sahil Konağı 1 (2-story Mansion, X: 27..35, Z: 120..129)
          if (wx >= 27 && wx <= 35 && wz >= 120 && wz <= 129) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 27, 35, 120, 129, 27, 124, 'mansion');
          }
          // Building 9: Mavi Çatılı Sahil Konağı 2 (2-story Mansion, X: 27..35, Z: 134..143)
          if (wx >= 27 && wx <= 35 && wz >= 134 && wz <= 143) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 27, 35, 134, 143, 27, 138, 'villa');
          }

          // Northern District Row (Z: 91..97) — 4 Buildings
          // Building 10: Balıkçı Loncası (X: -8..-1, Z: 91..97)
          if (wx >= -8 && wx <= -1 && wz >= 91 && wz <= 97) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, -8, -1, 91, 97, -4, 97, 'keeper');
          }
          // Building 11: Liman Gümrük & Tersane Ofisi (X: 5..12, Z: 91..97)
          if (wx >= 5 && wx <= 12 && wz >= 91 && wz <= 97) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 5, 12, 91, 97, 8, 97, 'boutique');
          }
          // Building 12: Pırlanta Deniz Kızı Evi (X: 16..23, Z: 91..97)
          if (wx >= 16 && wx <= 23 && wz >= 91 && wz <= 97) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 16, 23, 91, 97, 19, 97, 'studio');
          }
          // Building 13: Mercan Pastanesi (X: 27..35, Z: 91..97)
          if (wx >= 27 && wx <= 35 && wz >= 91 && wz <= 97) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 27, 35, 91, 97, 31, 97, 'bakery');
          }

          // Middle-East Mansion Row (X: 5..12, Z: 120..129) — Building 14: Liman Kahvehanesi
          if (wx >= 5 && wx <= 12 && wz >= 120 && wz <= 129) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 5, 12, 120, 129, 5, 124, 'bakery');
          }

          // Southern Row 1 (Z: 151..158) — 4 Buildings
          // Building 15: Sedef Çiçek Evi (X: -8..-1, Z: 151..158)
          if (wx >= -8 && wx <= -1 && wz >= 151 && wz <= 158) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, -8, -1, 151, 158, -4, 151, 'boutique');
          }
          // Building 16: Okyanus Sanat Atölyesi (X: 5..12, Z: 151..158)
          if (wx >= 5 && wx <= 12 && wz >= 151 && wz <= 158) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 5, 12, 151, 158, 8, 151, 'studio');
          }
          // Building 17: Müzik & Şarkı Salonu (X: 16..23, Z: 151..158)
          if (wx >= 16 && wx <= 23 && wz >= 151 && wz <= 158) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 16, 23, 151, 158, 19, 151, 'studio');
          }
          // Building 18: Kraliyet Misafirhanesi (X: 27..35, Z: 151..158)
          if (wx >= 27 && wx <= 35 && wz >= 151 && wz <= 158) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 27, 35, 151, 158, 31, 151, 'mansion');
          }

          // Southern Row 2 (Z: 163..170) — 4 Buildings
          // Building 19: Güney Sahil Evi (X: -8..-1, Z: 163..170)
          if (wx >= -8 && wx <= -1 && wz >= 163 && wz <= 170) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, -8, -1, 163, 170, -4, 163, 'keeper');
          }
          // Building 20: Deniz Feneri Atölyesi (X: 5..12, Z: 163..170)
          if (wx >= 5 && wx <= 12 && wz >= 163 && wz <= 170) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 5, 12, 163, 170, 8, 163, 'inn');
          }
          // Building 21: Doğu Kapısı Konak (X: 16..23, Z: 163..170)
          if (wx >= 16 && wx <= 23 && wz >= 163 && wz <= 170) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 16, 23, 163, 170, 19, 163, 'villa');
          }
          // Building 22: Doğu Bahçe Köşkü (X: 27..35, Z: 163..170)
          if (wx >= 27 && wx <= 35 && wz >= 163 && wz <= 170) {
            placeHarborHouseCell(lx, lz, wx, wz, baseH, 27, 35, 163, 170, 31, 163, 'boutique');
          }

          // Harbor Decorative Coastal Trees (Eastern Park Strip & Corners)
          const harborTrees: Array<[number, number]> = [
            [36, 104],
            [36, 124],
            [36, 145],
            [36, 166],
            [15, 173],
            [0, 173],
          ];
          for (const [tx, tz] of harborTrees) {
            if (wx === tx && wz === tz) {
              for (let ty = 1; ty <= 4; ty++) {
                setAt(lx, baseH + ty, lz, BLOCKS.BIRCH_WOOD);
              }
            }
            const dxT = Math.abs(wx - tx);
            const dzT = Math.abs(wz - tz);
            if (dxT <= 2 && dzT <= 2 && !(dxT === 2 && dzT === 2) && !(dxT === 0 && dzT === 0)) {
              setAt(lx, baseH + 4, lz, BLOCKS.LEAVES);
            }
            if (dxT + dzT <= 1) {
              setAt(lx, baseH + 5, lz, BLOCKS.LEAVES);
            }
            if (dxT === 0 && dzT === 0) {
              setAt(lx, baseH + 6, lz, BLOCKS.CORAL_PINK);
            }
          }
          continue;
        }

        // 2. Dev Deniz Feneri (Giant Lighthouse) on Rocky Promontory centered at (-16, 103)
        const lhDist = Math.hypot(wx + 16, wz - 103);
        if (lhDist <= 5.2) {
          const capeY = 20;
          for (let fy = 8; fy < capeY; fy++) {
            setAt(lx, fy, lz, BLOCKS.STONE);
          }
          setAt(lx, capeY, lz, lhDist <= 3.6 ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE);
          for (let cy = capeY + 1; cy <= 48; cy++) {
            setAt(lx, cy, lz, BLOCKS.AIR);
          }

          if (wx === -12 && wz >= 102 && wz <= 104) {
            setAt(lx, capeY, lz, BLOCKS.WHITE_QUARTZ);
          }

          if (lhDist <= 3.3) {
            const isWall = lhDist >= 2.1;
            const isEastDoor = wx === -13 && wz === 103;
            for (let cy = 21; cy <= 37; cy++) {
              if (isEastDoor && (cy === 21 || cy === 22)) {
                setAt(lx, cy, lz, cy === 21 ? BLOCKS.DOOR_CLOSED : BLOCKS.AIR);
              } else if (isWall) {
                const isWindow =
                  (cy === 25 || cy === 31 || cy === 35) &&
                  (wx === -16 || wz === 103);
                if (isWindow) {
                  setAt(lx, cy, lz, BLOCKS.GLASS);
                } else {
                  setAt(lx, cy, lz, (cy - 21) % 6 < 3 ? BLOCKS.BRICK : BLOCKS.WHITE_QUARTZ);
                }
              }
            }
            if (wx === -17 && wz === 103) {
              for (let cy = 21; cy <= 38; cy++) {
                setAt(lx, cy, lz, BLOCKS.LADDER);
              }
            }
            if (wx === -16 && wz === 102) setAt(lx, 21, lz, BLOCKS.CHEST);
            if (wx === -16 && wz === 104) setAt(lx, 21, lz, BLOCKS.LAMP);
          }

          if (lhDist <= 3.85) {
            if (!(wx === -17 && wz === 103)) {
              setAt(lx, 38, lz, BLOCKS.WHITE_QUARTZ);
            }
            if (lhDist > 2.95) {
              const isCardinal = wx === -16 || wz === 103;
              setAt(lx, 39, lz, isCardinal ? BLOCKS.GARDEN_LANTERN : BLOCKS.FENCE);
            }
          }

          if (lhDist <= 2.35) {
            for (let cy = 39; cy <= 41; cy++) {
              if (lhDist <= 1.45) {
                setAt(lx, cy, lz, cy === 40 ? BLOCKS.LAMP : BLOCKS.SEA_LANTERN);
              } else {
                const isCorner = Math.abs(wx + 16) >= 1 && Math.abs(wz - 103) >= 1;
                setAt(lx, cy, lz, isCorner ? BLOCKS.WHITE_QUARTZ : BLOCKS.GLASS);
              }
            }
          }

          if (lhDist <= 2.8) setAt(lx, 42, lz, BLOCKS.BLUE_ROOF_TILE);
          if (lhDist <= 2.0) setAt(lx, 43, lz, BLOCKS.BLUE_ROOF_TILE);
          if (lhDist <= 1.2) setAt(lx, 44, lz, BLOCKS.BLUE_ROOF_TILE);
          if (wx === -16 && wz === 103) {
            setAt(lx, 45, lz, BLOCKS.SEA_LANTERN);
            setAt(lx, 46, lz, BLOCKS.CASTLE_FLAG);
          }
          continue;
        }

        // 3. Wooden Piers & Waterfront Boardwalk (y = 18)
        const onBoardwalk = wx >= -13 && wx <= -12 && wz >= 111 && wz <= 155;
        const onMainPier = wx >= -42 && wx <= -14 && wz >= 123 && wz <= 128;
        const onNorthPier = wx >= -58 && wx <= -14 && wz >= 112 && wz <= 115;
        const onSouthPier = wx >= -36 && wx <= -14 && wz >= 135 && wz <= 138;
        const onFarSouthPier = wx >= -44 && wx <= -14 && wz >= 151 && wz <= 154;
        const onGangplank1 = wx >= -33 && wx <= -30 && wz >= 120 && wz <= 122;
        const onGangplank2 = wx >= -31 && wx <= -27 && wz >= 139 && wz <= 141;
        const onGangplank3 = wx >= -54 && wx <= -49 && wz >= 110 && wz <= 111;
        const onSteamerGangplank = wx >= -39 && wx <= -35 && wz >= 121 && wz <= 123;

        if (
          onBoardwalk ||
          onMainPier ||
          onNorthPier ||
          onSouthPier ||
          onFarSouthPier ||
          onGangplank1 ||
          onGangplank2 ||
          onGangplank3 ||
          onSteamerGangplank
        ) {
          const pierY = 18;
          const isPiling =
            (onBoardwalk && wz % 5 === 1) ||
            (onMainPier && (wz === 123 || wz === 128) && (wx % 5 === 0 || wx === -42)) ||
            (onNorthPier && (wz === 112 || wz === 115) && (wx % 5 === 0 || wx === -58)) ||
            (onSouthPier && (wz === 135 || wz === 138) && (wx % 5 === 0 || wx === -36)) ||
            (onFarSouthPier && (wz === 151 || wz === 154) && (wx % 5 === 0 || wx === -44));
          if (isPiling) {
            const bed = heights[lx + lz * CHUNK_SIZE];
            for (let py = Math.max(2, bed); py < pierY; py++) {
              setAt(lx, py, lz, BLOCKS.WOOD);
            }
          }
          setAt(lx, pierY, lz, BLOCKS.PLANKS);
          for (let cy = pierY + 1; cy <= pierY + 4; cy++) {
            setAt(lx, cy, lz, BLOCKS.AIR);
          }

          if (
            (onMainPier && (wz === 123 || wz === 128) && (wx === -42 || wx === -34 || wx === -24 || wx === -16)) ||
            (onNorthPier && wz === 112 && (wx === -58 || wx === -46 || wx === -33 || wx === -23 || wx === -15)) ||
            (onSouthPier && wz === 138 && (wx === -36 || wx === -25 || wx === -15)) ||
            (onFarSouthPier && wz === 154 && (wx === -44 || wx === -30 || wx === -16))
          ) {
            setAt(lx, pierY + 1, lz, BLOCKS.GARDEN_LANTERN);
          } else if (
            (onMainPier && wx === -42 && (wz === 124 || wz === 127)) ||
            (onNorthPier && wx === -58 && wz === 115) ||
            (onSouthPier && wx === -36 && wz === 135)
          ) {
            setAt(lx, pierY + 1, lz, BLOCKS.FENCE);
          }
          if ((wx === -40 && wz === 126) || (wx === -31 && wz === 114) || (wx === -34 && wz === 136) || (wx === -40 && wz === 152)) {
            setAt(lx, pierY + 1, lz, BLOCKS.CHEST);
          }
          if ((wx === -39 && wz === 126) || (wx === -30 && wz === 114) || (wx === -39 && wz === 152)) {
            setAt(lx, pierY + 1, lz, BLOCKS.TABLE);
          }
          continue;
        }

        // 4. Open Harbor Dock Slips (ready for detailed rideable Sailboat & Speedboat)

        // 6. Isolated Coral Reef Islets & Sparse Seagrass on Deeper Harbor Seabed (~80% thinned)
        const colH = heights[lx + lz * CHUNK_SIZE];
        if (wx <= -15 && colH <= SEA_LEVEL - 4 && this.getBlock(lx, colH + 1, lz) === BLOCKS.WATER) {
          const harborReef = noise.fbm(wx * 0.068 + 2.1, wz * 0.068 - 4.8, 2);
          const hVal = noise.hash2D(wx * 2.13, wz * 3.71);
          if (harborReef > 0.63 && hVal > 0.84 && colH + 1 < SEA_LEVEL - 1) {
            const corals = [BLOCKS.CORAL_PINK, BLOCKS.CORAL_BLUE, BLOCKS.CORAL_YELLOW, BLOCKS.CORAL_PURPLE];
            setAt(lx, colH + 1, lz, corals[Math.floor((hVal * 100) % corals.length)]);
          } else if (harborReef > 0.65 && hVal > 0.80 && hVal <= 0.84 && colH + 1 < SEA_LEVEL - 1) {
            setAt(lx, colH + 1, lz, BLOCKS.SEA_LANTERN);
          } else if (hVal > 0.69 && hVal <= 0.72 && colH + 1 < SEA_LEVEL - 1) {
            setAt(lx, colH + 1, lz, BLOCKS.SEAGRASS);
          }
        }
      }
    }
  }

  private _generateCrystalCity(
    wxBase: number,
    wzBase: number,
    heights: Int16Array,
    noise: TerrainNoise
  ): void {
    // Skip entire chunk immediately if outside expanded Kristal Maden Şehri footprint (X: 74..170, Z: 62..154)
    if (
      wxBase + CHUNK_SIZE - 1 < 74 ||
      wxBase > 170 ||
      wzBase + CHUNK_SIZE - 1 < 62 ||
      wzBase > 154
    ) {
      return;
    }

    const setAt = (lx: number, y: number, lz: number, id: number) => {
      if (y >= 1 && y < CHUNK_HEIGHT) {
        this.data[this._idx(lx, y, lz)] = id;
      }
    };

    const layFoundation = (lx: number, topY: number, lz: number, blockId: number) => {
      for (let y = topY; y >= 1; y--) {
        const idx = this._idx(lx, y, lz);
        if (this.data[idx] === BLOCKS.AIR || this.data[idx] === BLOCKS.WATER) {
          this.data[idx] = blockId;
        } else {
          this.data[idx] = blockId;
          break;
        }
      }
    };

    // Helper for Golden-Domed Stone Fairytale Buildings across the 3 Terraces
    const placeCrystalBuilding = (
      lx: number,
      lz: number,
      wx: number,
      wz: number,
      baseY: number,
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      doorX: number,
      doorZ: number,
      accentCrystal: number
    ) => {
      layFoundation(lx, baseY, lz, BLOCKS.STONE);
      setAt(lx, baseY, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE);
      for (let cy = baseY + 1; cy <= baseY + 10; cy++) {
        setAt(lx, cy, lz, BLOCKS.AIR);
      }

      const isEdgeX = wx === x0 || wx === x1;
      const isEdgeZ = wz === z0 || wz === z1;
      const isCorner = isEdgeX && isEdgeZ;
      const isDoor = wx === doorX && wz === doorZ;
      const midX = Math.floor((x0 + x1) / 2);
      const midZ = Math.floor((z0 + z1) / 2);

      if (isDoor) {
        setAt(lx, baseY + 1, lz, BLOCKS.DOOR_CLOSED);
        setAt(lx, baseY + 3, lz, BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseY + 4, lz, BLOCKS.WHITE_QUARTZ);
      } else if (isEdgeX || isEdgeZ) {
        const isWin = !isCorner && ((isEdgeX && wz === midZ) || (isEdgeZ && wx === midX));
        setAt(lx, baseY + 1, lz, isCorner ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.COBBLESTONE);
        setAt(lx, baseY + 2, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseY + 3, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
        setAt(lx, baseY + 4, lz, BLOCKS.WHITE_QUARTZ);
      }

      // Stepped Gold Dome Roof
      const distEdge = Math.min(wx - x0, x1 - wx, wz - z0, z1 - wz);
      setAt(lx, baseY + 5, lz, BLOCKS.GOLD_BLOCK);
      if (distEdge >= 1) setAt(lx, baseY + 6, lz, BLOCKS.GOLD_BLOCK);
      if (distEdge >= 2) setAt(lx, baseY + 7, lz, accentCrystal);
      if (wx === midX && wz === midZ) {
        setAt(lx, baseY + 8, lz, BLOCKS.GARDEN_LANTERN);
      }

      // Simple Cozy Interior
      const dx = wx - x0;
      const dz = wz - z0;
      if (dx === 1 && dz === 1) setAt(lx, baseY + 1, lz, BLOCKS.CHEST);
      if (dx === 2 && dz === 1) setAt(lx, baseY + 1, lz, BLOCKS.COUNTER);
      if (dx === 1 && dz === 3) setAt(lx, baseY + 1, lz, BLOCKS.LAMP);
      if (dx === 3 && dz === 3) setAt(lx, baseY + 1, lz, BLOCKS.TABLE);
      if (dx === 4 && dz === 4) setAt(lx, baseY + 1, lz, BLOCKS.BED);
    };

    const TERRACE_LOW_Y = 25;
    const TERRACE_Y = 28;
    const TERRACE_HIGH_Y = 33;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (this.world.isProtected(wx, wz)) continue;

        // -------------------------------------------------------------
        // 1. THREE TERRACES, WATERFALL GORGE & THREE ARCHED STONE BRIDGES
        // -------------------------------------------------------------
        const inLowerTerrace = wx >= 78 && wx <= 96 && wz >= 76 && wz <= 136;
        const inMidTerrace = wx >= 97 && wx <= 131 && wz >= 76 && wz <= 136;
        const inUpperTerrace = wx >= 132 && wx <= 156 && wz >= 76 && wz <= 136;

        const inGorgeBounds = wx >= 118 && wx <= 123 && wz >= 76 && wz <= 136;
        const onNorthBridge = inGorgeBounds && wz >= 84 && wz <= 87;
        const onCenterBridge = inGorgeBounds && wz >= 102 && wz <= 106;
        const onSouthBridge = inGorgeBounds && wz >= 122 && wz <= 125;
        const onAnyBridge = onNorthBridge || onCenterBridge || onSouthBridge;

        if (inGorgeBounds && !onAnyBridge) {
          layFoundation(lx, 23, lz, BLOCKS.PRISMARINE_BLOCK);
          setAt(lx, 24, lz, BLOCKS.WATER);
          setAt(lx, 25, lz, BLOCKS.WATER);
          for (let y = 26; y <= 36; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
        } else if (onAnyBridge) {
          setAt(lx, 24, lz, BLOCKS.WATER);
          setAt(lx, 25, lz, BLOCKS.WATER);
          setAt(lx, 26, lz, wx === 118 || wx === 123 ? BLOCKS.COBBLESTONE : BLOCKS.AIR);
          setAt(lx, 27, lz, BLOCKS.COBBLESTONE);
          setAt(lx, 28, lz, BLOCKS.WHITE_QUARTZ);
          for (let y = 29; y <= 36; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          const isRailRow =
            (onNorthBridge && (wz === 84 || wz === 87)) ||
            (onCenterBridge && (wz === 102 || wz === 106)) ||
            (onSouthBridge && (wz === 122 || wz === 125));
          if (isRailRow) {
            setAt(lx, 29, lz, BLOCKS.FENCE);
            if (wx === 118 || wx === 120 || wx === 123) {
              setAt(lx, 29, lz, BLOCKS.WHITE_QUARTZ);
              setAt(lx, 30, lz, BLOCKS.GARDEN_LANTERN);
            }
          }
        } else if (inLowerTerrace) {
          layFoundation(lx, TERRACE_LOW_Y - 1, lz, BLOCKS.STONE);
          const isLowRoad = wx === 87 || wx === 88 || wz === 91 || wz === 104 || wz === 117;
          setAt(
            lx,
            TERRACE_LOW_Y,
            lz,
            isLowRoad ? BLOCKS.COBBLESTONE : (wx + wz) % 3 === 0 ? BLOCKS.SHELL_MOSAIC : BLOCKS.WHITE_QUARTZ
          );
          for (let y = TERRACE_LOW_Y + 1; y <= TERRACE_LOW_Y + 10; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          // Wide Stone Staircases connecting Lower Terrace (25) -> Middle Terrace (28) at X: 94..96, Z: 102..106 & 115..118
          if (wx >= 94 && wx <= 96 && ((wz >= 102 && wz <= 106) || (wz >= 115 && wz <= 118))) {
            const stepY = TERRACE_LOW_Y + (wx - 94) + 1; // 26, 27, 28
            layFoundation(lx, stepY - 1, lz, BLOCKS.STONE);
            setAt(lx, stepY, lz, BLOCKS.WHITE_QUARTZ);
            for (let y = stepY + 1; y <= stepY + 5; y++) setAt(lx, y, lz, BLOCKS.AIR);
          }
        } else if (inMidTerrace) {
          layFoundation(lx, TERRACE_Y - 1, lz, BLOCKS.STONE);
          const isAvenue = wx === 112 || wz === 104 || wx === 102 || wz === 88 || wz === 120 || wx === 125;
          const isPedestal = Math.abs(wx - 112) <= 2 && Math.abs(wz - 104) <= 2;
          const isBorder = wx === 97 || wx === 131 || wz === 76 || wz === 136;
          setAt(
            lx,
            TERRACE_Y,
            lz,
            isPedestal
              ? BLOCKS.WHITE_QUARTZ
              : isBorder
              ? BLOCKS.PRISMARINE_BLOCK
              : isAvenue
              ? BLOCKS.COBBLESTONE
              : (wx + wz) % 4 === 0
              ? BLOCKS.SHELL_MOSAIC
              : BLOCKS.WHITE_QUARTZ
          );
          for (let y = TERRACE_Y + 1; y <= TERRACE_Y + 14; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          if (isBorder && (wx % 4 === 0 || wz % 4 === 0)) {
            setAt(lx, TERRACE_Y + 1, lz, BLOCKS.GARDEN_LANTERN);
          }
          // Wide Grand Staircases connecting Middle Terrace (28) -> Upper Palace Terrace (33) at X: 127..131, Z: 101..107
          if (wx >= 127 && wx <= 131 && wz >= 101 && wz <= 107) {
            const stepY = TERRACE_Y + (wx - 127) + 1; // 29, 30, 31, 32, 33
            layFoundation(lx, stepY - 1, lz, BLOCKS.STONE);
            setAt(lx, stepY, lz, BLOCKS.WHITE_QUARTZ);
            for (let y = stepY + 1; y <= stepY + 5; y++) setAt(lx, y, lz, BLOCKS.AIR);
            if ((wz === 101 || wz === 107) && wx % 2 === 1) {
              setAt(lx, stepY + 1, lz, BLOCKS.GARDEN_LANTERN);
            }
          }
        } else if (inUpperTerrace) {
          layFoundation(lx, TERRACE_HIGH_Y - 1, lz, BLOCKS.STONE);
          const isUpperRoad = wx === 134 || wx === 135 || wz === 92 || wz === 104 || wz === 117 || wx === 144;
          setAt(
            lx,
            TERRACE_HIGH_Y,
            lz,
            isUpperRoad ? BLOCKS.COBBLESTONE : (wx + wz) % 3 === 0 ? BLOCKS.PRISMARINE_BLOCK : BLOCKS.WHITE_QUARTZ
          );
          for (let y = TERRACE_HIGH_Y + 1; y <= TERRACE_HIGH_Y + 20; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
        }

        // -------------------------------------------------------------
        // 2. CENTER TRAVEL SIGNPOST & CRYSTAL OBELISK (112, 29, 104)
        // -------------------------------------------------------------
        if (wx === 112 && wz === 104) setAt(lx, TERRACE_Y + 1, lz, BLOCKS.SIGN);
        if (wx === 112 && wz === 105) {
          setAt(lx, TERRACE_Y + 1, lz, BLOCKS.PURPLE_CRYSTAL);
          setAt(lx, TERRACE_Y + 2, lz, BLOCKS.PURPLE_CRYSTAL);
          setAt(lx, TERRACE_Y + 3, lz, BLOCKS.PURPLE_CRYSTAL);
        }
        if (wx === 112 && wz === 103) {
          setAt(lx, TERRACE_Y + 1, lz, BLOCKS.BLUE_CRYSTAL);
          setAt(lx, TERRACE_Y + 2, lz, BLOCKS.BLUE_CRYSTAL);
          setAt(lx, TERRACE_Y + 3, lz, BLOCKS.BLUE_CRYSTAL);
        }
        if (wx === 113 && wz === 104) {
          setAt(lx, TERRACE_Y + 1, lz, BLOCKS.PURPLE_CRYSTAL);
          setAt(lx, TERRACE_Y + 2, lz, BLOCKS.BLUE_CRYSTAL);
        }
        if (wx === 111 && wz === 104) {
          setAt(lx, TERRACE_Y + 1, lz, BLOCKS.BLUE_CRYSTAL);
          setAt(lx, TERRACE_Y + 2, lz, BLOCKS.PURPLE_CRYSTAL);
        }
        if ((wx === 110 || wx === 114) && (wz === 102 || wz === 106)) {
          setAt(lx, TERRACE_Y + 1, lz, BLOCKS.WHITE_QUARTZ);
          setAt(lx, TERRACE_Y + 2, lz, BLOCKS.GARDEN_LANTERN);
        }

        // -------------------------------------------------------------
        // 3. GRAND KRISTAL SARAY (CRYSTAL PALACE) ON UPPER TERRACE (X: 137..153, Z: 96..114, Y=33)
        // -------------------------------------------------------------
        if (wx >= 137 && wx <= 153 && wz >= 96 && wz <= 114) {
          layFoundation(lx, TERRACE_HIGH_Y, lz, BLOCKS.WHITE_QUARTZ);
          setAt(lx, TERRACE_HIGH_Y, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.SHELL_MOSAIC);
          const isEdgeX = wx === 137 || wx === 153;
          const isEdgeZ = wz === 96 || wz === 114;
          const isCorner = isEdgeX && isEdgeZ;
          const isMainEntrance = wx === 137 && wz >= 103 && wz <= 107;

          // Palace Walls (2 stories tall: y = 34..42)
          if (isEdgeX || isEdgeZ) {
            for (let y = 34; y <= 42; y++) {
              if (isMainEntrance && y <= 38) {
                setAt(lx, y, lz, y === 34 && (wz === 103 || wz === 107) ? BLOCKS.PURPLE_CRYSTAL : BLOCKS.AIR);
              } else if (isCorner) {
                setAt(lx, y, lz, BLOCKS.PRISMARINE_BLOCK);
              } else {
                const isTallWin = (y >= 36 && y <= 40) && ((isEdgeX && Math.abs(wz - 105) % 4 === 0) || (isEdgeZ && Math.abs(wx - 145) % 4 === 0));
                setAt(lx, y, lz, isTallWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
              }
            }
          } else {
            for (let y = 34; y <= 42; y++) {
              setAt(lx, y, lz, BLOCKS.AIR);
            }
          }
          // Palace Golden Cornice & Grand Dome (y = 43..52)
          setAt(lx, 43, lz, BLOCKS.WHITE_QUARTZ);
          const dxP = Math.abs(wx - 145);
          const dzP = Math.abs(wz - 105);
          if (dxP <= 7 && dzP <= 8) setAt(lx, 44, lz, BLOCKS.GOLD_BLOCK);
          if (dxP <= 5 && dzP <= 6) setAt(lx, 45, lz, BLOCKS.GOLD_BLOCK);
          if (dxP <= 3 && dzP <= 4) setAt(lx, 46, lz, BLOCKS.GOLD_BLOCK);
          if (dxP <= 2 && dzP <= 2) {
            setAt(lx, 47, lz, BLOCKS.PURPLE_CRYSTAL);
            setAt(lx, 48, lz, BLOCKS.GOLD_BLOCK);
          }
          if (dxP === 0 && dzP === 0) {
            setAt(lx, 49, lz, BLOCKS.BLUE_CRYSTAL);
            setAt(lx, 50, lz, BLOCKS.GOLD_BLOCK);
            setAt(lx, 51, lz, BLOCKS.GARDEN_LANTERN);
          }
          // Royal Interior Furnishings
          if (wx === 150 && wz === 105) setAt(lx, 34, lz, BLOCKS.ROYAL_THRONE);
          if (wx === 150 && (wz === 103 || wz === 107)) setAt(lx, 34, lz, BLOCKS.DIAMOND_CHEST);
          if ((wx === 141 || wx === 147) && (wz === 100 || wz === 110)) {
            setAt(lx, 34, lz, BLOCKS.PURPLE_CRYSTAL);
            setAt(lx, 35, lz, BLOCKS.BLUE_CRYSTAL);
          }
          if (wx === 145 && wz === 105) setAt(lx, 41, lz, BLOCKS.SEA_LANTERN);
        }

        // -------------------------------------------------------------
        // 4. FOUR GOLDEN-DOMED CORNER TOWERS (Middle Terrace)
        // -------------------------------------------------------------
        const towerSpots = [
          { cx: 100, cz: 89 },
          { cx: 100, cz: 120 },
          { cx: 126, cz: 89 },
          { cx: 126, cz: 120 },
        ];
        for (const t of towerSpots) {
          const dx = Math.abs(wx - t.cx);
          const dz = Math.abs(wz - t.cz);
          if (dx <= 2 && dz <= 2) {
            layFoundation(lx, TERRACE_Y, lz, BLOCKS.WHITE_QUARTZ);
            const isCorner = dx === 2 && dz === 2;
            const isEdge = dx === 2 || dz === 2;
            for (let y = 29; y <= 35; y++) {
              if (isCorner) setAt(lx, y, lz, BLOCKS.PRISMARINE_BLOCK);
              else if (isEdge) {
                const isWindow = (y === 31 || y === 32 || y === 33) && (dx === 0 || dz === 0);
                setAt(lx, y, lz, isWindow ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
              } else {
                setAt(lx, y, lz, BLOCKS.AIR);
              }
            }
            setAt(lx, 36, lz, isEdge ? (isCorner ? BLOCKS.WHITE_QUARTZ : BLOCKS.CASTLE_BATTLEMENT) : BLOCKS.WHITE_QUARTZ);
            setAt(lx, 37, lz, BLOCKS.GOLD_BLOCK);
            setAt(lx, 38, lz, BLOCKS.GOLD_BLOCK);
            if (dx <= 1 && dz <= 1) {
              setAt(lx, 39, lz, BLOCKS.GOLD_BLOCK);
              setAt(lx, 40, lz, BLOCKS.GOLD_BLOCK);
            }
            if (dx === 0 && dz === 0) {
              setAt(lx, 41, lz, BLOCKS.GOLD_BLOCK);
              setAt(lx, 42, lz, BLOCKS.GOLD_BLOCK);
              setAt(lx, 43, lz, BLOCKS.GARDEN_LANTERN);
            }
          }
        }

        // -------------------------------------------------------------
        // 5. 16 ADDITIONAL GOLDEN-DOMED STONE BUILDINGS ACROSS ALL 3 TERRACES (Total = 21 Buildings!)
        // -------------------------------------------------------------
        // Lower Terrace (Y = 25): 6 Buildings
        if (wx >= 80 && wx <= 86 && wz >= 81 && wz <= 87) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 80, 86, 81, 87, 86, 84, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 80 && wx <= 86 && wz >= 93 && wz <= 99) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 80, 86, 93, 99, 86, 96, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 80 && wx <= 86 && wz >= 108 && wz <= 114) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 80, 86, 108, 114, 86, 111, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 80 && wx <= 86 && wz >= 120 && wz <= 126) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 80, 86, 120, 126, 86, 123, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 89 && wx <= 95 && wz >= 81 && wz <= 87) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 89, 95, 81, 87, 89, 84, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 89 && wx <= 95 && wz >= 120 && wz <= 126) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_LOW_Y, 89, 95, 120, 126, 89, 123, BLOCKS.PURPLE_CRYSTAL);

        // Middle Terrace (Y = 28): 6 Buildings around Plaza & Waterfall Square
        if (wx >= 103 && wx <= 109 && wz >= 78 && wz <= 84) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 103, 109, 78, 84, 106, 84, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 111 && wx <= 117 && wz >= 78 && wz <= 84) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 111, 117, 78, 84, 114, 84, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 103 && wx <= 109 && wz >= 124 && wz <= 130) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 103, 109, 124, 130, 106, 124, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 111 && wx <= 117 && wz >= 124 && wz <= 130) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 111, 117, 124, 130, 114, 124, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 99 && wx <= 104 && wz >= 108 && wz <= 114) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 99, 104, 108, 114, 104, 111, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 106 && wx <= 111 && wz >= 108 && wz <= 114) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_Y, 106, 111, 108, 114, 109, 108, BLOCKS.BLUE_CRYSTAL);

        // Upper Palace Terrace (Y = 33): 4 Flanking Royal Pavilions & Towers
        if (wx >= 136 && wx <= 142 && wz >= 81 && wz <= 87) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_HIGH_Y, 136, 142, 81, 87, 139, 87, BLOCKS.PURPLE_CRYSTAL);
        if (wx >= 146 && wx <= 152 && wz >= 81 && wz <= 87) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_HIGH_Y, 146, 152, 81, 87, 149, 87, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 136 && wx <= 142 && wz >= 120 && wz <= 126) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_HIGH_Y, 136, 142, 120, 126, 139, 120, BLOCKS.BLUE_CRYSTAL);
        if (wx >= 146 && wx <= 152 && wz >= 120 && wz <= 126) placeCrystalBuilding(lx, lz, wx, wz, TERRACE_HIGH_Y, 146, 152, 120, 126, 149, 120, BLOCKS.PURPLE_CRYSTAL);

        // -------------------------------------------------------------
        // 6. ALPINE CLIFF WATERFALLS CASCADING INTO WATERFALL SQUARE & GORGE
        // -------------------------------------------------------------
        if (
          (wx >= 127 && wx <= 130 && (wz === 96 || wz === 112)) ||
          (wx >= 157 && wx <= 159 && (wz === 90 || wz === 118))
        ) {
          for (let wy = 25; wy <= 50; wy++) {
            setAt(lx, wy, lz, BLOCKS.WATER);
          }
        }

        // Luminous Crystal Clusters on Plazas & Bridges
        if (
          (wx === 117 && (wz === 101 || wz === 107 || wz === 83 || wz === 121)) ||
          (wx === 124 && (wz === 101 || wz === 107 || wz === 83 || wz === 121)) ||
          (wx === 110 && wz === 92) ||
          (wx === 110 && wz === 116) ||
          (wx === 134 && (wz === 98 || wz === 110))
        ) {
          const baseC = wx >= 132 ? TERRACE_HIGH_Y : TERRACE_Y;
          setAt(lx, baseC + 1, lz, BLOCKS.PURPLE_CRYSTAL);
          setAt(lx, baseC + 2, lz, BLOCKS.BLUE_CRYSTAL);
          setAt(lx, baseC + 3, lz, (wx + wz) % 2 === 0 ? BLOCKS.PURPLE_CRYSTAL : BLOCKS.BLUE_CRYSTAL);
        }

        // -------------------------------------------------------------
        // 7. EXPANDED BÜYÜK MADEN OCAĞI & RAIL NETWORK (X: 82..152, Z: 76..134)
        // -------------------------------------------------------------
        const inCavernBounds = wx >= 82 && wx <= 152 && wz >= 76 && wz <= 134;

        if (inCavernBounds) {
          layFoundation(lx, 10, lz, BLOCKS.STONE);
          setAt(lx, 11, lz, (wx + wz) % 3 === 0 ? BLOCKS.COBBLESTONE : BLOCKS.STONE);

          for (let y = 12; y <= 17; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          setAt(lx, 18, lz, BLOCKS.STONE);
          setAt(lx, 19, lz, BLOCKS.STONE);

          // Extended Outer Closed Rail Loop (X: 86..146, Z: 80..128) + Cross Spur (Z=104)
          const onNorthRail = wz === 80 && wx >= 86 && wx <= 146;
          const onSouthRail = wz === 128 && wx >= 86 && wx <= 146;
          const onWestRail = wx === 86 && wz >= 80 && wz <= 128;
          const onEastRail = wx === 146 && wz >= 80 && wz <= 128;
          const onCrossRail = wz === 104 && wx >= 86 && wx <= 146;
          const onRail = onNorthRail || onSouthRail || onWestRail || onEastRail || onCrossRail;

          if (onRail) {
            setAt(lx, 11, lz, BLOCKS.COBBLESTONE);
            setAt(lx, 12, lz, BLOCKS.RAIL_TRACK);
          }

          // Timber Support Arches & Mine Lanterns
          if (
            ((onNorthRail || onSouthRail || onCrossRail) && wx % 8 === 0) ||
            ((onWestRail || onEastRail) && wz % 8 === 0)
          ) {
            const sideOffX = onWestRail ? 1 : onEastRail ? -1 : 0;
            const sideOffZ = onNorthRail ? 1 : onSouthRail ? -1 : 0;
            if (sideOffX !== 0 || sideOffZ !== 0) {
              for (let y = 12; y <= 17; y++) {
                setAt(lx, y, lz, BLOCKS.WOOD);
              }
              setAt(lx, 17, lz, BLOCKS.GARDEN_LANTERN);
            }
          }

          // Two Underground Blacksmith & Miner Forge Outposts
          if (
            (wx >= 104 && wx <= 108 && wz >= 98 && wz <= 102) ||
            (wx >= 132 && wx <= 136 && wz >= 98 && wz <= 102)
          ) {
            setAt(lx, 11, lz, BLOCKS.COBBLESTONE);
            if ((wx === 104 || wx === 132) && wz === 99) setAt(lx, 12, lz, BLOCKS.OVEN_ON);
            if ((wx === 104 || wx === 132) && wz === 100) setAt(lx, 12, lz, BLOCKS.CHEST);
            if ((wx === 104 || wx === 132) && wz === 101) setAt(lx, 12, lz, BLOCKS.COUNTER);
            if ((wx === 106 || wx === 134) && wz === 98) setAt(lx, 12, lz, BLOCKS.LAMP);
            if ((wx === 107 || wx === 135) && wz === 102) setAt(lx, 12, lz, BLOCKS.TABLE);
          }

          // Rich Exposed Ore Veins (Diamond, Ruby, Gold, Emerald)
          if (
            (wx >= 83 && wx <= 85 && wz >= 92 && wz <= 96) ||
            (wx >= 149 && wx <= 151 && wz >= 110 && wz <= 114) ||
            (wx >= 114 && wx <= 117 && wz >= 130 && wz <= 132)
          ) {
            for (let y = 12; y <= 16; y++) {
              setAt(lx, y, lz, (wx + y + wz) % 2 === 0 ? BLOCKS.DIAMOND_ORE : BLOCKS.STONE);
            }
          }
          if (
            (wx >= 83 && wx <= 85 && wz >= 114 && wz <= 118) ||
            (wx >= 149 && wx <= 151 && wz >= 88 && wz <= 92)
          ) {
            for (let y = 12; y <= 16; y++) {
              setAt(lx, y, lz, (wx + y + wz) % 2 === 0 ? BLOCKS.RUBY_ORE : BLOCKS.STONE);
            }
          }
          if (
            (wx >= 110 && wx <= 114 && wz >= 77 && wz <= 79) ||
            (wx >= 124 && wx <= 128 && wz >= 131 && wz <= 133)
          ) {
            for (let y = 12; y <= 16; y++) {
              if ((wx + y + wz) % 3 === 0) setAt(lx, y, lz, BLOCKS.GOLD_ORE);
              else if ((wx + y + wz) % 3 === 1) setAt(lx, y, lz, BLOCKS.EMERALD_ORE);
              else setAt(lx, y, lz, BLOCKS.STONE);
            }
          }

          // Underground Glowing Crystal Clusters
          if (
            (wx === 92 && wz === 92) ||
            (wx === 92 && wz === 118) ||
            (wx === 140 && wz === 92) ||
            (wx === 140 && wz === 118) ||
            (wx === 118 && wz === 90)
          ) {
            setAt(lx, 12, lz, BLOCKS.PURPLE_CRYSTAL);
            setAt(lx, 13, lz, BLOCKS.PURPLE_CRYSTAL);
            setAt(lx, 14, lz, BLOCKS.BLUE_CRYSTAL);
          }
        }

        // -------------------------------------------------------------
        // 8. GRAND STAIRWELL DESCENTS FROM TERRACES INTO CAVERN
        // -------------------------------------------------------------
        if (wx >= 105 && wx <= 108 && wz >= 93 && wz <= 97) {
          const stepIdx = wz - 93;
          const stepY = 28 - stepIdx * 3;
          layFoundation(lx, stepY - 1, lz, BLOCKS.STONE);
          setAt(lx, stepY, lz, BLOCKS.COBBLESTONE);
          for (let y = stepY + 1; y <= stepY + 4; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          if (wx === 105 || wx === 108) {
            setAt(lx, stepY + 1, lz, BLOCKS.WHITE_QUARTZ);
            if (stepIdx % 2 === 0) setAt(lx, stepY + 2, lz, BLOCKS.GARDEN_LANTERN);
          }
        }
        if (wx >= 89 && wx <= 92 && wz >= 102 && wz <= 106) {
          const stepIdx = wz - 102;
          const stepY = 25 - stepIdx * 3;
          layFoundation(lx, stepY - 1, lz, BLOCKS.STONE);
          setAt(lx, stepY, lz, BLOCKS.COBBLESTONE);
          for (let y = stepY + 1; y <= stepY + 4; y++) {
            setAt(lx, y, lz, BLOCKS.AIR);
          }
          if (wx === 89 || wx === 92) {
            setAt(lx, stepY + 1, lz, BLOCKS.WHITE_QUARTZ);
            if (stepIdx % 2 === 0) setAt(lx, stepY + 2, lz, BLOCKS.GARDEN_LANTERN);
          }
        }
      }
    }
  }

  private _generateFairytaleCastle(wxBase: number, wzBase: number): void {
    // Kuzeyde Sıcak ve Görkemli Peri Sarayı: X: -6..38, Z: -146..-102, Ground Top = 22.0 (surface block y = 21)
    // Walkable pastel courtyard, moat, arched floral bridge, red-gold hall carpet, quartz stairs & 2nd floor Princess loft!
    // Exterior walls, 4 cylindrical towers, turquoise/purple spires, waving golden flags, double doors, chandelier, thrones & grand piano
    // are rendered with smooth high-detail Three.js geometry in FairytalePalace.ts.
    if (wxBase + CHUNK_SIZE - 1 < -8 || wxBase > 40 || wzBase + CHUNK_SIZE - 1 < -148 || wzBase > -98) {
      return;
    }

    const setAt = (lx: number, y: number, lz: number, id: number) => {
      if (y >= 1 && y < CHUNK_HEIGHT) {
        this.data[this._idx(lx, y, lz)] = id;
      }
    };
    const layFoundation = (lx: number, topY: number, lz: number, id: number) => {
      for (let y = topY; y >= 1; y--) {
        const idx = this._idx(lx, y, lz);
        if (this.data[idx] === BLOCKS.AIR || this.data[idx] === BLOCKS.WATER) {
          this.data[idx] = id;
        } else {
          this.data[idx] = id;
          break;
        }
      }
    };

    const gY = 21; // walkable top = 22.0

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (wx < -6 || wx > 38 || wz < -146 || wz > -102) continue;
        if (this.world.isProtected(wx, wz)) continue;

        layFoundation(lx, gY, lz, BLOCKS.DIRT);
        for (let y = gY + 1; y <= gY + 22; y++) setAt(lx, y, lz, BLOCKS.AIR);
        setAt(lx, gY, lz, BLOCKS.GRASS);

        // Blue Water Moat around Palace Gardens (outer X: 0..32, Z: -140..-108, inner X: 3..29, Z: -137..-111)
        const inMoatOuter = wx >= 0 && wx <= 32 && wz >= -140 && wz <= -108;
        const inMoatInner = wx >= 3 && wx <= 29 && wz >= -137 && wz <= -111;
        const isArchBridge = wx >= 14 && wx <= 18 && wz >= -111 && wz <= -107;

        if (isArchBridge) {
          setAt(lx, gY - 2, lz, BLOCKS.SAND);
          setAt(lx, gY - 1, lz, BLOCKS.WATER);
          setAt(lx, gY, lz, BLOCKS.WATER);
          const isBridgeEdge = wx === 14 || wx === 18;
          const isCenterArch = wz >= -110 && wz <= -108;
          if (isBridgeEdge) {
            setAt(lx, gY + 1, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, gY + 2, lz, wz % 2 === 0 ? BLOCKS.FLOWER_ROSE : BLOCKS.FLOWER_LAVENDER);
          } else {
            setAt(lx, gY + 1, lz, BLOCKS.WHITE_QUARTZ);
            if (isCenterArch) {
              setAt(lx, gY + 2, lz, wz === -109 ? BLOCKS.CORAL_PINK : BLOCKS.WHITE_QUARTZ);
            }
          }
          continue;
        }

        if (inMoatOuter && !inMoatInner) {
          setAt(lx, gY - 2, lz, BLOCKS.SAND);
          setAt(lx, gY - 1, lz, BLOCKS.WATER);
          setAt(lx, gY, lz, BLOCKS.WATER);
          continue;
        }

        // South Approach Plaza & Sign
        if (wx >= 13 && wx <= 19 && wz >= -106 && wz <= -102) {
          setAt(lx, gY, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE);
          if ((wx === 13 || wx === 19) && (wz === -105 || wz === -103)) {
            setAt(lx, gY + 1, lz, BLOCKS.STAR_LAMP);
          }
          if (wx === 16 && wz === -103) {
            setAt(lx, gY, lz, BLOCKS.GOLD_BLOCK);
            setAt(lx, gY + 1, lz, BLOCKS.SIGN);
          }
        }

        // Inner Palace Courtyard & Cream/Pastel Pink Marble Foundation (X: 3..29, Z: -137..-112)
        if (wx >= 3 && wx <= 29 && wz >= -137 && wz <= -112) {
          const onWalkPath = wx >= 15 && wx <= 17 && wz >= -120 && wz <= -112;
          const insidePalace = wx >= 8 && wx <= 24 && wz >= -134 && wz <= -120;

          if (insidePalace) {
            const onRedCarpet = wx >= 15 && wx <= 17 && wz >= -131 && wz <= -120;
            const carpetBorder = (wx === 15 || wx === 17) && wz >= -131 && wz <= -120;
            setAt(
              lx,
              gY,
              lz,
              onRedCarpet
                ? carpetBorder && wz % 2 === 0
                  ? BLOCKS.GOLD_BLOCK
                  : BLOCKS.CORAL_RED
                : (wx + wz) % 2 === 0
                  ? BLOCKS.WHITE_QUARTZ
                  : BLOCKS.CORAL_PINK
            );

            // Secret Library Ladder Shaft at (wx = 10, wz = -127): connects 2nd Floor Library (behind sliding bookcase) to underground tunnels
            if (wx === 10 && wz === -127) {
              setAt(lx, 5, lz, BLOCKS.STONE);
              for (let sy = 6; sy <= gY + 6; sy++) {
                setAt(lx, sy, lz, BLOCKS.LADDER);
              }
            } else if (
              (wx === 9 && wz === -127) ||
              (wx === 11 && wz === -127) ||
              (wx === 10 && wz === -126) ||
              (wx === 10 && wz === -128)
            ) {
              for (let sy = 5; sy < gY; sy++) {
                setAt(lx, sy, lz, BLOCKS.STONE);
              }
            }
          } else if (onWalkPath) {
            setAt(lx, gY, lz, wx === 16 ? BLOCKS.CORAL_PINK : BLOCKS.WHITE_QUARTZ);
          } else {
            setAt(lx, gY, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE);
            // Courtyard Flower Gardens on left & right of palace entrance
            if ((wx >= 4 && wx <= 6 || wx >= 26 && wx <= 28) && (wz === -115 || wz === -117 || wz === -124 || wz === -130)) {
              setAt(lx, gY, lz, BLOCKS.GRASS);
              setAt(lx, gY + 1, lz, (wx + wz) % 2 === 0 ? BLOCKS.FLOWER_ROSE : BLOCKS.FLOWER_LAVENDER);
            }
            if ((wx === 6 && wz === -113) || (wx === 26 && wz === -113)) {
              setAt(lx, gY + 1, lz, BLOCKS.STAR_LAMP);
            }
          }
        }
      }
    }
  }

  private _generateTownLunaparkAndRails(wxBase: number, wzBase: number, heights: Int16Array): void {
    const setAt = (lx: number, y: number, lz: number, id: number) => {
      if (y >= 1 && y < CHUNK_HEIGHT) {
        this.data[this._idx(lx, y, lz)] = id;
      }
    };
    const layFoundation = (lx: number, topY: number, lz: number, id: number) => {
      for (let y = topY; y >= 1; y--) {
        const idx = this._idx(lx, y, lz);
        if (this.data[idx] === BLOCKS.AIR || this.data[idx] === BLOCKS.WATER) {
          this.data[idx] = id;
        } else {
          this.data[idx] = id;
          break;
        }
      }
    };

    const inParkBounds =
      wxBase + CHUNK_SIZE - 1 >= 18 && wxBase <= 46 && wzBase + CHUNK_SIZE - 1 >= 48 && wzBase <= 76;

    // 1. Ana Kasaba Yanı Renkli Lunapark (X: 18..46, Z: 48..76, ground block y = 19, top = 20.0)
    if (inParkBounds) {
      const pY = 19;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wx = wxBase + lx;
          const wz = wzBase + lz;
          if (wx < 18 || wx > 46 || wz < 48 || wz > 76) continue;
          if (this.world.isProtected(wx, wz)) continue;

          layFoundation(lx, pY, lz, BLOCKS.DIRT);
          for (let y = pY + 1; y <= pY + 24; y++) setAt(lx, y, lz, BLOCKS.AIR);

          const isCenterPromenade = (wx >= 30 && wx <= 34) || (wz >= 60 && wz <= 64);
          const isOuterLawn = wx <= 19 || wx >= 45 || wz >= 75;
          const underFerris = Math.hypot(wx - 25, wz - 62) <= 4.5;
          const underCarousel = Math.hypot(wx - 39, wz - 62) <= 5.2;

          if (isOuterLawn) {
            setAt(lx, pY, lz, BLOCKS.GRASS);
            if ((wx + wz) % 3 === 0 && !(wx >= 30 && wx <= 34)) {
              setAt(lx, pY + 1, lz, (wx + wz) % 2 === 0 ? BLOCKS.FLOWER_ROSE : BLOCKS.FLOWER_TULIP_RED);
            }
          } else if (underFerris || underCarousel) {
            setAt(lx, pY, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.CORAL_PINK);
          } else if (isCenterPromenade) {
            setAt(lx, pY, lz, (wx + wz) % 3 === 0 ? BLOCKS.CORAL_BLUE : BLOCKS.WHITE_QUARTZ);
          } else {
            setAt(lx, pY, lz, BLOCKS.GRASS);
          }

          if (wx === 32 && wz === 49) {
            setAt(lx, pY, lz, BLOCKS.GOLD_BLOCK);
            setAt(lx, pY + 1, lz, BLOCKS.SIGN);
          }
          if (
            (wx === 29 && wz === 49) ||
            (wx === 35 && wz === 49) ||
            (wx === 29 && wz === 60) ||
            (wx === 35 && wz === 60) ||
            (wx === 29 && wz === 64) ||
            (wx === 35 && wz === 64)
          ) {
            setAt(lx, pY + 1, lz, BLOCKS.STAR_LAMP);
          }
        }
      }
    }

    // 2. Closed Railway Loop Ballast, River Trestle Bridges & Station Aprons
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (this.world.isProtected(wx, wz)) continue;

        const railInfo = sampleRailProximity(wx, wz, 7.5);
        if (!railInfo) continue;

        const ballastY = Math.round(railInfo.trackY) - 1;
        const colH = heights[lx + lz * CHUNK_SIZE];
        const overRiver = colH <= SEA_LEVEL;

        if (railInfo.isStationPlaza) {
          layFoundation(lx, ballastY, lz, BLOCKS.COBBLESTONE);
          setAt(lx, ballastY, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.COBBLESTONE);
          for (let y = ballastY + 1; y <= ballastY + 6; y++) setAt(lx, y, lz, BLOCKS.AIR);
        } else if (railInfo.dist <= 1.75) {
          if (overRiver) {
            setAt(lx, ballastY, lz, BLOCKS.PLANKS);
            if ((Math.abs(wx) + Math.abs(wz)) % 4 === 0 && railInfo.dist <= 1.25) {
              for (let py = colH; py < ballastY; py++) {
                setAt(lx, py, lz, BLOCKS.WOOD);
              }
            }
          } else {
            layFoundation(lx, ballastY, lz, BLOCKS.COBBLESTONE);
            setAt(lx, ballastY, lz, BLOCKS.COBBLESTONE);
          }
          for (let y = ballastY + 1; y <= ballastY + 5; y++) setAt(lx, y, lz, BLOCKS.AIR);
        }
      }
    }
  }

  private _generateHospitalWarehouseAndSecretTunnels(wxBase: number, wzBase: number): void {
    const setAt = (lx: number, y: number, lz: number, id: number) => {
      if (y >= 1 && y < CHUNK_HEIGHT) {
        this.data[this._idx(lx, y, lz)] = id;
      }
    };

    // 1. Kasaba Hastanesi (X: 5..14, Z: 52..62, Ground Y = 19, Basement Y = 14)
    if (wxBase + CHUNK_SIZE - 1 >= 4 && wxBase <= 17 && wzBase + CHUNK_SIZE - 1 >= 51 && wzBase <= 63) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wx = wxBase + lx;
          const wz = wzBase + lz;
          if (wx < 5 || wx > 17 || wz < 52 || wz > 62) continue;
          if (this.world.isProtected(wx, wz)) continue;

          // East approach cobblestone walk (X: 15..17, Z: 55..58) & Hospital Sign
          if (wx >= 15) {
            if (wz >= 55 && wz <= 58) {
              for (let fy = 15; fy < 19; fy++) setAt(lx, fy, lz, BLOCKS.DIRT);
              setAt(lx, 19, lz, BLOCKS.COBBLESTONE);
              for (let cy = 20; cy <= 25; cy++) setAt(lx, cy, lz, BLOCKS.AIR);
              if (wx === 15 && wz === 55) {
                setAt(lx, 20, lz, BLOCKS.SIGN);
              }
            }
            continue;
          }

          // Clear interior & exterior volume (Y: 14..26)
          for (let fy = 5; fy < 14; fy++) setAt(lx, fy, lz, BLOCKS.STONE);
          setAt(lx, 14, lz, BLOCKS.WHITE_QUARTZ);
          for (let cy = 15; cy <= 26; cy++) setAt(lx, cy, lz, BLOCKS.AIR);

          const isOuterX = wx === 5 || wx === 14;
          const isOuterZ = wz === 52 || wz === 62;
          const isCorner = isOuterX && isOuterZ;
          const isFrontDoor = wx === 14 && (wz === 56 || wz === 57);

          // Ground floor slab (y = 19) with stairwell cutout at wz === 60, wx: 8..11
          const isStairHole = wz === 60 && wx >= 8 && wx <= 11;
          if (!isStairHole) {
            setAt(lx, 19, lz, (wx + wz) % 2 === 0 ? BLOCKS.WHITE_QUARTZ : BLOCKS.CORAL_BLUE);
          }

          // Basement Staircase along wz === 60 (wx: 12 -> 8 descends y=19 -> y=15)
          if (wz === 60) {
            if (wx === 12) setAt(lx, 19, lz, BLOCKS.COBBLESTONE);
            else if (wx === 11) setAt(lx, 18, lz, BLOCKS.COBBLESTONE);
            else if (wx === 10) setAt(lx, 17, lz, BLOCKS.COBBLESTONE);
            else if (wx === 9) setAt(lx, 16, lz, BLOCKS.COBBLESTONE);
            else if (wx === 8) setAt(lx, 15, lz, BLOCKS.COBBLESTONE);
          }

          // Basement walls (y = 15..18)
          if (isOuterX || isOuterZ) {
            for (let y = 15; y <= 18; y++) {
              setAt(lx, y, lz, BLOCKS.STONE);
            }
          }
          // Basement north divider wall at wz === 54 (hides shaft (10, 53) behind secret_hospital_cabinet!)
          if (wz === 54 && wx >= 6 && wx <= 13) {
            for (let y = 15; y <= 18; y++) {
              if (!(wx === 10 && (y === 15 || y === 16))) {
                setAt(lx, y, lz, BLOCKS.WHITE_QUARTZ);
              }
            }
          }
          // Enclosed basement ladder shaft behind wz = 54 at (wx=10, wz=53)
          if (wx === 10 && wz === 53) {
            setAt(lx, 5, lz, BLOCKS.STONE);
            for (let sy = 6; sy <= 16; sy++) {
              setAt(lx, sy, lz, BLOCKS.LADDER);
            }
          } else if (wz === 53 && (wx === 9 || wx === 11)) {
            for (let sy = 15; sy <= 18; sy++) setAt(lx, sy, lz, BLOCKS.STONE);
          }

          // Ground floor walls (y = 20..23)
          if (isFrontDoor) {
            setAt(lx, 20, lz, BLOCKS.DOOR_CLOSED);
            setAt(lx, 22, lz, BLOCKS.WHITE_QUARTZ);
            setAt(lx, 23, lz, BLOCKS.WHITE_QUARTZ);
          } else if (isOuterX || isOuterZ) {
            const isWin =
              !isCorner &&
              ((isOuterX && (wz === 54 || wz === 59)) || (isOuterZ && (wx === 7 || wx === 11)));
            setAt(lx, 20, lz, isCorner ? BLOCKS.CORAL_BLUE : BLOCKS.WHITE_QUARTZ);
            setAt(lx, 21, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
            setAt(lx, 22, lz, isCorner ? BLOCKS.WHITE_QUARTZ : isWin ? BLOCKS.GLASS : BLOCKS.WHITE_QUARTZ);
            setAt(lx, 23, lz, BLOCKS.WHITE_QUARTZ);
            // Hospital Red Cross badge on North facade
            if (wz === 52 && wx === 9) {
              setAt(lx, 21, lz, BLOCKS.CORAL_RED);
              setAt(lx, 22, lz, BLOCKS.CORAL_RED);
            }
            if (wz === 52 && (wx === 8 || wx === 10)) {
              setAt(lx, 22, lz, BLOCKS.CORAL_RED);
            }
          }

          // Hospital Roof (y = 24..25) with red cross emblem on top
          setAt(lx, 24, lz, isOuterX || isOuterZ ? BLOCKS.CORAL_BLUE : BLOCKS.WHITE_QUARTZ);
          const onRoofCross =
            (wx === 9 && wz >= 55 && wz <= 59) || (wz === 57 && wx >= 7 && wx <= 11);
          if (onRoofCross) {
            setAt(lx, 25, lz, BLOCKS.CORAL_RED);
          }

          // Ground Floor Furnishings (y = 20)
          if (wx === 6 && wz === 55) setAt(lx, 20, lz, BLOCKS.BED);
          if (wx === 6 && wz === 58) setAt(lx, 20, lz, BLOCKS.BED);
          if (wx === 6 && wz === 56) setAt(lx, 20, lz, BLOCKS.LAMP);
          if ((wx === 9 || wx === 10) && wz === 54) setAt(lx, 20, lz, BLOCKS.COUNTER);
          if (wx === 12 && wz === 54) setAt(lx, 20, lz, BLOCKS.SOFA);
          if (wx === 13 && wz === 54) setAt(lx, 20, lz, BLOCKS.LAMP);
          if (wx === 7 && wz === 53) setAt(lx, 20, lz, BLOCKS.CHEST);

          // Basement Furnishings (y = 15)
          if (wx === 7 && wz === 55) setAt(lx, 15, lz, BLOCKS.LAMP);
          if (wx === 12 && wz === 55) setAt(lx, 15, lz, BLOCKS.LAMP);
          if (wx === 7 && wz === 56) setAt(lx, 15, lz, BLOCKS.COUNTER);
          if (wx === 8 && wz === 55) setAt(lx, 15, lz, BLOCKS.CHEST);
          if (wx === 12 && wz === 57) setAt(lx, 15, lz, BLOCKS.BED);
        }
      }
    }

    // 2. Liman Deposu (X: 4..12, Z: 172..177, Ground Y = 19)
    if (wxBase + CHUNK_SIZE - 1 >= 3 && wxBase <= 13 && wzBase + CHUNK_SIZE - 1 >= 170 && wzBase <= 178) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wx = wxBase + lx;
          const wz = wzBase + lz;
          if (wx < 4 || wx > 12 || wz < 171 || wz > 177) continue;
          if (this.world.isProtected(wx, wz)) continue;

          if (wz === 171) {
            setAt(lx, 19, lz, BLOCKS.COBBLESTONE);
            setAt(lx, 20, lz, wx === 9 ? BLOCKS.SIGN : BLOCKS.AIR);
            continue;
          }

          for (let fy = 5; fy < 19; fy++) setAt(lx, fy, lz, BLOCKS.STONE);
          setAt(lx, 19, lz, BLOCKS.COBBLESTONE);
          for (let cy = 20; cy <= 25; cy++) setAt(lx, cy, lz, BLOCKS.AIR);

          const isOuterX = wx === 4 || wx === 12;
          const isOuterZ = wz === 172 || wz === 177;
          const isCorner = isOuterX && isOuterZ;
          const isFrontDoor = wz === 172 && (wx === 7 || wx === 8);

          if (isFrontDoor) {
            setAt(lx, 20, lz, BLOCKS.DOOR_CLOSED);
            setAt(lx, 22, lz, BLOCKS.PLANKS);
            setAt(lx, 23, lz, BLOCKS.WOOD);
          } else if (isOuterX || isOuterZ) {
            const isWin = !isCorner && isOuterX && (wz === 174 || wz === 175);
            setAt(lx, 20, lz, isCorner ? BLOCKS.WOOD : BLOCKS.COBBLESTONE);
            setAt(lx, 21, lz, isCorner ? BLOCKS.WOOD : isWin ? BLOCKS.GLASS : BLOCKS.PLANKS);
            setAt(lx, 22, lz, isCorner ? BLOCKS.WOOD : isWin ? BLOCKS.GLASS : BLOCKS.PLANKS);
            setAt(lx, 23, lz, BLOCKS.WOOD);
          }

          // Back inner partition wz === 175 (hides secret shaft (5, 176) behind secret_warehouse_locker!)
          if (wz === 175 && wx >= 5 && wx <= 11) {
            for (let y = 20; y <= 23; y++) {
              if (!(wx === 5 && (y === 20 || y === 21))) {
                setAt(lx, y, lz, BLOCKS.PLANKS);
              }
            }
          }
          if (wx === 5 && wz === 176) {
            setAt(lx, 5, lz, BLOCKS.STONE);
            for (let sy = 6; sy <= 19; sy++) {
              setAt(lx, sy, lz, BLOCKS.LADDER);
            }
          } else if (wx === 6 && wz === 176) {
            for (let sy = 6; sy <= 23; sy++) {
              setAt(lx, sy, lz, BLOCKS.STONE);
            }
          }

          // Warehouse Roof (y = 24..25)
          setAt(lx, 24, lz, isOuterX || isOuterZ ? BLOCKS.BLUE_ROOF_TILE : BLOCKS.PLANKS);
          if (wz >= 173 && wz <= 176 && wx >= 5 && wx <= 11) {
            setAt(lx, 25, lz, BLOCKS.BLUE_ROOF_TILE);
          }

          // Cargo crates, chests & lanterns (y = 20)
          if (wx === 5 && wz === 173) setAt(lx, 20, lz, BLOCKS.CHEST);
          if (wx === 10 && wz === 173) setAt(lx, 20, lz, BLOCKS.CHEST);
          if (wx === 11 && wz === 173) {
            setAt(lx, 20, lz, BLOCKS.CHEST);
            setAt(lx, 21, lz, BLOCKS.CHEST);
          }
          if (wx === 10 && wz === 174) setAt(lx, 20, lz, BLOCKS.COUNTER);
          if (wx === 6 && wz === 173) setAt(lx, 20, lz, BLOCKS.LAMP);
          if (wx === 9 && wz === 174) setAt(lx, 20, lz, BLOCKS.LAMP);
        }
      }
    }

    // 3. Map-Invisible Secret Underground Tunnel Network, Crystal Treasure Vault & Ancient Bunker (Y = 4..10)
    // Strictly below Y = 11 so all IMPORTED_WORLD surface structures stay 100% untouched.
    if (wxBase + CHUNK_SIZE - 1 < 2 || wxBase > 31 || wzBase + CHUNK_SIZE - 1 < -130 || wzBase > 178) {
      return;
    }

    const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) =>
      x >= x0 && x <= x1 && z >= z0 && z <= z1;

    const isVaultAir = (wx: number, wz: number): boolean => inRect(wx, wz, 15, 25, 29, 41);
    const isBunkerAir = (wx: number, wz: number): boolean =>
      inRect(wx, wz, 5, 12, 31, 37) || inRect(wx, wz, 13, 14, 33, 35);

    const isTunnelCorridorAir = (wx: number, wz: number): boolean =>
      // North Palace Spine -> Peri Sarayı Library shaft (10, -127)
      inRect(wx, wz, 19, 21, -128, 28) ||
      inRect(wx, wz, 10, 21, -128, -126) ||
      // Palace Labyrinth Loop & Hidden Alcove
      inRect(wx, wz, 12, 19, -94, -92) ||
      inRect(wx, wz, 12, 14, -92, -72) ||
      inRect(wx, wz, 12, 19, -74, -72) ||
      inRect(wx, wz, 10, 12, -83, -81) ||
      // Village Well Branch -> (28, 23)
      inRect(wx, wz, 21, 29, 22, 24) ||
      inRect(wx, wz, 27, 29, 22, 28) ||
      inRect(wx, wz, 21, 29, 26, 28) ||
      // Hospital Branch -> (10, 53)
      inRect(wx, wz, 9, 11, 38, 53) ||
      // South Harbor Artery + Maze Loop -> Liman Deposu (5, 176)
      inRect(wx, wz, 19, 21, 42, 112) ||
      inRect(wx, wz, 4, 21, 110, 112) ||
      inRect(wx, wz, 4, 6, 112, 176) ||
      inRect(wx, wz, 10, 16, 112, 126) ||
      inRect(wx, wz, 6, 16, 124, 126) ||
      inRect(wx, wz, 16, 19, 118, 120);

    const isOpenCell = (wx: number, wz: number): boolean =>
      isVaultAir(wx, wz) || isBunkerAir(wx, wz) || isTunnelCorridorAir(wx, wz);

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (wx < 2 || wx > 31 || wz < -130 || wz > 178) continue;

        const openHere = isOpenCell(wx, wz);
        let nearOpen = openHere;
        if (!nearOpen) {
          for (let ox = -1; ox <= 1 && !nearOpen; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              if (isOpenCell(wx + ox, wz + oz)) {
                nearOpen = true;
                break;
              }
            }
          }
        }
        if (!nearOpen) continue;

        const vault = isVaultAir(wx, wz);
        const bunker = isBunkerAir(wx, wz);
        const corridor = isTunnelCorridorAir(wx, wz);

        if (!openHere) {
          // Stone & cobblestone enclosing tunnel/chamber shell (Y = 4..10)
          for (let y = 4; y <= 9; y++) {
            setAt(lx, y, lz, y === 6 ? BLOCKS.COBBLESTONE : BLOCKS.STONE);
          }
          if (inRect(wx, wz, 14, 26, 28, 42)) {
            setAt(lx, 10, lz, BLOCKS.STONE);
          }
          // Ore veins embedded visibly along Vault walls
          if (inRect(wx, wz, 14, 26, 28, 42) && (wx + wz) % 3 === 0) {
            setAt(lx, 7, lz, (wx + wz) % 2 === 0 ? BLOCKS.DIAMOND_ORE : BLOCKS.EMERALD_ORE);
          }
          continue;
        }

        // Preserve ladder shafts at (10,-127), (28,23), (10,53), (5,176)
        const isLadderShaft =
          (wx === 10 && wz === -127) ||
          (wx === 28 && wz === 23) ||
          (wx === 10 && wz === 53) ||
          (wx === 5 && wz === 176);

        if (vault) {
          const isCenterPedestal = Math.abs(wx - 20) <= 1 && Math.abs(wz - 35) <= 1;
          setAt(lx, 4, lz, BLOCKS.STONE);
          setAt(
            lx,
            5,
            lz,
            isCenterPedestal
              ? BLOCKS.GOLD_BLOCK
              : (wx + wz) % 4 === 0
                ? BLOCKS.BLUE_CRYSTAL
                : (wx + wz) % 4 === 2
                  ? BLOCKS.PURPLE_CRYSTAL
                  : BLOCKS.COBBLESTONE
          );
          for (let y = 6; y <= 9; y++) setAt(lx, y, lz, BLOCKS.AIR);
          setAt(
            lx,
            10,
            lz,
            (wx === 17 || wx === 23) && (wz === 32 || wz === 38) ? BLOCKS.SEA_LANTERN : BLOCKS.STONE
          );

          // Crystal Vault Pillars & 4 Royal Vault Chests
          const isCrystalPillar = (wx === 16 || wx === 24) && (wz === 30 || wz === 40);
          if (isCrystalPillar) {
            const cId = wx === wz - 14 ? BLOCKS.PURPLE_CRYSTAL : BLOCKS.BLUE_CRYSTAL;
            setAt(lx, 6, lz, cId);
            setAt(lx, 7, lz, cId);
            setAt(lx, 8, lz, BLOCKS.SEA_LANTERN);
          }
          if ((wx === 17 || wx === 23) && (wz === 30 || wz === 40)) {
            setAt(lx, 6, lz, BLOCKS.CHEST);
          }
          if (wx === 20 && wz === 35) {
            setAt(lx, 6, lz, BLOCKS.SEA_LANTERN);
          }
        } else if (bunker) {
          setAt(lx, 4, lz, BLOCKS.STONE);
          setAt(lx, 5, lz, (wx + wz) % 2 === 0 ? BLOCKS.PLANKS : BLOCKS.COBBLESTONE);
          for (let y = 6; y <= 8; y++) setAt(lx, y, lz, BLOCKS.AIR);
          setAt(lx, 9, lz, wx === 8 && wz === 34 ? BLOCKS.LAMP : BLOCKS.COBBLESTONE);

          // Bunker Props (leaving X=8..9, Z=34 clear for SecretWorldSystem's interactive Journal Desk)
          if (wx === 6 && wz === 32) setAt(lx, 6, lz, BLOCKS.BED);
          if (wx === 6 && wz === 36) setAt(lx, 6, lz, BLOCKS.CHEST);
          if (wx === 7 && wz === 36) setAt(lx, 6, lz, BLOCKS.OVEN);
          if (wx === 11 && wz === 32) setAt(lx, 6, lz, BLOCKS.DRAWER);
          if (wx === 6 && wz === 34) setAt(lx, 6, lz, BLOCKS.LAMP);
          if (wx === 11 && wz === 36) setAt(lx, 6, lz, BLOCKS.LAMP);
        } else if (corridor) {
          setAt(lx, 4, lz, BLOCKS.STONE);
          setAt(lx, 5, lz, (wx + wz) % 5 === 0 ? BLOCKS.STONE : BLOCKS.COBBLESTONE);
          if (!isLadderShaft) {
            for (let y = 6; y <= 8; y++) setAt(lx, y, lz, BLOCKS.AIR);
          }
          // Torch/Lamp ceiling lighting every ~7 blocks
          const placeCeilingLamp =
            (wx === 20 && wz % 7 === 0) ||
            (wz === -127 && wx % 4 === 0) ||
            (wz === 111 && wx % 5 === 0) ||
            (wx === 5 && wz % 7 === 0) ||
            (wx === 10 && wz % 6 === 0) ||
            (wz === 23 && wx % 4 === 0);
          setAt(lx, 9, lz, placeCeilingLamp ? BLOCKS.LAMP : BLOCKS.STONE);

          // Maze Alcove Hidden Treasure Chests
          if (wx === 10 && wz === -82) setAt(lx, 6, lz, BLOCKS.CHEST);
          if (wx === 19 && wz === 119) setAt(lx, 6, lz, BLOCKS.CHEST);
        }
      }
    }
  }

  private _populateFlowers(
    wxBase: number,
    wzBase: number,
    heights: Int16Array,
    noise: TerrainNoise
  ): void {
    const isNearDoorway = (wx: number, wz: number): boolean => {
      if (Math.abs(wx - 8) <= 2 && Math.abs(wz - 4) <= 2) return true;
      if (Math.abs(wx - 10) <= 2 && Math.abs(wz + 24) <= 2) return true;
      if (Math.abs(wx - 42) <= 2 && Math.abs(wz + 4) <= 2) return true;
      if (Math.abs(wx - 8) <= 2 && Math.abs(wz - 42) <= 2) return true;
      if (Math.abs(wx - -18) <= 2 && Math.abs(wz - 2) <= 2) return true;
      return false;
    };

    // Tight natural 3-5 flower bed offsets around a patch center
    const clusterOffsets: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 1],
      [1, -1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [2, 0],
      [-1, -1],
    ];

    const isInCuratedGardenBed = (wx: number, wz: number): boolean => {
      // Small 3-4 flower beds beside Starter House & Ezgi Villa courtyard
      if (wx === 2 && (wz === 7 || wz === 8 || wz === 10)) return true;
      if (wx === 14 && (wz === 8 || wz === 9)) return true;
      if ((wx === -10 || wx === -11) && wz === 2) return true;
      if (wx === -26 && (wz === 12 || wz === 13)) return true;
      if (wx === -12 && wz === -3) return true;
      return false;
    };

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        if (isNearDoorway(wx, wz)) continue;

        const baseColH = heights[lx + lz * CHUNK_SIZE];
        let surfaceY = -1;
        const scanTop = Math.min(CHUNK_HEIGHT - 2, Math.max(baseColH + 14, 38));
        const scanBot = Math.max(SEA_LEVEL + 1, baseColH - 4);
        for (let y = scanTop; y >= scanBot; y--) {
          const b = this.data[this._idx(lx, y, lz)];
          if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
            if (b === BLOCKS.GRASS && this.data[this._idx(lx, y + 1, lz)] === BLOCKS.AIR) {
              surfaceY = y;
            }
            break;
          }
        }
        if (surfaceY < SEA_LEVEL + 2 || surfaceY >= 36) continue;

        let shouldPlace = isInCuratedGardenBed(wx, wz);
        let bedSeedX = wx;
        let bedSeedZ = wz;

        if (!shouldPlace) {
          // Sparse 16x16 meadow cells: ~28% of cells get a single tidy 3-5 flower bed (~85% sparser overall)
          const cellX = Math.floor(wx / 16);
          const cellZ = Math.floor(wz / 16);
          const cellGate = noise.hash2D(cellX * 13.7 + 5.1, cellZ * 19.3 - 4.2);
          if (cellGate > 0.72) {
            const ox = Math.floor(noise.hash2D(cellX * 3.1 + 1.4, cellZ * 7.7 - 2.9) * 10);
            const oz = Math.floor(noise.hash2D(cellX * 9.3 - 4.1, cellZ * 5.3 + 8.6) * 10);
            const centerX = cellX * 16 + 3 + ox;
            const centerZ = cellZ * 16 + 3 + oz;
            const dx = wx - centerX;
            const dz = wz - centerZ;
            if (Math.abs(dx) <= 2 && Math.abs(dz) <= 1) {
              const bedCount = 3 + Math.floor(noise.hash2D(cellX * 21.1, cellZ * 11.9) * 3); // 3..5 flowers
              const startSlot = Math.floor(noise.hash2D(cellX * 4.9, cellZ * 15.3) * clusterOffsets.length);
              for (let k = 0; k < bedCount; k++) {
                const pair = clusterOffsets[(startSlot + k * 2) % clusterOffsets.length];
                if (pair[0] === dx && pair[1] === dz) {
                  shouldPlace = true;
                  bedSeedX = centerX;
                  bedSeedZ = centerZ;
                  break;
                }
              }
            }
          }
        }

        if (!shouldPlace) continue;

        // Pick one primary species per flower bed with an occasional complementary accent
        const clusterNoise = noise.fbm(bedSeedX * 0.065 - 11.2, bedSeedZ * 0.065 + 14.5, 2);
        const accentHash = noise.hash2D(wx * 7.3, wz * 5.9);
        let flowerId: number;
        if (accentHash > 0.84) {
          flowerId = FLOWER_BLOCK_IDS[Math.floor((accentHash * 97) % FLOWER_BLOCK_IDS.length)];
        } else if (clusterNoise < 0.24) {
          flowerId = BLOCKS.FLOWER_DAISY;
        } else if (clusterNoise < 0.36) {
          flowerId = BLOCKS.FLOWER_TULIP_RED;
        } else if (clusterNoise < 0.47) {
          flowerId = BLOCKS.FLOWER_TULIP_YELLOW;
        } else if (clusterNoise < 0.58) {
          flowerId = BLOCKS.FLOWER_SUNFLOWER;
        } else if (clusterNoise < 0.70) {
          flowerId = BLOCKS.FLOWER_LAVENDER;
        } else if (clusterNoise < 0.82) {
          flowerId = BLOCKS.FLOWER_ROSE;
        } else {
          flowerId = BLOCKS.FLOWER_BELLFLOWER;
        }

        this.data[this._idx(lx, surfaceY + 1, lz)] = flowerId;
      }
    }
  }

  private _addSubBox(
    buf: MeshBuffers,
    atlas: TextureAtlas,
    bx: number,
    by: number,
    bz: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    tiles: { top: number; bottom: number; side: number },
    lightBoost = 1.0
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;

    for (const face of FACES) {
      const vOffset = buf.pos.length / 3;
      const tileIdx = tiles[face.role];
      const { u0, u1, v0, v1 } = atlas.getUVs(tileIdx);

      for (let i = 0; i < 4; i++) {
        const c = face.corners[i];
        buf.pos.push(
          bx + x0 + c[0] * dx,
          by + y0 + c[1] * dy,
          bz + z0 + c[2] * dz
        );
        buf.norm.push(face.dir[0], face.dir[1], face.dir[2]);
        const s = Math.min(1.35, face.shade * lightBoost);
        buf.col.push(s, s, s);
      }

      buf.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      buf.idx.push(
        vOffset,
        vOffset + 1,
        vOffset + 2,
        vOffset,
        vOffset + 2,
        vOffset + 3
      );
    }
  }

  private _addCropQuads(
    buf: MeshBuffers,
    atlas: TextureAtlas,
    bx: number,
    by: number,
    bz: number,
    tileIdx: number,
    heightScale = 1.0,
    yOffset = 0,
    widthScale = 1.0
  ): void {
    const { u0, u1, v0, v1 } = atlas.getUVs(tileIdx);
    const y0 = by - 0.06 + yOffset;
    const y1 = y0 + 0.96 * heightScale;
    const halfW = 0.38 * widthScale;
    const inset = 0.25 * widthScale;
    const x0 = bx + 0.5 - halfW;
    const x1 = bx + 0.5 + halfW;
    const z0 = bz + 0.5 - halfW;
    const z1 = bz + 0.5 + halfW;
    const xi0 = bx + 0.5 - inset;
    const xi1 = bx + 0.5 + inset;
    const zi0 = bz + 0.5 - inset;
    const zi1 = bz + 0.5 + inset;

    // Classic Minecraft 4-plane hashtag (#) crop layout
    const planes: Array<{ p: [number, number, number][]; n: [number, number, number] }> = [
      {
        p: [
          [x0, y0, zi0],
          [x1, y0, zi0],
          [x1, y1, zi0],
          [x0, y1, zi0],
        ],
        n: [0, 0, 1],
      },
      {
        p: [
          [x0, y0, zi1],
          [x1, y0, zi1],
          [x1, y1, zi1],
          [x0, y1, zi1],
        ],
        n: [0, 0, -1],
      },
      {
        p: [
          [xi0, y0, z0],
          [xi0, y0, z1],
          [xi0, y1, z1],
          [xi0, y1, z0],
        ],
        n: [1, 0, 0],
      },
      {
        p: [
          [xi1, y0, z0],
          [xi1, y0, z1],
          [xi1, y1, z1],
          [xi1, y1, z0],
        ],
        n: [-1, 0, 0],
      },
    ];

    for (const pl of planes) {
      const vOffset = buf.pos.length / 3;
      for (let i = 0; i < 4; i++) {
        buf.pos.push(pl.p[i][0], pl.p[i][1], pl.p[i][2]);
        buf.norm.push(pl.n[0], pl.n[1], pl.n[2]);
        buf.col.push(0.95, 0.95, 0.95);
      }
      buf.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      buf.idx.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    }
  }

  private _disposeMeshes(scene?: THREE.Scene): void {
    const removeAndDispose = (m: THREE.Mesh | null): null => {
      if (!m) return null;
      if (scene) scene.remove(m);
      else m.parent?.remove(m);
      m.geometry.dispose();
      return null;
    };
    this.opaqueMesh = removeAndDispose(this.opaqueMesh);
    this.cropMesh = removeAndDispose(this.cropMesh);
    this.glassMesh = removeAndDispose(this.glassMesh);
    this.waterMesh = removeAndDispose(this.waterMesh);
  }

  rebuildMesh(atlas: TextureAtlas, scene: THREE.Scene): void {
    this._disposeMeshes(scene);
    this.lampCoords.length = 0;
    this.signCoords.length = 0;
    this.frameCoords.length = 0;
    this.easelCoords.length = 0;
    this.flowerCoords.length = 0;

    const opaqueBuf = _opaqueScratch;
    const cropBuf = _cropScratch;
    const glassBuf = _glassScratch;
    const waterBuf = _waterScratch;
    resetMeshBuffers(opaqueBuf);
    resetMeshBuffers(cropBuf);
    resetMeshBuffers(glassBuf);
    resetMeshBuffers(waterBuf);

    const nPosX = this.world.getChunk(this.cx + 1, this.cz);
    const nNegX = this.world.getChunk(this.cx - 1, this.cz);
    const nPosZ = this.world.getChunk(this.cx, this.cz + 1);
    const nNegZ = this.world.getChunk(this.cx, this.cz - 1);

    const wxBase = this.cx * CHUNK_SIZE;
    const wzBase = this.cz * CHUNK_SIZE;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const blockId = this.data[this._idx(lx, y, lz)];
          if (blockId === BLOCKS.AIR) continue;

          const meta = BLOCK_META[blockId];
          if (!meta) continue;

          const wx = wxBase + lx;
          const wz = wzBase + lz;

          // Realistic human-scale 3D voxel geometry for all furniture & appliances
          if (blockId === BLOCKS.CHAIR) {
            // Ergonomic human-scale chair: 0.46m seat height, 4 legs, cushioned seat, slatted backrest
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0, 0.16, 0.24, 0.40, 0.26, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0, 0.16, 0.86, 0.40, 0.26, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0, 0.76, 0.24, 0.40, 0.86, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0, 0.76, 0.86, 0.40, 0.86, { top: 7, bottom: 7, side: 7 });
            // Wooden seat base + soft red cushion
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.40, 0.14, 0.88, 0.48, 0.88, { top: 8, bottom: 8, side: 8 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0.48, 0.18, 0.84, 0.54, 0.84, { top: 44, bottom: 44, side: 44 });
            // Tall backrest at -Z (or +Z? Let's place backrest at z: 0.14..0.24 so sitter faces +Z / into room!)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.48, 0.14, 0.24, 1.16, 0.24, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0.48, 0.14, 0.86, 1.16, 0.24, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.24, 0.74, 0.15, 0.76, 0.88, 0.23, { top: 8, bottom: 8, side: 8 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.24, 0.98, 0.15, 0.76, 1.14, 0.23, { top: 8, bottom: 8, side: 8 });
            continue;
          }

          if (blockId === BLOCKS.BED) {
            // Full 1.88m long x 1.0m wide bed extending toward -Z (headboard at +Z)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0, 0.84, 0.98, 0.96, 0.98, { top: 7, bottom: 7, side: 7 }); // tall headboard
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, -0.84, 0.18, 0.24, -0.70, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.82, 0, -0.84, 0.96, 0.24, -0.70, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.24, -0.86, 0.98, 0.42, 0.86, { top: 8, bottom: 8, side: 8 }); // oak frame
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.05, 0.42, 0.44, 0.95, 0.64, 0.84, { top: 16, bottom: 16, side: 16 }); // pillow
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.42, -0.84, 0.96, 0.60, 0.46, { top: 21, bottom: 22, side: 22 }); // red blanket
            continue;
          }

          if (blockId === BLOCKS.CHEST) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.04, 0.96, 0.90, 0.96, { top: 24, bottom: 24, side: 23 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 0.44, 0.94, 0.58, 0.64, 0.99, { top: 10, bottom: 10, side: 10 });
            continue;
          }

          if (blockId === BLOCKS.LOCKED_CHEST) {
            // Reinforced chest with side tile 143 (gold reinforced corners)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.04, 0.96, 0.90, 0.96, { top: 24, bottom: 24, side: 143 });
            // Distinctive golden padlock & steel shackle latch in front
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.40, 0.40, 0.94, 0.60, 0.66, 1.01, { top: 10, bottom: 10, side: 10 }, 1.3);
            continue;
          }

          if (blockId === BLOCKS.ALARM_BELL) {
            // Wall/floor bracket
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.28, 0, 0.28, 0.72, 0.14, 0.72, { top: 18, bottom: 18, side: 18 });
            // Golden brass bell cup
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.32, 0.14, 0.32, 0.68, 0.54, 0.68, { top: 10, bottom: 10, side: 10 }, 1.25);
            // Red alarm strobe / beacon dome
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.36, 0.54, 0.36, 0.64, 0.82, 0.64, { top: 21, bottom: 21, side: 21 }, 1.4);
            continue;
          }

          if (blockId === BLOCKS.DIAMOND_CHEST) {
            // Cyan diamond crystal reinforced chest
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.04, 0.96, 0.90, 0.96, { top: 152, bottom: 152, side: 152 });
            // Solid polished gold padlock & lock plate
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.40, 0.40, 0.94, 0.60, 0.66, 1.01, { top: 10, bottom: 10, side: 10 }, 1.35);
            continue;
          }

          if (blockId === BLOCKS.GARDEN_LANTERN) {
            this.lampCoords.push({ x: wx, y: y + 0.6, z: wz, color: 0xffcc66 });
            // Dark pillar post
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.40, 0, 0.40, 0.60, 0.50, 0.60, { top: 18, bottom: 18, side: 18 });
            // Lantern fixture & warm golden lens
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.28, 0.50, 0.28, 0.72, 0.95, 0.72, { top: 155, bottom: 18, side: 155 }, 1.35);
            // Cap finial
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.24, 0.95, 0.24, 0.76, 1.05, 0.76, { top: 18, bottom: 18, side: 18 });
            continue;
          }

          if (blockId === BLOCKS.FIREPLACE) {
            this.lampCoords.push({ x: wx, y: y + 0.3, z: wz, color: 0xff6611 });
            // Outer brick surround
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0, 1, 1, 1, { top: 147, bottom: 18, side: 147 });
            // Glowing fire cavity
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.1, 0.22, 0.78, 0.65, 0.78, { top: 27, bottom: 27, side: 27 }, 1.4);
            continue;
          }

          if (blockId === BLOCKS.GRAND_PIANO) {
            // Piano body (gloss black with music stand)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.45, 0, 1, 0.82, 1, { top: 148, bottom: 18, side: 148 });
            // Piano legs
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.06, 0, 0.06, 0.16, 0.45, 0.16, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.84, 0, 0.06, 0.94, 0.45, 0.16, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.45, 0, 0.84, 0.55, 0.45, 0.94, { top: 18, bottom: 18, side: 18 });
            // Open propped lid
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.82, 0.08, 0.98, 1.25, 0.88, { top: 148, bottom: 148, side: 148 });
            continue;
          }

          if (blockId === BLOCKS.BILLIARDS_TABLE) {
            // Wooden table legs
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.04, 0.18, 0.55, 0.18, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.82, 0, 0.04, 0.96, 0.55, 0.18, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.82, 0.18, 0.55, 0.96, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.82, 0, 0.82, 0.96, 0.55, 0.96, { top: 7, bottom: 7, side: 7 });
            // Green felt playing surface with mahogany cushion border
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.06, 0.55, -0.06, 1.06, 0.76, 1.06, { top: 149, bottom: 7, side: 149 });
            continue;
          }

          if (blockId === BLOCKS.CINEMA_SCREEN) {
            // Ultra-wide display panel mounted on wall
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.86, 0.04, 0.02, 0.98, 0.96, 0.98, { top: 18, bottom: 18, side: 150 }, 1.3);
            continue;
          }

          if (blockId === BLOCKS.ROYAL_BED) {
            // Ornate golden crown headboard
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.35, 0.82, 1, 1.15, 0.98, { top: 10, bottom: 10, side: 10 }, 1.25);
            // Red velvet mattress & duvet
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0, 0.02, 0.98, 0.55, 0.84, { top: 151, bottom: 7, side: 151 });
            // Satin pillows
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0.55, 0.62, 0.92, 0.65, 0.82, { top: 134, bottom: 134, side: 134 });
            continue;
          }

          if (blockId === BLOCKS.OBSERVATION_TELESCOPE) {
            // Tripod stand
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.40, 0, 0.40, 0.60, 0.65, 0.60, { top: 18, bottom: 18, side: 18 });
            // Golden brass optical tube pointing East
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.15, 0.65, 0.35, 0.85, 0.88, 0.65, { top: 10, bottom: 10, side: 153 }, 1.35);
            // Front lens & eyepiece
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.85, 0.62, 0.32, 0.96, 0.91, 0.68, { top: 27, bottom: 27, side: 27 }, 1.4);
            continue;
          }

          if (blockId === BLOCKS.SUN_BED) {
            // Wooden frame & striped mattress
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0, 0.02, 0.92, 0.28, 0.98, { top: 154, bottom: 7, side: 154 });
            // Reclined backrest
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0.28, 0.04, 0.92, 0.58, 0.38, { top: 154, bottom: 7, side: 154 });
            continue;
          }

          if (blockId === BLOCKS.AQUARIUM) {
            // Glass tank with swimming tropical fish and bubbles
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.02, 0.02, 0.98, 0.98, 0.98, { top: 146, bottom: 146, side: 146 }, 1.25);
            continue;
          }

          if (blockId === BLOCKS.GOLDEN_NEST) {
            this.lampCoords.push({ x: wx, y: y + 0.4, z: wz, color: 0xfde047 });
            // Golden straw woven ring & warm cushioned center
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0, 0.10, 0.90, 0.24, 0.90, { top: 156, bottom: 10, side: 156 }, 1.15);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.24, 0.18, 0.82, 0.36, 0.82, { top: 156, bottom: 156, side: 10 }, 1.25);
            continue;
          }

          if (blockId === BLOCKS.TABLE) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.1, 0.78, -0.1, 1.1, 0.92, 1.1, { top: 25, bottom: 8, side: 26 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.04, 0, -0.04, 0.12, 0.78, 0.12, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.88, 0, -0.04, 1.04, 0.78, 0.12, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.04, 0, 0.88, 0.12, 0.78, 1.04, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.88, 0, 0.88, 1.04, 0.78, 1.04, { top: 7, bottom: 7, side: 7 });
            continue;
          }

          if (blockId === BLOCKS.LAMP) {
            this.lampCoords.push({ x: wx, y, z: wz, color: 0xffb84d });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.24, 0, 0.24, 0.76, 0.14, 0.76, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.14, 0.44, 0.56, 0.75, 0.56, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.75, 0.22, 0.78, 1.24, 0.78, { top: 27, bottom: 27, side: 27 }, 1.35);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 1.24, 0.18, 0.82, 1.34, 0.82, { top: 3, bottom: 3, side: 3 });
            continue;
          }

          if (blockId === BLOCKS.DOOR_CLOSED || blockId === BLOCKS.DOOR_OPEN) {
            const aboveId = this.world.getBlock(wx, y + 1, wz);
            const twoTall = aboveId === BLOCKS.AIR;
            const totalH = twoTall ? 1.98 : 0.98;
            const isOpen = blockId === BLOCKS.DOOR_OPEN;

            // Auto-orient doorway along X or Z wall based on adjacent solid blocks
            const solidX =
              BLOCK_META[this.world.getBlock(wx - 1, y, wz)]?.solid ||
              BLOCK_META[this.world.getBlock(wx + 1, y, wz)]?.solid;
            const solidZ =
              BLOCK_META[this.world.getBlock(wx, y, wz - 1)]?.solid ||
              BLOCK_META[this.world.getBlock(wx, y, wz + 1)]?.solid;
            const alongZ = Boolean(solidZ && !solidX);

            if (!alongZ) {
              // Doorway spans X-axis (walls on -X and +X); frame jambs on left & right + top lintel
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.0, 0.02, 0.07, totalH, 0.22, { top: 7, bottom: 7, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.93, 0.0, 0.02, 1.0, totalH, 0.22, { top: 7, bottom: 7, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, totalH - 0.06, 0.02, 1.0, totalH, 0.22, { top: 7, bottom: 7, side: 7 });

              if (!isOpen) {
                // Closed leaf spanning between jambs + brass doorknob
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.07, 0.0, 0.05, 0.93, 1.0, 0.19, { top: 8, bottom: 8, side: 29 });
                if (twoTall) {
                  this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.07, 1.0, 0.05, 0.93, totalH - 0.06, 0.19, { top: 8, bottom: 8, side: 28 });
                }
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.78, 0.88, 0.01, 0.88, 1.02, 0.23, { top: 10, bottom: 10, side: 10 });
              } else {
                // Open leaf swung 90 deg inward at left hinge
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.07, 0.0, 0.14, 0.21, 1.0, 0.98, { top: 8, bottom: 8, side: 29 });
                if (twoTall) {
                  this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.07, 1.0, 0.14, 0.21, totalH - 0.06, 0.98, { top: 8, bottom: 8, side: 28 });
                }
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.03, 0.88, 0.82, 0.25, 1.02, 0.92, { top: 10, bottom: 10, side: 10 });
              }
            } else {
              // Doorway spans Z-axis (walls on -Z and +Z); frame jambs on front & back + top lintel
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.0, 0.0, 0.22, totalH, 0.07, { top: 7, bottom: 7, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.0, 0.93, 0.22, totalH, 1.0, { top: 7, bottom: 7, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, totalH - 0.06, 0.0, 0.22, totalH, 1.0, { top: 7, bottom: 7, side: 7 });

              if (!isOpen) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.05, 0.0, 0.07, 0.19, 1.0, 0.93, { top: 8, bottom: 8, side: 29 });
                if (twoTall) {
                  this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.05, 1.0, 0.07, 0.19, totalH - 0.06, 0.93, { top: 8, bottom: 8, side: 28 });
                }
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.01, 0.88, 0.78, 0.23, 1.02, 0.88, { top: 10, bottom: 10, side: 10 });
              } else {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.0, 0.07, 0.98, 1.0, 0.21, { top: 8, bottom: 8, side: 29 });
                if (twoTall) {
                  this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 1.0, 0.07, 0.98, totalH - 0.06, 0.21, { top: 8, bottom: 8, side: 28 });
                }
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.82, 0.88, 0.03, 0.92, 1.02, 0.25, { top: 10, bottom: 10, side: 10 });
              }
            }
            continue;
          }

          if (blockId === BLOCKS.FAUCET || blockId === BLOCKS.FAUCET_ON) {
            // Waist-height vanity cabinet + ceramic sink basin + tall chrome mixer tap
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0, 0.12, 0.88, 0.78, 0.84, { top: 8, bottom: 8, side: 39 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.06, 0.78, 0.08, 0.94, 0.94, 0.88, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.94, 0.14, 0.56, 1.20, 0.28, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 1.12, 0.26, 0.56, 1.20, 0.52, { top: 3, bottom: 3, side: 3 });
            if (blockId === BLOCKS.FAUCET_ON) {
              this._addSubBox(waterBuf, atlas, wx, y, wz, 0.45, 0.90, 0.44, 0.55, 1.12, 0.54, { top: 4, bottom: 4, side: 4 });
              this._addSubBox(waterBuf, atlas, wx, y, wz, 0.18, 0.89, 0.26, 0.82, 0.96, 0.78, { top: 4, bottom: 4, side: 4 });
            }
            continue;
          }

          if (blockId === BLOCKS.FRIDGE || blockId === BLOCKS.FRIDGE_OPEN) {
            const aboveId = this.world.getBlock(wx, y + 1, wz);
            const hTop = aboveId === BLOCKS.AIR ? 2.02 : 0.98;
            if (blockId === BLOCKS.FRIDGE) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.05, 0, 0.06, 0.95, hTop, 0.94, { top: 16, bottom: 16, side: 36 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0.55, 0.94, 0.83, 1.25, 0.99, { top: 3, bottom: 3, side: 3 });
            } else {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.05, 0, 0.06, 0.95, hTop, 0.74, { top: 16, bottom: 16, side: 16 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.1, 0.72, 0.88, hTop - 0.1, 0.76, { top: 14, bottom: 14, side: 14 }, 1.25);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.20, 0.85, 0.54, 0.40, 1.04, 0.72, { top: 13, bottom: 13, side: 13 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.54, 0.85, 0.54, 0.76, 1.06, 0.72, { top: 10, bottom: 10, side: 10 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.74, 0.15, hTop, 1.44, { top: 16, bottom: 16, side: 36 });
            }
            continue;
          }

          if (blockId === BLOCKS.WARDROBE || blockId === BLOCKS.WARDROBE_OPEN) {
            const aboveId = this.world.getBlock(wx, y + 1, wz);
            const hTop = aboveId === BLOCKS.AIR ? 2.04 : 0.98;
            if (blockId === BLOCKS.WARDROBE) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.06, 0.96, hTop, 0.94, { top: 8, bottom: 8, side: 37 });
            } else {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.06, 0.96, hTop, 0.72, { top: 8, bottom: 8, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0.74, 0.38, 0.42, hTop - 0.32, 0.64, { top: 14, bottom: 14, side: 14 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.54, 0.74, 0.38, 0.82, hTop - 0.32, 0.64, { top: 21, bottom: 21, side: 21 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0, 0.72, 0.13, hTop, 1.18, { top: 8, bottom: 8, side: 37 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.87, 0, 0.72, 0.98, hTop, 1.18, { top: 8, bottom: 8, side: 37 });
            }
            continue;
          }

          if (blockId === BLOCKS.DRAWER || blockId === BLOCKS.DRAWER_OPEN) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.06, 0.96, 0.96, 0.90, { top: 8, bottom: 8, side: 38 });
            if (blockId === BLOCKS.DRAWER_OPEN) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0.64, 0.90, 0.90, 0.88, 1.24, { top: 24, bottom: 8, side: 38 });
            }
            continue;
          }

          if (blockId === BLOCKS.COUNTER) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0, 0.04, 0.98, 0.84, 0.94, { top: 8, bottom: 8, side: 39 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.84, 0.0, 1.0, 0.98, 0.98, { top: 3, bottom: 3, side: 3 });
            continue;
          }

          if (blockId === BLOCKS.OVEN || blockId === BLOCKS.OVEN_ON) {
            const isOn = blockId === BLOCKS.OVEN_ON;
            const sideTile = isOn ? 41 : 40;
            if (isOn) {
              this.lampCoords.push({ x: wx, y, z: wz, color: 0xfb923c });
            }
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, 0.04, 0.96, 0.96, 0.96, { top: 3, bottom: 3, side: sideTile }, isOn ? 1.25 : 1.0);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0.96, 0.16, 0.40, 1.0, 0.40, { top: isOn ? 10 : 9, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.60, 0.96, 0.16, 0.84, 1.0, 0.40, { top: 9, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0.96, 0.60, 0.40, 1.0, 0.84, { top: 9, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.60, 0.96, 0.60, 0.84, 1.0, 0.84, { top: isOn ? 10 : 9, bottom: 3, side: 3 });
            continue;
          }

          if (blockId === BLOCKS.TOILET) {
            // Human-sized ergonomic toilet: 0.48m seat height, 1.04m tank
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.26, 0, 0.34, 0.74, 0.32, 0.80, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.32, 0.30, 0.82, 0.50, 0.92, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0.36, 0.04, 0.84, 1.04, 0.32, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0.86, 0.14, 0.16, 0.94, 0.26, { top: 3, bottom: 3, side: 3 });
            continue;
          }

          if (blockId === BLOCKS.BATHTUB || blockId === BLOCKS.BATHTUB_FULL) {
            // Full soaking bathtub (1.6m wide x 0.92m deep x 0.66m high)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.30, 0, 0.04, 1.30, 0.14, 0.96, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.30, 0.14, 0.04, -0.16, 0.64, 0.96, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 1.16, 0.14, 0.04, 1.30, 0.64, 0.96, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.16, 0.14, 0.04, 1.16, 0.64, 0.18, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.16, 0.14, 0.82, 1.16, 0.64, 0.96, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.64, 0.06, 0.56, 0.84, 0.20, { top: 3, bottom: 3, side: 3 });
            if (blockId === BLOCKS.BATHTUB_FULL) {
              this._addSubBox(waterBuf, atlas, wx, y, wz, -0.16, 0.46, 0.18, 1.16, 0.56, 0.82, { top: 4, bottom: 4, side: 4 });
            }
            continue;
          }

          if (blockId === BLOCKS.SOFA) {
            // Wide 2-seat couch matching character leg/torso scale
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.28, 0, 0.10, -0.14, 0.16, 0.24, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 1.14, 0, 0.10, 1.28, 0.16, 0.24, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.28, 0, 0.78, -0.14, 0.16, 0.92, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 1.14, 0, 0.78, 1.28, 0.16, 0.92, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.32, 0.16, 0.12, 1.32, 0.48, 0.94, { top: 44, bottom: 44, side: 44 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.34, 0.48, 0.14, -0.14, 0.72, 0.92, { top: 44, bottom: 44, side: 44 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 1.14, 0.48, 0.14, 1.34, 0.72, 0.92, { top: 44, bottom: 44, side: 44 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.34, 0.48, 0.04, 1.34, 1.06, 0.26, { top: 44, bottom: 44, side: 44 });
            continue;
          }

          if (blockId === BLOCKS.TV || blockId === BLOCKS.TV_ON) {
            const isOn = blockId === BLOCKS.TV_ON;
            if (isOn) {
              this.lampCoords.push({ x: wx, y, z: wz, color: 0x38bdf8 });
            }
            // Wide media console + 1.56m wide TV panel
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.20, 0, 0.26, 1.20, 0.34, 0.74, { top: 8, bottom: 8, side: 38 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 0.34, 0.44, 0.58, 0.48, 0.56, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.28, 0.48, 0.42, 1.28, 1.34, 0.56, { top: 3, bottom: 3, side: isOn ? 46 : 45 }, isOn ? 1.35 : 1.0);
            continue;
          }

          if (blockId === BLOCKS.COMPUTER || blockId === BLOCKS.COMPUTER_ON) {
            const isOn = blockId === BLOCKS.COMPUTER_ON;
            if (isOn) {
              this.lampCoords.push({ x: wx, y, z: wz, color: 0x22d3ee });
            }
            // Full desk (0.76m tall) + wide monitor + keyboard + mouse + PC tower
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.15, 0.68, 0.06, 1.15, 0.78, 0.94, { top: 8, bottom: 8, side: 8 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.10, 0, 0.10, 0.02, 0.68, 0.22, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.98, 0, 0.10, 1.10, 0.68, 0.22, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.10, 0, 0.78, 0.02, 0.68, 0.90, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.98, 0, 0.78, 1.10, 0.68, 0.90, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.34, 0.78, 0.22, 0.48, 0.90, 0.32, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, -0.02, 0.88, 0.18, 0.82, 1.40, 0.28, { top: 3, bottom: 3, side: isOn ? 48 : 47 }, isOn ? 1.35 : 1.0);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.78, 0.50, 0.64, 0.82, 0.72, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.70, 0.78, 0.54, 0.80, 0.82, 0.68, { top: 3, bottom: 3, side: 3 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.88, 0.78, 0.18, 1.08, 1.24, 0.76, { top: 3, bottom: 3, side: isOn ? 14 : 3 });
            continue;
          }

          if (blockId === BLOCKS.FENCE) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.375, 0, 0.375, 0.625, 1.0, 0.625, { top: 7, bottom: 7, side: 7 });
            const connects = (nx: number, nz: number) => {
              const nb = this.world.getBlock(nx, y, nz);
              return nb === BLOCKS.FENCE || Boolean(BLOCK_META[nb]?.solid);
            };
            if (connects(wx + 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.625, 0.36, 0.43, 1.0, 0.50, 0.57, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.625, 0.72, 0.43, 1.0, 0.86, 0.57, { top: 8, bottom: 8, side: 8 });
            }
            if (connects(wx - 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.36, 0.43, 0.375, 0.50, 0.57, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.72, 0.43, 0.375, 0.86, 0.57, { top: 8, bottom: 8, side: 8 });
            }
            if (connects(wx, wz + 1)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.43, 0.36, 0.625, 0.57, 0.50, 1.0, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.43, 0.72, 0.625, 0.57, 0.86, 1.0, { top: 8, bottom: 8, side: 8 });
            }
            if (connects(wx, wz - 1)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.43, 0.36, 0.0, 0.57, 0.50, 0.375, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.43, 0.72, 0.0, 0.57, 0.86, 0.375, { top: 8, bottom: 8, side: 8 });
            }
            continue;
          }

          if (blockId === BLOCKS.SIGN) {
            this.signCoords.push({ x: wx, y, z: wz });
            const isSolidWall = (nx: number, nz: number) => {
              const nb = this.world.getBlock(nx, y, nz);
              return nb !== BLOCKS.AIR && nb !== BLOCKS.SIGN && Boolean(BLOCK_META[nb]?.solid);
            };
            if (isSolidWall(wx, wz - 1)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0.25, 0.0, 0.92, 0.78, 0.09, { top: 8, bottom: 8, side: 76 });
            } else if (isSolidWall(wx, wz + 1)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0.25, 0.91, 0.92, 0.78, 1.0, { top: 8, bottom: 8, side: 76 });
            } else if (isSolidWall(wx - 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.25, 0.08, 0.09, 0.78, 0.92, { top: 8, bottom: 8, side: 76 });
            } else if (isSolidWall(wx + 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.91, 0.25, 0.08, 1.0, 0.78, 0.92, { top: 8, bottom: 8, side: 76 });
            } else {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0, 0.44, 0.56, 0.52, 0.56, { top: 7, bottom: 7, side: 7 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0.50, 0.44, 0.92, 0.98, 0.56, { top: 8, bottom: 8, side: 76 });
            }
            continue;
          }

          if (blockId === BLOCKS.PICTURE_FRAME) {
            const isSolidWall = (nx: number, nz: number) => {
              const nb = this.world.getBlock(nx, y, nz);
              return nb !== BLOCKS.AIR && nb !== BLOCKS.PICTURE_FRAME && nb !== BLOCKS.SIGN && Boolean(BLOCK_META[nb]?.solid);
            };
            const frameMatTiles = { top: 8, bottom: 8, side: 8 };
            const canvasTiles = { top: 134, bottom: 134, side: 134 };
            let facing: 'pz' | 'nz' | 'px' | 'nx' | 'floor' = 'floor';
            if (isSolidWall(wx, wz - 1)) {
              facing = 'pz';
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0.12, 0.0, 0.90, 0.88, 0.06, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.20, 0.04, 0.82, 0.80, 0.08, canvasTiles);
            } else if (isSolidWall(wx, wz + 1)) {
              facing = 'nz';
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0.12, 0.94, 0.90, 0.88, 1.0, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.20, 0.92, 0.82, 0.80, 0.96, canvasTiles);
            } else if (isSolidWall(wx - 1, wz)) {
              facing = 'px';
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.0, 0.12, 0.10, 0.06, 0.88, 0.90, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.20, 0.18, 0.08, 0.80, 0.82, canvasTiles);
            } else if (isSolidWall(wx + 1, wz)) {
              facing = 'nx';
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.94, 0.12, 0.10, 1.0, 0.88, 0.90, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.92, 0.20, 0.18, 0.96, 0.80, 0.82, canvasTiles);
            } else {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.0, 0.44, 0.56, 0.22, 0.56, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.10, 0.18, 0.44, 0.90, 0.92, 0.52, frameMatTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.26, 0.43, 0.82, 0.84, 0.54, canvasTiles);
            }
            this.frameCoords.push({ x: wx, y, z: wz, facing });
            continue;
          }

          if (blockId === BLOCKS.EASEL) {
            this.easelCoords.push({ x: wx, y, z: wz });
            const woodTiles = { top: 8, bottom: 8, side: 7 };
            const canvasTiles = { top: 134, bottom: 134, side: 134 };
            // Tripod / A-frame wooden legs + shelf + center spine
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.0, 0.64, 0.30, 0.52, 0.72, woodTiles);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.70, 0.0, 0.64, 0.78, 0.52, 0.72, woodTiles);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.46, 0.0, 0.24, 0.54, 0.96, 0.32, woodTiles);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.46, 0.36, 0.45, 0.54, 1.26, 0.52, woodTiles);
            // Horizontal paint ledge
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.42, 0.42, 0.88, 0.48, 0.60, woodTiles);
            // Canvas board
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.48, 0.44, 0.86, 1.20, 0.52, canvasTiles);
            continue;
          }

          if (blockId === BLOCKS.LADDER) {
            const isSolidWall = (nx: number, nz: number) => {
              const nb = this.world.getBlock(nx, y, nz);
              return nb !== BLOCKS.AIR && nb !== BLOCKS.LADDER && Boolean(BLOCK_META[nb]?.solid);
            };
            const ladderTiles = { top: 8, bottom: 8, side: 8 };
            if (isSolidWall(wx, wz + 1)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0, 0.88, 0.24, 1.0, 0.99, ladderTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0, 0.88, 0.86, 1.0, 0.99, ladderTiles);
              for (const ry of [0.15, 0.40, 0.65, 0.90]) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, ry, 0.86, 0.86, ry + 0.08, 0.97, ladderTiles);
              }
            } else if (isSolidWall(wx - 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.01, 0, 0.14, 0.12, 1.0, 0.24, ladderTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.01, 0, 0.76, 0.12, 1.0, 0.86, ladderTiles);
              for (const ry of [0.15, 0.40, 0.65, 0.90]) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.03, ry, 0.14, 0.14, ry + 0.08, 0.86, ladderTiles);
              }
            } else if (isSolidWall(wx + 1, wz)) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.88, 0, 0.14, 0.99, 1.0, 0.24, ladderTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.88, 0, 0.76, 0.99, 1.0, 0.86, ladderTiles);
              for (const ry of [0.15, 0.40, 0.65, 0.90]) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.86, ry, 0.14, 0.97, ry + 0.08, 0.86, ladderTiles);
              }
            } else {
              // North wall (wz - 1) or freestanding upright ladder
              const z0 = isSolidWall(wx, wz - 1) ? 0.01 : 0.44;
              const z1 = isSolidWall(wx, wz - 1) ? 0.12 : 0.56;
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0, z0, 0.24, 1.0, z1, ladderTiles);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0, z0, 0.86, 1.0, z1, ladderTiles);
              for (const ry of [0.15, 0.40, 0.65, 0.90]) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, ry, z0 + 0.02, 0.86, ry + 0.08, z1 + 0.02, ladderTiles);
              }
            }
            continue;
          }

          if (blockId === BLOCKS.HEART_BED) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0, 0.84, 0.98, 1.02, 0.98, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.84, 0.80, 0.42, 1.12, 0.98, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.58, 0.84, 0.80, 0.78, 1.12, 0.98, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0, -0.84, 0.18, 0.24, -0.70, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.82, 0, -0.84, 0.96, 0.24, -0.70, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.02, 0.24, -0.86, 0.98, 0.42, 0.86, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.06, 0.42, 0.44, 0.94, 0.64, 0.84, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.42, -0.84, 0.96, 0.60, 0.46, { top: 111, bottom: 111, side: 111 });
            continue;
          }

          if (blockId === BLOCKS.STAR_LAMP) {
            this.lampCoords.push({ x: wx, y, z: wz, color: 0xf472b6 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.26, 0, 0.26, 0.74, 0.14, 0.74, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.14, 0.44, 0.56, 0.72, 0.56, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.72, 0.22, 0.78, 1.24, 0.78, { top: 27, bottom: 27, side: 104 }, 1.45);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.36, 1.24, 0.36, 0.64, 1.40, 0.64, { top: 10, bottom: 10, side: 10 }, 1.2);
            continue;
          }

          if (blockId === BLOCKS.GIANT_PLUSH) {
            // Plump Kuromi-style Giant Plush with belly, paws, ears & pink skull emblem
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0, 0.24, 0.78, 0.44, 0.76, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.32, 0.08, 0.20, 0.68, 0.36, 0.26, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.44, 0.20, 0.82, 0.96, 0.80, { top: 112, bottom: 112, side: 105 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.24, 0.50, 0.16, 0.76, 0.84, 0.22, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 0.84, 0.15, 0.58, 0.96, 0.22, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.90, 0.34, 0.34, 1.32, 0.66, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.66, 0.90, 0.34, 0.88, 1.32, 0.66, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 1.24, 0.38, 0.30, 1.38, 0.62, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.70, 1.24, 0.38, 0.84, 1.38, 0.62, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.06, 0.14, 0.36, 0.22, 0.38, 0.64, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.78, 0.14, 0.36, 0.94, 0.38, 0.64, { top: 112, bottom: 112, side: 112 });
            continue;
          }

          if (blockId === BLOCKS.CAKE_STAND) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.38, 0, 0.38, 0.62, 0.34, 0.62, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.34, 0.12, 0.88, 0.44, 0.88, { top: 16, bottom: 16, side: 16 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.20, 0.44, 0.20, 0.80, 0.74, 0.80, { top: 113, bottom: 113, side: 106 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.30, 0.74, 0.30, 0.70, 0.92, 0.70, { top: 111, bottom: 111, side: 111 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.45, 0.92, 0.45, 0.55, 1.04, 0.55, { top: 21, bottom: 21, side: 21 });
            continue;
          }

          if (isPizzaBlockId(blockId)) {
            const foodState = this.world.getFoodBlockState(wx, y, wz, blockId);
            const slices = Math.max(1, Math.min(8, foodState.slices));
            const topTile =
              blockId === BLOCKS.PIZZA_CHEESE
                ? 216
                : blockId === BLOCKS.PIZZA_PEPPERONI
                  ? 217
                  : 218;
            // Wooden serving board under pizza
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.06, 0, 0.06, 0.94, 0.05, 0.94, { top: 215, bottom: 8, side: 8 });
            const wedges: ReadonlyArray<[number, number, number, number, number, number, number, number]> = [
              // [x0, z0, x1, z1, cx0, cz0, cx1, cz1]
              [0.51, 0.51, 0.85, 0.68, 0.85, 0.51, 0.91, 0.68],
              [0.51, 0.69, 0.85, 0.85, 0.51, 0.85, 0.85, 0.91],
              [0.15, 0.69, 0.49, 0.85, 0.15, 0.85, 0.49, 0.91],
              [0.15, 0.51, 0.49, 0.68, 0.09, 0.51, 0.15, 0.68],
              [0.15, 0.32, 0.49, 0.49, 0.09, 0.32, 0.15, 0.49],
              [0.15, 0.15, 0.49, 0.31, 0.15, 0.09, 0.49, 0.15],
              [0.51, 0.15, 0.85, 0.31, 0.51, 0.09, 0.85, 0.15],
              [0.51, 0.32, 0.85, 0.49, 0.85, 0.32, 0.91, 0.49],
            ];
            for (let si = 0; si < slices; si++) {
              const [x0, z0, x1, z1, cx0, cz0, cx1, cz1] = wedges[si];
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, x0, 0.05, z0, x1, 0.13, z1, { top: topTile, bottom: 215, side: 215 }, 1.05);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, cx0, 0.05, cz0, cx1, 0.16, cz1, { top: 215, bottom: 215, side: 215 }, 1.02);
            }
            continue;
          }

          if (blockId === BLOCKS.BIRTHDAY_CAKE) {
            const foodState = this.world.getFoodBlockState(wx, y, wz, blockId);
            const slices = Math.max(1, Math.min(8, foodState.slices));
            const candlesLit = foodState.candlesLit !== false;
            if (candlesLit) {
              this.lampCoords.push({ x: wx, y: y + 0.78, z: wz, color: 0xfde047 });
            }
            // Porcelain pedestal plate
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0, 0.08, 0.92, 0.05, 0.92, { top: 16, bottom: 16, side: 16 });
            // Bottom tier split into 4 quadrants (eaten slices 5..8 -> 1..4)
            const bottomQuads: ReadonlyArray<[number, number, number, number]> = [
              [0.51, 0.51, 0.88, 0.88],
              [0.12, 0.51, 0.49, 0.88],
              [0.12, 0.12, 0.49, 0.49],
              [0.51, 0.12, 0.88, 0.49],
            ];
            const bottomCount = Math.min(4, slices);
            for (let qi = 0; qi < bottomCount; qi++) {
              const [x0, z0, x1, z1] = bottomQuads[qi];
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, x0, 0.05, z0, x1, 0.24, z1, { top: 220, bottom: 220, side: 220 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, x0, 0.24, z0, x1, 0.34, z1, { top: 219, bottom: 220, side: 219 }, 1.05);
            }
            // Upper tier split into 4 quadrants (first 4 clicks eat slices 8->7->6->5)
            const topQuads: ReadonlyArray<[number, number, number, number, number, number]> = [
              [0.51, 0.51, 0.76, 0.76, 0.62, 0.62],
              [0.24, 0.51, 0.49, 0.76, 0.38, 0.62],
              [0.24, 0.24, 0.49, 0.49, 0.38, 0.38],
              [0.51, 0.24, 0.76, 0.49, 0.62, 0.38],
            ];
            const topCount = Math.max(0, slices - 4);
            for (let qi = 0; qi < topCount; qi++) {
              const [x0, z0, x1, z1, kx, kz] = topQuads[qi];
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, x0, 0.34, z0, x1, 0.50, z1, { top: 220, bottom: 220, side: 220 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, x0, 0.50, z0, x1, 0.58, z1, { top: 219, bottom: 220, side: 219 }, 1.08);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, kx - 0.03, 0.58, kz - 0.03, kx + 0.03, 0.74, kz + 0.03, { top: 221, bottom: 221, side: 221 });
              if (candlesLit) {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, kx - 0.025, 0.74, kz - 0.025, kx + 0.025, 0.84, kz + 0.025, { top: 222, bottom: 222, side: 222 }, 1.45);
              } else {
                this._addSubBox(opaqueBuf, atlas, wx, y, wz, kx - 0.015, 0.74, kz - 0.015, kx + 0.015, 0.79, kz + 0.015, { top: 223, bottom: 223, side: 223 });
              }
            }
            continue;
          }

          if (blockId === BLOCKS.MUSIC_BOX) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0, 0.18, 0.86, 0.52, 0.82, { top: 111, bottom: 112, side: 107 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.52, 0.18, 0.86, 0.64, 0.26, { top: 112, bottom: 112, side: 112 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.46, 0.52, 0.46, 0.54, 0.76, 0.54, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.86, 0.22, 0.46, 0.96, 0.34, 0.54, { top: 10, bottom: 10, side: 10 });
            continue;
          }

          if (blockId === BLOCKS.GOLD_CHAMPION_TROPHY) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0, 0.22, 0.78, 0.24, 0.78, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.38, 0.24, 0.38, 0.62, 0.64, 0.62, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.26, 0.64, 0.26, 0.74, 1.08, 0.74, { top: 86, bottom: 86, side: 86 }, 1.3);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 1.08, 0.42, 0.58, 1.28, 0.58, { top: 10, bottom: 10, side: 10 });
            continue;
          }

          if (blockId === BLOCKS.STAR_BLOCK) {
            this.lampCoords.push({ x: wx, y, z: wz, color: 0xfef08a });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.1, 0.1, 0.1, 0.9, 0.9, 0.9, { top: 10, bottom: 10, side: 10 }, 1.4);
            continue;
          }

          if (blockId === BLOCKS.CORAL_PINK || blockId === BLOCKS.CORAL_BLUE) {
            const tile = blockId === BLOCKS.CORAL_PINK ? 21 : 27;
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.3, 0, 0.3, 0.7, 0.8, 0.7, { top: tile, bottom: tile, side: tile }, y <= SEA_LEVEL ? 1.22 : 1.0);
            continue;
          }

          if (blockId === BLOCKS.CASTLE_BATTLEMENT) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0, 1, 0.8, 1, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.8, 0, 0.25, 1, 0.25, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.75, 0.8, 0, 1, 1, 0.25, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.8, 0.75, 0.25, 1, 1, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.75, 0.8, 0.75, 1, 1, 1, { top: 18, bottom: 18, side: 18 });
            continue;
          }

          if (blockId === BLOCKS.ROYAL_THRONE) {
            // Gold frame, crimson velvet cushion & backrest, ornate crown finial
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0, 0.14, 0.88, 0.36, 0.86, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.18, 0.36, 0.18, 0.82, 0.48, 0.76, { top: 21, bottom: 21, side: 21 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0.36, 0.16, 0.24, 0.66, 0.84, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.76, 0.36, 0.16, 0.88, 0.66, 0.84, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.48, 0.70, 0.86, 1.44, 0.86, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.52, 0.66, 0.78, 1.32, 0.72, { top: 21, bottom: 21, side: 21 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.38, 1.44, 0.72, 0.62, 1.62, 0.84, { top: 10, bottom: 10, side: 10 }, 1.25);
            continue;
          }

          if (blockId === BLOCKS.CASTLE_FLAG) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.45, 0, 0.45, 0.55, 1.65, 0.55, { top: 7, bottom: 7, side: 7 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 1.65, 0.42, 0.58, 1.78, 0.58, { top: 10, bottom: 10, side: 10 }, 1.2);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.55, 1.15, 0.46, 1.05, 1.56, 0.54, { top: 21, bottom: 21, side: 21 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.72, 1.26, 0.45, 0.90, 1.45, 0.55, { top: 10, bottom: 10, side: 10 }, 1.25);
            continue;
          }

          if (blockId === BLOCKS.DRAWBRIDGE) {
            // Closed flat walkable wooden & iron-banded bridge deck
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0, 1, 0.22, 1, { top: 8, bottom: 7, side: 8 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.22, 0.14, 0.96, 0.26, 0.24, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.22, 0.76, 0.96, 0.26, 0.86, { top: 18, bottom: 18, side: 18 });
            continue;
          }

          if (blockId === BLOCKS.DRAWBRIDGE_OPEN) {
            // Raised vertical gate allowing passage/ships underneath
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0.02, 1, 1.0, 0.22, { top: 8, bottom: 7, side: 8 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.16, 0.20, 0.96, 0.26, 0.25, { top: 18, bottom: 18, side: 18 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.04, 0.74, 0.20, 0.96, 0.84, 0.25, { top: 18, bottom: 18, side: 18 });
            continue;
          }

          if (blockId === BLOCKS.ROYAL_CHANDELIER) {
            this.lampCoords.push({ x: wx, y, z: wz, color: 0xfef08a });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.46, 0.76, 0.46, 0.54, 1.0, 0.54, { top: 10, bottom: 10, side: 10 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.14, 0.62, 0.44, 0.86, 0.72, 0.56, { top: 10, bottom: 10, side: 10 }, 1.15);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.44, 0.62, 0.14, 0.56, 0.72, 0.86, { top: 10, bottom: 10, side: 10 }, 1.15);
            for (const [cx, cz] of [
              [0.14, 0.45],
              [0.76, 0.45],
              [0.45, 0.14],
              [0.45, 0.76],
            ]) {
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, cx, 0.72, cz, cx + 0.10, 0.90, cz + 0.10, { top: 27, bottom: 16, side: 16 }, 1.45);
            }
            continue;
          }

          if (blockId === BLOCKS.FARMLAND || blockId === BLOCKS.FARMLAND_WET) {
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0, 1, 0.93, 1, meta.tiles);
            continue;
          }

          if (blockId === BLOCKS.SEAGRASS) {
            this._addCropQuads(cropBuf, atlas, wx, y, wz, 168);
            continue;
          }

          if (blockId === BLOCKS.SEA_LANTERN) {
            this.lampCoords.push({ x: wx, y: y + 0.5, z: wz, color: 0x67e8f9 });
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0, 0, 1, 1, 1, meta.tiles, 1.38);
            continue;
          }

          if (blockId === BLOCKS.PURPLE_CRYSTAL || blockId === BLOCKS.BLUE_CRYSTAL) {
            const isPurple = blockId === BLOCKS.PURPLE_CRYSTAL;
            this.lampCoords.push({
              x: wx,
              y: y + 0.5,
              z: wz,
              color: isPurple ? 0xc084fc : 0x38bdf8,
            });
            // Central faceted tall crystal spire
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.32, 0, 0.32, 0.68, 0.95, 0.68, meta.tiles, 1.45);
            // Flanking crystal shafts
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.16, 0, 0.35, 0.32, 0.65, 0.65, meta.tiles, 1.35);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.68, 0, 0.35, 0.84, 0.72, 0.65, meta.tiles, 1.35);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.35, 0, 0.16, 0.65, 0.58, 0.32, meta.tiles, 1.3);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.35, 0, 0.68, 0.65, 0.68, 0.84, meta.tiles, 1.3);
            continue;
          }

          if (blockId === BLOCKS.RAIL_TRACK) {
            const westNeighbor = lx > 0 ? this.data[this._idx(lx - 1, y, lz)] : BLOCKS.AIR;
            const eastNeighbor = lx < CHUNK_SIZE - 1 ? this.data[this._idx(lx + 1, y, lz)] : BLOCKS.AIR;
            const isXRun = westNeighbor === BLOCKS.RAIL_TRACK || eastNeighbor === BLOCKS.RAIL_TRACK;

            if (isXRun) {
              // Ties along Z, rails along X
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.12, 0, 0.08, 0.28, 0.06, 0.92, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.42, 0, 0.08, 0.58, 0.06, 0.92, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.72, 0, 0.08, 0.88, 0.06, 0.92, { top: 8, bottom: 8, side: 8 });
              // Steel rails along X
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.06, 0.20, 1.0, 0.16, 0.32, meta.tiles, 1.25);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0, 0.06, 0.68, 1.0, 0.16, 0.80, meta.tiles, 1.25);
            } else {
              // Ties along X, rails along Z
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0, 0.12, 0.92, 0.06, 0.28, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0, 0.42, 0.92, 0.06, 0.58, { top: 8, bottom: 8, side: 8 });
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.08, 0, 0.72, 0.92, 0.06, 0.88, { top: 8, bottom: 8, side: 8 });
              // Steel rails along Z
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.20, 0.06, 0, 0.32, 0.16, 1.0, meta.tiles, 1.25);
              this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.68, 0.06, 0, 0.80, 0.16, 1.0, meta.tiles, 1.25);
            }
            continue;
          }

          if (isFlowerBlockId(blockId)) {
            this.flowerCoords.push({ x: wx, y, z: wz });
            const scale = blockId === BLOCKS.FLOWER_SUNFLOWER ? 0.78 : 0.60;
            this._addCropQuads(cropBuf, atlas, wx, y, wz, meta.tiles.side, scale, 0, 0.58);
            continue;
          }

          if (isVaseBlockId(blockId)) {
            const ceramic = { top: 194, bottom: 194, side: 194 };
            // Sculpted glazed ceramic flower vase (foot, rounded belly, narrow neck, flared lip)
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.30, 0.0, 0.30, 0.70, 0.08, 0.70, ceramic, 1.05);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.22, 0.08, 0.22, 0.78, 0.40, 0.78, ceramic, 1.08);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.32, 0.40, 0.32, 0.68, 0.54, 0.68, ceramic, 1.05);
            this._addSubBox(opaqueBuf, atlas, wx, y, wz, 0.27, 0.54, 0.27, 0.73, 0.62, 0.73, ceramic, 1.12);
            const flowerInVase = VASE_TO_FLOWER[blockId];
            if (flowerInVase) {
              const fMeta = BLOCK_META[flowerInVase];
              if (fMeta) {
                this.flowerCoords.push({ x: wx, y: y + 0.5, z: wz });
                this._addCropQuads(
                  cropBuf,
                  atlas,
                  wx,
                  y,
                  wz,
                  fMeta.tiles.side,
                  flowerInVase === BLOCKS.FLOWER_SUNFLOWER ? 0.74 : 0.60,
                  0.48,
                  0.55
                );
              }
            }
            continue;
          }

          if (meta.isCrop) {
            this._addCropQuads(cropBuf, atlas, wx, y, wz, meta.tiles.side);
            continue;
          }

          const isWater = blockId === BLOCKS.WATER;
          const isGlass = blockId === BLOCKS.GLASS;
          const buf = isWater ? waterBuf : isGlass ? glassBuf : opaqueBuf;

          for (const face of FACES) {
            const ny = y + face.dir[1];
            // Never emit bottom bedrock face below world floor
            if (ny < 0) continue;

            const nlx = lx + face.dir[0];
            const nlz = lz + face.dir[2];

            let neighborId = BLOCKS.AIR;
            if (ny < CHUNK_HEIGHT) {
              if (nlx >= 0 && nlx < CHUNK_SIZE && nlz >= 0 && nlz < CHUNK_SIZE) {
                neighborId = this.data[nlx + nlz * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE];
              } else if (nlx < 0) {
                if (!nNegX) {
                  if (y <= SEA_LEVEL - 2) continue;
                } else {
                  neighborId = nNegX.data[(CHUNK_SIZE - 1) + nlz * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE];
                }
              } else if (nlx >= CHUNK_SIZE) {
                if (!nPosX) {
                  if (y <= SEA_LEVEL - 2) continue;
                } else {
                  neighborId = nPosX.data[0 + nlz * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE];
                }
              } else if (nlz < 0) {
                if (!nNegZ) {
                  if (y <= SEA_LEVEL - 2) continue;
                } else {
                  neighborId = nNegZ.data[nlx + (CHUNK_SIZE - 1) * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE];
                }
              } else {
                if (!nPosZ) {
                  if (y <= SEA_LEVEL - 2) continue;
                } else {
                  neighborId = nPosZ.data[nlx + 0 * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE];
                }
              }
            }

            if (isWater) {
              if (
                neighborId === BLOCKS.WATER ||
                (neighborId !== BLOCKS.AIR && BLOCK_TRANSPARENT_LUT[neighborId] === 0)
              ) {
                continue;
              }
            } else if (isGlass) {
              if (
                neighborId === BLOCKS.GLASS ||
                (neighborId !== BLOCKS.AIR && BLOCK_TRANSPARENT_LUT[neighborId] === 0)
              ) {
                continue;
              }
            } else {
              if (neighborId !== BLOCKS.AIR && BLOCK_TRANSPARENT_LUT[neighborId] === 0) {
                continue;
              }
            }

            const vOffset = buf.pos.length / 3;
            const tileIdx = meta.tiles[face.role];
            const { u0, u1, v0, v1 } = atlas.getUVs(tileIdx);

            const yTopAdjust = isWater && face.role === 'top' ? -0.12 : 0;

            const reefBoost =
              y <= SEA_LEVEL &&
              (blockId === BLOCKS.CORAL_RED ||
                blockId === BLOCKS.CORAL_PURPLE ||
                blockId === BLOCKS.CORAL_YELLOW ||
                blockId === BLOCKS.PRISMARINE_BLOCK)
                ? 1.22
                : 1.0;
            const shadeVal = face.shade * reefBoost;

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              const py = c[1] === 1 ? y + c[1] + yTopAdjust : y + c[1];
              buf.pos.push(wx + c[0], py, wz + c[2]);
              buf.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              buf.col.push(shadeVal, shadeVal, shadeVal);
            }

            buf.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            buf.idx.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3
            );
          }
        }
      }
    }

    this.opaqueMesh = buildMergedLayerMesh(opaqueBuf, atlas.opaqueMaterial, 0, scene);
    this.cropMesh = buildMergedLayerMesh(cropBuf, atlas.cropMaterial, 0, scene);
    this.glassMesh = buildMergedLayerMesh(glassBuf, atlas.glassMaterial, 2, scene);
    this.waterMesh = buildMergedLayerMesh(waterBuf, atlas.waterMaterial, 1, scene);
    this.dirty = false;
  }

  dispose(scene?: THREE.Scene): void {
    this._disposeMeshes(scene);
  }
}

export class World {
  private scene: THREE.Scene;
  private atlas: TextureAtlas;
  private eventBus: EventBus;
  private noise = new TerrainNoise(182689);
  private currentSeed = 182689;
  private protectedHomes: Array<{ x: number; z: number }> = [];
  private protectedOverrideCols = new Set<number>();
  public chunks = new Map<number, Chunk>();
  private _lastCx = 999999;
  private _lastCz = 999999;
  private _lastChunk: Chunk | undefined = undefined;
  private _lastStreamPcx = 999999;
  private _lastStreamPcz = 999999;
  private _allStreamed = false;
  private blockOverrides = new Map<string, number>();
  private foodBlockStates = new Map<string, { slices: number; candlesLit?: boolean }>();
  private signTexts = new Map<string, string>();
  private framePhotos = new Map<string, string>();
  private easelDrawings = new Map<string, string>();
  private roomId = 'ana-dunya';
  private saveTimer: number | null = null;
  private cropTickTimer = 0;

  constructor(scene: THREE.Scene, atlas: TextureAtlas, eventBus: EventBus, initialRoomId = 'ana-dunya') {
    this.scene = scene;
    this.atlas = atlas;
    this.eventBus = eventBus;
    this.loadSavedOverrides(initialRoomId);
  }

  setWorldSeed(seed: number): void {
    if (typeof seed === 'number' && !isNaN(seed) && seed !== this.currentSeed) {
      this.currentSeed = seed;
      this.noise = new TerrainNoise(seed);
      this.clearAllChunks();
    }
  }

  clearAllChunks(): void {
    for (const chunk of this.chunks.values()) {
      chunk.dispose(this.scene);
    }
    this.chunks.clear();
    this._lastCx = 999999;
    this._lastCz = 999999;
    this._lastChunk = undefined;
    this._lastStreamPcx = 999999;
    this._lastStreamPcz = 999999;
    this._allStreamed = false;
  }

  setProtectedHomeCenters(homes: Array<{ x: number; z: number }>): void {
    this.protectedHomes = homes.map((h) => ({ x: h.x, z: h.z }));
  }

  private _markProtectedCol(bx: number, bz: number): void {
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        this.protectedOverrideCols.add(packWorldColKey(bx + ox, bz + oz));
      }
    }
  }

  isProtected(wx: number, wz: number): boolean {
    if (Math.hypot(wx - 8, wz - 9) <= 12) return true;
    if (wx >= -33 && wx <= -7 && wz >= -7 && wz <= 19) return true; // Ezgi Ada's 4-Story Luxury Villa & Estate Protection
    for (let i = 0; i < this.protectedHomes.length; i++) {
      const h = this.protectedHomes[i];
      if (Math.hypot(wx - h.x, wz - h.z) <= 12) return true;
    }
    return this.protectedOverrideCols.has(packWorldColKey(wx, wz));
  }

  private _storageKey(roomId: string): string {
    return `voxel_world_edits_${roomId || 'ana-dunya'}`;
  }

  private _signStorageKey(roomId: string): string {
    return `voxel_signs_${roomId || 'ana-dunya'}`;
  }

  private _frameStorageKey(roomId: string): string {
    return `voxel_frames_${roomId || 'ana-dunya'}`;
  }

  private _easelStorageKey(roomId: string): string {
    return `voxel_easels_${roomId || 'ana-dunya'}`;
  }

  private _foodStateStorageKey(roomId: string): string {
    return `voxel_food_states_${roomId || 'ana-dunya'}`;
  }

  loadSavedOverrides(roomId: string): number {
    this.roomId = roomId || 'ana-dunya';
    this.blockOverrides.clear();
    this.foodBlockStates.clear();
    this.protectedOverrideCols.clear();
    this.signTexts.clear();
    this.framePhotos.clear();
    this.easelDrawings.clear();
    if (typeof window === 'undefined') return 0;

    try {
      const rawFood = localStorage.getItem(this._foodStateStorageKey(this.roomId));
      if (rawFood) {
        const parsedFood = JSON.parse(rawFood) as Record<string, { slices: number; candlesLit?: boolean }>;
        if (parsedFood && typeof parsedFood === 'object') {
          for (const [k, v] of Object.entries(parsedFood)) {
            if (v && typeof v.slices === 'number') {
              this.foodBlockStates.set(k, {
                slices: Math.max(1, Math.min(8, Math.floor(v.slices))),
                candlesLit: v.candlesLit,
              });
            }
          }
        }
      }
      const rawSigns = localStorage.getItem(this._signStorageKey(this.roomId));
      if (rawSigns) {
        const parsedSigns = JSON.parse(rawSigns) as Record<string, string>;
        if (parsedSigns && typeof parsedSigns === 'object') {
          for (const [k, v] of Object.entries(parsedSigns)) {
            if (typeof v === 'string') {
              this.signTexts.set(k, v);
            }
          }
        }
      }
      const rawFrames = localStorage.getItem(this._frameStorageKey(this.roomId));
      if (rawFrames) {
        const parsedFrames = JSON.parse(rawFrames) as Record<string, string>;
        if (parsedFrames && typeof parsedFrames === 'object') {
          for (const [k, v] of Object.entries(parsedFrames)) {
            if (typeof v === 'string' && v.startsWith('data:image/')) {
              this.framePhotos.set(k, v);
            }
          }
        }
      }
      const rawEasels = localStorage.getItem(this._easelStorageKey(this.roomId));
      if (rawEasels) {
        const parsedEasels = JSON.parse(rawEasels) as Record<string, string>;
        if (parsedEasels && typeof parsedEasels === 'object') {
          for (const [k, v] of Object.entries(parsedEasels)) {
            if (typeof v === 'string' && v.startsWith('data:image/')) {
              this.easelDrawings.set(k, v);
            }
          }
        }
      }
      const raw = localStorage.getItem(this._storageKey(this.roomId));
      if (!raw) {
        if (this.roomId === 'ana-dunya' && IMPORTED_WORLD && Array.isArray(IMPORTED_WORLD.blocks) && IMPORTED_WORLD.blocks.length > 0) {
          for (const b of IMPORTED_WORLD.blocks) {
            const key = `${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`;
            this.blockOverrides.set(key, b.blockId);
            this._markProtectedCol(Math.floor(b.x), Math.floor(b.z));
          }
          if (this.signTexts.size === 0 && IMPORTED_WORLD.signs) {
            for (const [k, v] of Object.entries(IMPORTED_WORLD.signs)) {
              if (typeof v === 'string') this.signTexts.set(k, v);
            }
          }
          if (this.easelDrawings.size === 0 && IMPORTED_WORLD.easels) {
            for (const [k, v] of Object.entries(IMPORTED_WORLD.easels)) {
              if (typeof v === 'string') this.easelDrawings.set(k, v);
            }
          }
          this.saveOverridesNow();
          return this.blockOverrides.size;
        }
        return 0;
      }
      const entries = JSON.parse(raw) as Array<[string, number]>;
      if (Array.isArray(entries)) {
        for (const [key, blockId] of entries) {
          if (typeof key === 'string' && typeof blockId === 'number') {
            this.blockOverrides.set(key, blockId);
            const firstComma = key.indexOf(',');
            const lastComma = key.lastIndexOf(',');
            if (firstComma > 0 && lastComma > firstComma) {
              const bx = Number(key.slice(0, firstComma));
              const bz = Number(key.slice(lastComma + 1));
              if (Number.isFinite(bx) && Number.isFinite(bz)) {
                this._markProtectedCol(bx, bz);
              }
            }
          }
        }
      }
      return this.blockOverrides.size;
    } catch {
      return 0;
    }
  }

  resetToImportedWorld(): number {
    this.blockOverrides.clear();
    this.foodBlockStates.clear();
    this.protectedOverrideCols.clear();
    this.signTexts.clear();
    this.framePhotos.clear();
    this.easelDrawings.clear();

    if (IMPORTED_WORLD && Array.isArray(IMPORTED_WORLD.blocks)) {
      for (const b of IMPORTED_WORLD.blocks) {
        const key = `${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`;
        this.blockOverrides.set(key, b.blockId);
        this._markProtectedCol(Math.floor(b.x), Math.floor(b.z));
      }
      for (const [k, v] of Object.entries(IMPORTED_WORLD.signs || {})) {
        if (typeof v === 'string') this.signTexts.set(k, v);
      }
      for (const [k, v] of Object.entries(IMPORTED_WORLD.easels || {})) {
        if (typeof v === 'string') this.easelDrawings.set(k, v);
      }
    }
    this.saveOverridesNow();
    this.clearAllChunks();
    return this.blockOverrides.size;
  }

  saveOverridesNow(): void {
    if (typeof window === 'undefined') return;
    try {
      const entries = Array.from(this.blockOverrides.entries());
      localStorage.setItem(this._storageKey(this.roomId), JSON.stringify(entries));
      localStorage.setItem(
        this._signStorageKey(this.roomId),
        JSON.stringify(Object.fromEntries(this.signTexts))
      );
      localStorage.setItem(
        this._frameStorageKey(this.roomId),
        JSON.stringify(Object.fromEntries(this.framePhotos))
      );
      localStorage.setItem(
        this._easelStorageKey(this.roomId),
        JSON.stringify(Object.fromEntries(this.easelDrawings))
      );
      localStorage.setItem(
        this._foodStateStorageKey(this.roomId),
        JSON.stringify(Object.fromEntries(this.foodBlockStates))
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private _scheduleSave(): void {
    if (typeof window === 'undefined') return;
    if (this.saveTimer !== null) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.saveOverridesNow();
    }, 3000);
  }

  isGeneratedChestCoord(wx: number, wy: number, wz: number): boolean {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return false;
    return chunk.generatedChestKeys.has(`${ix},${iy},${iz}`);
  }

  getSignText(x: number, y: number, z: number): string {
    const key = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    if (this.signTexts.has(key)) return this.signTexts.get(key)!;
    const travelSign = getTravelSignAt(x, y, z);
    if (travelSign) return travelSign.signText;
    if (Math.floor(x) === 7 && Math.floor(z) === 4) {
      return 'Hoş Geldin!\nBaşlangıç Evim';
    }
    if (Math.floor(x) === -7 && Math.floor(z) === 4) {
      return "Ezgi Ada'nın Villası\n4 Katlı Lüks Malikane";
    }
    if (Math.floor(x) === 55 && Math.floor(z) === -54) {
      return 'Dikkat: Derin Kuyu!\nMerdiven ile in';
    }
    if (Math.floor(x) === 15 && Math.floor(z) === 55) {
      return 'Kasaba Hastanesi\nAcil & Bodrum Katı';
    }
    if (Math.floor(x) === 9 && Math.floor(z) === 171) {
      return 'Liman Deposu\nGizli Kargo Ambarı';
    }
    return '';
  }

  setSignText(x: number, y: number, z: number, text: string, fromNetwork = false): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const key = `${ix},${iy},${iz}`;
    const clean = text.slice(0, 120);
    if (clean.trim().length === 0) {
      this.signTexts.delete(key);
    } else {
      this.signTexts.set(key, clean);
    }
    this._scheduleSave();
    this.eventBus.emit('sign:updated', { x: ix, y: iy, z: iz, text: clean });
    if (!fromNetwork) {
      this.eventBus.emit('sign:change', { x: ix, y: iy, z: iz, text: clean });
    }
  }

  getAllSigns(): Record<string, string> {
    return Object.fromEntries(this.signTexts);
  }

  applyNetworkSigns(signs: Record<string, string>): void {
    for (const [k, v] of Object.entries(signs)) {
      if (typeof v === 'string') {
        this.signTexts.set(k, v);
      }
    }
    this._scheduleSave();
    this.eventBus.emit('sign:updated', { x: 0, y: 0, z: 0, text: '' });
  }

  getLoadedSignCoords(): Array<{ x: number; y: number; z: number }> {
    const list: Array<{ x: number; y: number; z: number }> = [];
    for (const chunk of this.chunks.values()) {
      for (const s of chunk.signCoords) {
        list.push(s);
      }
    }
    return list;
  }

  getFramePhoto(x: number, y: number, z: number): string {
    return this.framePhotos.get(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) || '';
  }

  setFramePhoto(x: number, y: number, z: number, dataUrl: string, fromNetwork = false): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const key = `${ix},${iy},${iz}`;
    const clean = dataUrl.startsWith('data:image/') ? dataUrl : '';
    if (!clean) {
      this.framePhotos.delete(key);
    } else {
      this.framePhotos.set(key, clean);
    }
    this._scheduleSave();
    this.eventBus.emit('frame:updated', { x: ix, y: iy, z: iz, dataUrl: clean });
    if (!fromNetwork) {
      this.eventBus.emit('frame:change', { x: ix, y: iy, z: iz, dataUrl: clean });
    }
  }

  getAllFrames(): Record<string, string> {
    return Object.fromEntries(this.framePhotos);
  }

  applyNetworkFrames(frames: Record<string, string>): void {
    for (const [k, v] of Object.entries(frames)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        this.framePhotos.set(k, v);
      }
    }
    this._scheduleSave();
    this.eventBus.emit('frame:updated', { x: 0, y: 0, z: 0, dataUrl: '' });
  }

  getLoadedFrameCoords(): Array<{ x: number; y: number; z: number; facing: 'pz' | 'nz' | 'px' | 'nx' | 'floor' }> {
    const list: Array<{ x: number; y: number; z: number; facing: 'pz' | 'nz' | 'px' | 'nx' | 'floor' }> = [];
    for (const chunk of this.chunks.values()) {
      for (const f of chunk.frameCoords) {
        list.push(f);
      }
    }
    return list;
  }

  getEaselDrawing(x: number, y: number, z: number): string {
    return this.easelDrawings.get(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) || '';
  }

  setEaselDrawing(x: number, y: number, z: number, dataUrl: string, fromNetwork = false): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const key = `${ix},${iy},${iz}`;
    const clean = dataUrl.startsWith('data:image/') ? dataUrl : '';
    if (!clean) {
      this.easelDrawings.delete(key);
    } else {
      this.easelDrawings.set(key, clean);
    }
    this._scheduleSave();
    this.eventBus.emit('easel:updated', { x: ix, y: iy, z: iz, dataUrl: clean });
    if (!fromNetwork) {
      this.eventBus.emit('easel:change', { x: ix, y: iy, z: iz, dataUrl: clean });
    }
  }

  getAllEasels(): Record<string, string> {
    return Object.fromEntries(this.easelDrawings);
  }

  applyNetworkEasels(easels: Record<string, string>): void {
    for (const [k, v] of Object.entries(easels)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        this.easelDrawings.set(k, v);
      }
    }
    this._scheduleSave();
    this.eventBus.emit('easel:updated', { x: 0, y: 0, z: 0, dataUrl: '' });
  }

  getLoadedEaselCoords(): Array<{ x: number; y: number; z: number }> {
    const list: Array<{ x: number; y: number; z: number }> = [];
    for (const chunk of this.chunks.values()) {
      for (const e of chunk.easelCoords) {
        list.push(e);
      }
    }
    return list;
  }

  getOverrideCount(): number {
    return this.blockOverrides.size;
  }

  getSavedBlocksList(): Array<{ x: number; y: number; z: number; blockId: number }> {
    const out: Array<{ x: number; y: number; z: number; blockId: number }> = [];
    for (const [k, blockId] of this.blockOverrides.entries()) {
      const parts = k.split(',');
      if (parts.length === 3) {
        out.push({
          x: Number(parts[0]),
          y: Number(parts[1]),
          z: Number(parts[2]),
          blockId,
        });
      }
    }
    return out;
  }

  getFoodBlockState(x: number, y: number, z: number, blockId?: number): { slices: number; candlesLit?: boolean } {
    const key = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    const existing = this.foodBlockStates.get(key);
    if (existing) return existing;
    return {
      slices: 8,
      candlesLit: blockId === BLOCKS.BIRTHDAY_CAKE ? true : undefined,
    };
  }

  setFoodBlockState(x: number, y: number, z: number, state: { slices: number; candlesLit?: boolean }): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const key = `${ix},${iy},${iz}`;
    this.foodBlockStates.set(key, {
      slices: Math.max(1, Math.min(8, Math.floor(state.slices))),
      candlesLit: state.candlesLit,
    });
    this._scheduleSave();
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (chunk) {
      chunk.dirty = true;
      chunk.rebuildMesh(this.atlas, this.scene);
    }
  }

  clearFoodBlockState(x: number, y: number, z: number): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const key = `${ix},${iy},${iz}`;
    if (this.foodBlockStates.delete(key)) {
      this._scheduleSave();
    }
  }

  resetSavedWorld(px: number, pz: number): void {
    this.blockOverrides.clear();
    this.foodBlockStates.clear();
    this.protectedOverrideCols.clear();
    this.signTexts.clear();
    this.framePhotos.clear();
    this.easelDrawings.clear();
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(this._storageKey(this.roomId));
        localStorage.removeItem(this._signStorageKey(this.roomId));
        localStorage.removeItem(this._frameStorageKey(this.roomId));
        localStorage.removeItem(this._easelStorageKey(this.roomId));
        localStorage.removeItem(this._foodStateStorageKey(this.roomId));
        localStorage.removeItem(`voxel_world_containers_${this.roomId}`);
        localStorage.removeItem(`voxel_player_pos_${this.roomId}`);
        localStorage.removeItem(`voxel_furnaces_${this.roomId}`);
      } catch {
        // ignore
      }
    }
    this.clearAllChunks();
    this.updateChunksAround(px, pz, 'core');
  }

  getChunk(cx: number, cz: number): Chunk | undefined {
    if (cx === this._lastCx && cz === this._lastCz) {
      return this._lastChunk;
    }
    const ch = this.chunks.get(packCoordKey(cx, cz));
    this._lastCx = cx;
    this._lastCz = cz;
    this._lastChunk = ch;
    return ch;
  }

  getBlock(wx: number, wy: number, wz: number): number {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return BLOCKS.AIR;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return BLOCKS.AIR;
    const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((iz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.getBlock(lx, iy, lz);
  }

  findSurfaceY(wx: number, wz: number): number {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (chunk) {
      const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((iz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      for (let y = CHUNK_HEIGHT - 2; y >= 1; y--) {
        const b = chunk.getBlock(lx, y, lz);
        if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
          return y + 1;
        }
      }
      return 20;
    }
    return Math.max(SEA_LEVEL + 1, Math.floor(Chunk.computeColumnHeight(this.noise, ix, iz)) + 1);
  }

  /**
   * Finds the ground-level walkable surface Y beneath roofs, awnings, lamp posts, and tree canopies.
   * Scans upward from ground elevation and selects the closest safe surface to preferredY.
   */
  findWalkableGroundY(wx: number, wz: number, preferredY = 20): number | null {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk) {
      const colH = Math.max(SEA_LEVEL + 1, Math.floor(Chunk.computeColumnHeight(this.noise, ix, iz)) + 1);
      return colH;
    }
    const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((iz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;

    const isNonGroundTop = (b: number): boolean =>
      b === BLOCKS.AIR ||
      b === BLOCKS.WATER ||
      b === BLOCKS.LEAVES ||
      b === BLOCKS.WOOD ||
      (b === BLOCKS.BIRCH_WOOD && (wx < -70 || wx > -20 || wz < 98 || wz > 152)) ||
      b === BLOCKS.FENCE ||
      b === BLOCKS.GLASS ||
      b === BLOCKS.LAMP ||
      b === BLOCKS.STAR_LAMP ||
      b === BLOCKS.GARDEN_LANTERN ||
      b === BLOCKS.STAR_BLOCK ||
      b === BLOCKS.CORAL_RED ||
      b === BLOCKS.CORAL_YELLOW ||
      b === BLOCKS.CORAL_PURPLE ||
      b === BLOCKS.CORAL_PINK ||
      b === BLOCKS.CORAL_BLUE ||
      b === BLOCKS.COUNTER ||
      b === BLOCKS.CHEST ||
      b === BLOCKS.LOCKED_CHEST ||
      b === BLOCKS.DIAMOND_CHEST ||
      b === BLOCKS.TABLE ||
      b === BLOCKS.BED ||
      b === BLOCKS.HEART_BED ||
      b === BLOCKS.ROYAL_BED ||
      b === BLOCKS.OVEN ||
      b === BLOCKS.OVEN_ON ||
      b === BLOCKS.SOFA ||
      b === BLOCKS.CHAIR ||
      b === BLOCKS.CAKE_STAND ||
      b === BLOCKS.GIANT_PLUSH ||
      b === BLOCKS.MUSIC_BOX ||
      b === BLOCKS.AQUARIUM ||
      b === BLOCKS.FRIDGE ||
      b === BLOCKS.FRIDGE_OPEN ||
      b === BLOCKS.WARDROBE ||
      b === BLOCKS.WARDROBE_OPEN ||
      b === BLOCKS.DRAWER ||
      b === BLOCKS.DRAWER_OPEN ||
      b === BLOCKS.DOOR_CLOSED ||
      b === BLOCKS.FARMLAND ||
      b === BLOCKS.FARMLAND_WET ||
      b === BLOCKS.SIGN ||
      b === BLOCKS.EASEL ||
      isPlaceableFoodBlockId(b);

    const isPassable = (b: number): boolean =>
      b === BLOCKS.AIR || b === BLOCKS.DOOR_OPEN || (!BLOCK_META[b]?.solid && b !== BLOCKS.WATER);

    const minY = preferredY <= 14 ? 11 : SEA_LEVEL + 1;
    const maxY = Math.min(CHUNK_HEIGHT - 4, Math.max(30, preferredY + 4));
    let bestY: number | null = null;
    let bestScore = Infinity;

    for (let y = minY; y <= maxY; y++) {
      const ground = chunk.getBlock(lx, y - 1, lz);
      if (isNonGroundTop(ground) || !BLOCK_META[ground]?.solid) continue;
      // Roofs, sails and golden domes: never walk on roofs or domes
      if (
        ground === BLOCKS.GOLD_BLOCK ||
        ground === BLOCKS.BLUE_ROOF_TILE ||
        ground === BLOCKS.SAIL_CLOTH ||
        ((ground === BLOCKS.PLANKS || ground === BLOCKS.BRICK) && y >= 23)
      ) {
        continue;
      }
      const body = chunk.getBlock(lx, y, lz);
      const head = chunk.getBlock(lx, y + 1, lz);
      if (!isPassable(body) || !isPassable(head)) continue;

      const score = Math.abs(y - preferredY) + y * 0.01;
      if (score < bestScore) {
        bestScore = score;
        bestY = y;
      }
    }
    return bestY;
  }

  getMinimapColor(wx: number, wz: number): string {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);

    // Clean, legible cartographic shading for major landmarks & terrain
    if (ix >= 4 && ix <= 13 && iz >= 5 && iz <= 13) return '#b8864b';
    if (ix >= 20 && ix <= 42 && iz >= 0 && iz <= 12) return iz === 6 ? '#2563eb' : '#6b4423';
    if (ix >= 18 && ix <= 45 && iz >= 14 && iz <= 40) {
      if ((iz >= 27 && iz <= 28) || (ix >= 31 && ix <= 32)) return '#64748b';
      if ((ix >= 19 && ix <= 25 && iz >= 16 && iz <= 22) || (ix >= 36 && ix <= 43 && iz >= 14 && iz <= 19) || (ix >= 19 && ix <= 26 && iz >= 31 && iz <= 38) || (ix >= 36 && ix <= 43 && iz >= 31 && iz <= 37)) {
        return '#b8864b';
      }
      if (ix >= 34 && ix <= 39 && iz >= 21 && iz <= 25) return '#ef4444';
      if (ix >= 27 && ix <= 30 && iz >= 30 && iz <= 34) return '#a855f7';
      return '#4ead42';
    }
    // North connecting stone road
    if (
      (ix >= 18 && ix <= 19 && iz >= -18 && iz <= 2) ||
      (iz >= -19 && iz <= -18 && ix >= 18 && ix <= 34) ||
      (ix >= 33 && ix <= 34 && iz >= -68 && iz <= -18)
    ) {
      return '#64748b';
    }
    // Sahil Balıkçı Köyü & Kuzey Pazarı
    if (ix >= -14 && ix <= -1 && iz >= -69 && iz <= -66) return '#b8864b';
    if (ix >= 0 && ix <= 26 && iz >= -76 && iz <= -58) {
      if (iz === -68 || iz === -67) return '#64748b';
      if (ix >= 6 && ix <= 10 && iz >= -62 && iz <= -58) return '#0ea5e9';
      if (ix >= 19 && ix <= 23 && iz >= -62 && iz <= -58) return '#eab308';
      if (iz <= -70) return '#b8864b';
      return '#cbd5e1';
    }
    // East stone road & Orman Çiftçi Köyü
    if (iz >= 27 && iz <= 28 && ix >= 44 && ix <= 89) return '#64748b';
    if (ix >= 61 && ix <= 91 && iz >= 15 && iz <= 41) {
      if (ix >= 70 && ix <= 74 && iz >= 21 && iz <= 25) return '#ef4444';
      if (ix >= 78 && ix <= 82 && iz >= 21 && iz <= 25) return '#a855f7';
      if (ix >= 70 && ix <= 74 && iz >= 30 && iz <= 34) return '#b54a3a';
      if ((ix >= 75 && ix <= 76) || (ix >= 70 && ix <= 81 && iz >= 22 && iz <= 33)) return '#64748b';
      if (ix >= 81 && ix <= 89 && iz >= 32 && iz <= 40) return ix === 85 ? '#2563eb' : '#6b4423';
      if ((ix >= 63 && ix <= 69 && iz >= 15 && iz <= 21) || (ix >= 82 && ix <= 88 && iz >= 15 && iz <= 21) || (ix >= 63 && ix <= 69 && iz >= 33 && iz <= 39)) {
        return '#b8864b';
      }
      return '#4ead42';
    }
    if (ix >= -23 && ix <= -13 && iz >= 63 && iz <= 73) return '#94a3b8';
    if (ix >= 54 && ix <= 62 && iz >= -62 && iz <= -52) return '#475569';

    // Deniz & Liman Şehri (Expanded X: -76..39, Z: 89..177)
    if (ix >= -76 && ix <= 39 && iz >= 89 && iz <= 177) {
      const lhDist = Math.hypot(ix + 16, iz - 103);
      if (lhDist <= 5.0) {
        if (lhDist <= 1.6) return '#fef08a';
        if (lhDist <= 3.3) return '#ef4444';
        return '#f8fafc';
      }
      if (
        (ix >= -13 && ix <= -12 && iz >= 111 && iz <= 155) ||
        (ix >= -42 && ix <= -14 && iz >= 123 && iz <= 128) ||
        (ix >= -58 && ix <= -14 && iz >= 112 && iz <= 115) ||
        (ix >= -36 && ix <= -14 && iz >= 135 && iz <= 138) ||
        (ix >= -44 && ix <= -14 && iz >= 151 && iz <= 154)
      ) {
        return '#b8864b';
      }
      if (ix <= -12) return '#2563eb';
      if (ix >= 16 && ix <= 22 && iz >= 121 && iz <= 127) return '#facc15';
      if (ix >= 16 && ix <= 35 && iz >= 102 && iz <= 116) return '#0369a1';
      if (
        (ix >= 4 && ix <= 12 && (iz >= 104 && iz <= 113 || iz >= 137 && iz <= 146 || iz >= 120 && iz <= 129)) ||
        (ix >= -8 && ix <= -1 && (iz >= 102 && iz <= 110 || iz >= 139 && iz <= 147 || iz >= 91 && iz <= 97 || iz >= 151 && iz <= 158 || iz >= 163 && iz <= 170)) ||
        (ix >= 5 && ix <= 12 && (iz >= 91 && iz <= 97 || iz >= 151 && iz <= 158 || iz >= 163 && iz <= 170)) ||
        (ix >= 16 && ix <= 23 && (iz >= 91 && iz <= 97 || iz >= 134 && iz <= 143 || iz >= 151 && iz <= 158 || iz >= 163 && iz <= 170)) ||
        (ix >= 27 && ix <= 35 && (iz >= 91 && iz <= 97 || iz >= 120 && iz <= 129 || iz >= 134 && iz <= 143 || iz >= 151 && iz <= 158 || iz >= 163 && iz <= 170))
      ) {
        return '#0284c7';
      }
      if (ix >= -5 && ix <= -3 && iz >= 124 && iz <= 126) return '#38bdf8';
      return '#f1f5f9';
    }

    // Kristal Maden Şehri (Expanded X: 76..168, Z: 64..152)
    if (ix >= 76 && ix <= 168 && iz >= 64 && iz <= 152) {
      if (ix >= 137 && ix <= 153 && iz >= 96 && iz <= 114) return '#eab308';
      if (
        (Math.abs(ix - 100) <= 2 && Math.abs(iz - 89) <= 2) ||
        (Math.abs(ix - 100) <= 2 && Math.abs(iz - 120) <= 2) ||
        (Math.abs(ix - 126) <= 2 && Math.abs(iz - 89) <= 2) ||
        (Math.abs(ix - 126) <= 2 && Math.abs(iz - 120) <= 2) ||
        (ix >= 80 && ix <= 86 && (iz >= 81 && iz <= 87 || iz >= 93 && iz <= 99 || iz >= 108 && iz <= 114 || iz >= 120 && iz <= 126)) ||
        (ix >= 89 && ix <= 95 && (iz >= 81 && iz <= 87 || iz >= 120 && iz <= 126)) ||
        (ix >= 103 && ix <= 117 && (iz >= 78 && iz <= 84 || iz >= 124 && iz <= 130)) ||
        (ix >= 136 && ix <= 152 && (iz >= 81 && iz <= 87 || iz >= 120 && iz <= 126))
      ) {
        return '#facc15';
      }
      if (ix >= 118 && ix <= 123 && iz >= 76 && iz <= 136) {
        return (iz >= 84 && iz <= 87) || (iz >= 102 && iz <= 106) || (iz >= 122 && iz <= 125) ? '#64748b' : '#38bdf8';
      }
      if (ix >= 78 && ix <= 156 && iz >= 76 && iz <= 136) {
        if (ix === 112 && iz === 104) return '#c084fc';
        if (ix === 112 || iz === 104 || ix === 87 || ix === 134) return '#cbd5e1';
        return '#f1f5f9';
      }
      if (ix >= 158 || iz >= 136 || iz <= 76) {
        return ix >= 162 || iz <= 72 || iz >= 140 ? '#f8fafc' : '#94a3b8';
      }
      return '#4ead42';
    }

    // Kuzeyde Peri Sarayı (X: -6..38, Z: -146..-102)
    if (ix >= 15 && ix <= 17 && iz >= -101 && iz <= -76) return '#94a3b8';
    if (ix >= -6 && ix <= 38 && iz >= -146 && iz <= -102) {
      if (ix >= 14 && ix <= 18 && iz >= -111 && iz <= -107) return '#f472b6';
      if ((ix >= 0 && ix <= 32 && iz >= -140 && iz <= -108) && !(ix >= 3 && ix <= 29 && iz >= -137 && iz <= -111)) {
        return '#0ea5e9';
      }
      if (ix >= 8 && ix <= 24 && iz >= -134 && iz <= -120) {
        if (ix >= 15 && ix <= 17 && iz >= -131 && iz <= -120) return '#ef4444';
        return '#fbcfe8';
      }
      if (
        (Math.abs(ix - 8) <= 2 || Math.abs(ix - 24) <= 2) &&
        (Math.abs(iz + 134) <= 2 || Math.abs(iz + 120) <= 2)
      ) {
        return '#06b6d4';
      }
      if (ix >= 3 && ix <= 29 && iz >= -137 && iz <= -112) return '#fdf2f8';
      return '#52c445';
    }

    // Ana Kasaba Yanı Renkli Lunapark (X: 18..46, Z: 48..76)
    if (ix >= 18 && ix <= 46 && iz >= 48 && iz <= 76) {
      if (Math.hypot(ix - 25, iz - 62) <= 4.5) return '#38bdf8';
      if (Math.hypot(ix - 39, iz - 62) <= 5.2) return '#f43f5e';
      if ((ix >= 30 && ix <= 34) || (iz >= 60 && iz <= 64)) return '#fbcfe8';
      return '#52c445';
    }

    // Demiryolu ray hattı ve istasyonlar
    const railMinimap = sampleRailProximity(ix, iz, 2.0);
    if (railMinimap) {
      if (railMinimap.isStationPlaza) return '#facc15';
      if (railMinimap.dist <= 1.2) return '#78350f';
    }

    const chunk = this.getChunk(Math.floor(ix / CHUNK_SIZE), Math.floor(iz / CHUNK_SIZE));
    if (chunk) {
      const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((iz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      for (let y = CHUNK_HEIGHT - 1; y >= 1; y--) {
        const b = chunk.getBlock(lx, y, lz);
        if (b === BLOCKS.AIR || b === BLOCKS.LEAVES || b === BLOCKS.SIGN || b === BLOCKS.LAMP) continue;
        if (b === BLOCKS.WATER) return '#0284c7';
        return BLOCK_META[b]?.color ?? '#52c445';
      }
    }

    const h = Chunk.computeColumnHeight(this.noise, ix, iz);
    if (h < SEA_LEVEL) return '#0284c7';
    if (h <= SEA_LEVEL + 2) return '#fde047';
    if (ix >= 76 && ix <= 168 && iz >= 64 && iz <= 152 && h >= 36) return '#f1f5f9';
    if (h >= 24) return '#3ba64c';
    return '#52c445';
  }

  hasNearbyWater(wx: number, wy: number, wz: number): boolean {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dy = 0; dy <= 1; dy++) {
          if (this.getBlock(ix + dx, iy + dy, iz + dz) === BLOCKS.WATER) {
            return true;
          }
        }
      }
    }
    return false;
  }

  getNearbyFlowers(
    px: number,
    pz: number,
    maxDist: number,
    out: Array<{ x: number; y: number; z: number }>
  ): void {
    out.length = 0;
    const minCx = Math.floor((px - maxDist) / CHUNK_SIZE);
    const maxCx = Math.floor((px + maxDist) / CHUNK_SIZE);
    const minCz = Math.floor((pz - maxDist) / CHUNK_SIZE);
    const maxCz = Math.floor((pz + maxDist) / CHUNK_SIZE);
    const maxDistSq = maxDist * maxDist;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const chunk = this.getChunk(cx, cz);
        if (!chunk) continue;
        const coords = chunk.flowerCoords;
        for (let i = 0; i < coords.length; i++) {
          const fc = coords[i];
          const dx = fc.x + 0.5 - px;
          const dz = fc.z + 0.5 - pz;
          if (dx * dx + dz * dz <= maxDistSq) {
            out.push(fc);
            if (out.length >= 24) return;
          }
        }
      }
    }
  }

  tickCrops(dt: number, isDaylight: boolean): void {
    this.cropTickTimer += dt;
    // Check crops every 10 seconds so full growth spans ~1.5 - 2 realistic game days
    if (this.cropTickTimer < 10.0) return;
    this.cropTickTimer = 0;

    let changedAny = false;
    const dirtyChunks = new Set<Chunk>();

    for (const chunk of this.chunks.values()) {
      const wxBase = chunk.cx * CHUNK_SIZE;
      const wzBase = chunk.cz * CHUNK_SIZE;

      // 1. Hydrate / Dry farmland based on nearby water
      for (const idx of Array.from(chunk.farmlandIndices)) {
        const y = Math.floor(idx / (CHUNK_SIZE * CHUNK_SIZE));
        const rem = idx % (CHUNK_SIZE * CHUNK_SIZE);
        const lz = Math.floor(rem / CHUNK_SIZE);
        const lx = rem % CHUNK_SIZE;
        const wx = wxBase + lx;
        const wz = wzBase + lz;
        const cur = chunk.getBlock(lx, y, lz);
        const wet = this.hasNearbyWater(wx, y, wz);
        if (wet && cur === BLOCKS.FARMLAND) {
          chunk.setBlock(lx, y, lz, BLOCKS.FARMLAND_WET);
          this.blockOverrides.set(`${wx},${y},${wz}`, BLOCKS.FARMLAND_WET);
          dirtyChunks.add(chunk);
          changedAny = true;
        } else if (!wet && cur === BLOCKS.FARMLAND_WET && Math.random() < 0.25) {
          chunk.setBlock(lx, y, lz, BLOCKS.FARMLAND);
          this.blockOverrides.set(`${wx},${y},${wz}`, BLOCKS.FARMLAND);
          dirtyChunks.add(chunk);
          changedAny = true;
        }
      }

      // 2. Grow crops slowly across 4 stages (~1.5 game days when irrigated, ~2+ game days when dry)
      for (const idx of Array.from(chunk.cropIndices)) {
        const y = Math.floor(idx / (CHUNK_SIZE * CHUNK_SIZE));
        const rem = idx % (CHUNK_SIZE * CHUNK_SIZE);
        const lz = Math.floor(rem / CHUNK_SIZE);
        const lx = rem % CHUNK_SIZE;
        const cur = chunk.getBlock(lx, y, lz);
        const meta = BLOCK_META[cur];
        if (!meta?.isCrop || (meta.cropStage ?? 0) >= 3) continue;

        const below = chunk.getBlock(lx, y - 1, lz);
        if (below !== BLOCKS.FARMLAND && below !== BLOCKS.FARMLAND_WET) continue;
        const isWet = below === BLOCKS.FARMLAND_WET;
        const growProb = (isWet ? 0.017 : 0.0085) * (isDaylight ? 1.25 : 0.65);

        if (Math.random() < growProb) {
          const nextId = cur + 1;
          const wx = wxBase + lx;
          const wz = wzBase + lz;
          chunk.setBlock(lx, y, lz, nextId);
          this.blockOverrides.set(`${wx},${y},${wz}`, nextId);
          dirtyChunks.add(chunk);
          changedAny = true;
        }
      }
    }

    if (dirtyChunks.size > 0) {
      for (const chunk of dirtyChunks) {
        chunk.rebuildMesh(this.atlas, this.scene);
      }
    }
    if (changedAny) {
      this._scheduleSave();
    }
  }

  getNearestLamps(
    px: number,
    py: number,
    pz: number,
    maxCount = 2
  ): Array<{ x: number; y: number; z: number; color: number }> {
    let count = 0;
    for (const chunk of this.chunks.values()) {
      const lamps = chunk.lampCoords;
      for (let i = 0; i < lamps.length; i++) {
        const lamp = lamps[i];
        const dx = lamp.x + 0.5 - px;
        const dy = lamp.y + 0.5 - py;
        const dz = lamp.z + 0.5 - pz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 38 * 38) {
          let slot = _lampResultPool[count];
          if (!slot) {
            slot = { x: lamp.x, y: lamp.y, z: lamp.z, color: lamp.color, d2 };
            _lampResultPool[count] = slot;
          } else {
            slot.x = lamp.x;
            slot.y = lamp.y;
            slot.z = lamp.z;
            slot.color = lamp.color;
            slot.d2 = d2;
          }
          count++;
        }
      }
    }
    _lampOutPool.length = 0;
    if (count === 0) return _lampOutPool;
    // Partial selection sort for top maxCount closest lamps (avoids allocating/sorting full array)
    const take = Math.min(maxCount, count);
    for (let i = 0; i < take; i++) {
      let bestIdx = i;
      let bestD2 = _lampResultPool[i].d2;
      for (let j = i + 1; j < count; j++) {
        if (_lampResultPool[j].d2 < bestD2) {
          bestD2 = _lampResultPool[j].d2;
          bestIdx = j;
        }
      }
      if (bestIdx !== i) {
        const tmp = _lampResultPool[i];
        _lampResultPool[i] = _lampResultPool[bestIdx];
        _lampResultPool[bestIdx] = tmp;
      }
      _lampOutPool.push(_lampResultPool[i]);
    }
    return _lampOutPool;
  }

  setBlock(wx: number, wy: number, wz: number, id: number, fromNetwork = false, immediateRebuild = true): boolean {
    if (wy < 1 || wy >= CHUNK_HEIGHT) return false;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);

    this.blockOverrides.set(`${ix},${iy},${iz}`, id);
    if (!isPlaceableFoodBlockId(id)) {
      this.foodBlockStates.delete(`${ix},${iy},${iz}`);
    }
    this._markProtectedCol(ix, iz);
    this._scheduleSave();

    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (chunk) {
      const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((iz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      chunk.setBlock(lx, iy, lz, id);
      this._allStreamed = false;

      if (lx === 0) this._markDirty(cx - 1, cz);
      if (lx === CHUNK_SIZE - 1) this._markDirty(cx + 1, cz);
      if (lz === 0) this._markDirty(cx, cz - 1);
      if (lz === CHUNK_SIZE - 1) this._markDirty(cx, cz + 1);

      if (immediateRebuild) {
        chunk.rebuildMesh(this.atlas, this.scene);
        if (lx === 0) {
          const nc = this.getChunk(cx - 1, cz);
          if (nc && nc.dirty) nc.rebuildMesh(this.atlas, this.scene);
        }
        if (lx === CHUNK_SIZE - 1) {
          const nc = this.getChunk(cx + 1, cz);
          if (nc && nc.dirty) nc.rebuildMesh(this.atlas, this.scene);
        }
        if (lz === 0) {
          const nc = this.getChunk(cx, cz - 1);
          if (nc && nc.dirty) nc.rebuildMesh(this.atlas, this.scene);
        }
        if (lz === CHUNK_SIZE - 1) {
          const nc = this.getChunk(cx, cz + 1);
          if (nc && nc.dirty) nc.rebuildMesh(this.atlas, this.scene);
        }
      }
    }

    if (!fromNetwork) {
      this.eventBus.emit('block:change', { x: ix, y: iy, z: iz, blockId: id });
    }
    return true;
  }

  applyNetworkWorldBlocks(blocks: Array<{ x: number; y: number; z: number; blockId: number }>): void {
    for (const b of blocks) {
      this.setBlock(b.x, b.y, b.z, b.blockId, true, false);
    }
    for (const chunk of this.chunks.values()) {
      if (chunk.dirty) {
        chunk.rebuildMesh(this.atlas, this.scene);
      }
    }
    this._scheduleSave();
  }

  private _markDirty(cx: number, cz: number): void {
    const c = this.getChunk(cx, cz);
    if (c) {
      c.dirty = true;
      this._allStreamed = false;
    }
  }

  updateChunksAround(px: number, pz: number, mode: boolean | 'core' | 'stream' | 'all' = 'stream'): void {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    const resolvedMode: 'core' | 'stream' | 'all' =
      mode === true ? 'core' : mode === false ? 'stream' : mode;

    if (
      resolvedMode === 'stream' &&
      pcx === this._lastStreamPcx &&
      pcz === this._lastStreamPcz &&
      this._allStreamed
    ) {
      return;
    }

    if (resolvedMode === 'core') {
      // Load ONLY the 3x3 core chunks immediately for ultra-fast startup/teleport
      const coreRadius = 1;
      for (let dx = -coreRadius; dx <= coreRadius; dx++) {
        for (let dz = -coreRadius; dz <= coreRadius; dz++) {
          const cx = pcx + dx;
          const cz = pcz + dz;
          const k = packCoordKey(cx, cz);
          if (!this.chunks.has(k)) {
            const chunk = new Chunk(cx, cz, this);
            chunk.generateTerrain(this.noise, this.blockOverrides);
            this.chunks.set(k, chunk);
            this._lastCx = 999999;
            this._markDirty(cx - 1, cz);
            this._markDirty(cx + 1, cz);
            this._markDirty(cx, cz - 1);
            this._markDirty(cx, cz + 1);
          }
        }
      }
      for (let dx = -coreRadius; dx <= coreRadius; dx++) {
        for (let dz = -coreRadius; dz <= coreRadius; dz++) {
          const ch = this.chunks.get(packCoordKey(pcx + dx, pcz + dz));
          if (ch && ch.dirty) {
            ch.rebuildMesh(this.atlas, this.scene);
          }
        }
      }
      this._allStreamed = false;
      this._lastStreamPcx = pcx;
      this._lastStreamPcz = pcz;
      return;
    }

    if (resolvedMode === 'all') {
      for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
        for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
          const cx = pcx + dx;
          const cz = pcz + dz;
          const k = packCoordKey(cx, cz);
          if (!this.chunks.has(k)) {
            const chunk = new Chunk(cx, cz, this);
            chunk.generateTerrain(this.noise, this.blockOverrides);
            this.chunks.set(k, chunk);
            this._lastCx = 999999;
            this._markDirty(cx - 1, cz);
            this._markDirty(cx + 1, cz);
            this._markDirty(cx, cz - 1);
            this._markDirty(cx, cz + 1);
          }
        }
      }
      for (const [key, chunk] of this.chunks.entries()) {
        if (Math.abs(chunk.cx - pcx) > RENDER_DISTANCE || Math.abs(chunk.cz - pcz) > RENDER_DISTANCE) {
          chunk.dispose(this.scene);
          this.chunks.delete(key);
          this._lastCx = 999999;
        }
      }
      for (const chunk of this.chunks.values()) {
        if (chunk.dirty) {
          chunk.rebuildMesh(this.atlas, this.scene);
        }
      }
      this._allStreamed = true;
      this._lastStreamPcx = pcx;
      this._lastStreamPcz = pcz;
      return;
    }

    // Staggered background streaming: unload distant chunks, then process AT MOST 1 chunk per frame
    for (const [key, chunk] of this.chunks.entries()) {
      if (Math.abs(chunk.cx - pcx) > RENDER_DISTANCE || Math.abs(chunk.cz - pcz) > RENDER_DISTANCE) {
        chunk.dispose(this.scene);
        this.chunks.delete(key);
        this._lastCx = 999999;
      }
    }

    let missingCx = 0;
    let missingCz = 0;
    let bestMissingDistSq = 999999;
    let foundMissing = false;

    for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
      for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (!this.chunks.has(packCoordKey(cx, cz))) {
          const dSq = dx * dx + dz * dz;
          if (dSq < bestMissingDistSq) {
            bestMissingDistSq = dSq;
            missingCx = cx;
            missingCz = cz;
            foundMissing = true;
          }
        }
      }
    }

    if (foundMissing) {
      const chunk = new Chunk(missingCx, missingCz, this);
      chunk.generateTerrain(this.noise, this.blockOverrides);
      this.chunks.set(packCoordKey(missingCx, missingCz), chunk);
      this._lastCx = 999999;
      this._markDirty(missingCx - 1, missingCz);
      this._markDirty(missingCx + 1, missingCz);
      this._markDirty(missingCx, missingCz - 1);
      this._markDirty(missingCx, missingCz + 1);
      chunk.rebuildMesh(this.atlas, this.scene);
      this._lastStreamPcx = pcx;
      this._lastStreamPcz = pcz;
      this._allStreamed = false;
      return;
    }

    let bestDirtyChunk: Chunk | null = null;
    let bestDirtyDistSq = 999999;
    for (const chunk of this.chunks.values()) {
      if (!chunk.dirty) continue;
      const dSq = (chunk.cx - pcx) * (chunk.cx - pcx) + (chunk.cz - pcz) * (chunk.cz - pcz);
      if (dSq < bestDirtyDistSq) {
        bestDirtyDistSq = dSq;
        bestDirtyChunk = chunk;
      }
    }

    if (bestDirtyChunk) {
      bestDirtyChunk.rebuildMesh(this.atlas, this.scene);
    }

    let hasMoreDirty = false;
    for (const chunk of this.chunks.values()) {
      if (chunk.dirty) {
        hasMoreDirty = true;
        break;
      }
    }

    this._lastStreamPcx = pcx;
    this._lastStreamPcz = pcz;
    this._allStreamed = !hasMoreDirty;
  }

  raycast(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = MAX_REACH_DISTANCE,
    includeWater = false
  ): RaycastHit | null {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    const tDeltaX = Math.abs(dir.x) > 1e-8 ? Math.abs(1 / dir.x) : 1e9;
    const tDeltaY = Math.abs(dir.y) > 1e-8 ? Math.abs(1 / dir.y) : 1e9;
    const tDeltaZ = Math.abs(dir.z) > 1e-8 ? Math.abs(1 / dir.z) : 1e9;

    let tMaxX = dir.x > 0 ? (x + 1 - origin.x) * tDeltaX : (origin.x - x) * tDeltaX;
    let tMaxY = dir.y > 0 ? (y + 1 - origin.y) * tDeltaY : (origin.y - y) * tDeltaY;
    let tMaxZ = dir.z > 0 ? (z + 1 - origin.z) * tDeltaZ : (origin.z - z) * tDeltaZ;

    if (Number.isNaN(tMaxX)) tMaxX = 1e9;
    if (Number.isNaN(tMaxY)) tMaxY = 1e9;
    if (Number.isNaN(tMaxZ)) tMaxZ = 1e9;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let steps = 0; steps < 96; steps++) {
      if (dist > maxDist) break;

      const blockId = this.getBlock(x, y, z);
      if (blockId !== BLOCKS.AIR && (includeWater || blockId !== BLOCKS.WATER)) {
        return { x, y, z, nx, ny, nz, blockId, distance: dist };
      }

      // Upper half of 2-block-tall doors, fridges, or wardrobes redirects hit to base block
      if (blockId === BLOCKS.AIR && y > 1) {
        const belowId = this.getBlock(x, y - 1, z);
        if (BLOCK_META[belowId]?.twoTall) {
          return { x, y: y - 1, z, nx, ny, nz, blockId: belowId, distance: dist };
        }
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          tMaxX += tDeltaX;
          x += stepX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          z += stepZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          tMaxY += tDeltaY;
          y += stepY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          z += stepZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }
    }

    return null;
  }

  dispose(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
      this.saveOverridesNow();
    }
    this.clearAllChunks();
  }
}
