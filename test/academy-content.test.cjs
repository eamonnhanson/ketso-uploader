const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../shared/academy-content.js'), 'utf8');
// Small DOM doubles follow the repository's existing VM-based browser tests.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.events = {}; this.textContent = ''; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, f) { this.events[k] = f; }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  before(node) { const p = this.parent; node.parent = p; p.children.splice(p.children.indexOf(this), 0, node); }
  after(node) { const p = this.parent; node.parent = p; p.children.splice(p.children.indexOf(this) + 1, 0, node); }
  replaceWith(node) { this.before(node); this.parent.children.splice(this.parent.children.indexOf(this), 1); }
}
const descendants = node => [node, ...node.children.flatMap(descendants)];
const text = node => descendants(node).map(x => x.textContent).join('\n');
function setup() {
  const context = vm.createContext({ URL, AbortSignal }); vm.runInContext(source, context);
  const document = { createElement: tag => new Element(tag) };
  const root = new Element('section'), list = new Element('ol'); root.append(list);
  const fallback = () => { const li = new Element('li'); li.textContent = 'Existing outline'; list.append(li); };
  return { api: context.KetsoAcademyContent, document, root, list, fallback };
}
const item = { sourceUrl: 'https://www.ketso.nl/source', video: { provider: 'youtube', id: 'TEkXGsmbGX8', url: 'https://www.youtube.com/watch?v=TEkXGsmbGX8' } };
const course = () => ({ lessons: { stable_key: 'Existing lesson' }, requiredLessons: ['stable_key'], content: {
  lessons: { stable_key: { ...item, quizUrl: 'https://wayground.com/join?gc=32399345', practical: 'Observe a tree.', reflection: 'Describe the signs.' } },
  resources: [{ ...item, id: 'welcome', title: 'Welcome', kind: 'introductory' }, { ...item, id: 'composting', title: 'Composting', kind: 'supplementary' }]
} });

test('API-backed navigation, evidenced guidance and supplementary treatment without writes or early embeds', async () => {
  const p = setup(), calls = [];
  await p.api.load({ ...p, fetch: async (url, options) => {
    calls.push([url, options]); return { ok: true, json: async () => ({ ok: true, courses: { online_tree_planting: course() } }) };
  } });
  assert.equal(calls.length, 1); assert.equal(calls[0][0], 'https://ptb-tree-map.onrender.com/api/academy-courses');
  assert.equal(calls[0][1].credentials, 'omit'); assert.equal(calls[0][1].referrerPolicy, 'no-referrer');
  assert.equal(calls[0][1].method, undefined); assert.equal(calls[0][1].body, undefined);
  assert.equal(descendants(p.root).filter(x => x.tag === 'details').length, 3);
  assert.equal(descendants(p.root).filter(x => x.tag === 'summary').length, 3);
  assert.equal(descendants(p.root).filter(x => x.tag === 'iframe').length, 0);
  assert.equal(p.list.children.length, 1);
  assert.match(text(p.root), /Observe a tree/); assert.match(text(p.root), /Describe the signs/);
  assert.match(text(p.root), /not assessed/); assert.match(text(p.root), /does not complete onboarding/);
  assert.match(text(p.root), /Integrated lesson submission is not yet available/);
  assert.equal(descendants(p.root).filter(x => ['input', 'textarea', 'form'].includes(x.tag)).length, 0);
  const button = descendants(p.list).find(x => x.tag === 'button'); button.events.click();
  const frame = descendants(p.root).find(x => x.tag === 'iframe');
  assert.equal(frame.src, 'https://www.youtube-nocookie.com/embed/TEkXGsmbGX8');
  assert.doesNotMatch(frame.src + frame.allow, /autoplay/); assert.match(frame.title, /Existing lesson/);
  assert.equal(descendants(p.list).some(x => x.tag === 'button'), false);
  const links = descendants(p.root).filter(x => x.tag === 'a');
  assert.ok(links.some(x => x.href === item.sourceUrl)); assert.ok(links.some(x => x.href === item.video.url));
  assert.ok(links.every(x => x.rel === 'noopener noreferrer'));
});

test('unknown fields and hostile links are unavailable, never fabricated or rendered as HTML', () => {
  const p = setup();
  const li = p.api.renderItem(p.document, '<img onerror=alert(1)>', {
    sourceUrl: 'javascript:alert(1)', quizUrl: 'https://wayground.com.evil.test/',
    video: { provider: 'youtube', id: '../bad', url: 'https://evil.test/' }
  });
  assert.equal(descendants(li).filter(x => ['a', 'button', 'iframe', 'img'].includes(x.tag)).length, 0);
  assert.match(text(li), /No verified quiz/); assert.match(text(li), /Practical instructions are not available/);
  assert.match(text(li), /Reflection instructions are not available/);
  for (const value of ['http://youtu.be/TEkXGsmbGX8', 'https://user:secret@youtu.be/TEkXGsmbGX8', '//youtu.be/TEkXGsmbGX8']) assert.equal(p.api.safeUrl(value), null);
});

test('old API schema retains server outline and explains unavailable details', async () => {
  const p = setup(), old = course(); delete old.content;
  await p.api.load({ ...p, fetch: async () => ({ ok: true, json: async () => ({ ok: true, courses: { online_tree_planting: old } }) }) });
  assert.match(text(p.root), /not available from the course service yet/);
  assert.match(text(p.list), /Existing lesson/); assert.equal(descendants(p.root).some(x => x.tag === 'iframe'), false);
});
for (const failure of ['network', 'status', 'malformed']) test(`${failure} failure retains local outline with retry guidance`, async () => {
  const p = setup();
  await p.api.load({ ...p, fetch: async () => {
    if (failure === 'network') throw new Error('offline');
    return { ok: failure !== 'status', json: async () => ({ ok: true, courses: {} }) };
  } });
  assert.match(text(p.root), /Please reload/); assert.match(text(p.list), /Existing outline/);
});

test('shared portal preserves other courses and public profile loading without calling content API', async () => {
  const script = fs.readFileSync(path.join(__dirname, '../shared/portal-course.js'), 'utf8');
  for (const key of ['arboriculture_1', 'donor_investor_funding']) {
    const p = setup(), calls = [];
    const document = { ...p.document, getElementById: () => p.list, querySelector: () => p.root };
    vm.runInNewContext(script, { document, location: { pathname: '/course/' }, window: { KetsoAcademyContent: { load() { assert.fail('other course changed'); } } },
      KetsoPortal: { entries: [{ href: '/course/', course: key }] }, KETSO_ACADEMY_COURSES: { [key]: { lessons: [['existing', 'Existing module']] } },
      fetch: async url => { calls.push(url); return { ok: true, json: async () => ({ students: [] }) }; }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(p.list.children[0].textContent, 'Existing module');
    assert.deepEqual(calls, ['/api/student/portal/public-profiles?course=' + key]);
  }
});

test('online page loads adapter first and responsive CSS bounds player and controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '../academy/online/index.html'), 'utf8');
  assert.ok(html.indexOf('/shared/academy-content.js') < html.indexOf('/shared/portal-course.js'));
  assert.match(html, /href="\/uploader\/"/); assert.match(html, /href="\/student-account\/"/);
  const css = fs.readFileSync(path.join(__dirname, '../shared/portal.css'), 'utf8');
  assert.match(css, /\.lesson-video\{[^}]*width:100%[^}]*aspect-ratio:16\/9/);
  assert.match(css, /\.lesson-list button\{[^}]*max-width:100%[^}]*min-height:44px/);
  assert.match(css, /\.lesson-list summary\{[^}]*min-height:44px/);
});


test('only required lesson keys mount the secure submission adapter', async () => {
  const p = setup(), mounted = [];
  const context = vm.createContext({ URL, AbortSignal, KetsoAcademySubmissions: { mount(host, key) { mounted.push(key); } } });
  vm.runInContext(source, context);
  await context.KetsoAcademyContent.load({ ...p, fetch: async () => ({ ok: true, json: async () => ({ ok: true, courses: { online_tree_planting: course() } }) }) });
  assert.deepEqual(mounted, ['stable_key']);
});
