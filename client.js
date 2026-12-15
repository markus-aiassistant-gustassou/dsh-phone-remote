/**
 * Painel Celular: espelha a tela do Moto G52 e manda toques por ADB.
 *
 * A imagem é carregada em um Image() de pré-carga e desenhada num canvas; o
 * último quadro fica visível enquanto o próximo carrega, para o toque não
 * cair num elemento vazio.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-phone-remote',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'phone-remote';
    const PANEL_ID = 'phone-remote';
    const PREFIX = 'phone-remote';

    const en = {
      panel: 'Phone',
      title: 'Moto G52',
      connected: 'Connected',
      disconnect: 'Device not connected',
      back: 'Back',
      home: 'Home',
      enter: 'Enter',
      refresh: 'Refresh',
      send: 'Send text',
      typeHere: 'Type here and send to the phone',
      secure: 'This screen blocks capture',
      tapSent: 'Tap sent',
      remoteAccess: 'Remote access',
      remoteOff: 'Remote access is off',
      enableToView: 'Turn on remote access to view and control the device.',
      error: 'Error',
    };

    const ptBR = {
      panel: 'Celular',
      title: 'Moto G52',
      connected: 'Conectado',
      disconnect: 'Aparelho sem conexão',
      back: 'Voltar',
      home: 'Início',
      enter: 'Enter',
      refresh: 'Atualizar',
      send: 'Enviar texto',
      typeHere: 'Digite aqui e envie para o celular',
      secure: 'Esta tela bloqueia captura',
      tapSent: 'Toque enviado',
      remoteAccess: 'Acesso remoto',
      remoteOff: 'Acesso remoto desligado',
      enableToView: 'Ligue o acesso remoto para ver e controlar o aparelho.',
      error: 'Erro',
    };

    function endpoint(path) {
      return new URL(`${PREFIX}${path}`, document.baseURI).toString();
    }

    async function post(path, body) {
      const response = await fetch(endpoint(path), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        payload = undefined;
      }
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? `HTTP ${response.status}`);
      }
      return payload;
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function PhoneIcon(props) {
      return h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: 22,
          height: 22,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          ...props,
        },
        h('rect', { x: 6, y: 2, width: 12, height: 20, rx: 2.5 }),
        h('path', { d: 'M9 18h6' }),
      );
    }

    function RemotePanel(props) {
      const t = props.t;
      const canvasRef = React.useRef(null);
      const videoRef = React.useRef(null);
      const reloadRef = React.useRef(null);
      const drag = React.useRef(null);
      const size = React.useRef({ w: 1080, h: 2400 });
      const [status, setStatus] = React.useState(null);
      const [error, setError] = React.useState(null);
      const [last, setLast] = React.useState(null);
      const [text, setText] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [enabled, setEnabled] = React.useState(null);

      React.useEffect(() => {
        let cancelled = false;
        fetch(endpoint('/state'), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then((response) => response.json().catch(() => undefined))
          .then((data) => {
            if (!cancelled && data && typeof data.enabled === 'boolean') {
              setEnabled(data.enabled);
            }
          })
          .catch(() => {
            if (!cancelled) setEnabled(true);
          });
        return () => {
          cancelled = true;
        };
      }, []);

      React.useEffect(() => {
        if (enabled !== true) return undefined;
        let cancelled = false;
        let statusTimer = null;

        async function refreshStatus() {
          try {
            const response = await fetch(endpoint('/status'), {
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            });
            const data = await response.json().catch(() => undefined);
            if (!response.ok) throw new Error(data?.error?.message ?? `HTTP ${response.status}`);
            if (cancelled) return;
            setStatus(data);
            size.current = { w: data.width || 1080, h: data.height || 2400 };
          } catch (problem) {
            if (!cancelled) setError(problem?.message ?? String(problem));
          }
        }

        let currentAttempt = null;
        let reconnectTimer = null;
        let shotTimer = null;
        let usingScreenshot = false;
        let streamFailures = 0;

        function clearReconnect() {
          if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
          }
        }

        function clearShotTimer() {
          if (shotTimer) {
            clearTimeout(shotTimer);
            shotTimer = null;
          }
        }

        function drawVideoFrame(attempt) {
          if (cancelled || attempt.closed) return;
          const video = attempt.video;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          const context = canvas.getContext('2d');
          if (context) context.drawImage(video, 0, 0, canvas.width, canvas.height);
        }

        function cleanupAttempt(attempt) {
          if (!attempt) return;
          attempt.closed = true;
          if (attempt.timeoutTimer) {
            clearTimeout(attempt.timeoutTimer);
            attempt.timeoutTimer = null;
          }
          try {
            attempt.controller?.abort();
          } catch {
            /* ignore */
          }
          if (attempt.frameCallback !== null && attempt.frameCallback !== undefined) {
            try {
              attempt.video?.cancelVideoFrameCallback?.(attempt.frameCallback);
            } catch {
              /* ignore */
            }
            attempt.frameCallback = null;
          }
          if (attempt.rafId !== null && attempt.rafId !== undefined) {
            cancelAnimationFrame(attempt.rafId);
            attempt.rafId = null;
          }
          if (attempt.sourceBuffer && attempt.onUpdateEnd) {
            try {
              attempt.sourceBuffer.removeEventListener('updateend', attempt.onUpdateEnd);
            } catch {
              /* ignore */
            }
          }
          if (attempt.sourceBuffer && attempt.onSourceError) {
            try {
              attempt.sourceBuffer.removeEventListener('error', attempt.onSourceError);
            } catch {
              /* ignore */
            }
          }
          attempt.sourceBuffer = null;
          if (attempt.mediaSource) {
            try {
              if (attempt.mediaSource.readyState === 'open') attempt.mediaSource.endOfStream();
            } catch {
              /* o SourceBuffer pode estar atualizando */
            }
            attempt.mediaSource = null;
          }
          if (attempt.url) {
            try {
              URL.revokeObjectURL(attempt.url);
            } catch {
              /* ignore */
            }
            attempt.url = null;
          }
          const video = attempt.video ?? videoRef.current;
          if (video) {
            try {
              video.pause();
              video.removeAttribute('src');
              video.load();
            } catch {
              /* ignore */
            }
          }
          attempt.queue.length = 0;
          if (currentAttempt === attempt) currentAttempt = null;
        }

        function failAttempt(attempt, message) {
          if (attempt.closed || cancelled) return;
          cleanupAttempt(attempt);
          scheduleStreamRetry(message);
        }

        function armAttemptTimeout(attempt, ms, message) {
          if (attempt.timeoutTimer) clearTimeout(attempt.timeoutTimer);
          attempt.timeoutTimer = setTimeout(() => {
            attempt.timeoutTimer = null;
            if (!attempt.closed) failAttempt(attempt, message);
          }, ms);
        }

        function pump(attempt) {
          if (attempt.closed || attempt.appending || !attempt.sourceBuffer) return;
          if (attempt.sourceBuffer.updating) return;
          const chunk = attempt.queue.shift();
          if (!chunk) return;
          attempt.appending = true;
          try {
            const body = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength);
            attempt.sourceBuffer.appendBuffer(body);
          } catch (problem) {
            attempt.appending = false;
            failAttempt(attempt, problem?.message ?? String(problem));
          }
        }

        function snapToLive(attempt) {
          const video = attempt.video;
          if (!video || attempt.closed) return;
          try {
            const buffered = video.buffered;
            if (buffered.length > 0) {
              const index = buffered.length - 1;
              const start = buffered.start(index);
              const end = buffered.end(index);
              if (video.paused) {
                const played = video.play();
                if (played && typeof played.catch === 'function') played.catch(() => {});
              }
              // Reposiciona só quando a reprodução ficou bem atrasada. Procurar
              // o fim do buffer a cada fragmento cancela o seek anterior e
              // congela a imagem justamente durante animações.
              if (
                video.currentTime < start ||
                video.currentTime > end ||
                end - video.currentTime > 0.35
              ) {
                video.currentTime = Math.max(start, end - 0.02);
              }
              const first = buffered.start(0);
              if (
                attempt.sourceBuffer &&
                !attempt.sourceBuffer.updating &&
                first < video.currentTime - 10
              ) {
                attempt.sourceBuffer.remove(first, Math.max(first + 0.1, video.currentTime - 5));
              }
            }
          } catch {
            /* o buffer pode fechar no meio da atualização */
          }
        }

        function handleUpdateEnd(attempt) {
          if (attempt.closed) return;
          attempt.appending = false;
          snapToLive(attempt);
          pump(attempt);
        }

        function handleFramePresented(attempt) {
          if (attempt.closed || cancelled) return;
          drawVideoFrame(attempt);
          const video = attempt.video;
          if (video) attempt.lastTime = video.currentTime;
          markFirstFrame(attempt);
          if (video && typeof video.requestVideoFrameCallback === 'function') {
            attempt.frameCallback = video.requestVideoFrameCallback(() =>
              handleFramePresented(attempt),
            );
          }
        }

        function markFirstFrame(attempt) {
          if (attempt.firstFrameSeen) return;
          attempt.firstFrameSeen = true;
          streamFailures = 0;
          if (attempt.timeoutTimer) {
            clearTimeout(attempt.timeoutTimer);
            attempt.timeoutTimer = null;
          }
          setError(null);
        }

        function startDrawing(attempt) {
          const video = attempt.video;
          if (!video) return;
          if (typeof video.requestVideoFrameCallback === 'function') {
            attempt.frameCallback = video.requestVideoFrameCallback(() =>
              handleFramePresented(attempt),
            );
          }
          const poll = () => {
            if (attempt.closed || cancelled) return;
            if (
              video.readyState >= 2 &&
              video.videoWidth > 0 &&
              video.currentTime !== attempt.lastTime
            ) {
              attempt.lastTime = video.currentTime;
              drawVideoFrame(attempt);
              markFirstFrame(attempt);
            }
            attempt.rafId = requestAnimationFrame(poll);
          };
          attempt.rafId = requestAnimationFrame(poll);
        }

        function enqueueAppend(attempt, data) {
          if (attempt.closed) return;
          attempt.queue.push(data);
          pump(attempt);
        }

        async function setupMediaSource(attempt, meta) {
          const video = attempt.video;
          if (!video) throw new Error('elemento de vídeo ausente');
          if (!window.MediaSource || !window.MediaSource.isTypeSupported(meta.mime)) {
            throw new Error('vídeo não suportado neste navegador');
          }
          video.muted = true;
          const mediaSource = new MediaSource();
          attempt.mediaSource = mediaSource;
          const url = URL.createObjectURL(mediaSource);
          attempt.url = url;
          video.src = url;
          await new Promise((resolve, reject) => {
            const onOpen = () => {
              mediaSource.removeEventListener('sourceopen', onOpen);
              attempt.controller.signal.removeEventListener('abort', onAbort);
              try {
                mediaSource.duration = Infinity;
              } catch {
                /* tentativa seguinte trata o erro */
              }
              resolve();
            };
            const onAbort = () => {
              mediaSource.removeEventListener('sourceopen', onOpen);
              attempt.controller.signal.removeEventListener('abort', onAbort);
              reject(new Error('cancelado'));
            };
            mediaSource.addEventListener('sourceopen', onOpen, { once: true });
            if (attempt.controller.signal.aborted) onAbort();
            else attempt.controller.signal.addEventListener('abort', onAbort, { once: true });
          });
          if (attempt.closed || cancelled) return;
          const sourceBuffer = mediaSource.addSourceBuffer(meta.mime);
          attempt.sourceBuffer = sourceBuffer;
          attempt.onUpdateEnd = () => handleUpdateEnd(attempt);
          sourceBuffer.addEventListener('updateend', attempt.onUpdateEnd);
          attempt.onSourceError = () => failAttempt(attempt, new Error('falha ao decodificar o vídeo'));
          sourceBuffer.addEventListener('error', attempt.onSourceError);
          startDrawing(attempt);
          let initBytes;
          try {
            const binary = atob(meta.init);
            initBytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i += 1) initBytes[i] = binary.charCodeAt(i);
          } catch {
            throw new Error('segmento inicial inválido');
          }
          enqueueAppend(attempt, initBytes);
          const played = video.play();
          if (played && typeof played.catch === 'function') played.catch(() => {});
        }

        function startStreamAttempt() {
          cleanupAttempt(currentAttempt);
          currentAttempt = null;
          usingScreenshot = false;
          const attempt = {
            closed: false,
            controller: new AbortController(),
            video: videoRef.current,
            mediaSource: null,
            sourceBuffer: null,
            onUpdateEnd: null,
            onSourceError: null,
            url: null,
            queue: [],
            appending: false,
            frameCallback: null,
            rafId: null,
            timeoutTimer: null,
            firstFrameSeen: false,
            lastTime: -1,
          };
          currentAttempt = attempt;
          reloadRef.current = () => restartMirror();
          attempt.controller.signal.addEventListener('abort', () => {
            attempt.closed = true;
          });
          armAttemptTimeout(attempt, 4000, 'sem resposta do fluxo');

          (async () => {
            let reader = null;
            try {
              const response = await fetch(endpoint('/stream'), {
                method: 'GET',
                credentials: 'same-origin',
                headers: { accept: 'application/octet-stream' },
                signal: attempt.controller.signal,
              });
              if (!response.ok || !response.body) {
                let message = `HTTP ${response.status}`;
                try {
                  const info = await response.json();
                  message = info?.error?.message ?? message;
                } catch {
                  /* corpo não JSON */
                }
                throw new Error(message);
              }
              reader = response.body.getReader();
              let pending = new Uint8Array(0);
              const nextMessage = async () => {
                for (;;) {
                  if (pending.length >= 4) {
                    const length = new DataView(
                      pending.buffer,
                      pending.byteOffset,
                      4,
                    ).getUint32(0, false);
                    if (pending.length >= 4 + length) {
                      const message = pending.slice(4, 4 + length);
                      pending = pending.slice(4 + length);
                      return message;
                    }
                  }
                  const { value, done } = await reader.read();
                  if (done || attempt.closed) return null;
                  if (!value || value.length === 0) continue;
                  const merged = new Uint8Array(pending.length + value.length);
                  merged.set(pending);
                  merged.set(value, pending.length);
                  pending = merged;
                }
              };
              const header = await nextMessage();
              if (attempt.closed || cancelled) return;
              if (!header) throw new Error('fluxo encerrado antes do cabeçalho');
              if (attempt.timeoutTimer) {
                clearTimeout(attempt.timeoutTimer);
                attempt.timeoutTimer = null;
              }
              const meta = JSON.parse(new TextDecoder().decode(header));
              if (!meta || typeof meta.mime !== 'string' || typeof meta.init !== 'string') {
                throw new Error('cabeçalho do fluxo inválido');
              }
              await setupMediaSource(attempt, meta);
              if (attempt.closed || cancelled) return;
              armAttemptTimeout(attempt, 5000, 'sem primeiro quadro de vídeo');
              while (!attempt.closed && !cancelled) {
                const fragment = await nextMessage();
                if (attempt.closed || cancelled) return;
                if (!fragment) throw new Error('conexão de vídeo encerrada');
                enqueueAppend(attempt, fragment);
              }
            } catch (problem) {
              if (attempt.closed || cancelled) return;
              cleanupAttempt(attempt);
              scheduleStreamRetry(problem?.message ?? String(problem));
            } finally {
              try {
                reader?.releaseLock?.();
              } catch {
                /* ignore */
              }
            }
          })();
        }

        function scheduleStreamRetry() {
          if (cancelled) return;
          streamFailures += 1;
          if (streamFailures >= 3) {
            startScreenshot();
            return;
          }
          clearReconnect();
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            if (!cancelled && !usingScreenshot) startStreamAttempt();
          }, streamFailures * 1000);
        }

        function startScreenshot() {
          cleanupAttempt(currentAttempt);
          currentAttempt = null;
          clearReconnect();
          usingScreenshot = true;
          streamFailures = 0;
          clearShotTimer();
          let shotToken = 0;

          function scheduleNext(delay) {
            clearShotTimer();
            if (cancelled || !usingScreenshot) return;
            shotTimer = setTimeout(() => {
              shotTimer = null;
              loadFrame();
            }, delay);
          }

          function loadFrame() {
            if (cancelled || !usingScreenshot) return;
            const token = ++shotToken;
            const url = `${endpoint('/shot')}?t=${Date.now()}`;
            const image = new Image();
            image.decoding = 'async';
            image.onload = () => {
              if (cancelled || !usingScreenshot || token !== shotToken) return;
              const canvas = canvasRef.current;
              if (canvas && image.naturalWidth > 0 && image.naturalHeight > 0) {
                if (
                  canvas.width !== image.naturalWidth ||
                  canvas.height !== image.naturalHeight
                ) {
                  canvas.width = image.naturalWidth;
                  canvas.height = image.naturalHeight;
                }
                size.current = { w: image.naturalWidth, h: image.naturalHeight };
                const context = canvas.getContext('2d');
                if (context) context.drawImage(image, 0, 0, canvas.width, canvas.height);
                setError(null);
              }
              scheduleNext(50);
            };
            image.onerror = () => {
              if (cancelled || !usingScreenshot || token !== shotToken) return;
              setError(t('secure'));
              scheduleNext(200);
            };
            image.src = url;
          }

          reloadRef.current = () => {
            if (cancelled || !usingScreenshot) return;
            shotToken += 1;
            clearShotTimer();
            loadFrame();
          };
          loadFrame();
        }

        function restartMirror() {
          if (cancelled) return;
          clearReconnect();
          clearShotTimer();
          usingScreenshot = false;
          streamFailures = 0;
          cleanupAttempt(currentAttempt);
          currentAttempt = null;
          startStreamAttempt();
        }

        const canStream =
          typeof window !== 'undefined' &&
          typeof window.MediaSource !== 'undefined' &&
          typeof window.ReadableStream !== 'undefined' &&
          typeof TextDecoder !== 'undefined';

        refreshStatus();
        statusTimer = setInterval(refreshStatus, 5000);
        if (canStream) {
          reloadRef.current = () => restartMirror();
          startStreamAttempt();
        } else {
          startScreenshot();
        }

        return () => {
          cancelled = true;
          clearInterval(statusTimer);
          clearReconnect();
          clearShotTimer();
          usingScreenshot = false;
          cleanupAttempt(currentAttempt);
          currentAttempt = null;
          reloadRef.current = null;
        };
      }, [enabled]);

      function pointFromEvent(event) {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        const x = Math.round(((event.clientX - rect.left) * size.current.w) / rect.width);
        const y = Math.round(((event.clientY - rect.top) * size.current.h) / rect.height);
        return {
          x: clamp(x, 0, size.current.w - 1),
          y: clamp(y, 0, size.current.h - 1),
        };
      }

      async function run(action) {
        setBusy(true);
        setError(null);
        try {
          await action();
        } catch (problem) {
          setError(problem?.message ?? String(problem));
        } finally {
          setBusy(false);
        }
      }

      async function toggle(next) {
        setBusy(true);
        setError(null);
        try {
          const data = await post('/state', { enabled: next });
          setEnabled(data.enabled !== false);
          if (!data.enabled) setLast(null);
        } catch (problem) {
          setError(problem?.message ?? String(problem));
        } finally {
          setBusy(false);
        }
      }

      function onPointerDown(event) {
        if (event.button !== undefined && event.button !== 0) return;
        const start = pointFromEvent(event);
        if (!start) return;
        drag.current = { start, pointerId: event.pointerId };
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
      }

      function onPointerUp(event) {
        const current = drag.current;
        drag.current = null;
        if (!current) return;
        const end = pointFromEvent(event);
        if (!end) return;
        const dx = end.x - current.start.x;
        const dy = end.y - current.start.y;
        if (Math.abs(dx) > 30 || Math.abs(dy) > 30) {
          void run(() =>
            post('/swipe', {
              x1: current.start.x,
              y1: current.start.y,
              x2: end.x,
              y2: end.y,
              ms: 250,
            }),
          );
        } else {
          void run(async () => {
            await post('/tap', { x: end.x, y: end.y });
            setLast(`${end.x}, ${end.y}`);
          });
        }
      }

      function onPointerCancel() {
        drag.current = null;
      }

      function submitText() {
        const value = text.trim();
        if (value === '') return;
        void run(async () => {
          await post('/text', { text });
          setText('');
        });
      }

      const connected = enabled === true && status !== null && status.ok !== false;

      return h(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            height: '100%',
            padding: 16,
            boxSizing: 'border-box',
            overflow: 'auto',
            background: 'var(--dsw-alias-bg-base, #111)',
            color: 'var(--dsw-alias-label-primary, #eee)',
          },
        },
        h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            },
          },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h(PhoneIcon),
            h('strong', { style: { fontSize: 16 } }, t('title')),
            h(
              'span',
              {
                style: {
                  fontSize: 12,
                  color:
                    enabled === true && connected
                      ? 'var(--dsw-alias-label-secondary, #aaa)'
                      : 'var(--dsw-alias-label-tertiary, #888)',
                },
              },
              enabled === false
                ? t('remoteOff')
                : connected
                  ? `${t('connected')} · ${status.model ?? ''} ${status.width ?? ''}x${status.height ?? ''}`
                  : t('disconnect'),
            ),
            h(
              'label',
              {
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  cursor: 'pointer',
                  color: 'var(--dsw-alias-label-secondary, #aaa)',
                },
              },
              h('input', {
                type: 'checkbox',
                checked: enabled === true,
                disabled: busy || enabled === null,
                onChange: (event) => void toggle(event.target.checked),
              }),
              t('remoteAccess'),
            ),
            last !== null
              ? h(
                  'span',
                  {
                    style: {
                      fontSize: 11,
                      color: 'var(--dsw-alias-label-tertiary, #888)',
                    },
                  },
                  `${t('tapSent')}: ${last}`,
                )
              : null,
          ),
          h(
            'div',
            { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            h(
              'button',
              {
                type: 'button',
                disabled: busy || enabled !== true,
                onClick: () => reloadRef.current?.(),
                style: buttonStyle,
              },
              t('refresh'),
            ),
            h(
              'button',
              {
                type: 'button',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'BACK' })),
                style: buttonStyle,
              },
              t('back'),
            ),
            h(
              'button',
              {
                type: 'button',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'HOME' })),
                style: buttonStyle,
              },
              t('home'),
            ),
            h(
              'button',
              {
                type: 'button',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'ENTER' })),
                style: buttonStyle,
              },
              t('enter'),
            ),
          ),
        ),
        error !== null
          ? h(
              'div',
              {
                role: 'status',
                style: {
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--dsw-alias-state-error-primary, #e66)',
                  color: 'var(--dsw-alias-state-error-primary, #e66)',
                  fontSize: 12,
                },
              },
              `${t('error')}: ${error}`,
            )
          : null,
        enabled === true
          ? h(
              'div',
              {
                style: {
                  display: 'flex',
                  justifyContent: 'center',
                  position: 'relative',
                  border: '1px solid var(--dsw-alias-border-l1, #333)',
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#000',
                },
              },
              h('canvas', {
                ref: canvasRef,
                width: 1080,
                height: 2400,
                onPointerDown,
                onPointerUp,
                onPointerCancel,
                style: {
                  width: 'auto',
                  height: 'auto',
                  maxWidth: '100%',
                  maxHeight: 'calc(100dvh - 190px)',
                  display: 'block',
                  touchAction: 'none',
                  userSelect: 'none',
                  cursor: 'crosshair',
                },
              }),
              h('video', {
                ref: videoRef,
                muted: true,
                playsInline: true,
                autoPlay: true,
                preload: 'auto',
                tabIndex: -1,
                'aria-hidden': true,
                style: {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0,
                  pointerEvents: 'none',
                },
              }),
            )
          : h(
              'div',
              {
                style: {
                  padding: 40,
                  textAlign: 'center',
                  border: '1px dashed var(--dsw-alias-border-l1, #333)',
                  borderRadius: 12,
                  color: 'var(--dsw-alias-label-secondary, #aaa)',
                },
              },
              h('div', { style: { fontSize: 14, marginBottom: 8 } }, t('remoteOff')),
              h('div', { style: { fontSize: 12 } }, t('enableToView')),
            ),
        h(
          'div',
          { style: { display: 'flex', gap: 8, alignItems: 'center' } },
          h('input', {
            value: text,
            disabled: enabled !== true,
            onChange: (event) => setText(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter') submitText();
            },
            placeholder: t('typeHere'),
            style: {
              flex: 1,
              minWidth: 0,
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--dsw-alias-border-l1, #333)',
              background: 'var(--dsw-alias-bg-layer-1, #1b1b1b)',
              color: 'var(--dsw-alias-label-primary, #eee)',
              fontSize: 13,
            },
          }),
          h(
            'button',
            {
              type: 'button',
              disabled: busy || enabled !== true || text.trim() === '',
              onClick: submitText,
              style: buttonStyle,
            },
            t('send'),
          ),
        ),
      );
    }

    const buttonStyle = {
      padding: '7px 11px',
      borderRadius: 8,
      border: '1px solid var(--dsw-alias-border-l1, #333)',
      background: 'var(--dsw-alias-bg-layer-1, #1b1b1b)',
      color: 'var(--dsw-alias-label-primary, #eee)',
      cursor: 'pointer',
      fontSize: 12,
    };

    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(
        () => ctx.locale.register(NS, { en, 'pt-BR': ptBR }),
        'phone-remote: dicionários',
      );
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 27,
            locale: NS,
            label: () => t('panel'),
          },
          PhoneIcon,
        ),
      );
      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ t }),
          },
          RemotePanel,
        ),
      );
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
