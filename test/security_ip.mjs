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
//
// Wave 1 Security, Edge Rate Limiting, Anti-Bot MCP & IP Hardening verification suite (V1, V2, V5, V7).
// Run: node test/security_ip.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../server/worker.mjs';
import { split } from '../server/join.mjs';
import { zip, unzip } from '../site/lib/zip.js';
import { setLang } from '../site/lib/lang.js';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
setLang('en');

let bad = 0;
const say = (ok, name, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(52)} ${detail}`);
};

function makeLimiter(max) {
  const counts = new Map();
  return {
    async limit({ key }) {
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      return { success: n <= max };
    }
  };
}

const groundsJson = await fs.readFile(path.join(R, 'site', 'data', 'grounds.json'), 'utf8');
const duongNhuaMeta = await fs.readFile(path.join(R, 'site', 'data', 'duong-nhua.json'), 'utf8');
const go2Urdf = await fs.readFile(path.join(R, 'site', 'robots', 'go2', 'go2.urdf'), 'utf8');

const made = split(zip({ 'real2dsim_duong-nhua/ground.bin': 'heights' }));
const makeEnv = ({ secret = 's'.repeat(40), minReadMs = 5000, withLimiters = true, dlLimit = 10 } = {}) => ({
  PASS_SECRET: secret,
  MCP_MIN_READ_MS: minReadMs,
  ...(withLimiters ? {
    MCP_LIMITER: makeLimiter(60),
    PASS_LIMITER: makeLimiter(60),
    DOWNLOAD_LIMITER: makeLimiter(60),
    MCP_LINK_LIMITER: makeLimiter(dlLimit),
    CHECKUP_LIMITER: makeLimiter(30),
    TOKEN_LIMITER: makeLimiter(3)
  } : {}),
  ASSETS: {
    fetch: async u => {
      const p = new URL(String(u.url || u)).pathname;
      if (p === '/kit/serve_policy.py') return new Response('# serve_policy\n', { status: 200 });
      if (p === '/kit/weather_table.json') return new Response('{"why":{"choices":"secret"}}', { status: 200 });
      if (p === '/kit/real2dsim_sensors.py') return new Response('# sensors', { status: 200 });
      if (p === '/checkup_core.js') return new Response('export const LIMIT = {}', { status: 200 });
      if (p === '/data/grounds.json') return new Response(groundsJson, { status: 200, headers: { 'content-type': 'application/json' } });
      if (p === '/data/duong-nhua.json') return new Response(duongNhuaMeta, { status: 200, headers: { 'content-type': 'application/json' } });
      if (p === '/pack/duong-nhua.list') return new Response(made.dir);
      if (p === '/pack/duong-nhua.files') return new Response(new Blob([made.body]).stream());
      if (p === '/pack/duong-nhua.size') return new Response(String(made.size));
      if (p === '/media/film.mp4') return new Response('film', { headers: { 'content-type': 'video/mp4', 'cache-control': 'public, max-age=60', 'content-security-policy': "default-src 'self'" } });
      if (p === '/') return new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } });
      return new Response('', { status: 404 });
    }
  }
});

const defaultEnv = makeEnv();
const req = (pathname, opts = {}, envObj = defaultEnv, ip = '198.51.100.9') =>
  worker.fetch(new Request(`https://real2dsim.com${pathname}`, {
    ...opts,
    headers: { 'cf-connecting-ip': ip, ...(opts.headers || {}) }
  }), envObj);

// --- V1: /kit/* lockdown ---
for (const p of ['/kit/weather_table.json', '/kit/real2dsim_sensors.py', '/kit/real2dsim_weather.py', '/kit/real2dsim_env.py', '/kit/real2dsim_fast.py', '/KIT/weather_table.json', '/pack/duong-nhua.files', '/checkup_core.js']) {
  const r = await req(p);
  say(r.status === 404, `V1/V2 blocked: ${p}`, `HTTP ${r.status}`);
}
{
  const r = await req('/kit/serve_policy.py');
  say(r.status === 200 && /attachment/.test(r.headers.get('content-disposition') || '') && /text\/x-python/.test(r.headers.get('content-type') || ''),
    'V1 allowed L1 bridge: /kit/serve_policy.py', `HTTP ${r.status}`);
}

// --- V2: this repository has no map grading, the address answers like any unknown one ---
{
  const r = await req('/api/checkup/evaluate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  say(r.status === 404, 'V2 no map grading in this repository', `HTTP ${r.status}`);
}

// --- V5: MCP hardening & Anti-Bot download_ground ---
const mcp = (body, headers = {}, envObj = defaultEnv, ip = '198.51.100.9') => req('/mcp', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body)
}, envObj, ip);

// 1. Batching blocked
{
  const r = await mcp([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', id: 2, method: 'ping' }]);
  const j = await r.json();
  say(r.status === 400 && j.error?.code === -32600, 'V5 MCP batching rejected', j.error?.message || '');
}

// 2. CORS wildcard gone
{
  const rBad = await mcp({ jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://evil.example' });
  const rGood = await mcp({ jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://real2dsim.com' });
  say(rBad.headers.get('access-control-allow-origin') === null && rGood.headers.get('access-control-allow-origin') === 'https://real2dsim.com',
    'V5 MCP CORS locked to allowlist (no *)', `evil=${rBad.headers.get('access-control-allow-origin')}, ok=${rGood.headers.get('access-control-allow-origin')}`);
}

// 3. Edge rate limiter fail-closed (503) if binding missing
{
  const r = await mcp({ jsonrpc: '2.0', id: 1, method: 'ping' }, {}, makeEnv({ withLimiters: false }));
  say(r.status === 503, 'V5 missing edge rate limiter fails closed (503)', `HTTP ${r.status}`);
}

// 4. XXE DOCTYPE/ENTITY rejected early
{
  const xxe = '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><robot name="x"><link name="base"/></robot>';
  const r = await mcp({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'check_robot', arguments: { urdf: xxe } } });
  const j = await r.json();
  say(j.result?.isError === true && /DOCTYPE|ENTITY/i.test(j.result?.content?.[0]?.text || ''),
    'V7 MCP check_robot rejects DOCTYPE/ENTITY', j.result?.content?.[0]?.text || '');
}

// 5. Workspace path traversal rejected
{
  const r = await mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_robot', arguments: { urdf: go2Urdf, workspace_path: '../../etc/passwd' } } });
  const j = await r.json();
  say(j.result?.isError === true, 'V5 MCP workspace_path traversal blocked', j.result?.content?.[0]?.text || '');
}

// 6. check_robot hides raw internal heuristic robot_json (kp/kd/tau/guess)
{
  const r = await mcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_robot', arguments: { urdf: go2Urdf, workspace_path: 'robots/my_bot.urdf' } } });
  const j = await r.json();
  const out = JSON.parse(j.result.content[0].text);
  const txt = j.result.content[0].text;
  say(out.valid === true && out.kind === 'quad' && out.legs === 4 && !('robot_json' in out) && !txt.includes('"kp"') && !txt.includes('"guess"'),
    'V5 check_robot hides internal heuristic robot_json', `legs=${out.legs}, joints=${out.joint_count}`);
}

// 7. policy_format hides internal filenames / Python API / untested markers
{
  const r = await mcp({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'policy_format', arguments: {} } });
  const txt = (await r.json()).result.content[0].text;
  const leaked = ['real2dsim_env.py', 'serve_policy.py', 'Env(sensor', 'untested', 'torch.js'].filter(s => txt.includes(s));
  say(leaked.length === 0 && txt.includes('robot_policy_manifest/1') && txt.includes('rplidar_a1'),
    'V5 policy_format strips internal filenames/notes', leaked.join(', ') || 'clean');
}

// 8. Unknown tool does not echo attacker string
{
  const r = await mcp({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: '<script>probe</script>', arguments: {} } });
  const j = await r.json();
  say(j.error?.code === -32602 && !String(j.error?.message || '').includes('<script>'),
    'V5 unknown tool does not echo attacker input', j.error?.message || '');
}

// 9. Anti-bot download_ground checks: rules_token + min_read_delay + human fields + signed link + MCP_LINK_LIMITER
{
  const credit = `GrandTour (https://huggingface.co/datasets/leggedrobotics/grand_tour_dataset), arXiv:2602.18164, mission ${JSON.parse(duongNhuaMeta).mission}, real2Dsim, CC BY-SA 4.0`;
  const rr = await mcp({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'read_rules', arguments: {} } });
  const rulesObj = JSON.parse((await rr.json()).result.content[0].text);
  say(typeof rulesObj.rules_token === 'string' && rulesObj.rules_token.length > 40, 'V5 read_rules issues a sealed rules_token', `${rulesObj.rules_token.length} characters`);

  const baseArgs = {
    ground: 'duong-nhua',
    rules_code: rulesObj.rules_code,
    rules_token: rulesObj.rules_token,
    person_agreed: true,
    name: 'Nguyen Minh Khoa',
    school: 'HCMUT Robotics Lab',
    purpose: 'Evaluate legged locomotion controller stability on hillside asphalt slope',
    credit
  };

  // (a) Immediate bot call (< 5000 ms) rejected in English even when default module lang is 'vi'!
  setLang('vi');
  const fastBot = await mcp({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'download_ground', arguments: baseArgs } });
  const fastJ = await fastBot.json();
  setLang('en');
  say(fastJ.result?.isError === true && /read the rules/i.test(fastJ.result?.content?.[0]?.text || ''),
    'V5 fast bot download_ground (<5s) rejected (EN)');

  // (b) Missing / forged rules_token rejected!
  const envFastTest = makeEnv({ minReadMs: 0, dlLimit: 2 });
  const badTok = await mcp({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'download_ground', arguments: { ...baseArgs, rules_token: 'forged.token' } } }, {}, envFastTest);
  say((await badTok.json()).result?.isError === true, 'V5 forged rules_token rejected');

  // (c) Placeholder bot name/purpose rejected!
  const rr2 = await mcp({ jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'read_rules', arguments: {} } }, {}, envFastTest);
  const tok2 = JSON.parse((await rr2.json()).result.content[0].text).rules_token;
  const fakeUser = await mcp({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'download_ground', arguments: { ...baseArgs, rules_token: tok2, name: 'bot', purpose: 'aaaaaaaaaaaaaaaaaaaaaaaaaaa' } } }, {}, envFastTest);
  say((await fakeUser.json()).result?.isError === true, 'V5 placeholder bot name/purpose rejected');

  // (d) Valid download_ground succeeds, the link opens at the person's own address (an assistant in the cloud asked for it), a changed link does not, and MCP_LINK_LIMITER caps rapid retries
  const envOk = makeEnv({ minReadMs: 0, dlLimit: 2 });
  const rr3 = await mcp({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'read_rules', arguments: {} } }, {}, envOk, '198.51.100.55');
  const tok3 = JSON.parse((await rr3.json()).result.content[0].text).rules_token;
  const ok1 = await mcp({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'download_ground', arguments: { ...baseArgs, rules_token: tok3 } } }, {}, envOk, '198.51.100.55');
  const ok1J = await ok1.json();
  const link = !ok1J.result?.isError ? JSON.parse(ok1J.result.content[0].text).link : '';
  say(Boolean(link && link.includes('/api/download?pass=')), 'V5 valid download_ground issues a signed link');

  const uLink = new URL(link);
  const home = await req(uLink.pathname + uLink.search, {}, envOk, '198.51.100.77');
  say(home.status === 200, 'V5 link from MCP is accepted at the address of the person', `HTTP ${home.status}`);
  const forged = await req(`${uLink.pathname}?pass=${uLink.searchParams.get('pass').slice(0, -4)}AAAA`, {}, envOk, '198.51.100.77');
  say(forged.status === 403, 'V5 changed link rejected (403)', `HTTP ${forged.status}`);
  const { rules_code, rules_token, person_agreed, ...form } = baseArgs, web = await req('/api/pass', { method: 'POST', body: JSON.stringify({ ...form, rules_code, person_agreed }) }, envOk, '198.51.100.55'), wj = await web.json(), wl = wj.link && new URL(wj.link);
  const stolen = wl ? await req(wl.pathname + wl.search, {}, envOk, '198.51.100.78') : { status: `no link: ${JSON.stringify(wj)}` };
  say(stolen.status === 403, 'V5 link from the page rejected at another address (403)', `HTTP ${stolen.status}`);

  await mcp({ jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'download_ground', arguments: { ...baseArgs, rules_token: tok3 } } }, {}, envOk, '198.51.100.55');
  const capped = await mcp({ jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'download_ground', arguments: { ...baseArgs, rules_token: tok3 } } }, {}, envOk, '198.51.100.55');
  say((await capped.json()).result?.isError === true, 'V5 MCP_LINK_LIMITER blocks repeated MCP downloads');
}

// --- V7: No secret var name on 500 & security headers on static fallback ---
{
  const r500 = await req('/api/pass', { method: 'POST', body: '{}' }, makeEnv({ secret: '' }));
  const t500 = await r500.text();
  say(r500.status === 500 && t500 === 'Service unavailable' && !t500.includes('PASS_SECRET'),
    'V7 missing PASS_SECRET returns generic 500', `${r500.status} "${t500}"`);

  const rRoot = await req('/');
  say(rRoot.status === 200 && rRoot.headers.get('x-frame-options') === 'DENY' && rRoot.headers.get('x-content-type-options') === 'nosniff',
    'V7 static ASSETS fallback carries sec() headers');
}

// --- V8: a link tells nothing about the person. V9: an assistant may change its address. V10: safety headers on every answer ---
{
  const person = { name: 'Nguyen Minh Khoa', school: 'HCMUT Robotics Lab', purpose: 'Evaluate legged locomotion controller stability on hillside asphalt slope', credit: `GrandTour (https://huggingface.co/datasets/leggedrobotics/grand_tour_dataset), arXiv:2602.18164, mission ${JSON.parse(duongNhuaMeta).mission}, real2Dsim, CC BY-SA 4.0` };
  const A = '198.51.100.61', B = '203.0.113.62', C = '192.0.2.63', call = async (name, args, e, ip) => { const r = (await (await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, {}, e, ip)).json()).result; return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text); };
  const rules = (e, ip) => call('read_rules', {}, e, ip), get = (e, ip, t, more = {}) => call('download_ground', { ground: 'duong-nhua', rules_code: rulesCode, rules_token: t, person_agreed: true, ...person, ...more }, e, ip), quick = () => makeEnv({ minReadMs: 0 });
  const rulesCode = (await rules(quick(), A)).rules_code, page = async (e, ip) => (await (await req('/api/pass', { method: 'POST', body: JSON.stringify({ ground: 'duong-nhua', rules_code: rulesCode, person_agreed: true, ...person }) }, e, ip)).json()).link;
  const passOf = link => new URL(link).searchParams.get('pass'), open = (pass, e, ip) => req(`/api/download?pass=${encodeURIComponent(pass)}`, {}, e, ip);
  const bits = t => Buffer.from(t.replace(/[^A-Za-z0-9_-]/g, ''), 'base64url').toString('latin1') + t.split('.').map(x => Buffer.from(x, 'base64url').toString('utf8')).join(), told = t => ['Nguyen', 'Khoa', 'HCMUT', 'locomotion', 'GrandTour', 'duong-nhua', '"ck"', '"name"', 'exp'].filter(w => (t + bits(t)).includes(w));
  let e = quick(); const fromPage = passOf(await page(e, A)), again = passOf(await page(e, A)), r1 = await rules(e, A), fromMcp = passOf((await get(e, A, r1.rules_token)).link || 'https://x/?pass=');
  say(!told(fromPage).length && !told(fromMcp).length && fromMcp.length > 100, 'V8 R1 a decoded link shows no name, school or purpose', told(fromPage + fromMcp).join(', ') || 'nothing readable');
  say(!told(r1.rules_token).length, 'V8 R1 nor does the rules_token show the address', told(r1.rules_token).join(', ') || `nothing readable, ${r1.rules_token.length} characters`);
  say(fromPage !== again && fromPage.slice(0, 40) !== again.slice(0, 40), 'V8 R2 the same request twice gives two links');
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', free = () => { const x = quick(); for (const k of ['DOWNLOAD_LIMITER', 'TOKEN_LIMITER', 'MCP_LINK_LIMITER', 'MCP_LIMITER']) x[k] = makeLimiter(1e9); return x; }, F = free(); let through = 0;
  for (let i = 0; i < fromPage.length; i++) if (fromPage[i] !== '.') { const t = fromPage.slice(0, i) + ABC[ABC.indexOf(fromPage[i]) ^ 1] + fromPage.slice(i + 1); if ((await open(t, F, A)).status !== 403) through++; }
  say(!through, 'V8 R3 one changed character anywhere is refused', `${fromPage.length} places, ${through} got through`);
  const other = [' ' + fromPage, fromPage + ' ', fromPage + '=', fromPage + '\n', `${fromPage.slice(0, 50)} ${fromPage.slice(50)}`, fromPage + '.', fromPage + '.x', ...[1, 2, 3].map(k => fromPage.slice(0, -1) + ABC[ABC.indexOf(fromPage.at(-1)) ^ k])]; let odd = 0; for (const t of other) if ((await open(t, F, A)).status !== 403) odd++;
  say(!odd && (await open(fromPage, F, A)).status === 200, 'V8 R4 the same link written another way is refused', `${odd} of ${other.length} got through`);
  say((await open(r1.rules_token, F, A)).status === 403 && /rules_token/.test((await get(F, A, fromPage)).error || ''), 'V8 R5 a rules_token is no link, a link is no rules_token');
  const now = Date.now; let late, inTime; try { Date.now = () => now() + 590e3; inTime = (await open(fromPage, F, A)).status; Date.now = () => now() + 610e3; late = (await open(fromPage, F, A)).status; } finally { Date.now = now; }
  const alien = free(); alien.PASS_SECRET = 'q'.repeat(40); say(inTime === 200 && late === 403 && (await open(fromPage, alien, A)).status === 403, 'V8 R6 gone after 10 minutes, or under another key', `${inTime} ${late}`);
  const files = await unzip(new Uint8Array(await (await open(fromMcp, F, C)).arrayBuffer())), src = new TextDecoder().decode(files?.['real2dsim_duong-nhua/SOURCE.txt'] || new Uint8Array());
  say(Object.values(person).every(v => src.includes(v)) && 'real2dsim_duong-nhua/ground.bin' in (files || {}), 'V8 R7 SOURCE.txt in the package still names the person');
  say((await open(fromPage, F, B)).status === 403 && (await open(fromMcp, F, B)).status === 200, 'V8 R8 page link: own address only, MCP link: anywhere');
  say(fromPage.length <= 574 && fromMcp.length <= 547, 'V8 R9 a link is not longer than before', `${fromPage.length} and ${fromMcp.length} characters`);

  e = quick(); const t = (await rules(e, A)).rules_token, moved = await get(e, B, t), got = moved.link ? await open(passOf(moved.link), e, C) : { status: moved.error };
  say(got.status === 200, 'V9 T1 rules at A, link at B, download at C', String(got.status).replace(/\n/g, ' ').slice(0, 110));
  const slow = makeEnv(), young = (await rules(slow, A)).rules_token; let old; try { Date.now = () => now() + 610e3; old = await get(quick(), B, t); } finally { Date.now = now; }
  const no = [await get(quick(), B, ''), await get(quick(), B, 'forged.token'), old, await get(slow, B, young), await get(quick(), B, t, { name: 'bot' })];
  say(no.every(x => x.error) && /read the rules/i.test(no[3].error), 'V9 T2 no, forged, old or too fresh token and a bot name: refused', no.map(x => x.error ? 'no' : 'YES').join(' '));
  const many = quick(); many.MCP_LINK_LIMITER = makeLimiter(10); let links = 0; for (let i = 0; i < 25; i++) if ((await get(many, `192.0.2.${100 + i}`, t)).link) links++;
  say(links === 10, 'V9 T3 one reading of the rules, 25 addresses: 10 links a minute', `${links} links`);
  const one = quick(); one.MCP_LINK_LIMITER = makeLimiter(10); links = 0; for (let i = 0; i < 15; i++) if ((await get(one, A, (await rules(one, A)).rules_token)).link) links++;
  say(links === 10, 'V9 T4 one address, 15 readings: 10 links a minute', `${links} links`);

  const WANT = { 'x-content-type-options': /^nosniff$/, 'x-frame-options': /^DENY$/, 'strict-transport-security': /max-age=31536000/, 'permissions-policy': /camera=\(\)/, 'content-security-policy': /^default-src 'none'; frame-ancestors 'none'$/, 'cache-control': /^no-store$/, 'referrer-policy': /^no-referrer$/, 'cross-origin-resource-policy': /^same-origin$/ };
  const post = (body, headers = {}) => ({ method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }), none = makeEnv({ withLimiters: false }), shut = quick(), broken = quick(), torn = quick(); for (const k in shut) if (shut[k].limit) shut[k] = { limit: async () => ({ success: false }) }; for (const k in broken) if (broken[k].limit) broken[k] = { limit: async () => { throw new Error('INNER DETAIL'); } }; torn.ASSETS = { fetch: async () => { throw new Error('INNER DETAIL'); } };
  const ways = [['200', '/api/download?pass=' + fromPage, {}, F], ['200', '/mcp', post({ jsonrpc: '2.0', id: 1, method: 'ping' })], ['202', '/mcp', post({ jsonrpc: '2.0', method: 'ping' })], ['204', '/mcp', { method: 'OPTIONS' }], ['400', '/mcp', post('{')], ['400', '/api/pass', post('{')], ['403', '/api/download'], ['403', '/api/kit', post({})], ['404', '/api/nope'], ['404', '/api/pass'], ['405', '/mcp'], ['413', '/mcp', post('x'.repeat(450001))], ['422', '/api/pass', post({})],
    ['429', '/mcp', post({}), shut], ['429', '/api/pass', post({}), shut], ['429', '/api/download?pass=x', {}, shut], ['503', '/mcp', post({}), none], ['503', '/api/pass', post({}), none], ['503', '/api/download', {}, none], ['500', '/api/pass', post({}), makeEnv({ secret: '' })], ['500', '/mcp', post({}), broken], ['500', '/api/pass', post({ ground: 'duong-nhua' }), torn], ['500', '/api/download?pass=' + fromPage, {}, Object.assign(free(), { ASSETS: torn.ASSETS })]], lacks = [];
  let leak = 0; for (const [s, p, o = {}, x = quick()] of ways) { const r = await req(p, o, x, A).catch(q => ({ status: `threw ${q.message}`, headers: new Headers() })), miss = Object.keys(WANT).filter(k => !WANT[k].test(r.headers.get(k) || '')); if (String(r.status) !== s || miss.length) lacks.push(`${o.method || 'GET'} ${p.slice(0, 16)} ${r.status} (${s}): ${miss.length} missing`); if (s === '500' && /INNER/.test(r.text ? await r.text() : 'INNER')) leak++; }
  say(!lacks.length, `V10 H1 all ${ways.length} kinds of answers carry all ${Object.keys(WANT).length} headers`, lacks.slice(0, 5).join('; ') + (lacks.length > 5 ? `; and ${lacks.length - 5} more` : ''));
  say(!leak, 'V10 H2 a fault inside answers 500 and tells nothing', `${leak} told`);
  const film = await req('/media/film.mp4', {}, quick()); say(film.headers.get('cache-control') === 'public, max-age=60' && film.headers.get('content-security-policy') === "default-src 'self'" && film.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'V10 H3 files keep the headers they came with');
  const cors = await mcp({ jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://www.real2dsim.com' }, quick()); say(cors.headers.get('access-control-allow-origin') === 'https://www.real2dsim.com' && /Origin/.test(cors.headers.get('vary') || ''), 'V10 H4 the site itself may still call MCP from a browser');
}

console.log(bad ? `${bad} FAILED` : 'all security & IP checks passed');
process.exit(bad ? 1 : 0);
