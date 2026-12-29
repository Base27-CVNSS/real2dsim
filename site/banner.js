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

// Declarative announcement/sponsor banner strip driven by site/data/banners.json.
// Strict XSS safety: textContent only, allowlisted href schemes, zero inline styles/handlers.
import { T, lang } from './lib/lang.js';

export const BANNER_SCHEMA = 'real2dsim.banners/1';
const DISMISS_KEY = 'r2d.banner.dismissed';
const KINDS = new Set(['info', 'warn', 'sponsor']);

/** Allow only safe local hash/relative links or https:// URLs. */
export function safeHref(href) {
  if (!href || typeof href !== 'string') return '';
  const s = href.trim();
  if (!s) return '';
  if (s.startsWith('#') || s.startsWith('./') || s === 'robocon.html' || /^robocon\.html(?:[?#].*)?$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

/** Validate a parsed banners.json payload and return an array of error messages (empty = valid). */
export function validateBanners(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['Root must be a JSON object.'];
  if (doc.schema !== BANNER_SCHEMA) errs.push(`schema must be "${BANNER_SCHEMA}"`);
  if (!Array.isArray(doc.items)) return [...errs, 'items must be an array'];
  const seen = new Set();
  for (let i = 0; i < doc.items.length; i++) {
    const b = doc.items[i], at = `items[${i}]`;
    if (!b || typeof b !== 'object') { errs.push(`${at}: must be an object`); continue; }
    if (!b.id || !/^[a-z0-9][a-z0-9_-]{1,47}$/i.test(b.id)) errs.push(`${at}.id: invalid identifier`);
    else if (seen.has(b.id)) errs.push(`${at}.id: duplicate "${b.id}"`);
    else seen.add(b.id);
    if (typeof b.active !== 'boolean') errs.push(`${at}.active: must be boolean`);
    if (b.kind && !KINDS.has(b.kind)) errs.push(`${at}.kind: must be info, warn, or sponsor`);
    if (typeof b.vi !== 'string' || !b.vi.trim()) errs.push(`${at}.vi: required non-empty Vietnamese text`);
    if (typeof b.en !== 'string' || !b.en.trim()) errs.push(`${at}.en: required non-empty English text`);
    if (b.href && !safeHref(b.href)) errs.push(`${at}.href: unsafe or invalid URL "${b.href}"`);
    if (b.href && (!b.ctaVi?.trim() || !b.ctaEn?.trim())) errs.push(`${at}: href requires both ctaVi and ctaEn`);
    for (const dk of ['start', 'end']) {
      if (b[dk] && !/^\d{4}-\d{2}-\d{2}$/.test(b[dk])) errs.push(`${at}.${dk}: must be YYYY-MM-DD`);
    }
    if (b.start && b.end && b.start > b.end) errs.push(`${at}: start date is after end date`);
    if (b.minLevel != null && ![1, 2, 3].includes(b.minLevel)) errs.push(`${at}.minLevel: must be 1, 2, or 3`);
  }
  return errs;
}

/** Pick the first active banner eligible for the current date, experience level, and dismissal set. */
export function pickBanner(doc, { level = 1, today = new Date().toISOString().slice(0, 10), dismissed = new Set() } = {}) {
  if (!doc || !Array.isArray(doc.items)) return null;
  for (const b of doc.items) {
    if (!b?.active || dismissed.has(b.id)) continue;
    if ((b.minLevel || 1) > level) continue;
    if (b.start && today < b.start) continue;
    if (b.end && today > b.end) continue;
    if (!b.vi?.trim() || !b.en?.trim()) continue;
    return b;
  }
  return null;
}

/** Localized badge/label strings (also exercised by test/words.mjs). */
export const bannerStrings = () => ({
  info: T('Thông báo', 'Notice'),
  warn: T('Lưu ý', 'Alert'),
  sponsor: T('Tài trợ', 'Sponsor'),
  close: T('Đóng thông báo', 'Dismiss banner'),
});

function readDismissed() {
  try {
    const raw = sessionStorage.getItem(DISMISS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveDismissed(set) {
  try { sessionStorage.setItem(DISMISS_KEY, JSON.stringify([...set])); } catch { }
}

/** Mount declarative banner bar controller onto #bannerBar (never throws or blocks app boot). */
export function initBanner(el, { getLevel, onToggle } = {}) {
  let doc = null;
  const dismissed = readDismissed();

  function render() {
    if (!el) return;
    const item = pickBanner(doc, { level: getLevel ? getLevel() : 1, dismissed });
    const wasHidden = el.hidden;
    if (!item) {
      el.hidden = true;
      el.replaceChildren();
      if (!wasHidden) onToggle?.();
      return;
    }
    const kind = KINDS.has(item.kind) ? item.kind : 'info';
    const labels = bannerStrings();
    el.dataset.kind = kind;
    el.replaceChildren();

    const inner = document.createElement('div');
    inner.className = 'banner-in';

    const tag = document.createElement('span');
    tag.className = 'banner-tag';
    tag.textContent = labels[kind];
    inner.append(tag);

    const msg = document.createElement('p');
    msg.className = 'banner-msg';
    msg.textContent = lang() === 'vi' ? item.vi : item.en;
    inner.append(msg);

    const href = safeHref(item.href);
    if (href && item.ctaVi && item.ctaEn) {
      const a = document.createElement('a');
      a.className = 'banner-cta';
      a.href = href;
      a.textContent = lang() === 'vi' ? item.ctaVi : item.ctaEn;
      if (href.startsWith('https://')) {
        a.target = '_blank';
        a.rel = kind === 'sponsor' ? 'sponsored noopener' : 'noopener';
      }
      inner.append(a);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'banner-close';
    close.setAttribute('aria-label', labels.close);
    close.textContent = '×';
    close.addEventListener('click', () => {
      dismissed.add(item.id);
      saveDismissed(dismissed);
      render();
    });

    el.append(inner, close);
    el.hidden = false;
    if (wasHidden) onToggle?.();
  }

  async function load() {
    try {
      const r = await fetch('data/banners.json');
      if (!r.ok) return;
      const parsed = await r.json();
      if (validateBanners(parsed).length === 0) {
        doc = parsed;
        render();
      }
    } catch { }
  }

  return { load, render };
}
