import * as THREE from 'three';

export type SecretDoorId =
  | 'secret_palace_bookcase'
  | 'secret_hospital_cabinet'
  | 'secret_well_hatch'
  | 'secret_warehouse_locker';

export type SecretInteractKind = 'secret_door' | 'bunker_journal';

export interface SecretInteractTarget {
  kind: SecretInteractKind;
  doorId?: SecretDoorId;
  isOpen?: boolean;
  label: string;
  action: string;
  effectPos: { x: number; y: number; z: number };
}

interface SecretDoorRecord {
  id: SecretDoorId;
  labelClosed: string;
  labelOpen: string;
  actionClosed: string;
  actionOpen: string;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  closedPos: THREE.Vector3;
  slideDelta: THREE.Vector3;
  halfSize: THREE.Vector3;
  isOpen: boolean;
  openT: number;
  isHorizontalFloorHatch?: boolean;
}

export class SecretWorldSystem {
  public readonly root = new THREE.Group();

  private doors: SecretDoorRecord[] = [];
  private hitToDoor = new Map<THREE.Object3D, SecretDoorRecord>();
  private journalMeshes: THREE.Object3D[] = [];
  private floatingCrystals: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; speed: number }> = [];
  private vaultLight!: THREE.PointLight;
  private bunkerLight!: THREE.PointLight;
  private torchLight!: THREE.PointLight;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(private scene: THREE.Scene) {
    this._buildSecretDoors();
    this._buildUndergroundVaultAndBunkerProps();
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

  private _buildSecretDoors(): void {
    const darkWoodMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.58, metalness: 0.08 })
    );
    const oakMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.62, metalness: 0.08 })
    );
    const goldMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 })
    );
    const whiteMedMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 })
    );
    const tealMedMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.15 })
    );
    const crossRedMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
    );
    const ironMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 })
    );
    const carvedStoneMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.05 })
    );
    const runeGlowMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      })
    );

    // 1. PERI SARAYI KÜTÜPHANESİ HAREKETLİ KİTAPLIK (X=10.5, Y=28.0, Z=-125.85)
    // Slides +1.45m along +X to uncover shaft (10, y, -127)
    {
      const g = new THREE.Group();
      const closedPos = new THREE.Vector3(10.5, 28.0, -125.85);
      g.position.copy(closedPos);

      const frame = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.36, 2.85, 0.36)), darkWoodMat);
      frame.position.y = 1.425;
      const crown = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.44, 0.16, 0.42)), goldMat);
      crown.position.y = 2.9;
      g.add(frame, crown);

      const hitMeshes: THREE.Object3D[] = [frame, crown];
      const bookColors = [0xdc2626, 0x2563eb, 0x9333ea, 0xf59e0b, 0xec4899, 0x059669];
      for (let row = 0; row < 4; row++) {
        for (let col = -2; col <= 2; col++) {
          const isSecretTome = row === 2 && col === 1;
          const bMat = isSecretTome
            ? runeGlowMat
            : this._trackMat(
                new THREE.MeshStandardMaterial({
                  color: bookColors[(row * 5 + col + 8) % bookColors.length],
                  roughness: 0.6,
                })
              );
          const book = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.18, 0.44, 0.26)), bMat);
          book.position.set(col * 0.22, 0.42 + row * 0.62, isSecretTome ? 0.14 : 0.08);
          g.add(book);
          hitMeshes.push(book);
        }
      }
      this.root.add(g);

      const rec: SecretDoorRecord = {
        id: 'secret_palace_bookcase',
        labelClosed: 'Gizli Kitaplık · Yana Kaydır',
        labelOpen: 'Gizli Kitaplık · Kapat',
        actionClosed: 'Gizli Kitaplığı Aç',
        actionOpen: 'Gizli Kitaplığı Kapat',
        group: g,
        hitMeshes,
        closedPos,
        slideDelta: new THREE.Vector3(1.45, 0, 0),
        halfSize: new THREE.Vector3(0.68, 1.5, 0.22),
        isOpen: false,
        openT: 0,
      };
      this.doors.push(rec);
      for (const m of hitMeshes) this.hitToDoor.set(m, rec);
    }

    // 2. HASTANE BODRUMU GİZLİ DOLABI (X=10.5, Y=15.0, Z=54.65)
    // Uncovers doorway at (wx=10, wz=54, y=15..16) -> shaft (10, 53)
    {
      const g = new THREE.Group();
      const closedPos = new THREE.Vector3(10.5, 15.0, 54.65);
      g.position.copy(closedPos);

      const body = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.22, 2.25, 0.48)), whiteMedMat);
      body.position.y = 1.125;
      const trim = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.26, 0.14, 0.52)), tealMedMat);
      trim.position.y = 2.28;
      const doorL = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.52, 1.85, 0.08)), tealMedMat);
      doorL.position.set(-0.28, 1.1, 0.24);
      const doorR = doorL.clone();
      doorR.position.x = 0.28;
      const crossV = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.1, 0.34, 0.04)), crossRedMat);
      crossV.position.set(0, 1.55, 0.28);
      const crossH = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.34, 0.1, 0.04)), crossRedMat);
      crossH.position.set(0, 1.55, 0.28);
      const handle = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.08)), goldMat);
      handle.position.set(0.1, 1.05, 0.3);
      g.add(body, trim, doorL, doorR, crossV, crossH, handle);
      this.root.add(g);

      const hitMeshes: THREE.Object3D[] = [body, doorL, doorR, crossV, crossH, handle];
      const rec: SecretDoorRecord = {
        id: 'secret_hospital_cabinet',
        labelClosed: 'Bodrum Ecza Dolabı · Yana Kaydır',
        labelOpen: 'Bodrum Ecza Dolabı · Kapat',
        actionClosed: 'Gizli Dolabı Aç',
        actionOpen: 'Gizli Dolabı Kapat',
        group: g,
        hitMeshes,
        closedPos,
        slideDelta: new THREE.Vector3(1.38, 0, 0),
        halfSize: new THREE.Vector3(0.65, 1.2, 0.28),
        isOpen: false,
        openT: 0,
      };
      this.doors.push(rec);
      for (const m of hitMeshes) this.hitToDoor.set(m, rec);
    }

    // 3. ANA KASABA MEYDANI KUYUSU DİBİ GİZLİ TAŞ KAPAĞI (X=28.5, Y=18.55, Z=23.5)
    // Seals bottom of well shaft (28, y, 23) below water level y=19; slides sideways to open ladder shaft down to y=6!
    {
      const g = new THREE.Group();
      const closedPos = new THREE.Vector3(28.5, 18.55, 23.5);
      g.position.copy(closedPos);

      const slab = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.06, 0.28, 1.06)), carvedStoneMat);
      const ring = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(0.32, 0.05, 8, 18)), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.16;
      const rune = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.11, 0)), runeGlowMat);
      rune.position.y = 0.2;
      g.add(slab, ring, rune);
      this.root.add(g);

      const hitMeshes: THREE.Object3D[] = [slab, ring, rune];
      const rec: SecretDoorRecord = {
        id: 'secret_well_hatch',
        labelClosed: 'Kuyu Dibi Gizli Taş Kapak · Aç',
        labelOpen: 'Kuyu Dibi Gizli Kapak · Kapat',
        actionClosed: 'Kuyu Kapağını Kaydır',
        actionOpen: 'Kuyu Kapağını Kapat',
        group: g,
        hitMeshes,
        closedPos,
        slideDelta: new THREE.Vector3(1.18, 0, 0),
        halfSize: new THREE.Vector3(0.54, 0.2, 0.54),
        isOpen: false,
        openT: 0,
        isHorizontalFloorHatch: true,
      };
      this.doors.push(rec);
      for (const m of hitMeshes) this.hitToDoor.set(m, rec);
    }

    // 4. LİMAN DEPOSU GİZLİ KARGO DOLABI (X=5.5, Y=20.0, Z=175.4)
    // Uncovers doorway at (wx=5, wz=175, y=20..21) -> shaft (5, 176)
    {
      const g = new THREE.Group();
      const closedPos = new THREE.Vector3(5.5, 20.0, 175.35);
      g.position.copy(closedPos);

      const locker = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.24, 2.2, 0.46)), oakMat);
      locker.position.y = 1.1;
      const bandTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.28, 0.14, 0.5)), ironMat);
      bandTop.position.y = 1.95;
      const bandBot = bandTop.clone();
      bandBot.position.y = 0.35;
      const latch = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.16, 0.24, 0.08)), goldMat);
      latch.position.set(0, 1.15, -0.25);
      g.add(locker, bandTop, bandBot, latch);
      this.root.add(g);

      const hitMeshes: THREE.Object3D[] = [locker, bandTop, bandBot, latch];
      const rec: SecretDoorRecord = {
        id: 'secret_warehouse_locker',
        labelClosed: 'Gizli Kargo Dolabı · Yana Kaydır',
        labelOpen: 'Gizli Kargo Dolabı · Kapat',
        actionClosed: 'Gizli Dolabı Aç',
        actionOpen: 'Gizli Dolabı Kapat',
        group: g,
        hitMeshes,
        closedPos,
        slideDelta: new THREE.Vector3(1.38, 0, 0),
        halfSize: new THREE.Vector3(0.66, 1.2, 0.28),
        isOpen: false,
        openT: 0,
      };
      this.doors.push(rec);
      for (const m of hitMeshes) this.hitToDoor.set(m, rec);
    }
  }

  private _buildUndergroundVaultAndBunkerProps(): void {
    const cyanCrystalMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.72,
        roughness: 0.14,
        metalness: 0.3,
        transparent: true,
        opacity: 0.9,
      })
    );
    const magentaCrystalMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xa21caf,
        emissiveIntensity: 0.72,
        roughness: 0.14,
        metalness: 0.3,
        transparent: true,
        opacity: 0.9,
      })
    );
    const goldMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    const oakMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
    );
    const scrollMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.25,
        roughness: 0.5,
      })
    );

    // Floating shimmering crystal shards inside Gizli Hazine Mahzeni (X: 14..26, Y: 6..10, Z: 28..42)
    const crystalSpots: Array<[number, number, number, number]> = [
      [20.0, 8.6, 35.0, 0.55],
      [16.5, 7.8, 31.5, 0.34],
      [23.5, 7.8, 31.5, 0.34],
      [16.5, 7.8, 38.5, 0.34],
      [23.5, 7.8, 38.5, 0.34],
      [20.0, 7.6, 30.2, 0.28],
      [20.0, 7.6, 39.8, 0.28],
    ];
    crystalSpots.forEach(([cx, cy, cz, scale], idx) => {
      const shard = new THREE.Mesh(
        this._trackGeo(new THREE.OctahedronGeometry(scale, 0)),
        idx === 0 ? goldMat : idx % 2 === 0 ? cyanCrystalMat : magentaCrystalMat
      );
      shard.scale.set(0.75, 1.55, 0.75);
      shard.position.set(cx, cy, cz);
      this.root.add(shard);
      this.floatingCrystals.push({
        mesh: shard,
        baseY: cy,
        phase: idx * 1.1,
        speed: 0.9 + (idx % 3) * 0.25,
      });
    });

    // Ancient Underground Bunker (Eski Yeraltı Sığınağı, X: 4..13, Y: 6..9, Z: 30..38)
    // Interactive Ancient Bunker Journal & Map Table at (8.5, 6.0, 34.0)
    const deskGroup = new THREE.Group();
    deskGroup.position.set(8.5, 6.0, 34.0);
    const deskTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.5, 0.12, 0.95)), oakMat);
    deskTop.position.y = 0.82;
    const deskLegs = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.3, 0.78, 0.75)), oakMat);
    deskLegs.position.y = 0.39;
    const scroll = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.72, 0.04, 0.52)), scrollMat);
    scroll.position.set(0, 0.9, 0);
    scroll.rotation.y = 0.14;
    const compass = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12)), goldMat);
    compass.position.set(0.45, 0.91, 0.18);
    deskGroup.add(deskTop, deskLegs, scroll, compass);
    this.root.add(deskGroup);
    this.journalMeshes.push(scroll, compass, deskTop);

    // Warm underground vault & bunker lights (activated only when player is underground!)
    this.vaultLight = new THREE.PointLight(0x7dd3fc, 0, 22, 1.4);
    this.vaultLight.position.set(20.0, 8.8, 35.0);
    this.bunkerLight = new THREE.PointLight(0xfdba74, 0, 16, 1.5);
    this.bunkerLight.position.set(8.5, 8.3, 34.0);
    this.torchLight = new THREE.PointLight(0xffb74d, 0, 15, 1.6);
    this.torchLight.position.set(20.0, 7.8, 20.0);
    this.scene.add(this.vaultLight, this.bunkerLight, this.torchLight);
  }

  public toggleDoor(id: SecretDoorId): boolean {
    const rec = this.doors.find((d) => d.id === id);
    if (!rec) return false;
    rec.isOpen = !rec.isOpen;
    return rec.isOpen;
  }

  private _toTarget(rec: SecretDoorRecord): SecretInteractTarget {
    return {
      kind: 'secret_door',
      doorId: rec.id,
      isOpen: rec.isOpen,
      label: rec.isOpen ? rec.labelOpen : rec.labelClosed,
      action: rec.isOpen ? rec.actionOpen : rec.actionClosed,
      effectPos: {
        x: rec.closedPos.x,
        y: rec.closedPos.y + (rec.isHorizontalFloorHatch ? 0.2 : 1.1),
        z: rec.closedPos.z,
      },
    };
  }

  public raycastInteract(raycaster: THREE.Raycaster, maxDist = 5.5): SecretInteractTarget | null {
    const doorObjs = Array.from(this.hitToDoor.keys());
    const hits = raycaster.intersectObjects([...doorObjs, ...this.journalMeshes], false);
    if (hits.length === 0 || hits[0].distance > maxDist) return null;
    const obj = hits[0].object;
    const door = this.hitToDoor.get(obj);
    if (door) return this._toTarget(door);
    if (this.journalMeshes.includes(obj)) {
      return {
        kind: 'bunker_journal',
        label: 'Eski Yeraltı Sığınağı Günlüğü · Oku',
        action: 'Sığınak Günlüğünü Oku',
        effectPos: { x: 8.5, y: 6.9, z: 34.0 },
      };
    }
    return null;
  }

  public findNearestInteract(pos: THREE.Vector3): SecretInteractTarget | null {
    let best: SecretInteractTarget | null = null;
    let bestDist = 3.2;

    for (const rec of this.doors) {
      const targetY = rec.isHorizontalFloorHatch ? rec.closedPos.y : rec.closedPos.y + 0.5;
      if (Math.abs(pos.y - targetY) > 2.4) continue;
      const d = Math.hypot(pos.x - rec.closedPos.x, pos.z - rec.closedPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = this._toTarget(rec);
      }
    }

    if (Math.abs(pos.y - 6.0) < 2.2) {
      const jd = Math.hypot(pos.x - 8.5, pos.z - 34.0);
      if (jd < bestDist) {
        best = {
          kind: 'bunker_journal',
          label: 'Eski Yeraltı Sığınağı Günlüğü · Oku',
          action: 'Sığınak Günlüğünü Oku',
          effectPos: { x: 8.5, y: 6.9, z: 34.0 },
        };
      }
    }

    return best;
  }

  /**
   * Solid blocking for closed secret doors and well hatch so players must slide them open first.
   */
  public resolvePlayerCollision(pos: THREE.Vector3, radius: number, velY?: { y: number }): void {
    for (const rec of this.doors) {
      if (rec.openT > 0.65) continue;

      if (rec.isHorizontalFloorHatch) {
        const dx = Math.abs(pos.x - rec.closedPos.x);
        const dz = Math.abs(pos.z - rec.closedPos.z);
        if (dx < rec.halfSize.x + radius && dz < rec.halfSize.z + radius) {
          const hatchTop = rec.closedPos.y + 0.16;
          if (pos.y < hatchTop && pos.y >= rec.closedPos.y - 0.8) {
            pos.y = hatchTop;
            if (velY && velY.y < 0) velY.y = 0;
          }
        }
        continue;
      }

      if (pos.y + 1.7 < rec.closedPos.y || pos.y > rec.closedPos.y + rec.halfSize.y * 2) {
        continue;
      }
      const dx = pos.x - rec.closedPos.x;
      const dz = pos.z - rec.closedPos.z;
      const gapX = rec.halfSize.x + radius;
      const gapZ = rec.halfSize.z + radius;
      if (Math.abs(dx) < gapX && Math.abs(dz) < gapZ) {
        if (gapZ - Math.abs(dz) <= gapX - Math.abs(dx)) {
          pos.z = rec.closedPos.z + (dz >= 0 ? gapZ : -gapZ);
        } else {
          pos.x = rec.closedPos.x + (dx >= 0 ? gapX : -gapX);
        }
      }
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    for (const rec of this.doors) {
      const target = rec.isOpen ? 1 : 0;
      rec.openT = THREE.MathUtils.damp(rec.openT, target, 6.5, dt);
      rec.group.position.copy(rec.closedPos).addScaledVector(rec.slideDelta, rec.openT);
    }

    const underground = playerPos.y < 14.5;
    for (const fc of this.floatingCrystals) {
      fc.mesh.rotation.y = elapsed * fc.speed;
      fc.mesh.position.y = fc.baseY + Math.sin(elapsed * 2.1 + fc.phase) * 0.16;
    }

    if (underground) {
      const dVault = Math.hypot(playerPos.x - 20, playerPos.z - 35);
      const dBunker = Math.hypot(playerPos.x - 8.5, playerPos.z - 34);
      this.vaultLight.intensity = dVault < 28 ? 2.2 + Math.sin(elapsed * 2.8) * 0.25 : 0;
      this.bunkerLight.intensity = dBunker < 22 ? 1.8 + Math.sin(elapsed * 4.5) * 0.15 : 0;
      this.torchLight.position.set(playerPos.x, playerPos.y + 1.65, playerPos.z);
      this.torchLight.intensity = 1.45;
    } else {
      this.vaultLight.intensity = 0;
      this.bunkerLight.intensity = 0;
      this.torchLight.intensity = 0;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.remove(this.vaultLight, this.bunkerLight, this.torchLight);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
