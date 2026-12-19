import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  backendOrder,
  fitPixels,
  Batch,
  MAX_SPRITES,
  Finish,
  FrameClock,
  portraitLayers,
  normalRegions
} from '../src/scene/sprites';
import {playerPose} from '../src/scene/players';
import {daylight} from '../src/scene/studio';
import {TURN_TILE, MATERIAL_TILE, FRONT, LAST, frameRect} from '../src/scene/orbit';
import {landscapeFrame} from '../src/scene/landscape';
import type {Expression} from '../src/pig-art';

test('menu layers stay in bounds and both atlas sizes expose every pilot action', () => {
  const names: string[][] = [];
  for (const name of ['meadow', 'pocket']) {
    const bytes = readFileSync('public/valley/' + name + '.webp');
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8X');
    const width = 1 + bytes.readUIntLE(24, 3),
      height = 1 + bytes.readUIntLE(27, 3);
    const atlas: Record<string, number[]> = JSON.parse(readFileSync('src/scene/' + name + '.json', 'utf8'));
    names.push(Object.keys(atlas).sort());
    for (const [key, [x, y, w, h]] of Object.entries(atlas)) {
      assert.ok(x > 0 && y > 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, name + '/' + key);
    }
    for (const id of ['mimi', 'dad', 'fox', 'fish']) {
      for (const pose of ['', 'Head', 'Hand', 'Blink']) assert.ok(id + pose in atlas);
    }
  }
  assert.deepEqual(...(names as [string[], string[]]));
});
test('portrait shaders sample each paired light map on texel centres at both resolutions', () => {
  assert.deepEqual(
    portraitLayers,
    ['mimi', 'dad', 'fox', 'fish'].flatMap(id => [id + 'Head', id + 'Blink'])
  );
  for (const name of ['meadow', 'pocket']) {
    const bytes = readFileSync('public/valley/' + name + '.webp');
    const width = 1 + bytes.readUIntLE(24, 3),
      height = 1 + bytes.readUIntLE(27, 3);
    const image = {naturalWidth: width, naturalHeight: height} as HTMLImageElement;
    const atlas: Record<string, number[]> = JSON.parse(readFileSync('src/scene/' + name + '.json', 'utf8'));
    const batch = new Batch(atlas, image);
    const regions = normalRegions(batch);
    assert.equal(regions.byteLength, 128);
    for (const [slot, key] of portraitLayers.entries()) {
      const [x, y, w, h] = atlas[key + 'Light'];
      assert.deepEqual(
        regions.slice(4 * slot, 4 * slot + 4),
        Float32Array.of((x + 0.5) / width, (y + 0.5) / height, (w - 1) / width, (h - 1) / height)
      );
      const [, , sw, sh] = atlas[key];
      assert.ok(Math.abs(sw / sh - w / h) < 0.025, key + ' aspect ratio');
      batch.begin(width, height);
      batch.sprite(key, 0, 0, 100, 100, 1, 0, 0, 0, Finish.Portrait, -0.25, 0.625);
      assert.deepEqual([...batch.data.slice(13, 16)], [Finish.Portrait + slot, -0.25, 0.625]);
    }
    delete atlas.fishHeadLight;
    batch.begin(width, height);
    batch.sprite('fishHead', 0, 0, 100, 100, 1, 0, 0, 0, Finish.Portrait);
    assert.equal(batch.data[13], Finish.Plain);
  }
});

test('budget caps retina and ultrawide surfaces without changing the aspect ratio', () => {
  for (const [w, h] of [
    [375, 600],
    [1920, 600],
    [2688, 1242],
    [6800, 660]
  ]) {
    for (const budget of [850000, 1350000, 2650000]) {
      const [x, y] = fitPixels(w, h, 3, budget);
      assert.ok(x * y <= budget && x <= 4096 && x <= w * 2 && y <= h * 2);
      assert.ok(Math.abs(x * h - y * w) <= Math.max(w, h));
    }
  }
  assert.deepEqual(fitPixels(0, 0, 1, 0), [1, 1]);
});
test('unavailable or explicitly skipped GPU paths do not delay Canvas', () => {
  assert.deepEqual(backendOrder('auto', true), ['webgpu', 'webgl2', 'canvas']);
  assert.deepEqual(backendOrder('webgpu', false), ['webgl2', 'canvas']);
  assert.deepEqual(backendOrder('webgl2', true), ['webgl2', 'canvas']);
  assert.deepEqual(backendOrder('canvas', true), ['canvas']);
});
test('sprite records retain pivots, atlas half-texel isolation and effect metadata', () => {
  const batch = new Batch({hat: [0, 8, 17, 9]}, {naturalWidth: 32, naturalHeight: 32} as HTMLImageElement);
  batch.begin(130, 80);
  batch.sprite('hat', 1, 2, 20, 12, 0);
  batch.sprite('hat', 1, 2, 20, 12, 1.5, 0, 0, 0.75, Finish.Shine, 3.5, 0.25);
  assert.equal(batch.count, 1);
  assert.deepEqual(
    [...batch.data.slice(0, 16)],
    [1, 2, 20, 12, 0.5 / 32, 8.5 / 32, 0.5, 0.25, 1, 0, 0, 0.75, 1, 3, 3.5, 0.25]
  );
  for (let i = 0; i < MAX_SPRITES + 10; i++) batch.sprite('hat', 0, 0, 20, 20);
  assert.equal(batch.count, MAX_SPRITES);
  batch.begin(45, 34);
  assert.equal(batch.count, 0);
});
test('a replay expression maps to a stable, distinct pose for each reaction', () => {
  const neutral: Expression = {
    look: 0.5,
    closed: false,
    upset: false,
    open: 0.21,
    ear: 0,
    serious: true,
    cry: false,
    pant: null,
    stunned: false,
    rage: false,
    startled: false
  };
  const reactions = [
    {},
    {closed: true},
    {serious: false},
    {closed: true, serious: false},
    {cry: true},
    {startled: true},
    {taunt: true},
    {pant: 0.85},
    {pant: 0.17},
    {stunned: true},
    {rage: true},
    {look: -0.2}
  ];
  const poses = reactions.map(delta => playerPose({...neutral, ...delta}));
  assert.deepEqual(poses, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(playerPose({...neutral, cry: true, stunned: true}), 9);
});
test('each camera pan retains bleed on all four sides, even beyond a map edge', () => {
  for (const [w, h] of [
    [240, 128],
    [390, 710],
    [2560, 1126.61],
    [2580, 510],
    [1380, 410],
    [1120, 750],
    [1920, 960],
    [2220, 1024]
  ]) {
    let previous = 0;
    for (const offset of [-20, 0, 515, 1611, 1960]) {
      const scene = landscapeFrame(w, h, offset, offset, 1920, 960);
      assert.equal(scene.width, scene.height * 2);
      assert.ok(scene.left <= previous && scene.left <= -12 && scene.top <= -8);
      assert.ok(scene.left + scene.width >= w + 12 && scene.top + scene.height >= h + 8);
      previous = scene.left;
    }
  }
});

test('panning the last pixel of a nearly full map does not snap the panorama', () => {
  for (const ratio of [0.9999, 1, 1.0001]) {
    const w = 2688 * ratio,
      h = 1344 * ratio;
    const start = landscapeFrame(w, h, 0, 0, 2688, 1344);
    const end = landscapeFrame(w, h, 2688 - w, 1344 - h, 2688, 1344);
    expectStable(start.left, end.left);
    expectStable(start.top, end.top);
  }

  function expectStable(start: number, end: number) {
    assert.ok(Math.abs(end - start) < 0.1);
  }
});

test('refresh jitter does not slow a 60/30/24 Hz animation or trigger catch-up bursts', () => {
  for (const screen of [60, 90, 120, 144]) {
    for (const cap of [60, 30, 24]) {
      const clock = new FrameClock();
      const frames: number[] = [];
      for (let n = 0; n < screen * 12; n++) {
        const now = Math.round((n * 1000) / screen) + [0, 0.7, -0.6, 0.14][n % 4];
        if (clock.ready(now, cap)) frames.push(now);
      }
      assert.ok(Math.abs(frames.length - 12 * cap) <= 1, screen + '/' + cap + ': ' + frames.length);
      assert.ok(clock.ready(60000, cap));
      assert.equal(clock.ready(60001, cap), false);
      assert.ok(clock.ready(60002, cap, true));
    }
  }
});

test('all 252 orbit frames have distinct, bounded cells and a level centre view', () => {
  const sheets = new Set<number>();
  const cells = new Set<string>();
  assert.deepEqual(frameRect(-1), frameRect(0));
  assert.deepEqual(frameRect(LAST + 1), frameRect(LAST));
  assert.deepEqual(frameRect(FRONT), {sheet: 3, x: TURN_TILE, y: TURN_TILE});
  for (let frame = 0; frame <= LAST; frame++) {
    const {x, y, sheet} = frameRect(frame);
    assert.ok(x >= 0 && y >= 0 && x + TURN_TILE <= TURN_TILE * 3 && y + TURN_TILE <= TURN_TILE * 3);
    sheets.add(sheet);
    cells.add([sheet, x, y].join('-'));
  }
  assert.equal(cells.size, 63);
  assert.equal(sheets.size, 7);
  for (const name of ['mimi', 'dad', 'fox', 'fish']) {
    for (const sheet of sheets) {
      const bytes = readFileSync(`public/valley/turn/${name}-${sheet}.webp`);
      assert.equal(bytes.toString('ascii', 12, 16), 'VP8X');
      assert.ok(bytes[20] & 16, 'expected alpha in ' + name);
      assert.equal(1 + bytes.readUIntLE(24, 3), TURN_TILE * 3);
      assert.equal(1 + bytes.readUIntLE(27, 3), TURN_TILE * 3);
      const lighting = readFileSync(`public/valley/lighting/${name}-${sheet}.webp`);
      assert.equal(lighting.toString('ascii', 12, 16), 'VP8 ');
      assert.equal(lighting.readUInt16LE(26) & 0x3fff, MATERIAL_TILE * 3);
      assert.equal(lighting.readUInt16LE(28) & 0x3fff, MATERIAL_TILE * 3);
    }
  }
});

test('the studio places portrait and material maps in adjacent cells without bleeding', () => {
  const canvas = {width: 2048, height: 1280} as HTMLCanvasElement;
  const b = new Batch({studio: [0, 0, 1280, 1280], studioLight: [1280, 0, 768, 768]}, canvas);
  const uv = normalRegions(b);
  b.begin(420, 420);
  b.sprite('studio', 0, 0, 420, 420, 1, 0, 0.5, 0.5, Finish.Studio, -1, 1);
  assert.equal(b.data[13], Finish.Studio);
  assert.deepEqual([...b.data.slice(14, 16)], [-1, 1]);
  assert.ok(b.data[4] + b.data[6] < uv[0]);
  assert.ok(uv[0] + uv[2] < 1 && uv[1] + uv[3] < 1);
  assert.ok(uv.slice(4).every(v => v === 0));
  for (const pilot of ['mimi', 'dad', 'fox', 'fish']) {
    const surface = readFileSync('public/valley/' + pilot + '-surface.webp');
    assert.equal(surface.toString('ascii', 12, 16), 'VP8 ');
    assert.equal(surface.readUInt16LE(26) & 0x3fff, 768);
    assert.equal(surface.readUInt16LE(28) & 0x3fff, 768);
  }
});

test('the sunset and moonlight blend is bounded through a full drag', () => {
  assert.equal(daylight(0, 1).preset, 'day');
  assert.equal(daylight(0, 0).preset, 'dusk');
  assert.equal(daylight(0, -1).preset, 'moon');
  for (let i = -200; i <= 200; i++) {
    const {x, y, day, moon, dusk} = daylight(-i * 0.01, i * 0.01);
    assert.ok(parseFloat(x) >= 0 && parseFloat(x) <= 100 && parseFloat(y) >= 0 && parseFloat(y) <= 100);
    assert.ok(Math.abs(day + moon + dusk - 1) < 1e-6);
    assert.ok(Math.min(day, dusk, moon) >= 0 && Math.max(day, dusk, moon) <= 1);
  }
});
