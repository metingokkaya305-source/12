import * as THREE from 'three';

export interface RailWaypoint {
  x: number;
  y: number;
  z: number;
}

export interface RailStationDef {
  id: 'castle' | 'town' | 'harbor';
  name: string;
  shortName: string;
  /** Approximate spline t (0..1) where the station sits; exact t is solved on init. */
  approxPos: RailWaypoint;
  /** Platform offset sign perpendicular to track tangent (+1 = right side along direction of travel, -1 = left). */
  platformSide: 1 | -1;
}

/**
 * Closed scenic railway loop connecting:
 * 1) Ana Kasaba & Lunapark İstasyonu (51, 19.1, 58)
 * 2) Kıyı Liman Şehri İstasyonu (44.5, 19.1, 102)
 * 3) Peri Şatosu İstasyonu (28, 21.1, -94)
 *
 * Carefully routed to avoid every existing house, village, cave, harbor building, and lookout hill.
 */
export const RAIL_WAYPOINTS: ReadonlyArray<RailWaypoint> = [
  { x: 28, y: 22.08, z: -94 },   // Station 3: Peri Şatosu İstasyonu (top of Y=21 plateau = 22.0)
  { x: 6, y: 22.08, z: -95 },    // Crossing North Road cleanly at Z=-95
  { x: -9, y: 22.08, z: -108 },  // West outside Castle apron (-6)
  { x: -9, y: 22.08, z: -142 },  // Scenic west side of Castle
  { x: 4, y: 22.08, z: -152 },   // NW corner behind Castle
  { x: 28, y: 22.08, z: -152 },  // NE corner behind Castle
  { x: 44, y: 22.08, z: -138 },  // East behind Castle
  { x: 52, y: 21.75, z: -104 },  // Descending gently toward Eastern meadows
  { x: 68, y: 21.05, z: -76 },   // Avoiding North Village & Mine
  { x: 82, y: 20.35, z: -46 },   // Between Crystal Mine (58,-56) and Lookout Hill (108,-64)
  { x: 84, y: 20.08, z: -16 },   // Crosses Eastern Meadow River via wooden trestle bridge
  { x: 98, y: 20.08, z: 12 },   // East of Forest Farmer Village (61..91)
  { x: 98, y: 20.08, z: 44 },   // SE turn around Farmer Village
  { x: 67, y: 20.08, z: 58 },   // Entering valley between Town/Harbor and Crystal City
  { x: 67, y: 20.08, z: 102 },  // Parallel east track (west of Crystal City X>=76)
  { x: 67, y: 20.08, z: 146 },  // Heading toward southern harbor loop
  { x: 56, y: 20.08, z: 162 },  // Southern scenic turn
  { x: 46, y: 20.08, z: 146 },  // Ascending North on west side of valley
  { x: 44.5, y: 20.08, z: 102 }, // Station 2: Kıyı Liman Şehri İstasyonu
  { x: 51, y: 20.08, z: 58 },   // Station 1: Ana Kasaba & Lunapark İstasyonu
  { x: 54.5, y: 20.08, z: 28 }, // Level crossing across East Cobblestone Road
  { x: 56, y: 20.08, z: -2 },   // East of Mert's House (43..49)
  { x: 48, y: 20.15, z: -22 },  // Heading north to meadow river trestle
  { x: 46.5, y: 20.65, z: -56 }, // Passing safely west of Crystal Mine (54..62)
  { x: 44, y: 21.85, z: -86 },  // Ascending to Castle plateau
];

export const RAIL_STATION_DEFS: ReadonlyArray<RailStationDef> = [
  {
    id: 'castle',
    name: 'Peri Şatosu İstasyonu',
    shortName: 'Peri Şatosu',
    approxPos: { x: 28, y: 22.08, z: -94 },
    platformSide: 1, // Track travels -X, right (+1) faces -Z (toward Castle!)
  },
  {
    id: 'town',
    name: 'Ana Kasaba & Lunapark İstasyonu',
    shortName: 'Kasaba & Lunapark',
    approxPos: { x: 51, y: 20.08, z: 58 },
    platformSide: -1, // Track travels -Z, left (-1) faces -X (toward Lunapark & Town!)
  },
  {
    id: 'harbor',
    name: 'Kıyı Liman Şehri İstasyonu',
    shortName: 'Kıyı Liman Şehri',
    approxPos: { x: 44.5, y: 20.08, z: 102 },
    platformSide: -1, // Track travels -Z, left (-1) faces -X (toward Harbor City!)
  },
];

export interface RailSamplePoint {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

export interface ComputedRailStation extends RailStationDef {
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  yaw: number;
}

const _railCurve = new THREE.CatmullRomCurve3(
  RAIL_WAYPOINTS.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
  true,
  'catmullrom',
  0.35
);

const _curveLength = _railCurve.getLength();
const SAMPLE_COUNT = 320;
const _railSamples: RailSamplePoint[] = [];
let _minX = Infinity;
let _maxX = -Infinity;
let _minZ = Infinity;
let _maxZ = -Infinity;

for (let i = 0; i < SAMPLE_COUNT; i++) {
  const t = i / SAMPLE_COUNT;
  const pt = _railCurve.getPointAt(t);
  const tan = _railCurve.getTangentAt(t);
  const hLen = Math.hypot(tan.x, tan.z) || 1;
  _railSamples.push({
    t,
    x: pt.x,
    y: pt.y,
    z: pt.z,
    tx: tan.x / hLen,
    tz: tan.z / hLen,
  });
  if (pt.x < _minX) _minX = pt.x;
  if (pt.x > _maxX) _maxX = pt.x;
  if (pt.z < _minZ) _minZ = pt.z;
  if (pt.z > _maxZ) _maxZ = pt.z;
}

export const RAIL_COMPUTED_STATIONS: ReadonlyArray<ComputedRailStation> = RAIL_STATION_DEFS.map((def) => {
  let bestT = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < 600; i++) {
    const t = i / 600;
    const pt = _railCurve.getPointAt(t);
    const dSq = (pt.x - def.approxPos.x) ** 2 + (pt.z - def.approxPos.z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }
  const pt = _railCurve.getPointAt(bestT);
  const tan = _railCurve.getTangentAt(bestT);
  const hLen = Math.hypot(tan.x, tan.z) || 1;
  const tx = tan.x / hLen;
  const tz = tan.z / hLen;
  // Right vector in XZ plane given forward (tx, tz): right = (-tz, tx) when Y is up? Wait: cross(forward, up) = (tx, 0, tz) x (0, 1, 0) = (-tz, 0, tx)
  const rx = -tz;
  const rz = tx;
  return {
    ...def,
    t: bestT,
    x: pt.x,
    y: pt.y,
    z: pt.z,
    tx,
    tz,
    rx,
    rz,
    yaw: Math.atan2(tx, tz),
  };
});

export function getRailCurve(): THREE.CatmullRomCurve3 {
  return _railCurve;
}

export function getRailCurveLength(): number {
  return _curveLength;
}

/**
 * Fast spatial lookup for terrain grading & world map rendering.
 * Returns null if (wx, wz) is farther than maxCheckDist from any track sample.
 */
export function sampleRailProximity(
  wx: number,
  wz: number,
  maxCheckDist = 7.5
): { dist: number; trackY: number; isStationPlaza: boolean } | null {
  const pad = maxCheckDist + 1;
  if (wx < _minX - pad || wx > _maxX + pad || wz < _minZ - pad || wz > _maxZ + pad) {
    return null;
  }

  let bestDistSq = Infinity;
  let bestY = 19.1;
  for (let i = 0; i < _railSamples.length; i++) {
    const s = _railSamples[i];
    const dSq = (wx - s.x) ** 2 + (wz - s.z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = s.y;
    }
  }

  // Refine between neighboring samples using 4 sub-steps around closest
  const bestDist = Math.sqrt(bestDistSq);
  if (bestDist <= maxCheckDist) {
    let isStationPlaza = false;
    for (const st of RAIL_COMPUTED_STATIONS) {
      const along = (wx - st.x) * st.tx + (wz - st.z) * st.tz;
      const side = ((wx - st.x) * st.rx + (wz - st.z) * st.rz) * st.platformSide;
      if (Math.abs(along) <= 9.5 && side >= 1.2 && side <= 7.2) {
        isStationPlaza = true;
        bestY = st.y;
        break;
      }
    }
    return { dist: bestDist, trackY: bestY, isStationPlaza };
  }

  // Also check station plazas slightly farther from track center
  for (const st of RAIL_COMPUTED_STATIONS) {
    const along = (wx - st.x) * st.tx + (wz - st.z) * st.tz;
    const side = ((wx - st.x) * st.rx + (wz - st.z) * st.rz) * st.platformSide;
    if (Math.abs(along) <= 9.5 && side >= 0.8 && side <= 7.2) {
      return { dist: Math.max(0, side), trackY: st.y, isStationPlaza: true };
    }
  }

  return null;
}
