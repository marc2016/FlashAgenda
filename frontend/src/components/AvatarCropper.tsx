import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  coverScale,
  initialCrop,
  panBy,
  sourceRect,
  zoomTo,
  type CropState,
} from '../utils/avatarCrop';

/** Size of the crop area on screen (CSS px); fits the dialog on 320px phones. */
const VIEWPORT = 220;
/** Edge length of the saved square avatar. */
const OUTPUT_SIZE = 320;
const KEY_STEP = 10;
const ZOOM_STEP = 0.1;

interface AvatarCropperProps {
  src: string;
  onApply: (dataUrl: string) => void;
  onCancel: () => void;
}

/**
 * Lets the user choose the visible part of a profile picture: drag to move, zoom with the
 * slider, the mouse wheel or two fingers. The result is a square JPEG, so every round avatar
 * in the app shows exactly the chosen part.
 */
export default function AvatarCropper({ src, onApply, onCancel }: AvatarCropperProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<CropState | null>(null);
  const [error, setError] = useState('');
  const areaRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setImage(null);
    setCrop(null);
    setError('');
    const img = new Image();
    // Remote images must allow CORS, otherwise the canvas cannot export them
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      if (!img.naturalWidth || !img.naturalHeight) {
        setError('Das Bild konnte nicht gelesen werden.');
        return;
      }
      setImage(img);
      setCrop(initialCrop(img.naturalWidth, img.naturalHeight, VIEWPORT));
    };
    img.onerror = () => {
      if (!cancelled) setError('Das Bild konnte nicht geladen werden. Bei Links muss der Server das Bearbeiten erlauben – lade das Bild sonst vom Gerät hoch.');
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const w = image?.naturalWidth || 1;
  const h = image?.naturalHeight || 1;

  const pan = useCallback((dx: number, dy: number) => {
    setCrop((c) => (c ? panBy(c, dx, dy, w, h, VIEWPORT) : c));
  }, [w, h]);

  const zoom = useCallback((next: (z: number) => number, focusX?: number, focusY?: number) => {
    setCrop((c) => (c ? zoomTo(c, next(c.zoom), w, h, VIEWPORT, focusX, focusY) : c));
  }, [w, h]);

  // Wheel zoom needs a non-passive listener to keep the dialog from scrolling
  useEffect(() => {
    const el = areaRef.current;
    if (!el || !image) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.002);
      zoom((z) => z * factor, e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [image, zoom]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinchDistance.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 1) {
      pan(e.clientX - prev.x, e.clientY - prev.y);
      return;
    }
    // Two fingers: pinch to zoom around their midpoint
    const [a, b] = [...pointers.current.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDistance.current && distance > 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = distance / pinchDistance.current;
      zoom((z) => z * ratio, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
    }
    pinchDistance.current = distance;
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    pinchDistance.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    };
    if (moves[e.key]) {
      e.preventDefault();
      pan(...moves[e.key]);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoom((z) => z + ZOOM_STEP);
    } else if (e.key === '-') {
      e.preventDefault();
      zoom((z) => z - ZOOM_STEP);
    }
  };

  const handleApply = () => {
    if (!image || !crop) return;
    const { sx, sy, size } = sourceRect(crop, w, h, VIEWPORT);
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError('Das Zuschneiden wird von diesem Browser nicht unterstützt.');
      return;
    }
    // JPEG has no transparency: fill transparent PNGs with white instead of black
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(image, sx, sy, size, size, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    try {
      onApply(canvas.toDataURL('image/jpeg', 0.85));
    } catch {
      setError('Dieses Bild darf nicht bearbeitet werden. Lade es bitte vom Gerät hoch.');
    }
  };

  const scale = image && crop ? coverScale(w, h, VIEWPORT) * crop.zoom : 1;

  return (
    <div className="flex flex-column align-items-center gap-3" data-testid="avatar-cropper">
      <span className="text-xs sm:text-sm text-gray-300 text-center">
        Bild verschieben und zoomen, bis der Ausschnitt passt.
      </span>

      <div
        ref={areaRef}
        role="application"
        aria-label="Bildausschnitt: mit Ziehen oder Pfeiltasten verschieben, mit Plus und Minus zoomen"
        tabIndex={0}
        data-testid="avatar-crop-area"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        className="relative overflow-hidden border-round-lg flex-shrink-0 bg-gray-900"
        style={{
          width: VIEWPORT,
          height: VIEWPORT,
          touchAction: 'none',
          cursor: image ? 'grab' : 'default',
          border: '2px solid #000',
          outlineOffset: 2,
        }}
      >
        {image && crop && (
          <img
            src={src}
            alt=""
            draggable={false}
            data-testid="avatar-crop-image"
            style={{
              position: 'absolute',
              left: crop.x,
              top: crop.y,
              width: w * scale,
              height: h * scale,
              maxWidth: 'none',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        )}
        {!image && !error && (
          <div className="absolute flex align-items-center justify-content-center w-full h-full">
            <i className="pi pi-spin pi-spinner text-yellow-400 text-2xl" />
          </div>
        )}
        {/* Round mask: shows how the avatar will look */}
        <div
          aria-hidden="true"
          className="absolute border-circle"
          style={{
            inset: 0,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
            border: '2px solid rgba(234, 179, 8, 0.9)',
            pointerEvents: 'none',
          }}
        />
      </div>

      <div className="flex align-items-center gap-2 w-full" style={{ maxWidth: VIEWPORT }}>
        <i className="pi pi-search-minus text-gray-400" aria-hidden="true" />
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={crop?.zoom ?? MIN_ZOOM}
          disabled={!image}
          aria-label="Zoom"
          data-testid="avatar-crop-zoom"
          onChange={(e) => zoom(() => Number(e.target.value))}
          className="flex-1"
          style={{ accentColor: '#eab308' }}
        />
        <i className="pi pi-search-plus text-gray-400" aria-hidden="true" />
      </div>

      {error && (
        <div className="text-red-300 text-xs font-bold text-center" role="alert" data-testid="avatar-crop-error">
          {error}
        </div>
      )}

      <div className="flex gap-2 w-full">
        <Button
          type="button"
          label="Abbrechen"
          icon="pi pi-times"
          className="p-button-secondary p-button-outlined flex-1 text-xs sm:text-sm"
          onClick={onCancel}
        />
        <Button
          type="button"
          label="Übernehmen"
          icon="pi pi-check"
          className="p-button-warning flex-1 text-xs sm:text-sm"
          disabled={!image || !crop}
          onClick={handleApply}
          data-testid="avatar-crop-apply"
        />
      </div>
    </div>
  );
}
