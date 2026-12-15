/**
 * Muxer MP4 fragmentado mínimo, somente vídeo H.264, para o painel Celular.
 *
 * Gera um segmento de inicialização (ftyp + moov com avcC) e um fragmento
 * moof + mdat por lote de amostras. A entrega é por lote pequeno para o MSE
 * receber imagens sem esperar um quadro-chave novo, já que o screenrecord só
 * manda um IDR no começo de cada captura.
 *
 * @module @local/dsh-phone-remote/lib/fmp4
 */

const TIMESCALE = 90000;
const NOMINAL_DURATION = 3000; // 1/30 s em unidades de 1/90000
const MAX_DURATION = 6000; // 66 ms: evita buracos e acelerações absurdas
const FLAG_KEY = 0x02000000;
const FLAG_DELTA = 0x01010000;

function u8(value) {
  return Buffer.from([value & 0xff]);
}

function u16(value) {
  const out = Buffer.allocUnsafe(2);
  out.writeUInt16BE(value & 0xffff, 0);
  return out;
}

function i16(value) {
  const out = Buffer.allocUnsafe(2);
  out.writeInt16BE(value, 0);
  return out;
}

function u32(value) {
  const out = Buffer.allocUnsafe(4);
  out.writeUInt32BE(value >>> 0, 0);
  return out;
}

function u64(value) {
  const out = Buffer.allocUnsafe(8);
  out.writeBigUInt64BE(BigInt(Math.max(0, Math.round(value))), 0);
  return out;
}

function box(type, ...parts) {
  const body = Buffer.concat(parts.map((part) => (Buffer.isBuffer(part) ? part : Buffer.from(part))));
  const out = Buffer.allocUnsafe(8 + body.length);
  out.writeUInt32BE(out.length, 0);
  out.write(type, 4, 4, 'latin1');
  body.copy(out, 8);
  return out;
}

function fullBox(type, version, flags, ...parts) {
  const header = Buffer.allocUnsafe(4);
  header.writeUInt8(version, 0);
  header.writeUIntBE(flags & 0xffffff, 1, 3);
  return box(type, header, ...parts);
}

const MATRIX = [
  u32(0x00010000), u32(0), u32(0),
  u32(0), u32(0x00010000), u32(0),
  u32(0), u32(0), u32(0x40000000),
];

function buildInit({ width, height, config }) {
  const ftyp = box(
    'ftyp',
    Buffer.from('isom', 'latin1'),
    u32(512),
    Buffer.from('isomiso2avc1mp41', 'latin1'),
  );

  const mvhd = fullBox(
    'mvhd', 0, 0,
    u32(0), u32(0), u32(TIMESCALE), u32(0),
    u32(0x00010000), u16(0x0100), u16(0), u32(0), u32(0),
    ...MATRIX,
    u32(0), u32(0), u32(0), u32(0), u32(0), u32(0),
    u32(2),
  );

  const tkhd = fullBox(
    'tkhd', 0, 3,
    u32(0), u32(0), u32(1), u32(0), u32(0),
    u32(0), u32(0),
    i16(0), i16(0), u16(0), u16(0),
    ...MATRIX,
    u32((width << 16) >>> 0),
    u32((height << 16) >>> 0),
  );

  const mdhd = fullBox(
    'mdhd', 0, 0,
    u32(0), u32(0), u32(TIMESCALE), u32(0),
    u16(0x55c4), u16(0),
  );

  const hdlr = fullBox(
    'hdlr', 0, 0,
    u32(0), Buffer.from('vide', 'latin1'),
    u32(0), u32(0), u32(0),
    Buffer.from('PhoneRemote\0', 'latin1'),
  );

  const vmhd = fullBox('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0));

  const url = fullBox('url ', 0, 1);
  const dref = fullBox('dref', 0, 0, u32(1), url);
  const dinf = box('dinf', dref);

  const avcC = box('avcC', Buffer.from(config.avcC));
  const compressorname = Buffer.alloc(32);
  const avc1 = box(
    'avc1',
    Buffer.alloc(6),
    u16(1),
    u16(0), u16(0),
    u32(0), u32(0), u32(0),
    u16(width), u16(height),
    u32(0x00480000), u32(0x00480000),
    u32(0),
    u16(1),
    compressorname,
    u16(0x0018),
    i16(-1),
    avcC,
  );

  const stsd = fullBox('stsd', 0, 0, u32(1), avc1);
  const stts = fullBox('stts', 0, 0, u32(0));
  const stsc = fullBox('stsc', 0, 0, u32(0));
  const stsz = fullBox('stsz', 0, 0, u32(0), u32(0));
  const stco = fullBox('stco', 0, 0, u32(0));
  const stbl = box('stbl', stsd, stts, stsc, stsz, stco);
  const minf = box('minf', vmhd, dinf, stbl);
  const mdia = box('mdia', mdhd, hdlr, minf);
  const trak = box('trak', tkhd, mdia);
  const trex = fullBox('trex', 0, 0, u32(1), u32(1), u32(0), u32(0), u32(0));
  const mvex = box('mvex', trex);
  const moov = box('moov', mvhd, trak, mvex);

  return Buffer.concat([ftyp, moov]);
}

export class FragmentedMp4 {
  constructor({ width, height, config, timescale = TIMESCALE }) {
    if (!config || !config.avcC) throw new Error('configuração H.264 ausente');
    this.width = width;
    this.height = height;
    this.config = config;
    this.timescale = timescale;
    this.sequence = 0;
    this.init = buildInit({ width, height, config });
    this.nextDecodeTime = 0;
  }

  /**
   * @param {Array<{ data: Buffer|Uint8Array, key: boolean, timestampMs: number }>} samples
   * @returns {Buffer|null}
   */
  fragment(samples) {
    if (!Array.isArray(samples) || samples.length === 0) return null;
    this.sequence += 1;
    const sequence = this.sequence;
    // O MSE do Chromium ignora segmentos que começam depois de um buraco de
    // tempo. A linha do tempo é contínua: o próximo lote começa exatamente
    // onde o anterior terminou, e as durações internas seguem o ritmo real.
    const base = this.nextDecodeTime;

    const durations = samples.map((sample, index) => {
      if (index < samples.length - 1) {
        const delta = Math.round(
          (samples[index + 1].timestampMs - sample.timestampMs) * this.timescale / 1000,
        );
        if (Number.isFinite(delta) && delta > 0) return Math.min(delta, MAX_DURATION);
        return 1;
      }
      if (samples.length >= 2) {
        const last = Math.round(
          (sample.timestampMs - samples[index - 1].timestampMs) * this.timescale / 1000,
        );
        if (Number.isFinite(last) && last > 0) {
          return Math.min(Math.max(last, 1), MAX_DURATION);
        }
      }
      return NOMINAL_DURATION;
    });
    const totalDuration = durations.reduce((sum, value) => sum + value, 0);
    this.nextDecodeTime = base + totalDuration;

    const sampleData = samples.map((sample) => Buffer.from(sample.data));
    const mdat = box('mdat', ...sampleData);
    const mfhd = fullBox('mfhd', 0, 0, u32(sequence));
    const tfhd = fullBox('tfhd', 0, 0x020000, u32(1));
    const tfdt = fullBox('tfdt', 1, 0, u64(base));

    const trunHeaderSize = 12;
    const trunFixedSize = 8; // sample_count + data_offset
    const trunSampleSize = 12 * samples.length;
    const trunSize = trunHeaderSize + trunFixedSize + trunSampleSize;
    const trafSize = 8 + tfhd.length + tfdt.length + trunSize;
    const moofSize = 8 + mfhd.length + trafSize;
    const dataOffset = moofSize + 8;

    const sampleParts = [];
    for (let index = 0; index < samples.length; index += 1) {
      const sample = samples[index];
      sampleParts.push(
        u32(durations[index]),
        u32(sampleData[index].length),
        u32(sample.key ? FLAG_KEY : FLAG_DELTA),
      );
    }
    const trun = fullBox(
      'trun', 0, 0x000701,
      u32(samples.length),
      u32(dataOffset),
      ...sampleParts,
    );
    const traf = box('traf', tfhd, tfdt, trun);
    const moof = box('moof', mfhd, traf);
    return Buffer.concat([moof, mdat]);
  }
}
