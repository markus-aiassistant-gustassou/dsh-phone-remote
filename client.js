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
    const {
      Button,
      IconRefreshOutlineRegular,
      IconSendOutlineRegular,
      IconSettingsOutlineRegular,
      Input,
      Switch,
      Tooltip,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client');
    const h = React.createElement;

    const NS = 'phone-remote';
    const PANEL_ID = 'phone-remote';
    const PREFIX = 'phone-remote';
    const PACKAGE_NAME = '@local/dsh-phone-remote';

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
      tapSent: 'Tap sent: {coords}',
      remoteAccess: 'Remote access',
      remoteOff: 'Remote access is off',
      enableToView: 'Turn on remote access to view and control the device.',
      error: 'Error',
      errorWithMessage: 'Error: {message}',
      openSettings: 'Open settings',
      settingsUnavailable: 'Settings are unavailable in this view.',
      settingsTitle: 'Settings',
      settingsDescription: 'Control whether the Phone remote panel can mirror and control the device.',
      remoteAccessHint: 'When off, the panel pauses capture and does not send taps, swipes, text, or keys to the device.',
      loading: 'Loading…',
      retry: 'Try again',
      screenLabel: 'Device screen',
      screenSize: '{width}×{height}',
      deviceWithModel: '{connected} · {model} · {size}',
      deviceWithoutModel: '{connected} · {size}',
      httpError: 'HTTP {status}',
      errVideoElement: 'The video element is missing.',
      errVideoUnsupported: 'Video playback is not supported in this browser.',
      errCancelled: 'The operation was cancelled.',
      errVideoDecode: 'Could not decode the video.',
      errInitSegment: 'The initial video segment is invalid.',
      errNoStreamResponse: 'No response from the video stream.',
      errStreamEndedBeforeHeader: 'The stream ended before sending its header.',
      errStreamHeaderInvalid: 'The stream header is invalid.',
      errNoFirstFrame: 'No video frame arrived.',
      errVideoConnectionClosed: 'The video connection closed.',
      settingsLoadFailed: 'Could not load the remote access setting.',
      settingsSaveFailed: 'Could not save the remote access setting.',
    };

    const pt = {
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
      tapSent: 'Toque enviado: {coords}',
      remoteAccess: 'Acesso remoto',
      remoteOff: 'Acesso remoto desligado',
      enableToView: 'Ligue o acesso remoto para ver e controlar o aparelho.',
      error: 'Erro',
      errorWithMessage: 'Erro: {message}',
      openSettings: 'Abrir configurações',
      settingsUnavailable: 'Não foi possível abrir as configurações nesta tela.',
      settingsTitle: 'Configurações',
      settingsDescription: 'Controle se o painel Celular pode espelhar e controlar o aparelho.',
      remoteAccessHint: 'Quando desligado, o painel pausa a captura e não envia toques, arrastos, texto nem teclas ao aparelho.',
      loading: 'Carregando…',
      retry: 'Tentar novamente',
      screenLabel: 'Tela do aparelho',
      screenSize: '{width}×{height}',
      deviceWithModel: '{connected} · {model} · {size}',
      deviceWithoutModel: '{connected} · {size}',
      httpError: 'HTTP {status}',
      errVideoElement: 'O elemento de vídeo está ausente.',
      errVideoUnsupported: 'Este navegador não suporta a reprodução de vídeo.',
      errCancelled: 'A operação foi cancelada.',
      errVideoDecode: 'Não foi possível decodificar o vídeo.',
      errInitSegment: 'O segmento inicial de vídeo é inválido.',
      errNoStreamResponse: 'Sem resposta do fluxo de vídeo.',
      errStreamEndedBeforeHeader: 'O fluxo terminou antes de enviar o cabeçalho.',
      errStreamHeaderInvalid: 'O cabeçalho do fluxo é inválido.',
      errNoFirstFrame: 'Nenhum quadro de vídeo chegou.',
      errVideoConnectionClosed: 'A conexão de vídeo foi encerrada.',
      settingsLoadFailed: 'Não foi possível carregar a configuração de acesso remoto.',
      settingsSaveFailed: 'Não foi possível salvar a configuração de acesso remoto.',
    };

    const es = {
      panel: 'Teléfono',
      title: 'Moto G52',
      connected: 'Conectado',
      disconnect: 'Dispositivo sin conexión',
      back: 'Atrás',
      home: 'Inicio',
      enter: 'Enter',
      refresh: 'Actualizar',
      send: 'Enviar texto',
      typeHere: 'Escribe aquí y envía al teléfono',
      secure: 'Esta pantalla bloquea la captura',
      tapSent: 'Toque enviado: {coords}',
      remoteAccess: 'Acceso remoto',
      remoteOff: 'Acceso remoto desactivado',
      enableToView: 'Activa el acceso remoto para ver y controlar el dispositivo.',
      error: 'Error',
      errorWithMessage: 'Error: {message}',
      openSettings: 'Abrir configuración',
      settingsUnavailable: 'La configuración no está disponible en esta vista.',
      settingsTitle: 'Configuración',
      settingsDescription: 'Controla si el panel Teléfono puede reflejar y controlar el dispositivo.',
      remoteAccessHint: 'Cuando está desactivado, el panel pausa la captura y no envía toques, deslizamientos, texto ni teclas al dispositivo.',
      loading: 'Cargando…',
      retry: 'Reintentar',
      screenLabel: 'Pantalla del dispositivo',
      screenSize: '{width}×{height}',
      deviceWithModel: '{connected} · {model} · {size}',
      deviceWithoutModel: '{connected} · {size}',
      httpError: 'HTTP {status}',
      errVideoElement: 'Falta el elemento de vídeo.',
      errVideoUnsupported: 'Este navegador no admite la reproducción de vídeo.',
      errCancelled: 'La operación se canceló.',
      errVideoDecode: 'No se pudo decodificar el vídeo.',
      errInitSegment: 'El segmento de vídeo inicial no es válido.',
      errNoStreamResponse: 'No hay respuesta del flujo de vídeo.',
      errStreamEndedBeforeHeader: 'El flujo terminó antes de enviar su encabezado.',
      errStreamHeaderInvalid: 'El encabezado del flujo no es válido.',
      errNoFirstFrame: 'No llegó ningún fotograma de vídeo.',
      errVideoConnectionClosed: 'La conexión de vídeo se cerró.',
      settingsLoadFailed: 'No se pudo cargar la configuración de acceso remoto.',
      settingsSaveFailed: 'No se pudo guardar la configuración de acceso remoto.',
    };

    const zh = {
      panel: '手机',
      title: 'Moto G52',
      connected: '已连接',
      disconnect: '设备未连接',
      back: '返回',
      home: '主页',
      enter: '回车',
      refresh: '刷新',
      send: '发送文本',
      typeHere: '在此输入并发送到手机',
      secure: '此屏幕禁止截屏',
      tapSent: '已发送点击：{coords}',
      remoteAccess: '远程访问',
      remoteOff: '远程访问已关闭',
      enableToView: '开启远程访问以查看和控制设备。',
      error: '错误',
      errorWithMessage: '错误：{message}',
      openSettings: '打开设置',
      settingsUnavailable: '当前视图无法打开设置。',
      settingsTitle: '设置',
      settingsDescription: '控制“手机远程”面板是否可以镜像和控制设备。',
      remoteAccessHint: '关闭时，面板会暂停画面捕获，也不会向设备发送点击、滑动、文本或按键。',
      loading: '正在加载…',
      retry: '重试',
      screenLabel: '设备屏幕',
      screenSize: '{width}×{height}',
      deviceWithModel: '{connected} · {model} · {size}',
      deviceWithoutModel: '{connected} · {size}',
      httpError: 'HTTP {status}',
      errVideoElement: '缺少视频元素。',
      errVideoUnsupported: '此浏览器不支持视频播放。',
      errCancelled: '操作已取消。',
      errVideoDecode: '无法解码视频。',
      errInitSegment: '初始视频片段无效。',
      errNoStreamResponse: '视频流没有响应。',
      errStreamEndedBeforeHeader: '视频流在发送头部前结束。',
      errStreamHeaderInvalid: '视频流头部无效。',
      errNoFirstFrame: '未收到任何视频帧。',
      errVideoConnectionClosed: '视频连接已关闭。',
      settingsLoadFailed: '无法加载远程访问设置。',
      settingsSaveFailed: '无法保存远程访问设置。',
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
        throw responseError(payload, response.status);
      }
      return payload;
    }

    function responseError(payload, status) {
      const message =
        payload !== null &&
        typeof payload === 'object' &&
        payload.error !== null &&
        typeof payload.error === 'object' &&
        typeof payload.error.message === 'string' &&
        payload.error.message !== ''
          ? payload.error.message
          : '';
      return message !== '' ? new Error(message) : uiError('httpError', { status });
    }

    function uiError(key, params) {
      const error = new Error(key);
      error.uiKey = key;
      if (params !== undefined) error.params = params;
      return error;
    }

    function problemText(problem, t) {
      if (problem !== null && typeof problem === 'object') {
        if (typeof problem.uiKey === 'string') return t(problem.uiKey, problem.params);
        if (typeof problem.message === 'string') return problem.message;
      }
      return String(problem);
    }

    // Adaptado de assets/open-plugin-settings.js do standard dsh-plugin-standards:
    // o lazy-CJS não importa ESM direto, então o auxiliar vive dentro do factory.
    function openPluginSettings(ctx, packageName, options = {}) {
      try {
        const navigation =
          ctx && typeof ctx.get === 'function' ? ctx.get('pluginNavigation') : undefined;
        if (
          navigation === undefined ||
          navigation === null ||
          typeof navigation.openBundle !== 'function'
        ) {
          return false;
        }
        const result = navigation.openBundle(packageName);
        if (result === false) return false;
        const documentRef =
          options.document ?? (typeof document === 'undefined' ? undefined : document);
        const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 3000;
        scrollToSettings(documentRef, timeoutMs);
        return true;
      } catch {
        return false;
      }
    }

    function scrollToSettings(documentRef, timeoutMs) {
      if (documentRef === undefined || documentRef === null) return;
      const started = Date.now();
      const step = () => {
        const element = documentRef.querySelector('[data-plugin-settings]');
        if (element !== null) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (Date.now() - started < timeoutMs) setTimeout(step, 150);
      };
      setTimeout(step, 200);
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
      const [settingsUnavailable, setSettingsUnavailable] = React.useState(false);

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
            if (!response.ok) throw responseError(data, response.status);
            if (cancelled) return;
            setStatus(data);
            size.current = { w: data.width || 1080, h: data.height || 2400 };
          } catch (problem) {
            if (!cancelled) setError(problem);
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
          if (!video) throw uiError('errVideoElement');
          if (!window.MediaSource || !window.MediaSource.isTypeSupported(meta.mime)) {
            throw uiError('errVideoUnsupported');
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
              reject(uiError('errCancelled'));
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
          attempt.onSourceError = () => failAttempt(attempt, uiError('errVideoDecode'));
          sourceBuffer.addEventListener('error', attempt.onSourceError);
          startDrawing(attempt);
          let initBytes;
          try {
            const binary = atob(meta.init);
            initBytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i += 1) initBytes[i] = binary.charCodeAt(i);
          } catch {
            throw uiError('errInitSegment');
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
          armAttemptTimeout(attempt, 4000, uiError('errNoStreamResponse'));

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
                let payload;
                try {
                  payload = await response.json();
                } catch {
                  /* corpo não JSON */
                }
                throw responseError(payload, response.status);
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
              if (!header) throw uiError('errStreamEndedBeforeHeader');
              if (attempt.timeoutTimer) {
                clearTimeout(attempt.timeoutTimer);
                attempt.timeoutTimer = null;
              }
              const meta = JSON.parse(new TextDecoder().decode(header));
              if (!meta || typeof meta.mime !== 'string' || typeof meta.init !== 'string') {
                throw uiError('errStreamHeaderInvalid');
              }
              await setupMediaSource(attempt, meta);
              if (attempt.closed || cancelled) return;
              armAttemptTimeout(attempt, 5000, uiError('errNoFirstFrame'));
              while (!attempt.closed && !cancelled) {
                const fragment = await nextMessage();
                if (attempt.closed || cancelled) return;
                if (!fragment) throw uiError('errVideoConnectionClosed');
                enqueueAppend(attempt, fragment);
              }
            } catch (problem) {
              if (attempt.closed || cancelled) return;
              cleanupAttempt(attempt);
              scheduleStreamRetry(problem);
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
              setError(uiError('secure'));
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
          setError(problem);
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
          setError(problem);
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

      const screenSize = t('screenSize', {
        width: status?.width ?? '',
        height: status?.height ?? '',
      });
      const deviceStatus =
        enabled === false
          ? t('remoteOff')
          : connected
            ? status.model
              ? t('deviceWithModel', {
                  connected: t('connected'),
                  model: status.model,
                  size: screenSize,
                })
              : t('deviceWithoutModel', { connected: t('connected'), size: screenSize })
            : t('disconnect');

      function handleOpenSettings() {
        if (props.openSettings()) {
          setSettingsUnavailable(false);
          return;
        }
        setSettingsUnavailable(true);
      }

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
            background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)',
          },
          'data-phone-remote-panel': true,
        },
        h('style', null, PANEL_CSS),
        h(
          'header',
          {
            style: {
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            },
          },
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h(PhoneIcon),
              h('h1', { style: { margin: 0, fontSize: 16, fontWeight: 600 } }, t('title')),
              last !== null
                ? h(
                    'span',
                    { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } },
                    t('tapSent', { coords: last }),
                  )
                : null,
            ),
            h(
              'span',
              {
                style: {
                  fontSize: 12,
                  color:
                    enabled === true && connected
                      ? 'var(--dsw-alias-label-secondary)'
                      : 'var(--dsw-alias-label-tertiary)',
                },
              },
              deviceStatus,
            ),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h(
              Button,
              {
                variant: 'outline',
                size: 'sm',
                icon: h(IconRefreshOutlineRegular, { size: 14 }),
                disabled: busy || enabled !== true,
                onClick: () => reloadRef.current?.(),
              },
              t('refresh'),
            ),
            h(
              Tooltip,
              { label: t('openSettings'), side: 'bottom' },
              h(Button, {
                variant: 'outline',
                size: 'sm',
                'aria-label': t('openSettings'),
                'data-plugin-settings-shortcut': true,
                icon: h(IconSettingsOutlineRegular, { size: 16 }),
                onClick: handleOpenSettings,
              }),
            ),
          ),
        ),
        settingsUnavailable
          ? h('div', { role: 'status', style: panelNoticeStyle }, t('settingsUnavailable'))
          : null,
        h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            },
          },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h(
              'span',
              { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
              t('remoteAccess'),
            ),
            h(Switch, {
              checked: enabled === true,
              disabled: busy || enabled === null,
              label: t('remoteAccess'),
              onChange: (next) => void toggle(next),
            }),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h(
              Button,
              {
                variant: 'outline',
                size: 'sm',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'BACK' })),
              },
              t('back'),
            ),
            h(
              Button,
              {
                variant: 'outline',
                size: 'sm',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'HOME' })),
              },
              t('home'),
            ),
            h(
              Button,
              {
                variant: 'outline',
                size: 'sm',
                disabled: busy || enabled !== true,
                onClick: () => void run(() => post('/key', { key: 'ENTER' })),
              },
              t('enter'),
            ),
          ),
        ),
        error !== null
          ? h(
              'div',
              { role: 'status', style: panelErrorStyle },
              t('errorWithMessage', { message: problemText(error, t) }),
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
                  border: '1px solid var(--dsw-alias-border-l1)',
                  borderRadius: 'var(--dsw-radius-lg)',
                  overflow: 'hidden',
                  background: 'var(--dsw-alias-bg-base)',
                },
              },
              h('canvas', {
                ref: canvasRef,
                width: 1080,
                height: 2400,
                'aria-label': t('screenLabel'),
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
                  border: '1px dashed var(--dsw-alias-border-l1)',
                  borderRadius: 'var(--dsw-radius-lg)',
                  color: 'var(--dsw-alias-label-secondary)',
                },
              },
              enabled === null
                ? h('div', { style: { fontSize: 14 } }, t('loading'))
                : h(
                    React.Fragment,
                    null,
                    h('div', { style: { fontSize: 14, marginBottom: 8 } }, t('remoteOff')),
                    h('div', { style: { fontSize: 12 } }, t('enableToView')),
                  ),
            ),
        h(
          'div',
          { style: { display: 'flex', gap: 8, alignItems: 'center' } },
          h(Input, {
            value: text,
            disabled: enabled !== true,
            onChange: (event) => setText(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter') submitText();
            },
            placeholder: t('typeHere'),
            'aria-label': t('typeHere'),
            className: 'phone-remote-text-input',
          }),
          h(
            Button,
            {
              variant: 'primary',
              size: 'sm',
              icon: h(IconSendOutlineRegular, { size: 14 }),
              disabled: busy || enabled !== true || text.trim() === '',
              onClick: submitText,
            },
            t('send'),
          ),
        ),
      );
    }

    const PANEL_CSS =
      '.phone-remote-text-input { flex: 1; width: 100%; min-width: 0; box-sizing: border-box; }';
    const panelErrorStyle = {
      padding: '8px 10px',
      borderRadius: 'var(--dsw-radius-md)',
      border: '1px solid var(--dsw-alias-state-error-primary)',
      color: 'var(--dsw-alias-state-error-primary)',
      fontSize: 12,
    };
    const panelNoticeStyle = {
      padding: '8px 10px',
      borderRadius: 'var(--dsw-radius-md)',
      border: '1px solid var(--dsw-alias-border-l1)',
      color: 'var(--dsw-alias-state-warn-label)',
      fontSize: 12,
    };
    const settingsRootStyle = {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      padding: 16,
      border: '0.5px solid var(--dsw-alias-settings-card-stroke)',
      borderRadius: 'var(--dsw-radius-lg)',
      background: 'var(--dsw-alias-settings-card-fill)',
    };
    const settingsSectionStyle = {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      maxWidth: 640,
    };
    const settingsTitleStyle = {
      margin: 0,
      fontSize: 14,
      fontWeight: 500,
      lineHeight: '20px',
      color: 'var(--dsw-alias-label-primary)',
    };
    const settingsDescriptionStyle = {
      margin: 0,
      fontSize: 13,
      lineHeight: 1.5,
      color: 'var(--dsw-alias-label-secondary)',
    };
    const settingsFieldStyle = {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      marginTop: 4,
    };
    const settingsLabelStyle = {
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--dsw-alias-label-primary)',
    };
    const settingsHelperStyle = {
      margin: 0,
      fontSize: 12.5,
      lineHeight: 1.5,
      color: 'var(--dsw-alias-label-tertiary)',
    };
    const settingsErrorStyle = {
      margin: 0,
      fontSize: 12.5,
      lineHeight: 1.5,
      color: 'var(--dsw-alias-state-error-primary)',
    };

    function PluginSettings(props) {
      const t = props.t;
      const [enabled, setEnabled] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState(null);
      const [attempt, setAttempt] = React.useState(0);

      React.useEffect(() => {
        let cancelled = false;
        setError(null);
        fetch(endpoint('/state'), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then(async (response) => {
            const data = await response.json().catch(() => undefined);
            if (!response.ok) throw responseError(data, response.status);
            if (!data || typeof data.enabled !== 'boolean') {
              throw uiError('settingsLoadFailed');
            }
            return data.enabled;
          })
          .then((value) => {
            if (!cancelled) setEnabled(value);
          })
          .catch(() => {
            if (!cancelled) setError(uiError('settingsLoadFailed'));
          });
        return () => {
          cancelled = true;
        };
      }, [attempt]);

      async function toggle(next) {
        setBusy(true);
        setError(null);
        try {
          const data = await post('/state', { enabled: next });
          setEnabled(data?.enabled !== false);
        } catch {
          setError(uiError('settingsSaveFailed'));
        } finally {
          setBusy(false);
        }
      }

      const hintId = 'phone-remote-settings-hint';
      return h(
        'div',
        { style: settingsRootStyle, 'data-plugin-settings': true },
        h(
          'section',
          { style: settingsSectionStyle, 'aria-labelledby': 'phone-remote-settings-title' },
          h(
            'h2',
            { id: 'phone-remote-settings-title', style: settingsTitleStyle },
            t('settingsTitle'),
          ),
          h('p', { style: settingsDescriptionStyle }, t('settingsDescription')),
          enabled === null && error === null
            ? h('p', { role: 'status', style: settingsHelperStyle }, t('loading'))
            : enabled === null
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                  h('span', { role: 'alert', style: settingsErrorStyle }, t('settingsLoadFailed')),
                  h(
                    Button,
                    {
                      variant: 'outline',
                      size: 'sm',
                      onClick: () => setAttempt((current) => current + 1),
                    },
                    t('retry'),
                  ),
                )
              : h(
                  'div',
                  { style: settingsFieldStyle },
                  h('span', { style: settingsLabelStyle }, t('remoteAccess')),
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'flex-start' } },
                    h(Switch, {
                      checked: enabled === true,
                      disabled: busy,
                      label: t('remoteAccess'),
                      describedBy: hintId,
                      onChange: (next) => void toggle(next),
                    }),
                  ),
                  h('span', { id: hintId, style: settingsHelperStyle }, t('remoteAccessHint')),
                  error !== null
                    ? h('p', { role: 'alert', style: settingsErrorStyle }, t('settingsSaveFailed'))
                    : null,
                ),
        ),
      );
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(
        () => ctx.locale.register(NS, { en, pt, es, zh }),
        'phone-remote: dictionaries',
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
            inject: () => ({
              t,
              openSettings: () => openPluginSettings(ctx, PACKAGE_NAME),
            }),
          },
          RemotePanel,
        ),
      );
      ctx.slots.inject('plugins.bundle.config', () =>
        ctx.slots.register(
          {
            name: 'plugins.bundle.config',
            key: PACKAGE_NAME,
            locale: NS,
            inject: () => ({ t }),
          },
          PluginSettings,
        ),
      );
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
