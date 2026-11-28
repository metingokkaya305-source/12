import React from 'react';
import { Gem, KeyRound, Sparkles, X } from 'lucide-react';
import { OreChallengeOfferPayload } from '../engine/VoxelEngine';

interface OreChallengeModalProps {
  offer: OreChallengeOfferPayload;
  blockPreviews: Record<number, string>;
  onAccept: () => void;
  onDecline: () => void;
}

export const OreChallengeModal: React.FC<OreChallengeModalProps> = ({
  offer,
  blockPreviews,
  onAccept,
  onDecline,
}) => {
  return (
    <div
      className="fixed inset-0 bg-slate-950/75 z-55 flex items-center justify-center p-4"
      onClick={onDecline}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-emerald-400/80 rounded-2xl text-white max-w-md w-full shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
              <Gem className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-emerald-300">
                Ekstra Ödül Meydan Okuması
              </h2>
              <p className="text-[11px] text-slate-400">
                Nadir Maden Keşfi · İsteğe Bağlı
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDecline}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-800/80 border border-slate-700">
            {blockPreviews[offer.itemId] && (
              <img
                src={blockPreviews[offer.itemId]}
                alt={offer.itemName}
                className="w-12 h-12 rounded-lg border border-slate-600 shrink-0"
                style={{ imageRendering: 'pixelated' }}
              />
            )}
            <div className="space-y-1">
              <div className="text-sm font-bold text-white">
                Harika! {offer.oreName} kırdın ve yere parlayan cevher düştü.
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {offer.subject === 'ENGLISH'
                  ? '1 kısa İngilizce cümleyi tamamlarsan'
                  : '1 eğlenceli sıvı ölçme problemini çözersen'}{' '}
                <strong className="text-emerald-300">+2 Ekstra {offer.itemName}</strong> ve{' '}
                <strong className="text-amber-300">+1 Nadir Sandık Anahtarı</strong> kazanırsın!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-2.5 flex flex-col items-center gap-1">
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span className="text-xs font-extrabold text-emerald-200">+2 {offer.itemName}</span>
            </div>
            <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-2.5 flex flex-col items-center gap-1">
              <KeyRound className="w-4 h-4 text-amber-300" />
              <span className="text-xs font-extrabold text-amber-200">+1 Sandık Anahtarı</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onDecline}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Normal Devam Et
            </button>
            <button
              type="button"
              onClick={onAccept}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Meydan Okumayı Kabul Et
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
