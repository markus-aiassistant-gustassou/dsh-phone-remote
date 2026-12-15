/**
 * Host do painel Celular: expõe o Moto G52 por ADB numa rota do DSH.
 *
 * Rotas (prefixo /phone-remote):
 *   GET  /status  → modelo, Android e tamanho da tela
 *   GET  /shot    → PNG da tela atual
 *   GET  /stream  → vídeo H.264 ao vivo em MP4 fragmentado
 *   POST /tap     → { x, y }
 *   POST /swipe   → { x1, y1, x2, y2, ms }
 *   POST /text    → { text }
 *   POST /key     → { key }
 *
 * O serial vem de PHONE_REMOTE_SERIAL ou ADB_SERIAL; sem eles, usa o
 * primeiro dispositivo em `adb devices`.
 *
 * @module @local/dsh-phone-remote
 */

import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createStreamManager } from './lib/stream.js';

const execFileAsync = promisify(execFile);

/** Nome estável do plugin no cordis. */
export const name = 'phone-remote';

/** Serviço necessário antes de registrar as rotas. */
export const inject = ['webServer'];

/** Prefixo registrado no servidor web do host. */
export const PREFIX = '/phone-remote';

const MAX_BODY = 64 * 1024;
const MAX_TEXT = 2000;
const ADB = process.env.ADB_BIN || 'adb';
const ENV_SERIAL = process.env.PHONE_REMOTE_SERIAL || process.env.ADB_SERIAL || '';

const KEYS = new Set([
  'BACK', 'HOME', 'ENTER', 'APP_SWITCH', 'POWER', 'MENU', 'DEL', 'TAB',
  'ESCAPE', 'DPAD_UP', 'DPAD_DOWN', 'DPAD_LEFT', 'DPAD_RIGHT',
  'VOLUME_UP', 'VOLUME_DOWN', 'CAMERA', 'SEARCH', 'MOVE_HOME', 'MOVE_END',
]);

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh');
const DATA_DIR = process.env.PHONE_REMOTE_DATA_DIR || join(DSH_HOME, 'dsh-phone-remote');
const STATE_FILE = join(DATA_DIR, 'state.json');

/** Lê o interruptor do disco; na ausência do arquivo, começa ligado. */
function readEnabled() {
  try {
    const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    return state.enabled !== false;
  } catch {
    return true;
  }
}

/** Grava o interruptor; falha de escrita não derruba o plugin. */
function writeEnabled(next) {
  enabled = next;
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(STATE_FILE, `${JSON.stringify({ enabled: next }, null, 2)}\n`);
  } catch {
    /* o estado em memória continua valendo */
  }
}

let enabled = readEnabled();

let cached = { serial: '', at: 0 };

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function fail(res, status, code, message) {
  return send(res, status, { error: { code, message } });
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('corpo grande demais');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('JSON inválido');
  }
}

function integer(value, label, min, max) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${label} inválido`);
  }
  return number;
}

async function listDevices() {
  const { stdout } = await execFileAsync(ADB, ['devices'], {
    encoding: 'utf8',
    timeout: 8000,
  });
  return stdout
    .split('\n')
    .map((line) => {
      const match = line.match(/^(\S+)\s+device\b/);
      return match ? match[1] : null;
    })
    .filter(Boolean);
}

async function getSerial() {
  if (ENV_SERIAL !== '') return ENV_SERIAL;
  if (cached.serial !== '' && Date.now() - cached.at < 30000) return cached.serial;
  const devices = await listDevices();
  if (devices.length === 0) throw new Error('nenhum dispositivo adb conectado');
  cached = { serial: devices[0], at: Date.now() };
  return devices[0];
}

async function runAdb(serial, args, encoding = 'utf8') {
  const { stdout } = await execFileAsync(ADB, ['-s', serial, ...args], {
    encoding,
    timeout: 20000,
    maxBuffer: 32 * 1024 * 1024,
  });
  return stdout;
}

async function readStatus(serial) {
  const [sizeText, model, android] = await Promise.all([
    runAdb(serial, ['shell', 'wm', 'size']),
    runAdb(serial, ['shell', 'getprop', 'ro.product.model']),
    runAdb(serial, ['shell', 'getprop', 'ro.build.version.release']),
  ]);
  const lines = String(sizeText).trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const match = last.match(/(\d+)x(\d+)/);
  return {
    serial,
    model: String(model).trim(),
    android: String(android).trim(),
    width: match ? Number(match[1]) : 1080,
    height: match ? Number(match[2]) : 2400,
  };
}

function shellSingleQuote(value) {
  const escaped = String(value).replace(/'/g, "'\\''");
  return `'${escaped}'`;
}

/**
 * Monta o handler HTTP.
 * @param {object} deps
 * @param {object} [deps.logger]
 */
export function createRoutes(deps = {}) {
  const logger = deps.logger ?? console;
  const stream = createStreamManager({ adb: ADB, logger });

  const handler = async function handler(req, res) {
    try {
      let url;
      try {
        url = new URL(req.url ?? '/', 'http://localhost');
      } catch {
        return fail(res, 400, 'bad-request', 'endereço inválido');
      }
      if (!url.pathname.startsWith(PREFIX)) {
        return fail(res, 404, 'not-found', 'rota desconhecida');
      }
      const path = url.pathname.slice(PREFIX.length) || '/';

      if (path === '/state') {
        if (req.method === 'GET') {
          return send(res, 200, { ok: true, enabled });
        }
        if (req.method === 'POST') {
          const body = await readJson(req);
          if (typeof body.enabled !== 'boolean') {
            return fail(res, 400, 'bad-state', 'enabled precisa ser booleano');
          }
          writeEnabled(body.enabled);
          if (!body.enabled) stream.stopAll();
          return send(res, 200, { ok: true, enabled });
        }
        res.setHeader('Allow', 'GET, POST');
        return fail(res, 405, 'method-not-allowed', 'use GET or POST');
      }

      if (!enabled) {
        if (path === '/status') {
          return send(res, 200, {
            ok: true,
            enabled: false,
            serial: '',
            model: '',
            android: '',
            width: 0,
            height: 0,
          });
        }
        return fail(res, 423, 'disabled', 'acesso remoto desligado');
      }

      const serial = await getSerial();

      if (path === '/status') {
        if (req.method !== 'GET') {
          res.setHeader('Allow', 'GET');
          return fail(res, 405, 'method-not-allowed', 'use GET');
        }
        return send(res, 200, { ok: true, enabled: true, ...(await readStatus(serial)) });
      }

      if (path === '/shot') {
        if (req.method !== 'GET') {
          res.setHeader('Allow', 'GET');
          return fail(res, 405, 'method-not-allowed', 'use GET');
        }
        const png = await runAdb(serial, ['exec-out', 'screencap', '-p'], 'buffer');
        if (!png || png.length === 0) {
          return fail(res, 503, 'secure', 'a tela atual bloqueia captura');
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Length', String(png.length));
        res.end(png);
        return undefined;
      }

      if (path === '/stream') {
        if (req.method !== 'GET') {
          res.setHeader('Allow', 'GET');
          return fail(res, 405, 'method-not-allowed', 'use GET');
        }
        if (!stream.join(serial, req, res) && !res.headersSent) {
          return fail(res, 503, 'unavailable', 'fluxo de vídeo indisponível');
        }
        return undefined;
      }

      if (path === '/tap' || path === '/swipe' || path === '/text' || path === '/key') {
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST');
          return fail(res, 405, 'method-not-allowed', 'use POST');
        }
        const body = await readJson(req);

        if (path === '/tap') {
          const x = integer(body.x, 'x', 0, 10000);
          const y = integer(body.y, 'y', 0, 10000);
          await runAdb(serial, ['shell', 'input', 'tap', String(x), String(y)]);
          return send(res, 200, { ok: true });
        }

        if (path === '/swipe') {
          const x1 = integer(body.x1, 'x1', 0, 10000);
          const y1 = integer(body.y1, 'y1', 0, 10000);
          const x2 = integer(body.x2, 'x2', 0, 10000);
          const y2 = integer(body.y2, 'y2', 0, 10000);
          const ms = integer(body.ms ?? 250, 'ms', 50, 5000);
          await runAdb(serial, [
            'shell', 'input', 'swipe',
            String(x1), String(y1), String(x2), String(y2), String(ms),
          ]);
          return send(res, 200, { ok: true });
        }

        if (path === '/text') {
          const text = typeof body.text === 'string' ? body.text : '';
          if (text.length === 0 || text.length > MAX_TEXT) {
            return fail(res, 400, 'bad-text', 'texto vazio ou grande demais');
          }
          const payload = text.replace(/ /g, '%s');
          await runAdb(serial, ['shell', 'input', 'text', shellSingleQuote(payload)]);
          return send(res, 200, { ok: true });
        }

        if (path === '/key') {
          const key = String(body.key ?? '').toUpperCase().replace(/^KEYCODE_/, '');
          if (!KEYS.has(key)) {
            return fail(res, 400, 'bad-key', 'tecla não suportada');
          }
          await runAdb(serial, ['shell', 'input', 'keyevent', `KEYCODE_${key}`]);
          return send(res, 200, { ok: true });
        }
      }

      return fail(res, 404, 'not-found', 'rota desconhecida');
    } catch (error) {
      logger.warn?.(`phone-remote: ${error?.message ?? error}`);
      return fail(res, 500, 'internal', error?.message ?? 'falha interna');
    }
  };
  handler.close = () => stream.dispose();
  return handler;
}

/**
 * Monta as rotas do painel.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const handler = createRoutes({ logger: ctx.logger?.('phone-remote') ?? console });
  ctx.effect(() => {
    const dispose = ctx.webServer.register({ kind: 'prefix', path: PREFIX, handler });
    return () => {
      handler.close?.();
      if (typeof dispose === 'function') dispose();
    };
  }, 'phone-remote: rotas');
}
