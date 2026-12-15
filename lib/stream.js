/**
 * Gerenciador do fluxo ao vivo do painel Celular.
 *
 * Mantém no máximo um processo screenrecord por aparelho, compartilhado pelos
 * assinantes HTTP de /phone-remote/stream. O parâmetro --time-limit do
 * screenrecord é renovado automaticamente e o muxer continua o mesmo, com um
 * novo quadro-chave a cada renovação.
 *
 * @module @local/dsh-phone-remote/lib/stream
 */

import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { H264StreamParser } from './h264.js';
import { FragmentedMp4 } from './fmp4.js';

export const VIDEO_OPTIONS = Object.freeze({
  width: 720,
  height: 1600,
  bitrate: 2500000,
  timeLimit: 180,
});

const QUIET_MS = 120;
const BATCH_MS = 50;
const BATCH_SAMPLES = 4;
const MAX_GOP_BYTES = 4 * 1024 * 1024;
const MAX_PENDING_BYTES = 2 * 1024 * 1024;
const GRACE_MS = 2000;

class StreamSession {
  constructor({ manager, serial, adb, logger, video, quietMs, batchMs }) {
    this.manager = manager;
    this.serial = serial;
    this.adb = adb;
    this.logger = logger;
    this.video = video;
    this.quietMs = quietMs;
    this.batchMs = batchMs;
    this.alive = true;
    this.subscribers = new Set();
    this.child = null;
    this.childStartedAt = 0;
    this.timelineStart = performance.now();
    this.desyncScheduled = false;
    this.quietTimer = null;
    this.batchTimer = null;
    this.restartTimer = null;
    this.graceTimer = null;
    this.batch = [];
    this.failures = 0;
    this.muxer = null;
    this.configKey = '';
    this.initMessage = null;
    this.gopFragments = [];
    this.gopBytes = 0;
    this.gopReady = false;
    this.parser = new H264StreamParser({
      onConfig: (config) => this.handleConfig(config),
      onAccessUnit: (unit) => this.handleAccessUnit(unit),
      onDesync: () => this.handleDesync(),
    });
  }

  join(res) {
    if (!this.alive) return false;
    const sub = { res, closed: false, initialized: false, onClose: null };
    sub.onClose = () => this.leave(sub);
    res.once('close', sub.onClose);
    res.once('error', sub.onClose);
    this.subscribers.add(sub);
    this.clearGrace();

    if (this.initMessage) {
      if (this.gopReady && this.gopFragments.length > 0 && this.gopBytes <= MAX_GOP_BYTES) {
        if (!this.sendPayload(sub, this.initMessage)) return true;
        sub.initialized = true;
        for (const fragment of this.gopFragments) {
          if (sub.closed || !this.alive) break;
          this.writeFramed(sub, this.frame(fragment));
        }
      } else {
        if (!this.sendPayload(sub, this.initMessage)) return true;
        sub.initialized = true;
        this.restartChildForNewViewer();
        return true;
      }
    }

    if (!this.child && !this.restartTimer) this.startChild();
    return true;
  }

  sendPayload(sub, payload) {
    if (sub.closed) return false;
    return this.writeFramed(sub, this.frame(payload));
  }

  frame(payload) {
    const out = Buffer.allocUnsafe(4 + payload.length);
    out.writeUInt32BE(payload.length, 0);
    payload.copy(out, 4);
    return out;
  }

  writeFramed(sub, framed) {
    if (sub.closed || sub.res.writableEnded || sub.res.destroyed) {
      this.leave(sub);
      return false;
    }
    if (sub.res.writableLength > MAX_PENDING_BYTES) {
      this.logger.warn?.('phone-remote: assinante lento, encerrando o fluxo');
      this.closeSubscriber(sub);
      return false;
    }
    try {
      sub.res.write(framed);
    } catch {
      this.closeSubscriber(sub);
      return false;
    }
    return true;
  }

  broadcast(payload) {
    let framed = null;
    for (const sub of [...this.subscribers]) {
      if (!sub.initialized) continue;
      if (!framed) framed = this.frame(payload);
      this.writeFramed(sub, framed);
    }
  }

  closeSubscriber(sub) {
    const res = sub.res;
    this.leave(sub);
    try {
      if (!res.destroyed) res.destroy();
    } catch {
      /* já fechado */
    }
  }

  leave(sub) {
    if (sub.closed) return;
    sub.closed = true;
    this.subscribers.delete(sub);
    try {
      sub.res.removeListener('close', sub.onClose);
      sub.res.removeListener('error', sub.onClose);
    } catch {
      /* já fechado */
    }
    try {
      if (!sub.res.writableEnded) sub.res.end();
    } catch {
      /* já fechado */
    }
    if (this.alive && this.subscribers.size === 0) this.scheduleGrace();
  }

  clearGrace() {
    if (this.graceTimer) {
      clearTimeout(this.graceTimer);
      this.graceTimer = null;
    }
  }

  scheduleGrace() {
    this.clearGrace();
    this.graceTimer = setTimeout(() => {
      this.graceTimer = null;
      if (this.alive && this.subscribers.size === 0) this.finish();
    }, GRACE_MS);
  }

  clearQuietTimer() {
    if (this.quietTimer) {
      clearTimeout(this.quietTimer);
      this.quietTimer = null;
    }
  }

  clearBatchTimer() {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
  }

  clearRestartTimer() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
  }

  discardPending() {
    this.clearQuietTimer();
    this.clearBatchTimer();
    this.batch = [];
    this.parser.reset();
  }

  startChild() {
    if (!this.alive || this.child) return;
    this.clearRestartTimer();
    this.discardPending();

    const args = [
      '-s', this.serial,
      'exec-out', 'screenrecord',
      '--output-format=h264',
      '--size', `${this.video.width}x${this.video.height}`,
      '--bit-rate', String(this.video.bitrate),
      '--time-limit', String(this.video.timeLimit),
      '-',
    ];

    let child;
    try {
      child = spawn(this.adb, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      this.onSpawnFailure(error);
      return;
    }
    this.child = child;
    this.childStartedAt = performance.now();
    let stderr = '';
    child.stderr?.on('data', (data) => {
      if (this.child === child) stderr = (stderr + data.toString()).slice(-1000);
    });
    child.stdout?.on('data', (data) => {
      if (this.child === child) this.onData(data);
    });
    let failed = false;
    child.once('error', (error) => {
      if (failed) return;
      failed = true;
      if (this.child === child) this.logger.warn?.(`phone-remote: screenrecord: ${error?.message ?? error}`);
      this.handleChildClose(child, { code: null, signal: null, error: error?.message ?? String(error), stderr });
    });
    child.once('close', (code, signal) => {
      if (failed) return;
      this.handleChildClose(child, { code, signal, stderr });
    });
  }

  onSpawnFailure(error) {
    this.logger.warn?.(`phone-remote: não iniciou o screenrecord: ${error?.message ?? error}`);
    this.failures += 1;
    if (this.failures >= 5) {
      this.closeAll();
      return;
    }
    this.scheduleRestart(Math.min(2000, 250 * 2 ** (this.failures - 1)));
  }

  handleChildClose(child, info) {
    if (this.child !== child) return;
    this.child = null;
    this.clearQuietTimer();
    if (!this.alive) return;
    this.quietFlush();

    if (this.subscribers.size === 0) {
      this.scheduleGrace();
      return;
    }

    const ran = performance.now() - this.childStartedAt;
    const early = ran < 2000;
    if (early) {
      this.failures += 1;
      if (this.failures >= 5) {
        this.logger.warn?.(
          `phone-remote: screenrecord falhou ${this.failures} vezes (código ${info?.code ?? '?'}, sinal ${info?.signal ?? '?'}): ${info?.stderr || info?.error || ''}`,
        );
        this.closeAll();
        return;
      }
    } else {
      this.failures = 0;
    }
    const delay = early
      ? Math.min(2000, 250 * 2 ** (this.failures - 1))
      : 100;
    this.scheduleRestart(delay);
  }

  scheduleRestart(delay) {
    this.clearRestartTimer();
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      if (!this.alive) return;
      if (this.subscribers.size > 0) this.startChild();
      else this.scheduleGrace();
    }, delay);
  }

  killChild() {
    const child = this.child;
    if (!child) return;
    this.child = null;
    try {
      child.kill('SIGTERM');
    } catch {
      /* já terminou */
    }
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        /* já terminou */
      }
    }, 1000);
    timer.unref?.();
  }

  restartChildForNewViewer() {
    if (!this.alive) return;
    this.clearRestartTimer();
    this.clearGop();
    this.discardPending();
    this.killChild();
    this.startChild();
  }

  handleDesync() {
    if (!this.alive || this.subscribers.size === 0) return;
    if (this.desyncScheduled) return;
    this.desyncScheduled = true;
    // Fora do callback do parser para não destruir o estado enquanto ele processa o chunk.
    setImmediate(() => {
      this.desyncScheduled = false;
      if (!this.alive || this.subscribers.size === 0) return;
      this.logger.warn?.('phone-remote: fluxo H.264 fora de alinhamento, reiniciando a captura');
      this.restartChildForNewViewer();
    });
  }

  onData(chunk) {
    if (!this.alive) return;
    this.clearQuietTimer();
    this.quietTimer = setTimeout(() => {
      this.quietTimer = null;
      this.quietFlush();
    }, this.quietMs);
    this.parser.push(chunk);
  }

  quietFlush() {
    if (!this.alive) return;
    this.parser.flush();
    this.flushBatch();
  }

  clearGop() {
    this.gopFragments = [];
    this.gopBytes = 0;
    this.gopReady = false;
  }

  flushBatch() {
    this.clearBatchTimer();
    if (this.batch.length === 0) return;
    const samples = this.batch;
    this.batch = [];
    if (!this.muxer) return;
    let fragment;
    try {
      fragment = this.muxer.fragment(samples);
    } catch (error) {
      this.logger.warn?.(`phone-remote: falha ao montar fragmento: ${error?.message ?? error}`);
      return;
    }
    if (!fragment) return;
    const payload = Buffer.from(fragment);
    this.broadcast(payload);

    if (!this.gopReady) return;
    this.gopFragments.push(payload);
    this.gopBytes += payload.length;
    if (this.gopBytes > MAX_GOP_BYTES) {
      this.clearGop();
    }
  }

  handleAccessUnit(unit) {
    if (!this.alive || !this.muxer) return;
    if (unit.key) {
      this.flushBatch();
      this.clearGop();
      this.gopReady = true;
    }
    const sample = {
      data: unit.data,
      key: unit.key,
      timestampMs: performance.now() - this.timelineStart,
    };
    this.batch.push(sample);
    if (this.batch.length >= BATCH_SAMPLES) {
      this.flushBatch();
      return;
    }
    if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => {
        this.batchTimer = null;
        this.flushBatch();
      }, this.batchMs);
    }
  }

  buildInitMessage(config) {
    return Buffer.from(JSON.stringify({
      mime: `video/mp4; codecs="${config.codec}"`,
      width: this.video.width,
      height: this.video.height,
      init: Buffer.from(this.muxer.init).toString('base64'),
    }));
  }

  handleConfig(config) {
    if (!this.alive) return;
    const key = `${config.sps.toString('hex')}-${config.pps.toString('hex')}`;
    if (this.configKey && key !== this.configKey) {
      this.configKey = key;
      try {
        this.muxer = new FragmentedMp4({ width: this.video.width, height: this.video.height, config });
      } catch (error) {
        this.logger.warn?.(`phone-remote: configuração H.264 inválida: ${error?.message ?? error}`);
        this.closeAll();
        return;
      }
      this.initMessage = this.buildInitMessage(config);
      this.clearGop();
      for (const sub of [...this.subscribers]) {
        sub.closed = true;
        this.subscribers.delete(sub);
        try {
          sub.res.removeListener('close', sub.onClose);
          sub.res.removeListener('error', sub.onClose);
          if (!sub.res.writableEnded) sub.res.end();
        } catch {
          /* já fechado */
        }
      }
      this.scheduleGrace();
      return;
    }
    if (this.muxer) return;
    this.configKey = key;
    try {
      this.muxer = new FragmentedMp4({ width: this.video.width, height: this.video.height, config });
    } catch (error) {
      this.logger.warn?.(`phone-remote: configuração H.264 inválida: ${error?.message ?? error}`);
      this.closeAll();
      return;
    }
    this.initMessage = this.buildInitMessage(config);
    this.clearGop();
    for (const sub of [...this.subscribers]) {
      if (sub.closed) continue;
      if (this.sendPayload(sub, this.initMessage)) sub.initialized = true;
    }
  }

  closeAll() {
    if (!this.alive) return;
    this.alive = false;
    this.clearQuietTimer();
    this.clearBatchTimer();
    this.clearRestartTimer();
    this.clearGrace();
    this.killChild();
    for (const sub of [...this.subscribers]) {
      sub.closed = true;
      this.subscribers.delete(sub);
      try {
        sub.res.removeListener('close', sub.onClose);
        sub.res.removeListener('error', sub.onClose);
        if (!sub.res.writableEnded) sub.res.end();
      } catch {
        /* já fechado */
      }
    }
    this.manager.remove(this.serial, this);
  }

  finish() {
    this.closeAll();
  }

  stop() {
    this.closeAll();
  }
}

export function createStreamManager(options = {}) {
  const adb = options.adb ?? 'adb';
  const logger = options.logger ?? console;
  const video = { ...VIDEO_OPTIONS, ...(options.video ?? {}) };
  const quietMs = options.quietMs ?? QUIET_MS;
  const batchMs = options.batchMs ?? BATCH_MS;
  const sessions = new Map();
  let disposed = false;

  function join(serial, req, res) {
    if (disposed) {
      return false;
    }
    let session = sessions.get(serial);
    if (!session) {
      session = new StreamSession({
        manager,
        serial,
        adb,
        logger,
        video,
        quietMs,
        batchMs,
      });
      sessions.set(serial, session);
    }
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      // no-transform evita que o middleware de gzip do DSH segure os fragmentos.
      'Cache-Control': 'no-store, no-transform',
      'X-Content-Type-Options': 'nosniff',
    });
    res.flushHeaders?.();
    return session.join(res);
  }

  function remove(serial, session) {
    if (sessions.get(serial) !== session) return;
    sessions.delete(serial);
  }

  function stopAll() {
    for (const session of [...sessions.values()]) session.stop();
    sessions.clear();
  }

  function dispose() {
    disposed = true;
    stopAll();
  }

  const manager = { join, remove, stopAll, dispose };
  return manager;
}
