import type {MapId} from '../catalog';

const size = 512;
export const tileMask = size - 1;
export const tileStride = 9;
const palettes: Record<MapId, string[]> = {
  valley: ['#b36b45', '#c98959', '#955036', '#f6b377', '#753e31'],
  coast: ['#a35f36', '#c07d4a', '#86442e', '#ecad68', '#663824'],
  moon: ['#6fb4d9', '#a2d8eb', '#458cbb', '#e2fcff', '#336393'],
  sky: ['#b2d5ed', '#d2f1fa', '#92bedf', '#f4fcff', '#6499c4'],
  factory: ['#515b78', '#78839b', '#424863', '#adbad0', '#302d48'],
  temple: ['#aa6540', '#ce925d', '#87462f', '#ffc589', '#5c3127'],
  egypt: ['#c4844c', '#dda05d', '#b36d3d', '#f8cb7b', '#935032']
};

/** Generate one small, periodic material in world coordinates. Pixel cuts and
 * repeated draws consume identical texels, independent of the damage region. */
let cached: {id: MapId; pixels: Uint8ClampedArray} | null = null;
export function material(id: MapId) {
  if (cached?.id === id) return cached.pixels;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', {willReadFrequently: true})!;
  const [base, light, dark, sun, edge] = palettes[id];
  let seed = 1701;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = base;
  c.fillRect(0, 0, size, size);
  const speck = (x: number, y: number, w: number, h: number, angle: number, col: string) => {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  };
  const row = (x: number, y: number, w: number, h: number, r: number, col: string | CanvasGradient) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = col;
    c.fill();
  };
  // Repeat every feature crossing the texture boundary, including highlights.
  const wrap = (x: number, y: number, draw: (x: number, y: number) => void) => {
    for (const a of [x, x < size / 2 ? x + size : x - size]) {
      for (const b of [y, y < size / 2 ? y + size : y - size]) draw(a, b);
    }
  };
  if (id === 'valley') {
    // Weathered clay with soft sediment and scattered polished stones.
    for (let i = -2; i < 9; i++) {
      const h = i * 64,
        k = (i + 8) % 8;
      c.beginPath();
      for (let x = 0; x <= size; x += 4) {
        const f = (x / size) * 2 * Math.PI;
        const y = h + 9 * Math.sin(f * 2 + k * 0.784) + 13 * Math.cos(f + k * 1.13) + 4 * Math.cos(f * 4 - k);
        if (x) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      const fill = c.createLinearGradient(0, h - 10, 0, h + 94);
      fill.addColorStop(
        0,
        ['#c58451', '#b97248', '#cd8553', '#bd7348', '#bd7345', '#cf8b57', '#b87247', '#ca8150'][k]
      );
      fill.addColorStop(1, ['#af6946', '#a2603c', '#b57047', '#a95c3a'][k % 4]);
      c.lineTo(size, h + 122);
      c.lineTo(0, h + 122);
      c.fillStyle = fill;
      c.fill();
    }
    for (let i = 0; i < 212; i++) {
      const x = rand() * size,
        y = rand() * size,
        theta = rand() - 0.5;
      const r = 0.84 + rand() ** 5 * 13;
      const col = rand() > 0.52 ? dark : light;
      c.globalAlpha = 0.28 + rand() * 0.255;
      wrap(x, y, (a, b) => {
        speck(a, b + r * 0.16, r * 1.032, r * 0.615, theta, edge);
        speck(a, b, r, r * 0.61, theta, col);
        speck(a - r * 0.19, b - r * 0.32, r * 0.446, r * 0.118, theta, sun);
      });
    }
  } else if (id === 'sky') {
    c.fillStyle = dark;
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < 55; i++) {
      const x = rand() * size,
        y = rand() * size;
      const rx = 40 + rand() * 68,
        ry = rx * (0.5 + rand() * 0.33);
      const bright = rand() > 0.4;
      c.globalAlpha = 0.71;
      wrap(x, y, (a, b) => {
        const cloud = c.createRadialGradient(a - rx * 0.38, b - ry * 0.75, 0, a, b, rx * 1.21);
        cloud.addColorStop(0, bright ? sun : light);
        cloud.addColorStop(0.56, bright ? light : base);
        cloud.addColorStop(0.9, bright ? base : dark);
        c.beginPath();
        c.ellipse(a, b, rx, ry, -0.126, 0, Math.PI * 2);
        c.fillStyle = cloud;
        c.fill();
      });
    }
    c.globalAlpha = 0.48;
    for (let i = 0; i < 117; i++)
      speck(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 3, -0.12, sun);
  } else if (id === 'moon') {
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 6; i++) {
        const x = ((i + 0.24 * (j % 2)) * size) / 6,
          y = (j * size) / 6,
          r = rand() * 0.5 + 0.7;
        const shade = rand() > 0.5 ? light : dark;
        wrap(x, y, (a, b) => {
          c.beginPath();
          c.moveTo(a - 6, b - 83);
          c.lineTo(a + 51 * r, b - 18);
          c.lineTo(a + 12, b + 108 * r);
          c.lineTo(a - 88, b + 29);
          c.closePath();
          c.fillStyle = shade;
          c.globalAlpha = 0.49;
          c.fill();
          c.strokeStyle = sun;
          c.lineWidth = 1.38;
          c.globalAlpha = 0.36;
          c.stroke();
          c.beginPath();
          c.moveTo(a - 6, b - 83);
          c.lineTo(a + 51 * r, b - 18);
          c.lineTo(a + 12, b + 108 * r);
          c.fillStyle = sun;
          c.globalAlpha = 0.19;
          c.fill();
        });
      }
    for (let i = 0; i < 156; i++)
      speck(rand() * size, rand() * size, 1 + rand() * 3, 1 + rand() * 4, 0.03, sun);
  } else {
    const metal = id === 'factory',
      stone = id === 'egypt';
    const w = metal ? 128 : stone ? 128 : 256,
      h = metal ? 64 : stone ? 64 : 32;
    c.fillStyle = edge;
    c.fillRect(0, 0, size, size);
    for (let j = 0; j < size / h; j++)
      for (let i = -1; i < size / w; i++) {
        const x = i * w + (j % 2) * w * 0.5,
          y = j * h;
        const fill = c.createLinearGradient(x, y, x + 4, y + h);
        fill.addColorStop(0, light);
        fill.addColorStop(0.28, base);
        fill.addColorStop(1, dark);
        row(x + 1, y + 1, w - 2, h - 2, metal ? 6 : stone ? 7 : 3, fill);
        row(x + 5, y + 1, w - 10, 2, 1, sun + '9e');
        if (metal) {
          for (const u of [10, w - 10])
            for (const v of [10, h - 10]) {
              speck(x + u, y + v + 1, 3.6, 3.6, 0, edge);
              speck(x + u, y + v, 2.86, 2.86, 0, light);
              speck(x + u, y + v - 1.6, 2, 0.8, 0, sun);
            }
          if ((j + i * 2) % 5 === 0) for (let k = 0; k < 5; k++) row(x + 42 + k * 10, y + 21, 6, 22, 3, edge);
        } else if (stone) {
          for (let u = 0; u < 23; u++) {
            const r = rand() ** 3 * 3 + 0.5;
            speck(
              x + 6 + rand() * (w - 12),
              y + 7 + rand() * (h - 14),
              r * 1.4,
              r,
              -0.16,
              rand() > 0.31 ? dark + '7d' : sun + '76'
            );
          }
        } else {
          for (let k = 0; k < 9; k++) {
            const xx = x + rand() * w * 0.57,
              yy = y + 7 + rand() * (h - 14);
            c.beginPath();
            c.moveTo(xx, yy);
            c.bezierCurveTo(xx + 52, yy - 9, xx + 66, yy + 5, xx + 107, yy);
            c.strokeStyle = k % 3 ? edge + '5e' : sun + '67';
            c.lineWidth = rand() * 1.6 + 0.43;
            c.stroke();
          }
          speck(x + 68, y + 11, 12, 3, 0.038, dark);
          for (const t of [10, w - 10]) speck(x + t, y + 15, 2.6, 2.5, 0.03, edge);
        }
      }
  }
  const pixels = c.getImageData(0, 0, size, size).data;
  for (let n = 0; n < pixels.length; n += 4) {
    const delta = (rand() - 0.5) * 9;
    for (let k = n; k < n + 3; k++) pixels[k] += delta;
  }
  cached = {id, pixels};
  return pixels;
}

export const rim: Record<MapId, number[][]> = {
  valley: [
    [228, 251, 126],
    [157, 207, 55],
    [92, 153, 39],
    [57, 103, 44]
  ],
  coast: [
    [255, 230, 146],
    [230, 174, 88],
    [171, 100, 49],
    [124, 61, 35]
  ],
  moon: [
    [255, 255, 255],
    [234, 253, 255],
    [195, 239, 252],
    [95, 179, 222]
  ],
  sky: [
    [255, 253, 248],
    [250, 251, 255],
    [220, 244, 255],
    [167, 209, 243]
  ],
  factory: [
    [227, 240, 248],
    [160, 179, 206],
    [105, 128, 164],
    [69, 84, 122]
  ],
  temple: [
    [255, 237, 164],
    [238, 170, 91],
    [190, 112, 59],
    [111, 57, 54]
  ],
  egypt: [
    [255, 237, 171],
    [246, 191, 97],
    [221, 145, 58],
    [163, 88, 48]
  ]
};
