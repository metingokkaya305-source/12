import React, { useState } from 'react';
import { Anchor, Compass, Navigation, Ship, Sparkles, X } from 'lucide-react';
import { BLOCK_META } from '../engine/constants';
import { VoxelEngine } from '../engine/VoxelEngine';

interface ShipyardModalProps {
  payload: { x: number; y: number; z: number; gameMode: string };
  playerBag: Record<number, number>;
  blockPreviews: Record<number, string>;
  engine: VoxelEngine | null;
  onClose: () => void;
}

interface BoatCraftOption {
  id: string;
  name: string;
  desc: string;
  speed: string;
  capacity: string;
  badge: string;
  ingredients: Array<{ itemId: number; count: number }>;
}

const BOAT_OPTIONS: BoatCraftOption[] = [
  {
    id: 'rowboat',
    name: 'Küçük Kürekli Sandal',
    desc: 'Tek kişilik pratik ahşap sandal. Sığ sularda ve körfezde hızlı gezinti için ideal.',
    speed: 'Orta',
    capacity: '1 Kişi',
    badge: '🚣',
    ingredients: [
      { itemId: 6, count: 4 }, // PLANKS
      { itemId: 5, count: 2 }, // WOOD
    ],
  },
  {
    id: 'speedboat',
    name: 'Modern Sürat Teknesi',
    desc: 'Yüksek motor gücüne sahip aerodinamik sürat teknesi. Açık denizde fırtına gibi eser!',
    speed: 'Çok Hızlı',
    capacity: '2 Kişi',
    badge: '🚤',
    ingredients: [
      { itemId: 6, count: 8 },  // PLANKS
      { itemId: 173, count: 2 }, // GOLD_BLOCK / IRON equivalent
      { itemId: 172, count: 2 }, // SAIL_CLOTH
    ],
  },
  {
    id: 'sailboat',
    name: 'Büyük Yelkenli Gezi Gemisi',
    desc: 'Geniş güverteli, kaptan köşklü, arkadaşlarınla birlikte binebileceğin muhteşem yelkenli!',
    speed: 'Hızlı & Dengeli',
    capacity: '5 Kişi',
    badge: '⛵',
    ingredients: [
      { itemId: 6, count: 12 }, // PLANKS
      { itemId: 172, count: 6 }, // SAIL_CLOTH
      { itemId: 5, count: 6 },  // WOOD
    ],
  },
];

export const ShipyardModal: React.FC<ShipyardModalProps> = ({
  payload,
  playerBag,
  blockPreviews,
  engine,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>('speedboat');
  const isCreative = payload.gameMode === 'creative';
  const selectedBoat = BOAT_OPTIONS.find((b) => b.id === selectedId) || BOAT_OPTIONS[1];

  const canCraft =
    isCreative ||
    selectedBoat.ingredients.every((ing) => (playerBag[ing.itemId] ?? 0) >= ing.count);

  const handleLaunch = () => {
    if (!canCraft) return;
    if (engine) {
      engine.spawnCraftedBoat(selectedBoat.id);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-cyan-500/40 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-cyan-950 via-slate-900 to-sky-950 border-b border-cyan-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Anchor className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-wide">Tersane & Tekne Üretim Tezgâhı</h2>
              <p className="text-xs text-cyan-300/80">Deniz araçları üret ve limandan suya indir</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-6">
          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BOAT_OPTIONS.map((boat) => {
              const isSelected = boat.id === selectedId;
              return (
                <button
                  key={boat.id}
                  onClick={() => setSelectedId(boat.id)}
                  className={`rounded-2xl p-4 text-left border flex flex-col justify-between gap-3 transition-all ${
                    isSelected
                      ? 'bg-cyan-950/60 border-cyan-400 shadow-lg shadow-cyan-950/50 scale-[1.02]'
                      : 'bg-slate-800/80 border-slate-700 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{boat.badge}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-cyan-300 border border-cyan-500/30">
                      {boat.capacity}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{boat.name}</h3>
                    <p className="text-[11px] text-cyan-200/70 mt-0.5">Hız: {boat.speed}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Boat Details & Ingredients */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>{selectedBoat.badge}</span>
                <span>{selectedBoat.name}</span>
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{selectedBoat.desc}</p>
            </div>

            <div className="border-t border-slate-800/80 pt-3">
              <span className="text-xs font-bold text-slate-400 block mb-2">Gerekli Malzemeler:</span>
              <div className="flex flex-wrap gap-2">
                {selectedBoat.ingredients.map((ing) => {
                  const have = playerBag[ing.itemId] ?? 0;
                  const enough = isCreative || have >= ing.count;
                  const meta = BLOCK_META[ing.itemId];
                  return (
                    <div
                      key={ing.itemId}
                      className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                        enough
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                          : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      <span>{meta?.name || 'Malzeme'}</span>
                      <span className="font-mono">
                        {have}/{ing.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {isCreative ? '✨ Yaratıcı Mod: Malzeme gerektirmez, anında suya indirilir.' : 'Normal Mod: İlgili malzemeler çantadan harcanır.'}
          </span>
          <button
            disabled={!canCraft}
            onClick={handleLaunch}
            className={`px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2 shadow-lg transition-all ${
              canCraft
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-cyan-500/25 cursor-pointer scale-105'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
            }`}
          >
            <Navigation className="w-4 h-4" />
            <span>Tekneyi Üret & Suya İndir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
