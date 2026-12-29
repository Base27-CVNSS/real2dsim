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

// The frames every panel is built from. A new feature fills these and draws no boxes of its own, so the page stays one page. When to use which, and in what order: DESIGN.md.
/** A part of a panel: a heading and what belongs to it. The space above the heading sets it apart, there is no box and no line. */
export const part = (title, html) => `<section><h3>${title}</h3>${html}</section>`;
/** One message in one colour. kind: good, warn or bad. The answer the visitor waited for is said loud. */
export const note = (kind, text, loud) => `<p class="${kind}" role="${kind === 'bad' ? 'alert' : 'status'}">${loud ? `<b>${text}</b>` : text}</p>`;
/** Findings below each other: [title, what it means, tag, kind of tag]. */
export const lines = L => `<ul class="lines">${L.map(([title, more, tag, kind = '']) => `<li><b>${title}</b>${tag ? `<span class="tag ${kind}">${tag}</span>` : ''}${more ? `<small>${more}</small>` : ''}</li>`).join('')}</ul>`;
/** Real parts side by side, in the order the signal takes them: [photo, name, what it does in two or three words]. */
export const gear = L => `<ol class="gear">${L.map(([src, name, what]) => `<li><img src="${src}" alt="" width="240" height="240" loading="lazy"><b>${name}</b><small>${what}</small></li>`).join('')}</ol>`;
/** Whose photos these are, for the fold at the end of the panel: [what it shows, address, author, licence, address of the licence]. */
export const credits = L => `<ul>${L.map(([what, url, by, licence, terms]) => `<li>${what}: <a href="${url}" target="_blank" rel="noopener">${by}</a>, <a href="${terms}" target="_blank" rel="noopener">${licence}</a></li>`).join('')}</ul>`;
/** The same thing measured two ways. heads: [what is counted, before, after], L: rows of the same three. The last column is the one to read. */
export const versus = (heads, L) => `<table class="versus"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${L.map(([name, a, b]) => `<tr><th scope="row">${name}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;
/** Parts to choose from, one per row, with what each of them gives and costs. kind: name of the data- attribute of the buttons, heads: four of them, L: [id, name, three values, chosen]. */
export const compare = (kind, heads, L) => `<table class="compare"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${L.map(([id, name, V, on]) => `<tr${on ? ' class="on"' : ''}><th scope="row"><button type="button" data-${kind}="${id}" aria-pressed="${!!on}">${name}</button></th>${V.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Work that takes a while: what is going on, how far it is, and a way out. The ids let the caller move the bar without drawing the panel again. */
export const working = (text, share, ids, stop) => `<div class="working" role="status"><p id="${ids.text}">${text}</p><progress id="${ids.bar}" max="1" value="${share}"></progress><div class="row"><button type="button" id="${ids.stop}">${stop}</button></div></div>`;
