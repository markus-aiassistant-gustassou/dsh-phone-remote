import test from 'node:test';
import assert from 'node:assert/strict';
import { FragmentedMp4 } from '../lib/fmp4.js';

const CONFIG = {
  codec: 'avc1.42c01f',
  avcC: Buffer.from([
    1, 0x42, 0xc0, 0x1f, 0xff, 0xe1,
    0, 4, 0x67, 0x42, 0xc0, 0x1f,
    1, 0, 3, 0x68, 0xce, 0x3c,
  ]),
};

function boxes(buffer) {
  const out = [];
  let offset = 0;
  while (offset + 8 <= buffer.length) {
    const size = buffer.readUInt32BE(offset);
    const type = buffer.toString('latin1', offset + 4, offset + 8);
    out.push({ type, size, offset });
    if (size < 8) break;
    offset += size;
  }
  return out;
}

function makeSample(byte, key, timestampMs) {
  const prefix = Buffer.alloc(4);
  prefix.writeUInt32BE(3, 0);
  return {
    data: Buffer.concat([prefix, Buffer.from([byte, byte + 1, byte + 2])]),
    key,
    timestampMs,
  };
}

test('init contém ftyp, moov, avc1, avcC e mvex', () => {
  const muxer = new FragmentedMp4({ width: 720, height: 1600, config: CONFIG });
  const types = boxes(muxer.init).map((entry) => entry.type);
  assert.deepEqual(types, ['ftyp', 'moov']);
  assert.ok(muxer.init.includes(Buffer.from('avc1')));
  assert.ok(muxer.init.includes(Buffer.from('avcC')));
  assert.ok(muxer.init.includes(Buffer.from('mvex')));
  assert.ok(muxer.init.includes(Buffer.from('avcC')));
  assert.equal(boxes(muxer.init).reduce((sum, entry) => sum + entry.size, 0), muxer.init.length);
});

test('fragmento com um quadro-chave tem moof, mdat e data_offset correto', () => {
  const muxer = new FragmentedMp4({ width: 720, height: 1600, config: CONFIG });
  const sample = makeSample(0x10, true, 0);
  const fragment = muxer.fragment([sample]);
  const parsed = boxes(fragment);
  assert.deepEqual(parsed.map((entry) => entry.type), ['moof', 'mdat']);
  assert.equal(parsed[0].size + parsed[1].size, fragment.length);

  const mdat = fragment.subarray(parsed[1].offset + 8);
  assert.deepEqual(mdat, sample.data);

  const trunOffset = fragment.indexOf('trun');
  const dataOffset = fragment.readUInt32BE(trunOffset + 4 + 4 + 4);
  assert.equal(dataOffset, parsed[0].size + 8);

  const sampleCount = fragment.readUInt32BE(trunOffset + 4 + 4);
  assert.equal(sampleCount, 1);
  const duration = fragment.readUInt32BE(trunOffset + 16);
  const size = fragment.readUInt32BE(trunOffset + 20);
  const flags = fragment.readUInt32BE(trunOffset + 24);
  assert.equal(duration, 3000);
  assert.equal(size, sample.data.length);
  assert.equal(flags, 0x02000000);
});

test('fragmento com várias amostras soma durações e alterna flags', () => {
  const muxer = new FragmentedMp4({ width: 720, height: 1600, config: CONFIG });
  const samples = [
    makeSample(0x20, true, 0),
    makeSample(0x30, false, 33),
    makeSample(0x40, false, 66),
  ];
  const fragment = muxer.fragment(samples);
  const trunOffset = fragment.indexOf('trun');
  const sampleCount = fragment.readUInt32BE(trunOffset + 4 + 4);
  assert.equal(sampleCount, 3);

  const mdat = fragment.subarray(fragment.length - samples.reduce((sum, s) => sum + s.data.length, 0));
  assert.deepEqual(mdat, Buffer.concat(samples.map((s) => s.data)));

  const base = trunOffset + 16;
  assert.equal(fragment.readUInt32BE(base), 2970);
  assert.equal(fragment.readUInt32BE(base + 12), 2970);
  assert.equal(fragment.readUInt32BE(base + 24), 2970);
  assert.equal(fragment.readUInt32BE(base + 8), 0x02000000);
  assert.equal(fragment.readUInt32BE(base + 8 + 12), 0x01010000);
});

test('sequência e base de tempo continuam sem buracos entre fragmentos', () => {
  const muxer = new FragmentedMp4({ width: 720, height: 1600, config: CONFIG });
  const first = muxer.fragment([makeSample(1, true, 1000)]);
  const second = muxer.fragment([makeSample(2, false, 10000)]);

  const mfhd1 = first.readUInt32BE(first.indexOf('mfhd') + 8);
  const mfhd2 = second.readUInt32BE(second.indexOf('mfhd') + 8);
  assert.equal(mfhd1, 1);
  assert.equal(mfhd2, 2);

  const tfdt1 = first.indexOf('tfdt');
  const tfdt2 = second.indexOf('tfdt');
  assert.equal(Number(first.readBigUInt64BE(tfdt1 + 8)), 0);
  assert.equal(Number(second.readBigUInt64BE(tfdt2 + 8)), 3000);
  assert.equal(first.readUInt32BE(first.indexOf('trun') + 4 + 4), 1);
});

test('buraco grande de chegada não vira buraco na linha do tempo do MP4', () => {
  const muxer = new FragmentedMp4({ width: 720, height: 1600, config: CONFIG });
  muxer.fragment([makeSample(1, true, 0)]);
  const afterGap = muxer.fragment([makeSample(2, false, 5000)]);
  const tfdt = afterGap.indexOf('tfdt');
  assert.equal(Number(afterGap.readBigUInt64BE(tfdt + 8)), 3000);
});
