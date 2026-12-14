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
        let timer = null;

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

        function schedule() {
          if (!cancelled) timer = setTimeout(loadFrame, 900);
        }

        function loadFrame() {
          if (cancelled) return;
          const url = `${endpoint('/shot')}?t=${Date.now()}`;
          const image = new Image();
          image.decoding = 'async';
          image.onload = () => {
            if (cancelled) return;
            const canvas = canvasRef.current;
            if (canvas && image.naturalWidth > 0 && image.naturalHeight > 0) {
              if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
                canvas.width = image.naturalWidth;
                canvas.height = image.naturalHeight;
              }
              size.current = { w: image.naturalWidth, h: image.naturalHeight };
              const context = canvas.getContext('2d');
              if (context) context.drawImage(image, 0, 0, canvas.width, canvas.height);
              setError(null);
            }
            schedule();
          };
          image.onerror = () => {
            if (!cancelled) setError(t('secure'));
            schedule();
          };
          image.src = url;
        }

        reloadRef.current = loadFrame;
        refreshStatus();
        const statusTimer = setInterval(refreshStatus, 5000);
        loadFrame();

        return () => {
          cancelled = true;
          clearInterval(statusTimer);
          if (timer !== null) clearTimeout(timer);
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
