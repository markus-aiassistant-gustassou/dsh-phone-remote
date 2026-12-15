import test from 'node:test';
import assert from 'node:assert/strict';
import { H264StreamParser } from '../lib/h264.js';

function annexB(nals, longStartCode = false) {
  const start = longStartCode
    ? Buffer.from([0, 0, 0, 1])
    : Buffer.from([0, 0, 1]);
  return Buffer.concat(
    nals.flatMap((nal) => [start, Buffer.from(nal)]),
  );
}

const SPS = [0x67, 0x42, 0xc0, 0x1f, 0xaa, 0xbb];
const PPS = [0x68, 0xce, 0x3c, 0x80];
const IDR = [0x65, 0x88, 0x84, 0x01];
const DELTA = [0x41, 0x9a, 0x22, 0x03];

function avcc(...nals) {
  const parts = [];
  for (const nal of nals) {
    const prefix = Buffer.alloc(4);
    prefix.writeUInt32BE(nal.length, 0);
    parts.push(prefix, Buffer.from(nal));
  }
  return Buffer.concat(parts);
}

test('extrai SPS/PPS, avcC, codec e agrupa unidades em AVCC', () => {
  const units = [];
  const configs = [];
  const parser = new H264StreamParser({
    onConfig: (config) => configs.push(config),
    onAccessUnit: (unit) => units.push(unit),
  });

  parser.push(annexB([SPS, PPS, IDR]));
  assert.equal(configs.length, 1);
  assert.equal(configs[0].codec, 'avc1.42c01f');
  assert.equal(configs[0].profile, 0x42);
  assert.equal(configs[0].compat, 0xc0);
  assert.equal(configs[0].level, 0x1f);
  assert.deepEqual(
    configs[0].avcC,
    Buffer.from([
      1, 0x42, 0xc0, 0x1f, 0xff, 0xe1,
      0, SPS.length, ...SPS,
      1, 0, PPS.length, ...PPS,
    ]),
  );
  assert.equal(units.length, 0);

  parser.flush();
  assert.equal(units.length, 1);
  assert.equal(units[0].key, true);
  assert.deepEqual(units[0].data, avcc(IDR));
});

test('suporta start code de 4 bytes e chunks que cortam os NALs', () => {
  const units = [];
  const parser = new H264StreamParser({ onAccessUnit: (unit) => units.push(unit) });
  const stream = annexB([SPS, PPS, IDR, DELTA, DELTA], true);

  for (let i = 0; i < stream.length; i += 5) {
    parser.push(stream.subarray(i, i + 5));
  }
  parser.flush();

  assert.equal(units.length, 3);
  assert.equal(units[0].key, true);
  assert.deepEqual(units[0].data, avcc(IDR));
  assert.equal(units[1].key, false);
  assert.deepEqual(units[1].data, avcc(DELTA));
  assert.deepEqual(units[2].data, avcc(DELTA));
});

test('junta slices da mesma imagem quando first_mb_in_slice não é zero', () => {
  const units = [];
  const parser = new H264StreamParser({ onAccessUnit: (unit) => units.push(unit) });
  const sliceA = [0x41, 0x9a, 0x11];
  const sliceB = [0x41, 0x22, 0x33]; // primeiro bit do RBSP é 0

  parser.push(annexB([SPS, PPS, sliceA, sliceB]));
  parser.flush();

  assert.equal(units.length, 1);
  assert.equal(units[0].key, false);
  assert.deepEqual(units[0].data, avcc(sliceA, sliceB));
});

test('avisa desync quando chegam bytes soltos depois do flush', () => {
  let desync = 0;
  const parser = new H264StreamParser({
    onAccessUnit: () => {},
    onDesync: () => { desync += 1; },
  });
  parser.push(annexB([SPS, PPS, IDR]));
  parser.flush();
  parser.push(Buffer.from([1, 2, 3]));
  parser.push(annexB([DELTA]));
  assert.equal(desync, 1);
});

test('não avisa desync com start code de 4 bytes depois do flush', () => {
  let desync = 0;
  const units = [];
  const parser = new H264StreamParser({
    onAccessUnit: (unit) => units.push(unit),
    onDesync: () => { desync += 1; },
  });
  parser.push(annexB([SPS, PPS, IDR], true));
  parser.flush();
  parser.push(annexB([DELTA], true));
  parser.flush();
  assert.equal(desync, 0);
  assert.equal(units.length, 2);
  assert.equal(units[1].key, false);
});

test('não dispara config de novo com SPS/PPS idênticos', () => {
  let configs = 0;
  const parser = new H264StreamParser({ onConfig: () => { configs += 1; } });
  parser.push(annexB([SPS, PPS, IDR, SPS, PPS, DELTA]));
  parser.flush();
  assert.equal(configs, 1);
});
