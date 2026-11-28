import * as THREE from 'three';

export class TextureAtlas {
  readonly tileCountX = 8;
  readonly tileCountY = 30;
  readonly tileSize = 16;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  readonly opaqueMaterial: THREE.MeshLambertMaterial;
  readonly cropMaterial: THREE.MeshLambertMaterial;
  readonly glassMaterial: THREE.MeshLambertMaterial;
  readonly waterMaterial: THREE.MeshLambertMaterial;
  readonly crackTextures: THREE.CanvasTexture[];
  private tilePreviewCache = new Map<number, string>();

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.tileCountX * this.tileSize;
    this.canvas.height = this.tileCountY * this.tileSize;
    this.ctx = this.canvas.getContext('2d')!;

    this._generateTiles();

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;

    this.opaqueMaterial = new THREE.MeshLambertMaterial({
      map: this.texture,
      vertexColors: true,
      alphaTest: 0.1,
    });

    this.cropMaterial = new THREE.MeshLambertMaterial({
      map: this.texture,
      vertexColors: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });

    this.glassMaterial = new THREE.MeshLambertMaterial({
      map: this.texture,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      alphaTest: 0.02,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: this.texture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.crackTextures = this._generateCrackTextures();
  }

  private _tileOrigin(tileIdx: number): { ox: number; oy: number } {
    const col = tileIdx % this.tileCountX;
    const row = Math.floor(tileIdx / this.tileCountX);
    return { ox: col * this.tileSize, oy: row * this.tileSize };
  }

  private _drawNoiseTile(
    tileIdx: number,
    baseColors: string[],
    customFn?: (ctx: CanvasRenderingContext2D, ox: number, oy: number, s: number) => void
  ): void {
    const { ox, oy } = this._tileOrigin(tileIdx);

    for (let y = 0; y < this.tileSize; y++) {
      for (let x = 0; x < this.tileSize; x++) {
        const hash = Math.abs(Math.sin((x + ox) * 12.9898 + (y + oy) * 78.233) * 43758.5453);
        const c = baseColors[Math.floor((hash % 1) * baseColors.length)];
        this.ctx.fillStyle = c;
        this.ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
    if (customFn) customFn(this.ctx, ox, oy, this.tileSize);
  }

  private _drawOreTile(tileIdx: number, oreColors: string[]): void {
    this._drawNoiseTile(tileIdx, ['#7f8c8d', '#95a5a6', '#707b7c', '#85929e'], (ctx, ox, oy) => {
      const clusters: Array<[number, number]> = [
        [3, 3],
        [4, 3],
        [4, 4],
        [10, 4],
        [11, 4],
        [11, 5],
        [6, 9],
        [7, 9],
        [7, 10],
        [12, 11],
        [13, 11],
        [3, 12],
        [4, 13],
      ];
      clusters.forEach(([px, py], i) => {
        ctx.fillStyle = oreColors[i % oreColors.length];
        ctx.fillRect(ox + px, oy + py, 1, 1);
      });
    });
  }

  private _drawSwordTile(tileIdx: number, bladeLight: string, bladeDark: string, guardColor: string): void {
    const { ox, oy } = this._tileOrigin(tileIdx);
    this.ctx.clearRect(ox, oy, this.tileSize, this.tileSize);

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    this.ctx.fillRect(ox, oy, this.tileSize, this.tileSize);

    const hilt: Array<[number, number, string]> = [
      [2, 13, '#5c3a1e'],
      [3, 12, '#7c5329'],
      [4, 11, '#5c3a1e'],
      [3, 13, '#3b2416'],
      [2, 12, '#3b2416'],
    ];
    for (const [x, y, c] of hilt) {
      this.ctx.fillStyle = c;
      this.ctx.fillRect(ox + x, oy + y, 1, 1);
    }

    const guard: Array<[number, number]> = [
      [3, 9],
      [4, 10],
      [5, 11],
      [6, 12],
      [4, 9],
      [5, 10],
      [6, 11],
    ];
    this.ctx.fillStyle = guardColor;
    for (const [x, y] of guard) {
      this.ctx.fillRect(ox + x, oy + y, 1, 1);
    }

    for (let i = 0; i < 8; i++) {
      const bx = 6 + i;
      const by = 9 - i;
      this.ctx.fillStyle = bladeLight;
      this.ctx.fillRect(ox + bx, oy + by, 1, 1);
      this.ctx.fillStyle = bladeDark;
      this.ctx.fillRect(ox + bx, oy + by + 1, 1, 1);
      if (bx - 1 >= 0 && by >= 0) {
        this.ctx.fillStyle = bladeLight;
        this.ctx.fillRect(ox + bx - 1, oy + by, 1, 1);
      }
    }
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(ox + 13, oy + 2, 1, 1);
  }

  private _drawIconTile(tileIdx: number, drawFn: (ctx: CanvasRenderingContext2D, ox: number, oy: number) => void): void {
    const { ox, oy } = this._tileOrigin(tileIdx);
    this.ctx.clearRect(ox, oy, 16, 16);
    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    this.ctx.fillRect(ox, oy, 16, 16);
    drawFn(this.ctx, ox, oy);
  }

  private _generateTiles(): void {
    // 0: Grass Top
    this._drawNoiseTile(0, ['#4ead42', '#5cc44e', '#449e39', '#67d158']);

    // 1: Grass Side
    this._drawNoiseTile(1, ['#7a5230', '#6b4728', '#8a5d37', '#5d3c21'], (ctx, ox, oy, s) => {
      for (let x = 0; x < s; x++) {
        const depth = 3 + (x % 3 === 0 ? 2 : x % 2);
        for (let y = 0; y < depth; y++) {
          ctx.fillStyle = y === depth - 1 ? '#449e39' : '#5cc44e';
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    });

    // 2: Dirt
    this._drawNoiseTile(2, ['#7a5230', '#6b4728', '#8a5d37', '#5d3c21']);

    // 3: Stone
    this._drawNoiseTile(3, ['#7f8c8d', '#95a5a6', '#707b7c', '#85929e']);

    // 4: Water
    this._drawNoiseTile(4, ['#2563eb', '#3b82f6', '#1d4ed8', '#60a5fa']);

    // 5: Education Gate Block
    this._drawNoiseTile(5, ['#7e22ce', '#9333ea', '#6b21a8'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 1, oy + 1, s - 2, s - 2);
    });

    // 6: Oak Wood Top
    this._drawNoiseTile(6, ['#c89b63', '#b8864b', '#a47139'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#5c3a1e';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.strokeStyle = '#8b5e34';
      ctx.strokeRect(ox + 3.5, oy + 3.5, s - 7, s - 7);
    });

    // 7: Oak Wood Side
    this._drawNoiseTile(7, ['#6b4423', '#5c3a1e', '#784e2a'], (ctx, ox, oy, s) => {
      for (let x = 1; x < s; x += 3) {
        ctx.fillStyle = '#4a2e16';
        ctx.fillRect(ox + x, oy, 1, s);
      }
    });

    // 8: Oak Planks
    this._drawNoiseTile(8, ['#c29356', '#b8864b', '#cc9e62'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#7c5329';
      for (let y = 3; y < s; y += 4) {
        ctx.fillRect(ox, oy + y, s, 1);
      }
      ctx.fillRect(ox + 7, oy, 1, 4);
      ctx.fillRect(ox + 12, oy + 4, 1, 4);
      ctx.fillRect(ox + 4, oy + 8, 1, 4);
      ctx.fillRect(ox + 10, oy + 12, 1, 4);
    });

    // 9: Coal Ore
    this._drawOreTile(9, ['#1e293b', '#0f172a', '#334155']);

    // 10: Gold Ore
    this._drawOreTile(10, ['#facc15', '#eab308', '#fef08a']);

    // 11: Diamond Ore
    this._drawOreTile(11, ['#22d3ee', '#06b6d4', '#a5f3fc']);

    // 12: Sand
    this._drawNoiseTile(12, ['#e9d38a', '#dec472', '#f1de9d', '#d4b863']);

    // 13: Brick
    this._drawNoiseTile(13, ['#b54a3a', '#a33e2f', '#c25747'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#cbd5e1';
      for (let y = 3; y < s; y += 4) {
        ctx.fillRect(ox, oy + y, s, 1);
      }
      ctx.fillRect(ox + 7, oy, 1, 3);
      ctx.fillRect(ox + 3, oy + 4, 1, 3);
      ctx.fillRect(ox + 11, oy + 4, 1, 3);
      ctx.fillRect(ox + 7, oy + 8, 1, 3);
      ctx.fillRect(ox + 3, oy + 12, 1, 3);
      ctx.fillRect(ox + 11, oy + 12, 1, 3);
    });

    // 14: Crystal-Clear Transparent Glass
    {
      const { ox, oy } = this._tileOrigin(14);
      this.ctx.clearRect(ox, oy, this.tileSize, this.tileSize);
      // Very subtle 12% tint across the pane so glass is crystal clear see-through
      this.ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
      this.ctx.fillRect(ox, oy, this.tileSize, this.tileSize);
      // Crisp window frame border
      this.ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(ox + 0.5, oy + 0.5, this.tileSize - 1, this.tileSize - 1);
      // Subtle specular glints
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      this.ctx.fillRect(ox + 3, oy + 3, 2, 1);
      this.ctx.fillRect(ox + 4, oy + 4, 2, 1);
      this.ctx.fillRect(ox + 11, oy + 11, 2, 1);
    }

    // 15: Leaves
    this._drawNoiseTile(15, ['#2e7d32', '#388e3c', '#1b5e20', '#4caf50']);

    // 16: Snow / Porcelain
    this._drawNoiseTile(16, ['#f8fafc', '#f1f5f9', '#e2e8f0', '#ffffff']);

    // 17: Snow Side
    this._drawNoiseTile(17, ['#7a5230', '#6b4728', '#8a5d37'], (ctx, ox, oy, s) => {
      for (let x = 0; x < s; x++) {
        const depth = 4 + (x % 3 === 0 ? 2 : 0);
        for (let y = 0; y < depth; y++) {
          ctx.fillStyle = y === depth - 1 ? '#cbd5e1' : '#f8fafc';
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    });

    // 18: Cobblestone
    this._drawNoiseTile(18, ['#64748b', '#788596', '#525f70', '#8896a6'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#334155';
      for (let y = 0; y < s; y += 5) {
        ctx.fillRect(ox, oy + y, s, 1);
      }
      ctx.fillRect(ox + 5, oy, 1, 5);
      ctx.fillRect(ox + 12, oy, 1, 5);
      ctx.fillRect(ox + 8, oy + 5, 1, 5);
      ctx.fillRect(ox + 3, oy + 10, 1, 6);
      ctx.fillRect(ox + 11, oy + 10, 1, 6);
    });

    // 19: Birch Wood Side
    this._drawNoiseTile(19, ['#f1f5f9', '#e2e8f0', '#f8fafc', '#cbd5e1'], (ctx, ox, oy) => {
      const streaks: Array<[number, number, number]> = [
        [2, 2, 4],
        [9, 4, 5],
        [1, 8, 3],
        [7, 10, 6],
        [3, 13, 4],
        [11, 14, 3],
      ];
      ctx.fillStyle = '#334155';
      for (const [sx, sy, len] of streaks) {
        ctx.fillRect(ox + sx, oy + sy, len, 1);
      }
    });

    // 20: Birch Wood Top
    this._drawNoiseTile(20, ['#e5d3b3', '#d4be98', '#c8b087'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.strokeStyle = '#a48d68';
      ctx.strokeRect(ox + 4.5, oy + 4.5, s - 9, s - 9);
    });

    // 21: Bed Top
    this._drawNoiseTile(21, ['#dc2626', '#ef4444', '#b91c1c'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox, oy, s, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox, oy + 4, s, 1);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(ox, oy + 5, s, 1);
    });

    // 22: Bed Side
    this._drawNoiseTile(22, ['#b91c1c', '#dc2626'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#7c5329';
      ctx.fillRect(ox, oy + 10, s, 6);
      ctx.fillStyle = '#5c3a1e';
      ctx.fillRect(ox, oy + 10, 2, 6);
      ctx.fillRect(ox + s - 2, oy + 10, 2, 6);
    });

    // 23: Chest Front
    this._drawNoiseTile(23, ['#a16207', '#b47412', '#854d0e'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox, oy + 5, s, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 4, 4, 4);
    });

    // 24: Chest Side
    this._drawNoiseTile(24, ['#a16207', '#b47412', '#854d0e'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#451a03';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
    });

    // 25: Table Top
    this._drawNoiseTile(25, ['#b8864b', '#c29356'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#5c3a1e';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#6b4423';
      for (let i = 5; i <= 10; i += 5) {
        ctx.fillRect(ox + i, oy + 2, 1, s - 4);
        ctx.fillRect(ox + 2, oy + i, s - 4, 1);
      }
    });

    // 26: Table Side
    this._drawNoiseTile(26, ['#92400e', '#a16207', '#78350f'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(ox, oy, s, 4);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox, oy + 4, s, 1);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 4, oy + 7, 3, 4);
      ctx.fillRect(ox + 10, oy + 7, 2, 5);
    });

    // 27: Lamp
    this._drawNoiseTile(27, ['#fde047', '#facc15', '#fef08a'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 1, oy + 1, s - 2, s - 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox, oy, s, 3);
      ctx.fillRect(ox, oy + s - 3, s, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 6, oy + 6, 4, 4);
    });

    // 28: Door Top
    this._drawNoiseTile(28, ['#9a6332', '#854d0e', '#a47139'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#451a03';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(ox + 3, oy + 3, 4, 4);
      ctx.fillRect(ox + 9, oy + 3, 4, 4);
      ctx.fillRect(ox + 3, oy + 9, 4, 4);
      ctx.fillRect(ox + 9, oy + 9, 4, 4);
    });

    // 29: Door Bottom
    this._drawNoiseTile(29, ['#9a6332', '#854d0e', '#a47139'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#451a03';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.strokeStyle = '#5c3a1e';
      ctx.strokeRect(ox + 3.5, oy + 3.5, s - 7, s - 7);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 12, oy + 2, 2, 2);
    });

    // 30-32: Swords
    this._drawSwordTile(30, '#d6a56d', '#9a6332', '#5c3a1e');
    this._drawSwordTile(31, '#f8fafc', '#94a3b8', '#475569');
    this._drawSwordTile(32, '#67e8f9', '#0891b2', '#0e7490');

    // 33: Bed Icon
    this._drawIconTile(33, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 2, oy + 6, 4, 3);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 6, oy + 6, 8, 4);
      ctx.fillStyle = '#7c5329';
      ctx.fillRect(ox + 2, oy + 9, 12, 3);
      ctx.fillStyle = '#5c3a1e';
      ctx.fillRect(ox + 2, oy + 12, 2, 2);
      ctx.fillRect(ox + 12, oy + 12, 2, 2);
    });

    // 34: Door Icon
    this._drawIconTile(34, (ctx, ox, oy) => {
      ctx.fillStyle = '#9a6332';
      ctx.fillRect(ox + 4, oy + 1, 8, 14);
      ctx.strokeStyle = '#451a03';
      ctx.strokeRect(ox + 4.5, oy + 1.5, 7, 13);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(ox + 6, oy + 3, 4, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 10, oy + 8, 1, 2);
    });

    // 35: Faucet (Musluk)
    this._drawIconTile(35, (ctx, ox, oy) => {
      // Porcelain basin + chrome faucet
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 2, oy + 9, 12, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 6, oy + 3, 4, 6);
      ctx.fillRect(ox + 6, oy + 3, 6, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 10, oy + 5, 2, 4);
    });

    // 36: Fridge (Buzdolabı)
    this._drawNoiseTile(36, ['#e2e8f0', '#f1f5f9', '#cbd5e1'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox, oy + 6, s, 1);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 12, oy + 2, 1, 3);
      ctx.fillRect(ox + 12, oy + 8, 1, 5);
    });

    // 37: Wardrobe (Gardırop)
    this._drawNoiseTile(37, ['#7c5329', '#6b4423', '#8b5e34'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#3b2416';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(ox + 7, oy + 1, 2, s - 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 7, 1, 2);
      ctx.fillRect(ox + 9, oy + 7, 1, 2);
    });

    // 38: Drawer (Çekmece)
    this._drawNoiseTile(38, ['#9a6332', '#854d0e'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#451a03';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox + 1, oy + 5, s - 2, 1);
      ctx.fillRect(ox + 1, oy + 10, s - 2, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 2, 4, 1);
      ctx.fillRect(ox + 6, oy + 7, 4, 1);
      ctx.fillRect(ox + 6, oy + 12, 4, 1);
    });

    // 39: Counter (Tezgah)
    this._drawNoiseTile(39, ['#94a3b8', '#cbd5e1', '#64748b'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox, oy, s, 4);
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(ox + 1, oy + 5, s - 2, s - 6);
      ctx.fillStyle = '#5c3a1e';
      ctx.fillRect(ox + 7, oy + 5, 2, s - 6);
    });

    // 40: Oven Off
    this._drawNoiseTile(40, ['#475569', '#334155', '#64748b'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#1e293b';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      // Burner knobs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 2, oy + 2, 2, 2);
      ctx.fillRect(ox + 7, oy + 2, 2, 2);
      ctx.fillRect(ox + 12, oy + 2, 2, 2);
      // Dark glass door
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 3, oy + 6, 10, 8);
    });

    // 41: Oven On (Glowing warm orange!)
    this._drawNoiseTile(41, ['#475569', '#334155', '#64748b'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#1e293b';
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 2, oy + 2, 2, 2);
      ctx.fillRect(ox + 7, oy + 2, 2, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 12, oy + 2, 2, 2);
      // Glowing fire glass
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(ox + 3, oy + 6, 10, 8);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 5, oy + 8, 6, 4);
    });

    // 42: Toilet Icon
    this._drawIconTile(42, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 3, oy + 3, 4, 10);
      ctx.fillRect(ox + 7, oy + 8, 6, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 7, oy + 7, 6, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 4, 2, 1);
    });

    // 43: Bathtub Icon
    this._drawIconTile(43, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 2, oy + 7, 12, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 3, oy + 6, 10, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 3, oy + 4, 2, 3);
      ctx.fillRect(ox + 3, oy + 13, 2, 2);
      ctx.fillRect(ox + 11, oy + 13, 2, 2);
    });

    // 44: Sofa (Koltuk)
    this._drawNoiseTile(44, ['#e11d48', '#be123c', '#f43f5e'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(ox, oy + 11, s, 5);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(ox + 3, oy + 3, s - 6, 2);
    });

    // 45: TV Off
    this._drawIconTile(45, (ctx, ox, oy) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 1, oy + 3, 14, 9);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 2, oy + 4, 12, 7);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 7, oy + 12, 2, 2);
      ctx.fillRect(ox + 4, oy + 14, 8, 1);
    });

    // 46: TV On
    this._drawIconTile(46, (ctx, ox, oy) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 1, oy + 3, 14, 9);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 2, oy + 4, 12, 7);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 2, oy + 8, 12, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 10, oy + 5, 2, 2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 7, oy + 12, 2, 2);
      ctx.fillRect(ox + 4, oy + 14, 8, 1);
    });

    // 47: Computer Off
    this._drawIconTile(47, (ctx, ox, oy) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 3, oy + 2, 10, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 4, oy + 3, 8, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 7, oy + 10, 2, 2);
      ctx.fillRect(ox + 3, oy + 12, 10, 2);
    });

    // 48: Computer On
    this._drawIconTile(48, (ctx, ox, oy) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 3, oy + 2, 10, 8);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(ox + 4, oy + 3, 8, 6);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(ox + 5, oy + 4, 5, 1);
      ctx.fillRect(ox + 5, oy + 6, 6, 1);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 7, oy + 10, 2, 2);
      ctx.fillRect(ox + 3, oy + 12, 10, 2);
    });

    // 49: Chair (Sandalye)
    this._drawIconTile(49, (ctx, ox, oy) => {
      ctx.fillStyle = '#7c5329';
      ctx.fillRect(ox + 4, oy + 2, 2, 7);
      ctx.fillRect(ox + 10, oy + 2, 2, 7);
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(ox + 4, oy + 3, 8, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 4, oy + 8, 8, 2);
      ctx.fillStyle = '#5c3a1e';
      ctx.fillRect(ox + 4, oy + 10, 2, 4);
      ctx.fillRect(ox + 10, oy + 10, 2, 4);
    });

    // 50: Fence Icon
    this._drawIconTile(50, (ctx, ox, oy) => {
      ctx.fillStyle = '#a47139';
      ctx.fillRect(ox + 2, oy + 2, 3, 12);
      ctx.fillRect(ox + 11, oy + 2, 3, 12);
      ctx.fillStyle = '#c29356';
      ctx.fillRect(ox + 1, oy + 5, 14, 2);
      ctx.fillRect(ox + 1, oy + 10, 14, 2);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(ox + 2, oy + 2, 1, 12);
      ctx.fillRect(ox + 11, oy + 2, 1, 12);
    });

    // 51: Farmland Dry Top
    this._drawNoiseTile(51, ['#8a5d37', '#7a5230', '#9a6b42', '#6b4728'], (ctx, ox, oy, s) => {
      for (let y = 2; y < s; y += 4) {
        ctx.fillStyle = '#5d3c21';
        ctx.fillRect(ox, oy + y, s, 1);
        ctx.fillStyle = '#a47449';
        ctx.fillRect(ox, oy + y + 1, s, 1);
      }
    });

    // 52: Farmland Wet Top (rich dark moist soil)
    this._drawNoiseTile(52, ['#4a2e16', '#3b2416', '#52341b', '#2e1b0d'], (ctx, ox, oy, s) => {
      for (let y = 2; y < s; y += 4) {
        ctx.fillStyle = '#241409';
        ctx.fillRect(ox, oy + y, s, 1);
        ctx.fillStyle = '#5c3a1e';
        ctx.fillRect(ox, oy + y + 1, s, 1);
      }
    });

    // Helper for transparent-background pixel-art crop blades (tiles 53-64)
    const drawCropTile = (tileIdx: number, drawFn: (ctx: CanvasRenderingContext2D, ox: number, oy: number) => void) => {
      const { ox, oy } = this._tileOrigin(tileIdx);
      this.ctx.clearRect(ox, oy, 16, 16);
      drawFn(this.ctx, ox, oy);
    };

    // 53-56: Wheat Stages 0..3
    drawCropTile(53, (ctx, ox, oy) => {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 3, oy + 12, 1, 4);
      ctx.fillRect(ox + 7, oy + 11, 1, 5);
      ctx.fillRect(ox + 11, oy + 12, 1, 4);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(ox + 7, oy + 10, 2, 1);
    });
    drawCropTile(54, (ctx, ox, oy) => {
      for (const sx of [2, 6, 10, 13]) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(ox + sx, oy + 8, 1, 8);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(ox + sx, oy + 6, 1, 2);
      }
    });
    drawCropTile(55, (ctx, ox, oy) => {
      for (const sx of [2, 5, 9, 13]) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(ox + sx, oy + 5, 1, 11);
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(ox + sx, oy + 3, 2, 3);
      }
    });
    drawCropTile(56, (ctx, ox, oy) => {
      for (const sx of [2, 5, 9, 12]) {
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(ox + sx, oy + 5, 1, 11);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ox + sx, oy + 1, 2, 5);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(ox + sx, oy + 1, 1, 2);
      }
    });

    // 57-60: Carrot Stages 0..3
    drawCropTile(57, (ctx, ox, oy) => {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 4, oy + 12, 2, 4);
      ctx.fillRect(ox + 10, oy + 12, 2, 4);
    });
    drawCropTile(58, (ctx, ox, oy) => {
      for (const sx of [3, 8, 12]) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(ox + sx, oy + 9, 2, 7);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(ox + sx - 1, oy + 8, 3, 2);
      }
    });
    drawCropTile(59, (ctx, ox, oy) => {
      for (const sx of [3, 7, 11]) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(ox + sx, oy + 6, 2, 10);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(ox + sx - 1, oy + 5, 4, 3);
      }
    });
    drawCropTile(60, (ctx, ox, oy) => {
      for (const sx of [3, 8, 12]) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(ox + sx, oy + 5, 2, 8);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(ox + sx - 1, oy + 4, 4, 3);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(ox + sx, oy + 12, 2, 4);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(ox + sx, oy + 12, 1, 3);
      }
    });

    // 61-64: Potato Stages 0..3
    drawCropTile(61, (ctx, ox, oy) => {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 5, oy + 12, 2, 4);
      ctx.fillRect(ox + 10, oy + 13, 2, 3);
    });
    drawCropTile(62, (ctx, ox, oy) => {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(ox + 3, oy + 10, 4, 6);
      ctx.fillRect(ox + 9, oy + 9, 4, 7);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 4, oy + 9, 2, 2);
      ctx.fillRect(ox + 10, oy + 8, 2, 2);
    });
    drawCropTile(63, (ctx, ox, oy) => {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 2, oy + 7, 12, 9);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 3, oy + 6, 4, 3);
      ctx.fillRect(ox + 9, oy + 7, 4, 3);
    });
    drawCropTile(64, (ctx, ox, oy) => {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(ox + 2, oy + 5, 12, 9);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 3, oy + 4, 4, 3);
      ctx.fillRect(ox + 9, oy + 5, 4, 3);
      // Little white blossoms + golden potatoes at base
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 5, oy + 6, 1, 1);
      ctx.fillRect(ox + 10, oy + 7, 1, 1);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 13, 3, 3);
      ctx.fillRect(ox + 10, oy + 13, 3, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 13, 1, 1);
      ctx.fillRect(ox + 11, oy + 13, 1, 1);
    });

    // Helper for Hoe / Pickaxe / Axe
    const drawHandle = (ctx: CanvasRenderingContext2D, ox: number, oy: number) => {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#7c5329' : '#5c3a1e';
        ctx.fillRect(ox + 3 + i, oy + 12 - i, 2, 2);
      }
    };

    // 65: Iron Hoe
    this._drawIconTile(65, (ctx, ox, oy) => {
      drawHandle(ctx, ox, oy);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 7, oy + 2, 6, 2);
      ctx.fillRect(ox + 11, oy + 4, 2, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 8, oy + 3, 4, 1);
    });

    // 66: Diamond Hoe
    this._drawIconTile(66, (ctx, ox, oy) => {
      drawHandle(ctx, ox, oy);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(ox + 7, oy + 2, 6, 2);
      ctx.fillRect(ox + 11, oy + 4, 2, 3);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 8, oy + 3, 4, 1);
    });

    // 67: Diamond Pickaxe
    this._drawIconTile(67, (ctx, ox, oy) => {
      drawHandle(ctx, ox, oy);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(ox + 5, oy + 2, 7, 2);
      ctx.fillRect(ox + 11, oy + 3, 2, 7);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 4, oy + 3, 3, 1);
      ctx.fillRect(ox + 12, oy + 6, 1, 4);
    });

    // 68: Diamond Axe
    this._drawIconTile(68, (ctx, ox, oy) => {
      drawHandle(ctx, ox, oy);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(ox + 7, oy + 2, 5, 4);
      ctx.fillRect(ox + 9, oy + 6, 4, 2);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 11, oy + 3, 2, 4);
    });

    // 69: Wheat Seeds
    this._drawIconTile(69, (ctx, ox, oy) => {
      const seeds: Array<[number, number, string]> = [
        [4, 5, '#bef264'], [6, 4, '#65a30d'],
        [9, 6, '#a3e635'], [11, 5, '#4d7c0f'],
        [5, 9, '#a3e635'], [7, 10, '#4d7c0f'],
        [10, 10, '#bef264'], [4, 11, '#84cc16'],
      ];
      for (const [sx, sy, c] of seeds) {
        ctx.fillStyle = c;
        ctx.fillRect(ox + sx, oy + sy, 2, 2);
      }
    });

    // 70: Carrot Item
    this._drawIconTile(70, (ctx, ox, oy) => {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 10, oy + 2, 3, 3);
      ctx.fillRect(ox + 11, oy + 4, 3, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ox + 7, oy + 5, 4, 4);
      ctx.fillRect(ox + 5, oy + 7, 4, 4);
      ctx.fillRect(ox + 3, oy + 10, 3, 3);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(ox + 8, oy + 6, 2, 2);
      ctx.fillRect(ox + 6, oy + 8, 2, 2);
    });

    // 71: Potato Item
    this._drawIconTile(71, (ctx, ox, oy) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 4, oy + 5, 8, 6);
      ctx.fillRect(ox + 5, oy + 4, 6, 8);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 5, oy + 5, 6, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 6, oy + 6, 2, 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 9, oy + 8, 1, 1);
      ctx.fillRect(ox + 6, oy + 10, 1, 1);
    });

    // 72: Wheat Bundle Item
    this._drawIconTile(72, (ctx, ox, oy) => {
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(ox + 4 + i, oy + 11 - i, 2, 3);
      }
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 3, oy + 11, 4, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 6, oy + 7, 3, 3);
    });

    // 73: Bread Item
    this._drawIconTile(73, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 6, 12, 6);
      ctx.fillRect(ox + 3, oy + 5, 10, 7);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 6, 10, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 5, oy + 6, 2, 2);
      ctx.fillRect(ox + 9, oy + 6, 2, 2);
    });

    // 74: Emerald Item
    this._drawIconTile(74, (ctx, ox, oy) => {
      ctx.fillStyle = '#047857';
      ctx.fillRect(ox + 5, oy + 2, 6, 12);
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(ox + 5, oy + 4, 6, 8);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(ox + 6, oy + 4, 2, 5);
    });

    // 75: Diamond Gem Item
    this._drawIconTile(75, (ctx, ox, oy) => {
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.fillRect(ox + 5, oy + 3, 6, 10);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 5, oy + 5, 6, 6);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(ox + 6, oy + 5, 2, 3);
    });

    // 76: Sign (Tabela)
    this._drawIconTile(76, (ctx, ox, oy) => {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(ox + 7, oy + 9, 2, 6);
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(ox + 2, oy + 3, 12, 7);
      ctx.strokeStyle = '#5c3a1e';
      ctx.strokeRect(ox + 2.5, oy + 3.5, 11, 6);
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(ox + 4, oy + 5, 8, 1);
      ctx.fillRect(ox + 4, oy + 7, 6, 1);
    });

    // 77: Apple (Elma)
    this._drawIconTile(77, (ctx, ox, oy) => {
      ctx.fillStyle = '#5c3a1e';
      ctx.fillRect(ox + 7, oy + 2, 2, 3);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 9, oy + 2, 3, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 4, oy + 5, 8, 7);
      ctx.fillRect(ox + 5, oy + 4, 6, 9);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 5, oy + 5, 5, 5);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(ox + 5, oy + 6, 2, 2);
    });

    // 78: Milk Bottle/Carton (Süt)
    this._drawIconTile(78, (ctx, ox, oy) => {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 5, oy + 2, 6, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 4, oy + 4, 8, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 5, oy + 5, 6, 8);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(ox + 4, oy + 8, 8, 3);
    });

    // 79: Cheese (Peynir)
    this._drawIconTile(79, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 3, oy + 6, 10, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 5, 9, 4);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 5, oy + 8, 2, 2);
      ctx.fillRect(ox + 9, oy + 9, 2, 2);
      ctx.fillRect(ox + 8, oy + 6, 1, 1);
    });

    // 80: Raw Meat (Çiğ Et)
    this._drawIconTile(80, (ctx, ox, oy) => {
      ctx.fillStyle = '#be123c';
      ctx.fillRect(ox + 3, oy + 5, 10, 6);
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(ox + 4, oy + 5, 7, 5);
      ctx.fillStyle = '#ffe4e6';
      ctx.fillRect(ox + 10, oy + 7, 2, 2);
      ctx.fillRect(ox + 5, oy + 7, 3, 1);
    });

    // 81: Cooked Meat (Pişmiş Et)
    this._drawIconTile(81, (ctx, ox, oy) => {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(ox + 3, oy + 5, 10, 6);
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(ox + 4, oy + 5, 7, 5);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox + 5, oy + 6, 5, 1);
      ctx.fillRect(ox + 6, oy + 9, 4, 1);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(ox + 10, oy + 7, 2, 2);
    });

    // 82: Watermelon Slice (Karpuz)
    this._drawIconTile(82, (ctx, ox, oy) => {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 3, oy + 10, 10, 3);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(ox + 4, oy + 9, 8, 1);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 4, oy + 5, 8, 4);
      ctx.fillRect(ox + 6, oy + 3, 4, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 6, oy + 6, 1, 1);
      ctx.fillRect(ox + 9, oy + 7, 1, 1);
    });

    // 83: Baked Potato (Fırın Patates)
    this._drawIconTile(83, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 4, oy + 5, 8, 6);
      ctx.fillRect(ox + 5, oy + 4, 6, 8);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 5, oy + 5, 6, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 6, 4, 2);
    });

    // 84: Iron Ore
    this._drawOreTile(84, ['#e2e8f0', '#cbd5e1', '#d6b494']);

    // 85: Iron Ingot
    this._drawIconTile(85, (ctx, ox, oy) => {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 3, oy + 6, 10, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 4, oy + 5, 8, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 5, oy + 5, 5, 2);
    });

    // 86: Gold Ingot
    this._drawIconTile(86, (ctx, ox, oy) => {
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 3, oy + 6, 10, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 5, 8, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 5, oy + 5, 5, 2);
    });

    // 87: Explorer Drone
    this._drawIconTile(87, (ctx, ox, oy) => {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(ox + 2, oy + 3, 4, 2);
      ctx.fillRect(ox + 10, oy + 3, 4, 2);
      ctx.fillRect(ox + 2, oy + 11, 4, 2);
      ctx.fillRect(ox + 10, oy + 11, 4, 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 4, oy + 5, 8, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 6, oy + 7, 4, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 7, oy + 6, 2, 1);
    });

    const drawPickaxe = (tileIdx: number, light: string, dark: string) => {
      this._drawIconTile(tileIdx, (ctx, ox, oy) => {
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#7c5329' : '#5c3a1e';
          ctx.fillRect(ox + 3 + i, oy + 12 - i, 2, 2);
        }
        ctx.fillStyle = light;
        ctx.fillRect(ox + 5, oy + 2, 7, 2);
        ctx.fillRect(ox + 12, oy + 4, 2, 5);
        ctx.fillStyle = dark;
        ctx.fillRect(ox + 4, oy + 3, 2, 2);
        ctx.fillRect(ox + 11, oy + 8, 2, 2);
      });
    };

    // 88: Wood Pickaxe
    drawPickaxe(88, '#c89b63', '#8a5d37');
    // 89: Stone Pickaxe
    drawPickaxe(89, '#94a3b8', '#475569');
    // 90: Iron Pickaxe
    drawPickaxe(90, '#e2e8f0', '#64748b');

    // 91: Wood Hoe
    this._drawIconTile(91, (ctx, ox, oy) => {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#7c5329' : '#5c3a1e';
        ctx.fillRect(ox + 3 + i, oy + 12 - i, 2, 2);
      }
      ctx.fillStyle = '#c89b63';
      ctx.fillRect(ox + 7, oy + 2, 6, 2);
      ctx.fillRect(ox + 11, oy + 4, 2, 3);
      ctx.fillStyle = '#8a5d37';
      ctx.fillRect(ox + 8, oy + 3, 4, 1);
    });

    // 92: Bucket (Boş Kova)
    this._drawIconTile(92, (ctx, ox, oy) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ox + 4, oy + 4, 8, 1);
      ctx.fillRect(ox + 3, oy + 5, 1, 2);
      ctx.fillRect(ox + 12, oy + 5, 1, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 4, oy + 6, 8, 7);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 5, oy + 6, 6, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 5, oy + 6, 6, 2);
    });

    // 93: Egg (Yumurta)
    this._drawIconTile(93, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 5, oy + 3, 6, 10);
      ctx.fillRect(ox + 4, oy + 5, 8, 7);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(ox + 5, oy + 4, 6, 8);
      ctx.fillRect(ox + 6, oy + 3, 4, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 6, oy + 5, 2, 3);
    });

    // 94: Fishing Rod (Olta)
    this._drawIconTile(94, (ctx, ox, oy) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#92400e' : '#78350f';
        ctx.fillRect(ox + 2 + i, oy + 12 - i, 2, 2);
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 10, oy + 4, 1, 7);
      ctx.fillRect(ox + 11, oy + 4, 1, 1);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 9, oy + 10, 3, 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 10, oy + 12, 2, 2);
    });

    // 95: Raw Fish (Çiğ Balık)
    this._drawIconTile(95, (ctx, ox, oy) => {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 4, oy + 6, 8, 5);
      ctx.fillRect(ox + 5, oy + 5, 6, 7);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 5, oy + 6, 6, 4);
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(ox + 2, oy + 6, 2, 5);
      ctx.fillRect(ox + 1, oy + 5, 1, 2);
      ctx.fillRect(ox + 1, oy + 10, 1, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 10, oy + 7, 1, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 11, oy + 7, 1, 1);
    });

    // 96: Cooked Fish (Pişmiş Balık)
    this._drawIconTile(96, (ctx, ox, oy) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 4, oy + 6, 8, 5);
      ctx.fillRect(ox + 5, oy + 5, 6, 7);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 5, oy + 6, 6, 4);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 2, oy + 6, 2, 5);
      ctx.fillRect(ox + 6, oy + 7, 3, 1);
      ctx.fillRect(ox + 6, oy + 9, 3, 1);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(ox + 10, oy + 7, 1, 1);
    });

    // 97: Raw Chicken (Çiğ Tavuk)
    this._drawIconTile(97, (ctx, ox, oy) => {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 4, oy + 5, 7, 6);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(ox + 4, oy + 6, 6, 4);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox + 11, oy + 7, 3, 2);
      ctx.fillRect(ox + 13, oy + 6, 1, 4);
    });

    // 98: Cooked Chicken (Pişmiş Tavuk)
    this._drawIconTile(98, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 4, oy + 5, 7, 6);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 4, oy + 6, 6, 4);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 5, oy + 7, 3, 1);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(ox + 11, oy + 7, 3, 2);
      ctx.fillRect(ox + 13, oy + 6, 1, 4);
    });

    // 99: Emerald Ore (Zümrüt Cevheri)
    this._drawOreTile(99, ['#10b981', '#059669', '#6ee7b7']);

    // 100: Treasure Key (Nadir Sandık Anahtarı)
    this._drawIconTile(100, (ctx, ox, oy) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 2, oy + 4, 6, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 5, 4, 4);
      ctx.fillRect(ox + 7, oy + 7, 7, 2);
      ctx.fillRect(ox + 11, oy + 9, 2, 3);
      ctx.fillRect(ox + 13, oy + 9, 1, 2);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 4, oy + 6, 2, 2);
    });

    // 101: Ladder (Merdiven)
    this._drawIconTile(101, (ctx, ox, oy) => {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(ox + 2, oy, 2, 16);
      ctx.fillRect(ox + 12, oy, 2, 16);
      ctx.fillStyle = '#b8864b';
      ctx.fillRect(ox + 3, oy + 2, 10, 2);
      ctx.fillRect(ox + 3, oy + 6, 10, 2);
      ctx.fillRect(ox + 3, oy + 10, 10, 2);
      ctx.fillRect(ox + 3, oy + 14, 10, 2);
      ctx.fillStyle = '#d4a36a';
      ctx.fillRect(ox + 4, oy + 2, 8, 1);
      ctx.fillRect(ox + 4, oy + 6, 8, 1);
      ctx.fillRect(ox + 4, oy + 10, 8, 1);
    });

    // 102: Slippery Stone (Kaygan Mağara Taşı)
    this._drawNoiseTile(102, ['#334155', '#475569', '#1e293b', '#3f4f63'], (ctx, ox, oy) => {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 2, oy + 3, 5, 1);
      ctx.fillRect(ox + 9, oy + 9, 4, 1);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(ox + 3, oy + 4, 3, 1);
      ctx.fillRect(ox + 10, oy + 10, 3, 1);
      ctx.fillRect(ox + 6, oy + 13, 4, 1);
    });

    // 103: Heart Bed (Kalpli Yatak)
    this._drawIconTile(103, (ctx, ox, oy) => {
      ctx.fillStyle = '#581c87';
      ctx.fillRect(ox + 2, oy + 4, 2, 10);
      ctx.fillRect(ox + 12, oy + 7, 2, 7);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 3, oy + 8, 10, 4);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(ox + 4, oy + 6, 4, 3);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(ox + 8, oy + 7, 4, 4);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox + 9, oy + 8, 1, 1);
      ctx.fillRect(ox + 11, oy + 8, 1, 1);
      ctx.fillRect(ox + 10, oy + 9, 1, 1);
    });

    // 104: Star Lamp (Neon Yıldız Lamba)
    this._drawIconTile(104, (ctx, ox, oy) => {
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(ox + 5, oy + 13, 6, 2);
      ctx.fillRect(ox + 7, oy + 9, 2, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 2, 2, 7);
      ctx.fillRect(ox + 4, oy + 4, 8, 3);
      ctx.fillRect(ox + 5, oy + 7, 2, 2);
      ctx.fillRect(ox + 9, oy + 7, 2, 2);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 7, oy + 5, 2, 2);
    });

    // 105: Giant Plush (Dev Kuromi Peluşu)
    this._drawIconTile(105, (ctx, ox, oy) => {
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(ox + 3, oy + 2, 3, 4);
      ctx.fillRect(ox + 10, oy + 2, 3, 4);
      ctx.fillRect(ox + 4, oy + 4, 8, 6);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 3, oy + 1, 2, 2);
      ctx.fillRect(ox + 11, oy + 1, 2, 2);
      ctx.fillRect(ox + 7, oy + 5, 2, 2);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox + 5, oy + 6, 6, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 6, oy + 7, 1, 2);
      ctx.fillRect(ox + 9, oy + 7, 1, 2);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ox + 5, oy + 10, 6, 5);
    });

    // 106: Cake Stand (Pasta Standı)
    this._drawIconTile(106, (ctx, ox, oy) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 5, oy + 13, 6, 2);
      ctx.fillRect(ox + 7, oy + 11, 2, 2);
      ctx.fillRect(ox + 3, oy + 10, 10, 1);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(ox + 4, oy + 6, 8, 4);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox + 5, oy + 4, 6, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 7, oy + 2, 2, 2);
    });

    // 107: Music Box (Müzik Kutusu)
    this._drawIconTile(107, (ctx, ox, oy) => {
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(ox + 3, oy + 7, 10, 7);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ox + 4, oy + 8, 8, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 7, oy + 9, 2, 2);
      ctx.fillRect(ox + 13, oy + 9, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 7, oy + 2, 1, 4);
      ctx.fillRect(ox + 7, oy + 2, 3, 1);
      ctx.fillRect(ox + 6, oy + 5, 2, 2);
    });

    // 108: Jump Potion (Yüksek Zıplama İksiri)
    this._drawIconTile(108, (ctx, ox, oy) => {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(ox + 6, oy + 2, 4, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 6, oy + 4, 4, 2);
      ctx.fillRect(ox + 4, oy + 6, 8, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 5, oy + 8, 6, 5);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(ox + 7, oy + 9, 2, 3);
      ctx.fillRect(ox + 6, oy + 10, 4, 1);
    });

    // 109: Speed Potion (Hız İksiri)
    this._drawIconTile(109, (ctx, ox, oy) => {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(ox + 6, oy + 2, 4, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 6, oy + 4, 4, 2);
      ctx.fillRect(ox + 4, oy + 6, 8, 8);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(ox + 5, oy + 8, 6, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 8, oy + 8, 2, 2);
      ctx.fillRect(ox + 6, oy + 10, 3, 2);
    });

    // 110: Home Teleport Stone (Eve Işınlanma Taşı)
    this._drawIconTile(110, (ctx, ox, oy) => {
      ctx.fillStyle = '#6b21a8';
      ctx.fillRect(ox + 5, oy + 2, 6, 12);
      ctx.fillRect(ox + 3, oy + 5, 10, 6);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ox + 5, oy + 4, 6, 8);
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(ox + 6, oy + 5, 4, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 7, oy + 6, 2, 2);
    });

    // 111: Pastel Pink-Lavender Tile (Decor material)
    this._drawNoiseTile(111, ['#f9a8d4', '#f472b6', '#fbcfe8', '#e879f9']);

    // 112: Dark Plum Velvet Tile (Kuromi decor trim)
    this._drawNoiseTile(112, ['#1e1b4b', '#312e81', '#2e1065', '#3b0764']);

    // 113: Strawberry Cream Cake Tile
    this._drawNoiseTile(113, ['#fff1f2', '#ffe4e6', '#fbcfe8', '#fecdd3'], (ctx, ox, oy) => {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 3, oy + 4, 2, 2);
      ctx.fillRect(ox + 10, oy + 9, 2, 2);
      ctx.fillRect(ox + 6, oy + 12, 2, 2);
    });

    // 114: Gold Champion Trophy (Exam Reward)
    this._drawIconTile(114, (ctx, ox, oy) => {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 4, oy + 13, 8, 2);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 7, oy + 10, 2, 3);
      ctx.fillRect(ox + 5, oy + 12, 6, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 3, 8, 6);
      ctx.fillRect(ox + 5, oy + 9, 6, 1);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 5, oy + 4, 2, 4);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 2, oy + 4, 2, 4);
      ctx.fillRect(ox + 12, oy + 4, 2, 4);
    });

    // 115: Space Rocket Item
    this._drawIconTile(115, (ctx, ox, oy) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 6, oy + 3, 4, 8);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 7, oy + 1, 2, 2);
      ctx.fillRect(ox + 4, oy + 8, 2, 3);
      ctx.fillRect(ox + 10, oy + 8, 2, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 7, oy + 5, 2, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ox + 6, oy + 11, 4, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 13, 2, 2);
    });

    // 116: Astronaut Helmet
    this._drawIconTile(116, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 4, oy + 12, 8, 2);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 5, oy + 5, 6, 5);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(ox + 6, oy + 6, 2, 2);
    });

    // 117: Glowing Star Block
    this._drawNoiseTile(117, ['#312e81', '#1e1b4b', '#3730a3', '#1e293b'], (ctx, ox, oy) => {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 2, 2, 12);
      ctx.fillRect(ox + 2, oy + 7, 12, 2);
      ctx.fillRect(ox + 5, oy + 5, 6, 6);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 2, oy + 2, 2, 2);
      ctx.fillRect(ox + 12, oy + 12, 2, 2);
      ctx.fillRect(ox + 12, oy + 2, 2, 2);
      ctx.fillRect(ox + 2, oy + 12, 2, 2);
    });

    // 118: Mermaid Crown
    this._drawIconTile(118, (ctx, ox, oy) => {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 2, oy + 10, 12, 3);
      ctx.fillRect(ox + 3, oy + 7, 2, 3);
      ctx.fillRect(ox + 7, oy + 5, 2, 5);
      ctx.fillRect(ox + 11, oy + 7, 2, 3);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 7, oy + 8, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 7, oy + 4, 2, 1);
    });

    // 119: Pink Coral
    this._drawNoiseTile(119, ['#f472b6', '#ec4899', '#fbcfe8', '#db2777'], (ctx, ox, oy) => {
      ctx.fillStyle = '#fdf2f8';
      ctx.fillRect(ox + 4, oy + 3, 2, 2);
      ctx.fillRect(ox + 10, oy + 6, 2, 2);
      ctx.fillRect(ox + 6, oy + 11, 2, 2);
    });

    // 120: Blue Coral
    this._drawNoiseTile(120, ['#38bdf8', '#0ea5e9', '#bae6fd', '#0284c7'], (ctx, ox, oy) => {
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(ox + 3, oy + 4, 2, 2);
      ctx.fillRect(ox + 9, oy + 8, 2, 2);
      ctx.fillRect(ox + 5, oy + 12, 2, 2);
    });

    // 121: Mini Race Car
    this._drawIconTile(121, (ctx, ox, oy) => {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 2, oy + 7, 12, 4);
      ctx.fillRect(ox + 4, oy + 5, 7, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 6, oy + 5, 4, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 13, oy + 8, 1, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 3, oy + 10, 3, 3);
      ctx.fillRect(ox + 10, oy + 10, 3, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 4, oy + 11, 1, 1);
      ctx.fillRect(ox + 11, oy + 11, 1, 1);
    });

    // 122: Hoverboard
    this._drawIconTile(122, (ctx, ox, oy) => {
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(ox + 2, oy + 7, 12, 3);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 3, oy + 6, 10, 1);
      ctx.fillRect(ox + 3, oy + 11, 3, 2);
      ctx.fillRect(ox + 10, oy + 11, 3, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 8, 2, 1);
    });

    // 123: Castle Battlement Icon
    this._drawIconTile(123, (ctx, ox, oy) => {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 2, oy + 7, 12, 7);
      ctx.fillRect(ox + 2, oy + 4, 3, 3);
      ctx.fillRect(ox + 6, oy + 4, 4, 3);
      ctx.fillRect(ox + 11, oy + 4, 3, 3);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ox + 2, oy + 10, 12, 1);
    });

    // 124: Castle Stone Brick Tile
    this._drawNoiseTile(124, ['#94a3b8', '#cbd5e1', '#64748b', '#9ca3af'], (ctx, ox, oy) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox, oy + 7, 16, 1);
      ctx.fillRect(ox, oy + 15, 16, 1);
      ctx.fillRect(ox + 7, oy, 1, 7);
      ctx.fillRect(ox + 15, oy + 8, 1, 7);
    });

    // 125: Royal Throne Icon
    this._drawIconTile(125, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 4, oy + 2, 8, 8);
      ctx.fillRect(ox + 3, oy + 9, 10, 4);
      ctx.fillRect(ox + 4, oy + 13, 2, 2);
      ctx.fillRect(ox + 10, oy + 13, 2, 2);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ox + 5, oy + 3, 6, 6);
      ctx.fillRect(ox + 4, oy + 9, 8, 2);
    });

    // 126: Crimson Royal Velvet Tile
    this._drawNoiseTile(126, ['#e11d48', '#be123c', '#f43f5e', '#9f1239']);

    // 127: Castle Flag Icon
    this._drawIconTile(127, (ctx, ox, oy) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 3, oy + 2, 2, 13);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 1, 2, 1);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ox + 5, oy + 2, 9, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 8, oy + 4, 3, 2);
    });

    // 128: Drawbridge Icon
    this._drawIconTile(128, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 8, 12, 4);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 3, oy + 9, 10, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 3, oy + 3, 1, 6);
      ctx.fillRect(ox + 12, oy + 3, 1, 6);
    });

    // 129: Royal Chandelier Icon
    this._drawIconTile(129, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 7, oy + 1, 2, 6);
      ctx.fillRect(ox + 3, oy + 7, 10, 2);
      ctx.fillRect(ox + 3, oy + 5, 2, 2);
      ctx.fillRect(ox + 11, oy + 5, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 3, oy + 3, 2, 2);
      ctx.fillRect(ox + 7, oy + 3, 2, 2);
      ctx.fillRect(ox + 11, oy + 3, 2, 2);
    });

    // 130: Polished Gold Frame Tile
    this._drawNoiseTile(130, ['#facc15', '#eab308', '#fde047', '#ca8a04']);

    // 131: Polaroid Camera Icon
    this._drawIconTile(131, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 2, oy + 4, 12, 7);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 2, oy + 9, 12, 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 3, oy + 5, 3, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 6, oy + 5, 4, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 7, oy + 6, 2, 2);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 11, oy + 5, 2, 2);
    });

    // 132: Picture Frame Icon
    this._drawIconTile(132, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(ox + 4, oy + 4, 8, 5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 4, oy + 9, 8, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 9, oy + 5, 2, 2);
    });

    // 133: Painting Easel Icon
    this._drawIconTile(133, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 7, oy + 2, 2, 12);
      ctx.fillRect(ox + 4, oy + 10, 2, 5);
      ctx.fillRect(ox + 10, oy + 10, 2, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 3, oy + 3, 10, 8);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(ox + 5, oy + 5, 3, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 8, oy + 6, 3, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 8, 4, 2);
    });

    // 134: Blank Canvas Fabric Tile
    this._drawNoiseTile(134, ['#f8fafc', '#f1f5f9', '#ffffff', '#e2e8f0']);

    // 135..141: 7 Musical Note Blocks (Do, Re, Mi, Fa, Sol, La, Si)
    const notePalettes: Array<[string, string, string]> = [
      ['#ef4444', '#dc2626', '#fecaca'], // 135: Do
      ['#f97316', '#ea580c', '#fed7aa'], // 136: Re
      ['#eab308', '#ca8a04', '#fef08a'], // 137: Mi
      ['#22c55e', '#16a34a', '#bbf7d0'], // 138: Fa
      ['#0ea5e9', '#0284c7', '#bae6fd'], // 139: Sol
      ['#6366f1', '#4f46e5', '#c7d2fe'], // 140: La
      ['#ec4899', '#db2777', '#fbcfe8'], // 141: Si
    ];
    notePalettes.forEach(([base, border, noteCol], idx) => {
      this._drawNoiseTile(135 + idx, [base, base, border, base], (ctx, ox, oy) => {
        ctx.fillStyle = border;
        ctx.fillRect(ox, oy, 16, 1);
        ctx.fillRect(ox, oy + 15, 16, 1);
        ctx.fillRect(ox, oy, 1, 16);
        ctx.fillRect(ox + 15, oy, 1, 16);
        // Pixel eighth-note symbol
        ctx.fillStyle = noteCol;
        ctx.fillRect(ox + 8, oy + 4, 1, 7);
        ctx.fillRect(ox + 9, oy + 4, 3, 2);
        ctx.fillRect(ox + 5, oy + 9, 4, 3);
      });
    });

    // 142: Treasure Map (Define Haritası)
    this._drawIconTile(142, (ctx, ox, oy) => {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 3, 12, 10);
      ctx.fillStyle = '#f3d9a4';
      ctx.fillRect(ox + 3, oy + 4, 10, 8);
      ctx.fillStyle = '#d9b578';
      ctx.fillRect(ox + 3, oy + 4, 2, 8);
      ctx.fillRect(ox + 11, oy + 4, 2, 8);
      // Dotted trail
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 4, oy + 9, 1, 1);
      ctx.fillRect(ox + 6, oy + 8, 1, 1);
      ctx.fillRect(ox + 8, oy + 8, 1, 1);
      // Red X mark
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 9, oy + 5, 1, 1);
      ctx.fillRect(ox + 11, oy + 5, 1, 1);
      ctx.fillRect(ox + 10, oy + 6, 1, 1);
      ctx.fillRect(ox + 9, oy + 7, 1, 1);
      ctx.fillRect(ox + 11, oy + 7, 1, 1);
    });

    // 143: Locked Chest (Kilitli Sandık - golden trim & padlock)
    this._drawNoiseTile(143, ['#a16207', '#854d0e', '#ca8a04', '#713f12'], (ctx, ox, oy) => {
      ctx.strokeStyle = '#fde047';
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox + 1, oy + 5, 14, 1);
      // Shackle + golden padlock
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 6, oy + 4, 4, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 6, 6, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 7, oy + 8, 2, 2);
    });

    // 144: Burglar Alarm Bell (Hırsız Alarmı Zili)
    this._drawIconTile(144, (ctx, ox, oy) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 3, oy + 12, 10, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 4, oy + 5, 8, 6);
      ctx.fillRect(ox + 5, oy + 3, 6, 2);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(ox + 5, oy + 5, 2, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 7, oy + 11, 2, 2);
      ctx.fillRect(ox + 7, oy + 2, 2, 1);
    });

    // 145: White Quartz / Luxury Marble
    this._drawNoiseTile(145, ['#f8fafc', '#ffffff', '#f1f5f9', '#e2e8f0'], (ctx, ox, oy) => {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ox + 2, oy + 1);
      ctx.lineTo(ox + 7, oy + 6);
      ctx.lineTo(ox + 13, oy + 7);
      ctx.moveTo(ox + 1, oy + 11);
      ctx.lineTo(ox + 6, oy + 12);
      ctx.lineTo(ox + 14, oy + 15);
      ctx.stroke();
    });

    // 146: Aquarium (Tropik Akvaryum)
    this._drawIconTile(146, (ctx, ox, oy) => {
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(ox + 1, oy + 1, 14, 14);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      // Seaweed
      ctx.fillStyle = '#10b981';
      ctx.fillRect(ox + 3, oy + 8, 2, 6);
      ctx.fillRect(ox + 4, oy + 5, 1, 3);
      // Tropical clownfish (orange with white stripes)
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ox + 7, oy + 6, 5, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 9, oy + 6, 1, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 11, oy + 7, 1, 1);
      // Bubbles
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 12, oy + 3, 1, 1);
      ctx.fillRect(ox + 11, oy + 4, 1, 1);
      ctx.strokeStyle = '#0284c7';
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
    });

    // 147: Luxury Fireplace (Lüks Şömine)
    this._drawNoiseTile(147, ['#78350f', '#9a3412', '#451a03'], (ctx, ox, oy) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 3, oy + 6, 10, 10);
      // Fire logs
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox + 4, oy + 13, 8, 2);
      // Flickering yellow-orange fire
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(ox + 5, oy + 9, 6, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 8, 4, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
      ctx.strokeStyle = '#292524';
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
    });

    // 148: Grand Piano (Kuyruklu Piyano)
    this._drawIconTile(148, (ctx, ox, oy) => {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(ox + 1, oy + 2, 14, 12);
      // Gold hinge and rim
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 2, oy + 2, 12, 1);
      // Piano keys row
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 2, oy + 10, 12, 3);
      // Black keys
      ctx.fillStyle = '#020617';
      ctx.fillRect(ox + 3, oy + 10, 1, 2);
      ctx.fillRect(ox + 5, oy + 10, 1, 2);
      ctx.fillRect(ox + 7, oy + 10, 1, 2);
      ctx.fillRect(ox + 9, oy + 10, 1, 2);
      ctx.fillRect(ox + 11, oy + 10, 1, 2);
      // Gold music stand
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 6, oy + 5, 4, 3);
    });

    // 149: Billiards Table (Bilardo Masası)
    this._drawIconTile(149, (ctx, ox, oy) => {
      // Mahogany wooden rim
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 1, oy + 2, 14, 12);
      // Emerald green felt
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 3, oy + 4, 10, 8);
      // Pockets
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 2, oy + 3, 2, 2);
      ctx.fillRect(ox + 12, oy + 3, 2, 2);
      ctx.fillRect(ox + 2, oy + 11, 2, 2);
      ctx.fillRect(ox + 12, oy + 11, 2, 2);
      ctx.fillRect(ox + 7, oy + 3, 2, 1);
      ctx.fillRect(ox + 7, oy + 12, 2, 1);
      // Billiard balls
      ctx.fillStyle = '#ffffff'; // cue ball
      ctx.fillRect(ox + 5, oy + 7, 2, 2);
      ctx.fillStyle = '#ef4444'; // red ball
      ctx.fillRect(ox + 9, oy + 6, 2, 2);
      ctx.fillStyle = '#eab308'; // yellow ball
      ctx.fillRect(ox + 10, oy + 8, 2, 2);
    });

    // 150: Cinema Screen (Dev Sinema Ekranı)
    this._drawIconTile(150, (ctx, ox, oy) => {
      ctx.fillStyle = '#020617';
      ctx.fillRect(ox, oy + 1, 16, 14);
      // Curved ultra-wide screen panel with vibrant sci-fi/game view
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 1, oy + 2, 14, 12);
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(ox + 2, oy + 3, 12, 10);
      // Mountains & stars
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 3, oy + 8, 4, 4);
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(ox + 6, oy + 7, 5, 5);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 10, oy + 9, 3, 3);
      // Golden stars
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 4, oy + 4, 1, 1);
      ctx.fillRect(ox + 8, oy + 5, 1, 1);
      ctx.fillRect(ox + 12, oy + 4, 1, 1);
    });

    // 151: Royal Bed (Kraliyet Yatağı)
    this._drawIconTile(151, (ctx, ox, oy) => {
      // Golden headboard
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 2, oy + 1, 12, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 2, 10, 3);
      // Royal red velvet quilt
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(ox + 2, oy + 6, 12, 8);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 3, oy + 7, 10, 6);
      // Gold embroidered crown icon in quilt center
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 6, oy + 9, 4, 2);
      ctx.fillRect(ox + 7, oy + 8, 2, 1);
      // Satin pillows
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 3, oy + 4, 4, 3);
      ctx.fillRect(ox + 9, oy + 4, 4, 3);
    });

    // 152: Diamond Chest (Baboş'un Kilitli Elmas Sandığı)
    this._drawNoiseTile(152, ['#06b6d4', '#0891b2', '#0e7490', '#22d3ee'], (ctx, ox, oy) => {
      // Diamond crystal casing with polished gold corner brackets
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      ctx.fillStyle = '#155e75';
      ctx.fillRect(ox + 1, oy + 5, 14, 1);
      // Golden lock plate
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 6, 6, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + 7, oy + 8, 2, 2);
      // Diamond sparkles
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(ox + 3, oy + 2, 2, 2);
      ctx.fillRect(ox + 11, oy + 11, 2, 2);
    });

    // 153: Observation Telescope (Gözlem Teleskobu)
    this._drawIconTile(153, (ctx, ox, oy) => {
      // Steel tripod legs
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ox + 8, oy + 9);
      ctx.lineTo(ox + 3, oy + 15);
      ctx.moveTo(ox + 8, oy + 9);
      ctx.lineTo(ox + 13, oy + 15);
      ctx.moveTo(ox + 8, oy + 9);
      ctx.lineTo(ox + 8, oy + 15);
      ctx.stroke();
      // Brass telescope tube angled up
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 4, oy + 6, 8, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 5, 8, 4);
      // Glass objective lens
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 12, oy + 4, 2, 5);
      // Eyepiece
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 3, oy + 8, 2, 2);
    });

    // 154: Sun Bed (Havuz Başı Şezlong)
    this._drawIconTile(154, (ctx, ox, oy) => {
      // Teak wood frame
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 9, 12, 3);
      ctx.fillRect(ox + 3, oy + 12, 2, 3);
      ctx.fillRect(ox + 11, oy + 12, 2, 3);
      // Reclined backrest
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 2, oy + 5, 4, 5);
      // Blue & white striped mattress
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 2, oy + 4, 12, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 4, oy + 4, 2, 3);
      ctx.fillRect(ox + 8, oy + 4, 2, 3);
    });

    // 155: Garden Lantern (Işıklı Bahçe Feneri)
    this._drawIconTile(155, (ctx, ox, oy) => {
      // Dark sleek post
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 7, oy + 8, 2, 7);
      ctx.fillRect(ox + 5, oy + 14, 6, 2);
      // Warm glowing lantern head
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 4, oy + 2, 8, 2);
      ctx.fillRect(ox + 4, oy + 7, 8, 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 5, oy + 3, 6, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 4, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 7, oy + 4, 2, 2);
    });

    // 156: Golden Nest (Cici Kuş Altın Yuvası)
    this._drawIconTile(156, (ctx, ox, oy) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 2, oy + 9, 12, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 1, oy + 7, 14, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 3, oy + 6, 10, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 5, oy + 7, 6, 2);
      // Warm straw highlight
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 4, oy + 11, 2, 2);
      ctx.fillRect(ox + 10, oy + 11, 2, 2);
    });

    // 157: Dragon Shield (Ejderha Kalkanı)
    this._drawIconTile(157, (ctx, ox, oy) => {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 2, oy + 2, 12, 9);
      ctx.fillRect(ox + 4, oy + 11, 8, 2);
      ctx.fillRect(ox + 6, oy + 13, 4, 2);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(ox + 3, oy + 3, 10, 8);
      ctx.fillRect(ox + 5, oy + 11, 6, 2);
      // Dragon emblem core
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(ox + 6, oy + 5, 4, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 4, 2, 6);
    });

    // 158: Ice Bow (Buz Oku)
    this._drawIconTile(158, (ctx, ox, oy) => {
      // Bow limbs
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 3, oy + 2, 3, 3);
      ctx.fillRect(ox + 2, oy + 5, 2, 6);
      ctx.fillRect(ox + 3, oy + 11, 3, 3);
      // String
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 6, oy + 3, 1, 10);
      // Ice arrow shaft & glowing tip
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 5, oy + 7, 7, 2);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(ox + 11, oy + 6, 3, 4);
      ctx.fillRect(ox + 14, oy + 7, 1, 2);
    });

    // 159: Lightning Staff (Yıldırım Asası)
    this._drawIconTile(159, (ctx, ox, oy) => {
      // Handle shaft
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 4, oy + 10, 2, 5);
      ctx.fillRect(ox + 6, oy + 8, 2, 3);
      // Golden lightning prongs & electric orb
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 8, oy + 4, 4, 4);
      ctx.fillRect(ox + 10, oy + 2, 3, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 9, oy + 5, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 12, oy + 2, 2, 2);
      ctx.fillRect(ox + 7, oy + 3, 2, 2);
    });

    // 160: Golden Lockpick Key (Altın Maymuncuk Anahtarı)
    this._drawIconTile(160, (ctx, ox, oy) => {
      // Key ring head
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 2, oy + 5, 5, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 6, 3, 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 4, oy + 7, 1, 2);
      // Key shaft & teeth
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 7, oy + 7, 7, 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 10, oy + 9, 2, 3);
      ctx.fillRect(ox + 13, oy + 9, 1, 2);
    });

    // 161: Mermaid Necklace (Sihirli Deniz Kızı Kolyesi - image_3.png)
    this._drawIconTile(161, (ctx, ox, oy) => {
      // Cyan/gold choker chain
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox + 8, oy + 6, 5, Math.PI * 0.1, Math.PI * 0.9, false);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ox + 8, oy + 6, 4.5, Math.PI * 0.2, Math.PI * 0.8, false);
      ctx.stroke();
      // Glowing turquoise gem pendant
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(ox + 6, oy + 8, 4, 4);
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(ox + 5, oy + 9, 6, 3);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(ox + 6, oy + 9, 4, 3);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(ox + 7, oy + 8, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 7, oy + 9, 1, 1);
      // Pendant bottom teardrop
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 7, oy + 12, 2, 2);
      ctx.fillRect(ox + 7.5, oy + 14, 1, 1);
    });

    // 162: Ocean Pearl (İnci - image_3.png)
    this._drawIconTile(162, (ctx, ox, oy) => {
      // Glowing iridescent teal pearl
      ctx.fillStyle = '#065f46';
      ctx.beginPath();
      ctx.arc(ox + 8, oy + 8, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(ox + 8, oy + 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(ox + 7.5, oy + 7.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(ox + 7, oy + 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(ox + 6, oy + 6, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 6, oy + 6, 1, 1);
    });

    // 163: Sea Shell (Deniz Kabuğu - image_3.png)
    this._drawIconTile(163, (ctx, ox, oy) => {
      // Nautilus ribbed spiral shell
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(ox + 8, oy + 9, 6, Math.PI, Math.PI * 2);
      ctx.lineTo(ox + 8, oy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(ox + 3, oy + 7, 10, 5);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(ox + 4, oy + 6, 8, 4);
      // Cream ribs
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox + 4, oy + 7, 1, 5);
      ctx.fillRect(ox + 6, oy + 6, 1, 6);
      ctx.fillRect(ox + 8, oy + 6, 1, 6);
      ctx.fillRect(ox + 10, oy + 7, 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 5, oy + 12, 6, 2);
    });

    // 164: Prismarine Shard (Prizmarin Kristali - image_3.png)
    this._drawIconTile(164, (ctx, ox, oy) => {
      ctx.fillStyle = '#0e7490';
      ctx.beginPath();
      ctx.moveTo(ox + 8, oy + 2);
      ctx.lineTo(ox + 14, oy + 9);
      ctx.lineTo(ox + 8, oy + 15);
      ctx.lineTo(ox + 2, oy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(ox + 4, oy + 5, 8, 7);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 6, oy + 4, 4, 6);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(ox + 7, oy + 4, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 8, oy + 5, 1, 1);
    });

    // 165: Prismarine Block (Prizmarin Bloğu)
    this._drawNoiseTile(165, ['#0d9488', '#0f766e', '#115e59', '#14b8a6'], (ctx, ox, oy) => {
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, 7, 7);
      ctx.strokeRect(ox + 8.5, oy + 0.5, 7, 7);
      ctx.strokeRect(ox + 0.5, oy + 8.5, 7, 7);
      ctx.strokeRect(ox + 8.5, oy + 8.5, 7, 7);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(ox + 3, oy + 3, 2, 2);
      ctx.fillRect(ox + 11, oy + 11, 2, 2);
    });

    // 166: Sea Lantern (Deniz Feneri Bloğu - image_3.png)
    this._drawNoiseTile(166, ['#67e8f9', '#a5f3fc', '#cffafe', '#38bdf8'], (ctx, ox, oy) => {
      // Dark prismarine outer frame
      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      // Cross lattice
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(ox + 7, oy + 1, 2, 14);
      ctx.fillRect(ox + 1, oy + 7, 14, 2);
      // Bright glowing crystal core in the 4 quadrants
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 3, oy + 3, 2, 2);
      ctx.fillRect(ox + 11, oy + 3, 2, 2);
      ctx.fillRect(ox + 3, oy + 11, 2, 2);
      ctx.fillRect(ox + 11, oy + 11, 2, 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
    });

    // 167: Water Breathing Potion (Sualtı Nefes İksiri - image_3.png)
    this._drawIconTile(167, (ctx, ox, oy) => {
      // Glass bottle with cork stopper
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 6, oy + 2, 4, 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 7, oy + 4, 2, 2);
      // Bottle shoulders & body
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 5, oy + 6, 6, 2);
      ctx.fillRect(ox + 3, oy + 8, 10, 6);
      ctx.fillRect(ox + 4, oy + 14, 8, 1);
      // Cyan potion fluid
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 4, oy + 9, 8, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 8, 8, 3);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(ox + 5, oy + 10, 2, 2);
      // Sparkle bubble
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 8, oy + 9, 2, 2);
    });

    // 168: Seagrass (Deniz Yosunu - image_3.png)
    this._drawIconTile(168, (ctx, ox, oy) => {
      // Waving tall green ribbon blades
      ctx.fillStyle = '#14532d';
      ctx.fillRect(ox + 4, oy + 4, 2, 12);
      ctx.fillRect(ox + 10, oy + 2, 2, 14);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(ox + 3, oy + 6, 2, 10);
      ctx.fillRect(ox + 9, oy + 4, 2, 12);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 4, oy + 8, 1, 7);
      ctx.fillRect(ox + 10, oy + 5, 1, 9);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(ox + 3, oy + 7, 1, 3);
      ctx.fillRect(ox + 9, oy + 3, 1, 4);
    });

    // 169: Red Coral (Kırmızı Mercan - image_3.png)
    this._drawNoiseTile(169, ['#ef4444', '#dc2626', '#b91c1c', '#f87171'], (ctx, ox, oy) => {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(ox + 3, oy + 3, 2, 2);
      ctx.fillRect(ox + 10, oy + 4, 3, 2);
      ctx.fillRect(ox + 5, oy + 9, 2, 3);
      ctx.fillRect(ox + 11, oy + 10, 2, 2);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(ox + 2, oy + 2, 1, 1);
      ctx.fillRect(ox + 9, oy + 3, 1, 1);
    });

    // 170: Purple Coral (Mor Mercan - image_3.png)
    this._drawNoiseTile(170, ['#9333ea', '#7e22ce', '#a855f7', '#6b21a8'], (ctx, ox, oy) => {
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(ox + 4, oy + 3, 2, 2);
      ctx.fillRect(ox + 9, oy + 5, 3, 2);
      ctx.fillRect(ox + 3, oy + 10, 2, 2);
      ctx.fillRect(ox + 10, oy + 11, 2, 2);
      ctx.fillStyle = '#d8b4fe';
      ctx.fillRect(ox + 3, oy + 2, 1, 1);
      ctx.fillRect(ox + 8, oy + 4, 1, 1);
    });

    // 171: Yellow Coral (Sarı Mercan - image_3.png)
    this._drawNoiseTile(171, ['#eab308', '#ca8a04', '#facc15', '#a16207'], (ctx, ox, oy) => {
      ctx.fillStyle = '#713f12';
      ctx.fillRect(ox + 3, oy + 4, 2, 2);
      ctx.fillRect(ox + 10, oy + 3, 2, 2);
      ctx.fillRect(ox + 5, oy + 10, 3, 2);
      ctx.fillRect(ox + 11, oy + 9, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 2, oy + 3, 1, 1);
      ctx.fillRect(ox + 9, oy + 2, 1, 1);
    });

    // 172..174: Pink, Purple, Gold Mermaid Necklaces (Mermod)
    const necklaceColors: Array<[number, string, string, string, string, string]> = [
      [172, '#db2777', '#f472b6', '#be185d', '#fbcfe8', '#f9a8d4'],
      [173, '#7e22ce', '#c084fc', '#6b21a8', '#e9d5ff', '#d8b4fe'],
      [174, '#ca8a04', '#facc15', '#a16207', '#fef08a', '#fde047'],
    ];
    for (const [tileIdx, chainDark, chainLight, gemDark, gemBright, gemMid] of necklaceColors) {
      this._drawIconTile(tileIdx, (ctx, ox, oy) => {
        ctx.strokeStyle = chainDark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ox + 8, oy + 6, 5.5, Math.PI * 0.15, Math.PI * 0.85, false);
        ctx.stroke();
        ctx.strokeStyle = chainLight;
        ctx.beginPath();
        ctx.arc(ox + 8, oy + 6, 4.5, Math.PI * 0.2, Math.PI * 0.8, false);
        ctx.stroke();
        ctx.fillStyle = gemDark;
        ctx.fillRect(ox + 6, oy + 8, 4, 4);
        ctx.fillStyle = gemMid;
        ctx.fillRect(ox + 5, oy + 9, 6, 3);
        ctx.fillStyle = gemBright;
        ctx.fillRect(ox + 7, oy + 8, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox + 7, oy + 9, 1, 1);
        ctx.fillStyle = chainLight;
        ctx.fillRect(ox + 7, oy + 12, 2, 2);
      });
    }

    // 175: Sihirli Prenses Asası (Magic Princess Wand)
    this._drawIconTile(175, (ctx, ox, oy) => {
      // Gold scepter shaft
      ctx.fillStyle = '#ca8a04';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(ox + 3 + i, oy + 12 - i, 2, 2);
      }
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(ox + 3 + i, oy + 12 - i, 1, 1);
      }
      // Star / crystal head
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(ox + 9, oy + 2, 5, 5);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 10, oy + 1, 3, 7);
      ctx.fillRect(ox + 8, oy + 3, 7, 3);
      ctx.fillStyle = '#fdf2f8';
      ctx.fillRect(ox + 10, oy + 3, 3, 3);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 11, oy + 4, 1, 1);
      // Floating sparkles
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 6, oy + 2, 1, 1);
      ctx.fillRect(ox + 14, oy + 7, 1, 1);
    });

    // 176: Blue Fairytale Roof Tile (Mavi Kiremit Çatı)
    this._drawNoiseTile(176, ['#0284c7', '#0ea5e9', '#0369a1', '#2563eb'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#075985';
      for (let y = 3; y < s; y += 4) {
        ctx.fillRect(ox, oy + y, s, 1);
      }
      ctx.fillStyle = '#38bdf8';
      for (let y = 1; y < s; y += 4) {
        const offset = (Math.floor(y / 4) % 2) * 3;
        for (let x = offset; x < s; x += 6) {
          ctx.fillRect(ox + x, oy + y, 3, 1);
        }
      }
      ctx.fillStyle = '#0c4a6e';
      for (let y = 0; y < s; y += 4) {
        const div = (Math.floor(y / 4) % 2) * 4 + 3;
        ctx.fillRect(ox + div, oy + y, 1, 3);
        ctx.fillRect(ox + ((div + 8) % s), oy + y, 1, 3);
      }
    });

    // 177: Shell Mosaic Plaza Tile (Deniz Kabuğu Mozaik Taşı)
    this._drawNoiseTile(177, ['#f8fafc', '#f1f5f9', '#e2e8f0', '#fef3c7'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      // Colorful embedded sea shells & pearl flecks
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(ox + 3, oy + 3, 3, 2);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(ox + 4, oy + 2, 1, 1);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ox + 10, oy + 4, 3, 2);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(ox + 11, oy + 3, 1, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 10, 3, 2);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ox + 11, oy + 11, 2, 2);
    });

    // 178: Ship Sail Cloth (Yelken Bezi)
    this._drawNoiseTile(178, ['#fefce8', '#fef9c3', '#f8fafc', '#fef3c7'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 7, oy, 1, s);
      ctx.fillRect(ox, oy + 7, s, 1);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 15, oy, 1, s);
      ctx.fillRect(ox, oy + 15, s, 1);
    });

    // 179: Gold Block / Golden Dome Tile (Altın Blok / Kubbe Taşı)
    this._drawNoiseTile(179, ['#facc15', '#eab308', '#ca8a04', '#fef08a'], (ctx, ox, oy, s) => {
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
      // Faceted golden sheen highlights
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(ox + 2, oy + 2, s - 4, 1);
      ctx.fillRect(ox + 2, oy + 2, 1, s - 4);
      ctx.fillStyle = '#854d0e';
      ctx.fillRect(ox + 2, oy + s - 3, s - 4, 1);
      ctx.fillRect(ox + s - 3, oy + 2, 1, s - 4);
      // Center jewel highlight
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
    });

    // 180: Purple Crystal (Parlayan Mor Kristal)
    this._drawNoiseTile(180, ['#7e22ce', '#9333ea', '#a855f7', '#c084fc'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#e9d5ff';
      ctx.fillRect(ox + 4, oy + 2, 2, 12);
      ctx.fillRect(ox + 10, oy + 3, 2, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 4, oy + 3, 1, 4);
      ctx.fillRect(ox + 10, oy + 4, 1, 3);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(ox + 1, oy + 14, 14, 2);
      ctx.fillStyle = '#f3e8ff';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
    });

    // 181: Blue Crystal (Parlayan Mavi Kristal)
    this._drawNoiseTile(181, ['#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc'], (ctx, ox, oy, s) => {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 5, oy + 2, 2, 12);
      ctx.fillRect(ox + 11, oy + 4, 2, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 5, oy + 3, 1, 4);
      ctx.fillRect(ox + 11, oy + 5, 1, 3);
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(ox + 1, oy + 14, 14, 2);
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(ox + 8, oy + 7, 2, 2);
    });

    // 182: Ruby Ore (Yakut Cevheri)
    this._drawNoiseTile(182, ['#475569', '#334155', '#1e293b', '#64748b'], (ctx, ox, oy) => {
      // Vivid crimson ruby veins
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ox + 3, oy + 3, 3, 3);
      ctx.fillRect(ox + 9, oy + 4, 4, 3);
      ctx.fillRect(ox + 4, oy + 10, 4, 3);
      ctx.fillRect(ox + 11, oy + 10, 3, 3);
      // Ruby shine & depth
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 4, oy + 4, 2, 1);
      ctx.fillRect(ox + 10, oy + 5, 2, 1);
      ctx.fillRect(ox + 5, oy + 11, 2, 1);
      ctx.fillStyle = '#ffe4e6';
      ctx.fillRect(ox + 4, oy + 3, 1, 1);
      ctx.fillRect(ox + 10, oy + 4, 1, 1);
      ctx.fillRect(ox + 5, oy + 10, 1, 1);
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(ox + 3, oy + 5, 3, 1);
      ctx.fillRect(ox + 9, oy + 6, 4, 1);
      ctx.fillRect(ox + 4, oy + 12, 4, 1);
    });

    // 183: Ruby Gemstone Item (İşlenmiş Yakut Mücevheri)
    this._drawNoiseTile(183, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.fillStyle = '#be123c';
      ctx.fillRect(ox + 4, oy + 3, 8, 3);
      ctx.fillRect(ox + 3, oy + 6, 10, 4);
      ctx.fillRect(ox + 5, oy + 10, 6, 3);
      ctx.fillRect(ox + 7, oy + 13, 2, 1);
      // Highlights
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(ox + 5, oy + 4, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 6, oy + 4, 1, 1);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ox + 4, oy + 7, 7, 2);
    });

    // 184: Rail Track (Maden Rayı)
    this._drawNoiseTile(184, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy, s) => {
      // Wooden crossties
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 1, oy + 2, s - 2, 2);
      ctx.fillRect(ox + 1, oy + 7, s - 2, 2);
      ctx.fillRect(ox + 1, oy + 12, s - 2, 2);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 2, oy + 2, s - 4, 1);
      ctx.fillRect(ox + 2, oy + 7, s - 4, 1);
      ctx.fillRect(ox + 2, oy + 12, s - 4, 1);
      // Twin iron metallic rails
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 3, oy, 2, s);
      ctx.fillRect(ox + 11, oy, 2, s);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 3, oy, 1, s);
      ctx.fillRect(ox + 11, oy, 1, s);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 3, oy + 3, 1, 1);
      ctx.fillRect(ox + 11, oy + 8, 1, 1);
    });

    // 185: Minecart Item (Maden Vagonu)
    this._drawNoiseTile(185, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      // Iron tub body
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ox + 2, oy + 5, 12, 7);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 3, oy + 6, 10, 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 2, oy + 5, 12, 1);
      ctx.fillRect(ox + 2, oy + 5, 1, 7);
      ctx.fillRect(ox + 13, oy + 5, 1, 7);
      // Wheels
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 3, oy + 12, 3, 3);
      ctx.fillRect(ox + 10, oy + 12, 3, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 4, oy + 13, 1, 1);
      ctx.fillRect(ox + 11, oy + 13, 1, 1);
    });

    // Tile 186: Papatya (Daisy)
    this._drawNoiseTile(186, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      // Stem & leaves
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 7, oy + 7, 2, 9);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 5, oy + 11, 2, 2);
      ctx.fillRect(ox + 9, oy + 10, 2, 2);
      ctx.fillRect(ox + 4, oy + 12, 2, 1);
      ctx.fillRect(ox + 10, oy + 11, 2, 1);
      // White petals
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 6, oy + 2, 4, 2);
      ctx.fillRect(ox + 6, oy + 7, 4, 2);
      ctx.fillRect(ox + 4, oy + 4, 2, 3);
      ctx.fillRect(ox + 10, oy + 4, 2, 3);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 5, oy + 3, 1, 1);
      ctx.fillRect(ox + 10, oy + 3, 1, 1);
      ctx.fillRect(ox + 5, oy + 7, 1, 1);
      ctx.fillRect(ox + 10, oy + 7, 1, 1);
      // Sunny center
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 4, 4, 3);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 7, oy + 5, 2, 1);
    });

    // Tile 187: Kırmızı Lale (Red Tulip)
    this._drawNoiseTile(187, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 7, oy + 8, 2, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 5, oy + 10, 2, 5);
      ctx.fillRect(ox + 9, oy + 11, 2, 4);
      // Cupped tulip bloom
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 5, oy + 3, 6, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 6, oy + 4, 4, 4);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(ox + 5, oy + 2, 2, 2);
      ctx.fillRect(ox + 9, oy + 2, 2, 2);
      ctx.fillRect(ox + 7, oy + 2, 2, 1);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(ox + 6, oy + 4, 1, 2);
    });

    // Tile 188: Sarı Lale (Yellow Tulip)
    this._drawNoiseTile(188, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 7, oy + 8, 2, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 5, oy + 10, 2, 5);
      ctx.fillRect(ox + 9, oy + 11, 2, 4);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 5, oy + 3, 6, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 4, 4, 4);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 5, oy + 2, 2, 2);
      ctx.fillRect(ox + 9, oy + 2, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 4, 1, 2);
    });

    // Tile 189: Kırmızı Gül (Rose)
    this._drawNoiseTile(189, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = '#166534';
      ctx.fillRect(ox + 7, oy + 7, 2, 9);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 4, oy + 10, 3, 2);
      ctx.fillRect(ox + 9, oy + 12, 3, 2);
      // Rose bloom
      ctx.fillStyle = '#be123c';
      ctx.fillRect(ox + 4, oy + 2, 8, 6);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ox + 5, oy + 3, 6, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(ox + 6, oy + 3, 2, 2);
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(ox + 7, oy + 4, 2, 2);
    });

    // Tile 190: Ayçiçeği (Sunflower)
    this._drawNoiseTile(190, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 7, oy + 8, 2, 8);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 4, oy + 11, 3, 2);
      ctx.fillRect(ox + 9, oy + 12, 3, 2);
      // Radiant yellow petals
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 1, 8, 8);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 3, oy + 3, 10, 4);
      ctx.fillRect(ox + 6, oy + 0, 4, 10);
      // Dark brown seed center
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 6, oy + 3, 4, 4);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ox + 7, oy + 4, 2, 2);
    });

    // Tile 191: Mor Lavanta (Purple Lavender)
    this._drawNoiseTile(191, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      ctx.fillStyle = '#166534';
      ctx.fillRect(ox + 5, oy + 8, 1, 8);
      ctx.fillRect(ox + 8, oy + 7, 1, 9);
      ctx.fillRect(ox + 10, oy + 9, 1, 7);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 4, oy + 12, 8, 2);
      // Lavender flower spikes
      const spikes: Array<[number, number, string]> = [
        [5, 3, '#a855f7'], [5, 5, '#9333ea'], [5, 7, '#c084fc'],
        [8, 1, '#c084fc'], [8, 3, '#a855f7'], [8, 5, '#7e22ce'], [8, 6, '#a855f7'],
        [10, 4, '#c084fc'], [10, 6, '#9333ea'], [10, 8, '#a855f7'],
      ];
      for (const [sx, sy, col] of spikes) {
        ctx.fillStyle = col;
        ctx.fillRect(ox + sx, oy + sy, 2, 2);
      }
    });

    // Tile 192: Çan Çiçeği (Bellflower)
    this._drawNoiseTile(192, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      // Curved green stem
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 7, oy + 5, 2, 11);
      ctx.fillRect(ox + 6, oy + 3, 2, 3);
      ctx.fillRect(ox + 9, oy + 6, 2, 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 4, oy + 12, 3, 2);
      // Hanging bell blossoms
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(ox + 3, oy + 4, 4, 4);
      ctx.fillRect(ox + 9, oy + 7, 4, 4);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(ox + 4, oy + 5, 2, 2);
      ctx.fillRect(ox + 10, oy + 8, 2, 2);
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(ox + 4, oy + 8, 2, 1);
      ctx.fillRect(ox + 10, oy + 11, 2, 1);
    });

    // Tile 193: Çiçek Vazosu Preview Icon (Ceramic Vase)
    this._drawNoiseTile(193, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
      ctx.clearRect(ox, oy, 16, 16);
      // Rim
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 5, oy + 4, 6, 2);
      // Neck
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 6, oy + 6, 4, 2);
      // Belly
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 4, oy + 8, 8, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 10, oy + 8, 2, 5);
      // Decorative blue band
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 10, 8, 1);
      // Base
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 5, oy + 13, 6, 2);
    });

    // Tile 194: Glazed Ceramic Surface Tile (for 3D vase sub-boxes)
    this._drawNoiseTile(194, ['#f1f5f9', '#e2e8f0', '#f8fafc', '#cbd5e1'], (ctx, ox, oy) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(ox, oy, 16, 16);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox, oy, 16, 2);
      ctx.fillRect(ox, oy + 13, 16, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox, oy + 6, 16, 2);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ox + 2, oy + 8, 3, 1);
      ctx.fillRect(ox + 7, oy + 8, 3, 1);
      ctx.fillRect(ox + 12, oy + 8, 3, 1);
    });

    // Helper for crisp food item icons on transparent background
    const drawFoodTile = (tileIdx: number, fn: (ctx: CanvasRenderingContext2D, ox: number, oy: number) => void) => {
      this._drawNoiseTile(tileIdx, ['#00000000', '#00000000', '#00000000', '#00000000'], (ctx, ox, oy) => {
        ctx.clearRect(ox, oy, 16, 16);
        fn(ctx, ox, oy);
      });
    };

    // Tile 195: Peynirli Pizza
    drawFoodTile(195, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 1, oy + 4, 14, 8);
      ctx.fillRect(ox + 4, oy + 1, 8, 14);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy + 5, 3, 3);
      ctx.fillRect(ox + 9, oy + 4, 3, 3);
      ctx.fillRect(ox + 6, oy + 9, 4, 3);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 7, oy + 2, 1, 12);
      ctx.fillRect(ox + 2, oy + 7, 12, 1);
    });

    // Tile 196: Sucuklu Pizza
    drawFoodTile(196, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 1, oy + 4, 14, 8);
      ctx.fillRect(ox + 4, oy + 1, 8, 14);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 4, oy + 4, 3, 3);
      ctx.fillRect(ox + 9, oy + 4, 3, 3);
      ctx.fillRect(ox + 4, oy + 9, 3, 3);
      ctx.fillRect(ox + 9, oy + 9, 3, 3);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(ox + 5, oy + 5, 1, 1);
      ctx.fillRect(ox + 10, oy + 10, 1, 1);
    });

    // Tile 197: Sebzeli Pizza
    drawFoodTile(197, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 2, oy + 2, 12, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 1, oy + 4, 14, 8);
      ctx.fillRect(ox + 4, oy + 1, 8, 14);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 4, oy + 4, 3, 2);
      ctx.fillRect(ox + 9, oy + 9, 3, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 9, oy + 4, 2, 2);
      ctx.fillRect(ox + 5, oy + 9, 2, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 7, oy + 7, 2, 2);
    });

    // Tile 198: Katlı Hamburger
    drawFoodTile(198, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 2, 10, 3);
      ctx.fillRect(ox + 4, oy + 1, 8, 1);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(ox + 5, oy + 2, 1, 1);
      ctx.fillRect(ox + 9, oy + 2, 1, 1);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 2, oy + 5, 12, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 3, oy + 7, 10, 1);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 2, oy + 8, 12, 3);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 3, oy + 11, 10, 3);
    });

    // Tile 199: Çizburger
    drawFoodTile(199, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 2, 10, 3);
      ctx.fillRect(ox + 4, oy + 1, 8, 1);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 2, oy + 5, 12, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 2, oy + 6, 12, 2);
      ctx.fillRect(ox + 5, oy + 8, 3, 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 2, oy + 8, 12, 3);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 3, oy + 11, 10, 3);
    });

    // Tile 200: Patates Kızartması
    drawFoodTile(200, (ctx, ox, oy) => {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 4, oy + 2, 2, 6);
      ctx.fillRect(ox + 7, oy + 1, 2, 7);
      ctx.fillRect(ox + 10, oy + 3, 2, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 4, 2, 4);
      ctx.fillRect(ox + 9, oy + 2, 2, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 3, oy + 7, 10, 7);
      ctx.fillRect(ox + 4, oy + 14, 8, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 6, oy + 9, 4, 3);
    });

    // Tile 201: Soğan Halkası
    drawFoodTile(201, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      ctx.clearRect(ox + 6, oy + 6, 4, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(ox + 5, oy + 2, 6, 2);
    });

    // Tile 202: Sosisli Sandviç
    drawFoodTile(202, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 2, oy + 5, 12, 6);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 1, oy + 6, 14, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 7, 2, 1);
      ctx.fillRect(ox + 7, oy + 7, 2, 1);
      ctx.fillRect(ox + 11, oy + 7, 2, 1);
    });

    // Tile 203: Spagetti
    drawFoodTile(203, (ctx, ox, oy) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 2, oy + 9, 12, 4);
      ctx.fillRect(ox + 4, oy + 13, 8, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 3, oy + 5, 10, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 5, oy + 4, 6, 3);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ox + 5, oy + 5, 2, 2);
      ctx.fillRect(ox + 9, oy + 5, 2, 2);
    });

    // Tile 204: Sıcak Çorba
    drawFoodTile(204, (ctx, ox, oy) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ox + 2, oy + 7, 12, 6);
      ctx.fillRect(ox + 4, oy + 13, 8, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ox + 3, oy + 7, 10, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 5, oy + 8, 2, 1);
      ctx.fillRect(ox + 9, oy + 8, 2, 1);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 5, oy + 3, 1, 3);
      ctx.fillRect(ox + 10, oy + 2, 1, 4);
    });

    // Tile 205: Katlı Doğum Günü Pastası
    drawFoodTile(205, (ctx, ox, oy) => {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 4, oy + 1, 1, 2);
      ctx.fillRect(ox + 8, oy + 1, 1, 2);
      ctx.fillRect(ox + 11, oy + 1, 1, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 3, 1, 2);
      ctx.fillRect(ox + 8, oy + 3, 1, 2);
      ctx.fillRect(ox + 11, oy + 3, 1, 2);
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(ox + 4, oy + 5, 8, 4);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 2, oy + 9, 12, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 1, oy + 14, 14, 1);
      ctx.fillRect(ox + 4, oy + 5, 8, 1);
      ctx.fillRect(ox + 2, oy + 9, 12, 1);
    });

    // Tile 206: Cupcake
    drawFoodTile(206, (ctx, ox, oy) => {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 7, oy + 2, 2, 2);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 4, oy + 4, 8, 5);
      ctx.fillRect(ox + 5, oy + 3, 6, 1);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 5, oy + 6, 1, 1);
      ctx.fillRect(ox + 10, oy + 5, 1, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 9, 8, 5);
      ctx.fillRect(ox + 5, oy + 14, 6, 1);
    });

    // Tile 207: Makaron
    drawFoodTile(207, (ctx, ox, oy) => {
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ox + 3, oy + 4, 10, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 3, oy + 7, 10, 2);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(ox + 3, oy + 9, 10, 3);
    });

    // Tile 208: Kurabiye
    drawFoodTile(208, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillRect(ox + 2, oy + 5, 12, 6);
      ctx.fillRect(ox + 5, oy + 2, 6, 12);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ox + 5, oy + 5, 2, 2);
      ctx.fillRect(ox + 9, oy + 4, 2, 2);
      ctx.fillRect(ox + 6, oy + 9, 2, 2);
      ctx.fillRect(ox + 10, oy + 9, 2, 2);
    });

    // Tile 209: Çıtır Simit
    drawFoodTile(209, (ctx, ox, oy) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 3, oy + 2, 10, 12);
      ctx.fillRect(ox + 2, oy + 4, 12, 8);
      ctx.clearRect(ox + 5, oy + 5, 6, 6);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(ox + 4, oy + 3, 1, 1);
      ctx.fillRect(ox + 9, oy + 3, 1, 1);
      ctx.fillRect(ox + 3, oy + 8, 1, 1);
      ctx.fillRect(ox + 12, oy + 7, 1, 1);
    });

    // Tile 210: Kruvasan
    drawFoodTile(210, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 4, oy + 4, 8, 6);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(ox + 2, oy + 7, 3, 5);
      ctx.fillRect(ox + 11, oy + 7, 3, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 5, 4, 2);
    });

    // Tile 211: Ballı Pankek
    drawFoodTile(211, (ctx, ox, oy) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 2, oy + 11, 12, 3);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox + 3, oy + 8, 10, 3);
      ctx.fillRect(ox + 3, oy + 5, 10, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 3, 4, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 5, oy + 6, 2, 4);
      ctx.fillRect(ox + 9, oy + 6, 1, 5);
    });

    // Tile 212: Meyveli Waffle
    drawFoodTile(212, (ctx, ox, oy) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(ox + 2, oy + 4, 12, 9);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(ox + 4, oy + 6, 2, 2);
      ctx.fillRect(ox + 8, oy + 6, 2, 2);
      ctx.fillRect(ox + 4, oy + 10, 2, 2);
      ctx.fillRect(ox + 8, oy + 10, 2, 2);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 5, oy + 3, 3, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 8, oy + 4, 3, 3);
    });

    // Tile 213: Külah Dondurma
    drawFoodTile(213, (ctx, ox, oy) => {
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 5, oy + 2, 6, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, oy + 5, 8, 3);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(ox + 5, oy + 8, 6, 3);
      ctx.fillRect(ox + 6, oy + 11, 4, 3);
      ctx.fillRect(ox + 7, oy + 14, 2, 1);
    });

    // Tile 214: Çilekli Milkshake
    drawFoodTile(214, (ctx, ox, oy) => {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 9, oy + 1, 2, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ox + 5, oy + 4, 6, 3);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox + 4, oy + 7, 8, 6);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(ox + 5, oy + 13, 6, 2);
    });

    // Tile 215: Pizza Golden Crust & Wooden Board
    this._drawNoiseTile(215, ['#d97706', '#b45309', '#ca8a04', '#a16207']);

    // Tile 216: Melted Cheese Pizza Top
    this._drawNoiseTile(216, ['#fde047', '#facc15', '#fef08a', '#f59e0b']);

    // Tile 217: Pepperoni/Sucuk Pizza Top
    this._drawNoiseTile(217, ['#fde047', '#facc15', '#facc15', '#ef4444'], (ctx, ox, oy) => {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ox + 3, oy + 3, 4, 4);
      ctx.fillRect(ox + 9, oy + 9, 4, 4);
      ctx.fillRect(ox + 10, oy + 3, 3, 3);
    });

    // Tile 218: Veggie Pizza Top
    this._drawNoiseTile(218, ['#fef08a', '#fde047', '#fef08a', '#facc15'], (ctx, ox, oy) => {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 3, oy + 3, 3, 2);
      ctx.fillRect(ox + 9, oy + 10, 3, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + 10, oy + 4, 2, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ox + 4, oy + 10, 2, 2);
    });

    // Tile 219: Birthday Cake Strawberry Frosting & Rainbow Sprinkles
    this._drawNoiseTile(219, ['#f472b6', '#f9a8d4', '#ec4899', '#fbcfe8'], (ctx, ox, oy) => {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 3, oy + 4, 2, 1);
      ctx.fillRect(ox + 10, oy + 11, 2, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 9, oy + 3, 2, 1);
      ctx.fillRect(ox + 4, oy + 12, 2, 1);
    });

    // Tile 220: Birthday Cake Vanilla Sponge & Cream
    this._drawNoiseTile(220, ['#fef3c7', '#fde68a', '#f8fafc', '#fef9c3']);

    // Tile 221: Birthday Candle Striped Body
    this._drawNoiseTile(221, ['#38bdf8', '#f8fafc', '#60a5fa', '#e0f2fe']);

    // Tile 222: Lit Candle Flame Glow
    this._drawNoiseTile(222, ['#fef08a', '#facc15', '#fb923c', '#fde047']);

    // Tile 223: Blown-Out Candle Wick
    this._drawNoiseTile(223, ['#475569', '#334155', '#64748b', '#94a3b8']);
  }

  getTilePreviewUrl(tileIdx: number): string {
    const cached = this.tilePreviewCache.get(tileIdx);
    if (cached) return cached;

    const { ox, oy } = this._tileOrigin(tileIdx);
    const c = document.createElement('canvas');
    c.width = this.tileSize;
    c.height = this.tileSize;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(this.canvas, ox, oy, this.tileSize, this.tileSize, 0, 0, this.tileSize, this.tileSize);
    const url = c.toDataURL();
    this.tilePreviewCache.set(tileIdx, url);
    return url;
  }

  private _generateCrackTextures(): THREE.CanvasTexture[] {
    const stages = 10;
    const textures: THREE.CanvasTexture[] = [];
    const branches: Array<Array<[number, number]>> = [
      [[8, 8], [7, 7], [6, 7], [5, 6], [4, 5], [3, 5], [2, 4], [1, 3]],
      [[8, 8], [9, 7], [10, 6], [11, 6], [12, 5], [13, 4], [14, 3], [15, 2]],
      [[8, 8], [8, 9], [9, 10], [9, 11], [10, 12], [11, 13], [11, 14], [12, 15]],
      [[8, 8], [7, 9], [6, 10], [5, 11], [4, 12], [3, 13], [2, 14], [1, 15]],
      [[8, 8], [8, 6], [8, 5], [7, 4], [7, 3], [6, 2], [6, 1], [5, 0]],
      [[8, 8], [10, 8], [11, 9], [12, 9], [13, 10], [14, 10], [15, 11]],
      [[8, 8], [6, 8], [5, 8], [4, 9], [3, 9], [2, 10], [1, 10], [0, 11]],
      [[5, 6], [5, 4], [4, 3], [4, 1], [3, 0]],
      [[10, 6], [11, 4], [12, 3], [12, 1], [13, 0]],
      [[6, 10], [5, 12], [4, 14], [4, 15]],
      [[10, 12], [12, 12], [13, 13], [15, 14]],
    ];

    for (let s = 0; s < stages; s++) {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext('2d')!;
      const progress = (s + 1) / stages;
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.06 + progress * 0.22).toFixed(2)})`;
      ctx.fillRect(0, 0, 16, 16);

      const activeBranches = Math.ceil(progress * branches.length);
      for (let b = 0; b < activeBranches; b++) {
        const pts = branches[b];
        const maxPts = Math.max(2, Math.ceil(progress * pts.length));
        for (let i = 0; i < Math.min(maxPts, pts.length); i++) {
          const [px, py] = pts[i];
          ctx.fillStyle = 'rgba(10, 10, 14, 0.88)';
          ctx.fillRect(px, py, 1, 1);
          if (s >= 4 && px + 1 < 16) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.fillRect(px + 1, py, 1, 1);
          }
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      textures.push(tex);
    }

    return textures;
  }

  getUVs(tileIdx: number): { u0: number; u1: number; v0: number; v1: number } {
    const col = tileIdx % this.tileCountX;
    const row = Math.floor(tileIdx / this.tileCountX);
    const pad = 0.0015;
    const u0 = col / this.tileCountX + pad;
    const u1 = (col + 1) / this.tileCountX - pad;
    const v1 = 1.0 - row / this.tileCountY - pad;
    const v0 = 1.0 - (row + 1) / this.tileCountY + pad;
    return { u0, u1, v0, v1 };
  }

  dispose(): void {
    this.texture.dispose();
    this.opaqueMaterial.dispose();
    this.cropMaterial.dispose();
    this.glassMaterial.dispose();
    this.waterMaterial.dispose();
    this.crackTextures.forEach((t) => t.dispose());
  }
}
