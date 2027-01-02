/**
 * The screens gallery (scripts/screens/gallery.tsx) on a real iPhone system: the same pages and sample
 * data, drawn by the app's own native code. Built by .github/workflows/ios.yml in place of the app's
 * bundle, for the pictures only; it never enters the app.
 *   xcrun simctl launch booted com.mramadan.muslimshield -shot home-en-light
 */
const roots = new Set();
// Presses by testID walk React's own tree: there is no document here.
globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  renderers: new Map(),
  supportsFiber: true,
  inject: () => 1,
  checkDCE: () => undefined,
  onCommitFiberRoot: (_id, root) => roots.add(root),
  onPostCommitFiberRoot: () => undefined,
  onCommitFiberUnmount: () => undefined,
  onScheduleFiberRoot: () => undefined,
};

const { Alert, Settings } = require('react-native');
// A page that fails says why in its picture.
global.ErrorUtils.setGlobalHandler((e) => Alert.alert('خطأ', `${e && e.message}\n${String((e && e.stack) || '').slice(0, 600)}`));
// «-why…»: what a page's first tile is given and where it stands, said over its picture.
const asked = String(Settings.get('shot') || 'home');
const shot = asked.replace(/-why.*$/, '');
if (asked !== shot)
  setTimeout(() => {
    const out = [];
    const see = (id) => {
      const f = find(id);
      if (!f) return void out.push(`${id}: none`);
      const h = hostDown(f);
      const st = require('react-native').StyleSheet.flatten(h.memoizedProps.style) || {};
      out.push(`${id} <${h.type}> op=${JSON.stringify(st.opacity ?? h.memoizedProps.opacity)} tr=${JSON.stringify(st.transform)} key=${f.key}`);
      const me = publicOf(h);
      if (me) me.measureInWindow((x, y, w, hh) => out.push(`${id} at ${[x, y, w, hh].map(Math.round)}`));
    };
    ['more-sheet-layer', 'more-sheet', 'more-sheet-list', 'more-section-reading', 'more-tile-hisn', 'more-hisn'].forEach(see);
    setTimeout(() => Alert.alert('why', out.join('\n')), 500);
  }, 7000);

const find = (id) => {
  const walk = (f) => {
    for (let x = f; x; x = x.sibling) {
      if (x.memoizedProps && x.memoizedProps.testID === id) return x;
      const in_ = x.child && walk(x.child);
      if (in_) return in_;
    }
    return null;
  };
  for (const r of roots) {
    const hit = walk(r.current);
    if (hit) return hit;
  }
  return null;
};
/** The nearest thing with `name`: itself, what is in it, then what it is in. */
const handler = (fiber, name) => {
  for (let x = fiber, n = 0; x && n < 12; x = x.child, n++) if (x.memoizedProps && typeof x.memoizedProps[name] === 'function') return x.memoizedProps[name];
  for (let x = fiber.return, n = 0; x && n < 12; x = x.return, n++) if (x.memoizedProps && typeof x.memoizedProps[name] === 'function') return x.memoizedProps[name];
  return null;
};
const hostDown = (f) => {
  for (let x = f; x; x = x.child) if (typeof x.type === 'string' && x.stateNode) return x;
  return null;
};
// Made on the first asking, so the renderer is asked for it.
const publicOf = (f) => (f ? require('react-native/Libraries/ReactNative/RendererImplementation').getPublicInstanceFromInternalInstanceHandle(f) : null);

class Input {}
Object.defineProperty(Input.prototype, 'value', { configurable: true, set(v) { this.text = v; }, get() { return this.text; } });
class Element extends Input {
  constructor(fiber) {
    super();
    this.fiber = fiber;
  }
  click() {
    const press = handler(this.fiber, 'onPress');
    if (press) press({ nativeEvent: { locationX: 20, locationY: 20, pageX: 200, pageY: 400 }, stopPropagation() {}, preventDefault() {}, persist() {} });
  }
  getAttribute(name) {
    const p = this.fiber.memoizedProps || {};
    return name === 'aria-disabled' ? String(!!(p.disabled || (p.accessibilityState && p.accessibilityState.disabled))) : (p[name] ?? null);
  }
  getBoundingClientRect() {
    return { left: 0, top: 200, width: 390, height: 400 };
  }
  dispatchEvent(e) {
    if (e.type === 'click') return this.click();
    const type = handler(this.fiber, 'onChangeText');
    if (type) type(this.text);
  }
  scrollIntoView() {
    const me = publicOf(hostDown(this.fiber));
    let up = this.fiber.return;
    while (up && up.type !== 'RCTScrollView') up = up.return;
    const box = publicOf(up);
    const inside = publicOf(hostDown(up && up.child));
    if (!me || !box || !inside) return;
    const commands = require('react-native/Libraries/Components/ScrollView/ScrollViewCommands').default;
    // Again as the page settles: what is above it may still grow.
    for (const wait of [0, 600, 1500]) setTimeout(() => me.measureInWindow((_x, y) => inside.measureInWindow((_bx, by) => commands.scrollTo(box, 0, Math.max(0, y - by), false))), wait);
  }
}
const kept = new Map();
globalThis.window = globalThis;
globalThis.location = { hash: `#${shot}`, href: '', search: '' };
globalThis.HTMLElement = Element;
globalThis.HTMLInputElement = Input;
globalThis.HTMLTextAreaElement = class {};
globalThis.Event = globalThis.Event || class { constructor(type) { this.type = type; } };
globalThis.MouseEvent = class { constructor(type) { this.type = type; } };
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) };
globalThis.document = {
  querySelector(q) {
    const id = /data-testid="([^"]+)"/.exec(q);
    const f = id && find(id[1]);
    return f ? new Element(f) : null;
  },
  querySelectorAll: () => [],
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
};

if (shot.startsWith('widgets-')) require('./widgetsPage');
else if (shot.startsWith('check-')) require('./checkPage');
else require('../screens/gallery');
