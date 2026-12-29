// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// Keeps the page one page: tokens for every colour, the frames of site/frame.js for every new panel, no class without a style. The rules are in DESIGN.md.
import { readFileSync, readdirSync } from 'node:fs';
const at = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), css = at('site/style.css').replace(/\/\*[\s\S]*?\*\//g, ''), root = css.indexOf(':root {'), end = css.indexOf('\n}', root), rules = css.slice(end), design = at('DESIGN.md');
let bad = 0; const check = (name, wrong) => { if (wrong.length) bad++; console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${name}${wrong.length ? `: ${wrong.join(', ')}` : ''}`); };
const files = readdirSync(new URL('../site/', import.meta.url)).filter(f => f.endsWith('.js')), all = files.map(f => at(`site/${f}`)).join('\n') + readdirSync(new URL('../site/lib/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => at(`site/lib/${f}`)).join('\n') + at('site/index.html') + at('site/robocon.html');
// panels built from the frames. Add a new one here.
const NEW = ['frame.js', 'blocks.js', 'checklist.js', 'robocon_panels.js', 'robocon_pad.js', 'supply.js', 'robocon_power.js', 'component_catalog.js', 'bom.js', 'ux_frame.js', 'sensing.js', 'banner.js'];
const STRICT_TAGS = new Set(['blocks.js', 'checklist.js', 'robocon_panels.js', 'robocon_pad.js', 'supply.js', 'robocon_power.js']);

check('colours below the tokens', root < 0 || end < root ? ['no :root block'] : rules.match(/#[0-9a-f]{3,8}\b(?=[^{}]*\})|\b(?:oklch|oklab|rgba?|hsla?)\(/gi) || []);
check('tokens that do not exist', [...new Set([...rules.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1]))].filter(v => !css.includes(`${v}:`) && !all.includes(`'${v}'`)));
check('stripes down one side', rules.match(/border-(?:left|right|inline-start|inline-end):\s*(?:[3-9]|\d\d)px[^;}]*/g) || []);
for (const f of NEW) {
  const s = at(`site/${f}`), used = [...s.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].replace(/[\w-]*\$\{[^}]*\}[\w-]*/g, ' ').split(/\s+/)).filter(c => /^[a-z][\w-]*$/i.test(c));
  check(`${f}: classes without a style`, [...new Set(used)].filter(c => !new RegExp(`\\.${c}(?![\\w-])`).test(css)));
  check(`${f}: styles written into the panel`, s.match(/style="[^"]*"/g) || []);
  if (STRICT_TAGS.has(f)) check(`${f}: parts, tables and messages of its own`, s.match(/<h3|<section|<table class="(?!gets")[^"]*"|<p class="(?:good|bad)"/g) || []);
}
// Fixed 4-tab shell contract (DESIGN.md): top nav stays at most 4 main tabs, Robocon link stays visible in top bar, mapping panel stays <= 34vw
const indexHtml = at('site/index.html'), navHtml = indexHtml.match(/<nav\b[\s\S]*?<\/nav>/)?.[0] || '';
const topTabs = [...navHtml.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]);
check('top bar exceeds 4 main tabs (see DESIGN.md)', topTabs.length > 4 ? [`${topTabs.length} tabs: ${topTabs.join(', ')}`] : []);
check('Robocon mode link missing from top bar', /<header id="bar"[\s\S]*?href="robocon\.html"[\s\S]*?<\/header>/.test(indexHtml) ? [] : ['missing href="robocon.html" in #bar']);
const mapVw = rules.match(/body\.mapping\s+#panel\s*\{[^}]*?(\d+(?:\.\d+)?)vw/);
check('block diagram panel wider than 32vw', mapVw && parseFloat(mapVw[1]) > 32 ? [`${mapVw[1]}vw`] : []);
// the <output> in front of a slider takes the label for itself, so the slider needs a name of its own
check('sliders without a name', files.flatMap(f => (at(`site/${f}`).match(/<input type="range"(?! aria-label=)/g) || []).map(() => f)));
const frames = [...at('site/frame.js').matchAll(/export const (\w+)/g)].map(m => m[1]);
check('frames DESIGN.md does not explain', frames.filter(f => !design.includes(`\`${f}(`)));
check('frames nobody uses', frames.filter(f => !files.some(x => x !== 'frame.js' && new RegExp(`import \\{[^}]*\\b${f}\\b[^}]*\\} from './frame\\.js'`).test(at(`site/${x}`)))));
// part photos: each shows whose it is and the very page it is from, a sponsor is named without pressing anything, and a part without a photo does not ask for one
const { PHOTO_OF } = await import('../site/component_photos.js'), { CATALOG, renderPartModal } = await import('../site/component_catalog.js'), shots = readdirSync(new URL('../site/assets/components/', import.meta.url)).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)), card = id => renderPartModal(id).body;
check('photos without a source', shots.filter(id => !PHOTO_OF[id]));
check('sources without a photo or a part', Object.keys(PHOTO_OF).filter(id => !shots.includes(id) || !CATALOG[id]));
check('sources that are only a front page', Object.entries(PHOTO_OF).filter(([, p]) => { const u = new URL(p.page); return !p.by || u.protocol !== 'https:' || u.pathname.length < 2; }).map(([id]) => id));
check('cards that do not tell the source', Object.keys(PHOTO_OF).filter(id => !card(id).includes('data-photo-info') || !card(id).includes(PHOTO_OF[id].page.replace(/&/g, '&amp;'))));
check('cards that ask for a missing photo', Object.keys(CATALOG).filter(id => !PHOTO_OF[id] && /<img|data-photo-info/.test(card(id))));
const kept = PHOTO_OF.ak70; PHOTO_OF.ak70 = { by: 'Made-up Motors', page: 'https://example.com/ak70', site: 'https://www.example.com', sponsor: true }; const paid = card('ak70'); PHOTO_OF.ak70 = kept;
check('a sponsor is not named, or not linked', [['name on the card', /<span class="tag">[^<]*: Made-up Motors<\/span>/], ['website', /href="https:\/\/www\.example\.com" target="_blank" rel="sponsored noopener"/], ['page of the part', /href="https:\/\/example\.com\/ak70" target="_blank" rel="sponsored noopener"/]].filter(([, r]) => !r.test(paid)).map(([k]) => k));
// a tab without a sub-tab counts as '' and not as undefined: app.js compares the two before it draws, and the map check of the website once stayed blank because of it
const { DEFAULT_SUB, TAB_TITLE, resolveRoute } = await import('../site/ux_frame.js');
check('tabs that would never be drawn', Object.keys(TAB_TITLE()).filter(t => typeof DEFAULT_SUB()[resolveRoute(t).id] !== 'string'));
// declarative banners.json schema and safe-link guard
const { validateBanners } = await import('../site/banner.js');
check('banners.json schema', validateBanners(JSON.parse(at('site/data/banners.json'))));
// the Robocon page draws with a child of the main view: a method of the same name there replaces the one of the main view, so it must call it or be named here as meant
const methods = f => new Map(at(f).split('\n').map(l => l.match(/^  (?:async )?([a-zA-Z]\w*)\([^)]*\) \{(.*)/)).filter(Boolean).map(m => [m[1], m[2]])), mainView = methods('site/view.js'), MEANT = ['behind']; // its own camera
check('Robocon view replaces nothing by accident', [...methods('site/robocon_view.js')].filter(([n, body]) => n !== 'constructor' && !MEANT.includes(n) && mainView.has(n) && !body.includes(`super.${n}(`)).map(([n]) => `${n}() is in both site/view.js and site/robocon_view.js`));
// the two READMEs keep the same shape
const shape = p => at(p).replace(/```[\s\S]*?```/g, '').split('\n').filter(l => /^#{1,3} /.test(l)).map(l => l.match(/^#+/)[0].length).join('');
check('sections of the two READMEs', shape('README.md') === shape('README.vi.md') ? [] : [`${shape('README.md')} and ${shape('README.vi.md')}`]);
console.log(bad ? `${bad} wrong` : 'all as they should be'); process.exit(bad ? 1 : 0);
