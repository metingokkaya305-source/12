import React from 'react';
import { Clock, KeyRound, Lock, PackageCheck, Sparkles, X } from 'lucide-react';
import { TreasureChestPayload } from '../engine/VoxelEngine';

interface TreasureChestModalProps {
  chest: TreasureChestPayload;
  blockPreviews: Record<number, string>;
  onClaim: (useKey: boolean) => void;
  onClose: () => void;
}

function ChestVectorArt({ isOpenEmpty }: { isOpenEmpty: boolean }) {
  return (
    <svg width="52" height="48" viewBox="0 0 52 48" aria-hidden="true" className="shrink-0">
      <rect
        x="6"
        y={isOpenEmpty ? '8' : '12'}
        width="40"
        height="12"
        rx="3"
        fill={isOpenEmpty ? '#78350f' : '#b45309'}
        stroke="#facc15"
        strokeWidth="2"
      />
      <rect
        x="6"
        y="22"
        width="40"
        height="20"
        rx="3"
        fill="#92400e"
        stroke="#facc15"
        strokeWidth="2"
      />
      <rect x="6" y="21" width="40" height="4" fill="#fbbf24" />
      <rect x="22" y="19" width="8" height="9" rx="1.5" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
    </svg>
  );
}

function formatCooldown(remainingMs: number, remainingGameDays: number): string {
  const hours = Math.floor(remainingMs / (60 * 60 * 1000));
  const mins = Math.max(1, Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000)));
  const roundedDays = Math.max(0.1, Math.round(remainingGameDays * 10) / 10);
  return `${hours} sa ${mins} dk gerçek süre (veya ${roundedDays} oyun günü)`;
}

export const TreasureChestModal: React.FC<TreasureChestModalProps> = ({
  chest,
  blockPreviews,
  onClaim,
  onClose,
}) => {
  const isAvailable = chest.status === 'available';
  const isCooldown = chest.status === 'empty_cooldown';
  const isLockedDaily = chest.status === 'locked_daily_quest';

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-amber-400/80 rounded-2xl text-white max-w-md w-full shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <ChestVectorArt isOpenEmpty={isCooldown} />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-amber-300 truncate">
                {isCooldown ? 'Hazine Sandığı (Boş / Açılmış)' : 'Dünya Hazine Sandığı'}
              </h2>
              <p className="text-[11px] text-slate-400 font-mono-tabular">
                Konum: {chest.x}, {chest.y}, {chest.z}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isCooldown && (
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-4 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-full bg-slate-900 border border-slate-600 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-300" />
              </div>
              <div className="text-sm font-bold text-white">Bu sandık zaten açıldı!</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sürekli yağmalamayı önlemek için dünya hazineleri yalnızca 24 gerçek saatte bir veya 3 tam oyun günü geçtikten sonra yenilenir.
              </p>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-bold text-amber-300 font-mono-tabular">
                <Clock className="w-3.5 h-3.5" />
                <span>Kalan: {formatCooldown(chest.remainingRealMs, chest.remainingGameDays)}</span>
              </div>
            </div>
          )}

          {(isAvailable || isLockedDaily) && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Sandık İçindeki Hazineler</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {chest.loot.map((item) => (
                    <div
                      key={item.itemId}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-800/80 border border-slate-700"
                    >
                      {blockPreviews[item.itemId] && (
                        <img
                          src={blockPreviews[item.itemId]}
                          alt={item.name}
                          className="w-7 h-7 rounded shrink-0"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{item.name}</div>
                        <div className="text-[11px] font-bold text-amber-300 font-mono-tabular">
                          x{item.count}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {isAvailable ? (
                <button
                  type="button"
                  onClick={() => onClaim(false)}
                  className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>Ödülleri Çantaya Al</span>
                </button>
              ) : (
                <div className="rounded-xl bg-amber-950/35 border border-amber-500/45 p-3.5 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-100">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Bu sandık yenilendi! Ödülleri açmak için <strong>bugünün 10 İngilizce ve 5 Matematik görevini</strong> tamamla veya bir <strong>Nadir Sandık Anahtarı</strong> kullan.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={chest.treasureKeysOwned <= 0}
                    onClick={() => onClaim(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {chest.treasureKeysOwned > 0
                        ? `Nadir Sandık Anahtarı Kullan (Sahip: ${chest.treasureKeysOwned})`
                        : 'Nadir Sandık Anahtarın Yok (Nadir Madenlerden Kazan)'}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
