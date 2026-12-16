import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CLIENT = join(ROOT, 'client.js');
const CLIENT_SOURCE = readFileSync(CLIENT, 'utf8');
const PACKAGE_NAME = '@local/dsh-phone-remote';
const NS = 'phone-remote';

function createPrimitives() {
  function Button() {}
  function Tooltip() {}
  function Switch() {}
  function Input() {}
  function IconRefreshOutlineRegular() {}
  function IconSendOutlineRegular() {}
  function IconSettingsOutlineRegular() {}
  return {
    Button,
    Tooltip,
    Switch,
    Input,
    IconRefreshOutlineRegular,
    IconSendOutlineRegular,
    IconSettingsOutlineRegular,
  };
}

function createHarness(options = {}) {
  let definition;
  const hooks = { values: [], cursor: 0, effects: [] };
  const React = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children };
    },
    useState(initial) {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) {
        hooks.values[index] = typeof initial === 'function' ? initial() : initial;
      }
      const set = (next) => {
        hooks.values[index] = typeof next === 'function' ? next(hooks.values[index]) : next;
      };
      return [hooks.values[index], set];
    },
    useRef(initial) {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) hooks.values[index] = { current: initial };
      return hooks.values[index];
    },
    useEffect(callback) {
      hooks.effects.push(callback);
    },
    useCallback(callback) {
      return callback;
    },
    useMemo(callback) {
      return callback();
    },
    useId() {
      return 'test-id';
    },
  };
  const primitives = createPrimitives();
  const requireFn = (id) => {
    if (id === 'react') return React;
    if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return primitives;
    throw new Error(`require inesperado no teste: ${id}`);
  };
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(value) {
          definition = value;
        },
      },
    },
    document: options.document,
    URL,
    fetch: (url, init) =>
      options.fetch
        ? options.fetch(url, init)
        : Promise.reject(new Error('fetch não configurado no teste')),
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(CLIENT_SOURCE, sandbox);
  assert.equal(definition.id, PACKAGE_NAME);
  const plugin = definition.factory(requireFn);

  const registered = { locales: [], slots: [] };
  let dictionaries = null;
  const t = (key, params) => {
    let template = (dictionaries && dictionaries.en[key]) ?? key;
    if (params !== undefined) {
      template = template.replace(/\{(\w+)\}/g, (match, name) =>
        name in params ? String(params[name]) : match,
      );
    }
    return template;
  };
  const state = { navigation: undefined };
  const ctx = {
    effect(callback) {
      return callback();
    },
    locale: {
      register(namespace, dicts) {
        registered.locales.push({ namespace, dictionaries: dicts });
        dictionaries = dicts;
        return () => {};
      },
      bind(namespace) {
        assert.equal(namespace, NS);
        return t;
      },
    },
    slots: {
      inject(name, callback) {
        assert.equal(typeof name, 'string');
        return callback();
      },
      register(opts, component) {
        registered.slots.push({ options: opts, component });
        return () => {};
      },
    },
    get(name) {
      if (name === 'pluginNavigation') return state.navigation;
      return undefined;
    },
  };
  plugin.apply(ctx);

  function startRender() {
    hooks.cursor = 0;
    hooks.effects = [];
  }

  return {
    plugin,
    registered,
    primitives,
    hooks,
    t,
    state,
    startRender,
  };
}

function entryFor(harness, slot) {
  return harness.registered.slots.find((entry) => entry.options.name === slot);
}

function walk(node, visit) {
  if (node === null || node === undefined || typeof node === 'boolean') return;
  if (typeof node === 'string' || typeof node === 'number') {
    visit({ text: String(node) });
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (typeof node === 'object' && 'type' in node) {
    visit(node);
    walk(node.children, visit);
    if (node.props && node.props.children !== undefined) walk(node.props.children, visit);
  }
}

function findAll(tree, predicate) {
  const found = [];
  walk(tree, (node) => {
    if (!('text' in node) && predicate(node)) found.push(node);
  });
  return found;
}

function textOf(tree) {
  const parts = [];
  walk(tree, (node) => {
    if ('text' in node) parts.push(node.text);
  });
  return parts.join(' ');
}

function containsIdentity(node, target) {
  let found = false;
  walk(node, (current) => {
    if (current === target) found = true;
  });
  return found;
}

test('dicionários registram en, pt, es e zh com as mesmas chaves', () => {
  const harness = createHarness();
  assert.equal(harness.registered.locales.length, 1);
  const { namespace, dictionaries } = harness.registered.locales[0];
  assert.equal(namespace, NS);
  assert.deepEqual(Object.keys(dictionaries).sort(), ['en', 'es', 'pt', 'zh']);
  const keys = Object.keys(dictionaries.en).sort();
  for (const locale of ['pt', 'es', 'zh']) {
    assert.deepEqual(Object.keys(dictionaries[locale]).sort(), keys, `chaves diferentes em ${locale}`);
    for (const key of keys) {
      assert.equal(typeof dictionaries[locale][key], 'string');
      assert.notEqual(dictionaries[locale][key], '');
    }
  }
  for (const key of keys) {
    const expected = [...dictionaries.en[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const locale of ['pt', 'es', 'zh']) {
      const actual = [...dictionaries[locale][key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      assert.deepEqual(actual, expected, `placeholders diferentes em ${locale}.${key}`);
    }
  }
});

test('chaves chamadas via t() existem no dicionário inglês', () => {
  const harness = createHarness();
  const en = harness.registered.locales[0].dictionaries.en;
  const called = new Set([...CLIENT_SOURCE.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)].map((m) => m[1]));
  for (const key of called) assert.ok(key in en, `chave ausente no dicionário: ${key}`);
  const dynamicKeys = new Set([...CLIENT_SOURCE.matchAll(/uiError\('([A-Za-z0-9_]+)'/g)].map((m) => m[1]));
  for (const key of dynamicKeys) assert.ok(key in en, `chave de erro ausente: ${key}`);
});

test('metadados de locale cobrem exatamente en, pt, es e zh', () => {
  const files = readdirSync(join(ROOT, 'locale')).sort();
  assert.deepEqual(files, ['en.json', 'es.json', 'pt.json', 'zh.json']);
  const metas = files.map((file) => JSON.parse(readFileSync(join(ROOT, 'locale', file), 'utf8')).meta);
  const keys = Object.keys(metas[0]).sort();
  for (const meta of metas) {
    assert.deepEqual(Object.keys(meta).sort(), keys);
    assert.equal(typeof meta.title, 'string');
    assert.ok(meta.title.length > 0);
    assert.equal(typeof meta.description, 'string');
    assert.ok(meta.description.length > 0);
    assert.equal(meta.detail, 'docs/DETAIL.md');
  }
});

test('registra a página lateral, o painel principal e a página de configurações do bundle', () => {
  const harness = createHarness();
  const sidebar = entryFor(harness, 'sidebar.panellist');
  assert.ok(sidebar);
  assert.equal(sidebar.options.id, 'phone-remote');
  assert.equal(sidebar.options.locale, NS);
  assert.equal(typeof sidebar.component, 'function');

  const main = entryFor(harness, 'main');
  assert.ok(main);
  assert.equal(main.options.key, 'phone-remote');

  const config = entryFor(harness, 'plugins.bundle.config');
  assert.ok(config, 'plugins.bundle.config não registrado');
  assert.equal(config.options.key, PACKAGE_NAME);
  assert.equal(config.options.locale, NS);
  assert.equal(typeof config.component, 'function');
});

test('openSettings abre o bundle pelo pluginNavigation e devolve false quando falta', () => {
  const harness = createHarness();
  const main = entryFor(harness, 'main');
  const face = main.options.inject();
  assert.equal(typeof face.openSettings, 'function');

  const opened = [];
  harness.state.navigation = {
    openBundle(name) {
      opened.push(name);
    },
  };
  assert.equal(face.openSettings(), true);
  assert.deepEqual(opened, [PACKAGE_NAME]);

  harness.state.navigation = undefined;
  assert.equal(face.openSettings(), false);

  harness.state.navigation = {};
  assert.equal(face.openSettings(), false);

  harness.state.navigation = {
    openBundle() {
      return false;
    },
  };
  assert.equal(face.openSettings(), false);

  harness.state.navigation = {
    openBundle() {
      throw new Error('recusado');
    },
  };
  assert.equal(face.openSettings(), false);
});

test('painel usa Switch, Button, Input e Tooltip nativos e mostra aviso localizado', async () => {
  const harness = createHarness();
  const main = entryFor(harness, 'main');
  const face = main.options.inject();
  // O teste de render não executa o efeito de captura; apenas o estado inicial e o clique na engrenagem.
  const props = { ...face, openSettings: () => false };

  harness.startRender();
  let tree = main.component(props);
  assert.ok(findAll(tree, (node) => node.props['data-phone-remote-panel'] === true).length === 1);

  const switches = findAll(tree, (node) => node.type === harness.primitives.Switch);
  assert.equal(switches.length, 1);
  assert.equal(switches[0].props.label, 'Remote access');
  assert.equal(switches[0].props.checked, false);

  const inputs = findAll(tree, (node) => node.type === harness.primitives.Input);
  assert.equal(inputs.length, 1);
  assert.equal(inputs[0].props.placeholder, 'Type here and send to the phone');
  assert.equal(inputs[0].props['aria-label'], 'Type here and send to the phone');

  const buttons = findAll(tree, (node) => node.type === harness.primitives.Button);
  const gear = buttons.find((node) => node.props['data-plugin-settings-shortcut'] === true);
  assert.ok(gear, 'botão de engrenagem ausente');
  assert.equal(gear.props['aria-label'], 'Open settings');
  const tooltip = findAll(tree, (node) => node.type === harness.primitives.Tooltip)
    .find((node) => node.props.label === 'Open settings');
  assert.ok(tooltip);
  assert.ok(containsIdentity(tooltip, gear));

  // Sem pluginNavigation, o clique não lança e mostra o aviso localizado.
  gear.props.onClick();
  harness.startRender();
  tree = main.component(props);
  assert.match(textOf(tree), /Settings are unavailable in this view\./);

  // Nenhum controle nativo de <button>, <input> ou checkbox foi recriado localmente.
  const raw = findAll(tree, (node) => node.type === 'button' || node.type === 'input' || node.type === 'select');
  assert.equal(raw.length, 0);
});

test('painel mantém o canvas acessível e o Switch ligado quando o estado inicial está ligado', async () => {
  const harness = createHarness({
    document: { baseURI: 'http://127.0.0.1:3079/' },
  });
  const main = entryFor(harness, 'main');
  const face = main.options.inject();
  const props = { ...face, openSettings: () => true };

  harness.startRender();
  main.component(props);
  await harness.hooks.effects[0]();
  await new Promise((resolve) => setTimeout(resolve, 0));

  harness.startRender();
  const tree = main.component(props);
  const canvas = findAll(tree, (node) => node.type === 'canvas');
  assert.equal(canvas.length, 1);
  assert.equal(canvas[0].props['aria-label'], 'Device screen');
  const video = findAll(tree, (node) => node.type === 'video');
  assert.equal(video.length, 1);
  const switches = findAll(tree, (node) => node.type === harness.primitives.Switch);
  assert.equal(switches[0].props.checked, true);
});

test('página de configurações tem raiz data-plugin-settings e Switch nativo ligado à rota /state', async () => {
  const fetchCalls = [];
  const documentStub = { baseURI: 'http://127.0.0.1:3079/' };
  const harness = createHarness({
    document: documentStub,
    fetch(url, init) {
      fetchCalls.push({ url: String(url), init });
      if (init && init.method === 'POST') {
        const body = JSON.parse(init.body);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ ok: true, enabled: body.enabled }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ok: true, enabled: false }),
      });
    },
  });
  const config = entryFor(harness, 'plugins.bundle.config');
  const face = config.options.inject();
  const props = { ...face };

  harness.startRender();
  let tree = config.component(props);
  const roots = findAll(tree, (node) => node.props['data-plugin-settings'] === true);
  assert.equal(roots.length, 1);
  await harness.hooks.effects[0]();
  await new Promise((resolve) => setTimeout(resolve, 0));

  harness.startRender();
  tree = config.component(props);
  const switches = findAll(tree, (node) => node.type === harness.primitives.Switch);
  assert.equal(switches.length, 1);
  assert.equal(switches[0].props.label, 'Remote access');
  assert.equal(switches[0].props.checked, false);
  assert.match(textOf(tree), /Settings/);

  switches[0].props.onChange(true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const post = fetchCalls.find((call) => call.init && call.init.method === 'POST');
  assert.ok(post, 'toggle não chamou POST /state');
  assert.match(post.url, /\/phone-remote\/state$/);
  assert.deepEqual(JSON.parse(post.init.body), { enabled: true });

  harness.startRender();
  tree = config.component(props);
  const after = findAll(tree, (node) => node.type === harness.primitives.Switch);
  assert.equal(after[0].props.checked, true);
});

test('client não recria botões/inputs/checkbox locais nem usa ids de locale errados', () => {
  assert.doesNotMatch(CLIENT_SOURCE, /h\('button'/);
  assert.doesNotMatch(CLIENT_SOURCE, /h\('input'/);
  assert.doesNotMatch(CLIENT_SOURCE, /h\('select'/);
  assert.doesNotMatch(CLIENT_SOURCE, /type:\s*'checkbox'/);
  assert.doesNotMatch(CLIENT_SOURCE, /'pt-BR'|'zh-CN'/);
  assert.doesNotMatch(CLIENT_SOURCE, /#[0-9a-fA-F]{3,8}\b/);
  assert.match(CLIENT_SOURCE, /require\('@deepseek-ai\/dsh-client-ui-primitives\/client'\)/);
  assert.match(CLIENT_SOURCE, /'data-plugin-settings': true/);
  assert.match(CLIENT_SOURCE, /'data-plugin-settings-shortcut': true/);
});
