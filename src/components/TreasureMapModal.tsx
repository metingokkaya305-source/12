import React from 'react';
import { Compass, Flame, Home, MapPin, Navigation, Sparkles, X } from 'lucide-react';
import { TreasureHuntHudInfo } from '../engine/VoxelEngine';

interface TreasureMapModalProps {
  hunt: TreasureHuntHudInfo;
  playerX: number;
  playerZ: number;
  onClose: () => void;
}

export const TreasureMapModal: React.FC<TreasureMapModalProps> = ({
  hunt,
  playerX,
  playerZ,
  onClose,
}) => {
  // Fit starter home (8, 9), player, and treasure X comfortably inside a 260x220 parchment SVG
  const homeX = 8;
  const homeZ = 9;
  const minX = Math.min(homeX, playerX, hunt.x) - 18;
  const maxX = Math.max(homeX, playerX, hunt.x) + 18;
  const minZ = Math.min(homeZ, playerZ, hunt.z) - 18;
  const maxZ = Math.max(homeZ, playerZ, hunt.z) + 18;
  const span = Math.max(maxX - minX, maxZ - minZ, 60);
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;

  const toSvg = (wx: number, wz: number) => {
    const nx = ((wx - (midX - span / 2)) / span) * 230 + 25;
    const ny = ((wz - (midZ - span / 2)) / span) * 180 + 20;
    return {
      x: Math.max(22, Math.min(258, nx)),
      y: Math.max(20, Math.min(200, ny)),
    };
  };

  const homePt = toSvg(homeX, homeZ);
  const playerPt = toSvg(playerX, playerZ);
  const targetPt = toSvg(hunt.x, hunt.z);

  const tempStyle =
    hunt.tempLevel === 'burning'
      ? 'bg-rose-600/90 border-rose-300 text-white'
      : hunt.tempLevel === 'hot'
        ? 'bg-amber-600/90 border-amber-300 text-white'
        : hunt.tempLevel === 'warm'
          ? 'bg-yellow-700/85 border-yellow-400 text-amber-100'
          : 'bg-sky-900/85 border-sky-400 text-sky-100';

  const tempMeterWidth =
    hunt.tempLevel === 'burning'
      ? '98%'
      : hunt.tempLevel === 'hot'
        ? '76%'
        : hunt.tempLevel === 'warm'
          ? '48%'
          : '20%';

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-lg w-full rounded-3xl border-4 border-amber-700/80 bg-[#f4e4bc] text-[#45270b] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Parchment Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#e6cf99] border-b-2 border-amber-800/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-800/15 border border-amber-800/35 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-amber-900" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-[#3b1f06] truncate">
                Gizli Define Haritası
              </h2>
              <p className="text-xs font-semibold text-amber-900/80 truncate">
                {hunt.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-amber-900/15 hover:bg-amber-900/25 text-amber-950 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Parchment Map Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="relative rounded-2xl border-2 border-amber-900/35 bg-[#eed9a4] p-2 shadow-inner">
            <svg
              viewBox="0 0 280 220"
              className="w-full h-52 sm:h-56 rounded-xl"
              aria-label="Define haritası çizimi"
            >
              {/* Subtle parchment grid & terrain islands */}
              <rect x="0" y="0" width="280" height="220" rx="10" fill="#ebd39c" />
              <path
                d="M 18 45 Q 65 25 110 55 T 215 40 Q 250 75 245 140 Q 225 190 155 192 Q 80 202 35 162 Q 12 105 18 45 Z"
                fill="#e2c383"
                stroke="#b78c4a"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line x1="20" y1="110" x2="260" y2="110" stroke="#c49a58" strokeWidth="0.7" strokeDasharray="3 5" />
              <line x1="140" y1="15" x2="140" y2="205" stroke="#c49a58" strokeWidth="0.7" strokeDasharray="3 5" />

              {/* Compass Rose (Top Right) */}
              <g transform="translate(248, 34)">
                <circle cx="0" cy="0" r="17" fill="#f6e7c1" stroke="#8c5a21" strokeWidth="1.4" />
                <polygon points="0,-13 3.5,-3 0,-5 -3.5,-3" fill="#b91c1c" />
                <polygon points="0,13 3.5,3 0,5 -3.5,3" fill="#784715" />
                <text x="0" y="-19" textAnchor="middle" fontSize="8" fontWeight="bold" fill="#7c2d12">
                  K
                </text>
                <text x="0" y="25" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#784715">
                  G
                </text>
                <text x="22" y="3" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#784715">
                  D
                </text>
                <text x="-22" y="3" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#784715">
                  B
                </text>
              </g>

              {/* Dotted Explorer Path from Player to X */}
              <line
                x1={playerPt.x}
                y1={playerPt.y}
                x2={targetPt.x}
                y2={targetPt.y}
                stroke="#9a3412"
                strokeWidth="2.5"
                strokeDasharray="6 5"
                strokeLinecap="round"
              />

              {/* Starter Home Landmark */}
              <g transform={`translate(${homePt.x}, ${homePt.y})`}>
                <circle cx="0" cy="0" r="8" fill="#fef3c7" stroke="#92400e" strokeWidth="1.5" />
                <polygon points="-4,1 0,-4 4,1 4,4 -4,4" fill="#b45309" />
                <text x="0" y="16" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#5c330d">
                  Evim
                </text>
              </g>

              {/* Player Marker */}
              <g transform={`translate(${playerPt.x}, ${playerPt.y})`}>
                <circle cx="0" cy="0" r="8.5" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
                <circle cx="0" cy="0" r="3" fill="#ffffff" />
                <text x="0" y="-12" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#0c4a6e">
                  Sen
                </text>
              </g>

              {/* Bold Red X Treasure Mark */}
              <g transform={`translate(${targetPt.x}, ${targetPt.y})`}>
                <circle cx="0" cy="0" r="14" fill="rgba(220,38,38,0.16)" />
                <line x1="-8" y1="-8" x2="8" y2="8" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
                <line x1="8" y1="-8" x2="-8" y2="8" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
                <text x="0" y="21" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#991b1b">
                  Hazine!
                </text>
              </g>
            </svg>
          </div>

          {/* Hot / Cold Indicator Card */}
          <div className={`rounded-2xl border-2 px-4 py-3 space-y-2 ${tempStyle}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black text-xs sm:text-sm">
                <Flame className="w-4 h-4 shrink-0" />
                <span>{hunt.tempLabel}</span>
              </div>
              <span className="text-xs font-extrabold font-mono-tabular px-2 py-0.5 rounded-lg bg-black/25">
                ~{hunt.distance} adım
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-300 via-amber-300 to-rose-400 transition-all duration-300"
                style={{ width: tempMeterWidth }}
              />
            </div>
          </div>

          {/* Direction & Coordinates */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#e7d099] border border-amber-800/30 p-3 flex items-center gap-2.5">
              <Navigation
                className="w-5 h-5 text-red-700 shrink-0 transition-transform"
                style={{ transform: `rotate(${Math.round(hunt.relativeAngleDeg)}deg)` }}
              />
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-900/75">Pusula Yönü</div>
                <div className="font-black text-[#3b1f06]">{hunt.compassDir}</div>
              </div>
            </div>
            <div className="rounded-xl bg-[#e7d099] border border-amber-800/30 p-3 flex items-center gap-2.5">
              <MapPin className="w-5 h-5 text-amber-800 shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-900/75">Bölge İpucu</div>
                <div className="font-black text-[#3b1f06]">{hunt.biomeHint}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-amber-900/10 border border-amber-900/25 px-3.5 py-2.5 text-xs font-semibold text-[#45270b] flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {hunt.kind === 'chest'
                ? 'Gökyüzüne uzanan altın ışık sütununu takip et ve gizli Hazine Sandığına dokun!'
                : 'Gökyüzüne uzanan altın ışık sütununu takip et ve parlayan Zengin Maden Damarını kır!'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900/80">
              <Home className="w-3.5 h-3.5" />
              <span>Hedef Konum: X:{hunt.x} · Z:{hunt.z}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-700 text-amber-50 font-extrabold text-xs shadow-md cursor-pointer transition-transform active:scale-95"
            >
              Hazine Avına Başla!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
