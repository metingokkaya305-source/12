import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Paintbrush, RotateCcw, X } from 'lucide-react';

interface PaintingEaselModalProps {
  x: number;
  y: number;
  z: number;
  initialDataUrl: string;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

const BRUSH_COLORS = [
  '#ef4444', // Kırmızı
  '#f97316', // Turuncu
  '#facc15', // Sarı
  '#22c55e', // Yeşil
  '#06b6d4', // Turkuaz
  '#3b82f6', // Mavi
  '#8b5cf6', // Mor
  '#ec4899', // Pembe
  '#92400e', // Kahverengi
  '#1e293b', // Siyah
];

const BRUSH_SIZES = [
  { id: 'thin', label: 'İnce', size: 4 },
  { id: 'medium', label: 'Orta', size: 10 },
  { id: 'thick', label: 'Kalın', size: 20 },
] as const;

export const PaintingEaselModal: React.FC<PaintingEaselModalProps> = ({
  x,
  y,
  z,
  initialDataUrl,
  onSave,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [brushColor, setBrushColor] = useState<string>('#ec4899');
  const [brushSize, setBrushSize] = useState<number>(10);
  const [isEraser, setIsEraser] = useState<boolean>(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = initialDataUrl;
    }
  }, [initialDataUrl]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const drawSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isEraser ? '#ffffff' : brushColor;
    ctx.lineWidth = isEraser ? brushSize * 1.5 : brushSize;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;
    drawSegment(pt, { x: pt.x + 0.01, y: pt.y + 0.01 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    drawSegment(lastPointRef.current, pt);
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = false;
    lastPointRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const handleSaveDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    onSave(dataUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-pink-400/75 rounded-2xl text-white max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]"
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pink-500/20 border border-pink-400/50 flex items-center justify-center">
              <Paintbrush className="w-5 h-5 text-pink-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-pink-100">
                Resim Şövalesi · Tuval Çizimi
              </h2>
              <p className="text-[11px] text-slate-400 font-mono-tabular">
                Konum: {x}, {y}, {z} · Parmağınla veya fareyle çiz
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

        <div className="p-4 overflow-y-auto space-y-3">
          {/* Drawing Canvas */}
          <div className="flex justify-center">
            <div className="p-2 rounded-xl bg-amber-800/70 border-2 border-amber-600/80 shadow-inner">
              <canvas
                ref={canvasRef}
                width={256}
                height={256}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ touchAction: 'none' }}
                className="w-[240px] h-[240px] sm:w-[272px] sm:h-[272px] rounded-lg bg-white cursor-crosshair block shadow"
              />
            </div>
          </div>

          {/* Color Palette */}
          <div className="bg-slate-800/75 border border-slate-700 rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {BRUSH_COLORS.map((c) => {
                const selected = !isEraser && brushColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setIsEraser(false);
                      setBrushColor(c);
                    }}
                    aria-label={`Renk ${c}`}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform active:scale-90 ${
                      selected ? 'border-white scale-115 ring-2 ring-pink-400' : 'border-slate-900'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
            </div>

            {/* Brush Sizes + Eraser + Clear */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-700/80">
              <div className="flex items-center gap-1.5">
                {BRUSH_SIZES.map((b) => {
                  const active = brushSize === b.size;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBrushSize(b.size)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-pink-500 text-white border-pink-300'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEraser((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    isEraser
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Silgi</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-rose-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Temizle</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleSaveDrawing}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer shadow-lg active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Resmi Kaydet ve Tuvale Koy</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
