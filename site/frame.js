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
/** Small icon button to open a component's real-world photo and wiring card without altering selection. */
export const partEye = (id, name, label) => `<button type="button" class="part-eye" data-part-view="${id}" aria-label="${label}: ${name}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/></svg></button>`;
/** The (i) in the corner of a photo and what it opens: whose photo this is. label: name of the button, html: what the pop-up says. */
export const photoInfo = (label, html) => `<button type="button" class="photo-i" data-photo-info aria-expanded="false" aria-controls="photoInfo" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg></button><div class="photo-pop" id="photoInfo" role="group" aria-label="${label}" hidden>${html}</div>`;
/** Parts to choose from, one per row, with what each of them gives and costs. kind: name of the data- attribute of the buttons, heads: four of them, L: [id, name, three values, chosen, viewId?]. */
export const compare = (kind, heads, L, viewLabel = '') => `<table class="compare"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${L.map(([id, name, V, on, viewId]) => `<tr${on ? ' class="on"' : ''}><th scope="row"><div class="pick-cell"><button type="button" data-${kind}="${id}" aria-pressed="${!!on}">${name}</button>${viewId ? partEye(viewId, name, viewLabel) : ''}</div></th>${V.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Work that takes a while: what is going on, how far it is, and a way out. The ids let the caller move the bar without drawing the panel again. */
export const working = (text, share, ids, stop) => `<div class="working" role="status"><p id="${ids.text}">${text}</p><progress id="${ids.bar}" max="1" value="${share}"></progress><div class="row"><button type="button" id="${ids.stop}">${stop}</button></div></div>`;
/** A sensor on the robot. id: of the sensor, views: [name, picture] of where it sits, L: for X, Y and Z [letter, where it points, two readings]. The readings carry data-ax, so that they change without drawing the panel again. */
export const axisMap = (id, label, views, heads, L) => `<div class="axis-views">${views.map(([name, svg]) => `<figure>${svg}<figcaption>${name}</figcaption></figure>`).join('')}</div><table class="axis-map" data-axes="${id}" aria-label="${label}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${L.map(([n, way, ...R], i) => `<tr><th scope="row"><i class="ax-name ax-${n}">${n.toUpperCase()}</i></th><td>${way}</td>${R.map((v, j) => `<td data-ax="${i}${j}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Horizontal sub-tabs right below a panel or modal heading: items = [[id, label, badge?], ...]. */
export const subtabs = (items, active, label) => `<div class="subtabs" role="tablist" aria-label="${label}">${items.map(([id, text, badge]) => `<button type="button" role="tab" data-sub="${id}" aria-selected="${id === active}">${text}${badge ? ` <span class="tag ${badge[1] || ''}">${badge[0]}</span>` : ''}</button>`).join('')}</div>`;
/** Shared modal sheet for exports, references, component photos and BOM previews without resetting the scene. */
export const modal = (id, title, body, foot, closeLabel, tabs = '') => `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="${id}Title" data-modal-id="${id}"><div class="modal-head"><h2 id="${id}Title" tabindex="-1">${title}</h2><button type="button" class="modal-close" data-modal-close aria-label="${closeLabel}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>${tabs}<div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
