import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Check,
  Compass,
  Crown,
  Eye,
  Gem,
  Heart,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Shirt,
  Sparkles,
  User,
  Wand2,
  Waves,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MERMAID_NECKLACE_VARIANTS,
  MermaidNecklaceColor,
  OUTFIT_CATALOG,
} from '../engine/constants';
import {
  AvatarAppearance,
  BackAccessory,
  DEFAULT_APPEARANCE,
  DressStyle,
  EarringStyle,
  FaceStyle,
  HairFinish,
  HairStyle,
  HatAccessory,
  MouthStyle,
  NecklaceStyle,
  RemotePlayerAvatar,
  WandStyle,
} from '../engine/RemotePlayer';

interface CharacterStudioProps {
  appearance: AvatarAppearance;
  playerName: string;
  onChangeName?: (name: string) => void;
  onUpdateAppearance: (next: AvatarAppearance) => void;
  onSave?: () => void;
  saveLabel?: string;
  isOwner?: boolean;
}

type StudioTab = 'hair' | 'crown' | 'face' | 'dress';

interface StudioPreset {
  id: string;
  label: string;
  badgeColor: string;
  appearance: Partial<AvatarAppearance>;
}

const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'princess_royal',
    label: 'Kraliyet Prensesi',
    badgeColor: '#f472b6',
    appearance: {
      outfitId: 'princess_royal',
      hairStyle: 'curled_princess',
      hairColor: '#fde047',
      hairFinish: 'glitter',
      hairSecondaryColor: '#f472b6',
      skinColor: '#fde2c4',
      faceStyle: 'princess_glam',
      eyeColor: '#0284c7',
      eyeshadowColor: '#f472b6',
      mouthStyle: 'happy',
      blush: true,
      blushColor: '#fda4af',
      freckles: false,
      faceGlitter: true,
      hatAccessory: 'diamond_tiara',
      hatColor: '#fde047',
      hatAccentColor: '#f472b6',
      earrings: 'diamond',
      necklaceAccessory: 'diamond_heart',
      wandAccessory: 'star_scepter',
      shirtColor: '#f472b6',
      pantsColor: '#fbcfe8',
      dressStyle: 'ballgown',
      backAccessory: 'princess_cape',
      shoeColor: '#ec4899',
    },
  },
  {
    id: 'princess_mermaid',
    label: 'Deniz Prensesi',
    badgeColor: '#22d3ee',
    appearance: {
      outfitId: 'princess_mermaid',
      hairStyle: 'mermaid_waves',
      hairColor: '#f9a8d4',
      hairFinish: 'ombre',
      hairSecondaryColor: '#22d3ee',
      skinColor: '#fde2c4',
      faceStyle: 'ocean_eyes',
      eyeColor: '#06b6d4',
      eyeshadowColor: '#67e8f9',
      mouthStyle: 'smile',
      blush: true,
      blushColor: '#fda4af',
      freckles: false,
      faceGlitter: true,
      hatAccessory: 'flower_crown',
      hatColor: '#22d3ee',
      hatAccentColor: '#f472b6',
      earrings: 'pearl',
      necklaceAccessory: 'shell_pearl',
      wandAccessory: 'crystal_wand',
      shirtColor: '#22d3ee',
      pantsColor: '#06b6d4',
      dressStyle: 'mermaid_bustier',
      backAccessory: 'none',
      shoeColor: '#0891b2',
    },
  },
  {
    id: 'fairy_queen',
    label: 'Peri Kraliçesi',
    badgeColor: '#c084fc',
    appearance: {
      outfitId: 'fairy_queen',
      hairStyle: 'princess_updo',
      hairColor: '#c084fc',
      hairFinish: 'glitter',
      hairSecondaryColor: '#f9a8d4',
      skinColor: '#fde2c4',
      faceStyle: 'princess_glam',
      eyeColor: '#7e22ce',
      eyeshadowColor: '#d8b4fe',
      mouthStyle: 'happy',
      blush: true,
      blushColor: '#f9a8d4',
      freckles: true,
      faceGlitter: true,
      hatAccessory: 'princess_clips',
      hatColor: '#e879f9',
      hatAccentColor: '#fef08a',
      earrings: 'star',
      necklaceAccessory: 'pearl_choker',
      wandAccessory: 'heart_wand',
      shirtColor: '#c084fc',
      pantsColor: '#e879f9',
      dressStyle: 'sparkle_gown',
      backAccessory: 'fairy_wings',
      shoeColor: '#a855f7',
    },
  },
  {
    id: 'rainbow_star',
    label: 'Gökkuşağı Yıldızı',
    badgeColor: '#fbbf24',
    appearance: {
      outfitId: 'super_explorer',
      hairStyle: 'twin_tails',
      hairColor: '#f472b6',
      hairFinish: 'rainbow',
      hairSecondaryColor: '#38bdf8',
      skinColor: '#fde2c4',
      faceStyle: 'starry',
      eyeColor: '#2563eb',
      eyeshadowColor: '#fcd34d',
      mouthStyle: 'happy',
      blush: true,
      blushColor: '#fb7185',
      freckles: false,
      faceGlitter: true,
      hatAccessory: 'rainbow_crown',
      hatColor: '#fbbf24',
      hatAccentColor: '#38bdf8',
      earrings: 'star',
      necklaceAccessory: 'gold_locket',
      wandAccessory: 'star_scepter',
      shirtColor: '#f59e0b',
      pantsColor: '#a855f7',
      dressStyle: 'tulle_skirt',
      backAccessory: 'rainbow_wings',
      shoeColor: '#ec4899',
    },
  },
  {
    id: 'kuromi',
    label: 'Kuromi Stil',
    badgeColor: '#a855f7',
    appearance: {
      outfitId: 'casual',
      hairStyle: 'double_buns',
      hairColor: '#1e1b2e',
      hairFinish: 'matte',
      hairSecondaryColor: '#f472b6',
      skinColor: '#fde2c4',
      faceStyle: 'starry',
      eyeColor: '#7e22ce',
      eyeshadowColor: '#c084fc',
      mouthStyle: 'cat_w',
      blush: true,
      blushColor: '#f472b6',
      freckles: false,
      faceGlitter: false,
      hatAccessory: 'kuromi_jester',
      hatColor: '#181424',
      hatAccentColor: '#f472b6',
      earrings: 'heart',
      necklaceAccessory: 'pearl_choker',
      wandAccessory: 'none',
      shirtColor: '#2e1065',
      pantsColor: '#1e1b2e',
      dressStyle: 'layered_dress',
      backAccessory: 'devil_wings',
      shoeColor: '#181424',
    },
  },
  {
    id: 'explorer',
    label: 'Kaşif',
    badgeColor: '#34d399',
    appearance: {
      ...DEFAULT_APPEARANCE,
      outfitId: 'explorer',
      hairStyle: 'bangs',
      hairColor: '#3b2416',
      hairFinish: 'matte',
      hatAccessory: 'none',
      earrings: 'none',
      necklaceAccessory: 'none',
      wandAccessory: 'none',
      dressStyle: 'pants',
      backAccessory: 'cute_backpack',
      hatAccentColor: '#34d399',
      shirtColor: '#38bdf8',
      pantsColor: '#1e3a8a',
      shoeColor: '#5c3a1e',
    },
  },
];

const HAIR_STYLE_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'curled_princess', label: 'Bukleli Prenses' },
  { id: 'princess_updo', label: 'Kraliyet Topuzu' },
  { id: 'mermaid_waves', label: 'Denizkızı Dalgası' },
  { id: 'twin_tails', label: 'İki At Kuyruğu' },
  { id: 'double_buns', label: 'Çift Topuz' },
  { id: 'long_wavy', label: 'Uzun Dalgalı' },
  { id: 'braids', label: 'Örgülü' },
  { id: 'ponytail', label: 'At Kuyruğu' },
  { id: 'bangs', label: 'Kahküllü' },
  { id: 'pixie_side', label: 'Yandan Perçem' },
  { id: 'bob', label: 'Küt Uzun' },
  { id: 'short', label: 'Kısa' },
  { id: 'spiky', label: 'Dikenli' },
];

const HAIR_FINISH_OPTIONS: Array<{ id: HairFinish; label: string }> = [
  { id: 'matte', label: 'Doğal Mat' },
  { id: 'glitter', label: 'Simli Işıltı' },
  { id: 'ombre', label: 'İki Renk Ombre' },
  { id: 'rainbow', label: 'Gökkuşağı' },
];

const HAT_OPTIONS: Array<{ id: HatAccessory; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'diamond_tiara', label: 'Elmas Tiara' },
  { id: 'ocean_princess_crown', label: 'İnci Prenses Tacı' },
  { id: 'crystal_queen_crown', label: 'Kristal Kraliçe Tacı' },
  { id: 'princess_crown', label: 'Prenses Tacı' },
  { id: 'flower_crown', label: 'Çiçek Tacı' },
  { id: 'princess_clips', label: 'Yıldız Toka' },
  { id: 'pearl_headband', label: 'İnci Taç' },
  { id: 'rainbow_crown', label: 'Gökkuşağı Tacı' },
  { id: 'kuromi_jester', label: 'Kuromi Soytarı' },
  { id: 'cat_ears', label: 'Kedi Kulağı' },
  { id: 'bunny_ears', label: 'Tavşan Kulağı' },
  { id: 'bear_hat', label: 'Ayıcık Şapka' },
  { id: 'big_bow', label: 'Büyük Kurdele' },
];

const EARRING_OPTIONS: Array<{ id: EarringStyle; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'pearl', label: 'İnci' },
  { id: 'diamond', label: 'Elmas' },
  { id: 'star', label: 'Yıldız' },
  { id: 'heart', label: 'Kalp' },
];

const NECKLACE_OPTIONS: Array<{ id: NecklaceStyle; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'pearl_choker', label: 'İnci Gerdanlık' },
  { id: 'diamond_heart', label: 'Elmas Kalp' },
  { id: 'gold_locket', label: 'Altın Madalyon' },
  { id: 'shell_pearl', label: 'Sedef İnci' },
];

const FACE_STYLE_OPTIONS: Array<{ id: FaceStyle; label: string }> = [
  { id: 'princess_glam', label: 'Prenses Işıltısı' },
  { id: 'ocean_eyes', label: 'Okyanus Gözü' },
  { id: 'starry', label: 'Yıldızlı Göz' },
  { id: 'heart', label: 'Kalpli Göz' },
  { id: 'lashed', label: 'Kirpikli' },
  { id: 'smile', label: 'Klasik' },
  { id: 'happy', label: 'Neşeli' },
  { id: 'cool', label: 'Güneş Gözlüğü' },
  { id: 'glasses', label: 'Gözlüklü' },
];

const MOUTH_OPTIONS: Array<{ id: MouthStyle; label: string }> = [
  { id: 'smile', label: 'Tebessüm' },
  { id: 'happy', label: 'Mutlu' },
  { id: 'cat_w', label: 'Kedi (:3)' },
  { id: 'shy', label: 'Utangaç' },
  { id: 'kiss', label: 'Öpücük' },
];

const DRESS_OPTIONS: Array<{ id: DressStyle; label: string }> = [
  { id: 'ballgown', label: 'Kraliyet Balo Elbisesi' },
  { id: 'tulle_skirt', label: 'Prenses Tül Etek' },
  { id: 'sparkle_gown', label: 'Işıltılı Uzun Elbise' },
  { id: 'mermaid_bustier', label: 'Deniz Prensesi Büstiyer' },
  { id: 'layered_dress', label: 'Katlı Elbise' },
  { id: 'frilly_skirt', label: 'Fırfırlı Etek' },
  { id: 'pants', label: 'Pantolon' },
];

const BACK_ACCESSORY_OPTIONS: Array<{ id: BackAccessory; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'crystal_royal_cape', label: 'Kristal Kraliyet Pelerini' },
  { id: 'princess_cape', label: 'Prenses Pelerini' },
  { id: 'fairy_wings', label: 'Peri Kanadı' },
  { id: 'angel_wings', label: 'Melek Kanadı' },
  { id: 'rainbow_wings', label: 'Gökkuşağı Kanadı' },
  { id: 'cape', label: 'Klasik Pelerin' },
  { id: 'devil_wings', label: 'Yarasa Kanadı' },
  { id: 'cute_backpack', label: 'Şirin Çanta' },
];

const WAND_OPTIONS: Array<{ id: WandStyle; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'star_scepter', label: 'Yıldız Asası' },
  { id: 'crystal_wand', label: 'Kristal Asa' },
  { id: 'heart_wand', label: 'Kalpli Asa' },
];

const HAIR_COLORS = [
  '#1e1b2e',
  '#3b2416',
  '#7c2d12',
  '#facc15',
  '#fef08a',
  '#f472b6',
  '#ec4899',
  '#c084fc',
  '#a855f7',
  '#38bdf8',
  '#22d3ee',
  '#f8fafc',
];
const SKIN_COLORS = ['#fde2c4', '#f6d0b1', '#f3c6a5', '#d99b72', '#a66b46'];
const EYE_COLORS = ['#1e293b', '#0284c7', '#06b6d4', '#7e22ce', '#be185d', '#15803d', '#b45309'];
const EYESHADOW_COLORS = ['#f9a8d4', '#d8b4fe', '#67e8f9', '#fde047', '#fda4af', '#93c5fd'];
const CLOTHING_COLORS = [
  '#f472b6',
  '#ec4899',
  '#c084fc',
  '#2e1065',
  '#22d3ee',
  '#38bdf8',
  '#fb7185',
  '#4ade80',
  '#facc15',
  '#1e1b2e',
  '#f8fafc',
];
const ACCENT_COLORS = ['#f472b6', '#c084fc', '#fbbf24', '#22d3ee', '#fb7185', '#4ade80', '#ffffff', '#1e1b2e'];

function PresetIconSvg({ id, color }: { id: string; color: string }) {
  if (id === 'princess_royal' || id === 'rainbow_star') {
    return <Crown className="w-3.5 h-3.5 shrink-0" style={{ color }} />;
  }
  if (id === 'princess_mermaid') {
    return <Waves className="w-3.5 h-3.5 shrink-0" style={{ color }} />;
  }
  if (id === 'fairy_queen') {
    return <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color }} />;
  }
  if (id === 'kuromi') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <path d="M4 17 L6 5 L10.5 11 L13.5 11 L18 5 L20 17 Z" fill="#1e1b2e" stroke={color} strokeWidth="1.6" />
        <circle cx="6" cy="4.5" r="2" fill="#f472b6" />
        <circle cx="18" cy="4.5" r="2" fill="#f472b6" />
        <circle cx="12" cy="14" r="2.2" fill="#f472b6" />
      </svg>
    );
  }
  return <Compass className="w-3.5 h-3.5 shrink-0" style={{ color }} />;
}

export const CharacterStudio: React.FC<CharacterStudioProps> = ({
  appearance,
  playerName,
  onChangeName,
  onUpdateAppearance,
  onSave,
  saveLabel = 'Görünümü Kaydet ve Uygula',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef<RemotePlayerAvatar | null>(null);

  const yawRef = useRef(0.32);
  const pitchRef = useRef(0.14);
  const zoomRef = useRef(2.45);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const walkingRef = useRef(false);
  const swimPreviewRef = useRef(false);
  const swimColorRef = useRef<MermaidNecklaceColor>('cyan');

  const [tab, setTab] = useState<StudioTab>('hair');
  const [isWalking, setIsWalking] = useState(false);
  const [swimPreview, setSwimPreview] = useState(false);
  const [swimColor, setSwimColor] = useState<MermaidNecklaceColor>('cyan');

  useEffect(() => {
    walkingRef.current = isWalking;
  }, [isWalking]);

  useEffect(() => {
    swimPreviewRef.current = swimPreview;
  }, [swimPreview]);

  useEffect(() => {
    swimColorRef.current = swimColor;
  }, [swimColor]);

  // Mount Three.js 3D Turntable Studio Viewport
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const width = Math.max(220, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const hemi = new THREE.HemisphereLight('#ffffff', '#64748b', 1.2);
    const keyLight = new THREE.DirectionalLight('#fffbeb', 1.35);
    keyLight.position.set(2.2, 4.0, -3.5);
    const rimLight = new THREE.DirectionalLight('#f472b6', 0.72);
    rimLight.position.set(-2.5, 2.2, 3.0);
    scene.add(hemi, keyLight, rimLight);

    const pedestalGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.09, 28);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.42,
      metalness: 0.25,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.045;
    scene.add(pedestal);

    const waterRingGeo = new THREE.RingGeometry(0.75, 1.08, 36);
    const waterRingMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const waterRing = new THREE.Mesh(waterRingGeo, waterRingMat);
    waterRing.rotation.x = -Math.PI / 2;
    waterRing.position.y = 0.05;
    waterRing.visible = false;
    scene.add(waterRing);

    const avatar = new RemotePlayerAvatar(
      {
        id: 'studio-preview',
        name: playerName || 'Prenses',
        color: appearance.shirtColor,
        appearance,
        x: 0,
        y: 0,
        z: 0,
        yaw: yawRef.current,
        pitch: 0,
        isMoving: false,
      },
      undefined
    );
    avatar.setShowNameplate(false);
    scene.add(avatar.root);
    avatarRef.current = avatar;

    const ro = new ResizeObserver(() => {
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const isSwim = swimPreviewRef.current;
      pedestal.visible = !isSwim;
      waterRing.visible = isSwim;

      if (!dragRef.current.active && !walkingRef.current) {
        yawRef.current += dt * (isSwim ? 0.36 : 0.28);
      }

      avatar.setTarget({
        x: 0,
        y: isSwim ? 0.85 : 0,
        z: 0,
        yaw: yawRef.current,
        pitch: 0,
        isMoving: isSwim || walkingRef.current,
        swimSpeed: isSwim ? 7.6 : 0,
        isMermaidTransformed: isSwim,
        mermaidNecklaceOn: isSwim,
        mermaidNecklaceColor: swimColorRef.current,
      });
      avatar.update(dt);

      const dist = isSwim ? zoomRef.current * 1.18 : zoomRef.current;
      const py = pitchRef.current;
      const targetY = isSwim ? 0.86 : 0.98;
      camera.position.set(
        0,
        targetY + 0.06 + Math.sin(py) * dist * 0.6,
        -Math.cos(py) * dist
      );
      camera.lookAt(0, targetY, 0);

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      avatar.dispose(scene);
      avatarRef.current = null;
      pedestalGeo.dispose();
      pedestalMat.dispose();
      waterRingGeo.dispose();
      waterRingMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync live appearance & name changes into 3D avatar without rebuilding WebGL context
  useEffect(() => {
    if (avatarRef.current) {
      avatarRef.current.updateProfile(
        playerName || 'Prenses',
        appearance.shirtColor,
        appearance
      );
    }
  }, [appearance, playerName]);

  const patch = (partial: Partial<AvatarAppearance>) => {
    onUpdateAppearance({ ...appearance, ...partial });
  };

  return (
    <div className="space-y-3.5">
      {/* Ready Princess & Style Presets Row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-300">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            <span>Hazır Prenses &amp; Stil Şablonları</span>
          </span>
          <span className="text-[11px] font-medium text-slate-400">360° döndürmek için sürükle</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STUDIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => patch(preset.appearance)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-pink-400/70 text-xs font-bold text-white cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <PresetIconSvg id={preset.id} color={preset.badgeColor} />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main 3D Studio Layout: Left 3D Turntable + Right Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
        {/* Left: Interactive 3D Viewport */}
        <div className="md:col-span-5 flex flex-col gap-2">
          <div
            className={`relative rounded-2xl border-2 overflow-hidden shadow-inner transition-colors ${
              swimPreview
                ? 'border-cyan-500/70 bg-gradient-to-b from-cyan-950 via-sky-950 to-slate-950'
                : 'border-slate-700 bg-gradient-to-b from-fuchsia-950/65 via-slate-900 to-slate-950'
            }`}
          >
            <div
              ref={mountRef}
              onPointerDown={(e) => {
                dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                dragRef.current.x = e.clientX;
                dragRef.current.y = e.clientY;
                yawRef.current += dx * 0.014;
                pitchRef.current = Math.max(-0.22, Math.min(0.52, pitchRef.current + dy * 0.008));
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              onPointerCancel={() => {
                dragRef.current.active = false;
              }}
              onWheel={(e) => {
                e.preventDefault();
                zoomRef.current = Math.max(1.55, Math.min(3.5, zoomRef.current + e.deltaY * 0.002));
              }}
              className="w-full h-[255px] sm:h-[295px] cursor-grab active:cursor-grabbing touch-none"
            />

            {/* Viewport Controls Overlay */}
            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
              <span className="px-2 py-1 rounded-lg bg-slate-950/85 border border-slate-700 text-[10px] font-bold text-pink-300">
                {swimPreview ? 'Deniz Kızı Süzülme Önizleme' : '3D Prenses Stüdyosu'}
              </span>
              <div className="flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => {
                    zoomRef.current = Math.max(1.55, zoomRef.current - 0.25);
                  }}
                  title="Yakınlaş"
                  className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    zoomRef.current = Math.min(3.5, zoomRef.current + 0.25);
                  }}
                  title="Uzaklaş"
                  className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    yawRef.current = swimPreview ? 1.15 : 0.28;
                    pitchRef.current = 0.14;
                    zoomRef.current = 2.45;
                  }}
                  title="Açıyı Sıfırla"
                  className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
              <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-700 text-xs font-bold text-white truncate">
                {playerName || 'Oyuncu'}
              </span>
              <div className="flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSwimPreview((prev) => {
                      const next = !prev;
                      if (next) {
                        yawRef.current = 1.15;
                        setIsWalking(false);
                      } else {
                        yawRef.current = 0.32;
                      }
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    swimPreview
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                      : 'bg-slate-950/85 hover:bg-slate-800 border-slate-700 text-cyan-300'
                  }`}
                >
                  <Waves className="w-3 h-3" />
                  <span>{swimPreview ? 'Kıyıya Çık' : 'Yüzme Önizle'}</span>
                </button>
                {!swimPreview && (
                  <button
                    type="button"
                    onClick={() => setIsWalking((w) => !w)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isWalking ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{isWalking ? 'Dur' : 'Yürüt'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {swimPreview && (
            <div className="rounded-xl bg-cyan-950/60 border border-cyan-500/40 p-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-cyan-200 whitespace-nowrap">Kuyruk Rengi:</span>
              <div className="flex flex-wrap gap-1">
                {MERMAID_NECKLACE_VARIANTS.map((v) => (
                  <button
                    key={v.color}
                    type="button"
                    onClick={() => setSwimColor(v.color)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                      swimColor === v.color
                        ? 'bg-cyan-400 text-slate-950 border-white'
                        : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-cyan-400/60'
                    }`}
                  >
                    {v.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {onChangeName && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Oyuncu Adın
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => onChangeName(e.target.value)}
                maxLength={20}
                className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-pink-400"
              />
            </div>
          )}
        </div>

        {/* Right: 4-Tab Princess Wardrobe Workbench */}
        <div className="md:col-span-7 bg-slate-800/75 border border-slate-700 rounded-2xl p-3 space-y-3">
          {/* 4 Single-Line Sub-Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-950/85">
            <button
              type="button"
              onClick={() => setTab('hair')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'hair'
                  ? 'bg-pink-500 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Saç &amp; Fizik</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('crown')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'crown'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>Taç &amp; Takı</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('face')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'face'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Yüz &amp; Makyaj</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('dress')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'dress'
                  ? 'bg-purple-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 shrink-0" />
              <span>Elbise &amp; Asa</span>
            </button>
          </div>

          {tab === 'hair' && (
            <div className="space-y-3 max-h-[265px] overflow-y-auto pr-1">
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Saç Modeli (Akıcı Fizikli)</div>
                <div className="flex flex-wrap gap-1.5">
                  {HAIR_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ hairStyle: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        appearance.hairStyle === opt.id
                          ? 'bg-pink-500 text-white border-pink-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Saç Dokusu &amp; Işıltısı</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {HAIR_FINISH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ hairFinish: opt.id })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        (appearance.hairFinish ?? 'matte') === opt.id
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Ana Saç Rengi</div>
                <div className="flex flex-wrap gap-1.5">
                  {HAIR_COLORS.map((c) => (
                    <button
                      key={`hair-${c}`}
                      type="button"
                      onClick={() => patch({ hairColor: c })}
                      className="w-6 h-6 rounded-md border-2 cursor-pointer"
                      style={{
                        backgroundColor: c,
                        borderColor: appearance.hairColor === c ? '#ffffff' : 'rgba(255,255,255,0.18)',
                      }}
                    />
                  ))}
                </div>
              </div>

              {((appearance.hairFinish ?? 'matte') === 'ombre' ||
                (appearance.hairFinish ?? 'matte') === 'glitter') && (
                <div>
                  <div className="text-[11px] font-bold text-pink-200 mb-1.5">
                    {(appearance.hairFinish ?? 'matte') === 'ombre'
                      ? 'Uç / Ombre Rengi'
                      : 'Simli Işıltı Vurgusu'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={`hair-sec-${c}`}
                        type="button"
                        onClick={() => patch({ hairSecondaryColor: c })}
                        className="w-6 h-6 rounded-md border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor:
                            (appearance.hairSecondaryColor ?? '#f472b6') === c
                              ? '#ffffff'
                              : 'rgba(255,255,255,0.18)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'crown' && (
            <div className="space-y-3 max-h-[265px] overflow-y-auto pr-1">
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">
                  Taç, Tiara, Çiçek &amp; Kulak Aksesuarı
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {HAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ hatAccessory: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.hatAccessory ?? 'none') === opt.id
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(appearance.hatAccessory ?? 'none') !== 'none' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-slate-300 mb-1">Taç / Başlık Rengi</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCENT_COLORS.map((c) => (
                        <button
                          key={`hc-${c}`}
                          type="button"
                          onClick={() => patch({ hatColor: c })}
                          className="w-6 h-6 rounded-md border-2 cursor-pointer"
                          style={{
                            backgroundColor: c,
                            borderColor:
                              (appearance.hatColor ?? '#1e1b2e') === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-300 mb-1">Mücevher / Kurdele Rengi</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCENT_COLORS.map((c) => (
                        <button
                          key={`hac-${c}`}
                          type="button"
                          onClick={() => patch({ hatAccentColor: c })}
                          className="w-6 h-6 rounded-md border-2 cursor-pointer"
                          style={{
                            backgroundColor: c,
                            borderColor:
                              (appearance.hatAccentColor ?? '#f472b6') === c
                                ? '#ffffff'
                                : 'rgba(255,255,255,0.15)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                  <Gem className="w-3 h-3 text-cyan-300" />
                  <span>Küpeler</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EARRING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ earrings: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.earrings ?? 'none') === opt.id
                          ? 'bg-pink-500 text-white border-pink-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Dekoratif Kolye</div>
                <div className="flex flex-wrap gap-1.5">
                  {NECKLACE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ necklaceAccessory: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.necklaceAccessory ?? 'none') === opt.id
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-bold text-amber-100">Altın Kraliyet Tacı Rozeti</span>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ ownerCrown: !(appearance.ownerCrown ?? false) })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                    (appearance.ownerCrown ?? false)
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-300 border-slate-600'
                  }`}
                >
                  {(appearance.ownerCrown ?? false) ? 'Takılı' : 'Çıkarıldı'}
                </button>
              </div>
            </div>
          )}

          {tab === 'face' && (
            <div className="space-y-3 max-h-[265px] overflow-y-auto pr-1">
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Göz Stili</div>
                <div className="flex flex-wrap gap-1.5">
                  {FACE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ faceStyle: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        appearance.faceStyle === opt.id
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1">Göz Rengi</div>
                  <div className="flex flex-wrap gap-1.5">
                    {EYE_COLORS.map((c) => (
                      <button
                        key={`eye-${c}`}
                        type="button"
                        onClick={() => patch({ eyeColor: c })}
                        className="w-6 h-6 rounded-md border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor:
                            (appearance.eyeColor ?? '#1e293b') === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1">Göz Farı Rengi</div>
                  <div className="flex flex-wrap gap-1.5">
                    {EYESHADOW_COLORS.map((c) => (
                      <button
                        key={`eyeshadow-${c}`}
                        type="button"
                        onClick={() => patch({ eyeshadowColor: c })}
                        className="w-6 h-6 rounded-md border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor:
                            (appearance.eyeshadowColor ?? '#f9a8d4') === c
                              ? '#ffffff'
                              : 'rgba(255,255,255,0.15)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Ağız İfadesi</div>
                <div className="flex flex-wrap gap-1.5">
                  {MOUTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ mouthStyle: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.mouthStyle ?? 'smile') === opt.id
                          ? 'bg-pink-500 text-white border-pink-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1">Ten Rengi</div>
                <div className="flex flex-wrap gap-1.5">
                  {SKIN_COLORS.map((c) => (
                    <button
                      key={`skin-${c}`}
                      type="button"
                      onClick={() => patch({ skinColor: c })}
                      className="w-6 h-6 rounded-md border-2 cursor-pointer"
                      style={{
                        backgroundColor: c,
                        borderColor: appearance.skinColor === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => patch({ blush: !(appearance.blush ?? true) })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    appearance.blush ?? true
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-slate-900 border-slate-600 text-slate-400'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>Allık: {appearance.blush ?? true ? 'Açık' : 'Kapalı'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => patch({ freckles: !(appearance.freckles ?? false) })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    appearance.freckles
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-600 text-slate-400'
                  }`}
                >
                  <span>Çiller: {appearance.freckles ? 'Açık' : 'Kapalı'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => patch({ faceGlitter: !(appearance.faceGlitter ?? false) })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    appearance.faceGlitter
                      ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                      : 'bg-slate-900 border-slate-600 text-slate-400'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Yüz Işıltısı: {appearance.faceGlitter ? 'Açık' : 'Kapalı'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'dress' && (
            <div className="space-y-3 max-h-[265px] overflow-y-auto pr-1">
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Hazır Kostüm Takımları</div>
                <div className="flex flex-wrap gap-1.5">
                  {OUTFIT_CATALOG.map((outfit) => {
                    const active = (appearance.outfitId ?? 'casual') === outfit.id;
                    const nextDress: DressStyle =
                      outfit.id === 'princess_royal'
                        ? 'ballgown'
                        : outfit.id === 'princess_mermaid'
                          ? 'mermaid_bustier'
                          : outfit.id === 'fairy_queen'
                            ? 'sparkle_gown'
                            : appearance.dressStyle ?? 'pants';
                    return (
                      <button
                        key={outfit.id}
                        type="button"
                        onClick={() =>
                          patch({
                            outfitId: outfit.id,
                            shirtColor: outfit.shirtColor,
                            pantsColor: outfit.pantsColor,
                            dressStyle: nextDress,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-pink-500 text-white border-pink-300'
                            : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0"
                          style={{ backgroundColor: outfit.shirtColor }}
                        />
                        <span>{outfit.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Elbise &amp; Etek Kesimi</div>
                <div className="flex flex-wrap gap-1.5">
                  {DRESS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ dressStyle: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.dressStyle ?? 'pants') === opt.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Kanat, Pelerin &amp; Sırt Aksesuarı</div>
                <div className="flex flex-wrap gap-1.5">
                  {BACK_ACCESSORY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ backAccessory: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.backAccessory ?? 'none') === opt.id
                          ? 'bg-purple-400 text-slate-950 border-purple-300'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                  <Wand2 className="w-3 h-3 text-pink-300" />
                  <span>Dekoratif Sihirli Asa</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WAND_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ wandAccessory: opt.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        (appearance.wandAccessory ?? 'none') === opt.id
                          ? 'bg-fuchsia-400 text-slate-950 border-fuchsia-200'
                          : 'bg-slate-900 text-slate-200 border-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <User className="w-3 h-3 text-sky-300" />
                    <span>Üst Rengi</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {CLOTHING_COLORS.map((c) => (
                      <button
                        key={`shirt-${c}`}
                        type="button"
                        onClick={() => patch({ shirtColor: c })}
                        className="w-5 h-5 rounded border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor: appearance.shirtColor === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <Palette className="w-3 h-3 text-emerald-300" />
                    <span>Etek / Alt Rengi</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {CLOTHING_COLORS.map((c) => (
                      <button
                        key={`pants-${c}`}
                        type="button"
                        onClick={() => patch({ pantsColor: c })}
                        className="w-5 h-5 rounded border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor: appearance.pantsColor === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1">Ayakkabı Rengi</div>
                  <div className="flex flex-wrap gap-1">
                    {CLOTHING_COLORS.map((c) => (
                      <button
                        key={`shoe-${c}`}
                        type="button"
                        onClick={() => patch({ shoeColor: c })}
                        className="w-5 h-5 rounded border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor:
                            (appearance.shoeColor ?? '#1e293b') === c ? '#ffffff' : 'rgba(255,255,255,0.15)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {onSave && (
            <div className="pt-2 border-t border-slate-700/80 flex justify-end">
              <button
                type="button"
                onClick={onSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>{saveLabel}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
