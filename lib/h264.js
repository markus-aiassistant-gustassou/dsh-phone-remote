/**
 * Parser incremental de H.264 Annex B para o painel Celular.
 *
 * O screenrecord escreve bytes crus, sem informar onde termina cada NAL. O
 * parser separa NALs pelos start codes, agrupa slices da mesma imagem e
 * converte cada unidade de acesso para o formato AVCC (tamanho de 4 bytes
 * antes de cada NAL), que é o que o MP4 fragmentado espera.
 *
 * O host chama flush() quando o aparelho fica alguns milissegundos sem mandar
 * bytes (tela parada). Nesse caso o NAL pendente é dado como completo. Se
 * depois chegarem bytes que não começam com start code, onDesync avisa o host
 * para reiniciar a captura e recuperar num quadro-chave novo.
 *
 * @module @local/dsh-phone-remote/lib/h264
 */

const NAL_SLICE = 1;
const NAL_IDR = 5;
const NAL_SEI = 6;
const NAL_SPS = 7;
const NAL_PPS = 8;
const NAL_AUD = 9;
const NAL_FILLER = 12;

function u16(value) {
  const out = Buffer.allocUnsafe(2);
  out.writeUInt16BE(value, 0);
  return out;
}

function findStartCode(buf, from) {
  for (let i = from; i + 2 < buf.length; i += 1) {
    if (buf[i] === 0 && buf[i + 1] === 0 && buf[i + 2] === 1) return i;
  }
  return -1;
}

/**
 * Indica se o slice pertence a uma imagem nova (first_mb_in_slice == 0).
 * O primeiro elemento do slice header é ue(v); o valor zero começa com o bit 1.
 * Só precisamos distinguir zero de não zero, então basta olhar o primeiro bit
 * do RBSP, que fica no primeiro byte depois do cabeçalho do NAL.
 */
function startsNewPicture(nal) {
  if (nal.length < 2) return true;
  return (nal[1] & 0x80) !== 0;
}

function buildConfig(sps, pps) {
  if (!sps || !pps || sps.length < 4 || pps.length < 2) return null;
  const profile = sps[1];
  const compat = sps[2];
  const level = sps[3];
  const codec = `avc1.${profile.toString(16).padStart(2, '0')}${compat
    .toString(16)
    .padStart(2, '0')}${level.toString(16).padStart(2, '0')}`;
  const avcC = Buffer.concat([
    Buffer.from([1, profile, compat, level, 0xff, 0xe1]),
    u16(sps.length),
    sps,
    Buffer.from([1]),
    u16(pps.length),
    pps,
  ]);
  return {
    profile,
    compat,
    level,
    codec,
    avcC,
    sps: Buffer.from(sps),
    pps: Buffer.from(pps),
  };
}

export class H264StreamParser {
  /**
   * @param {object} [callbacks]
   * @param {(config: object) => void} [callbacks.onConfig]
   * @param {(unit: { key: boolean, data: Buffer }) => void} [callbacks.onAccessUnit]
   * @param {() => void} [callbacks.onDesync]
   */
  constructor(callbacks = {}) {
    this.onConfig = callbacks.onConfig;
    this.onAccessUnit = callbacks.onAccessUnit;
    this.onDesync = callbacks.onDesync;
    this.reset();
  }

  reset() {
    this.mode = 'seek';
    this.buf = Buffer.alloc(0);
    this.afterFlush = false;
    this.sps = null;
    this.pps = null;
    this.config = null;
    this.configKey = '';
    this.au = { key: false, nals: [] };
  }

  getConfig() {
    return this.config;
  }

  push(chunk) {
    if (!chunk || chunk.length === 0) return;
    this.buf = this.buf.length === 0
      ? Buffer.from(chunk)
      : Buffer.concat([this.buf, chunk]);
    this.process();
  }

  process() {
    for (;;) {
      if (this.mode === 'seek') {
        const start = findStartCode(this.buf, 0);
        if (start === -1) {
          if (this.buf.length > 3) {
            if (this.afterFlush) this.desync();
            this.buf = this.buf.subarray(this.buf.length - 3);
          }
          return;
        }
        if (start > 0) {
          if (this.afterFlush) {
            let garbage = false;
            for (let i = 0; i < start; i += 1) {
              if (this.buf[i] !== 0) {
                garbage = true;
                break;
              }
            }
            if (garbage) this.desync();
          }
          this.buf = this.buf.subarray(start);
        }
        this.afterFlush = false;
        this.buf = this.buf.subarray(3);
        this.mode = 'nal';
        continue;
      }

      const next = findStartCode(this.buf, 0);
      if (next === -1) return;
      let end = next;
      if (next > 0 && this.buf[next - 1] === 0) end = next - 1;
      const nal = Buffer.from(this.buf.subarray(0, end));
      this.buf = this.buf.subarray(next + 3);
      if (nal.length > 0) this.handleNal(nal);
    }
  }

  desync() {
    try {
      this.onDesync?.();
    } catch {
      /* ignora falha de aviso */
    }
  }

  handleNal(nal) {
    const type = nal[0] & 0x1f;
    if (type === NAL_SPS) {
      this.sps = Buffer.from(nal);
      this.maybeConfig();
      return;
    }
    if (type === NAL_PPS) {
      this.pps = Buffer.from(nal);
      this.maybeConfig();
      return;
    }
    if (type === NAL_SEI || type === NAL_AUD || type === NAL_FILLER) return;
    if (type !== NAL_SLICE && type !== NAL_IDR) return;

    if (this.au.nals.length > 0 && startsNewPicture(nal)) this.emitAccessUnit();
    if (this.au.nals.length === 0) this.au.key = false;
    this.au.nals.push(Buffer.from(nal));
    if (type === NAL_IDR) this.au.key = true;
  }

  maybeConfig() {
    const config = buildConfig(this.sps, this.pps);
    if (!config) return;
    const key = `${config.sps.toString('hex')}-${config.pps.toString('hex')}`;
    if (key === this.configKey) return;
    this.configKey = key;
    this.config = config;
    try {
      this.onConfig?.(config);
    } catch {
      /* o host trata erros do fluxo */
    }
  }

  emitAccessUnit() {
    if (this.au.nals.length === 0) return;
    const parts = [];
    for (const nal of this.au.nals) {
      const prefix = Buffer.allocUnsafe(4);
      prefix.writeUInt32BE(nal.length, 0);
      parts.push(prefix, nal);
    }
    const unit = { key: this.au.key, data: Buffer.concat(parts) };
    this.au = { key: false, nals: [] };
    try {
      this.onAccessUnit?.(unit);
    } catch {
      /* o host trata erros do fluxo */
    }
  }

  /**
   * Trata o NAL pendente como completo e entrega a unidade de acesso.
   * Deve ser chamado quando o aparelho fica em silêncio ou o processo termina.
   */
  flush() {
    if (this.mode === 'nal') {
      if (this.buf.length > 0) {
        const nal = Buffer.from(this.buf);
        this.buf = Buffer.alloc(0);
        this.handleNal(nal);
      }
    }
    this.flushAccessUnit();
  }

  flushAccessUnit() {
    this.mode = 'seek';
    this.buf = Buffer.alloc(0);
    this.afterFlush = true;
    this.emitAccessUnit();
  }
}
