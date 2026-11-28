import * as THREE from 'three';

const _tmpColor = new THREE.Color();

class EngineAssetCache {
  private boxGeos = new Map<string, THREE.BoxGeometry>();
  private octGeos = new Map<string, THREE.OctahedronGeometry>();
  private planeGeos = new Map<string, THREE.PlaneGeometry>();
  private lambertMats = new Map<string, THREE.MeshLambertMaterial>();
  private basicMats = new Map<string, THREE.MeshBasicMaterial>();
  private standardMats = new Map<string, THREE.MeshStandardMaterial>();
  private shadowBlobMat: THREE.MeshBasicMaterial | null = null;

  getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `${w.toFixed(4)}_${h.toFixed(4)}_${d.toFixed(4)}`;
    let geo = this.boxGeos.get(key);
    if (!geo) {
      geo = new THREE.BoxGeometry(w, h, d);
      this.boxGeos.set(key, geo);
    }
    return geo;
  }

  getOctGeo(radius: number, detail = 0): THREE.OctahedronGeometry {
    const key = `${radius.toFixed(4)}_${detail}`;
    let geo = this.octGeos.get(key);
    if (!geo) {
      geo = new THREE.OctahedronGeometry(radius, detail);
      this.octGeos.set(key, geo);
    }
    return geo;
  }

  getPlaneGeo(w: number, h: number): THREE.PlaneGeometry {
    const key = `${w.toFixed(4)}_${h.toFixed(4)}`;
    let geo = this.planeGeos.get(key);
    if (!geo) {
      geo = new THREE.PlaneGeometry(w, h);
      this.planeGeos.set(key, geo);
    }
    return geo;
  }

  getShadowBlobMat(): THREE.MeshBasicMaterial {
    if (this.shadowBlobMat) return this.shadowBlobMat;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
      grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.25)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.shadowBlobMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    return this.shadowBlobMat;
  }

  getLambertMat(color: string | number, options?: { transparent?: boolean; opacity?: number }): THREE.MeshLambertMaterial {
    const c = _tmpColor.set(color).getHexString();
    const tr = options?.transparent ? 1 : 0;
    const op = options?.opacity !== undefined ? options.opacity.toFixed(2) : '1.00';
    const key = `${c}_${tr}_${op}`;
    let mat = this.lambertMats.get(key);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({
        color,
        transparent: Boolean(options?.transparent),
        opacity: options?.opacity ?? 1,
      });
      this.lambertMats.set(key, mat);
    }
    return mat;
  }

  getBasicMat(
    color: string | number,
    options?: {
      transparent?: boolean;
      opacity?: number;
      side?: THREE.Side;
      depthWrite?: boolean;
      blending?: THREE.Blending;
      fog?: boolean;
    }
  ): THREE.MeshBasicMaterial {
    const c = _tmpColor.set(color).getHexString();
    const tr = options?.transparent ? 1 : 0;
    const op = options?.opacity !== undefined ? options.opacity.toFixed(2) : '1.00';
    const side = options?.side ?? THREE.FrontSide;
    const dw = options?.depthWrite === false ? 0 : 1;
    const bl = options?.blending ?? THREE.NormalBlending;
    const fg = options?.fog === false ? 0 : 1;
    const key = `${c}_${tr}_${op}_${side}_${dw}_${bl}_${fg}`;
    let mat = this.basicMats.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color,
        transparent: Boolean(options?.transparent),
        opacity: options?.opacity ?? 1,
        side,
        depthWrite: options?.depthWrite ?? true,
        blending: bl,
        fog: options?.fog ?? true,
      });
      this.basicMats.set(key, mat);
    }
    return mat;
  }

  getStandardMat(
    color: string | number,
    options?: {
      roughness?: number;
      metalness?: number;
      emissive?: string | number;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
    }
  ): THREE.MeshStandardMaterial {
    const c = _tmpColor.set(color).getHexString();
    const r = (options?.roughness ?? 0.5).toFixed(2);
    const m = (options?.metalness ?? 0.1).toFixed(2);
    const em = options?.emissive !== undefined ? _tmpColor.set(options.emissive).getHexString() : 'none';
    const ei = (options?.emissiveIntensity ?? 0).toFixed(2);
    const tr = options?.transparent ? 1 : 0;
    const op = (options?.opacity ?? 1).toFixed(2);
    const key = `${c}_${r}_${m}_${em}_${ei}_${tr}_${op}`;
    let mat = this.standardMats.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness: options?.roughness ?? 0.5,
        metalness: options?.metalness ?? 0.1,
        emissive: options?.emissive ?? 0x000000,
        emissiveIntensity: options?.emissiveIntensity ?? 0,
        transparent: Boolean(options?.transparent),
        opacity: options?.opacity ?? 1,
      });
      this.standardMats.set(key, mat);
    }
    return mat;
  }
}

export const AssetCache = new EngineAssetCache();
