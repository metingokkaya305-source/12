import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { BLOCKS, BLOCK_META, FACES, MERMAID_NECKLACE_VARIANTS, MermaidNecklaceColor, OutfitId, PlayerPose } from './constants';
import { TextureAtlas } from './TextureAtlas';
import { BudgieState, decodeBudgieState, VoxelBudgie } from './VoxelBudgie';

export type HairStyle =
  | 'short'
  | 'spiky'
  | 'bob'
  | 'bangs'
  | 'ponytail'
  | 'braids'
  | 'long_wavy'
  | 'hat'
  | 'princess_updo'
  | 'double_buns'
  | 'twin_tails'
  | 'curled_princess'
  | 'mermaid_waves'
  | 'pixie_side';

export type HairFinish = 'matte' | 'glitter' | 'rainbow' | 'ombre';

export type FaceStyle =
  | 'smile'
  | 'cool'
  | 'happy'
  | 'glasses'
  | 'starry'
  | 'heart'
  | 'lashed'
  | 'princess_glam'
  | 'ocean_eyes';

export type MouthStyle = 'smile' | 'happy' | 'cat_w' | 'shy' | 'kiss';

export type HatAccessory =
  | 'none'
  | 'kuromi_jester'
  | 'cat_ears'
  | 'bunny_ears'
  | 'princess_crown'
  | 'bear_hat'
  | 'big_bow'
  | 'rainbow_crown'
  | 'diamond_tiara'
  | 'flower_crown'
  | 'princess_clips'
  | 'pearl_headband'
  | 'ocean_princess_crown'
  | 'crystal_queen_crown';

export type DressStyle =
  | 'pants'
  | 'frilly_skirt'
  | 'layered_dress'
  | 'ballgown'
  | 'tulle_skirt'
  | 'sparkle_gown'
  | 'mermaid_bustier';

export type BackAccessory =
  | 'none'
  | 'cape'
  | 'angel_wings'
  | 'devil_wings'
  | 'cute_backpack'
  | 'rainbow_wings'
  | 'fairy_wings'
  | 'princess_cape'
  | 'crystal_royal_cape';

export type EarringStyle = 'none' | 'pearl' | 'diamond' | 'star' | 'heart';
export type NecklaceStyle = 'none' | 'pearl_choker' | 'diamond_heart' | 'gold_locket' | 'shell_pearl';
export type WandStyle = 'none' | 'star_scepter' | 'crystal_wand' | 'heart_wand';

export interface AvatarAppearance {
  hairStyle: HairStyle;
  hairColor: string;
  hairFinish?: HairFinish;
  hairSecondaryColor?: string;
  skinColor: string;
  faceStyle: FaceStyle;
  eyeColor?: string;
  eyeshadowColor?: string;
  mouthStyle?: MouthStyle;
  blush?: boolean;
  blushColor?: string;
  freckles?: boolean;
  faceGlitter?: boolean;
  hatAccessory?: HatAccessory;
  hatColor?: string;
  hatAccentColor?: string;
  earrings?: EarringStyle;
  necklaceAccessory?: NecklaceStyle;
  wandAccessory?: WandStyle;
  shirtColor: string;
  pantsColor: string;
  dressStyle?: DressStyle;
  backAccessory?: BackAccessory;
  shoeColor?: string;
  outfitId?: OutfitId;
  ownerCrown?: boolean;
}

export const DEFAULT_APPEARANCE: AvatarAppearance = {
  hairStyle: 'bangs',
  hairColor: '#3b2416',
  hairFinish: 'matte',
  hairSecondaryColor: '#f472b6',
  skinColor: '#f6d0b1',
  faceStyle: 'starry',
  eyeColor: '#1e293b',
  eyeshadowColor: '#f9a8d4',
  mouthStyle: 'smile',
  blush: true,
  blushColor: '#fda4af',
  freckles: false,
  faceGlitter: false,
  hatAccessory: 'none',
  hatColor: '#1e1b2e',
  hatAccentColor: '#f472b6',
  earrings: 'none',
  necklaceAccessory: 'none',
  wandAccessory: 'none',
  shirtColor: '#f472b6',
  pantsColor: '#1e293b',
  dressStyle: 'pants',
  backAccessory: 'none',
  shoeColor: '#1e293b',
  outfitId: 'casual',
};

export interface RemotePlayerData {
  id: string;
  name: string;
  color: string;
  appearance?: AvatarAppearance;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  isMoving?: boolean;
  swimSpeed?: number;
  pose?: PlayerPose;
  heldItemId?: number;
  droneActive?: boolean;
  droneX?: number;
  droneY?: number;
  droneZ?: number;
  droneYaw?: number;
  isMermaidTransformed?: boolean;
  astronautHelmetOn?: boolean;
  mermaidNecklaceOn?: boolean;
  mermaidNecklaceColor?: MermaidNecklaceColor;
  parachuteActive?: boolean;
  ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
  budgie?: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    s: number;
    p?: number;
  };
}

function createFaceTexture(app: AvatarAppearance): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;

  const skin = app.skinColor || '#f6d0b1';
  const hair = app.hairColor || '#3b2416';
  const eyeCol = app.eyeColor || '#1e293b';
  const faceStyle = app.faceStyle || 'smile';
  const mouthStyle = app.mouthStyle || (faceStyle === 'happy' ? 'happy' : 'smile');

  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 32, 32);

  // Hair fringe framing face
  ctx.fillStyle = hair;
  ctx.fillRect(0, 0, 32, 7);
  ctx.fillRect(0, 7, 3, 6);
  ctx.fillRect(29, 7, 3, 6);

  if (
    app.hairStyle === 'bangs' ||
    app.hairStyle === 'braids' ||
    app.hairStyle === 'long_wavy' ||
    app.hairStyle === 'curled_princess' ||
    app.hairStyle === 'mermaid_waves' ||
    app.hairStyle === 'twin_tails'
  ) {
    // Cute layered bangs strands
    ctx.fillRect(3, 7, 4, 3);
    ctx.fillRect(9, 7, 5, 2);
    ctx.fillRect(18, 7, 5, 2);
    ctx.fillRect(25, 7, 4, 3);
    ctx.fillRect(3, 13, 2, 5);
    ctx.fillRect(27, 13, 2, 5);
  } else if (app.hairStyle === 'princess_updo' || app.hairStyle === 'double_buns') {
    ctx.fillRect(3, 7, 3, 3);
    ctx.fillRect(26, 7, 3, 3);
    ctx.fillRect(10, 7, 4, 2);
    ctx.fillRect(18, 7, 4, 2);
  } else if (app.hairStyle === 'pixie_side') {
    ctx.fillRect(3, 7, 13, 3);
    ctx.fillRect(3, 10, 7, 2);
  } else if (app.hairStyle === 'bob') {
    ctx.fillRect(3, 7, 3, 6);
    ctx.fillRect(26, 7, 3, 6);
  }

  // Soft blush cheeks
  if (app.blush !== false) {
    ctx.fillStyle = app.blushColor || '#fda4af';
    ctx.globalAlpha = 0.72;
    ctx.fillRect(4, 19, 5, 3);
    ctx.fillRect(23, 19, 5, 3);
    ctx.globalAlpha = 1;
  }

  // Freckles
  if (app.freckles) {
    ctx.fillStyle = '#c27a56';
    ctx.fillRect(5, 19, 1, 1);
    ctx.fillRect(7, 20, 1, 1);
    ctx.fillRect(9, 19, 1, 1);
    ctx.fillRect(22, 19, 1, 1);
    ctx.fillRect(24, 20, 1, 1);
    ctx.fillRect(26, 19, 1, 1);
  }

  // Glitter stars on cheeks
  if (app.faceGlitter) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(4, 18, 1, 1);
    ctx.fillRect(27, 18, 1, 1);
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(8, 21, 1, 1);
    ctx.fillRect(23, 21, 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 18, 1, 1);
    ctx.fillRect(25, 18, 1, 1);
  }

  // Eyes (bright & expressive anime-voxel style)
  if (faceStyle === 'cool') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, 12, 10, 6);
    ctx.fillRect(18, 12, 10, 6);
    ctx.fillRect(14, 14, 4, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(6, 13, 3, 2);
    ctx.fillRect(20, 13, 3, 2);
  } else {
    const isGlam = faceStyle === 'princess_glam' || faceStyle === 'ocean_eyes';
    const isCuteBig =
      faceStyle === 'starry' || faceStyle === 'heart' || faceStyle === 'lashed' || isGlam;
    const eyeH = isGlam ? 7 : isCuteBig ? 6 : 5;
    const eyeY = isGlam ? 11 : 12;

    // Eyeshadow lid for princess styles
    if (isGlam || app.eyeshadowColor) {
      ctx.fillStyle = app.eyeshadowColor || (faceStyle === 'ocean_eyes' ? '#67e8f9' : '#f9a8d4');
      ctx.globalAlpha = isGlam ? 0.8 : 0.45;
      ctx.fillRect(4, eyeY - 2, 7, 2);
      ctx.fillRect(21, eyeY - 2, 7, 2);
      ctx.globalAlpha = 1;
    }

    // Eye white
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, eyeY, 6, eyeH);
    ctx.fillRect(21, eyeY, 6, eyeH);

    // Iris
    ctx.fillStyle = faceStyle === 'ocean_eyes' ? '#06b6d4' : eyeCol;
    ctx.fillRect(6, eyeY + 1, 5, eyeH - 1);
    ctx.fillRect(21, eyeY + 1, 5, eyeH - 1);

    if (isGlam) {
      // Lower iris glow
      ctx.fillStyle = faceStyle === 'ocean_eyes' ? '#a5f3fc' : '#f9a8d4';
      ctx.fillRect(6, eyeY + eyeH - 2, 5, 2);
      ctx.fillRect(21, eyeY + eyeH - 2, 5, 2);
    }

    // Eyelashes / upper lid
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(5, eyeY - 1, 6, 1);
    ctx.fillRect(21, eyeY - 1, 6, 1);
    if (faceStyle === 'lashed' || faceStyle === 'starry' || faceStyle === 'heart' || isGlam) {
      ctx.fillRect(4, eyeY, 1, 2);
      ctx.fillRect(27, eyeY, 1, 2);
      ctx.fillRect(4, eyeY - 1, 1, 1);
      ctx.fillRect(27, eyeY - 1, 1, 1);
      if (isGlam) {
        ctx.fillRect(3, eyeY - 1, 1, 1);
        ctx.fillRect(28, eyeY - 1, 1, 1);
      }
    }

    // Eye highlights / Starry / Heart sparkles
    if (faceStyle === 'starry' || isGlam) {
      ctx.fillStyle = isGlam ? '#ffffff' : '#fef08a';
      ctx.fillRect(7, eyeY + 1, 2, 2);
      ctx.fillRect(22, eyeY + 1, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9, eyeY + 1, 1, 1);
      ctx.fillRect(24, eyeY + 1, 1, 1);
      ctx.fillRect(7, eyeY + 4, 1, 1);
      ctx.fillRect(22, eyeY + 4, 1, 1);
    } else if (faceStyle === 'heart') {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(7, eyeY + 2, 3, 2);
      ctx.fillRect(22, eyeY + 2, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, eyeY + 1, 1, 1);
      ctx.fillRect(22, eyeY + 1, 1, 1);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, eyeY + 1, 2, 2);
      ctx.fillRect(22, eyeY + 1, 2, 2);
    }

    if (faceStyle === 'glasses') {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 11, 8, 7);
      ctx.strokeRect(20, 11, 8, 7);
      ctx.fillStyle = '#334155';
      ctx.fillRect(12, 13, 8, 2);
    }
  }

  // Mouths
  if (mouthStyle === 'happy') {
    ctx.fillStyle = '#be185d';
    ctx.fillRect(11, 23, 10, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 23, 8, 2);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(13, 25, 6, 2);
  } else if (mouthStyle === 'cat_w') {
    // Cute ":3" kawaii cat smile
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(11, 23, 2, 2);
    ctx.fillRect(13, 24, 2, 2);
    ctx.fillRect(15, 22, 2, 2);
    ctx.fillRect(17, 24, 2, 2);
    ctx.fillRect(19, 23, 2, 2);
  } else if (mouthStyle === 'shy') {
    ctx.fillStyle = '#be123c';
    ctx.fillRect(14, 24, 4, 2);
  } else if (mouthStyle === 'kiss') {
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(14, 23, 4, 2);
    ctx.fillRect(15, 25, 3, 2);
  } else {
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(12, 23, 2, 1);
    ctx.fillRect(18, 23, 2, 1);
    ctx.fillRect(13, 24, 6, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function createNameplateTexture(name: string, isSpeaking = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isSpeaking ? 'rgba(16, 185, 129, 0.88)' : 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 12);
  ctx.fill();

  ctx.strokeStyle = isSpeaking ? '#34d399' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (isSpeaking) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(28, 28, 3, 8);
    ctx.fillRect(34, 22, 3, 20);
    ctx.fillRect(40, 25, 3, 14);
  }

  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), isSpeaking ? 140 : 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RemotePlayerAvatar {
  public readonly id: string;
  public readonly root = new THREE.Group();
  public readonly droneRoot = new THREE.Group();
  public readonly budgieRoot = new THREE.Group();
  private remoteBudgie: VoxelBudgie | null = null;

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private hairAccessoryGroup = new THREE.Group();
  private hairBackSwayGroup = new THREE.Group();
  private hairLeftSwayGroup = new THREE.Group();
  private hairRightSwayGroup = new THREE.Group();
  private hatAccessoryGroup = new THREE.Group();
  private headOutfitGroup = new THREE.Group();
  private torsoOutfitGroup = new THREE.Group();
  private studioCustomGroup = new THREE.Group();
  private wingLeftGroup = new THREE.Group();
  private wingRightGroup = new THREE.Group();
  private decorativeWandGroup = new THREE.Group();
  private decorativeNecklaceGroup = new THREE.Group();
  private leftArmOutfitGroup = new THREE.Group();
  private rightArmOutfitGroup = new THREE.Group();
  private leftLegOutfitGroup = new THREE.Group();
  private rightLegOutfitGroup = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();

  // 3D Mod Attachment Groups
  private mermaidTailGroup = new THREE.Group();
  private mermaidTailMid = new THREE.Group();
  private mermaidTailFin = new THREE.Group();
  private mermaidNecklaceGroup = new THREE.Group();
  private mermaidChokerMesh!: THREE.Mesh;
  private mermaidGemMesh!: THREE.Mesh;
  private mermaidBeltMesh!: THREE.Mesh;
  private mermaidTailUpperMesh!: THREE.Mesh;
  private mermaidTailMidMesh!: THREE.Mesh;
  private mermaidTailLowerMesh!: THREE.Mesh;
  private mermaidFlukeLeftMesh!: THREE.Mesh;
  private mermaidFlukeRightMesh!: THREE.Mesh;
  private astronautHelmetGroup = new THREE.Group();
  private parachuteGroup = new THREE.Group();
  private peerVehicleGroup = new THREE.Group();
  private peerCarGroup = new THREE.Group();
  private peerHoverboardGroup = new THREE.Group();
  private peerRocketGroup = new THREE.Group();

  private isMermaidTransformed = false;
  private astronautHelmetOn = false;
  private mermaidNecklaceOn = false;
  private mermaidNecklaceColor: MermaidNecklaceColor = 'cyan';
  private parachuteActive = false;
  private ridingVehicleType: 'none' | 'car' | 'hoverboard' | 'rocket' = 'none';
  private swimWavePhase = 0;
  private swimSpeed = 0;
  private idleBreezePhase = 0;

  private atlas?: TextureAtlas;
  private heldAnchor = new THREE.Group();
  private heldSwordGroup = new THREE.Group();
  private heldToolGroup = new THREE.Group();
  private builtToolKey = '';
  private heldSwordBladeMat!: THREE.MeshStandardMaterial;
  private heldSwordGuardMat!: THREE.MeshStandardMaterial;
  private heldBlockMesh!: THREE.Mesh;
  private heldBlockMat!: THREE.MeshLambertMaterial;
  private currentHeldItemId = -1;
  private actualPlayerHeldItemId = BLOCKS.SWORD_DIAMOND;

  public droneActive = false;
  private droneTargetPos = new THREE.Vector3();
  private droneTargetYaw = 0;
  private droneRotors: THREE.Mesh[] = [];
  private droneBeaconMat!: THREE.MeshStandardMaterial;
  private droneNameplate!: THREE.Sprite;
  private droneNameTex!: THREE.CanvasTexture;
  private droneMaterials: THREE.Material[] = [];

  private shirtMat: THREE.MeshLambertMaterial;
  private pantsMat: THREE.MeshLambertMaterial;
  private skinMat: THREE.MeshLambertMaterial;
  private hairMat: THREE.MeshLambertMaterial;
  private faceMat: THREE.MeshLambertMaterial;
  private hatMat: THREE.MeshLambertMaterial;

  private nameplate: THREE.Sprite;
  private nameTex: THREE.CanvasTexture;
  private faceTex: THREE.CanvasTexture;

  public currentPos = new THREE.Vector3();
  public playerName = 'Oyuncu';
  public isSpeaking = false;
  public currentOutfitId: OutfitId = 'casual';
  private targetPos = new THREE.Vector3();
  private targetYaw = 0;
  private targetPitch = 0;
  private targetHeadYaw = 0;
  private isMoving = false;
  private pose: PlayerPose = 'stand';
  private walkPhase = 0;
  private swingTimer = 0;

  private uniqueGeometries: THREE.BufferGeometry[] = [];
  private accessoryMaterials: THREE.Material[] = [];
  private outfitMaterials: THREE.Material[] = [];
  private materials: THREE.Material[] = [];

  constructor(data: RemotePlayerData, atlas?: TextureAtlas) {
    this.id = data.id;
    this.atlas = atlas;
    this.playerName = data.name || 'Oyuncu';
    this.targetPos.set(data.x, data.y, data.z);
    this.currentPos.copy(this.targetPos);
    this.targetYaw = data.yaw || 0;
    this.targetPitch = data.pitch || 0;
    this.pose = data.pose ?? 'stand';
    this.root.position.copy(this.targetPos);

    const app: AvatarAppearance = {
      ...DEFAULT_APPEARANCE,
      ...(data.appearance ?? {}),
      shirtColor: data.appearance?.shirtColor || data.color || DEFAULT_APPEARANCE.shirtColor,
    };

    this.shirtMat = new THREE.MeshLambertMaterial({ color: app.shirtColor });
    this.pantsMat = new THREE.MeshLambertMaterial({ color: app.pantsColor });
    this.skinMat = new THREE.MeshLambertMaterial({ color: app.skinColor });
    this.hairMat = new THREE.MeshLambertMaterial({ color: app.hairColor });
    this.hatMat = new THREE.MeshLambertMaterial({ color: app.hatColor || app.shirtColor });
    this.faceTex = createFaceTexture(app);
    this.faceMat = new THREE.MeshLambertMaterial({ map: this.faceTex });

    this.materials.push(this.shirtMat, this.pantsMat, this.skinMat, this.hairMat, this.hatMat, this.faceMat);

    // 1. Legs
    const legGeo = AssetCache.getBoxGeo(0.22, 0.72, 0.22);

    const lLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    lLegMesh.position.y = -0.36;
    lLegMesh.castShadow = false;
    this.leftLeg.position.set(-0.12, 0.72, 0);
    this.leftLeg.add(lLegMesh, this.leftLegOutfitGroup);

    const rLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    rLegMesh.position.y = -0.36;
    rLegMesh.castShadow = false;
    this.rightLeg.position.set(0.12, 0.72, 0);
    this.rightLeg.add(rLegMesh, this.rightLegOutfitGroup);

    // 2. Torso
    const torsoGeo = AssetCache.getBoxGeo(0.48, 0.68, 0.24);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.shirtMat);
    torsoMesh.position.y = 1.06;
    torsoMesh.castShadow = false;

    // 3. Arms (sleeve + skin hand)
    const sleeveGeo = AssetCache.getBoxGeo(0.18, 0.42, 0.18);
    const handGeo = AssetCache.getBoxGeo(0.17, 0.22, 0.17);

    const lSleeve = new THREE.Mesh(sleeveGeo, this.shirtMat);
    lSleeve.position.y = -0.15;
    lSleeve.castShadow = false;
    const lHand = new THREE.Mesh(handGeo, this.skinMat);
    lHand.position.y = -0.46;
    this.leftArm.position.set(-0.34, 1.34, 0);
    this.leftArm.add(lSleeve, lHand, this.leftArmOutfitGroup);

    const rSleeve = new THREE.Mesh(sleeveGeo, this.shirtMat);
    rSleeve.position.y = -0.15;
    rSleeve.castShadow = false;
    const rHand = new THREE.Mesh(handGeo, this.skinMat);
    rHand.position.y = -0.46;
    this.rightArm.position.set(0.34, 1.34, 0);
    this.rightArm.add(rSleeve, rHand, this.rightArmOutfitGroup);

    // 3b. Held Item / Weapon Anchor on Right Hand
    this.heldAnchor.position.set(0, -0.52, -0.14);
    this.rightArm.add(this.heldAnchor);

    const heldBoxGeo = AssetCache.getBoxGeo(0.22, 0.22, 0.22);
    this.heldBlockMat = new THREE.MeshLambertMaterial({ color: '#4ead42' });
    this.materials.push(this.heldBlockMat);
    this.heldBlockMesh = new THREE.Mesh(heldBoxGeo, this.heldBlockMat);
    this.heldBlockMesh.rotation.set(0.18, 0.45, 0.08);
    this.heldAnchor.add(this.heldBlockMesh);

    this.heldSwordBladeMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      roughness: 0.25,
      metalness: 0.55,
    });
    this.heldSwordGuardMat = new THREE.MeshStandardMaterial({
      color: '#0e7490',
      roughness: 0.5,
      metalness: 0.3,
    });
    const swordHiltMat = AssetCache.getLambertMat('#5c3a1e');
    this.materials.push(this.heldSwordBladeMat, this.heldSwordGuardMat);

    const grip = new THREE.Mesh(AssetCache.getBoxGeo(0.05, 0.16, 0.05), swordHiltMat);
    grip.position.y = 0.04;
    const pommel = new THREE.Mesh(AssetCache.getBoxGeo(0.075, 0.045, 0.075), this.heldSwordGuardMat);
    pommel.position.y = -0.05;
    const guard = new THREE.Mesh(AssetCache.getBoxGeo(0.20, 0.045, 0.07), this.heldSwordGuardMat);
    guard.position.y = 0.13;
    const blade = new THREE.Mesh(AssetCache.getBoxGeo(0.075, 0.46, 0.032), this.heldSwordBladeMat);
    blade.position.y = 0.37;

    this.heldSwordGroup.add(grip, pommel, guard, blade);
    this.heldSwordGroup.rotation.set(-Math.PI * 0.38, 0, 0.08);
    this.heldSwordGroup.position.set(0, -0.02, -0.04);
    this.heldAnchor.add(this.heldSwordGroup);

    this.heldToolGroup.rotation.set(-Math.PI * 0.32, 0, 0.06);
    this.heldToolGroup.position.set(0, -0.02, -0.04);
    this.heldToolGroup.visible = false;
    this.heldAnchor.add(this.heldToolGroup);

    this.decorativeWandGroup.rotation.set(-Math.PI * 0.32, 0, 0.06);
    this.decorativeWandGroup.position.set(0, -0.02, -0.04);
    this.decorativeWandGroup.visible = false;
    this.heldAnchor.add(this.decorativeWandGroup);

    this.updateHeldItem(data.heldItemId ?? BLOCKS.SWORD_DIAMOND);

    // 4. Head + Hair Sway Pivots
    const headGeo = AssetCache.getBoxGeo(0.46, 0.46, 0.46);
    const headMesh = new THREE.Mesh(headGeo, [
      this.hairMat,
      this.hairMat,
      this.hairMat,
      this.skinMat,
      this.hairMat,
      this.faceMat,
    ]);
    headMesh.position.y = 0.23;
    headMesh.castShadow = false;
    this.headGroup.position.set(0, 1.4, 0);
    this.hairBackSwayGroup.position.set(0, 0.36, 0.23);
    this.hairLeftSwayGroup.position.set(-0.24, 0.36, 0);
    this.hairRightSwayGroup.position.set(0.24, 0.36, 0);
    this.headGroup.add(
      headMesh,
      this.hairAccessoryGroup,
      this.hairBackSwayGroup,
      this.hairLeftSwayGroup,
      this.hairRightSwayGroup,
      this.hatAccessoryGroup,
      this.headOutfitGroup,
      this.astronautHelmetGroup
    );

    this.wingLeftGroup.position.set(-0.14, 1.15, 0.16);
    this.wingRightGroup.position.set(0.14, 1.15, 0.16);

    this._buildCustomAccessories(app);
    this._buildOutfit(app.outfitId ?? 'casual');
    this._buildModAttachments();

    // 5. Floating Nameplate
    this.nameTex = createNameplateTexture(data.name || 'Oyuncu');
    const spriteMat = new THREE.SpriteMaterial({
      map: this.nameTex,
      transparent: true,
      depthTest: false,
    });
    this.materials.push(spriteMat);
    this.nameplate = new THREE.Sprite(spriteMat);
    this.nameplate.position.set(0, 2.48, 0);
    this.nameplate.scale.set(1.3, 0.32, 1);

    this.bodyGroup.add(
      this.leftLeg,
      this.rightLeg,
      this.mermaidTailGroup,
      this.mermaidNecklaceGroup,
      this.decorativeNecklaceGroup,
      torsoMesh,
      this.torsoOutfitGroup,
      this.studioCustomGroup,
      this.wingLeftGroup,
      this.wingRightGroup,
      this.leftArm,
      this.rightArm,
      this.headGroup,
      this.parachuteGroup
    );
    this.root.add(this.bodyGroup, this.peerVehicleGroup, this.nameplate);

    this._applyModStates({
      isMermaidTransformed: data.isMermaidTransformed,
      astronautHelmetOn: data.astronautHelmetOn,
      mermaidNecklaceOn: data.mermaidNecklaceOn,
      mermaidNecklaceColor: data.mermaidNecklaceColor,
      parachuteActive: data.parachuteActive,
      ridingVehicleType: data.ridingVehicleType,
    });

    this._buildDroneModel();
    if (data.droneActive) {
      this.setDroneState(true, data.droneX ?? data.x, data.droneY ?? data.y + 3, data.droneZ ?? data.z, data.droneYaw ?? 0);
    }
    if (data.budgie) {
      this.setBudgieState(
        decodeBudgieState(data.budgie.s),
        data.budgie.x,
        data.budgie.y,
        data.budgie.z,
        data.budgie.yaw,
        data.budgie.p
      );
    }
  }

  private _buildModAttachments(): void {
    // A) Shimmering 3D Mermaid Tail + Articulated Fin (Mermod 3-joint tail)
    const scaleMainMat = AssetCache.getStandardMat('#06b6d4', {
      roughness: 0.25,
      metalness: 0.35,
      emissive: '#0891b2',
      emissiveIntensity: 0.24,
    });
    const scaleLightMat = AssetCache.getStandardMat('#5eead4', {
      roughness: 0.2,
      metalness: 0.3,
      emissive: '#2dd4bf',
      emissiveIntensity: 0.30,
    });

    this.mermaidTailGroup.position.set(0, 0.72, 0);
    this.mermaidBeltMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.50, 0.10, 0.28), scaleLightMat);
    this.mermaidBeltMesh.position.set(0, 0.02, 0);
    this.mermaidTailUpperMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.34, 0.24), scaleMainMat);
    this.mermaidTailUpperMesh.position.set(0, -0.18, 0.02);
    this.mermaidTailGroup.add(this.mermaidBeltMesh, this.mermaidTailUpperMesh);

    this.mermaidTailMid.position.set(0, -0.35, 0.04);
    this.mermaidTailMidMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.36, 0.32, 0.20), scaleLightMat);
    this.mermaidTailMidMesh.position.set(0, -0.14, 0.04);
    this.mermaidTailMid.add(this.mermaidTailMidMesh);
    this.mermaidTailGroup.add(this.mermaidTailMid);

    this.mermaidTailFin.position.set(0, -0.31, 0.06);
    this.mermaidTailLowerMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.24, 0.22, 0.14), scaleMainMat);
    this.mermaidTailLowerMesh.position.set(0, -0.08, 0.04);
    this.mermaidFlukeLeftMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.24, 0.06), scaleLightMat);
    this.mermaidFlukeLeftMesh.position.set(-0.16, -0.23, 0.08);
    this.mermaidFlukeLeftMesh.rotation.z = 0.34;
    this.mermaidFlukeRightMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.28, 0.24, 0.06), scaleLightMat);
    this.mermaidFlukeRightMesh.position.set(0.16, -0.23, 0.08);
    this.mermaidFlukeRightMesh.rotation.z = -0.34;
    this.mermaidTailFin.add(this.mermaidTailLowerMesh, this.mermaidFlukeLeftMesh, this.mermaidFlukeRightMesh);
    this.mermaidTailMid.add(this.mermaidTailFin);
    this.mermaidTailGroup.visible = false;

    // B) Mermod Magical Mermaid Necklace (Sihirli Deniz Kızı Kolyesi)
    const necklaceGemMat = AssetCache.getStandardMat('#22d3ee', {
      roughness: 0.12,
      metalness: 0.35,
      emissive: '#06b6d4',
      emissiveIntensity: 0.95,
    });
    const necklaceBandMat = AssetCache.getStandardMat('#0284c7', { roughness: 0.3, metalness: 0.4 });
    const goldClaspMat = AssetCache.getStandardMat('#facc15', { roughness: 0.25, metalness: 0.7 });
    this.mermaidChokerMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.38, 0.05, 0.26), necklaceBandMat);
    this.mermaidChokerMesh.position.set(0, 1.34, 0.0);
    this.mermaidGemMesh = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.14, 0.08), necklaceGemMat);
    this.mermaidGemMesh.position.set(0, 1.20, -0.14);
    const clasp = new THREE.Mesh(AssetCache.getBoxGeo(0.14, 0.04, 0.06), goldClaspMat);
    clasp.position.set(0, 1.28, -0.13);
    this.mermaidNecklaceGroup.add(this.mermaidChokerMesh, this.mermaidGemMesh, clasp);
    this.mermaidNecklaceGroup.visible = false;
    this._applyMermaidColor(this.mermaidNecklaceColor);

    // C) Astronaut Helmet (white frame + transparent visor)
    const astroWhiteMat = AssetCache.getStandardMat('#f8fafc', { roughness: 0.35, metalness: 0.15 });
    const astroVisorMat = AssetCache.getStandardMat('#38bdf8', {
      transparent: true,
      opacity: 0.42,
      roughness: 0.1,
      metalness: 0.3,
    });
    const hTop = new THREE.Mesh(AssetCache.getBoxGeo(0.58, 0.08, 0.58), astroWhiteMat);
    hTop.position.set(0, 0.48, 0);
    const hBack = new THREE.Mesh(AssetCache.getBoxGeo(0.58, 0.50, 0.10), astroWhiteMat);
    hBack.position.set(0, 0.23, 0.24);
    const hLeft = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.50, 0.54), astroWhiteMat);
    hLeft.position.set(-0.26, 0.23, 0);
    const hRight = new THREE.Mesh(AssetCache.getBoxGeo(0.08, 0.50, 0.54), astroWhiteMat);
    hRight.position.set(0.26, 0.23, 0);
    const hChin = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.07, 0.56), astroWhiteMat);
    hChin.position.set(0, 0.0, 0);
    const visor = new THREE.Mesh(AssetCache.getBoxGeo(0.48, 0.38, 0.05), astroVisorMat);
    visor.position.set(0, 0.24, -0.26);
    this.astronautHelmetGroup.add(hTop, hBack, hLeft, hRight, hChin, visor);
    this.astronautHelmetGroup.visible = false;

    // D) 3D Parachute Canopy
    const canopyRed = AssetCache.getLambertMat('#ef4444');
    const canopyYellow = AssetCache.getLambertMat('#facc15');
    const canopyBlue = AssetCache.getLambertMat('#38bdf8');
    const cordMat = AssetCache.getLambertMat('#e2e8f0');

    const pCenter = new THREE.Mesh(AssetCache.getBoxGeo(0.75, 0.12, 1.3), canopyYellow);
    pCenter.position.set(0, 2.75, 0);
    const pLeft = new THREE.Mesh(AssetCache.getBoxGeo(0.65, 0.12, 1.2), canopyRed);
    pLeft.position.set(-0.66, 2.62, 0);
    pLeft.rotation.z = 0.34;
    const pRight = new THREE.Mesh(AssetCache.getBoxGeo(0.65, 0.12, 1.2), canopyBlue);
    pRight.position.set(0.66, 2.62, 0);
    pRight.rotation.z = -0.34;
    this.parachuteGroup.add(pCenter, pLeft, pRight);

    const cordOffsets: Array<[number, number, number]> = [
      [-0.78, 0.44, 0.35],
      [0.78, 0.44, -0.35],
      [-0.78, -0.44, 0.35],
      [0.78, -0.44, -0.35],
    ];
    for (const [cx, cz, rz] of cordOffsets) {
      const cord = new THREE.Mesh(AssetCache.getBoxGeo(0.03, 1.4, 0.03), cordMat);
      cord.position.set(cx * 0.58, 1.98, cz * 0.55);
      cord.rotation.z = rz;
      this.parachuteGroup.add(cord);
    }
    this.parachuteGroup.visible = false;

    // E) Compact Peer Vehicle Meshes (for remote players driving/flying)
    const carRed = AssetCache.getStandardMat('#ef4444', { roughness: 0.3, metalness: 0.25 });
    const tireDark = AssetCache.getLambertMat('#0f172a');
    const carBody = new THREE.Mesh(AssetCache.getBoxGeo(1.15, 0.36, 1.85), carRed);
    carBody.position.set(0, 0.34, 0);
    this.peerCarGroup.add(carBody);
    for (const [wx, wz] of [
      [-0.58, -0.58],
      [0.58, -0.58],
      [-0.58, 0.58],
      [0.58, 0.58],
    ]) {
      const w = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.32, 0.32), tireDark);
      w.position.set(wx, 0.16, wz);
      this.peerCarGroup.add(w);
    }
    this.peerCarGroup.visible = false;

    const hoverMat = AssetCache.getStandardMat('#a855f7', { roughness: 0.25, metalness: 0.4 });
    const hoverNeon = AssetCache.getStandardMat('#22d3ee', {
      emissive: '#06b6d4',
      emissiveIntensity: 0.8,
    });
    const hbDeck = new THREE.Mesh(AssetCache.getBoxGeo(0.56, 0.10, 1.45), hoverMat);
    hbDeck.position.set(0, 0.20, 0);
    const hbGlow = new THREE.Mesh(AssetCache.getBoxGeo(0.60, 0.05, 1.2), hoverNeon);
    hbGlow.position.set(0, 0.16, 0);
    this.peerHoverboardGroup.add(hbDeck, hbGlow);
    this.peerHoverboardGroup.visible = false;

    const rocketWhite = AssetCache.getStandardMat('#f8fafc', { roughness: 0.3 });
    const rocketOrange = AssetCache.getStandardMat('#f97316', { roughness: 0.35 });
    const rBody = new THREE.Mesh(AssetCache.getBoxGeo(0.95, 1.8, 0.95), rocketWhite);
    rBody.position.set(0, 1.15, 0);
    const rNose = new THREE.Mesh(AssetCache.getBoxGeo(0.65, 0.5, 0.65), rocketOrange);
    rNose.position.set(0, 2.25, 0);
    this.peerRocketGroup.add(rBody, rNose);
    this.peerRocketGroup.visible = false;

    this.peerVehicleGroup.add(this.peerCarGroup, this.peerHoverboardGroup, this.peerRocketGroup);
    this.peerVehicleGroup.visible = false;
  }

  private _applyMermaidColor(color: MermaidNecklaceColor): void {
    const v = MERMAID_NECKLACE_VARIANTS.find((item) => item.color === color) || MERMAID_NECKLACE_VARIANTS[0];
    this.mermaidNecklaceColor = v.color;

    const mainMat = AssetCache.getStandardMat(v.mainHex, {
      roughness: 0.25,
      metalness: 0.35,
      emissive: v.mainHex,
      emissiveIntensity: 0.24,
    });
    const lightMat = AssetCache.getStandardMat(v.lightHex, {
      roughness: 0.2,
      metalness: 0.3,
      emissive: v.lightHex,
      emissiveIntensity: 0.28,
    });
    const gemMat = AssetCache.getStandardMat(v.gemHex, {
      roughness: 0.12,
      metalness: 0.35,
      emissive: v.gemHex,
      emissiveIntensity: 0.95,
    });
    const bandMat = AssetCache.getStandardMat(v.bandHex, { roughness: 0.3, metalness: 0.4 });

    if (this.mermaidChokerMesh) this.mermaidChokerMesh.material = bandMat;
    if (this.mermaidGemMesh) this.mermaidGemMesh.material = gemMat;
    if (this.mermaidBeltMesh) this.mermaidBeltMesh.material = lightMat;
    if (this.mermaidTailUpperMesh) this.mermaidTailUpperMesh.material = mainMat;
    if (this.mermaidTailMidMesh) this.mermaidTailMidMesh.material = lightMat;
    if (this.mermaidTailLowerMesh) this.mermaidTailLowerMesh.material = mainMat;
    if (this.mermaidFlukeLeftMesh) this.mermaidFlukeLeftMesh.material = lightMat;
    if (this.mermaidFlukeRightMesh) this.mermaidFlukeRightMesh.material = lightMat;
  }

  private _applyModStates(state: {
    isMermaidTransformed?: boolean;
    astronautHelmetOn?: boolean;
    mermaidNecklaceOn?: boolean;
    mermaidNecklaceColor?: MermaidNecklaceColor;
    parachuteActive?: boolean;
    ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
  }): void {
    if (typeof state.isMermaidTransformed === 'boolean') {
      this.isMermaidTransformed = state.isMermaidTransformed;
      this.mermaidTailGroup.visible = state.isMermaidTransformed;
      this.leftLeg.visible = !state.isMermaidTransformed;
      this.rightLeg.visible = !state.isMermaidTransformed;
    }

    if (state.mermaidNecklaceColor && state.mermaidNecklaceColor !== this.mermaidNecklaceColor) {
      this._applyMermaidColor(state.mermaidNecklaceColor);
    }

    if (typeof state.mermaidNecklaceOn === 'boolean') {
      this.mermaidNecklaceOn = state.mermaidNecklaceOn;
    }
    this.mermaidNecklaceGroup.visible = this.mermaidNecklaceOn;
    this.decorativeNecklaceGroup.visible = !this.mermaidNecklaceOn;

    if (typeof state.astronautHelmetOn === 'boolean') {
      this.astronautHelmetOn = state.astronautHelmetOn;
      this.astronautHelmetGroup.visible = state.astronautHelmetOn;
    }
    if (typeof state.parachuteActive === 'boolean') {
      this.parachuteActive = state.parachuteActive;
      this.parachuteGroup.visible = state.parachuteActive;
    }
    if (state.ridingVehicleType) {
      this.ridingVehicleType = state.ridingVehicleType;
      this.peerVehicleGroup.visible = state.ridingVehicleType !== 'none';
      this.peerCarGroup.visible = state.ridingVehicleType === 'car';
      this.peerHoverboardGroup.visible = state.ridingVehicleType === 'hoverboard';
      this.peerRocketGroup.visible = state.ridingVehicleType === 'rocket';
    }
  }

  private _buildDroneModel(): void {
    const bodyMat = AssetCache.getStandardMat('#1e293b', { metalness: 0.55, roughness: 0.35 });
    const accentMat = AssetCache.getStandardMat('#38bdf8', {
      emissive: '#0284c7',
      emissiveIntensity: 0.45,
    });
    const rotorMat = AssetCache.getLambertMat('#e2e8f0');
    this.droneBeaconMat = new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#ec4899',
      emissiveIntensity: 0.8,
    });
    this.droneMaterials.push(this.droneBeaconMat);

    const core = new THREE.Mesh(AssetCache.getBoxGeo(0.46, 0.16, 0.54), bodyMat);
    const cam = new THREE.Mesh(AssetCache.getBoxGeo(0.18, 0.14, 0.16), accentMat);
    cam.position.set(0, -0.07, -0.28);
    const beacon = new THREE.Mesh(AssetCache.getBoxGeo(0.12, 0.08, 0.12), this.droneBeaconMat);
    beacon.position.set(0, 0.11, 0);
    this.droneRoot.add(core, cam, beacon);

    const armGeo = AssetCache.getBoxGeo(0.36, 0.06, 0.07);
    const rotorGeo = AssetCache.getBoxGeo(0.44, 0.025, 0.07);
    const armCoords: Array<[number, number, number]> = [
      [-0.32, 0.02, -0.30],
      [0.32, 0.02, -0.30],
      [-0.32, 0.02, 0.30],
      [0.32, 0.02, 0.30],
    ];
    for (const [ax, ay, az] of armCoords) {
      const arm = new THREE.Mesh(armGeo, bodyMat);
      arm.position.set(ax * 0.65, ay, az * 0.65);
      arm.rotation.y = Math.atan2(ax, az) + Math.PI / 2;
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.set(ax, ay + 0.06, az);
      this.droneRotors.push(rotor);
      this.droneRoot.add(arm, rotor);
    }

    this.droneNameTex = createNameplateTexture(`${this.playerName} Dron`);
    const droneSpriteMat = new THREE.SpriteMaterial({
      map: this.droneNameTex,
      transparent: true,
      depthTest: false,
    });
    this.droneMaterials.push(droneSpriteMat);
    this.droneNameplate = new THREE.Sprite(droneSpriteMat);
    this.droneNameplate.position.set(0, 0.52, 0);
    this.droneNameplate.scale.set(1.25, 0.3, 1);
    this.droneRoot.add(this.droneNameplate);

    this.droneRoot.visible = false;
  }

  public setDroneState(active: boolean, x?: number, y?: number, z?: number, yaw?: number): void {
    const wasActive = this.droneActive;
    this.droneActive = active;
    this.droneRoot.visible = active;

    if (active) {
      if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
        if (!wasActive || this.droneTargetPos.lengthSq() === 0) {
          this.droneRoot.position.set(x, y, z);
        }
        this.droneTargetPos.set(x, y, z);
      }
      if (typeof yaw === 'number') {
        this.droneTargetYaw = yaw;
        if (!wasActive) this.droneRoot.rotation.y = yaw;
      }
      this._applyHeldItemVisual(BLOCKS.DRONE_ITEM);
    } else if (wasActive) {
      this._applyHeldItemVisual(this.actualPlayerHeldItemId);
    }
  }

  public setBudgieState(
    state: BudgieState,
    x: number,
    y: number,
    z: number,
    yaw: number,
    phraseIdx?: number
  ): void {
    if (!this.remoteBudgie) {
      this.remoteBudgie = new VoxelBudgie(this.budgieRoot, true);
    }
    this.remoteBudgie.setRemoteState(state, x, y, z, yaw, phraseIdx);
  }

  public setShowNameplate(visible: boolean): void {
    this.nameplate.visible = visible;
  }

  private _clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private _addBox(
    group: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotZ = 0,
    rotX = 0,
    rotY = 0
  ): THREE.Mesh {
    const geo = AssetCache.getBoxGeo(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rotZ) mesh.rotation.z = rotZ;
    if (rotX) mesh.rotation.x = rotX;
    if (rotY) mesh.rotation.y = rotY;
    group.add(mesh);
    return mesh;
  }

  private _buildOutfit(outfitId: OutfitId): void {
    this.currentOutfitId = outfitId;
    this._clearGroup(this.headOutfitGroup);
    this._clearGroup(this.torsoOutfitGroup);
    this._clearGroup(this.leftArmOutfitGroup);
    this._clearGroup(this.rightArmOutfitGroup);
    this._clearGroup(this.leftLegOutfitGroup);
    this._clearGroup(this.rightLegOutfitGroup);
    this.outfitMaterials.forEach((m) => m.dispose());
    this.outfitMaterials = [];

    if (outfitId === 'casual') return;

    const addBox = (
      group: THREE.Group,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material
    ) => this._addBox(group, w, h, d, x, y, z, mat);

    if (outfitId === 'knight' || outfitId === 'diamond_armor') {
      const isDiamond = outfitId === 'diamond_armor';
      const primaryMat = AssetCache.getStandardMat(isDiamond ? '#06b6d4' : '#cbd5e1', {
        metalness: isDiamond ? 0.55 : 0.72,
        roughness: isDiamond ? 0.22 : 0.3,
      });
      const trimMat = AssetCache.getStandardMat(isDiamond ? '#a5f3fc' : '#64748b', {
        metalness: 0.65,
        roughness: 0.25,
      });
      const darkMat = AssetCache.getLambertMat(isDiamond ? '#0e7490' : '#334155');

      addBox(this.headOutfitGroup, 0.52, 0.14, 0.52, 0, 0.44, 0, primaryMat);
      addBox(this.headOutfitGroup, 0.10, 0.24, 0.50, -0.22, 0.26, 0.01, primaryMat);
      addBox(this.headOutfitGroup, 0.10, 0.24, 0.50, 0.22, 0.26, 0.01, primaryMat);
      addBox(this.headOutfitGroup, 0.52, 0.34, 0.10, 0, 0.26, 0.22, primaryMat);
      addBox(this.headOutfitGroup, 0.10, 0.14, 0.30, 0, 0.54, 0, trimMat);

      addBox(this.torsoOutfitGroup, 0.53, 0.56, 0.29, 0, 1.10, 0, primaryMat);
      addBox(this.torsoOutfitGroup, 0.54, 0.10, 0.30, 0, 0.78, 0, darkMat);
      addBox(this.torsoOutfitGroup, 0.16, 0.16, 0.04, 0, 1.16, -0.15, trimMat);

      addBox(this.leftArmOutfitGroup, 0.23, 0.18, 0.23, -0.02, -0.04, 0, primaryMat);
      addBox(this.rightArmOutfitGroup, 0.23, 0.18, 0.23, 0.02, -0.04, 0, primaryMat);
      addBox(this.leftArmOutfitGroup, 0.20, 0.20, 0.20, 0, -0.36, 0, trimMat);
      addBox(this.rightArmOutfitGroup, 0.20, 0.20, 0.20, 0, -0.36, 0, trimMat);

      addBox(this.leftLegOutfitGroup, 0.25, 0.32, 0.25, 0, -0.24, 0, primaryMat);
      addBox(this.rightLegOutfitGroup, 0.25, 0.32, 0.25, 0, -0.24, 0, primaryMat);
      addBox(this.leftLegOutfitGroup, 0.26, 0.20, 0.27, 0, -0.60, -0.02, darkMat);
      addBox(this.rightLegOutfitGroup, 0.26, 0.20, 0.27, 0, -0.60, -0.02, darkMat);
    } else if (outfitId === 'farmer') {
      const strawMat = AssetCache.getLambertMat('#eab308');
      const strawBandMat = AssetCache.getLambertMat('#92400e');
      const denimMat = this.pantsMat;
      const plaidMat = this.shirtMat;

      addBox(this.headOutfitGroup, 0.72, 0.05, 0.72, 0, 0.44, 0, strawMat);
      addBox(this.headOutfitGroup, 0.48, 0.14, 0.48, 0, 0.51, 0, strawMat);
      addBox(this.headOutfitGroup, 0.50, 0.05, 0.50, 0, 0.47, 0, strawBandMat);

      addBox(this.torsoOutfitGroup, 0.50, 0.66, 0.26, 0, 1.06, 0, plaidMat);
      addBox(this.torsoOutfitGroup, 0.51, 0.36, 0.28, 0, 0.90, 0, denimMat);
      addBox(this.torsoOutfitGroup, 0.10, 0.32, 0.28, -0.14, 1.22, 0, denimMat);
      addBox(this.torsoOutfitGroup, 0.10, 0.32, 0.28, 0.14, 1.22, 0, denimMat);
      addBox(this.torsoOutfitGroup, 0.22, 0.16, 0.04, 0, 0.96, -0.15, strawMat);
      addBox(this.leftLegOutfitGroup, 0.24, 0.68, 0.24, 0, -0.35, 0, denimMat);
      addBox(this.rightLegOutfitGroup, 0.24, 0.68, 0.24, 0, -0.35, 0, denimMat);
    } else if (outfitId === 'explorer') {
      const jacketMat = this.shirtMat;
      const khakiMat = this.pantsMat;
      const packMat = AssetCache.getLambertMat('#451a03');
      const buckleMat = AssetCache.getLambertMat('#f59e0b');

      addBox(this.headOutfitGroup, 0.64, 0.05, 0.64, 0, 0.44, 0, khakiMat);
      addBox(this.headOutfitGroup, 0.46, 0.14, 0.46, 0, 0.51, 0, khakiMat);
      addBox(this.headOutfitGroup, 0.48, 0.04, 0.48, 0, 0.47, 0, packMat);

      addBox(this.torsoOutfitGroup, 0.51, 0.68, 0.27, 0, 1.06, 0, jacketMat);
      addBox(this.torsoOutfitGroup, 0.52, 0.08, 0.28, 0, 0.78, 0, packMat);
      addBox(this.torsoOutfitGroup, 0.10, 0.08, 0.04, 0, 0.78, -0.15, buckleMat);
      addBox(this.torsoOutfitGroup, 0.36, 0.46, 0.16, 0, 1.08, 0.20, packMat);
      addBox(this.torsoOutfitGroup, 0.30, 0.10, 0.04, 0, 1.20, 0.28, buckleMat);
      addBox(this.leftArmOutfitGroup, 0.20, 0.42, 0.20, 0, -0.15, 0, jacketMat);
      addBox(this.rightArmOutfitGroup, 0.20, 0.42, 0.20, 0, -0.15, 0, jacketMat);
      addBox(this.leftLegOutfitGroup, 0.24, 0.68, 0.24, 0, -0.35, 0, khakiMat);
      addBox(this.rightLegOutfitGroup, 0.24, 0.68, 0.24, 0, -0.35, 0, khakiMat);
    } else if (outfitId === 'super_explorer') {
      const goldMat = AssetCache.getStandardMat('#facc15', {
        metalness: 0.72,
        roughness: 0.22,
      });
      const royalMat = AssetCache.getLambertMat('#7c3aed');
      const capeMat = AssetCache.getLambertMat('#0284c7');
      const gemMat = AssetCache.getStandardMat('#22d3ee', {
        emissive: '#0891b2',
        emissiveIntensity: 0.35,
        metalness: 0.4,
        roughness: 0.2,
      });

      addBox(this.headOutfitGroup, 0.50, 0.08, 0.50, 0, 0.47, 0, goldMat);
      addBox(this.headOutfitGroup, 0.09, 0.11, 0.09, -0.18, 0.55, -0.18, goldMat);
      addBox(this.headOutfitGroup, 0.09, 0.11, 0.09, 0.18, 0.55, -0.18, goldMat);
      addBox(this.headOutfitGroup, 0.09, 0.11, 0.09, -0.18, 0.55, 0.18, goldMat);
      addBox(this.headOutfitGroup, 0.09, 0.11, 0.09, 0.18, 0.55, 0.18, goldMat);
      addBox(this.headOutfitGroup, 0.12, 0.14, 0.09, 0, 0.56, -0.20, goldMat);
      addBox(this.headOutfitGroup, 0.07, 0.07, 0.04, 0, 0.52, -0.25, gemMat);

      addBox(this.torsoOutfitGroup, 0.52, 0.68, 0.27, 0, 1.06, 0, royalMat);
      addBox(this.torsoOutfitGroup, 0.53, 0.09, 0.28, 0, 0.78, 0, goldMat);
      addBox(this.torsoOutfitGroup, 0.16, 0.16, 0.04, 0, 1.15, -0.15, goldMat);
      addBox(this.torsoOutfitGroup, 0.08, 0.08, 0.05, 0, 1.15, -0.16, gemMat);
      addBox(this.torsoOutfitGroup, 0.46, 0.64, 0.06, 0, 1.04, 0.17, capeMat);

      addBox(this.leftArmOutfitGroup, 0.22, 0.14, 0.22, -0.01, -0.04, 0, goldMat);
      addBox(this.rightArmOutfitGroup, 0.22, 0.14, 0.22, 0.01, -0.04, 0, goldMat);
      addBox(this.leftLegOutfitGroup, 0.25, 0.22, 0.26, 0, -0.59, -0.02, goldMat);
      addBox(this.rightLegOutfitGroup, 0.25, 0.22, 0.26, 0, -0.59, -0.02, goldMat);
    } else if (outfitId === 'princess_royal' || outfitId === 'princess_mermaid' || outfitId === 'fairy_queen') {
      const isMermaidOutfit = outfitId === 'princess_mermaid';
      const isFairy = outfitId === 'fairy_queen';
      const bodiceMat = AssetCache.getStandardMat(
        isMermaidOutfit ? '#06b6d4' : isFairy ? '#a855f7' : '#ec4899',
        { roughness: 0.28, metalness: 0.22 }
      );
      const tulleMat = AssetCache.getStandardMat(
        isMermaidOutfit ? '#67e8f9' : isFairy ? '#e879f9' : '#fbcfe8',
        { roughness: 0.35, metalness: 0.18, emissive: isFairy ? '#c084fc' : '#f472b6', emissiveIntensity: 0.12 }
      );
      const goldTrimMat = AssetCache.getStandardMat('#fde047', { metalness: 0.72, roughness: 0.2 });

      // Sweetheart bodice & puffed princess sleeves
      addBox(this.torsoOutfitGroup, 0.51, 0.56, 0.27, 0, 1.08, 0, bodiceMat);
      addBox(this.torsoOutfitGroup, 0.52, 0.07, 0.28, 0, 0.80, 0, goldTrimMat);
      addBox(this.torsoOutfitGroup, 0.14, 0.14, 0.05, 0, 1.18, -0.15, tulleMat);
      addBox(this.leftArmOutfitGroup, 0.24, 0.18, 0.24, -0.01, -0.04, 0, tulleMat);
      addBox(this.rightArmOutfitGroup, 0.24, 0.18, 0.24, 0.01, -0.04, 0, tulleMat);

      // Multi-tiered royal skirt overlay
      addBox(this.torsoOutfitGroup, 0.58, 0.18, 0.36, 0, 0.70, 0, bodiceMat);
      addBox(this.torsoOutfitGroup, 0.72, 0.18, 0.44, 0, 0.54, 0, tulleMat);
      addBox(this.torsoOutfitGroup, 0.84, 0.16, 0.52, 0, 0.38, 0, bodiceMat);

      // Cute royal slippers
      addBox(this.leftLegOutfitGroup, 0.24, 0.14, 0.27, 0, -0.66, -0.02, goldTrimMat);
      addBox(this.rightLegOutfitGroup, 0.24, 0.14, 0.27, 0, -0.66, -0.02, goldTrimMat);
    }
  }

  private _buildCustomAccessories(app: AvatarAppearance): void {
    this._clearGroup(this.hairAccessoryGroup);
    this._clearGroup(this.hairBackSwayGroup);
    this._clearGroup(this.hairLeftSwayGroup);
    this._clearGroup(this.hairRightSwayGroup);
    this._clearGroup(this.hatAccessoryGroup);
    this._clearGroup(this.studioCustomGroup);
    this._clearGroup(this.wingLeftGroup);
    this._clearGroup(this.wingRightGroup);
    this._clearGroup(this.decorativeNecklaceGroup);
    this._clearGroup(this.decorativeWandGroup);
    this.accessoryMaterials.forEach((m) => m.dispose());
    this.accessoryMaterials = [];

    const addHairBox = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material = this.hairMat,
      rotZ = 0,
      rotX = 0
    ) => this._addBox(this.hairAccessoryGroup, w, h, d, x, y, z, mat, rotZ, rotX);

    const addSwayBack = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      rotZ = 0,
      rotX = 0
    ) => this._addBox(this.hairBackSwayGroup, w, h, d, x, y - 0.36, z - 0.23, mat, rotZ, rotX);

    const addSwaySide = (
      side: -1 | 1,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      rotZ = 0,
      rotX = 0
    ) => {
      const grp = side < 0 ? this.hairLeftSwayGroup : this.hairRightSwayGroup;
      this._addBox(grp, w, h, d, x - side * 0.24, y - 0.36, z, mat, rotZ, rotX);
    };

    const addHatBox = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      rotZ = 0,
      rotX = 0
    ) => this._addBox(this.hatAccessoryGroup, w, h, d, x, y, z, mat, rotZ, rotX);

    const addBodyBox = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      rotZ = 0,
      rotX = 0,
      rotY = 0
    ) => this._addBox(this.studioCustomGroup, w, h, d, x, y, z, mat, rotZ, rotX, rotY);

    // 1. Hair Styles & Finish (Matte, Glitter, Rainbow, Ombre)
    const style = app.hairStyle || 'short';
    const finish = app.hairFinish || 'matte';
    const bandMat = AssetCache.getLambertMat(app.hatAccentColor || '#f472b6');
    const secColor = app.hairSecondaryColor || '#f472b6';

    const mainHairMat: THREE.Material =
      finish === 'glitter'
        ? AssetCache.getStandardMat(app.hairColor, {
            roughness: 0.22,
            metalness: 0.28,
            emissive: app.hairColor,
            emissiveIntensity: 0.18,
          })
        : this.hairMat;

    const rainbowPalette = ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
    const getTipMat = (idx = 0): THREE.Material => {
      if (finish === 'rainbow') {
        const hex = rainbowPalette[idx % rainbowPalette.length];
        return AssetCache.getStandardMat(hex, {
          roughness: 0.26,
          metalness: 0.15,
          emissive: hex,
          emissiveIntensity: 0.18,
        });
      }
      if (finish === 'ombre') {
        return AssetCache.getStandardMat(secColor, { roughness: 0.35, metalness: 0.1 });
      }
      if (finish === 'glitter') {
        return AssetCache.getStandardMat(app.hairColor, {
          roughness: 0.18,
          metalness: 0.35,
          emissive: '#fbcfe8',
          emissiveIntensity: 0.22,
        });
      }
      return mainHairMat;
    };

    const sparkleGemMat = AssetCache.getStandardMat('#fef08a', {
      emissive: '#fde047',
      emissiveIntensity: 0.65,
      roughness: 0.15,
    });

    if (style === 'spiky') {
      const offsets: Array<[number, number]> = [
        [-0.14, -0.1],
        [0, -0.12],
        [0.14, -0.1],
        [-0.08, 0.08],
        [0.1, 0.08],
      ];
      offsets.forEach(([ox, oz], idx) => {
        addHairBox(0.12, 0.14, 0.12, ox, 0.51, oz, getTipMat(idx));
      });
    } else if (style === 'bob') {
      addSwaySide(-1, 0.08, 0.38, 0.44, -0.24, 0.22, 0.02, mainHairMat);
      addSwaySide(1, 0.08, 0.38, 0.44, 0.24, 0.22, 0.02, getTipMat(1));
      addSwayBack(0.50, 0.40, 0.08, 0, 0.22, 0.24, getTipMat(2));
    } else if (style === 'bangs') {
      addHairBox(0.48, 0.10, 0.08, 0, 0.40, -0.24, mainHairMat);
      addSwaySide(-1, 0.09, 0.34, 0.12, -0.23, 0.20, -0.12, getTipMat(0));
      addSwaySide(1, 0.09, 0.34, 0.12, 0.23, 0.20, -0.12, getTipMat(1));
      addSwayBack(0.50, 0.26, 0.10, 0, 0.28, 0.23, getTipMat(2));
    } else if (style === 'ponytail') {
      addHairBox(0.48, 0.09, 0.08, 0, 0.40, -0.23, mainHairMat);
      addHairBox(0.14, 0.14, 0.14, 0, 0.30, 0.27, bandMat);
      addSwayBack(0.16, 0.36, 0.16, 0, 0.14, 0.35, mainHairMat, 0, 0.16);
      addSwayBack(0.13, 0.28, 0.13, 0, -0.08, 0.40, getTipMat(3), 0, 0.08);
    } else if (style === 'braids') {
      addHairBox(0.48, 0.10, 0.08, 0, 0.40, -0.23, mainHairMat);
      addSwayBack(0.50, 0.32, 0.09, 0, 0.26, 0.24, mainHairMat);
      for (const side of [-1, 1] as const) {
        addSwaySide(side, 0.11, 0.24, 0.12, side * 0.26, 0.14, -0.02, mainHairMat);
        addSwaySide(side, 0.10, 0.22, 0.11, side * 0.26, -0.08, -0.05, getTipMat(side > 0 ? 2 : 0));
        addSwaySide(side, 0.12, 0.06, 0.12, side * 0.26, -0.18, -0.06, bandMat);
        addSwaySide(side, 0.09, 0.10, 0.09, side * 0.26, -0.24, -0.06, getTipMat(4));
      }
    } else if (style === 'long_wavy') {
      addHairBox(0.49, 0.10, 0.09, 0, 0.40, -0.24, mainHairMat);
      addSwaySide(-1, 0.08, 0.56, 0.32, -0.25, 0.08, 0.06, mainHairMat);
      addSwaySide(1, 0.08, 0.56, 0.32, 0.25, 0.08, 0.06, mainHairMat);
      addSwayBack(0.52, 0.54, 0.10, 0, 0.10, 0.25, mainHairMat);
      addSwayBack(0.48, 0.40, 0.10, 0, -0.28, 0.26, getTipMat(2));
    } else if (style === 'princess_updo') {
      // Regal top chignon bun + framing curls
      addHairBox(0.48, 0.09, 0.08, 0, 0.40, -0.23, mainHairMat);
      addHairBox(0.24, 0.20, 0.24, 0, 0.54, 0.06, getTipMat(1));
      addHairBox(0.28, 0.06, 0.28, 0, 0.47, 0.06, bandMat);
      addSwaySide(-1, 0.07, 0.30, 0.09, -0.23, 0.22, -0.14, getTipMat(0));
      addSwaySide(1, 0.07, 0.30, 0.09, 0.23, 0.22, -0.14, getTipMat(2));
    } else if (style === 'double_buns') {
      // Twin kawaii buns (Odango) + flowing ribbons
      addHairBox(0.48, 0.09, 0.08, 0, 0.40, -0.23, mainHairMat);
      for (const side of [-1, 1] as const) {
        addHairBox(0.18, 0.18, 0.18, side * 0.24, 0.51, 0.02, mainHairMat);
        addHairBox(0.20, 0.05, 0.20, side * 0.24, 0.44, 0.02, bandMat);
        addSwaySide(side, 0.08, 0.42, 0.10, side * 0.25, 0.14, 0.02, getTipMat(side > 0 ? 3 : 1));
      }
    } else if (style === 'twin_tails') {
      // Long swinging anime twin-tails
      addHairBox(0.48, 0.10, 0.08, 0, 0.40, -0.23, mainHairMat);
      addSwayBack(0.48, 0.22, 0.09, 0, 0.30, 0.23, mainHairMat);
      for (const side of [-1, 1] as const) {
        addHairBox(0.11, 0.11, 0.11, side * 0.27, 0.36, 0.04, bandMat);
        addSwaySide(side, 0.12, 0.40, 0.13, side * 0.31, 0.18, 0.07, mainHairMat, -side * 0.12);
        addSwaySide(side, 0.10, 0.36, 0.11, side * 0.34, -0.16, 0.09, getTipMat(side > 0 ? 4 : 0), -side * 0.06);
      }
    } else if (style === 'curled_princess') {
      // Voluminous princess drill curls & cascading back wave
      addHairBox(0.48, 0.10, 0.08, 0, 0.40, -0.24, mainHairMat);
      addSwayBack(0.54, 0.48, 0.12, 0, 0.12, 0.26, mainHairMat);
      addSwayBack(0.50, 0.36, 0.14, 0, -0.26, 0.27, getTipMat(2));
      for (const side of [-1, 1] as const) {
        addSwaySide(side, 0.12, 0.30, 0.14, side * 0.26, 0.18, -0.02, mainHairMat);
        addSwaySide(side, 0.14, 0.28, 0.15, side * 0.28, -0.08, 0.01, getTipMat(side > 0 ? 3 : 1));
      }
    } else if (style === 'mermaid_waves') {
      // Extra-long sweeping ocean waves down to tail/calves
      addHairBox(0.49, 0.10, 0.09, 0, 0.40, -0.24, mainHairMat);
      addSwaySide(-1, 0.09, 0.62, 0.28, -0.25, 0.04, 0.06, mainHairMat);
      addSwaySide(1, 0.09, 0.62, 0.28, 0.25, 0.04, 0.06, getTipMat(1));
      addSwayBack(0.54, 0.48, 0.11, 0, 0.12, 0.25, mainHairMat);
      addSwayBack(0.52, 0.42, 0.12, 0, -0.28, 0.26, getTipMat(3));
      addSwayBack(0.44, 0.32, 0.10, 0, -0.58, 0.27, getTipMat(4));
    } else if (style === 'pixie_side') {
      addHairBox(0.48, 0.12, 0.10, 0, 0.41, -0.22, mainHairMat);
      addSwaySide(-1, 0.08, 0.34, 0.16, -0.24, 0.22, -0.08, getTipMat(2));
      addSwayBack(0.48, 0.22, 0.08, 0, 0.28, 0.23, mainHairMat);
    } else if (style === 'hat') {
      addHairBox(0.50, 0.14, 0.50, 0, 0.48, 0, this.hatMat);
      addHairBox(0.50, 0.05, 0.22, 0, 0.43, -0.28, this.hatMat);
    }

    if (finish === 'glitter') {
      addSwayBack(0.06, 0.06, 0.03, -0.14, 0.12, 0.30, sparkleGemMat);
      addSwayBack(0.06, 0.06, 0.03, 0.14, -0.04, 0.31, sparkleGemMat);
    }

    // 2. Cute Hats, Tiaras, Flower Crowns & Hair Clips
    const hatAcc = app.hatAccessory || 'none';
    const hatMainCol = app.hatColor || '#1e1b2e';
    const hatAccentCol = app.hatAccentColor || '#f472b6';
    const hatPrimaryMat = AssetCache.getLambertMat(hatMainCol);
    const hatAccentMat = AssetCache.getLambertMat(hatAccentCol);
    const innerWhiteMat = AssetCache.getLambertMat('#fff1f2');
    const goldCrownMat = AssetCache.getStandardMat('#facc15', {
      metalness: 0.72,
      roughness: 0.22,
    });
    const silverTiaraMat = AssetCache.getStandardMat('#e2e8f0', {
      metalness: 0.85,
      roughness: 0.15,
    });
    const diamondGemMat = AssetCache.getStandardMat('#a5f3fc', {
      emissive: '#38bdf8',
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.2,
    });
    const gemCrownMat = AssetCache.getStandardMat(hatAccentCol, {
      emissive: hatAccentCol,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });

    if (hatAcc === 'kuromi_jester') {
      addHatBox(0.52, 0.12, 0.52, 0, 0.45, 0, hatPrimaryMat);
      addHatBox(0.52, 0.22, 0.10, 0, 0.34, 0.24, hatPrimaryMat);
      addHatBox(0.08, 0.24, 0.48, -0.24, 0.30, 0.02, hatPrimaryMat);
      addHatBox(0.08, 0.24, 0.48, 0.24, 0.30, 0.02, hatPrimaryMat);
      for (const side of [-1, 1]) {
        addHatBox(0.14, 0.22, 0.14, side * 0.19, 0.58, 0, hatPrimaryMat, -side * 0.28);
        addHatBox(0.10, 0.20, 0.10, side * 0.26, 0.74, 0, hatPrimaryMat, -side * 0.42);
        addHatBox(0.11, 0.11, 0.11, side * 0.32, 0.85, 0, hatAccentMat);
      }
      addHatBox(0.14, 0.12, 0.05, 0, 0.45, -0.27, hatAccentMat);
      addHatBox(0.04, 0.04, 0.06, -0.03, 0.45, -0.28, hatPrimaryMat);
      addHatBox(0.04, 0.04, 0.06, 0.03, 0.45, -0.28, hatPrimaryMat);
      addBodyBox(0.54, 0.08, 0.30, 0, 1.38, 0, hatPrimaryMat);
      addBodyBox(0.14, 0.08, 0.06, 0, 1.36, -0.16, hatAccentMat);
    } else if (hatAcc === 'cat_ears') {
      addHatBox(0.48, 0.05, 0.07, 0, 0.48, -0.02, hatAccentMat);
      for (const side of [-1, 1]) {
        addHatBox(0.14, 0.18, 0.09, side * 0.16, 0.55, -0.02, hatPrimaryMat, -side * 0.12);
        addHatBox(0.08, 0.11, 0.05, side * 0.16, 0.54, -0.05, hatAccentMat, -side * 0.12);
      }
    } else if (hatAcc === 'bunny_ears') {
      addHatBox(0.48, 0.05, 0.07, 0, 0.48, 0, hatAccentMat);
      for (const side of [-1, 1]) {
        addHatBox(0.12, 0.36, 0.10, side * 0.14, 0.65, 0.02, innerWhiteMat, -side * 0.10);
        addHatBox(0.06, 0.28, 0.06, side * 0.14, 0.64, -0.02, hatAccentMat, -side * 0.10);
      }
    } else if (hatAcc === 'princess_crown') {
      addHatBox(0.36, 0.07, 0.36, 0, 0.50, 0, goldCrownMat);
      addHatBox(0.07, 0.11, 0.07, -0.13, 0.56, -0.13, goldCrownMat);
      addHatBox(0.07, 0.11, 0.07, 0.13, 0.56, -0.13, goldCrownMat);
      addHatBox(0.10, 0.14, 0.07, 0, 0.58, -0.15, goldCrownMat);
      addHatBox(0.06, 0.06, 0.04, 0, 0.55, -0.18, gemCrownMat);
    } else if (hatAcc === 'diamond_tiara') {
      addHatBox(0.42, 0.05, 0.36, 0, 0.49, 0, silverTiaraMat);
      addHatBox(0.28, 0.08, 0.04, 0, 0.53, -0.18, silverTiaraMat);
      addHatBox(0.10, 0.14, 0.05, 0, 0.57, -0.18, silverTiaraMat);
      addHatBox(0.06, 0.08, 0.05, 0, 0.57, -0.21, diamondGemMat);
      addHatBox(0.045, 0.05, 0.04, -0.11, 0.54, -0.20, gemCrownMat);
      addHatBox(0.045, 0.05, 0.04, 0.11, 0.54, -0.20, gemCrownMat);
    } else if (hatAcc === 'flower_crown') {
      const vineMat = AssetCache.getLambertMat('#22c55e');
      const petalColors = ['#f472b6', '#facc15', '#c084fc', '#fb7185', '#38bdf8'];
      addHatBox(0.50, 0.045, 0.50, 0, 0.47, 0, vineMat);
      const flowerSpots: Array<[number, number]> = [
        [-0.18, -0.24],
        [-0.06, -0.25],
        [0.06, -0.25],
        [0.18, -0.24],
        [-0.24, -0.05],
        [0.24, -0.05],
      ];
      flowerSpots.forEach(([fx, fz], idx) => {
        const pMat = AssetCache.getLambertMat(petalColors[idx % petalColors.length]);
        addHatBox(0.09, 0.09, 0.06, fx, 0.50, fz, pMat);
        addHatBox(0.04, 0.04, 0.07, fx, 0.50, fz, sparkleGemMat);
      });
    } else if (hatAcc === 'princess_clips') {
      for (const side of [-1, 1]) {
        addHatBox(0.06, 0.08, 0.10, side * 0.24, 0.36, -0.12, hatAccentMat);
        addHatBox(0.05, 0.05, 0.06, side * 0.25, 0.36, -0.13, sparkleGemMat);
      }
    } else if (hatAcc === 'pearl_headband') {
      const pearlMat = AssetCache.getStandardMat('#fff7ed', { roughness: 0.15, metalness: 0.25 });
      addHatBox(0.49, 0.05, 0.07, 0, 0.48, -0.04, hatAccentMat);
      for (let i = -3; i <= 3; i++) {
        addHatBox(0.05, 0.05, 0.06, i * 0.07, 0.51, -0.04, pearlMat);
      }
    } else if (hatAcc === 'bear_hat') {
      addHatBox(0.50, 0.12, 0.50, 0, 0.46, 0, hatPrimaryMat);
      for (const side of [-1, 1]) {
        addHatBox(0.16, 0.16, 0.10, side * 0.21, 0.55, 0, hatPrimaryMat);
        addHatBox(0.09, 0.09, 0.06, side * 0.21, 0.55, -0.03, hatAccentMat);
      }
    } else if (hatAcc === 'big_bow') {
      addHatBox(0.16, 0.16, 0.10, -0.15, 0.53, -0.04, hatAccentMat, 0.18);
      addHatBox(0.16, 0.16, 0.10, 0.15, 0.53, -0.04, hatAccentMat, -0.18);
      addHatBox(0.10, 0.10, 0.12, 0, 0.52, -0.05, hatPrimaryMat);
    } else if (hatAcc === 'rainbow_crown') {
      addHatBox(0.42, 0.08, 0.42, 0, 0.50, 0, goldCrownMat);
      const spirePos: Array<[number, number]> = [
        [-0.16, -0.16],
        [0, -0.17],
        [0.16, -0.16],
        [-0.16, 0.14],
        [0, 0.16],
        [0.16, 0.14],
      ];
      spirePos.forEach(([sx, sz], idx) => {
        const gemMat = AssetCache.getStandardMat(rainbowPalette[idx % rainbowPalette.length], {
          emissive: rainbowPalette[idx % rainbowPalette.length],
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.3,
        });
        addHatBox(0.08, idx === 1 ? 0.18 : 0.13, 0.08, sx, idx === 1 ? 0.61 : 0.58, sz, gemMat);
      });
    } else if (hatAcc === 'ocean_princess_crown') {
      const seaGoldMat = AssetCache.getStandardMat('#fde047', { metalness: 0.75, roughness: 0.2 });
      const cyanGemMat = AssetCache.getStandardMat('#22d3ee', {
        emissive: '#0891b2',
        emissiveIntensity: 0.5,
        roughness: 0.15,
        metalness: 0.3,
      });
      const pearlBallMat = AssetCache.getStandardMat('#fff7ed', { roughness: 0.12, metalness: 0.2 });
      // Crown ring
      addHatBox(0.44, 0.06, 0.44, 0, 0.49, 0, seaGoldMat);
      // Pearls along rim
      for (let i = -2; i <= 2; i++) {
        addHatBox(0.05, 0.05, 0.05, i * 0.09, 0.51, -0.21, pearlBallMat);
      }
      // Starfish centerpiece
      addHatBox(0.12, 0.12, 0.05, 0, 0.56, -0.20, seaGoldMat);
      addHatBox(0.06, 0.06, 0.06, 0, 0.56, -0.22, cyanGemMat);
      // Dual side tiara arches
      addHatBox(0.07, 0.15, 0.06, -0.15, 0.58, -0.15, seaGoldMat);
      addHatBox(0.07, 0.15, 0.06, 0.15, 0.58, -0.15, seaGoldMat);
      addHatBox(0.05, 0.05, 0.05, -0.15, 0.67, -0.15, pearlBallMat);
      addHatBox(0.05, 0.05, 0.05, 0.15, 0.67, -0.15, pearlBallMat);
      // Center spire pearl
      addHatBox(0.06, 0.06, 0.06, 0, 0.64, -0.19, pearlBallMat);
    } else if (hatAcc === 'crystal_queen_crown') {
      const royalGoldMat = AssetCache.getStandardMat('#f59e0b', { metalness: 0.8, roughness: 0.18 });
      const amethystMat = AssetCache.getStandardMat('#c084fc', {
        emissive: '#9333ea',
        emissiveIntensity: 0.6,
        roughness: 0.15,
        metalness: 0.25,
      });
      const sapphireMat = AssetCache.getStandardMat('#38bdf8', {
        emissive: '#0284c7',
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.25,
      });
      // Tiered crystal crown ring
      addHatBox(0.42, 0.07, 0.42, 0, 0.50, 0, royalGoldMat);
      // Front tall faceted amethyst crystal spire
      addHatBox(0.10, 0.22, 0.06, 0, 0.62, -0.18, amethystMat);
      addHatBox(0.06, 0.08, 0.04, 0, 0.74, -0.18, sapphireMat);
      // Flanking crystal spires
      addHatBox(0.08, 0.18, 0.06, -0.14, 0.60, -0.15, sapphireMat);
      addHatBox(0.08, 0.18, 0.06, 0.14, 0.60, -0.15, sapphireMat);
      addHatBox(0.05, 0.06, 0.04, -0.14, 0.70, -0.15, amethystMat);
      addHatBox(0.05, 0.06, 0.04, 0.14, 0.70, -0.15, amethystMat);
      // Rear crystal crests
      addHatBox(0.07, 0.14, 0.06, -0.14, 0.58, 0.14, amethystMat);
      addHatBox(0.07, 0.14, 0.06, 0.14, 0.58, 0.14, amethystMat);
      addHatBox(0.08, 0.16, 0.06, 0, 0.59, 0.16, sapphireMat);
    }

    // 2b. Earrings
    const earrings = app.earrings || 'none';
    if (earrings !== 'none') {
      const eMat =
        earrings === 'pearl'
          ? AssetCache.getStandardMat('#fff7ed', { roughness: 0.12, metalness: 0.25 })
          : earrings === 'diamond'
            ? diamondGemMat
            : earrings === 'star'
              ? sparkleGemMat
              : gemCrownMat;
      for (const side of [-1, 1]) {
        addHatBox(0.05, 0.08, 0.05, side * 0.255, 0.16, -0.02, eMat);
      }
    }

    // 2c. Decorative Necklace (visible when Mermaid Necklace is not active)
    const neckStyle = app.necklaceAccessory || 'none';
    if (neckStyle !== 'none') {
      const bandColor = neckStyle === 'gold_locket' ? goldCrownMat : silverTiaraMat;
      const pendantMat =
        neckStyle === 'pearl_choker'
          ? AssetCache.getStandardMat('#fff7ed', { roughness: 0.12, metalness: 0.2 })
          : neckStyle === 'diamond_heart'
            ? diamondGemMat
            : neckStyle === 'gold_locket'
              ? goldCrownMat
              : gemCrownMat;
      this._addBox(this.decorativeNecklaceGroup, 0.36, 0.04, 0.25, 0, 1.35, 0, bandColor);
      this._addBox(this.decorativeNecklaceGroup, 0.10, 0.10, 0.05, 0, 1.24, -0.14, pendantMat);
    }
    this.decorativeNecklaceGroup.visible = !this.mermaidNecklaceOn;

    // 2d. Decorative Princess Wand / Scepter
    const wandStyle = app.wandAccessory || 'none';
    if (wandStyle !== 'none') {
      const stickMat = wandStyle === 'crystal_wand' ? silverTiaraMat : goldCrownMat;
      const tipMat =
        wandStyle === 'crystal_wand'
          ? diamondGemMat
          : wandStyle === 'heart_wand'
            ? gemCrownMat
            : sparkleGemMat;
      this._addBox(this.decorativeWandGroup, 0.04, 0.50, 0.04, 0, 0.20, 0, stickMat);
      this._addBox(this.decorativeWandGroup, 0.16, 0.16, 0.06, 0, 0.48, 0, tipMat);
      this._addBox(this.decorativeWandGroup, 0.10, 0.10, 0.09, 0, 0.48, 0, stickMat, Math.PI / 4);
      this.decorativeWandGroup.visible = true;
    } else {
      this.decorativeWandGroup.visible = false;
    }

    // Oyun Sahibi Tacı
    if (app.ownerCrown) {
      const crownY =
        hatAcc === 'kuromi_jester'
          ? 0.66
          : hatAcc === 'bunny_ears'
            ? 0.84
            : hatAcc === 'none'
              ? 0.51
              : 0.64;
      const crownScale = hatAcc === 'none' ? 1 : 0.78;
      const royalRubyMat = AssetCache.getStandardMat('#ec4899', {
        emissive: '#f472b6',
        emissiveIntensity: 0.45,
        roughness: 0.18,
      });
      const royalCyanMat = AssetCache.getStandardMat('#38bdf8', {
        emissive: '#38bdf8',
        emissiveIntensity: 0.4,
        roughness: 0.18,
      });
      addHatBox(0.34 * crownScale, 0.065 * crownScale, 0.34 * crownScale, 0, crownY, 0, goldCrownMat);
      addHatBox(0.065 * crownScale, 0.10 * crownScale, 0.065 * crownScale, -0.12 * crownScale, crownY + 0.06 * crownScale, -0.12 * crownScale, goldCrownMat);
      addHatBox(0.065 * crownScale, 0.10 * crownScale, 0.065 * crownScale, 0.12 * crownScale, crownY + 0.06 * crownScale, -0.12 * crownScale, goldCrownMat);
      addHatBox(0.085 * crownScale, 0.14 * crownScale, 0.065 * crownScale, 0, crownY + 0.08 * crownScale, -0.13 * crownScale, goldCrownMat);
      addHatBox(0.065 * crownScale, 0.09 * crownScale, 0.065 * crownScale, 0, crownY + 0.055 * crownScale, 0.13 * crownScale, goldCrownMat);
      addHatBox(0.055 * crownScale, 0.055 * crownScale, 0.03 * crownScale, 0, crownY + 0.05 * crownScale, -0.165 * crownScale, royalRubyMat);
      addHatBox(0.045 * crownScale, 0.045 * crownScale, 0.03 * crownScale, -0.11 * crownScale, crownY + 0.04 * crownScale, -0.16 * crownScale, royalCyanMat);
      addHatBox(0.045 * crownScale, 0.045 * crownScale, 0.03 * crownScale, 0.11 * crownScale, crownY + 0.04 * crownScale, -0.16 * crownScale, royalCyanMat);
    }

    // 3. Princess Dresses / Skirts + Shoes + Back Accessories (Wings, Cape, Backpack)
    const dressStyle = app.dressStyle || 'pants';
    const shirtMat = AssetCache.getLambertMat(app.shirtColor);
    const skirtTrimMat = AssetCache.getLambertMat(app.hatAccentColor || '#f472b6');
    const tulleGlitterMat = AssetCache.getStandardMat(app.hatAccentColor || '#fbcfe8', {
      roughness: 0.25,
      metalness: 0.25,
      emissive: app.hatAccentColor || '#f472b6',
      emissiveIntensity: 0.2,
    });
    const shoeMat = AssetCache.getLambertMat(app.shoeColor || '#1e293b');

    if (dressStyle === 'frilly_skirt' || dressStyle === 'layered_dress') {
      addBodyBox(0.56, 0.16, 0.34, 0, 0.68, 0, shirtMat);
      addBodyBox(0.64, 0.14, 0.40, 0, 0.56, 0, skirtTrimMat);
      if (dressStyle === 'layered_dress') {
        addBodyBox(0.72, 0.14, 0.46, 0, 0.44, 0, shirtMat);
        addBodyBox(0.16, 0.12, 0.05, 0, 0.72, -0.18, skirtTrimMat);
      }
    } else if (dressStyle === 'ballgown' || dressStyle === 'sparkle_gown') {
      const gownMat = dressStyle === 'sparkle_gown' ? tulleGlitterMat : shirtMat;
      addBodyBox(0.52, 0.10, 0.30, 0, 0.76, 0, goldCrownMat);
      addBodyBox(0.60, 0.18, 0.38, 0, 0.64, 0, gownMat);
      addBodyBox(0.76, 0.18, 0.46, 0, 0.46, 0, skirtTrimMat);
      addBodyBox(0.88, 0.18, 0.54, 0, 0.28, 0, gownMat);
      addBodyBox(0.14, 0.14, 0.05, 0, 0.76, -0.18, sparkleGemMat);
    } else if (dressStyle === 'tulle_skirt') {
      addBodyBox(0.54, 0.14, 0.32, 0, 0.70, 0, tulleGlitterMat);
      addBodyBox(0.68, 0.16, 0.42, 0, 0.54, 0, shirtMat);
      addBodyBox(0.60, 0.08, 0.36, 0, 0.62, 0, sparkleGemMat);
    } else if (dressStyle === 'mermaid_bustier') {
      addBodyBox(0.51, 0.22, 0.27, 0, 1.18, 0, tulleGlitterMat);
      addBodyBox(0.14, 0.10, 0.06, -0.11, 1.20, -0.14, innerWhiteMat);
      addBodyBox(0.14, 0.10, 0.06, 0.11, 1.20, -0.14, innerWhiteMat);
      addBodyBox(0.54, 0.18, 0.32, 0, 0.68, 0, skirtTrimMat);
    }

    // Cute boots / shoes on legs (skip if armored/princess boots cover them)
    if (!app.outfitId || app.outfitId === 'casual') {
      const shoeGeo = AssetCache.getBoxGeo(0.24, 0.14, 0.27);
      const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
      lShoe.position.set(0, -0.66, -0.02);
      this.leftLegOutfitGroup.add(lShoe);

      const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rShoe.position.set(0, -0.66, -0.02);
      this.rightLegOutfitGroup.add(rShoe);
    }

    const backAcc = app.backAccessory || 'none';
    if (backAcc === 'cape' || backAcc === 'princess_cape') {
      addBodyBox(0.50, 0.78, 0.06, 0, 0.98, 0.16, hatAccentMat, 0, 0.08);
      if (backAcc === 'princess_cape') {
        addBodyBox(0.54, 0.10, 0.08, 0, 1.35, 0.14, innerWhiteMat);
        addBodyBox(0.12, 0.10, 0.05, 0, 1.34, -0.14, goldCrownMat);
      }
    } else if (backAcc === 'crystal_royal_cape') {
      const crystalCapeMat = AssetCache.getStandardMat('#581c87', {
        roughness: 0.35,
        metalness: 0.2,
      });
      const crystalTrimMat = AssetCache.getStandardMat('#c084fc', {
        emissive: '#9333ea',
        emissiveIntensity: 0.45,
        roughness: 0.2,
      });
      const goldShoulderMat = AssetCache.getStandardMat('#facc15', { metalness: 0.75, roughness: 0.2 });
      // Flowing velvet royal cape
      addBodyBox(0.52, 0.84, 0.06, 0, 0.95, 0.16, crystalCapeMat, 0, 0.08);
      // Glowing crystal hem trim
      addBodyBox(0.54, 0.12, 0.07, 0, 0.58, 0.18, crystalTrimMat);
      // Golden royal collar & chest clasp
      addBodyBox(0.56, 0.10, 0.09, 0, 1.35, 0.13, goldShoulderMat);
      addBodyBox(0.14, 0.12, 0.06, 0, 1.34, -0.14, goldShoulderMat);
      addBodyBox(0.08, 0.08, 0.07, 0, 1.34, -0.16, crystalTrimMat);
    } else if (backAcc === 'angel_wings') {
      this._addBox(this.wingLeftGroup, 0.42, 0.22, 0.05, -0.16, 0.03, 0.02, innerWhiteMat, 0.24);
      this._addBox(this.wingLeftGroup, 0.32, 0.16, 0.05, -0.12, -0.16, 0.02, innerWhiteMat, 0.14);
      this._addBox(this.wingRightGroup, 0.42, 0.22, 0.05, 0.16, 0.03, 0.02, innerWhiteMat, -0.24);
      this._addBox(this.wingRightGroup, 0.32, 0.16, 0.05, 0.12, -0.16, 0.02, innerWhiteMat, -0.14);
    } else if (backAcc === 'fairy_wings') {
      const fairyUpperMat = AssetCache.getStandardMat(hatAccentCol, {
        emissive: hatAccentCol,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      });
      const fairyLowerMat = AssetCache.getStandardMat('#a5f3fc', {
        emissive: '#38bdf8',
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      });
      this._addBox(this.wingLeftGroup, 0.46, 0.30, 0.03, -0.22, 0.12, 0.02, fairyUpperMat, 0.32);
      this._addBox(this.wingLeftGroup, 0.34, 0.22, 0.03, -0.16, -0.14, 0.02, fairyLowerMat, -0.22);
      this._addBox(this.wingRightGroup, 0.46, 0.30, 0.03, 0.22, 0.12, 0.02, fairyUpperMat, -0.32);
      this._addBox(this.wingRightGroup, 0.34, 0.22, 0.03, 0.16, -0.14, 0.02, fairyLowerMat, 0.22);
    } else if (backAcc === 'devil_wings') {
      this._addBox(this.wingLeftGroup, 0.40, 0.18, 0.05, -0.16, 0.03, 0.02, hatPrimaryMat, 0.32);
      this._addBox(this.wingLeftGroup, 0.28, 0.14, 0.05, -0.12, -0.14, 0.02, hatAccentMat, 0.18);
      this._addBox(this.wingRightGroup, 0.40, 0.18, 0.05, 0.16, 0.03, 0.02, hatPrimaryMat, -0.32);
      this._addBox(this.wingRightGroup, 0.28, 0.14, 0.05, 0.12, -0.14, 0.02, hatAccentMat, -0.18);
    } else if (backAcc === 'cute_backpack') {
      addBodyBox(0.36, 0.42, 0.18, 0, 1.06, 0.21, hatAccentMat);
      addBodyBox(0.26, 0.18, 0.06, 0, 0.98, 0.31, hatPrimaryMat);
      addBodyBox(0.10, 0.10, 0.04, -0.10, 1.29, 0.21, hatPrimaryMat);
      addBodyBox(0.10, 0.10, 0.04, 0.10, 1.29, 0.21, hatPrimaryMat);
    } else if (backAcc === 'rainbow_wings') {
      const wingMats = rainbowPalette.map((hex) =>
        AssetCache.getStandardMat(hex, {
          emissive: hex,
          emissiveIntensity: 0.24,
          roughness: 0.3,
          metalness: 0.15,
        })
      );
      wingMats.forEach((mat, idx) => {
        const w = 0.48 - idx * 0.045;
        const y = 0.14 - idx * 0.075;
        const xOff = 0.18 - idx * 0.012;
        this._addBox(this.wingLeftGroup, w, 0.085, 0.05, -xOff, y, 0.02, mat, -(0.28 - idx * 0.03));
        this._addBox(this.wingRightGroup, w, 0.085, 0.05, xOff, y, 0.02, mat, 0.28 - idx * 0.03);
      });
    }
  }

  updateHeldItem(blockId: number): void {
    this.actualPlayerHeldItemId = blockId;
    if (this.droneActive) {
      this._applyHeldItemVisual(BLOCKS.DRONE_ITEM);
    } else {
      this._applyHeldItemVisual(blockId);
    }
  }

  private _applyHeldItemVisual(blockId: number): void {
    if (this.currentHeldItemId === blockId) return;
    this.currentHeldItemId = blockId;
    const meta = BLOCK_META[blockId];
    if (!meta) {
      this.heldBlockMesh.visible = false;
      this.heldSwordGroup.visible = false;
      this.heldToolGroup.visible = false;
      return;
    }

    if (meta.isWeapon) {
      this.heldBlockMesh.visible = false;
      this.heldToolGroup.visible = false;
      this.heldSwordGroup.visible = true;
      if (blockId === BLOCKS.SWORD_WOOD) {
        this.heldSwordBladeMat.color.set('#c89b63');
        this.heldSwordBladeMat.metalness = 0.05;
        this.heldSwordBladeMat.roughness = 0.8;
        this.heldSwordGuardMat.color.set('#5c3a1e');
      } else if (blockId === BLOCKS.SWORD_IRON) {
        this.heldSwordBladeMat.color.set('#e2e8f0');
        this.heldSwordBladeMat.metalness = 0.75;
        this.heldSwordBladeMat.roughness = 0.25;
        this.heldSwordGuardMat.color.set('#475569');
      } else {
        this.heldSwordBladeMat.color.set('#22d3ee');
        this.heldSwordBladeMat.metalness = 0.55;
        this.heldSwordBladeMat.roughness = 0.2;
        this.heldSwordGuardMat.color.set('#0e7490');
      }
      return;
    }

    if (
      meta.isTool === 'pickaxe' ||
      meta.isTool === 'axe' ||
      meta.isTool === 'hoe' ||
      blockId === BLOCKS.FISHING_ROD ||
      blockId === BLOCKS.TREASURE_KEY ||
      blockId === BLOCKS.PRINCESS_WAND
    ) {
      this.heldBlockMesh.visible = false;
      this.heldSwordGroup.visible = false;
      this.heldToolGroup.visible = true;
      this._buildToolVisual(blockId, meta.isTool);
      return;
    }

    this.heldSwordGroup.visible = false;
    this.heldToolGroup.visible = false;
    this.heldBlockMesh.visible = true;

    if (this.atlas) {
      const pos: number[] = [];
      const norm: number[] = [];
      const uv: number[] = [];
      const col: number[] = [];
      const idx: number[] = [];
      const s = 0.22;

      for (const face of FACES) {
        const vOffset = pos.length / 3;
        const tileIdx = meta.previewTile !== undefined && face.role === 'side' ? meta.previewTile : meta.tiles[face.role];
        const { u0, u1, v0, v1 } = this.atlas.getUVs(tileIdx);
        for (let i = 0; i < 4; i++) {
          const c = face.corners[i];
          pos.push((c[0] - 0.5) * s, (c[1] - 0.5) * s, (c[2] - 0.5) * s);
          norm.push(face.dir[0], face.dir[1], face.dir[2]);
          col.push(face.shade, face.shade, face.shade);
        }
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        idx.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
      }
      const nextGeo = new THREE.BufferGeometry();
      nextGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      nextGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      nextGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      nextGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      nextGeo.setIndex(idx);
      nextGeo.computeBoundingSphere();

      const oldGeo = this.heldBlockMesh.geometry;
      this.heldBlockMesh.geometry = nextGeo;
      if (oldGeo && this.uniqueGeometries.includes(oldGeo)) {
        oldGeo.dispose();
        this.uniqueGeometries = this.uniqueGeometries.filter((g) => g !== oldGeo);
      }
      this.uniqueGeometries.push(nextGeo);
      this.heldBlockMesh.material =
        blockId === BLOCKS.GLASS ? this.atlas.glassMaterial : this.atlas.opaqueMaterial;
    } else {
      this.heldBlockMat.color.set(meta.color);
      this.heldBlockMesh.material = this.heldBlockMat;
    }
  }

  private _buildToolVisual(blockId: number, toolKind?: string): void {
    const key = String(blockId);
    if (this.builtToolKey === key) return;
    this.builtToolKey = key;
    this._clearGroup(this.heldToolGroup);

    const woodMat = AssetCache.getLambertMat('#6b4423');
    const headColor =
      blockId === BLOCKS.PICKAXE_DIAMOND || blockId === BLOCKS.AXE_DIAMOND || blockId === BLOCKS.HOE_DIAMOND
        ? '#22d3ee'
        : blockId === BLOCKS.PICKAXE_IRON || blockId === BLOCKS.HOE_IRON
          ? '#e2e8f0'
          : blockId === BLOCKS.PICKAXE_STONE
            ? '#94a3b8'
            : '#b47a44';
    const headMat =
      headColor === '#22d3ee' || headColor === '#e2e8f0'
        ? AssetCache.getStandardMat(headColor, { roughness: 0.28, metalness: 0.55 })
        : AssetCache.getLambertMat(headColor);

    if (blockId === BLOCKS.PRINCESS_WAND) {
      const goldMat = AssetCache.getStandardMat('#facc15', { roughness: 0.2, metalness: 0.75 });
      const gemMat = AssetCache.getStandardMat('#f472b6', {
        emissive: '#ec4899',
        emissiveIntensity: 0.75,
        roughness: 0.15,
      });
      const cyanCore = AssetCache.getStandardMat('#67e8f9', {
        emissive: '#22d3ee',
        emissiveIntensity: 0.8,
        roughness: 0.12,
      });
      this._addBox(this.heldToolGroup, 0.04, 0.52, 0.04, 0, 0.22, 0, goldMat);
      this._addBox(this.heldToolGroup, 0.16, 0.16, 0.06, 0, 0.50, 0, gemMat);
      this._addBox(this.heldToolGroup, 0.11, 0.11, 0.08, 0, 0.50, 0, goldMat, Math.PI / 4);
      this._addBox(this.heldToolGroup, 0.06, 0.06, 0.10, 0, 0.50, 0, cyanCore);
      return;
    }

    if (blockId === BLOCKS.FISHING_ROD) {
      this._addBox(this.heldToolGroup, 0.045, 0.68, 0.045, 0, 0.24, 0, woodMat);
      this._addBox(this.heldToolGroup, 0.06, 0.14, 0.06, 0, 0.02, 0, AssetCache.getLambertMat('#334155'));
      const lineMat = AssetCache.getLambertMat('#e2e8f0');
      this._addBox(this.heldToolGroup, 0.014, 0.36, 0.014, 0, 0.44, -0.14, lineMat, 0, 0.38);
      const bobberMat = AssetCache.getLambertMat('#ef4444');
      this._addBox(this.heldToolGroup, 0.055, 0.07, 0.055, 0, 0.25, -0.22, bobberMat);
      return;
    }

    if (blockId === BLOCKS.TREASURE_KEY) {
      const goldMat = AssetCache.getStandardMat('#facc15', { roughness: 0.25, metalness: 0.72 });
      this._addBox(this.heldToolGroup, 0.04, 0.32, 0.04, 0, 0.18, 0, goldMat);
      this._addBox(this.heldToolGroup, 0.10, 0.10, 0.04, 0, 0.02, 0, goldMat);
      this._addBox(this.heldToolGroup, 0.09, 0.045, 0.04, 0.04, 0.31, 0, goldMat);
      this._addBox(this.heldToolGroup, 0.07, 0.04, 0.04, 0.03, 0.24, 0, goldMat);
      return;
    }

    // Standard wooden shaft for pickaxe / axe / hoe
    this._addBox(this.heldToolGroup, 0.045, 0.44, 0.045, 0, 0.18, 0, woodMat);

    if (toolKind === 'pickaxe') {
      this._addBox(this.heldToolGroup, 0.06, 0.065, 0.28, 0, 0.38, 0, headMat);
      this._addBox(this.heldToolGroup, 0.052, 0.085, 0.065, 0, 0.33, -0.15, headMat, 0, 0.3);
      this._addBox(this.heldToolGroup, 0.052, 0.085, 0.065, 0, 0.33, 0.15, headMat, 0, -0.3);
    } else if (toolKind === 'axe') {
      this._addBox(this.heldToolGroup, 0.055, 0.16, 0.16, 0, 0.36, -0.08, headMat);
      this._addBox(this.heldToolGroup, 0.04, 0.19, 0.06, 0, 0.35, -0.17, headMat);
    } else {
      // hoe
      this._addBox(this.heldToolGroup, 0.055, 0.06, 0.18, 0, 0.38, -0.07, headMat);
      this._addBox(this.heldToolGroup, 0.05, 0.09, 0.05, 0, 0.33, -0.14, headMat);
    }
  }

  public getMermaidTailTipWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(false);
    return this.mermaidTailFin.getWorldPosition(out);
  }

  setTarget(data: Partial<RemotePlayerData> & { headYaw?: number }): void {
    if (typeof data.x === 'number') this.targetPos.x = data.x;
    if (typeof data.y === 'number') this.targetPos.y = data.y;
    if (typeof data.z === 'number') this.targetPos.z = data.z;
    if (typeof data.yaw === 'number') this.targetYaw = data.yaw;
    if (typeof data.pitch === 'number') this.targetPitch = data.pitch;
    if (typeof data.headYaw === 'number') this.targetHeadYaw = data.headYaw;
    if (typeof data.isMoving === 'boolean') this.isMoving = data.isMoving;
    if (typeof data.swimSpeed === 'number') this.swimSpeed = data.swimSpeed;
    if (typeof data.pose === 'string') this.pose = data.pose as PlayerPose;
    if (typeof data.heldItemId === 'number') this.updateHeldItem(data.heldItemId);
    if (typeof data.droneActive === 'boolean') {
      this.setDroneState(data.droneActive, data.droneX, data.droneY, data.droneZ, data.droneYaw);
    }
    this._applyModStates({
      isMermaidTransformed: data.isMermaidTransformed,
      astronautHelmetOn: data.astronautHelmetOn,
      mermaidNecklaceOn: data.mermaidNecklaceOn,
      mermaidNecklaceColor: data.mermaidNecklaceColor,
      parachuteActive: data.parachuteActive,
      ridingVehicleType: data.ridingVehicleType,
    });
  }

  updateProfile(name: string, color: string, appearance?: AvatarAppearance): void {
    const app: AvatarAppearance = {
      ...DEFAULT_APPEARANCE,
      ...(appearance ?? {}),
      shirtColor: appearance?.shirtColor || color || DEFAULT_APPEARANCE.shirtColor,
    };

    this.shirtMat.color.set(app.shirtColor);
    this.hatMat.color.set(app.hatColor || app.shirtColor);
    this.pantsMat.color.set(app.pantsColor);
    this.skinMat.color.set(app.skinColor);
    this.hairMat.color.set(app.hairColor);

    this.faceTex.dispose();
    this.faceTex = createFaceTexture(app);
    this.faceMat.map = this.faceTex;
    this.faceMat.needsUpdate = true;

    this._buildOutfit(app.outfitId ?? 'casual');
    this._buildCustomAccessories(app);

    if (name) {
      this.playerName = name;
      this.nameTex.dispose();
      this.nameTex = createNameplateTexture(name, this.isSpeaking);
      (this.nameplate.material as THREE.SpriteMaterial).map = this.nameTex;
      (this.nameplate.material as THREE.SpriteMaterial).needsUpdate = true;

      this.droneNameTex.dispose();
      this.droneNameTex = createNameplateTexture(`${name} Dron`);
      (this.droneNameplate.material as THREE.SpriteMaterial).map = this.droneNameTex;
      (this.droneNameplate.material as THREE.SpriteMaterial).needsUpdate = true;
    }
  }

  setSpeaking(speaking: boolean): void {
    if (this.isSpeaking === speaking) return;
    this.isSpeaking = speaking;
    this.nameTex.dispose();
    this.nameTex = createNameplateTexture(this.playerName, speaking);
    (this.nameplate.material as THREE.SpriteMaterial).map = this.nameTex;
    (this.nameplate.material as THREE.SpriteMaterial).needsUpdate = true;
  }

  triggerSwing(): void {
    this.swingTimer = 0.24;
  }

  update(dt: number): void {
    const lambda = 14;
    this.root.position.x = THREE.MathUtils.damp(this.root.position.x, this.targetPos.x, lambda, dt);
    this.root.position.y = THREE.MathUtils.damp(this.root.position.y, this.targetPos.y, lambda, dt);
    this.root.position.z = THREE.MathUtils.damp(this.root.position.z, this.targetPos.z, lambda, dt);
    this.currentPos.copy(this.root.position);

    let diff = this.targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 14);
    this.idleBreezePhase += dt * 2.2;
    const desiredHeadYaw =
      !this.isMoving && this.pose === 'stand' && Math.abs(this.targetHeadYaw) < 0.01
        ? Math.sin(this.idleBreezePhase * 0.45) * 0.22
        : this.targetHeadYaw;
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, desiredHeadYaw, lambda, dt);

    if (this.pose === 'sleep') {
      const sleepBreath = Math.sin(this.idleBreezePhase * 0.9);
      this.bodyGroup.rotation.order = 'YXZ';
      this.bodyGroup.rotation.y = THREE.MathUtils.damp(this.bodyGroup.rotation.y, Math.PI, 12, dt);
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, -Math.PI / 2, 12, dt);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0.74 + sleepBreath * 0.018, 12, dt);
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, -1.44, 12, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, this.targetPitch + sleepBreath * 0.03, lambda, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 12, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 12, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0.12 + sleepBreath * 0.03, 12, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0.12 + sleepBreath * 0.03, 12, dt);
      this.wingLeftGroup.rotation.y = THREE.MathUtils.damp(this.wingLeftGroup.rotation.y, 0.22 + sleepBreath * 0.03, 8, dt);
      this.wingRightGroup.rotation.y = THREE.MathUtils.damp(this.wingRightGroup.rotation.y, -0.22 - sleepBreath * 0.03, 8, dt);
      this.nameplate.position.y = THREE.MathUtils.damp(this.nameplate.position.y, 1.55, 12, dt);
    } else if (this.pose === 'sit' || this.pose === 'toilet' || this.pose === 'bath') {
      const yOffset = this.pose === 'bath' ? -0.44 : -0.24;
      const legBend = this.pose === 'bath' ? 1.32 : 1.52;
      this.bodyGroup.rotation.order = 'YXZ';
      this.bodyGroup.rotation.y = THREE.MathUtils.damp(this.bodyGroup.rotation.y, 0, 12, dt);
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, 0, 12, dt);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, yOffset, 12, dt);
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0, 12, dt);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, this.targetPitch, lambda, dt);
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, legBend, 12, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, legBend, 12, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0.45, 12, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0.45, 12, dt);
      this.nameplate.position.y = THREE.MathUtils.damp(this.nameplate.position.y, 2.02, 12, dt);
    } else if (this.isMermaidTransformed) {
      // Exact 90-degree horizontal prone swim posture with speed-scaled sinusoidal dolphin wave
      const speedRatio = Math.min(
        1.65,
        this.swimSpeed > 0.08 ? this.swimSpeed / 7.2 : this.isMoving ? 0.95 : 0.18
      );
      this.swimWavePhase += dt * (2.6 + speedRatio * 9.6);
      const targetSwimPitch =
        -Math.PI / 2 + THREE.MathUtils.clamp(this.targetPitch, -0.55, 0.55) * 0.55;

      this.bodyGroup.rotation.order = 'YXZ';
      this.bodyGroup.rotation.y = THREE.MathUtils.damp(this.bodyGroup.rotation.y, 0, 12, dt);
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, targetSwimPitch, 12, dt);
      this.bodyGroup.position.y = THREE.MathUtils.damp(
        this.bodyGroup.position.y,
        0.78 + Math.sin(this.swimWavePhase) * 0.045,
        12,
        dt
      );
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0.65, 12, dt);
      this.nameplate.position.y = THREE.MathUtils.damp(this.nameplate.position.y, 1.85, 12, dt);

      // Lifted head looking smoothly forward in swim direction
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        Math.PI / 2 - 0.24 + THREE.MathUtils.clamp(this.targetPitch, -0.5, 0.5) * 0.35,
        12,
        dt
      );

      // Graceful forward-reaching swim strokes
      this.leftArm.rotation.x = THREE.MathUtils.damp(
        this.leftArm.rotation.x,
        2.22 + Math.sin(this.swimWavePhase * 0.5) * 0.34,
        12,
        dt
      );
      const swingExtra =
        this.swingTimer > 0 ? Math.sin((1 - this.swingTimer / 0.24) * Math.PI) * 0.85 : 0;
      if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(
        this.rightArm.rotation.x,
        2.22 - Math.sin(this.swimWavePhase * 0.5) * 0.34 + swingExtra,
        12,
        dt
      );
      this.leftArm.rotation.z = THREE.MathUtils.damp(
        this.leftArm.rotation.z,
        -0.32 - Math.cos(this.swimWavePhase * 0.5) * 0.16,
        12,
        dt
      );
      this.rightArm.rotation.z = THREE.MathUtils.damp(
        this.rightArm.rotation.z,
        0.32 + Math.cos(this.swimWavePhase * 0.5) * 0.16,
        12,
        dt
      );

      // 3-joint traveling vertical dolphin wave along mermaid tail
      this.mermaidTailGroup.rotation.x = Math.sin(this.swimWavePhase) * (0.14 + speedRatio * 0.14);
      this.mermaidTailMid.rotation.x =
        Math.sin(this.swimWavePhase - 0.85) * (0.22 + speedRatio * 0.22);
      this.mermaidTailFin.rotation.x =
        Math.sin(this.swimWavePhase - 1.7) * (0.32 + speedRatio * 0.32);

      // Flowing hair & tucked wing physics underwater
      this.hairBackSwayGroup.rotation.x = THREE.MathUtils.damp(
        this.hairBackSwayGroup.rotation.x,
        0.36 + Math.sin(this.swimWavePhase - 0.4) * 0.16,
        10,
        dt
      );
      this.hairLeftSwayGroup.rotation.z = THREE.MathUtils.damp(
        this.hairLeftSwayGroup.rotation.z,
        -0.14 + Math.cos(this.swimWavePhase) * 0.08,
        10,
        dt
      );
      this.hairRightSwayGroup.rotation.z = THREE.MathUtils.damp(
        this.hairRightSwayGroup.rotation.z,
        0.14 - Math.cos(this.swimWavePhase) * 0.08,
        10,
        dt
      );
      this.wingLeftGroup.rotation.y = THREE.MathUtils.damp(
        this.wingLeftGroup.rotation.y,
        0.55 + Math.sin(this.swimWavePhase) * 0.12,
        10,
        dt
      );
      this.wingRightGroup.rotation.y = THREE.MathUtils.damp(
        this.wingRightGroup.rotation.y,
        -0.55 - Math.sin(this.swimWavePhase) * 0.12,
        10,
        dt
      );
    } else {
      this.bodyGroup.rotation.order = 'YXZ';
      this.bodyGroup.rotation.y = THREE.MathUtils.damp(this.bodyGroup.rotation.y, 0, 12, dt);
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, 0, 12, dt);
      const idleBreathY = this.isMoving ? 0 : Math.sin(this.idleBreezePhase) * 0.015;
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, idleBreathY, 12, dt);
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0, 12, dt);
      const idlePitch =
        !this.isMoving && Math.abs(this.targetPitch) < 0.01
          ? Math.sin(this.idleBreezePhase * 0.7) * 0.04
          : this.targetPitch;
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, idlePitch, lambda, dt);
      this.nameplate.position.y = THREE.MathUtils.damp(this.nameplate.position.y, 2.48, 12, dt);

      this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, 0, 12, dt);
      this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0, 12, dt);

      if (this.isMoving) {
        this.walkPhase += dt * 10;
        const swing = Math.sin(this.walkPhase) * 0.65;
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
        this.leftArm.rotation.x = -swing * 0.7;

        this.hairBackSwayGroup.rotation.x = THREE.MathUtils.damp(
          this.hairBackSwayGroup.rotation.x,
          0.22 + Math.sin(this.walkPhase * 2) * 0.08,
          10,
          dt
        );
        this.hairLeftSwayGroup.rotation.z = THREE.MathUtils.damp(
          this.hairLeftSwayGroup.rotation.z,
          -0.06 + Math.sin(this.walkPhase) * 0.05,
          10,
          dt
        );
        this.hairRightSwayGroup.rotation.z = THREE.MathUtils.damp(
          this.hairRightSwayGroup.rotation.z,
          0.06 - Math.sin(this.walkPhase) * 0.05,
          10,
          dt
        );
      } else {
        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 12, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 12, dt);
        this.leftArm.rotation.x = THREE.MathUtils.damp(
          this.leftArm.rotation.x,
          Math.sin(this.idleBreezePhase * 0.95) * 0.05,
          10,
          dt
        );

        this.hairBackSwayGroup.rotation.x = THREE.MathUtils.damp(
          this.hairBackSwayGroup.rotation.x,
          0.04 + Math.sin(this.idleBreezePhase) * 0.04,
          8,
          dt
        );
        this.hairLeftSwayGroup.rotation.z = THREE.MathUtils.damp(
          this.hairLeftSwayGroup.rotation.z,
          -0.02 + Math.cos(this.idleBreezePhase * 0.9) * 0.025,
          8,
          dt
        );
        this.hairRightSwayGroup.rotation.z = THREE.MathUtils.damp(
          this.hairRightSwayGroup.rotation.z,
          0.02 - Math.cos(this.idleBreezePhase * 0.9) * 0.025,
          8,
          dt
        );
      }

      const wingBeat = Math.sin(this.idleBreezePhase * 1.8) * (this.isMoving ? 0.18 : 0.09);
      this.wingLeftGroup.rotation.y = THREE.MathUtils.damp(this.wingLeftGroup.rotation.y, 0.22 + wingBeat, 10, dt);
      this.wingRightGroup.rotation.y = THREE.MathUtils.damp(this.wingRightGroup.rotation.y, -0.22 - wingBeat, 10, dt);

      if (this.swingTimer > 0) {
        this.swingTimer = Math.max(0, this.swingTimer - dt);
        const t = 1 - this.swingTimer / 0.24;
        this.rightArm.rotation.x = Math.sin(t * Math.PI) * 1.45;
      } else if (this.isMoving) {
        this.rightArm.rotation.x = Math.sin(this.walkPhase) * 0.65 * 0.7;
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.damp(
          this.rightArm.rotation.x,
          -Math.sin(this.idleBreezePhase * 0.95) * 0.05,
          10,
          dt
        );
      }
    }

    if (this.droneActive) {
      this.droneRoot.position.x = THREE.MathUtils.damp(this.droneRoot.position.x, this.droneTargetPos.x, 14, dt);
      this.droneRoot.position.y = THREE.MathUtils.damp(this.droneRoot.position.y, this.droneTargetPos.y, 14, dt);
      this.droneRoot.position.z = THREE.MathUtils.damp(this.droneRoot.position.z, this.droneTargetPos.z, 14, dt);
      let dYaw = this.droneTargetYaw - this.droneRoot.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.droneRoot.rotation.y += dYaw * Math.min(1, dt * 12);

      for (let i = 0; i < this.droneRotors.length; i++) {
        this.droneRotors[i].rotation.y += dt * (i % 2 === 0 ? 34 : -34);
      }
      this.droneBeaconMat.emissiveIntensity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(performance.now() * 0.009));
    }

    if (this.remoteBudgie) {
      this.remoteBudgie.updateRemote(dt, this.currentPos, this.root.rotation.y, this.pose);
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    scene.remove(this.droneRoot);
    if (this.remoteBudgie) {
      this.remoteBudgie.dispose(this.budgieRoot);
      this.remoteBudgie = null;
    }
    scene.remove(this.budgieRoot);
    this.uniqueGeometries.forEach((g) => g.dispose());
    this.droneMaterials.forEach((m) => m.dispose());
    this.accessoryMaterials.forEach((m) => m.dispose());
    this.outfitMaterials.forEach((m) => m.dispose());
    this.materials.forEach((m) => m.dispose());
    this.nameTex.dispose();
    this.droneNameTex.dispose();
    this.faceTex.dispose();
  }
}
