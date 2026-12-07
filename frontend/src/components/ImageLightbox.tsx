import { useEffect, useRef } from 'react';
import { Dialog } from 'primereact/dialog';
import { Button } from 'primereact/button';

interface ImageLightboxProps {
  images: string[];
  /** Index of the open image; null closes the view. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

/**
 * Large view of an image with paging between several images:
 * arrow buttons, arrow keys or swiping; closes with the X, Escape or a click beside the image.
 */
export default function ImageLightbox({ images, index, onIndexChange }: ImageLightboxProps) {
  const open = index !== null && index >= 0 && index < images.length;
  const count = images.length;
  const touchStartX = useRef<number | null>(null);

  const go = (delta: number) => {
    if (!open || count < 2) return;
    onIndexChange(((index as number) + delta + count) % count);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Dialog
      visible={open}
      onHide={() => onIndexChange(null)}
      header={
        <div className="flex align-items-center gap-2">
          <i className="pi pi-image text-yellow-400 text-xl" aria-hidden="true" />
          <span data-testid="lightbox-title">{count > 1 && open ? `Bild ${(index as number) + 1} von ${count}` : 'Bildansicht'}</span>
        </div>
      }
      style={{ width: '100vw', maxWidth: '1400px', margin: 0 }}
      contentStyle={{ padding: '0.25rem', background: '#0b1220' }}
      headerStyle={{ background: '#0b1220' }}
      className="image-lightbox"
      modal
      dismissableMask
      blockScroll
      data-testid="image-lightbox"
    >
      {open && (
        <div
          className="relative flex align-items-center justify-content-center"
          onTouchStart={(e) => { touchStartX.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => {
            const start = touchStartX.current;
            const end = e.changedTouches[0]?.clientX;
            touchStartX.current = null;
            if (start === null || end === undefined || Math.abs(end - start) < 40) return;
            go(end < start ? 1 : -1);
          }}
        >
          <img
            src={images[index as number]}
            alt={`Bild ${(index as number) + 1}`}
            className="border-round-lg"
            style={{ width: '100%', height: 'min(80vh, 900px)', objectFit: 'contain', display: 'block' }}
            data-testid="lightbox-image"
          />
          {count > 1 && (
            <>
              <Button
                icon="pi pi-chevron-left"
                rounded
                className="p-button-warning absolute"
                style={{ left: '0.5rem', top: '50%', transform: 'translateY(-50%)' }}
                onClick={() => go(-1)}
                aria-label="Vorheriges Bild"
                data-testid="lightbox-prev"
              />
              <Button
                icon="pi pi-chevron-right"
                rounded
                className="p-button-warning absolute"
                style={{ right: '0.5rem', top: '50%', transform: 'translateY(-50%)' }}
                onClick={() => go(1)}
                aria-label="Nächstes Bild"
                data-testid="lightbox-next"
              />
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}
