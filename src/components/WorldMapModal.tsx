import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowUpRight,
  Castle,
  Compass,
  FerrisWheel,
  Gem,
  Home,
  MapPin,
  Mountain,
  Navigation,
  Palmtree,
  Sparkles,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import { PoiType, WORLD_POIS, WorldPoi } from '../engine/constants';
import { HomeMarker, VoxelEngine, WorldMapBounds } from '../engine/VoxelEngine';

const MAP_BOUNDS: WorldMapBounds = {
  minX: -145,
  maxX: 180,
  minZ: -158,
  maxZ: 188,
};

const NEW_ZONE_IDS = new Set(['fairy-castle', 'town-lunapark', 'harbor-city']);

function getPoiVisual(type: PoiType): {
  bg: string;
  border: string;
  badgeBg: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (type) {
    case 'castle':
      return {
        bg: 'bg-fuchsia-500',
        border: 'border-amber-200',
        badgeBg: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/45',
        Icon: Castle,
      };
    case 'harbor':
      return {
        bg: 'bg-sky-500',
        border: 'border-cyan-100',
        badgeBg: 'bg-sky-500/20 text-sky-200 border-sky-400/45',
        Icon: Anchor,
      };
    case 'park':
      return {
        bg: 'bg-amber-500',
        border: 'border-yellow-100',
        badgeBg: 'bg-amber-500/20 text-amber-200 border-amber-400/45',
        Icon: FerrisWheel,
      };
    case 'mine':
      return {
        bg: 'bg-indigo-500',
        border: 'border-sky-200',
        badgeBg: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/45',
        Icon: Gem,
      };
    case 'mountain':
      return {
        bg: 'bg-emerald-500',
        border: 'border-lime-200',
        badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
        Icon: Mountain,
      };
    case 'temple':
      return {
        bg: 'bg-violet-500',
        border: 'border-purple-200',
        badgeBg: 'bg-violet-500/20 text-violet-200 border-violet-400/45',
        Icon: Sparkles,
      };
    case 'island':
      return {
        bg: 'bg-teal-500',
        border: 'border-emerald-100',
        badgeBg: 'bg-teal-500/20 text-teal-200 border-teal-400/45',
        Icon: Palmtree,
      };
    case 'village':
    default:
      return {
        bg: 'bg-lime-500',
        border: 'border-white',
        badgeBg: 'bg-lime-500/20 text-lime-200 border-lime-400/45',
        Icon: Trees,
      };
  }
}

interface WorldMapModalProps {
  engine: VoxelEngine | null;
  playerPos: { x: number; y: number; z: number };
  exploredCount: number;
  discoveredPois: string[];
  homeMarkers: HomeMarker[];
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  engine,
  playerPos,
  exploredCount,
  discoveredPois,
  homeMarkers,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [homeNameInput, setHomeNameInput] = useState('');
  const [hoverCoord, setHoverCoord] = useState<{ x: number; z: number } | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas || !engine) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      engine.renderBigWorldMap(ctx, canvas.width, canvas.height, MAP_BOUNDS);
    };
    draw();
    const timer = window.setInterval(draw, 320);
    return () => window.clearInterval(timer);
  }, [engine, homeMarkers]);

  const spanX = MAP_BOUNDS.maxX - MAP_BOUNDS.minX;
  const spanZ = MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ;

  const toPercentX = (wx: number) =>
    Math.max(2, Math.min(98, ((wx - MAP_BOUNDS.minX) / spanX) * 100));
  const toPercentY = (wz: number) =>
    Math.max(2, Math.min(98, ((wz - MAP_BOUNDS.minZ) / spanZ) * 100));

  const clientToWorld = (clientX: number, clientY: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    return {
      x: Math.round(MAP_BOUNDS.minX + nx * spanX),
      z: Math.round(MAP_BOUNDS.minZ + ny * spanZ),
    };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!engine) return;
    const coords = clientToWorld(e.clientX, e.clientY, e.currentTarget);
    engine.teleportToMapLocation(coords.x, coords.z);
    onClose();
  };

  const handleTeleportPoi = (poi: WorldPoi) => {
    if (!engine) return;
    engine.teleportToMapLocation(poi.x, poi.z, poi.name);
    onClose();
  };

  const handleTeleportHome = (home: HomeMarker) => {
    if (!engine) return;
    engine.teleportToHomeMarker(home.id);
    onClose();
  };

  const newZonePois = WORLD_POIS.filter((p) => NEW_ZONE_IDS.has(p.id));
  const otherPois = WORLD_POIS.filter((p) => !NEW_ZONE_IDS.has(p.id));

  return (
    <div
      className="fixed inset-0 z-50 bg-sky-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[94dvh] rounded-3xl border-2 border-sky-300/60 bg-slate-900/95 text-white shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Vibrant PK XD-Style Map Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-slate-950 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/90 shadow flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6 text-sky-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight truncate">
                Büyük Dünya Haritası &amp; Hızlı Işınlanma
              </h2>
              <p className="text-[11px] sm:text-xs font-bold text-slate-900/85 font-mono-tabular truncate">
                Konumun: X {playerPos.x}, Y {playerPos.y}, Z {playerPos.z} · Bölge: {discoveredPois.length}/
                {WORLD_POIS.length} · Keşif: {exploredCount} alan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Haritayı Kapat"
            className="p-2 rounded-xl bg-slate-950/20 hover:bg-slate-950/35 text-slate-950 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Body: Interactive Map + Quick Teleport Sidebar */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(290px,0.9fr)] gap-4">
          {/* Left: Clickable Colorful World Canvas */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs text-sky-200 bg-sky-500/15 border border-sky-400/35 rounded-xl px-3 py-2">
              <span className="flex items-center gap-1.5 font-semibold">
                <Navigation className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Haritada istediğin şehre, parka, eve veya herhangi bir noktaya tıkla ve anında ışınlan!</span>
              </span>
            </div>

            <div className="relative w-full max-w-[560px] mx-auto aspect-[325/346] rounded-2xl border-2 border-cyan-400/50 bg-sky-900 overflow-hidden shadow-xl">
              <canvas
                ref={canvasRef}
                width={650}
                height={692}
                onClick={handleCanvasClick}
                onMouseMove={(e) => setHoverCoord(clientToWorld(e.clientX, e.clientY, e.currentTarget))}
                onMouseLeave={() => setHoverCoord(null)}
                className="w-full h-full block cursor-crosshair"
                style={{ imageRendering: 'pixelated' }}
              />

              {/* Cardinal Badges */}
              <span className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-white/25 text-[10px] font-black tracking-wider text-sky-200 shadow">
                KUZEY (K) · PERİ SARAYI
              </span>
              <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/20 text-[10px] font-bold text-slate-200">
                GÜNEY (G)
              </span>
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 origin-center px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/20 text-[10px] font-bold text-cyan-200">
                BATI (B) · AÇIK DENİZ
              </span>
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-90 origin-center px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/20 text-[10px] font-bold text-emerald-200">
                DOĞU (D)
              </span>

              {/* Clickable POI Pins */}
              {WORLD_POIS.map((poi) => {
                const { bg, border, Icon } = getPoiVisual(poi.type);
                const left = toPercentX(poi.x);
                const top = toPercentY(poi.z);
                const isNew = NEW_ZONE_IDS.has(poi.id);
                return (
                  <button
                    key={poi.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTeleportPoi(poi);
                    }}
                    onMouseEnter={() => setHoveredLabel(`${poi.name} (${poi.x}, ${poi.z}) — Işınlanmak için tıkla`)}
                    onMouseLeave={() => setHoveredLabel(null)}
                    title={`${poi.name} (${poi.x}, ${poi.z})`}
                    style={{ left: `${left}%`, top: `${top}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer transition-transform hover:scale-125 active:scale-95 focus:outline-none ${
                      isNew ? 'z-20' : 'z-10'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full ${bg} border-2 ${border} shadow-lg flex items-center justify-center text-white`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                    <span className="pointer-events-none hidden sm:block absolute left-1/2 -translate-x-1/2 top-full mt-0.5 whitespace-nowrap px-1.5 py-0.5 rounded bg-slate-950/90 border border-white/20 text-[9px] font-bold text-white shadow">
                      {poi.name}
                    </span>
                  </button>
                );
              })}

              {/* Clickable Home Marker Pins */}
              {homeMarkers.map((home) => {
                const left = toPercentX(home.x);
                const top = toPercentY(home.z);
                return (
                  <button
                    key={home.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTeleportHome(home);
                    }}
                    onMouseEnter={() => setHoveredLabel(`🏠 ${home.name} (${home.x}, ${home.z}) — Eve Işınlan`)}
                    onMouseLeave={() => setHoveredLabel(null)}
                    title={`Ev: ${home.name}`}
                    style={{ left: `${left}%`, top: `${top}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-30 cursor-pointer transition-transform hover:scale-125 active:scale-95"
                  >
                    <span className="w-7 h-7 rounded-full bg-rose-500 border-2 border-white shadow-lg flex items-center justify-center text-white">
                      <Home className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}

              {/* Hover Coordinate / Pin Tooltip */}
              {(hoveredLabel || hoverCoord) && (
                <div className="pointer-events-none absolute bottom-9 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/90 border border-sky-400/50 text-[11px] font-bold text-sky-100 whitespace-nowrap shadow-lg">
                  {hoveredLabel ?? `Tıkla ve Işınlan: X ${hoverCoord?.x}, Z ${hoverCoord?.z}`}
                </div>
              )}
            </div>

            {/* Bright PK XD Legend */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-[11px] text-slate-200 bg-slate-800/75 border border-slate-700 rounded-xl p-2.5">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#62d645] shrink-0" />
                Yeşil Çayır
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#3ba64c] shrink-0" />
                Orman &amp; Tepe
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#2ea8ff] shrink-0" />
                Nehir &amp; Deniz
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#f5dc7f] shrink-0" />
                Altın Kumsal
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-fuchsia-500 border border-amber-200 shrink-0" />
                Peri Sarayı
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-500 border border-cyan-100 shrink-0" />
                Liman Şehri
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500 border border-yellow-100 shrink-0" />
                Lunapark
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#facc15] border border-slate-950 shrink-0" />
                Sen
              </span>
            </div>
          </div>

          {/* Right: Quick Teleport List & Home Markers */}
          <div className="flex flex-col gap-3 min-h-0">
            {/* Highlighted New Lands */}
            <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 via-fuchsia-500/10 to-sky-500/15 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Yeni Keşif Alanları</span>
                </h3>
                <span className="text-[10px] font-bold text-amber-200/80">Tek Tıkla Işınlan</span>
              </div>
              <div className="space-y-1.5">
                {newZonePois.map((poi) => {
                  const { bg, badgeBg, Icon } = getPoiVisual(poi.type);
                  return (
                    <button
                      key={poi.id}
                      type="button"
                      onClick={() => handleTeleportPoi(poi)}
                      className="w-full text-left flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 hover:border-amber-300/70 transition-all cursor-pointer active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-8 h-8 rounded-xl ${bg} text-white flex items-center justify-center shrink-0 shadow`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">{poi.name}</div>
                          <div className="text-[10px] text-slate-300 line-clamp-1">{poi.description}</div>
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold shrink-0 ${badgeBg}`}>
                        <span>Git</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save & Teleport to Homes */}
            <div className="rounded-2xl border border-rose-400/35 bg-slate-800/70 p-3 space-y-2">
              <div className="text-xs font-extrabold text-rose-200 flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-rose-400" />
                <span>Evlerim ({homeMarkers.length})</span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!engine) return;
                  engine.addHomeMarker(homeNameInput || `Evim ${homeMarkers.length + 1}`);
                  setHomeNameInput('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={homeNameInput}
                  onChange={(e) => setHomeNameInput(e.target.value)}
                  placeholder="Bulunduğun yeri ev yap..."
                  maxLength={24}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-rose-400"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Kaydet</span>
                </button>
              </form>

              <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                {homeMarkers.map((home) => (
                  <div
                    key={home.id}
                    className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-700 rounded-xl px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleTeleportHome(home)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer group"
                    >
                      <span className="text-xs font-bold text-white group-hover:text-rose-200 truncate">
                        {home.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                        {home.x}, {home.z}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTeleportHome(home)}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white text-[10px] font-bold cursor-pointer shrink-0 transition-colors"
                    >
                      Işınlan
                    </button>
                    {!home.isStarter && (
                      <button
                        type="button"
                        onClick={() => engine?.removeHomeMarker(home.id)}
                        title="İşareti Sil"
                        className="text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* All Other Cities & Landmarks */}
            <div className="rounded-2xl border border-slate-700 bg-slate-800/55 p-3 flex-1 min-h-0 flex flex-col">
              <div className="text-xs font-extrabold text-emerald-200 mb-2">
                Şehirler, Köyler &amp; Keşif Noktaları ({otherPois.length})
              </div>
              <div className="space-y-1.5 overflow-y-auto max-h-52 pr-0.5">
                {otherPois.map((poi) => {
                  const { bg, Icon } = getPoiVisual(poi.type);
                  const discovered = discoveredPois.includes(poi.id);
                  return (
                    <button
                      key={poi.id}
                      type="button"
                      onClick={() => handleTeleportPoi(poi)}
                      className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 hover:border-sky-400/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-6 h-6 rounded-lg ${bg} text-white flex items-center justify-center shrink-0`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                            <span>{poi.name}</span>
                            {discovered && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                                Keşfedildi
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono-tabular text-slate-400">
                            X: {poi.x}, Z: {poi.z}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-sky-300 flex items-center gap-0.5 shrink-0">
                        <span>Git</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
