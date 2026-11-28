import React, { useState } from 'react';
import {
  RotateCcw,
  Sparkles,
  Dice5,
  Save,
  Check,
  Palette,
  X,
  Play,
  Scissors,
  Shirt,
  Crown,
  Eye,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import {
  AvatarAppearance,
  BackAccessory,
  DressStyle,
  FaceStyle,
  HairFinish,
  HairStyle,
  HatAccessory,
  MouthStyle,
} from '../engine/RemotePlayer';
import { OutfitId } from '../engine/constants';
import { PixelAvatarCanvas } from './PixelAvatarCanvas';

interface PixelCharacterDesignerProps {
  appearance: AvatarAppearance;
  playerName: string;
  onSaveAppearance: (next: AvatarAppearance) => void;
  onSaveAndStartGame: (next: AvatarAppearance) => void;
  onClose: () => void;
}

const COLOR_PALETTE = [
  { name: 'Koyu Kahve', hex: '#3b2416' },
  { name: 'Kumral', hex: '#78350f' },
  { name: 'Altın Sarısı', hex: '#facc15' },
  { name: 'Açık Sarı', hex: '#fef08a' },
  { name: 'Gece Siyahı', hex: '#18181b' },
  { name: 'Koyu Lacivert', hex: '#1e293b' },
  { name: 'Ateş Kızılı', hex: '#b91c1c' },
  { name: 'Gül Pembesi', hex: '#ec4899' },
  { name: 'Pastel Pembe', hex: '#f472b6' },
  { name: 'Açık Pembe', hex: '#fbcfe8' },
  { name: 'Kraliyet Moru', hex: '#7c3aed' },
  { name: 'Leylak', hex: '#c084fc' },
  { name: 'Gök Mavisi', hex: '#38bdf8' },
  { name: 'Okyanus Camı', hex: '#06b6d4' },
  { name: 'Zümrüt Yeşili', hex: '#059669' },
  { name: 'Nane Yeşili', hex: '#4ade80' },
  { name: 'Güneş Turuncusu', hex: '#f97316' },
  { name: 'Kar Beyazı', hex: '#f8fafc' },
];

export const PixelCharacterDesigner: React.FC<PixelCharacterDesignerProps> = ({
  appearance,
  playerName,
  onSaveAppearance,
  onSaveAndStartGame,
  onClose,
}) => {
  const [current, setCurrent] = useState<AvatarAppearance>({ ...appearance });
  const [activeTab, setActiveTab] = useState<'hair_face' | 'clothes'>('hair_face');
  const [avatarYaw, setAvatarYaw] = useState<number>(0);
  const [colorTarget, setColorTarget] = useState<'shirt' | 'pants' | 'hair' | 'shoes' | 'hat'>('shirt');
  const [savedToast, setSavedToast] = useState<boolean>(false);

  const update = (patch: Partial<AvatarAppearance>) => {
    setCurrent((prev) => ({ ...prev, ...patch }));
  };

  const handleRotateLeft = () => {
    setAvatarYaw((prev) => prev - Math.PI / 4);
  };

  const handleRotateRight = () => {
    setAvatarYaw((prev) => prev + Math.PI / 4);
  };

  const handleSaveOnly = () => {
    onSaveAppearance(current);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleRandomize = () => {
    const hairStyles: HairStyle[] = [
      'short',
      'long_wavy',
      'braids',
      'bangs',
      'bob',
      'princess_updo',
      'double_buns',
      'twin_tails',
      'curled_princess',
      'mermaid_waves',
    ];
    const faces: FaceStyle[] = ['starry', 'heart', 'princess_glam', 'lashed', 'ocean_eyes', 'smile', 'happy', 'glasses'];
    const hats: HatAccessory[] = [
      'none',
      'princess_crown',
      'diamond_tiara',
      'big_bow',
      'flower_crown',
      'bear_hat',
      'cat_ears',
      'kuromi_jester',
      'pearl_headband',
      'ocean_princess_crown',
    ];
    const outfits: OutfitId[] = ['casual', 'explorer', 'farmer', 'princess_royal', 'princess_mermaid', 'fairy_queen'];
    const dresses: DressStyle[] = ['pants', 'frilly_skirt', 'ballgown', 'tulle_skirt', 'sparkle_gown'];
    const randomColor = () => COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)].hex;

    const randomApp: AvatarAppearance = {
      ...current,
      hairStyle: hairStyles[Math.floor(Math.random() * hairStyles.length)],
      hairColor: randomColor(),
      faceStyle: faces[Math.floor(Math.random() * faces.length)],
      hatAccessory: hats[Math.floor(Math.random() * hats.length)],
      hatAccentColor: randomColor(),
      outfitId: outfits[Math.floor(Math.random() * outfits.length)],
      dressStyle: dresses[Math.floor(Math.random() * dresses.length)],
      shirtColor: randomColor(),
      pantsColor: randomColor(),
      shoeColor: randomColor(),
    };
    setCurrent(randomApp);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col justify-between overflow-hidden select-none font-mono-tabular">
      {/* 1. Header (Clean, Minecraft-style top bar) */}
      <header className="w-full py-3 px-4 sm:px-6 bg-slate-900 border-b-2 border-slate-700 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-amber-300" />
          <h1 className="text-base sm:text-lg font-black text-white pixel-shadow">
            Karakterini Tasarla
          </h1>
          <span className="text-xs text-sky-300 ml-2 hidden sm:inline">({playerName})</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mc-btn mc-btn-dark py-1.5 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Vazgeç</span>
        </button>
      </header>

      {/* 2. Main Workspace (Left: 3D Turntable, Right: 2 Tabs) */}
      <main className="flex-1 flex flex-col md:flex-row items-center justify-center gap-4 p-3 sm:p-5 overflow-y-auto max-w-7xl mx-auto w-full">
        
        {/* SOL TARAF: 3D Karakter Önizleme + Döndür / Rastgele / Kaydet */}
        <section
          aria-label="Karakter 3D Önizleme"
          className="mc-panel p-4 rounded-2xl w-full max-w-[340px] md:max-w-[360px] flex flex-col items-center gap-3 shrink-0"
        >
          <div className="w-full flex items-center justify-between pb-1.5 border-b border-white/10">
            <span className="text-[11px] font-extrabold text-amber-300 uppercase">
              3D Karakter Önizleme
            </span>
            <span className="text-[10px] text-slate-400">360° Görünüm</span>
          </div>

          {/* Turntable Canvas Viewport */}
          <div className="relative w-full h-[220px] sm:h-[260px] rounded-xl bg-slate-900/90 border-2 border-slate-700 overflow-hidden flex items-center justify-center">
            <PixelAvatarCanvas
              appearance={current}
              playerName={playerName}
              yaw={avatarYaw}
              onYawChange={setAvatarYaw}
              className="w-full h-full"
            />
            {savedToast && (
              <div className="absolute top-2 inset-x-4 bg-emerald-500/90 text-slate-950 font-black text-xs py-1 px-2 rounded text-center border border-emerald-300 shadow-lg animate-bounce">
                ✅ Tasarım Kaydedildi!
              </div>
            )}
          </div>

          {/* 360 Döndür Okları + Rastgele + Kaydet */}
          <div className="w-full flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                type="button"
                onClick={handleRotateLeft}
                className="mc-btn mc-btn-dark py-2 px-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-sky-300" />
                <span>◀ Döndür</span>
              </button>
              <button
                type="button"
                onClick={handleRotateRight}
                className="mc-btn mc-btn-dark py-2 px-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer active:scale-95"
              >
                <span>Döndür ▶</span>
                <ArrowRight className="w-3.5 h-3.5 text-sky-300" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                type="button"
                onClick={handleRandomize}
                className="mc-btn py-2 px-2 rounded-xl bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Dice5 className="w-3.5 h-3.5 text-amber-200" />
                <span>Rastgele</span>
              </button>
              <button
                type="button"
                onClick={handleSaveOnly}
                className="mc-btn py-2 px-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Save className="w-3.5 h-3.5 text-sky-200" />
                <span>Kaydet</span>
              </button>
            </div>
          </div>
        </section>

        {/* SAĞ TARAF: SEKMELİ TASARIM MENÜSÜ */}
        <section
          aria-label="Tasarım Menüsü"
          className="mc-panel p-4 sm:p-5 rounded-2xl w-full max-w-[560px] flex-1 flex flex-col gap-3 max-h-[75vh] md:max-h-[580px] overflow-hidden"
        >
          {/* Tab Navigation: SAÇ & YÜZ / KIYAFETLER */}
          <div className="flex items-center gap-2 border-b-2 border-slate-700 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('hair_face')}
              className={`mc-tab px-4 py-2 rounded-t-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'hair_face'
                  ? 'active text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scissors className="w-4 h-4" />
              <span>SAÇ & YÜZ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('clothes')}
              className={`mc-tab px-4 py-2 rounded-t-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'clothes'
                  ? 'active text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shirt className="w-4 h-4" />
              <span>KIYAFETLER</span>
            </button>
          </div>

          {/* Sekme İçeriği (Kaydırılabilir) */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-4">
            
            {/* SEKME 1: SAÇ & YÜZ */}
            {activeTab === 'hair_face' && (
              <div className="space-y-4">
                
                {/* 1. Saç Modelleri */}
                <div>
                  <label className="text-xs font-extrabold text-amber-300 block mb-1.5">
                    Saç Stili (Kısa, Uzun, Örgülü vb.)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'short', name: 'Kısa' },
                      { id: 'long_wavy', name: 'Uzun Dalgalı' },
                      { id: 'braids', name: 'Örgülü' },
                      { id: 'bangs', name: 'Kaküllü' },
                      { id: 'bob', name: 'Bob Kesim' },
                      { id: 'princess_updo', name: 'Prenses Topuz' },
                      { id: 'double_buns', name: 'Çift Topuz' },
                      { id: 'twin_tails', name: 'İkili Kuyruk' },
                      { id: 'curled_princess', name: 'Prenses Bukle' },
                      { id: 'mermaid_waves', name: 'Deniz Dalgası' },
                      { id: 'ponytail', name: 'At Kuyruğu' },
                      { id: 'spiky', name: 'Dikenli Saç' },
                    ].map((h) => {
                      const active = current.hairStyle === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => update({ hairStyle: h.id as HairStyle })}
                          className={`mc-btn py-1.5 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {active ? '● ' : ''}{h.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Saç Rengi Paleti */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-extrabold text-amber-300">
                      Saç Rengi (Kahve, Sarı, Siyah vb.)
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono-tabular">
                      {current.hairColor}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => update({ hairColor: c.hex })}
                        style={{ backgroundColor: c.hex }}
                        className={`w-7 h-7 rounded border-2 cursor-pointer transition-transform ${
                          current.hairColor === c.hex
                            ? 'border-white scale-110 shadow-md ring-2 ring-amber-400'
                            : 'border-black/50 hover:scale-105'
                        }`}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                {/* 3. Saç Bitişi (Finishes) */}
                <div>
                  <label className="text-xs font-extrabold text-amber-300 block mb-1.5">
                    Saç Bitişi & Efekti
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'matte', name: 'Mat' },
                      { id: 'glitter', name: '✨ Simli' },
                      { id: 'rainbow', name: '🌈 Gökkuşağı' },
                      { id: 'ombre', name: '🎨 Ombre' },
                    ].map((f) => {
                      const active = current.hairFinish === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => update({ hairFinish: f.id as HairFinish })}
                          className={`mc-btn py-1.5 px-2 rounded-lg text-xs font-bold text-center cursor-pointer ${
                            active
                              ? 'bg-purple-600 text-white border-purple-300'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Göz & Yüz Şekilleri */}
                <div>
                  <label className="text-xs font-extrabold text-sky-300 block mb-1.5">
                    Yüz & Göz Şekilleri
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'starry', name: '⭐ Yıldızlı Gözler' },
                      { id: 'heart', name: '💖 Kalpli Gözler' },
                      { id: 'princess_glam', name: '👑 Prenses Glam' },
                      { id: 'lashed', name: '🎀 Kirpikli' },
                      { id: 'ocean_eyes', name: '🌊 Okyanus Gözler' },
                      { id: 'glasses', name: '👓 Gözlüklü' },
                      { id: 'smile', name: '😊 Gülümseyen' },
                      { id: 'happy', name: '😄 Neşeli' },
                      { id: 'cool', name: '😎 Havalı' },
                    ].map((f) => {
                      const active = current.faceStyle === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => update({ faceStyle: f.id as FaceStyle })}
                          className={`mc-btn py-1.5 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-sky-500 text-white border-sky-300 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Aksesuarlar (Taç, Şapka, Gözlük, Fiyonk) */}
                <div>
                  <label className="text-xs font-extrabold text-pink-300 block mb-1.5">
                    Aksesuarlar (Taç, Şapka, Fiyonk vb.)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'none', name: 'Yok' },
                      { id: 'princess_crown', name: '👑 Kraliyet Tacı' },
                      { id: 'diamond_tiara', name: '💎 Elmas Taç' },
                      { id: 'big_bow', name: '🎀 Büyük Fiyonk' },
                      { id: 'bear_hat', name: '🐻 Ayıcık Şapkası' },
                      { id: 'kuromi_jester', name: '💜 Kuromi Şapkası' },
                      { id: 'cat_ears', name: '🐱 Kedi Kulakları' },
                      { id: 'bunny_ears', name: '🐰 Tavşan Kulakları' },
                      { id: 'flower_crown', name: '🌸 Çiçek Tacı' },
                      { id: 'pearl_headband', name: '📿 İnci Taç' },
                      { id: 'ocean_princess_crown', name: '🧜‍♀️ Deniz Prensesi' },
                    ].map((acc) => {
                      const active = current.hatAccessory === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => update({ hatAccessory: acc.id as HatAccessory })}
                          className={`mc-btn py-1.5 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-pink-500 text-white border-pink-300 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {acc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SEKME 2: KIYAFETLER */}
            {activeTab === 'clothes' && (
              <div className="space-y-4">
                
                {/* 1. Üst Giyim (tişört, ceket, tulum) */}
                <div>
                  <label className="text-xs font-extrabold text-sky-300 block mb-1.5">
                    Üst Giyim (Tişört, Ceket, Tulum)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'casual', name: '👕 Tişört & Günlük' },
                      { id: 'explorer', name: '🧥 Ceket & Kaşif' },
                      { id: 'farmer', name: '👖 Tulum & Çiftçi' },
                      { id: 'princess_royal', name: '👑 Kraliyet Prensesi' },
                      { id: 'princess_mermaid', name: '🧜‍♀️ Deniz Korsajı' },
                      { id: 'fairy_queen', name: '🧚 Peri Kraliçesi' },
                    ].map((u) => {
                      const active = current.outfitId === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => update({ outfitId: u.id as OutfitId })}
                          className={`mc-btn py-2 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-sky-500 text-white border-sky-300 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {u.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Alt Giyim (pantolon, etek, prenses elbisesi) */}
                <div>
                  <label className="text-xs font-extrabold text-pink-300 block mb-1.5">
                    Alt Giyim (Pantolon, Etek, Prenses Elbisesi)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'pants', name: '👖 Pantolon' },
                      { id: 'frilly_skirt', name: '🎀 Fırfırlı Etek' },
                      { id: 'tulle_skirt', name: '✨ Tül Etek' },
                      { id: 'ballgown', name: '👗 Prenses Elbisesi' },
                      { id: 'sparkle_gown', name: '💎 Parıltılı Balo Elbisesi' },
                      { id: 'layered_dress', name: '🌸 Kat Kat Elbise' },
                    ].map((d) => {
                      const active = current.dressStyle === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => update({ dressStyle: d.id as DressStyle })}
                          className={`mc-btn py-2 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-pink-500 text-white border-pink-300 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Renk Hedefi Seçimi & Renk Paleti */}
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      <span>Renk Seçici Palet</span>
                    </span>
                    <span className="text-[10px] text-slate-400">Canlı Renklendir</span>
                  </div>

                  {/* Hangi parçayı boyayalım? */}
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'shirt', label: 'Üst Giyim', col: current.shirtColor },
                      { id: 'pants', label: 'Alt Giyim', col: current.pantsColor },
                      { id: 'shoes', label: 'Ayakkabılar', col: current.shoeColor || '#1e293b' },
                    ].map((target) => (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() => setColorTarget(target.id as any)}
                        className={`mc-btn py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-between gap-1 cursor-pointer ${
                          colorTarget === target.id
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'mc-btn-dark text-slate-300'
                        }`}
                      >
                        <span className="truncate">{target.label}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/40 shrink-0"
                          style={{ backgroundColor: target.col }}
                        />
                      </button>
                    ))}
                  </div>

                  {/* Renk Swatch'ları */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {COLOR_PALETTE.map((c) => {
                      const activeColor =
                        colorTarget === 'shirt'
                          ? current.shirtColor
                          : colorTarget === 'pants'
                          ? current.pantsColor
                          : current.shoeColor;
                      const isSelected = activeColor === c.hex;
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => {
                            if (colorTarget === 'shirt') update({ shirtColor: c.hex });
                            else if (colorTarget === 'pants') update({ pantsColor: c.hex });
                            else if (colorTarget === 'shoes') update({ shoeColor: c.hex });
                          }}
                          style={{ backgroundColor: c.hex }}
                          className={`w-7 h-7 rounded border-2 cursor-pointer transition-transform ${
                            isSelected
                              ? 'border-white scale-110 shadow-md ring-2 ring-amber-400'
                              : 'border-black/50 hover:scale-105'
                          }`}
                          title={c.name}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* 4. Kanat & Pelerin & Sırt Çantası */}
                <div>
                  <label className="text-xs font-extrabold text-amber-300 block mb-1.5">
                    Sırt Aksesuarı (Pelerin, Kanat vb.)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'none', name: 'Yok' },
                      { id: 'cute_backpack', name: '🎒 Sevimli Çanta' },
                      { id: 'fairy_wings', name: '🧚 Peri Kanatları' },
                      { id: 'angel_wings', name: '🪽 Melek Kanatları' },
                      { id: 'princess_cape', name: '👑 Prenses Pelerini' },
                      { id: 'crystal_royal_cape', name: '🔮 Kristal Pelerin' },
                    ].map((b) => {
                      const active = current.backAccessory === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => update({ backAccessory: b.id as BackAccessory })}
                          className={`mc-btn py-1.5 px-2 rounded-lg text-xs font-bold text-left cursor-pointer truncate ${
                            active
                              ? 'bg-purple-600 text-white border-purple-300 font-black'
                              : 'mc-btn-dark text-slate-300 hover:text-white'
                          }`}
                        >
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 3. Bottom Action Bar: "KAYDET VE BAŞLA" */}
      <footer className="w-full py-4 px-4 sm:px-8 bg-slate-900 border-t-2 border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="mc-btn mc-btn-dark py-2.5 px-5 rounded-xl text-xs font-bold text-slate-300 hover:text-white cursor-pointer w-full sm:w-auto"
        >
          ✕ Giriş Ekranına Dön
        </button>

        <button
          type="button"
          onClick={() => onSaveAndStartGame(current)}
          className="mc-btn mc-btn-green py-3 px-8 sm:px-12 rounded-xl text-white font-black text-sm sm:text-base flex items-center justify-center gap-2.5 cursor-pointer shadow-xl active:scale-95 w-full sm:w-auto"
        >
          <Play className="w-5 h-5 fill-white text-white" />
          <span className="pixel-shadow">KAYDET VE BAŞLA</span>
        </button>
      </footer>
    </div>
  );
};
