import { describe, it, expect } from 'vitest';
import {
  MAX_ZOOM,
  clampOffset,
  clampZoom,
  coverScale,
  initialCrop,
  panBy,
  sourceRect,
  zoomTo,
} from '../../src/utils/avatarCrop';

const V = 200;

describe('avatarCrop', () => {
  it('scales the shorter side to fill the viewport', () => {
    expect(coverScale(800, 400, V)).toBe(0.5);
    expect(coverScale(400, 800, V)).toBe(0.5);
  });

  it('starts centred at zoom 1', () => {
    expect(initialCrop(800, 400, V)).toEqual({ zoom: 1, x: -100, y: 0 });
    expect(initialCrop(400, 800, V)).toEqual({ zoom: 1, x: 0, y: -100 });
    expect(initialCrop(300, 300, V)).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it('limits zoom to the allowed range', () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(2.5)).toBe(2.5);
  });

  it('never leaves empty edges when panning', () => {
    // landscape 800x400 at zoom 1 → shown 400x200, x in [-200, 0], y fixed at 0
    expect(panBy({ zoom: 1, x: -100, y: 0 }, 500, 50, 800, 400, V)).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(panBy({ zoom: 1, x: -100, y: 0 }, -500, -50, 800, 400, V)).toEqual({ zoom: 1, x: -200, y: 0 });
    expect(panBy({ zoom: 1, x: -100, y: 0 }, -30, 0, 800, 400, V)).toEqual({ zoom: 1, x: -130, y: 0 });
  });

  it('allows vertical panning only once zoomed in on a landscape image', () => {
    const zoomed = zoomTo(initialCrop(800, 400, V), 2, 800, 400, V);
    const moved = panBy(zoomed, 0, -40, 800, 400, V);
    expect(moved.y).toBe(zoomed.y - 40);
  });

  it('keeps the viewport centre when zooming without focus point', () => {
    const start = initialCrop(800, 400, V); // centre shows image point (400, 200)
    const zoomed = zoomTo(start, 2, 800, 400, V);
    const scale = coverScale(800, 400, V) * 2;
    expect((V / 2 - zoomed.x) / scale).toBeCloseTo(400);
    expect((V / 2 - zoomed.y) / scale).toBeCloseTo(200);
  });

  it('keeps the point under the cursor when zooming at a focus point', () => {
    const start = { zoom: 2, x: -300, y: -100 };
    const focus = { x: 50, y: 150 };
    const before = coverScale(800, 400, V) * 2;
    const imgX = (focus.x - start.x) / before;
    const imgY = (focus.y - start.y) / before;
    const zoomed = zoomTo(start, 3, 800, 400, V, focus.x, focus.y);
    const after = coverScale(800, 400, V) * 3;
    expect(focus.x - imgX * after).toBeCloseTo(zoomed.x);
    expect(focus.y - imgY * after).toBeCloseTo(zoomed.y);
  });

  it('re-clamps the offset when zooming out', () => {
    const zoomedIn = { zoom: 4, x: -1400, y: -600 };
    expect(zoomTo(zoomedIn, 1, 800, 400, V)).toEqual(clampOffset({ zoom: 1, x: -1400, y: -600 }, 800, 400, V));
    expect(zoomTo(zoomedIn, 1, 800, 400, V)).toEqual({ zoom: 1, x: -200, y: 0 });
  });

  it('returns the visible square of the source image', () => {
    expect(sourceRect(initialCrop(800, 400, V), 800, 400, V)).toEqual({ sx: 200, sy: 0, size: 400 });
    expect(sourceRect({ zoom: 1, x: 0, y: 0 }, 800, 400, V)).toEqual({ sx: 0, sy: 0, size: 400 });
    expect(sourceRect({ zoom: 1, x: -200, y: 0 }, 800, 400, V)).toEqual({ sx: 400, sy: 0, size: 400 });
    // zoom 2 on a square image, panned to the bottom right quarter
    expect(sourceRect({ zoom: 2, x: -200, y: -200 }, 400, 400, V)).toEqual({ sx: 200, sy: 200, size: 200 });
  });

  it('keeps the source square inside the image for out-of-range states', () => {
    const r = sourceRect({ zoom: 1, x: 999, y: -999 }, 300, 600, V);
    expect(r.sx).toBeGreaterThanOrEqual(0);
    expect(r.sy + r.size).toBeLessThanOrEqual(600);
    expect(r.size).toBe(300);
  });
});
