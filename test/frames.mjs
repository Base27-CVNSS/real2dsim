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
const NEW = ['frame.js', 'blocks.js', 'checklist.js', 'robocon_panels.js', 'supply.js', 'robocon_power.js'];

check('colours below the tokens', root < 0 || end < root ? ['no :root block'] : rules.match(/#[0-9a-f]{3,8}\b(?=[^{}]*\})|\b(?:oklch|oklab|rgba?|hsla?)\(/gi) || []);
check('tokens that do not exist', [...new Set([...rules.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1]))].filter(v => !css.includes(`${v}:`) && !all.includes(`'${v}'`)));
check('stripes down one side', rules.match(/border-(?:left|right|inline-start|inline-end):\s*(?:[3-9]|\d\d)px[^;}]*/g) || []);
for (const f of NEW) {
  const s = at(`site/${f}`), used = [...s.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].replace(/[\w-]*\$\{[^}]*\}[\w-]*/g, ' ').split(/\s+/)).filter(c => /^[a-z][\w-]*$/i.test(c));
  check(`${f}: classes without a style`, [...new Set(used)].filter(c => !new RegExp(`\\.${c}(?![\\w-])`).test(css)));
  check(`${f}: styles written into the panel`, s.match(/style="[^"]*"/g) || []);
  if (f !== 'frame.js') check(`${f}: parts, tables and messages of its own`, s.match(/<h3|<section|<table class="(?!gets")[^"]*"|<p class="(?:good|bad)"/g) || []);
}
// the <output> in front of a slider takes the label for itself, so the slider needs a name of its own
check('sliders without a name', files.flatMap(f => (at(`site/${f}`).match(/<input type="range"(?! aria-label=)/g) || []).map(() => f)));
const frames = [...at('site/frame.js').matchAll(/export const (\w+)/g)].map(m => m[1]);
check('frames DESIGN.md does not explain', frames.filter(f => !design.includes(`\`${f}(`)));
check('frames nobody uses', frames.filter(f => !files.some(x => x !== 'frame.js' && new RegExp(`import \\{[^}]*\\b${f}\\b[^}]*\\} from './frame\\.js'`).test(at(`site/${x}`)))));
// the two READMEs keep the same shape
const shape = p => at(p).replace(/```[\s\S]*?```/g, '').split('\n').filter(l => /^#{1,3} /.test(l)).map(l => l.match(/^#+/)[0].length).join('');
check('sections of the two READMEs', shape('README.md') === shape('README.vi.md') ? [] : [`${shape('README.md')} and ${shape('README.vi.md')}`]);
console.log(bad ? `${bad} wrong` : 'all as they should be'); process.exit(bad ? 1 : 0);
