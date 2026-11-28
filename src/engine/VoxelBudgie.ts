import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, PlayerPose, SEA_LEVEL } from './constants';
import { World } from './World';

export const BUDGIE_PHRASES = [
  'cici kus',
  'babacik babacik',
  'ezgicik',
  'annecik',
  'zeynosss',
  'ezgicik, babacik babacik!',
  'Hello! ezgicik',
  'cici kus, I love you!',
] as const;

export type BudgieState = 'roaming' | 'following' | 'shoulder' | 'scouting';

export function encodeBudgieState(state: BudgieState): 0 | 1 | 2 | 3 {
  if (state === 'scouting') return 3;
  return state === 'shoulder' ? 2 : state === 'following' ? 1 : 0;
}

export function decodeBudgieState(code: number | undefined): BudgieState {
  if (code === 3) return 'scouting';
  if (code === 2) return 'shoulder';
  if (code === 1) return 'following';
  return 'roaming';
}

interface PerchSpot {
  x: number;
  z: number;
  isInterior: boolean;
  yHint?: number;
}

// Prioritize Ezgi Ada's 4-Story Villa (Kat 2 Golden Nest, front yard, Kat 1 salon, Kat 4 rooftop) + village spots
const STARTER_PERCH_SPOTS: PerchSpot[] = [
  { x: -23.5, z: 6.5, isInterior: true, yHint: 25.38 }, // Villa Kat 2 Özel Altın Yuva!
  { x: -16.5, z: 4.5, isInterior: false },              // Villa ön bahçe girişi
  { x: -13.5, z: 8.5, isInterior: false },              // Villa havuz kenarı
  { x: -21.5, z: -0.5, isInterior: true, yHint: 20.92 }, // Villa Kat 1 salon masası
  { x: -19.5, z: 3.5, isInterior: false, yHint: 33.05 }, // Villa Kat 4 çatı terası
  { x: 6.5, z: 4.2, isInterior: false },                 // Eski ev ön bahçe
];

const _budgieYAxis = new THREE.Vector3(0, 1, 0);
const _budgieTmpOffset = new THREE.Vector3();
const _budgieTmpTarget = new THREE.Vector3();
const _budgieMoveDelta = new THREE.Vector3();

export class VoxelBudgie {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(6.5, 20, 4.2);
  public state: BudgieState = 'roaming';
  public activePhrase: string = BUDGIE_PHRASES[0];
  public activePhraseIdx = 0;
  public showSpeechBubble = true;

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftWingPivot = new THREE.Group();
  private rightWingPivot = new THREE.Group();
  private tailPivot = new THREE.Group();

  private speechSprite: THREE.Sprite;
  private speechCanvas: HTMLCanvasElement;
  private speechTexture: THREE.CanvasTexture;
  private speechMat: THREE.SpriteMaterial;

  private elapsedTime = 0;
  private flapPhase = 0;
  private speechHoldTimer = 4.5;
  private speechIntervalTimer = 7.5;
  private stateChangeTimer = 18 + Math.random() * 12;
  private perchIndex = 0;
  private perchStayTimer = 4.0;
  private isPerched = true;
  private targetPerchPos = new THREE.Vector3(6.5, 20, 4.2);
  private initializedPosition = false;
  private scoutOrbitAngle = 0;
  private scoutAlertTimer = 0;
  private scoutMode: 'none' | 'alert_player' | 'guide_target' = 'none';
  private scoutGuideTarget = new THREE.Vector3();

  // Remote smoothing targets
  private remoteTargetPos = new THREE.Vector3(6.5, 20, 4.2);
  private remoteTargetYaw = 0;
  private remoteIsFlying = false;
  private remoteInitialized = false;

  constructor(parent: THREE.Object3D, isRemote = false) {
    // Cached materials (exact budgie palette)
    const bodyMat = AssetCache.getLambertMat('#22c55e');   // Parlak yeşil gövde
    const headMat = AssetCache.getLambertMat('#facc15');   // Altın sarısı kafa ve göğüs
    const wingMat = AssetCache.getLambertMat('#eab308');   // Sarı kanatlar ve kuyruk
    const stripeMat = AssetCache.getLambertMat('#1e293b'); // Siyah çizgiler
    const beakMat = AssetCache.getLambertMat('#fed7aa');   // Şeftali gaga
    const cereMat = AssetCache.getLambertMat('#3b82f6');   // Mavi burun üstü
    const cheekMat = AssetCache.getLambertMat('#8b5cf6');  // Mor yanak benekleri
    const eyeMat = AssetCache.getBasicMat('#0f172a');

    // Grounded little feet (bottom sits at y = 0)
    const footGeo = AssetCache.getBoxGeo(0.045, 0.04, 0.08);
    const footL = new THREE.Mesh(footGeo, beakMat);
    footL.position.set(-0.06, 0.02, 0.02);
    const footR = new THREE.Mesh(footGeo, beakMat);
    footR.position.set(0.06, 0.02, 0.02);
    this.bodyGroup.add(footL, footR);

    // Bright green torso
    const torsoMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.30, 0.22), bodyMat);
    torsoMesh.position.set(0, 0.19, 0);
    this.bodyGroup.add(torsoMesh);

    // Golden yellow chest patch
    const chestMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.17, 0.04), headMat);
    chestMesh.position.set(0, 0.25, 0.105);
    this.bodyGroup.add(chestMesh);

    // Head group (pivots around neck)
    this.headGroup.position.set(0, 0.34, 0.03);
    const headMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.25, 0.24, 0.25), headMat);
    headMesh.position.set(0, 0.10, 0);

    // Peach beak
    const beak = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.08, 0.10), beakMat);
    beak.position.set(0, 0.07, 0.155);

    // Blue cere above beak
    const cere = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.04, 0.045), cereMat);
    cere.position.set(0, 0.125, 0.132);

    // Tiny eyes
    const eyeGeo = AssetCache.getBoxGeo(0.028, 0.04, 0.04);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.125, 0.13, 0.055);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.125, 0.13, 0.055);

    // Purple cheek spots
    const cheekGeo = AssetCache.getBoxGeo(0.035, 0.055, 0.045);
    const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
    cheekL.position.set(-0.128, 0.06, 0.065);
    const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
    cheekR.position.set(0.128, 0.06, 0.065);

    this.headGroup.add(headMesh, beak, cere, eyeL, eyeR, cheekL, cheekR);
    this.bodyGroup.add(this.headGroup);

    // Wings with shoulder hinges + local black stripes
    const wingGeo = AssetCache.getBoxGeo(0.075, 0.25, 0.19);
    const stripeGeoA = AssetCache.getBoxGeo(0.084, 0.18, 0.036);
    const stripeGeoB = AssetCache.getBoxGeo(0.084, 0.14, 0.032);

    this.leftWingPivot.position.set(-0.12, 0.30, 0);
    const leftWingMesh = new THREE.Mesh(wingGeo, wingMat);
    leftWingMesh.position.set(-0.035, -0.10, -0.01);
    const stripeL1 = new THREE.Mesh(stripeGeoA, stripeMat);
    stripeL1.position.set(-0.035, -0.09, -0.045);
    const stripeL2 = new THREE.Mesh(stripeGeoB, stripeMat);
    stripeL2.position.set(-0.035, -0.12, 0.025);
    this.leftWingPivot.add(leftWingMesh, stripeL1, stripeL2);

    this.rightWingPivot.position.set(0.12, 0.30, 0);
    const rightWingMesh = new THREE.Mesh(wingGeo, wingMat);
    rightWingMesh.position.set(0.035, -0.10, -0.01);
    const stripeR1 = new THREE.Mesh(stripeGeoA, stripeMat);
    stripeR1.position.set(0.035, -0.09, -0.045);
    const stripeR2 = new THREE.Mesh(stripeGeoB, stripeMat);
    stripeR2.position.set(0.035, -0.12, 0.025);
    this.rightWingPivot.add(rightWingMesh, stripeR1, stripeR2);

    this.bodyGroup.add(this.leftWingPivot, this.rightWingPivot);

    // Yellow tail with black stripes
    this.tailPivot.position.set(0, 0.10, -0.10);
    this.tailPivot.rotation.x = 0.35;
    const tailMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.13, 0.055, 0.22), wingMat);
    tailMesh.position.set(0, 0, -0.10);
    const tailStripe1 = new THREE.Mesh(AssetCache.getBoxGeo(0.136, 0.06, 0.035), stripeMat);
    tailStripe1.position.set(0, 0, -0.07);
    const tailStripe2 = new THREE.Mesh(AssetCache.getBoxGeo(0.136, 0.06, 0.035), stripeMat);
    tailStripe2.position.set(0, 0, -0.15);
    this.tailPivot.add(tailMesh, tailStripe1, tailStripe2);
    this.bodyGroup.add(this.tailPivot);

    this.root.add(this.bodyGroup);

    // Lightweight 3D Speech Bubble Canvas Sprite (single canvas/texture reused)
    this.speechCanvas = document.createElement('canvas');
    this.speechCanvas.width = 320;
    this.speechCanvas.height = 96;
    this.speechTexture = new THREE.CanvasTexture(this.speechCanvas);
    this.speechTexture.colorSpace = THREE.SRGBColorSpace;

    this.speechMat = new THREE.SpriteMaterial({
      map: this.speechTexture,
      transparent: true,
      depthWrite: false,
    });
    this.speechSprite = new THREE.Sprite(this.speechMat);
    this.speechSprite.scale.set(1.25, 0.38, 1);
    this.speechSprite.position.set(0, 0.80, 0);
    this.speechSprite.renderOrder = 8;
    this.root.add(this.speechSprite);

    this._updateSpeechTexture(this.activePhrase);
    if (isRemote) {
      this.showSpeechBubble = false;
      this.speechHoldTimer = 0;
      this.speechSprite.visible = false;
    }

    parent.add(this.root);
  }

  private _updateSpeechTexture(text: string): void {
    const ctx = this.speechCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 320, 96);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(8, 10, 304, 68, 18);
    } else {
      ctx.rect(8, 10, 304, 68);
    }
    ctx.fill();
    ctx.stroke();

    // Little bubble tail pointer
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(148, 76);
    ctx.lineTo(160, 92);
    ctx.lineTo(172, 76);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.font = 'bold 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`"${text}"`, 160, 44, 282);

    this.speechTexture.needsUpdate = true;
  }

  private _resolvePerchY(world: World, spot: PerchSpot): number {
    if (typeof spot.yHint === 'number') {
      return spot.yHint;
    }
    const bx = Math.floor(spot.x);
    const bz = Math.floor(spot.z);
    if (spot.isInterior) {
      for (let y = 34; y >= Math.max(2, SEA_LEVEL); y--) {
        const b = world.getBlock(bx, y, bz);
        if (b !== BLOCKS.AIR && BLOCK_META[b]?.solid) {
          if (y >= 22 && world.getBlock(bx, y - 1, bz) === BLOCKS.AIR) {
            continue;
          }
          return y + 1.01;
        }
      }
    }
    return Math.max(SEA_LEVEL + 1, world.findSurfaceY(spot.x, spot.z)) + 0.01;
  }

  private _pickNextPerch(world: World): void {
    this.perchIndex = (this.perchIndex + 1 + Math.floor(Math.random() * 2)) % STARTER_PERCH_SPOTS.length;
    const spot = STARTER_PERCH_SPOTS[this.perchIndex];
    const py = this._resolvePerchY(world, spot);
    this.targetPerchPos.set(spot.x, py, spot.z);
    this.isPerched = false;
    this.perchStayTimer = 4.5 + Math.random() * 5.0;
  }

  public flyToGoldenNest(x: number, y: number, z: number): void {
    this.state = 'roaming';
    this.scoutMode = 'none';
    this.scoutAlertTimer = 0;
    this.isPerched = false;
    this.targetPerchPos.set(x + 0.5, y + 0.38, z + 0.5);
    this.perchStayTimer = 14.0;
    this.sayCustomText('Altın yuvam çok rahat! cici kus!', 4.5);
  }

  public sayPhraseByIndex(idx: number, duration = 3.8): string {
    const safeIdx = ((idx % BUDGIE_PHRASES.length) + BUDGIE_PHRASES.length) % BUDGIE_PHRASES.length;
    const phrase = BUDGIE_PHRASES[safeIdx];
    this.activePhraseIdx = safeIdx;
    this.activePhrase = phrase;
    this._updateSpeechTexture(phrase);
    this.showSpeechBubble = true;
    this.speechHoldTimer = duration;
    this.speechSprite.visible = true;
    return phrase;
  }

  public sayRandomPhrase(): { phrase: string; index: number } {
    let idx = Math.floor(Math.random() * BUDGIE_PHRASES.length);
    if (BUDGIE_PHRASES.length > 1 && idx === this.activePhraseIdx) {
      idx = (idx + 1) % BUDGIE_PHRASES.length;
    }
    const phrase = this.sayPhraseByIndex(idx, 3.8);
    return { phrase, index: idx };
  }

  public sayCustomText(text: string, duration = 4.6): void {
    this.activePhrase = text;
    this._updateSpeechTexture(text);
    this.showSpeechBubble = true;
    this.speechHoldTimer = duration;
    this.speechSprite.visible = true;
  }

  public triggerScoutAlert(bubbleText: string, duration = 4.8): void {
    this.scoutMode = 'alert_player';
    this.scoutAlertTimer = duration;
    this.isPerched = false;
    if (this.state === 'roaming') {
      this.state = 'scouting';
    }
    this.sayCustomText(bubbleText, duration);
  }

  public guideTowardTarget(
    targetX: number,
    targetY: number,
    targetZ: number,
    bubbleText: string,
    duration = 4.4
  ): void {
    this.scoutMode = 'guide_target';
    this.scoutAlertTimer = duration;
    this.scoutGuideTarget.set(targetX + 0.5, targetY + 1.0, targetZ + 0.5);
    this.isPerched = false;
    if (this.state === 'roaming') {
      this.state = 'scouting';
    }
    this.sayCustomText(bubbleText, duration);
  }

  public interact(): { state: BudgieState; phrase: string; phraseIndex: number; message: string } {
    this.scoutMode = 'none';
    this.scoutAlertTimer = 0;
    if (this.state === 'roaming' || this.state === 'scouting') {
      this.state = 'shoulder';
    } else if (this.state === 'shoulder') {
      this.state = 'following';
    } else {
      this.state = 'roaming';
      this.isPerched = false;
    }
    this.stateChangeTimer = 22 + Math.random() * 14;
    const { phrase, index } = this.sayRandomPhrase();
    const message =
      this.state === 'shoulder'
        ? `Limon omzuna kondu! ("${phrase}")`
        : this.state === 'following'
          ? `Limon yanında uçuyor! ("${phrase}")`
          : `Limon evin çevresinde gözcülük yapıyor! ("${phrase}")`;
    return { state: this.state, phrase, phraseIndex: index, message };
  }

  public getInteractLabel(): string {
    return "Limon'u Sev & Konuştur";
  }

  public update(
    dt: number,
    world: World,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerPose: PlayerPose,
    mountOffsetY: number,
    cameraMode: 'first' | 'third',
    onSpeak?: (phrase: string, index: number) => void
  ): void {
    this.elapsedTime += dt;

    if (!this.initializedPosition) {
      this.initializedPosition = true;
      const firstSpot = STARTER_PERCH_SPOTS[0];
      const py = this._resolvePerchY(world, firstSpot);
      this.position.set(firstSpot.x, py, firstSpot.z);
      this.targetPerchPos.copy(this.position);
      this.root.position.copy(this.position);
      this.isPerched = true;
    }

    // Speech bubble hold timer
    if (this.speechHoldTimer > 0) {
      this.speechHoldTimer -= dt;
      if (this.speechHoldTimer <= 0) {
        this.showSpeechBubble = false;
        this.speechSprite.visible = false;
      } else {
        this.speechSprite.visible = true;
      }
    }

    // Periodic random talk
    this.speechIntervalTimer -= dt;
    if (this.speechIntervalTimer <= 0) {
      this.speechIntervalTimer = 11 + Math.random() * 10;
      const { phrase, index } = this.sayRandomPhrase();
      onSpeak?.(phrase, index);
    }

    // Autonomous friendly & high-altitude scouting state transitions
    this.stateChangeTimer -= dt;
    if (this.stateChangeTimer <= 0) {
      this.stateChangeTimer = 18 + Math.random() * 14;
      const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      if (this.state === 'roaming') {
        if (distToPlayer < 12 && Math.random() < 0.35) {
          this.state = Math.random() < 0.5 ? 'shoulder' : 'following';
          const { phrase, index } = this.sayRandomPhrase();
          onSpeak?.(phrase, index);
        } else {
          this.state = 'scouting';
          this.isPerched = false;
        }
      } else if (this.state === 'scouting') {
        if (Math.random() < 0.45) {
          this.state = 'roaming';
          this._pickNextPerch(world);
        }
      } else if (this.state === 'following' && Math.random() < 0.55) {
        this.state = 'shoulder';
      } else if (this.state === 'shoulder' && distToPlayer < 28 && Math.random() < 0.35) {
        this.state = 'scouting';
        this.isPerched = false;
      }
    }

    let flapping = false;

    if (this.scoutAlertTimer > 0) {
      this.scoutAlertTimer -= dt;
      if (this.scoutAlertTimer <= 0) {
        this.scoutMode = 'none';
      }
    }

    if (this.scoutAlertTimer > 0 && this.scoutMode === 'alert_player' && this.state !== 'shoulder') {
      // Swoop briskly right beside Ezgi Ada to warn about intruder / lockpicking
      _budgieTmpOffset.set(0.95, 1.85 + mountOffsetY + Math.sin(this.elapsedTime * 6) * 0.12, -0.65);
      _budgieTmpOffset.applyAxisAngle(_budgieYAxis, playerYaw);
      _budgieTmpTarget.copy(playerPos).add(_budgieTmpOffset);
      _budgieMoveDelta.subVectors(_budgieTmpTarget, this.position);
      const dist = _budgieMoveDelta.length();
      if (dist > 36) {
        this.position.copy(_budgieTmpTarget);
      } else {
        const step = Math.min(dist, Math.max(7.5, dist * 2.2) * dt);
        if (dist > 0.05) {
          _budgieMoveDelta.multiplyScalar(step / dist);
          this.position.add(_budgieMoveDelta);
        }
      }
      this.root.position.copy(this.position);
      const lookYaw = Math.atan2(playerPos.x - this.position.x, playerPos.z - this.position.z);
      this.root.rotation.y = lookYaw;
      this.bodyGroup.position.y = 0;
      flapping = true;
    } else if (this.scoutAlertTimer > 0 && this.scoutMode === 'guide_target' && this.state !== 'shoulder') {
      // Swoop ahead of Ezgi toward treasure / contested ore so she can follow Cici Kuş
      const gx = this.scoutGuideTarget.x - playerPos.x;
      const gz = this.scoutGuideTarget.z - playerPos.z;
      const gLen = Math.hypot(gx, gz) || 1;
      const leadDist = Math.min(7.5, Math.max(2.5, gLen * 0.45));
      _budgieTmpTarget.set(
        playerPos.x + (gx / gLen) * leadDist,
        Math.max(playerPos.y + 2.8, this.scoutGuideTarget.y + 1.8) + Math.sin(this.elapsedTime * 5) * 0.2,
        playerPos.z + (gz / gLen) * leadDist
      );
      _budgieMoveDelta.subVectors(_budgieTmpTarget, this.position);
      const dist = _budgieMoveDelta.length();
      if (dist > 38) {
        this.position.copy(_budgieTmpTarget);
      } else {
        const step = Math.min(dist, Math.max(6.8, dist * 2.0) * dt);
        if (dist > 0.05) {
          _budgieMoveDelta.multiplyScalar(step / dist);
          this.position.add(_budgieMoveDelta);
        }
      }
      this.root.position.copy(this.position);
      this.root.rotation.y = Math.atan2(gx, gz);
      this.bodyGroup.position.y = 0;
      flapping = true;
    } else if (this.state === 'shoulder') {
      const poseDrop =
        playerPose === 'bath'
          ? -0.44
          : playerPose === 'sit' || playerPose === 'toilet'
            ? -0.24
            : playerPose === 'sleep'
              ? -0.42
              : 0;

      if (cameraMode === 'first') {
        // Slightly forward-right in 1st person so Limon peeks adorably on the shoulder edge
        _budgieTmpOffset.set(0.28, 1.35 + mountOffsetY + poseDrop, -0.34);
      } else {
        // Directly on avatar's right shoulder in 3rd person
        _budgieTmpOffset.set(0.34, 1.40 + mountOffsetY + poseDrop, -0.02);
      }
      _budgieTmpOffset.applyAxisAngle(_budgieYAxis, playerYaw);
      this.position.copy(playerPos).add(_budgieTmpOffset);
      this.root.position.copy(this.position);
      this.root.rotation.y = playerYaw + Math.PI * 0.92;
      this.bodyGroup.position.y = Math.sin(this.elapsedTime * 5) * 0.012;
      flapping = false;
    } else if (this.state === 'following') {
      const bobY = Math.sin(this.elapsedTime * 4.2) * 0.16;
      _budgieTmpOffset.set(0.95, 1.62 + mountOffsetY + bobY, -0.35);
      _budgieTmpOffset.applyAxisAngle(_budgieYAxis, playerYaw);
      _budgieTmpTarget.copy(playerPos).add(_budgieTmpOffset);

      _budgieMoveDelta.subVectors(_budgieTmpTarget, this.position);
      const dist = _budgieMoveDelta.length();
      if (dist > 28) {
        this.position.copy(_budgieTmpTarget);
      } else {
        const followAlpha = 1 - Math.exp(-5.0 * dt);
        this.position.lerp(_budgieTmpTarget, followAlpha);
      }
      this.root.position.copy(this.position);
      if (dist > 0.15) {
        const targetYaw = Math.atan2(_budgieMoveDelta.x, _budgieMoveDelta.z);
        let diff = targetYaw - this.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.root.rotation.y += diff * Math.min(1, dt * 8);
      } else {
        this.root.rotation.y = playerYaw + Math.PI;
      }
      this.bodyGroup.position.y = 0;
      flapping = true;
    } else if (this.state === 'scouting') {
      // High-altitude scout patrol circling over Ezgi's house & surrounding yard
      this.scoutOrbitAngle += dt * 0.42;
      const orbitCenterX = Math.abs(playerPos.x - 8) < 28 ? (8 + playerPos.x) * 0.5 : playerPos.x;
      const orbitCenterZ = Math.abs(playerPos.z - 9) < 28 ? (9 + playerPos.z) * 0.5 : playerPos.z;
      const radius = 11.5;
      const baseSkyY = Math.max(SEA_LEVEL + 9.5, playerPos.y + 6.5);
      _budgieTmpTarget.set(
        orbitCenterX + Math.cos(this.scoutOrbitAngle) * radius,
        baseSkyY + Math.sin(this.elapsedTime * 1.6) * 0.8,
        orbitCenterZ + Math.sin(this.scoutOrbitAngle) * radius
      );
      _budgieMoveDelta.subVectors(_budgieTmpTarget, this.position);
      const dist = _budgieMoveDelta.length();
      if (dist > 40) {
        this.position.copy(_budgieTmpTarget);
      } else {
        const step = Math.min(dist, Math.max(4.6, dist * 1.1) * dt);
        if (dist > 0.05) {
          _budgieMoveDelta.multiplyScalar(step / dist);
          this.position.add(_budgieMoveDelta);
        }
      }
      this.root.position.copy(this.position);
      const flyYaw = Math.atan2(_budgieMoveDelta.x, _budgieMoveDelta.z);
      let diff = flyYaw - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * Math.min(1, dt * 8);
      this.bodyGroup.position.y = 0;
      flapping = true;
    } else {
      // Roaming / perching in & around starter house
      if (this.isPerched) {
        this.perchStayTimer -= dt;
        this.bodyGroup.position.y = Math.sin(this.elapsedTime * 3.5) * 0.008;
        // Look occasionally toward nearby player
        const dxp = playerPos.x - this.position.x;
        const dzp = playerPos.z - this.position.z;
        if (dxp * dxp + dzp * dzp < 100) {
          const lookYaw = Math.atan2(dxp, dzp);
          let diff = lookYaw - this.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.root.rotation.y += diff * Math.min(1, dt * 4);
        }
        if (this.perchStayTimer <= 0) {
          this._pickNextPerch(world);
        }
        flapping = false;
      } else {
        _budgieMoveDelta.subVectors(this.targetPerchPos, this.position);
        const horizDist = Math.hypot(_budgieMoveDelta.x, _budgieMoveDelta.z);
        const totalDist = _budgieMoveDelta.length();
        if (totalDist < 0.14) {
          this.position.copy(this.targetPerchPos);
          this.isPerched = true;
          this.bodyGroup.position.y = 0;
          flapping = false;
        } else {
          const speed = Math.min(4.2, Math.max(1.8, totalDist * 1.4));
          const step = Math.min(totalDist, speed * dt);
          _budgieMoveDelta.multiplyScalar(step / totalDist);
          this.position.add(_budgieMoveDelta);
          // Graceful flight arc height when moving between perches
          const arcLift = Math.sin(Math.min(1, horizDist / 3.5) * Math.PI) * 0.65;
          this.root.position.set(this.position.x, this.position.y + arcLift, this.position.z);

          const flyYaw = Math.atan2(_budgieMoveDelta.x, _budgieMoveDelta.z);
          let diff = flyYaw - this.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.root.rotation.y += diff * Math.min(1, dt * 10);
          this.bodyGroup.position.y = 0;
          flapping = true;
        }
      }
      if (this.isPerched) {
        this.root.position.copy(this.position);
      }
    }

    this._animateParts(dt, flapping);
  }

  public setRemoteState(
    state: BudgieState,
    x: number,
    y: number,
    z: number,
    yaw: number,
    phraseIdx?: number
  ): void {
    this.state = state;
    this.remoteTargetPos.set(x, y, z);
    this.remoteTargetYaw = yaw;
    if (!this.remoteInitialized) {
      this.remoteInitialized = true;
      this.position.copy(this.remoteTargetPos);
      this.root.position.copy(this.remoteTargetPos);
      this.root.rotation.y = yaw;
    }
    this.remoteIsFlying =
      state === 'following' ||
      state === 'scouting' ||
      (state === 'roaming' && this.position.distanceToSquared(this.remoteTargetPos) > 0.04);

    if (typeof phraseIdx === 'number' && phraseIdx >= 0 && phraseIdx < BUDGIE_PHRASES.length) {
      if (phraseIdx !== this.activePhraseIdx || !this.showSpeechBubble) {
        this.sayPhraseByIndex(phraseIdx, 3.6);
      }
    }
  }

  public updateRemote(
    dt: number,
    ownerPos: THREE.Vector3,
    ownerYaw: number,
    ownerPose: PlayerPose
  ): void {
    this.elapsedTime += dt;

    if (this.speechHoldTimer > 0) {
      this.speechHoldTimer -= dt;
      if (this.speechHoldTimer <= 0) {
        this.showSpeechBubble = false;
        this.speechSprite.visible = false;
      } else {
        this.speechSprite.visible = true;
      }
    }

    if (this.state === 'shoulder') {
      const poseDrop =
        ownerPose === 'bath'
          ? -0.44
          : ownerPose === 'sit' || ownerPose === 'toilet'
            ? -0.24
            : ownerPose === 'sleep'
              ? -0.42
              : 0;
      _budgieTmpOffset.set(0.34, 1.40 + poseDrop, -0.02);
      _budgieTmpOffset.applyAxisAngle(_budgieYAxis, ownerYaw);
      this.position.copy(ownerPos).add(_budgieTmpOffset);
      this.root.position.copy(this.position);
      this.root.rotation.y = ownerYaw + Math.PI * 0.92;
      this.bodyGroup.position.y = Math.sin(this.elapsedTime * 5) * 0.012;
      this._animateParts(dt, false);
    } else {
      const distSq = this.position.distanceToSquared(this.remoteTargetPos);
      this.position.x = THREE.MathUtils.damp(this.position.x, this.remoteTargetPos.x, 12, dt);
      this.position.y = THREE.MathUtils.damp(this.position.y, this.remoteTargetPos.y, 12, dt);
      this.position.z = THREE.MathUtils.damp(this.position.z, this.remoteTargetPos.z, 12, dt);
      this.root.position.copy(this.position);

      let diff = this.remoteTargetYaw - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * Math.min(1, dt * 12);

      const flying = this.state === 'following' || this.state === 'scouting' || distSq > 0.03;
      this.bodyGroup.position.y = flying ? 0 : Math.sin(this.elapsedTime * 3.5) * 0.008;
      this._animateParts(dt, flying);
    }
  }

  private _animateParts(dt: number, flapping: boolean): void {
    if (flapping) {
      this.flapPhase += dt * 22;
      const flap = Math.sin(this.flapPhase) * 0.62;
      this.leftWingPivot.rotation.z = -0.35 + flap;
      this.rightWingPivot.rotation.z = 0.35 - flap;
      this.tailPivot.rotation.x = 0.25 + Math.sin(this.flapPhase * 0.5) * 0.12;
      this.headGroup.rotation.y = Math.sin(this.elapsedTime * 3) * 0.12;
    } else {
      const restLeft = -0.05 + Math.sin(this.elapsedTime * 2.5) * 0.03;
      const restRight = 0.05 - Math.sin(this.elapsedTime * 2.5) * 0.03;
      this.leftWingPivot.rotation.z = THREE.MathUtils.damp(this.leftWingPivot.rotation.z, restLeft, 14, dt);
      this.rightWingPivot.rotation.z = THREE.MathUtils.damp(this.rightWingPivot.rotation.z, restRight, 14, dt);
      this.tailPivot.rotation.x = 0.35 + Math.sin(this.elapsedTime * 3.2) * 0.06;
      this.headGroup.rotation.y = Math.sin(this.elapsedTime * 1.9) * 0.22;
      this.headGroup.rotation.x = Math.sin(this.elapsedTime * 2.7) * 0.08;
    }
  }

  public dispose(parent: THREE.Object3D): void {
    parent.remove(this.root);
    this.speechMat.dispose();
    this.speechTexture.dispose();
  }
}
