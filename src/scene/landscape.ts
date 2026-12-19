import type {MapId} from '../catalog';

const CACHE_LIMIT = 2;
const scenes = new Map<MapId, HTMLImageElement>();

export function landscape(id: MapId, retry = false) {
  let item = scenes.get(id);
  if (retry && item?.complete && !item.naturalWidth) item = undefined;
  if (item) scenes.delete(id);
  else {
    item = new Image();
    item.decoding = 'async';
    item.src = import.meta.env.BASE_URL + 'valley/land-' + id + '.webp';
  }
  scenes.set(id, item);
  if (scenes.size > CACHE_LIMIT) scenes.delete(scenes.keys().next().value!);
  return item;
}

// Smoothly reduce parallax as the camera approaches the size of the map.
// Dividing by the remaining travel alone makes tiny pans jump at full width.
function motion(offset: number, viewport: number, world: number) {
  const travel = Math.max(world - viewport, 0);
  const centered = Math.min(travel, Math.max(0, offset)) - travel / 2;
  return centered / Math.max(travel, world * 0.25, 1);
}

// Both renderers cover the logical viewport from a 2:1 panorama. Keep enough
// image outside the crop for the largest shake (10 horizontally, 5 vertically).
export function landscapeFrame(
  width: number,
  height: number,
  x: number,
  y: number,
  worldW: number,
  worldH: number
) {
  const h = Math.max(width * 0.541 + 12, height * 1.054 + 24);
  const w = h * 2;
  const px = 0.5 + 0.54 * motion(x, width, worldW);
  const py = 0.32 + 0.26 * motion(y, height, worldH);
  // On wide screens the skyline should remain above the foreground.
  const verticalTravel = Math.min(h - height - 16, height * 0.55);
  return {
    width: w,
    height: h,
    left: -12 - (w - width - 24) * px,
    top: -8 - verticalTravel * py
  };
}
