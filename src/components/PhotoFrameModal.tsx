import React, { useState } from 'react';
import { Camera, Check, Image as ImageIcon, Trash2, X } from 'lucide-react';
import {
  GalleryPhoto,
  deleteGalleryPhoto,
  loadGalleryPhotos,
} from '../engine/StorageManager';

interface PhotoFrameModalProps {
  x: number;
  y: number;
  z: number;
  currentDataUrl: string;
  onSelectPhoto: (dataUrl: string) => void;
  onClearFrame: () => void;
  onTakePhotoNow?: () => void;
  onClose: () => void;
}

export const PhotoFrameModal: React.FC<PhotoFrameModalProps> = ({
  x,
  y,
  z,
  currentDataUrl,
  onSelectPhoto,
  onClearFrame,
  onTakePhotoNow,
  onClose,
}) => {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(() => loadGalleryPhotos());

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const next = deleteGalleryPhoto(id);
    setPhotos(next);
  };

  const formatDate = (ts: number) => {
    try {
      return new Date(ts).toLocaleString('tr-TR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-amber-400/75 rounded-2xl text-white max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center">
              <ImageIcon className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-amber-100">
                Duvar Resim Çerçevesi
              </h2>
              <p className="text-[11px] text-slate-400 font-mono-tabular">
                Konum: {x}, {y}, {z} · Çektiğin fotoğraflardan birini çerçeveye as
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Current Frame Preview + Quick Actions */}
          <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3.5 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-36 h-28 rounded-lg bg-slate-950 border-4 border-amber-700/80 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
              {currentDataUrl ? (
                <img
                  src={currentDataUrl}
                  alt="Çerçevedeki fotoğraf"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center px-2 text-[11px] text-slate-500">
                  Çerçeve boş
                </div>
              )}
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="text-xs font-bold text-slate-200">
                {currentDataUrl ? 'Şu Anki Çerçeve Fotoğrafı' : 'Henüz Fotoğraf Seçilmedi'}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Aşağıdaki Polaroid galerinden bir fotoğrafa dokunarak duvar çerçevesine yerleştirebilirsin. Tüm oyuncular çerçevede bu fotoğrafı görür.
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                {onTakePhotoNow && (
                  <button
                    type="button"
                    onClick={() => {
                      onTakePhotoNow();
                      setPhotos(loadGalleryPhotos());
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer active:scale-95"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Şimdi Fotoğraf Çek</span>
                  </button>
                )}
                {currentDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearFrame();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 font-bold text-xs cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Çerçeveyi Boşalt</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Polaroid Gallery */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-extrabold text-amber-200 uppercase tracking-wider">
                Polaroid Fotoğraf Galerisi ({photos.length})
              </h3>
            </div>

            {photos.length === 0 ? (
              <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-6 text-center space-y-2">
                <Camera className="w-8 h-8 text-amber-300 mx-auto" />
                <div className="text-sm font-bold text-white">Henüz Çekilmiş Fotoğraf Yok</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Çantandan <strong>Fotoğraf Makinesi</strong> eşyasını eline alıp dünyayı fotoğraflayabilir veya yukarıdaki &quot;Şimdi Fotoğraf Çek&quot; butonuna basabilirsin!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photos.map((photo) => {
                  const isActive = currentDataUrl === photo.dataUrl;
                  return (
                    <div
                      key={photo.id}
                      onClick={() => {
                        onSelectPhoto(photo.dataUrl);
                        onClose();
                      }}
                      className={`group relative bg-white text-slate-900 rounded-xl p-2 pb-2.5 shadow-md cursor-pointer transition-transform hover:scale-[1.02] active:scale-95 border-2 ${
                        isActive ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-200'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full rounded-md overflow-hidden bg-slate-900">
                        <img
                          src={photo.dataUrl}
                          alt="Çekilen anı"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                        <span className="text-[10px] font-bold text-slate-600 truncate">
                          {formatDate(photo.createdAt)}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700">
                            <Check className="w-3 h-3" />
                            Seçili
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, photo.id)}
                        title="Fotoğrafı galeriden sil"
                        className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-950/80 hover:bg-rose-600 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
