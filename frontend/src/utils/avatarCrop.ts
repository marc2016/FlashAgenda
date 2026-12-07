// Geometry for the avatar crop step: a square viewport shows the image scaled to cover it,
// the user pans (offset) and zooms; the result is the square of the image under the viewport.
// All values are in viewport pixels unless named "source".

export interface CropState {
  zoom: number;
  /** Position of the image's top-left corner relative to the viewport (always <= 0). */
  x: number;
  y: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** Scale at zoom 1: the shorter image side fills the viewport. */
export function coverScale(imgW: number, imgH: number, viewport: number): number {
  return viewport / Math.min(imgW, imgH);
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Keeps the image covering the whole viewport: no empty edges. */
export function clampOffset(state: CropState, imgW: number, imgH: number, viewport: number): CropState {
  const zoom = clampZoom(state.zoom);
  const scale = coverScale(imgW, imgH, viewport) * zoom;
  const minX = viewport - imgW * scale;
  const minY = viewport - imgH * scale;
  return {
    zoom,
    x: Math.min(0, Math.max(minX, state.x)),
    y: Math.min(0, Math.max(minY, state.y)),
  };
}

/** Image centred at zoom 1. */
export function initialCrop(imgW: number, imgH: number, viewport: number): CropState {
  const scale = coverScale(imgW, imgH, viewport);
  return { zoom: 1, x: (viewport - imgW * scale) / 2, y: (viewport - imgH * scale) / 2 };
}

/** Moves the image by a drag delta. */
export function panBy(state: CropState, dx: number, dy: number, imgW: number, imgH: number, viewport: number): CropState {
  return clampOffset({ ...state, x: state.x + dx, y: state.y + dy }, imgW, imgH, viewport);
}

/**
 * Changes the zoom while the image point under (focusX, focusY) stays in place.
 * Without a focus point the viewport centre is kept.
 */
export function zoomTo(
  state: CropState,
  nextZoom: number,
  imgW: number,
  imgH: number,
  viewport: number,
  focusX: number = viewport / 2,
  focusY: number = viewport / 2
): CropState {
  const base = coverScale(imgW, imgH, viewport);
  const oldScale = base * clampZoom(state.zoom);
  const zoom = clampZoom(nextZoom);
  const newScale = base * zoom;
  const imgPointX = (focusX - state.x) / oldScale;
  const imgPointY = (focusY - state.y) / oldScale;
  return clampOffset({ zoom, x: focusX - imgPointX * newScale, y: focusY - imgPointY * newScale }, imgW, imgH, viewport);
}

/** The square of the source image that is visible in the viewport. */
export function sourceRect(state: CropState, imgW: number, imgH: number, viewport: number): { sx: number; sy: number; size: number } {
  const c = clampOffset(state, imgW, imgH, viewport);
  const scale = coverScale(imgW, imgH, viewport) * c.zoom;
  const size = Math.min(viewport / scale, imgW, imgH);
  return {
    sx: Math.min(Math.max(0, -c.x / scale), imgW - size),
    sy: Math.min(Math.max(0, -c.y / scale), imgH - size),
    size,
  };
}
