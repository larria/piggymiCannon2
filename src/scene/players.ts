import type {CrewId} from '../crew';
import type {Expression} from '../pig-art';

const tile = 236;
const roles: Record<CrewId, number> = {mimi: 0, dad: 1, fox: 2, fish: 3};
const enum Pose {
  Focus,
  Blink,
  Laugh,
  Glee,
  Sob,
  Surprise,
  Wink,
  Pant,
  Tired,
  Dizzy,
  Rage,
  Look
}
let art: HTMLImageElement | undefined;
let pending: Promise<void> | undefined;

export function loadPlayers() {
  if (typeof Image === 'undefined') return Promise.resolve();
  if (!pending) {
    const image = new Image();
    image.decoding = 'async';
    image.src = import.meta.env.BASE_URL + 'valley/players.webp';
    pending = image
      .decode()
      .then(() => {
        if (image.naturalWidth === tile * 8 && image.naturalHeight === tile * 8) art = image;
        else pending = undefined;
      })
      .catch(() => {
        pending = undefined;
      });
  }
  return pending;
}

// Poses are selected from the existing expression and replay clock. Reading a
// single tile keeps an animated character out of the terrain texture cache.
export function playerPose(e: Expression): number {
  if (e.stunned) return Pose.Dizzy;
  if (e.cry || e.upset) return Pose.Sob;
  if (e.startled) return Pose.Surprise;
  if (e.taunt) return Pose.Wink;
  if (e.closed) return e.serious ? Pose.Blink : Pose.Glee;
  if (e.pant !== null) return e.pant > 0.49 ? Pose.Pant : Pose.Tired;
  if (e.rage) return Pose.Rage;
  if (e.look < 0) return Pose.Look;
  return e.serious ? Pose.Focus : Pose.Laugh;
}
// The last two rows hold four independent garment layers for each puppet.
function tileAt(c: CanvasRenderingContext2D, index: number, x: number, y: number, w: number, h = w) {
  c.drawImage(
    art!,
    (index % 8) * tile,
    Math.floor(index / 8) * tile,
    tile,
    tile,
    x - w * 0.5,
    y - h * 0.5,
    w,
    h
  );
}
const wardrobe = (id: CrewId) => 48 + 4 * roles[id];
export function paintJacket(c: CanvasRenderingContext2D, id: CrewId) {
  if (!art) return false;
  tileAt(c, wardrobe(id), 0, 19.7, id === 'dad' ? 57 : 51, 38);
  return true;
}
export function paintPaw(c: CanvasRenderingContext2D, id: CrewId, sleeve = false) {
  if (!art) return false;
  if (sleeve) tileAt(c, wardrobe(id) + 1, -8, 4, 25, 21);
  tileAt(c, wardrobe(id) + 2, 0, 0, id === 'fish' ? 21 : 19);
  return true;
}
export function paintFoxTail(c: CanvasRenderingContext2D, angle: number) {
  if (!art) return false;
  c.save();
  c.translate(-8, -11);
  c.rotate(angle);
  tileAt(c, wardrobe('fox') + 3, -10, -2, 27);
  c.restore();
  return true;
}
export function paintPlayerHead(c: CanvasRenderingContext2D, id: CrewId, e: Expression, tail?: number) {
  if (!art) return false;
  if (id === 'fish') {
    c.save();
    c.translate(-16, 2);
    c.rotate(tail ?? -e.ear);
    tileAt(c, wardrobe(id) + 3, tail === undefined ? -7 : -15, tail === undefined ? 1 : 7, 35);
    c.restore();
  }
  const d = id === 'dad' ? 81 : id === 'fox' ? 75 : 79;
  tileAt(c, roles[id] * 12 + playerPose(e), id === 'fish' ? 3 : 0, -d * 0.044, d);
  return true;
}

// Eye positions are in portrait space before the head bob and lean.
const tearPoints: Record<CrewId, number[][]> = {
  mimi: [
    [-2.2, 1.5, 1],
    [19, 1.45, 0.8]
  ],
  dad: [
    [-2.4, 0.1, 1],
    [17, 0.1, 0.8]
  ],
  fox: [
    [-1.4, 2.2, 1],
    [17.8, 3, 0.81]
  ],
  fish: [
    [1.4, 1.6, 1],
    [21.6, 1.8, 0.78]
  ]
};
export const tearOrigin = (id: CrewId) => (art ? tearPoints[id] : null);
