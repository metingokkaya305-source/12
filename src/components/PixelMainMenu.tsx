import React, { useEffect, useRef, useState } from 'react';
import { Palette, Play, Sparkles, Users, Crown, Heart, User, Check, Compass, Radio } from 'lucide-react';
import { AvatarAppearance } from '../engine/RemotePlayer';
import { PixelAvatarCanvas } from './PixelAvatarCanvas';

interface PixelMainMenuProps {
  playerName: string;
  appearance: AvatarAppearance;
  onSelectPlayer: (name: 'Ezgi Ada' | 'Ela' | 'Baboş') => void;
  onOpenDesigner: () => void;
  gameMode: 'normal' | 'creative';
  onSelectGameMode: (mode: 'normal' | 'creative') => void;
  roomCode: string;
  onRoomCodeChange: (code: string) => void;
  onJoinRoom: (code: string) => void;
  onStartGame: () => void;
  isOwner?: boolean;
}

export const PixelMainMenu: React.FC<PixelMainMenuProps> = ({
  playerName,
  appearance,
  onSelectPlayer,
  onOpenDesigner,
  gameMode,
  onSelectGameMode,
  roomCode,
  onRoomCodeChange,
  onJoinRoom,
  onStartGame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [avatarYaw, setAvatarYaw] = useState<number>(0);

  // Animated Sunset + Harbor City Background Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Procedural Stars / Sparkles
    const sparkles = Array.from({ length: 45 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.5,
      size: Math.random() > 0.7 ? 3 : 2,
      baseAlpha: 0.3 + Math.random() * 0.7,
      speed: 1.5 + Math.random() * 2.5,
      offset: Math.random() * Math.PI * 2,
    }));

    // Pixel Clouds
    const clouds = [
      { x: 0.05, y: 0.12, w: 140, h: 32, speed: 0.015 },
      { x: 0.35, y: 0.22, w: 200, h: 42, speed: 0.022 },
      { x: 0.68, y: 0.08, w: 160, h: 36, speed: 0.018 },
      { x: 0.88, y: 0.28, w: 120, h: 28, speed: 0.025 },
      { x: -0.15, y: 0.18, w: 180, h: 38, speed: 0.02 },
    ];

    let t = 0;

    const render = () => {
      animId = requestAnimationFrame(render);
      t += 0.016;

      // 1. Sky Gradient (Warm sunset into twilight violet)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.7);
      skyGrad.addColorStop(0, '#1e1b4b'); // deep indigo
      skyGrad.addColorStop(0.35, '#581c87'); // twilight purple
      skyGrad.addColorStop(0.65, '#be185d'); // rose magenta
      skyGrad.addColorStop(0.85, '#ea580c'); // sunset orange
      skyGrad.addColorStop(1, '#fde047'); // golden horizon
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Twinkling Sky Sparkles
      for (const sp of sparkles) {
        const alpha = Math.max(0.1, sp.baseAlpha * (0.5 + 0.5 * Math.sin(t * sp.speed + sp.offset)));
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
        const sx = sp.x * width;
        const sy = sp.y * height;
        ctx.fillRect(sx, sy, sp.size, sp.size);
        // cross sparkle glint
        if (sp.size > 2 && alpha > 0.6) {
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
          ctx.fillRect(sx - 2, sy, 5, 1);
          ctx.fillRect(sx, sy - 2, 1, 5);
        }
      }

      // 3. Pixel Clouds
      for (const c of clouds) {
        c.x += (c.speed * 0.016) / 2;
        if (c.x > 1.2) c.x = -0.3;
        const cx = c.x * width;
        const cy = c.y * height;

        ctx.fillStyle = 'rgba(253, 224, 71, 0.2)'; // warm cloud rim
        ctx.fillRect(cx - 4, cy - 4, c.w + 8, c.h + 8);

        ctx.fillStyle = 'rgba(244, 114, 182, 0.4)'; // sunset cloud body
        ctx.fillRect(cx, cy, c.w, c.h);

        ctx.fillStyle = 'rgba(254, 243, 199, 0.45)'; // top fluff
        ctx.fillRect(cx + 20, cy - 8, c.w * 0.6, 8);
        ctx.fillRect(cx + 40, cy - 14, c.w * 0.35, 6);
      }

      // 4. Distant Mountain Silhouette
      const horizY = height * 0.62;
      ctx.fillStyle = '#31103f';
      ctx.beginPath();
      ctx.moveTo(0, horizY);
      ctx.lineTo(width * 0.15, horizY - 45);
      ctx.lineTo(width * 0.28, horizY - 20);
      ctx.lineTo(width * 0.42, horizY - 60);
      ctx.lineTo(width * 0.58, horizY - 30);
      ctx.lineTo(width * 0.72, horizY - 70);
      ctx.lineTo(width * 0.88, horizY - 25);
      ctx.lineTo(width, horizY - 40);
      ctx.lineTo(width, horizY);
      ctx.closePath();
      ctx.fill();

      // 5. Calm Sea with Golden Sunset Glow
      const seaGrad = ctx.createLinearGradient(0, horizY, 0, height);
      seaGrad.addColorStop(0, '#701a75');
      seaGrad.addColorStop(0.3, '#3b0764');
      seaGrad.addColorStop(1, '#09090b');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizY, width, height - horizY);

      // Shimmering Golden Water Reflection Lines
      const waveCount = 14;
      for (let i = 0; i < waveCount; i++) {
        const wy = horizY + (i / waveCount) * (height - horizY);
        const waveW = width * (0.35 + (i / waveCount) * 0.55);
        const waveX = (width - waveW) / 2 + Math.sin(t * 1.8 + i) * 16;
        const alpha = Math.max(0.12, 0.45 - (i / waveCount) * 0.35);
        ctx.fillStyle = `rgba(253, 186, 116, ${alpha})`;
        ctx.fillRect(waveX, wy, waveW, 2);
      }

      // 6. Harbor City & Lighthouse Silhouette
      const cityY = horizY - 2;
      ctx.fillStyle = '#180d26';

      // Harbor pier / dock promenade
      ctx.fillRect(0, cityY - 8, width * 0.45, 12);
      ctx.fillRect(width * 0.7, cityY - 6, width * 0.3, 10);

      // Buildings & Mansions silhouette
      const buildings = [
        { x: 0.02, w: 34, h: 48 },
        { x: 0.06, w: 26, h: 62 },
        { x: 0.10, w: 42, h: 44 },
        { x: 0.15, w: 30, h: 74 }, // Clock tower
        { x: 0.20, w: 36, h: 52 },
        { x: 0.25, w: 28, h: 40 },
        { x: 0.30, w: 46, h: 58 },
        { x: 0.36, w: 32, h: 46 },
        { x: 0.72, w: 38, h: 54 },
        { x: 0.77, w: 28, h: 42 },
        { x: 0.82, w: 44, h: 60 },
        { x: 0.88, w: 30, h: 86 }, // Lighthouse
        { x: 0.93, w: 36, h: 48 },
      ];

      for (const b of buildings) {
        const bx = b.x * width;
        ctx.fillRect(bx, cityY - b.h, b.w, b.h);
        // Triangle roof
        ctx.beginPath();
        ctx.moveTo(bx - 3, cityY - b.h);
        ctx.lineTo(bx + b.w / 2, cityY - b.h - 16);
        ctx.lineTo(bx + b.w + 3, cityY - b.h);
        ctx.closePath();
        ctx.fill();
      }

      // Docked Sailing Ship Masts (left harbor)
      ctx.fillRect(width * 0.41, cityY - 55, 3, 55);
      ctx.fillRect(width * 0.44, cityY - 68, 3, 68);
      ctx.fillRect(width * 0.43 - 18, cityY - 48, 38, 2);
      ctx.fillRect(width * 0.43 - 14, cityY - 32, 30, 2);

      // Lighthouse Rotating Beam (at 0.88 * width)
      const lhX = 0.88 * width + 15;
      const lhY = cityY - 86 - 6;

      // Glowing beacon head
      ctx.fillStyle = '#fde047';
      ctx.fillRect(lhX - 4, lhY - 4, 8, 8);

      // Sweeping beam of light
      const beamAngle = t * 0.8;
      const beamLen = Math.min(width, height) * 0.75;
      const cosA = Math.cos(beamAngle);
      const sinA = Math.sin(beamAngle);

      if (sinA > -0.2) {
        ctx.save();
        const beamGrad = ctx.createRadialGradient(lhX, lhY, 10, lhX, lhY, beamLen);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.4)');
        beamGrad.addColorStop(0.6, 'rgba(253, 224, 71, 0.15)');
        beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(lhX, lhY);
        ctx.arc(lhX, lhY, beamLen, beamAngle - 0.22, beamAngle + 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden select-none flex flex-col justify-between">
      {/* 1. Animated Sunset + Harbor City Background Canvas (with soft blur) */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none"
        style={{ filter: 'blur(1.5px)' }}
      />

      {/* Subtle pixel vignette for cinematic feel */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 40%, transparent 45%, rgba(10, 10, 25, 0.65) 100%)',
        }}
      />

      {/* 2. COMPLETELY TITLE-FREE TOP SECTION (Clean, airy, zero logos, zero banners) */}
      <header className="relative z-10 w-full pt-4 px-6 flex items-center justify-between pointer-events-auto">
        {/* Soft sparkle badge indicating family world */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-amber-200 text-xs font-mono-tabular">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Masal Dünyası</span>
        </div>

        {/* Quick device / family active indicator */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-slate-300 text-xs font-mono-tabular">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Hazır</span>
        </div>
      </header>

      {/* 3. MAIN PANELS: OYUNCU BİLGİSİ (Left) & OYUN MODU SEÇİMİ (Right) */}
      <main className="relative z-10 flex-1 flex flex-col md:flex-row items-center justify-between px-4 sm:px-8 md:px-14 py-2 gap-4 max-w-7xl mx-auto w-full pointer-events-none">
        
        {/* SOL PANEL: OYUNCU BİLGİSİ */}
        <section
          aria-label="Oyuncu Bilgisi"
          className="mc-panel p-4 sm:p-5 rounded-2xl w-full max-w-[340px] pointer-events-auto flex flex-col items-center gap-3 backdrop-blur-md"
        >
          {/* Header Tag */}
          <div className="w-full flex items-center justify-between pb-2 border-b border-white/15">
            <span className="text-[11px] font-extrabold tracking-wider text-sky-300 font-mono-tabular uppercase">
              Oyuncu Bilgisi
            </span>
            <span className="text-[10px] text-slate-400 font-mono-tabular">Cihaz Profili</span>
          </div>

          {/* Welcome Text + Player Name */}
          <div className="w-full text-center space-y-0.5">
            <div className="text-xs text-amber-300/90 font-bold tracking-wide">
              ✨ Hoş Geldin
            </div>
            <div className="text-xl sm:text-2xl font-black text-white pixel-shadow truncate">
              {playerName}
            </div>
          </div>

          {/* Profile Switcher Pills (Ezgi Ada, Ela, Baboş) */}
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {(['Ezgi Ada', 'Ela', 'Baboş'] as const).map((name) => {
              const active = playerName.toLowerCase().includes(name.toLowerCase());
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectPlayer(name)}
                  className={`mc-btn py-1.5 px-1 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? 'bg-sky-500 text-white border-sky-300'
                      : 'mc-btn-dark text-slate-300 hover:text-white'
                  }`}
                >
                  {name === 'Ezgi Ada' ? (
                    <Crown className="w-3 h-3 text-amber-300" />
                  ) : name === 'Ela' ? (
                    <Heart className="w-3 h-3 text-pink-300" />
                  ) : (
                    <User className="w-3 h-3 text-sky-300" />
                  )}
                  <span className="truncate">{name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {/* 3D Pixel Character Viewport */}
          <div className="relative w-full h-[180px] sm:h-[200px] rounded-xl bg-slate-950/70 border-2 border-slate-700/80 overflow-hidden flex items-center justify-center">
            <PixelAvatarCanvas
              appearance={appearance}
              playerName={playerName}
              yaw={avatarYaw}
              onYawChange={setAvatarYaw}
              className="w-full h-full"
            />
            {/* Quick helper tag */}
            <span className="absolute bottom-1.5 text-[9px] text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded border border-white/10 pointer-events-none">
              Döndürmek için sürükle
            </span>
          </div>

          {/* "Karakterini Tasarla" Button */}
          <button
            type="button"
            onClick={onOpenDesigner}
            className="mc-btn w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95"
          >
            <Palette className="w-4 h-4 text-amber-200" />
            <span className="pixel-shadow-sm">Karakterini Tasarla</span>
          </button>
        </section>

        {/* SAĞ PANEL: OYUN MODU SEÇİMİ */}
        <section
          aria-label="Oyun Modu Seçimi"
          className="mc-panel p-4 sm:p-5 rounded-2xl w-full max-w-[340px] pointer-events-auto flex flex-col gap-3 backdrop-blur-md"
        >
          {/* Header Tag */}
          <div className="w-full flex items-center justify-between pb-2 border-b border-white/15">
            <span className="text-[11px] font-extrabold tracking-wider text-amber-300 font-mono-tabular uppercase">
              Oyun Modu Seçimi
            </span>
            <Compass className="w-3.5 h-3.5 text-amber-300" />
          </div>

          {/* Mode 1: Normal Mod (Topla & Üret) */}
          <button
            type="button"
            onClick={() => onSelectGameMode('normal')}
            className={`mc-btn w-full p-2.5 rounded-xl text-left cursor-pointer transition-all ${
              gameMode === 'normal'
                ? 'bg-emerald-950/90 border-emerald-400 text-white ring-2 ring-emerald-500/40'
                : 'mc-btn-dark text-slate-300 hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-emerald-300 flex items-center gap-1.5">
                <span>⛏️</span>
                <span>Normal Mod</span>
              </span>
              {gameMode === 'normal' && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-200 text-[10px] font-bold border border-emerald-400/50">
                  Aktif
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Topla & Üret · Kaynak topla, alet yap ve masalsı dünyayı keşfet
            </div>
          </button>

          {/* Mode 2: Yaratıcı Mod (Her Şey Sınırsız Açık) */}
          <button
            type="button"
            onClick={() => onSelectGameMode('creative')}
            className={`mc-btn w-full p-2.5 rounded-xl text-left cursor-pointer transition-all ${
              gameMode === 'creative'
                ? 'bg-purple-950/90 border-purple-400 text-white ring-2 ring-purple-500/40'
                : 'mc-btn-dark text-slate-300 hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-purple-300 flex items-center gap-1.5">
                <span>✨</span>
                <span>Yaratıcı Mod</span>
              </span>
              {gameMode === 'creative' && (
                <span className="px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-200 text-[10px] font-bold border border-purple-400/50">
                  Aktif
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Her Şey Sınırsız Açık · Tüm eşyalarla sınırsızca inşa et
            </div>
          </button>

          {/* Sub-section: Canlı Oda (4 Haneli Kod) */}
          <div className="mt-1 pt-2.5 border-t border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="room-code-input" className="text-[11px] font-bold text-sky-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>Canlı Oda (4 Haneli Kod)</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono-tabular">Çoklu Oyuncu</span>
            </div>

            <div className="flex gap-2">
              <input
                id="room-code-input"
                type="text"
                value={roomCode}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 8);
                  onRoomCodeChange(val);
                }}
                maxLength={8}
                placeholder="Örn: 1234"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border-2 border-slate-700 text-sm font-mono-tabular text-amber-300 tracking-wider font-extrabold text-center focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={() => {
                  if (roomCode.trim()) onJoinRoom(roomCode.trim());
                }}
                className="mc-btn px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer shrink-0"
              >
                Katıl
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 4. BOTTOM-CENTER: BÜYÜK YEŞİL PİKSELLİ "OYUNA BAŞLA" BUTONU */}
      <footer className="relative z-10 w-full pb-6 sm:pb-8 flex flex-col items-center justify-center pointer-events-auto px-4">
        <button
          type="button"
          onClick={onStartGame}
          className="mc-btn mc-btn-green py-3.5 px-8 sm:px-12 rounded-2xl text-white font-black text-lg sm:text-xl flex items-center justify-center gap-3 cursor-pointer shadow-2xl active:scale-95 transition-transform"
        >
          <Play className="w-6 h-6 fill-white text-white" />
          <span className="pixel-shadow tracking-wide">OYUNA BAŞLA</span>
        </button>

        <p className="text-[11px] text-amber-100/75 font-mono-tabular mt-2 text-center pixel-shadow-sm">
          {playerName} kendi özel evinin içinde (kapısı kapalı) oyuna başlar
        </p>
      </footer>
    </div>
  );
};
