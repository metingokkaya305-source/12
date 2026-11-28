import React from 'react';
import {
  Blocks,
  Car,
  CheckCircle2,
  Crown,
  Footprints,
  Heart,
  Rocket,
  Sparkles,
  Wand2,
  Waves,
  X,
} from 'lucide-react';
import { BLOCKS, BLOCK_META } from '../engine/constants';
import {
  EnabledMods,
  MOD_CATALOG,
  ModId,
  countEnabledMods,
} from '../mods/modManager';

interface ModManagerModalProps {
  enabledMods: EnabledMods;
  blockPreviews: Record<number, string>;
  onToggleMod: (modId: ModId) => void;
  onClose: () => void;
}

const MOD_PREVIEW_ITEMS: Partial<Record<ModId, number[]>> = {
  kuromi_decor: [
    BLOCKS.HEART_BED,
    BLOCKS.STAR_LAMP,
    BLOCKS.GIANT_PLUSH,
    BLOCKS.CAKE_STAND,
    BLOCKS.MUSIC_BOX,
  ],
  magic_items: [
    BLOCKS.JUMP_POTION,
    BLOCKS.SPEED_POTION,
    BLOCKS.HOME_TELEPORT_STONE,
  ],
  space_rocket: [
    BLOCKS.SPACE_ROCKET_ITEM,
    BLOCKS.ASTRONAUT_HELMET,
    BLOCKS.STAR_BLOCK,
  ],
  underwater_mermaid: [
    BLOCKS.MERMAID_NECKLACE,
    BLOCKS.SEA_LANTERN,
    BLOCKS.CORAL_PINK,
    BLOCKS.CORAL_BLUE,
  ],
  super_vehicles: [
    BLOCKS.MINI_RACE_CAR,
    BLOCKS.HOVERBOARD,
  ],
  castle_kingdom: [
    BLOCKS.CASTLE_BATTLEMENT,
    BLOCKS.ROYAL_THRONE,
    BLOCKS.CASTLE_FLAG,
    BLOCKS.DRAWBRIDGE,
    BLOCKS.ROYAL_CHANDELIER,
  ],
};

function ModVectorIcon({ id }: { id: ModId }) {
  switch (id) {
    case 'pets':
      return <Heart className="w-6 h-6 text-pink-300 fill-pink-400/30" />;
    case 'kuromi_decor':
      return <Sparkles className="w-6 h-6 text-purple-300" />;
    case 'magic_items':
      return <Wand2 className="w-6 h-6 text-sky-300" />;
    case 'dinosaurs':
      return <Footprints className="w-6 h-6 text-emerald-300" />;
    case 'space_rocket':
      return <Rocket className="w-6 h-6 text-indigo-300" />;
    case 'underwater_mermaid':
      return <Waves className="w-6 h-6 text-cyan-300" />;
    case 'super_vehicles':
      return <Car className="w-6 h-6 text-amber-300" />;
    case 'castle_kingdom':
      return <Crown className="w-6 h-6 text-rose-300" />;
  }
}

export const ModManagerModal: React.FC<ModManagerModalProps> = ({
  enabledMods,
  blockPreviews,
  onToggleMod,
  onClose,
}) => {
  const activeCount = countEnabledMods(enabledMods);

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-55 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-violet-400/75 rounded-2xl text-white max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/60 flex items-center justify-center shrink-0">
              <Blocks className="w-5 h-5 text-violet-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold truncate">
                  Mod Yöneticisi (Mod Packs)
                </h2>
                <span className="text-[11px] font-bold font-mono-tabular px-2 py-0.5 rounded-md bg-violet-500/25 border border-violet-400/40 text-violet-200 shrink-0">
                  {activeCount}/{MOD_CATALOG.length} Aktif
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                İstediğin mod paketini aç veya kapat; canlı hayvanlar ve özel eşyalar anında dünyana eklenir!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mod Pack Cards */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MOD_CATALOG.map((mod) => {
            const active = Boolean(enabledMods[mod.id]);
            const previewIds = MOD_PREVIEW_ITEMS[mod.id] ?? [];

            return (
              <div
                key={mod.id}
                className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 transition-all ${
                  active
                    ? 'bg-slate-800/95 border-emerald-400 shadow-lg shadow-emerald-500/10'
                    : 'bg-slate-800/55 border-slate-700 hover:border-slate-500'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-2xl border border-white/15 flex items-center justify-center shrink-0 bg-slate-950"
                        style={{
                          boxShadow: active ? `0 0 18px ${mod.accentColor}44` : undefined,
                        }}
                      >
                        <ModVectorIcon id={mod.id} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-extrabold text-white">{mod.name}</h3>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950 border border-slate-700"
                            style={{ color: mod.accentColor }}
                          >
                            {mod.badgeText}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-300 mt-0.5">
                          {mod.tagline}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{mod.description}</p>

                  <ul className="space-y-1 text-[11px] text-slate-200 bg-slate-950/60 border border-slate-700/70 rounded-xl p-2.5">
                    {mod.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-1.5">
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: mod.accentColor }}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {previewIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {previewIds.map((bid) => (
                        <span
                          key={`mod-prev-${bid}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-semibold text-slate-200"
                        >
                          {blockPreviews[bid] && (
                            <img
                              src={blockPreviews[bid]}
                              alt={BLOCK_META[bid]?.name}
                              className="w-4 h-4"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <span>{BLOCK_META[bid]?.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      active ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {active ? 'Mod Etkin (Dünyada Aktif)' : 'Mod Kapalı'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleMod(mod.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all active:scale-95 ${
                      active
                        ? 'bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/60 text-rose-200'
                        : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-md'
                    }`}
                  >
                    {active ? 'Kapat' : 'Modu Aç'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            Açtığın mod eşyaları otomatik olarak Envanter &amp; Ev Eşyaları / Tarım &amp; Aletler bölümüne eklenir.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
          >
            Tamam &amp; Oyuna Dön
          </button>
        </div>
      </div>
    </div>
  );
};
