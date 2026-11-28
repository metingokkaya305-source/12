import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Backpack,
  Bird,
  BookOpen,
  Camera,
  CheckCircle2,
  Crown,
  Droplets,
  Egg,
  Fish,
  Flame,
  Footprints,
  Gamepad2,
  Gem,
  Hammer,
  Hand,
  Heart,
  Map as MapIcon,
  MapPin,
  Music,
  PackageOpen,
  Palette,
  Pickaxe,
  Search,
  Sparkles,
  Sprout,
  Trees,
  Utensils,
  Wand2,
  Wheat,
  X,
} from 'lucide-react';
import {
  GUIDE_CATEGORIES,
  GuideCategory,
  GuideEntry,
  GuideIconType,
  searchGuideEntries,
} from '../data/guideData';
import { BLOCK_META, CRAFTING_RECIPES, CraftingRecipe } from '../engine/constants';

interface GuideModalProps {
  blockPreviews: Record<number, string>;
  playerBag: Record<number, number>;
  onCraft: (recipeId: string) => void;
  onOpenCrafting: () => void;
  onClose: () => void;
}

const QUICK_SUGGESTIONS = [
  'Marangoz Tezgâhı',
  'Pelüş Oyuncak',
  'Saksı Çiçeği',
  'Pofuduk Koltuk',
  'Define Haritası',
  'Çiftçilik Görevi',
  'Cici Kuş Limon',
  'Fotoğraf Makinesi',
  'Resim Şövalesi',
  'Zümrüt',
];

function GuideVectorIcon({ type, size = 'md' }: { type: GuideIconType; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  switch (type) {
    case 'pickaxe':
      return <Pickaxe className={`${cls} text-sky-300`} />;
    case 'flame':
      return <Flame className={`${cls} text-orange-400`} />;
    case 'gem':
      return <Gem className={`${cls} text-emerald-300`} />;
    case 'tree':
      return <Trees className={`${cls} text-emerald-400`} />;
    case 'utensils':
      return <Utensils className={`${cls} text-amber-300`} />;
    case 'fish':
      return <Fish className={`${cls} text-cyan-300`} />;
    case 'wheat':
      return <Wheat className={`${cls} text-amber-300`} />;
    case 'sprout':
      return <Sprout className={`${cls} text-lime-300`} />;
    case 'heart':
      return <Heart className={`${cls} text-rose-400`} />;
    case 'egg':
      return <Egg className={`${cls} text-amber-100`} />;
    case 'gamepad':
      return <Gamepad2 className={`${cls} text-violet-300`} />;
    case 'chest':
      return <PackageOpen className={`${cls} text-amber-300`} />;
    case 'crown':
      return <Crown className={`${cls} text-amber-300`} />;
    case 'milk':
      return <Droplets className={`${cls} text-sky-200`} />;
    case 'backpack':
      return <Backpack className={`${cls} text-amber-300`} />;
    case 'hand':
      return <Hand className={`${cls} text-sky-300`} />;
    case 'hammer':
      return <Hammer className={`${cls} text-amber-300`} />;
    case 'wand':
      return <Wand2 className={`${cls} text-sky-300`} />;
    case 'footprints':
      return <Footprints className={`${cls} text-emerald-300`} />;
    case 'sparkles':
      return <Sparkles className={`${cls} text-purple-300`} />;
    case 'map':
      return <MapIcon className={`${cls} text-amber-300`} />;
    case 'camera':
      return <Camera className={`${cls} text-sky-300`} />;
    case 'palette':
      return <Palette className={`${cls} text-pink-300`} />;
    case 'music':
      return <Music className={`${cls} text-violet-300`} />;
    case 'bird':
      return <Bird className={`${cls} text-yellow-300`} />;
    case 'ladder':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <line x1="7" y1="3" x2="7" y2="21" />
          <line x1="17" y1="3" x2="17" y2="21" />
          <line x1="7" y1="7" x2="17" y2="7" />
          <line x1="7" y1="12" x2="17" y2="12" />
          <line x1="7" y1="17" x2="17" y2="17" />
        </svg>
      );
    default:
      return <Sparkles className={`${cls} text-amber-300`} />;
  }
}

export function GuideModal({
  blockPreviews,
  playerBag,
  onCraft,
  onOpenCrafting,
  onClose,
}: GuideModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GuideCategory>('Tümü');
  const [selectedId, setSelectedId] = useState<string>('pickaxe-progression');

  const results = useMemo(
    () => searchGuideEntries(query, category),
    [query, category]
  );

  useEffect(() => {
    if (results.length > 0 && !results.some((e) => e.id === selectedId)) {
      setSelectedId(results[0].id);
    }
  }, [results, selectedId]);

  const activeEntry: GuideEntry | null =
    results.find((e) => e.id === selectedId) ?? results[0] ?? null;

  const activeRecipe: CraftingRecipe | null = activeEntry?.craftRecipeId
    ? CRAFTING_RECIPES.find((r) => r.id === activeEntry.craftRecipeId) ?? null
    : null;

  const canCraftActive = activeRecipe
    ? activeRecipe.ingredients.every(
        (ing) => (playerBag[ing.itemId] ?? 0) >= ing.count
      )
    : false;

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-amber-400/70 rounded-2xl text-white max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-slate-950 border-b border-slate-700/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/60 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Oyun Kılavuzu &amp; Kaşif Rehberi
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Define haritaları, Cici Kuş Limon, fotoğraf makinesi, şövale, piyano taşları ve modlar!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCrafting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Üretim Masası</span>
              <span className="sm:hidden">Üret</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Quick Chips */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-slate-900/95 border-b border-slate-800 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-amber-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Soru sor veya ara... (örn: merdiven, sandık, zümrüt, et, kömür, balık)"
              className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-950 border-2 border-slate-700 focus:border-amber-400 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Aramayı temizle"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-semibold text-slate-400 shrink-0">Hızlı Ara:</span>
            {QUICK_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setCategory('Tümü');
                  setQuery(s);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-400/20 border border-slate-700 hover:border-amber-400/60 text-[11px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Categories */}
          <div className="flex items-center gap-1 p-1 bg-slate-950/70 rounded-xl overflow-x-auto">
            {GUIDE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Body: List + Step-by-Step Recipe Detail */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Column: Matching Entries */}
          <div className="md:col-span-5 space-y-2 md:max-h-[52vh] md:overflow-y-auto pr-0.5">
            {results.length === 0 ? (
              <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-4 text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center">
                  <Search className="w-5 h-5 text-amber-300" />
                </div>
                <div className="text-xs font-bold text-slate-200">
                  &quot;{query}&quot; için sonuç bulunamadı.
                </div>
                <p className="text-[11px] text-slate-400">
                  &quot;merdiven&quot;, &quot;sandık&quot;, &quot;zümrüt&quot;, &quot;et&quot; veya &quot;kazma&quot; yazmayı dene.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('Tümü');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Tüm Rehberi Göster
                </button>
              </div>
            ) : (
              results.map((entry) => {
                const selected = activeEntry?.id === entry.id;
                const preview =
                  entry.blockId !== undefined ? blockPreviews[entry.blockId] : undefined;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'bg-amber-400/15 border-amber-400 shadow-md'
                        : 'bg-slate-800/60 border-slate-700/80 hover:border-slate-500'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                      {preview ? (
                        <img
                          src={preview}
                          alt={entry.title}
                          className="w-7 h-7"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <GuideVectorIcon type={entry.iconType} size="md" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">
                        {entry.title}
                      </div>
                      <div className="text-[10px] font-semibold text-amber-300/90 mt-0.5">
                        {entry.category}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Active Step-by-Step Card */}
          <div className="md:col-span-7">
            {activeEntry && (
              <div className="rounded-2xl bg-slate-800/75 border-2 border-slate-700 p-4 sm:p-5 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-950 border-2 border-amber-400/60 flex items-center justify-center shrink-0 shadow-inner">
                    {activeEntry.blockId !== undefined &&
                    blockPreviews[activeEntry.blockId] ? (
                      <img
                        src={blockPreviews[activeEntry.blockId]}
                        alt={activeEntry.title}
                        className="w-10 h-10"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : (
                      <GuideVectorIcon type={activeEntry.iconType} size="lg" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30 mb-1">
                      {activeEntry.category}
                    </span>
                    <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                      {activeEntry.title}
                    </h3>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-900/70 border border-slate-700/80 rounded-xl p-3">
                  {activeEntry.summary}
                </p>

                <div className="flex items-start gap-2 rounded-xl bg-sky-500/10 border border-sky-400/30 p-3 text-xs text-sky-100">
                  <MapPin className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-sky-300">Nereden Bulunur? </span>
                    <span>{activeEntry.whereToFind}</span>
                  </div>
                </div>

                {/* Visual Step-by-Step Chain */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Adım Adım Tarif &amp; Kullanım</span>
                  </div>
                  <div className="space-y-2">
                    {activeEntry.steps.map((step, idx) => {
                      const stepImg =
                        step.itemId !== undefined
                          ? blockPreviews[step.itemId]
                          : undefined;
                      return (
                        <div
                          key={`${activeEntry.id}-step-${idx}`}
                          className="flex items-center gap-3 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2.5"
                        >
                          <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0 font-mono-tabular">
                            {idx + 1}
                          </span>
                          <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                            {stepImg ? (
                              <img
                                src={stepImg}
                                alt=""
                                className="w-6 h-6"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            ) : (
                              <GuideVectorIcon type={step.iconType ?? 'pickaxe'} size="sm" />
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-100 flex-1">
                            {step.label}
                          </span>
                          {idx < activeEntry.steps.length - 1 && (
                            <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:block" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Direct Crafting Widget if recipe linked */}
                {activeRecipe && (
                  <div
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      activeRecipe.station === 'carpenter'
                        ? 'bg-amber-950/35 border-amber-500/45'
                        : 'bg-emerald-950/50 border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {blockPreviews[activeRecipe.outputId] && (
                          <img
                            src={blockPreviews[activeRecipe.outputId]}
                            alt=""
                            className="w-6 h-6"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        <div>
                          <div
                            className={`text-xs font-bold ${
                              activeRecipe.station === 'carpenter'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            {activeRecipe.station === 'carpenter'
                              ? `Marangoz Tezgâhı Tarifi: ${BLOCK_META[activeRecipe.outputId]?.name}`
                              : `Hızlı Üretim: ${BLOCK_META[activeRecipe.outputId]?.name}`}{' '}
                            {activeRecipe.outputCount > 1
                              ? `x${activeRecipe.outputCount}`
                              : ''}
                          </div>
                          <div className="text-[11px] text-slate-300">
                            {activeRecipe.description}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canCraftActive || activeRecipe.station === 'carpenter'}
                        onClick={() => onCraft(activeRecipe.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0 flex items-center gap-1 transition-colors"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>
                          {activeRecipe.station === 'carpenter' ? 'Tezgâhta Üret' : 'Üret'}
                        </span>
                      </button>
                    </div>

                    {activeRecipe.station === 'carpenter' && (
                      <div className="text-[11px] font-semibold text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2.5 py-1.5">
                        Bu eşyayı üretmek için kurduğun Marangoz Tezgâhına dokunmalısın!
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {activeRecipe.ingredients.map((ing) => {
                        const have = playerBag[ing.itemId] ?? 0;
                        const ok = have >= ing.count;
                        return (
                          <span
                            key={`guide-ing-${ing.itemId}`}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-mono-tabular ${
                              ok
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                                : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                            }`}
                          >
                            {blockPreviews[ing.itemId] && (
                              <img
                                src={blockPreviews[ing.itemId]}
                                alt=""
                                className="w-3.5 h-3.5"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            )}
                            <span>{BLOCK_META[ing.itemId]?.name}:</span>
                            <strong>
                              {have}/{ing.count}
                            </strong>
                            {ok && <CheckCircle2 className="w-3 h-3 text-emerald-300" />}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
