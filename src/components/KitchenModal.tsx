import React, { useState } from 'react';
import {
  Cake,
  ChefHat,
  Flame,
  Heart,
  Pizza,
  Sparkles,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  BLOCK_META,
  FOOD_META,
  FURNACE_FUELS,
  FURNACE_SMELTABLES,
  KITCHEN_RECIPES,
  KitchenRecipe,
} from '../engine/constants';
import { KitchenModalPayload, VoxelEngine } from '../engine/VoxelEngine';

interface KitchenModalProps {
  payload: KitchenModalPayload;
  playerBag: Record<number, number>;
  blockPreviews: Record<number, string>;
  engine: VoxelEngine | null;
  onClose: () => void;
}

type KitchenTab = 'fastfood' | 'bakery' | 'furnace';

export const KitchenModal: React.FC<KitchenModalProps> = ({
  payload,
  playerBag,
  blockPreviews,
  engine,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<KitchenTab>(
    payload.stationType === 'counter' ? 'fastfood' : 'fastfood'
  );

  const isCreative = payload.gameMode === 'creative';
  const fastfoodRecipes = KITCHEN_RECIPES.filter((r) => r.category === 'fastfood');
  const bakeryRecipes = KITCHEN_RECIPES.filter((r) => r.category === 'bakery');
  const furnace = payload.furnace;
  const activeJob = payload.activeJob;

  const activeJobRecipe = activeJob
    ? KITCHEN_RECIPES.find((r) => r.id === activeJob.recipeId)
    : null;
  const activeJobPct = activeJob
    ? Math.min(100, Math.round((activeJob.elapsed / Math.max(0.1, activeJob.duration)) * 100))
    : 0;

  const renderRecipeGrid = (recipes: KitchenRecipe[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {recipes.map((recipe) => {
        const outMeta = BLOCK_META[recipe.outputId];
        const foodStats = FOOD_META[recipe.outputId];
        const canCraft =
          isCreative ||
          recipe.ingredients.every((ing) => (playerBag[ing.itemId] ?? 0) >= ing.count);
        const busy = Boolean(activeJob);

        return (
          <div
            key={recipe.id}
            className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
              canCraft
                ? 'bg-slate-800/85 border-amber-400/40 hover:border-amber-300/75'
                : 'bg-slate-900/70 border-slate-700/70 opacity-85'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0 relative">
                  {blockPreviews[recipe.outputId] ? (
                    <img
                      src={blockPreviews[recipe.outputId]}
                      alt={outMeta?.name}
                      className="w-8 h-8"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <span className="text-xl">{recipe.badge}</span>
                  )}
                  {recipe.outputCount > 1 && (
                    <span className="absolute -bottom-1 -right-1 px-1 rounded bg-amber-400 text-slate-950 text-[10px] font-black font-mono-tabular">
                      x{recipe.outputCount}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-white truncate flex items-center gap-1">
                    <span>{recipe.badge}</span>
                    <span className="truncate">{recipe.name}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug mt-0.5">
                    {recipe.description}
                  </p>
                </div>
              </div>
            </div>

            {foodStats && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-200">
                  <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                  +{foodStats.health} Can
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-200">
                  <Zap className="w-3 h-3 fill-amber-400 text-amber-400" />
                  +{foodStats.energy} Enerji
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-600 text-slate-300 font-mono-tabular">
                  {isCreative ? '1.2 sn' : `${recipe.cookTimeSec} sn`}
                </span>
              </div>
            )}

            {/* Ingredients */}
            <div className="flex flex-wrap gap-1.5">
              {isCreative ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  Yaratıcı Mod: Sınırsız &amp; Malzemesiz
                </span>
              ) : (
                recipe.ingredients.map((ing) => {
                  const have = playerBag[ing.itemId] ?? 0;
                  const ok = have >= ing.count;
                  return (
                    <span
                      key={`${recipe.id}-${ing.itemId}`}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-mono-tabular ${
                        ok
                          ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      {blockPreviews[ing.itemId] && (
                        <img
                          src={blockPreviews[ing.itemId]}
                          alt=""
                          className="w-3 h-3"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                      <span>{BLOCK_META[ing.itemId]?.name}:</span>
                      <strong>
                        {have}/{ing.count}
                      </strong>
                    </span>
                  );
                })
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={!canCraft || busy}
                onClick={() => engine?.startKitchenCook(payload.key, recipe.id, false)}
                className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-95"
              >
                {busy ? 'Fırın Meşgul...' : 'Fırında Pişir'}
              </button>
              {isCreative && (
                <button
                  type="button"
                  onClick={() => engine?.startKitchenCook(payload.key, recipe.id, true)}
                  className="py-2 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-95 shrink-0"
                >
                  Sınırsız Al
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-amber-400/70 rounded-3xl text-white max-w-3xl w-full shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Chef Studio Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 text-slate-950 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/90 shadow flex items-center justify-center shrink-0">
              <ChefHat className="w-6 h-6 text-orange-600" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {payload.stationType === 'oven'
                    ? 'Şef Fırını · Fast-Food & Pastane'
                    : 'Mutfak Tezgâhı · Fast-Food & Pastane'}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    isCreative
                      ? 'bg-emerald-950 text-emerald-200'
                      : 'bg-slate-950/20 text-slate-950'
                  }`}
                >
                  {isCreative ? 'Yaratıcı Mod · Sınırsız' : 'Normal Mod · Malzemeli'}
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-900/80 font-mono-tabular">
                İstasyon Konumu: {payload.x}, {payload.y}, {payload.z}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-xl bg-slate-950/20 hover:bg-slate-950/35 text-slate-950 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Baking Progress Banner */}
        {activeJob && (
          <div className="px-4 sm:px-6 py-2.5 bg-orange-950/65 border-b border-orange-500/40 flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-slate-950 border border-orange-400/50 flex items-center justify-center shrink-0">
              {blockPreviews[activeJob.outputId] ? (
                <img
                  src={blockPreviews[activeJob.outputId]}
                  alt=""
                  className="w-7 h-7"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <Flame className="w-5 h-5 text-orange-400" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-orange-200 truncate">
                  {activeJobRecipe?.name ?? BLOCK_META[activeJob.outputId]?.name} pişiyor...
                </span>
                <span className="font-mono-tabular text-amber-300">{activeJobPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden border border-orange-500/35">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-100"
                  style={{ width: `${activeJobPct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* 3 Category Tabs */}
        <div className="px-4 sm:px-6 pt-3 pb-2 bg-slate-900 border-b border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('fastfood')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'fastfood'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Pizza className="w-4 h-4" />
            <span>Fast-Food &amp; Lokanta ({fastfoodRecipes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bakery')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'bakery'
                ? 'bg-pink-400 text-slate-950 shadow'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Cake className="w-4 h-4" />
            <span>Pastane &amp; Fırın ({bakeryRecipes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('furnace')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'furnace'
                ? 'bg-orange-500 text-slate-950 shadow'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Maden &amp; Klasik Fırın</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'fastfood' && renderRecipeGrid(fastfoodRecipes)}
          {activeTab === 'bakery' && renderRecipeGrid(bakeryRecipes)}
          {activeTab === 'furnace' && (
            <div className="space-y-4">
              {/* Classic 3-Slot Furnace Diagram */}
              <div className="flex items-center justify-between gap-3 bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
                <div className="flex flex-col items-center gap-2">
                  <div className="text-[10px] font-bold text-slate-300">Malzeme</div>
                  <button
                    type="button"
                    onClick={() => engine?.furnaceClearInput(furnace.key)}
                    title="Çantaya geri al"
                    className="w-14 h-14 rounded-xl bg-slate-950 border-2 border-slate-600 hover:border-orange-400 flex flex-col items-center justify-center relative cursor-pointer"
                  >
                    {furnace.inputId && furnace.inputCount > 0 ? (
                      <>
                        <img
                          src={blockPreviews[furnace.inputId]}
                          alt=""
                          className="w-8 h-8"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <span className="absolute bottom-0.5 right-1 text-[10px] font-bold font-mono-tabular text-amber-300">
                          {furnace.inputCount}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-500">Boş</span>
                    )}
                  </button>

                  <Flame
                    className={`w-5 h-5 ${furnace.burnTime > 0 ? 'text-orange-400' : 'text-slate-600'}`}
                  />

                  <button
                    type="button"
                    onClick={() => engine?.furnaceClearFuel(furnace.key)}
                    title="Yakıtı geri al"
                    className="w-14 h-14 rounded-xl bg-slate-950 border-2 border-slate-600 hover:border-orange-400 flex flex-col items-center justify-center relative cursor-pointer"
                  >
                    {furnace.fuelId && furnace.fuelCount > 0 ? (
                      <>
                        <img
                          src={blockPreviews[furnace.fuelId]}
                          alt=""
                          className="w-8 h-8"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <span className="absolute bottom-0.5 right-1 text-[10px] font-bold font-mono-tabular text-amber-300">
                          {furnace.fuelCount}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-500">Yakıt</span>
                    )}
                  </button>
                </div>

                {/* Cook Progress */}
                <div className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-700">
                    <div
                      className="h-full bg-orange-400 transition-all duration-100"
                      style={{
                        width: `${Math.min(
                          100,
                          (furnace.cookTime / Math.max(0.1, furnace.maxCookTime)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-300">
                    {furnace.burnTime > 0 ? `Yanıyor (${Math.ceil(furnace.burnTime)}sn)` : 'Bekliyor'}
                  </span>
                </div>

                {/* Output Slot */}
                <div className="flex flex-col items-center gap-2">
                  <div className="text-[10px] font-bold text-emerald-300">Hazır Ürün</div>
                  <button
                    type="button"
                    disabled={!furnace.outputId || furnace.outputCount <= 0}
                    onClick={() => engine?.furnaceTakeOutput(furnace.key)}
                    className={`w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-center relative ${
                      furnace.outputId && furnace.outputCount > 0
                        ? 'bg-emerald-950/60 border-emerald-400 cursor-pointer hover:scale-105 transition-transform'
                        : 'bg-slate-950 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {furnace.outputId && furnace.outputCount > 0 ? (
                      <>
                        <img
                          src={blockPreviews[furnace.outputId]}
                          alt=""
                          className="w-9 h-9"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <span className="absolute bottom-0.5 right-1 text-xs font-bold font-mono-tabular text-emerald-300">
                          {furnace.outputCount}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-500">Yok</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!furnace.outputId || furnace.outputCount <= 0}
                    onClick={() => engine?.furnaceTakeOutput(furnace.key)}
                    className="px-3 py-1 rounded-lg bg-emerald-500 disabled:bg-slate-800 text-slate-950 disabled:text-slate-500 text-xs font-bold cursor-pointer"
                  >
                    Al
                  </button>
                </div>
              </div>

              {/* Bag Items to Insert */}
              <div className="space-y-2.5">
                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">
                    Pişirilebilir / Eritilebilir (Çantandan)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(FURNACE_SMELTABLES).map((k) => {
                      const id = Number(k);
                      const count = playerBag[id] ?? 0;
                      return (
                        <button
                          key={`smelt-${id}`}
                          type="button"
                          disabled={count <= 0}
                          onClick={() => engine?.requestFurnaceInsertInput(furnace.key, id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-xs cursor-pointer"
                        >
                          {blockPreviews[id] && (
                            <img
                              src={blockPreviews[id]}
                              alt=""
                              className="w-4 h-4"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <span>{BLOCK_META[id]?.name}</span>
                          <strong className="text-amber-300 font-mono-tabular">({count})</strong>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Yakıt Ekle (Çantandan)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(FURNACE_FUELS).map((k) => {
                      const id = Number(k);
                      const count = playerBag[id] ?? 0;
                      return (
                        <button
                          key={`fuel-${id}`}
                          type="button"
                          disabled={count <= 0}
                          onClick={() => engine?.furnaceInsertFuel(furnace.key, id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-xs cursor-pointer"
                        >
                          {blockPreviews[id] && (
                            <img
                              src={blockPreviews[id]}
                              alt=""
                              className="w-4 h-4"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <span>{BLOCK_META[id]?.name}</span>
                          <strong className="text-orange-300 font-mono-tabular">({count})</strong>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Helpful Tip Footer */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/90 border-t border-slate-800 flex items-center gap-2 text-[11px] text-amber-200/90 shrink-0">
          <Utensils className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            İpucu: Pizzaları ve Doğum Günü Pastasını masaya koyup mumlarını üfleyebilir, tıklayarak dilim dilim yiyebilirsin!
          </span>
        </div>
      </div>
    </div>
  );
};
