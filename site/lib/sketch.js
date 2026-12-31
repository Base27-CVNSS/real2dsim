// DroneLab VN modification: update the MG996R supply example.
// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Writes the blocks of blocks.js as an Arduino sketch for one robot: the same sums in C++, with the lengths and angles of this robot filled in. No library needed.
import { T, dec, num as said } from './lang.js'; import { fkLeg } from './robot.js'; import { Walk, HILL, top } from './blocks.js'; import { KGCM } from './servo.js';
const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]); return o; }, turn = (R, v) => [0, 1, 2].map(i => R[3 * i] * v[0] + R[3 * i + 1] * v[1] + R[3 * i + 2] * v[2]), ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const num = v => { const s = (+v).toPrecision(9); return `${/[.e]/.test(s) ? s : `${s}.`}f`; }, row = a => `{ ${a.map(num).join(', ')} }`, plain = s => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/[\\*"?]/g, '_').slice(0, 60); // a name out of a file of the visitor goes into a comment and into a string: nothing in it may end either

/** The joints in the order the sketch counts them: [{ i, name, leg, stand, lo, hi }] */
export const order = (an, set) => an.legs.flatMap((g, leg) => g.js.map(j => ({ i: j.i, name: j.name, leg, stand: set.joints[j.i].stand, lo: j.lo, hi: j.hi })));

/** blocks.h. an, set: the robot. b: the balance block. */
export function header(an, set, b) {
  const w = new Walk(an, set, b), J = [], tip = [], home = [], phase = [];
  for (const l of w.legs) {
    const path = []; for (let x = l.g.end; x.parent; x = x.parent) path.unshift(x); let p = [0, 0, 0], R = ONE, n = 0;
    for (const x of path) { const j = x.joint, d = turn(R, j.p); p = p.map((v, i) => v + d[i]); R = mul(R, j.R); if (j.type === 'revolute' || j.type === 'continuous') { const q = l.g.js[n]; J.push(`  { ${row(p)}, ${row(R)}, ${row(j.axis)}, ${num(Math.max(-1e3, q.lo))}, ${num(Math.min(1e3, q.hi))}, ${num(l.q0[n])} }`); n++; p = [0, 0, 0]; R = ONE; } }
    if (n !== 3) throw new Error(T('Mã này chỉ viết được cho chân có đúng 3 khớp.', 'This code can only be written for legs with exactly 3 joints.')); const d = turn(R, l.g.foot); tip.push(row(p.map((v, i) => v + d[i]))); home.push(row(fkLeg(l.g, l.q0))); phase.push(num(l.ph));
  }
  return `// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// ${T('Khối thăng bằng dùng MPU-6050, viết ra từ real2dsim.com. Đơn vị: mét, radian, giây, m/s2, rad/s.', 'Balance block for an MPU-6050, written by real2dsim.com. Units: metre, radian, second, m/s2, rad/s.')}
// ${T('Thứ tự khớp', 'Order of the joints')}: ${order(an, set).map((j, i) => `${i} ${plain(j.name)}`).join(', ')}
#pragma once
#include <math.h>
namespace blocks {
struct Joint { float p[3], R[9], a[3], lo, hi, q0; };
static const Joint J[12] = {
${J.join(',\n')} };
static const float TIP[4][3] = { ${tip.join(', ')} }, HOME[4][3] = { ${home.join(', ')} }, PH[4] = { ${phase.join(', ')} };
static const float REACH = ${num(w.L)}, PACE = ${num(w.tm)}, STAND = ${num(w.h)}, STEP = 0.02f, CYCLE = ${num(w.g.T * w.tm)}, DUTY = ${num(w.g.duty)}, LIFT = ${num(w.g.lift)};
// ${T('Tốc độ cao nhất dáng đi này nhận: tiến, ngang (m/s), quay (rad/s)', 'Highest speeds this gait takes: forward, sideways (m/s), turning (rad/s)')}
static const float MOST[3] = ${row(top(an))};
// ${T('Khối giữ thăng bằng. Sửa số ở đây rồi nạp lại, hoặc chỉnh trên trang rồi tải mã mới', 'The balance block. Change the numbers here and flash again, or tune on the page and download anew')}
static const bool BALANCE = ${b.on ? 'true' : 'false'};
static const float LEAN = ${num(b.lean)}, LEVEL = ${num(b.kz)}, CATCH_ANGLE = ${num(b.ks)}, CATCH_RATE = ${num(b.ksd)}, IGNORE_BELOW = ${num(b.dead / w.tm)}, SHOVE = ${num(b.shove)}, CROUCH = ${num(b.low)}, SPREAD = ${num(b.wide)}, TRUST_GYRO = ${num(b.tau)}, LEVEL_MOST = ${num(b.lim)};
inline float limit(float v, float a) { return v < -a ? -a : v > a ? a : v; }
inline float beyond(float v) { const float m = fabsf(v) - IGNORE_BELOW; return m <= 0 ? 0 : v < 0 ? -m : m; }
struct Zero { float g[3], roll, pitch; };
struct State { float t, amp, roll, pitch, hill[2], rate[2], soft[2], wild, q[12], to[4][2]; Zero z; float s[6]; long n; };
static State S;
inline void start() { S.t = S.amp = S.roll = S.pitch = S.wild = 0; for (int i = 0; i < 2; i++) S.hill[i] = S.rate[i] = S.soft[i] = 0; for (int i = 0; i < 12; i++) S.q[i] = J[i].q0; for (int i = 0; i < 4; i++) S.to[i][0] = S.to[i][1] = 0; }
/** ${T('Robot đứng yên trên sàn phẳng: gọi stillBegin, stillAdd nhiều lần, stillEnd. Số đo lúc này được coi là 0.', 'The robot stands still on even ground: call stillBegin, stillAdd many times, stillEnd. What the sensor says now counts as zero.')} */
inline void stillBegin() { for (int i = 0; i < 6; i++) S.s[i] = 0; S.n = 0; }
inline void stillAdd(const float *a, const float *g) { for (int i = 0; i < 3; i++) { S.s[i] += a[i]; S.s[3 + i] += g[i]; } S.n++; }
inline void stillEnd() { float m[6]; for (int i = 0; i < 6; i++) m[i] = S.s[i] / S.n; for (int i = 0; i < 3; i++) S.z.g[i] = m[3 + i]; S.z.roll = atan2f(m[1], m[2]); S.z.pitch = atan2f(-m[0], m[2]); }
/** ${T('Góc nghiêng: tin con quay trong chốc lát, sửa dần theo gia tốc kế', 'The lean: from the gyro for the moment, from the accelerometer in the long run')} */
inline void feel(const float *a, const float *g) {
  const float gx = g[0] - S.z.g[0], gy = g[1] - S.z.g[1], ar = atan2f(a[1], a[2]) - S.z.roll, ap = atan2f(-a[0], a[2]) - S.z.pitch, k = TRUST_GYRO * PACE / (TRUST_GYRO * PACE + STEP);
  S.roll = k * (S.roll + gx * STEP) + (1 - k) * ar; S.pitch = k * (S.pitch + gy * STEP) + (1 - k) * ap; S.rate[0] = gx; S.rate[1] = gy;
}
inline void mul(float *R, const float *B) { float o[9]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) o[3 * i + j] = R[3 * i] * B[j] + R[3 * i + 1] * B[3 + j] + R[3 * i + 2] * B[6 + j]; for (int i = 0; i < 9; i++) R[i] = o[i]; }
inline void app(const float *R, const float *v, float *o) { for (int i = 0; i < 3; i++) o[i] = R[3 * i] * v[0] + R[3 * i + 1] * v[1] + R[3 * i + 2] * v[2]; }
/** ${T('Bàn chân ở đâu, và mỗi khớp đẩy nó đi hướng nào', 'Where a foot is, and which way each joint moves it')} */
inline void foot(int l, const float *q, float *p, float jac[3][3]) {
  float R[9] = { 1, 0, 0, 0, 1, 0, 0, 0, 1 }, o[3][3], ax[3][3], v[3]; p[0] = p[1] = p[2] = 0;
  for (int k = 0; k < 3; k++) { const Joint &j = J[3 * l + k]; app(R, j.p, v); for (int i = 0; i < 3; i++) p[i] += v[i]; mul(R, j.R); app(R, j.a, ax[k]); for (int i = 0; i < 3; i++) o[k][i] = p[i];
    const float c = cosf(q[k]), s = sinf(q[k]), d = 1 - c, x = j.a[0], y = j.a[1], z = j.a[2]; const float B[9] = { c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d }; mul(R, B); }
  app(R, TIP[l], v); for (int i = 0; i < 3; i++) p[i] += v[i];
  for (int k = 0; k < 3; k++) { const float r[3] = { p[0] - o[k][0], p[1] - o[k][1], p[2] - o[k][2] }, *a = ax[k]; jac[k][0] = a[1] * r[2] - a[2] * r[1]; jac[k][1] = a[2] * r[0] - a[0] * r[2]; jac[k][2] = a[0] * r[1] - a[1] * r[0]; }
}
/** ${T('Góc ba khớp để bàn chân tới chỗ muốn', 'The three angles that put a foot where it is wanted')} */
inline void solve(int l, const float *want, float *q) {
  for (int n = 0; n < 3; n++) { float p[3], c[3][3], e[3], A[9], y[3]; foot(l, q, p, c); for (int i = 0; i < 3; i++) e[i] = want[i] - p[i];
    for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) A[3 * i + j] = c[0][i] * c[0][j] + c[1][i] * c[1][j] + c[2][i] * c[2][j] + (i == j ? 1e-4f * REACH * REACH + 1e-7f : 0);
    const float d = A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]);
    y[0] = (e[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (e[1] * A[8] - A[5] * e[2]) + A[2] * (e[1] * A[7] - A[4] * e[2])) / d;
    y[1] = (A[0] * (e[1] * A[8] - A[5] * e[2]) - e[0] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * e[2] - e[1] * A[6])) / d;
    y[2] = (A[0] * (A[4] * e[2] - e[1] * A[7]) - A[1] * (A[3] * e[2] - e[1] * A[6]) + e[0] * (A[3] * A[7] - A[4] * A[6])) / d;
    for (int k = 0; k < 3; k++) { const float v = q[k] + limit(c[k][0] * y[0] + c[k][1] * y[1] + c[k][2] * y[2], 0.4f); const Joint &j = J[3 * l + k]; q[k] = v < j.lo ? j.lo : v > j.hi ? j.hi : v; } }
}
/** ${T('ask: tiến (m/s), ngang (m/s), quay (rad/s). Gọi đúng 50 lần mỗi giây, sau feel(). Trả về góc 12 khớp (rad).', 'ask: forward (m/s), sideways (m/s), turning (rad/s). Call exactly 50 times a second, after feel(). Gives 12 joint angles (rad).')} */
inline const float *step(const float *ask) {
  const float cmd[3] = { limit(ask[0], MOST[0]), limit(ask[1], MOST[1]), limit(ask[2], MOST[2]) }; const bool on = sqrtf(cmd[0] * cmd[0] + cmd[1] * cmd[1] + cmd[2] * cmd[2]) > 0.01f; const float Ts = DUTY * CYCLE; S.amp += (on ? STEP : -STEP) / CYCLE; if (S.amp < 0) S.amp = 0; if (S.amp > 1) S.amp = 1; S.t += STEP / CYCLE; if (S.t >= 1) S.t -= 1;
  const float h = STEP / (${num(HILL)} * PACE + STEP), f = 1 - expf(-STEP / (0.03f * PACE)); S.hill[0] += h * (S.roll - S.hill[0]); S.hill[1] += h * (S.pitch - S.hill[1]); for (int i = 0; i < 2; i++) S.soft[i] += f * (S.rate[i] - S.soft[i]);
  float ur = 0, up = 0, sx = 0, sy = 0, dx = 0, dy = 0; if (BALANCE) { ur = limit(LEVEL * S.roll, LEVEL_MOST); up = limit(LEVEL * S.pitch, LEVEL_MOST); sx = limit(LEAN * S.hill[1], 0.4f) * STAND; sy = -limit(LEAN * S.hill[0], 0.4f) * STAND;
    dy = -limit(CATCH_ANGLE * (S.roll - S.hill[0]) + CATCH_RATE * PACE * beyond(S.soft[0]), 0.6f) * STAND; dx = limit(CATCH_ANGLE * (S.pitch - S.hill[1]) + CATCH_RATE * PACE * beyond(S.soft[1]), 0.6f) * STAND; float w = fabsf(S.soft[0]) * PACE / SHOVE - 1; if (w > 1) w = 1; S.wild -= STEP / (0.6f * PACE); if (S.wild < w) S.wild = w; if (S.wild < 0) S.wild = 0; }
  for (int l = 0; l < 4; l++) { const float *H = HOME[l]; float ph = S.t + PH[l]; if (ph >= 1) ph -= 1; const float vx = cmd[0] - cmd[2] * H[1], vy = cmd[1] + cmd[2] * H[0]; const bool sw = ph >= DUTY; const float u = sw ? (ph - DUTY) / (1 - DUTY) : ph / DUTY, k = (sw ? u * u * (3 - 2 * u) - 0.5f : 0.5f - u) * Ts * S.amp;
    if (sw) { const float left = (1 - ph) * CYCLE; float m = 3 * (left > STEP ? STEP / left : 1); if (m > 1) m = 1; S.to[l][0] += (dx - S.to[l][0]) * m; S.to[l][1] += (dy - S.to[l][1]) * m; } else for (int i = 0; i < 2; i++) S.to[l][i] *= 1 - STEP / Ts;
    const float want[3] = { H[0] + vx * k + S.to[l][0] + sx, H[1] + vy * k + S.to[l][1] + sy + S.wild * SPREAD * STAND * (H[1] < 0 ? -1 : 1), H[2] + S.wild * CROUCH * STAND + (sw ? sinf(3.14159265f * u) * LIFT * REACH * S.amp : 0) + ur * H[1] - up * H[0] };
    solve(l, want, S.q + 3 * l); }
  return S.q;
}
}
`;
}

/** Pins of a plain ESP32 that can drive a servo and do nothing else: not needed to start the board, not the flash, not Serial, not I2C, not input only. */
export const PINS = [4, 13, 16, 17, 18, 19, 23, 25, 26, 27, 32, 33];
/** The sketch itself: reads the MPU-6050, runs the blocks 50 times a second, moves 12 servos. out: 'pca' = through a PCA9685, 'pwm' = straight from the pins of an ESP32. Only the part that puts the pulses out differs. */
export function sketch(an, set, name, out = 'pca') {
  const J = order(an, set), q = v => (v * 180 / Math.PI).toFixed(0), pwm = out === 'pwm', at = i => pwm ? PINS[i] : i;
  return `// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// ${T('Dáng đi + khối thăng bằng', 'Gait + balance block')}: ${plain(name)}. real2dsim.com
// [Experimental / Untested] ${T('CHƯA THỬ TRÊN ROBOT THẬT. Lần đầu kê robot lên giá cho chân không chạm đất, tay để ở công tắc nguồn.', 'NEVER TRIED ON A REAL ROBOT. The first time, put the robot on a stand with its feet in the air and keep a hand on the power switch.')}
// ${pwm ? T('Cần: ESP32 thường (không phải C3, S2, S3, C6); MPU-6050 (0x68); 12 servo có nguồn riêng, nối chung mass. Không cần PCA9685.', 'Needs: a plain ESP32 (not a C3, S2, S3 or C6); MPU-6050 (0x68); 12 servos with their own supply, grounds joined. No PCA9685.') : T('Cần: ESP32, ESP32-C3 hoặc ESP8266; MPU-6050 (0x68); PCA9685 (0x40); 12 servo có nguồn riêng, nối chung mass.', 'Needs: ESP32, ESP32-C3 or ESP8266; MPU-6050 (0x68); PCA9685 (0x40); 12 servos with their own supply, grounds joined.')}
${pwm ? `#if !defined(CONFIG_IDF_TARGET_ESP32)
#error "${T('Ma nay xuat 12 xung servo thang tu chan, chi ESP32 thuong du kenh. Mach khac: tai ban PCA9685 tren trang', 'This code drives 12 servos straight from the pins, and only a plain ESP32 has enough PWM channels. For other boards download the PCA9685 version from the page')}"
#elif ESP_ARDUINO_VERSION_MAJOR < 3
#error "${T('Can goi esp32 ban 3.0 tro len trong Boards Manager', 'Needs version 3.0 or later of the esp32 package in the Boards Manager')}"
#endif
` : ''}#include <Wire.h>
#include "blocks.h"

// ${T('BƯỚC 1. Để false: servo không nhúc nhích, mạch chỉ in góc ra Serial. Cầm mạch nghiêng thử xem số có đúng chiều không.', 'STEP 1. Leave this false: no servo moves, the board only prints angles to Serial. Tilt the board by hand and see whether the numbers go the right way.')}
// ${T('BƯỚC 2. Sửa bảng dưới theo robot của bạn rồi mới đổi thành true.', 'STEP 2. Fill in the table below for your robot, then change this to true.')}
const bool SERVOS_READY = false;

// ${pwm ? T('Mỗi khớp một dòng: chân GPIO nối dây tín hiệu servo, chiều quay (1 hoặc -1), độ rộng xung (us) khi khớp ở 0 độ. Mạch có PSRAM (WROVER) không dùng được chân 16 và 17.', 'One line per joint: GPIO with the signal wire of the servo, direction (1 or -1), pulse (us) with the joint at 0 degrees. Boards with PSRAM (WROVER) cannot use pins 16 and 17.') : T('Mỗi khớp một dòng: chân số mấy trên PCA9685, chiều quay (1 hoặc -1), độ rộng xung (us) khi khớp ở 0 độ', 'One line per joint: channel on the PCA9685, direction (1 or -1), pulse (us) with the joint at 0 degrees')}
struct Servo { uint8_t ${pwm ? 'pin' : 'channel'}; int8_t sign; int middle; };
const Servo SERVO[12] = {
${J.map((j, i) => `  { ${at(i)}, 1, 1500 }${i < 11 ? ',' : ' '} // ${i} ${plain(j.name)}: ${T('đứng ở', 'stands at')} ${q(j.stand)} ${T('độ, quay được từ', 'degrees, turns from')} ${j.lo < -100 ? '-' : q(j.lo)} ${T('tới', 'to')} ${j.hi > 100 ? '-' : q(j.hi)}`).join('\n')}
};
const float US_PER_RAD = 636.6f; // ${T('servo quay 180 độ trong 500 tới 2500 us', 'a servo that turns 180 degrees between 500 and 2500 us')}

// ${T('MPU phải nằm phẳng: trục x chỉ ra trước, y sang trái, z lên trên. Gắn xoay thì đổi trục ở đây.', 'The MPU has to lie flat: x to the front, y to the left, z up. If yours is turned, swap the axes here.')}
void turnAxes(float *v) { (void)v; }

const uint8_t MPU = 0x68${pwm ? '' : ', PCA = 0x40'}; float ask[3] = { 0, 0, 0 }; bool ready = false; uint32_t due = 0; int lost = 0, count = 0;
bool put(uint8_t dev, uint8_t reg, uint8_t v) { Wire.beginTransmission(dev); Wire.write(reg); Wire.write(v); return Wire.endTransmission() == 0; }
bool readMpu(float *a, float *g) {
  Wire.beginTransmission(MPU); Wire.write(0x3B); if (Wire.endTransmission(false) != 0 || Wire.requestFrom(MPU, (uint8_t)14) != 14) return false;
  int16_t r[7]; for (int i = 0; i < 7; i++) { const uint8_t h = Wire.read(); r[i] = (int16_t)((h << 8) | (uint8_t)Wire.read()); }
  for (int i = 0; i < 3; i++) { a[i] = r[i] / 16384.0f * 9.80665f; g[i] = r[4 + i] / 131.0f * 0.0174532925f; } turnAxes(a); turnAxes(g); return true;
}
// ${pwm ? T('Xuất xung: 12 kênh LEDC của ESP32, 50 lần mỗi giây, 16 bit', 'The pulses: 12 LEDC channels of the ESP32, 50 times a second, 16 bits') : T('Xuất xung: qua PCA9685, 50 lần mỗi giây, 12 bit', 'The pulses: through the PCA9685, 50 times a second, 12 bits')}
bool openServos() {
  if (!SERVOS_READY) return true;
  ${pwm ? 'for (int j = 0; j < 12; j++) if (!ledcAttach(SERVO[j].pin, 50, 16)) return false; return true;' : 'if (!put(PCA, 0x00, 0x10) || !put(PCA, 0xFE, 121) || !put(PCA, 0x00, 0x20)) return false; delay(5); return true;'}
}
void move(int j, float q) {
  if (!SERVOS_READY) return; float us = SERVO[j].middle + SERVO[j].sign * q * US_PER_RAD; if (us < 600) us = 600; if (us > 2400) us = 2400;
  ${pwm ? 'ledcWrite(SERVO[j].pin, (uint32_t)(us * 65536.0f / 20000.0f));' : 'const uint16_t n = (uint16_t)(us * 4096.0f / 20000.0f); Wire.beginTransmission(PCA); Wire.write(0x06 + 4 * SERVO[j].channel); Wire.write(0); Wire.write(0); Wire.write(n & 255); Wire.write(n >> 8); Wire.endTransmission();'}
}
void setup() {
  Serial.begin(115200); Wire.begin(); Wire.setClock(400000);
#ifdef ARDUINO_ARCH_ESP32
  Wire.setTimeOut(5); // ${T('dây lỏng thì bỏ qua sau 5 ms, không đứng chờ', 'with a loose wire give up after 5 ms instead of waiting')}
#endif
  if (!openServos()) { Serial.println("${pwm ? T('Khong mo duoc du 12 kenh PWM, xem lai so chan trong bang SERVO', 'Could not open 12 PWM channels, check the pins in the SERVO table') : T('Khong thay PCA9685 o dia chi 0x40', 'No PCA9685 at address 0x40')}"); return; }
  if (!put(MPU, 0x6B, 0x01) || !put(MPU, 0x1A, 0x03)) { Serial.println("${T('Khong thay MPU-6050 o dia chi 0x68', 'No MPU-6050 at address 0x68')}"); return; } delay(100);
  blocks::start(); for (int j = 0; j < 12; j++) move(j, blocks::S.q[j]); delay(1500);
  Serial.println("${T('De robot dung yen 2 giay...', 'Keep the robot still for 2 seconds...')}"); blocks::stillBegin(); int n = 0; for (int i = 0; i < 200; i++) { float a[3], g[3]; if (readMpu(a, g)) { blocks::stillAdd(a, g); n++; } delay(10); }
  if (n < 100) { Serial.println("${T('MPU-6050 doc loi, khong chay', 'The MPU-6050 does not read well, stopping here')}"); return; } blocks::stillEnd(); ready = true; due = micros(); Serial.println("${T('San sang. Go w: di, s: dung', 'Ready. Type w: walk, s: stop')}");
}
void loop() {
  if (!ready) return; while (Serial.available()) { const char c = Serial.read(); if (c == 'w') ask[0] = ${num(top(an)[0] / 1.2)}; if (c == 's') ask[0] = 0; }
  if ((int32_t)(micros() - due) < 0) return; due += 20000; if ((int32_t)(micros() - due) > 40000) due = micros(); // ${T('bị trễ thì bỏ qua, không chạy bù dồn dập', 'when late, skip ahead: no burst of steps to catch up')}
  float a[3], g[3];
  if (!readMpu(a, g)) { if (++lost > 10) ask[0] = ask[1] = ask[2] = 0; return; } lost = 0; // ${T('mất cảm biến 0,2 giây thì dừng đi', 'no sensor for 0.2 seconds: stop walking')}
  blocks::feel(a, g); if (fabsf(blocks::S.roll) > 1.05f || fabsf(blocks::S.pitch) > 1.05f) { ready = false; Serial.println("${T('Robot da nga (nghieng qua 60 do): dung cu dong. Bam nut reset de chay lai', 'The robot has fallen (more than 60 degrees): it stops moving. Press reset to start again')}"); return; }
  const float *q = blocks::step(ask); for (int j = 0; j < 12; j++) move(j, q[j]);
  if (!SERVOS_READY && ++count % 10 == 0) { Serial.print("${T('nghieng phai', 'right side down')} "); Serial.print(blocks::S.roll * 57.3f, 1); Serial.print("  ${T('chui dau', 'nose down')} "); Serial.print(blocks::S.pitch * 57.3f, 1); Serial.print("  "); for (int j = 0; j < 12; j++) { Serial.print(q[j] * 57.3f, 0); Serial.print(' '); } Serial.println(); }
}
`;
}

/** Every file of the download, by name. o: { name, block, out, drive: { kgcm, sec, like } or { times, tau, guess }, result, m } */
export function files(an, set, o) {
  const N = 'real2dsim_balance', r = o.result, pwm = o.out === 'pwm', D = o.drive, two = v => dec(+v.toFixed(1)), still = w => o.m?.still && !o.m.still.fell ? T(`${w}: ${two(o.m.still.tau)} N·m, ${said(100 * o.m.still.share, 0)}% sức.`, `${w}: ${two(o.m.still.tau)} N·m, ${said(100 * o.m.still.share, 0)}% of the limit.`) : '', hard = r?.on.peak && T(`Mô-men lớn nhất ở một khớp: ${two(r.on.peak)} N·m (${two(r.on.peak / KGCM)} kg·cm). Trung bình mỗi khớp gồng hết sức ${said(100 * r.on.full, 0)}% thời gian, khớp mệt nhất gồng trung bình ${said(100 * r.on.load, 0)}% sức lúc đi. Một cửa hàng khuyên dưới 50% nếu chạy lâu. Số lúc đi phụ thuộc nhiều vào độ cứng servo mà trang phải đoán, nên chạy vài phút rồi sờ thử servo có nóng không.${still(' Lúc đứng yên')}`, `Largest torque at a joint: ${two(r.on.peak)} N·m (${two(r.on.peak / KGCM)} kg·cm). On average a joint pulls with all it has ${said(100 * r.on.full, 0)}% of the time, and the hardest working one averages ${said(100 * r.on.load, 0)}% of its limit on the move. One shop says to stay below 50% for long runs. The number on the move depends a lot on how stiff a servo is, which the page has to guess, so run the robot for a few minutes and feel whether the servos get hot.${still(' Standing still')}`), sum = r && [T(`Bị xô ngang: không khối ${r.off.push}/${r.n.push} lượt được, có khối ${r.on.push}/${r.n.push}.`, `Shoved from the side: ${r.off.push} of ${r.n.push} runs go well without the block, ${r.on.push} of ${r.n.push} with it.`), T(`Lên dốc ${o.m.deg} độ: không khối ${r.off.slope}/${r.n.slope}, có khối ${r.on.slope}/${r.n.slope}.`, `Up a slope of ${o.m.deg} degrees: ${r.off.slope} of ${r.n.slope} without, ${r.on.slope} of ${r.n.slope} with.`), hard].filter(Boolean).join('\n');
  return { [`${N}/${N}.ino`]: sketch(an, set, o.name, o.out), [`${N}/blocks.h`]: header(an, set, o.block), 'README.txt': `${plain(o.name)}
[Experimental / Untested] ${T('Mã này chưa chạy trên robot thật nào. Mọi kết quả dưới đây là mô phỏng trên real2dsim.com.', 'This code has never run on a real robot. Every result below comes from the simulation on real2dsim.com.')}

${T('KẾT QUẢ MÔ PHỎNG', 'RESULTS IN SIMULATION')}
${sum || T('Chưa so có và không có khối cho robot này. Nên bấm Tự chỉnh trên trang trước khi nạp mã.', 'The robot was not yet compared with and without the block. Press Tune on the page before you flash this.')}

${T('NỐI DÂY', 'WIRING')}
${pwm ? T('MPU-6050: VCC vào 3V3, GND vào GND, SDA vào 21, SCL vào 22. Chỉ dùng được ESP32 thường.', 'MPU-6050: VCC to 3V3, GND to GND, SDA to 21, SCL to 22. Only a plain ESP32 will do.') : `${T('MPU-6050 và PCA9685 chung hai dây I2C: VCC vào 3V3, GND vào GND, SDA và SCL vào chân I2C của mạch.', 'MPU-6050 and PCA9685 share the two I2C wires: VCC to 3V3, GND to GND, SDA and SCL to the I2C pins of the board.')}
ESP32: SDA 21, SCL 22.   ESP32-C3: SDA 8, SCL 9.   ESP8266: SDA 4 (D2), SCL 5 (D1).`}
${pwm ? `${T('Dây tín hiệu 12 servo', 'Signal wires of the 12 servos')}: ${order(an, set).map((j, i) => `${plain(j.name)} GPIO ${PINS[i]}`).join(', ')}.` : T('Dây tín hiệu servo vào kênh 0 tới 11 của PCA9685, đúng thứ tự trong bảng SERVO.', 'Signal wires of the servos to channels 0 to 11 of the PCA9685, in the order of the SERVO table.')}
${T('Nguồn servo đi dây riêng, đủ to, qua một mạch chia nguồn. Đừng cho dòng servo chạy qua ESP32 hay qua mạch PCA9685. Nối chung GND.', 'Give the servos their own supply over thick wires and a power distribution board. Do not run their current through the ESP32 or the PCA9685 board. Join the grounds.')}
${T('TowerPro ghi dòng khóa MG996R là 1,4 A, chưa nêu điện áp đo. Nếu cả 12 servo cùng khóa, ước tính 16,8 A. Kiểm tra dòng thực và dự phòng khi chọn nguồn.', 'TowerPro lists 1.4 A at stall for the MG996R with no test voltage. Twelve simultaneous stalls would draw an estimated 16.8 A. Measure your servos and allow headroom.')}

${T('CÁC BƯỚC', 'STEPS')}
1. ${T(`Mở ${N}/${N}.ino bằng Arduino IDE, chọn mạch, nạp. Không cần cài thư viện.`, `Open ${N}/${N}.ino in the Arduino IDE, pick your board, upload. No library to install.`)}
2. ${T('Mở Serial Monitor 115200. Nghiêng mạch bằng tay: nghiêng sang phải thì số đầu dương, chúi đầu xuống thì số sau dương. Sai chiều thì sửa turnAxes.', 'Open the Serial Monitor at 115200. Tilt the board by hand: right side down makes the first number positive, nose down makes the second one positive. If not, correct turnAxes.')}
3. ${T('Điền bảng SERVO cho từng khớp. Góc 0 và chiều dương theo file URDF của robot.', 'Fill in the SERVO table joint by joint. Zero and the positive direction are those of the robot’s URDF.')}
4. ${T('Kê robot lên giá, đổi SERVOS_READY thành true, nạp lại, xem robot đứng đúng thế chưa rồi mới gõ w.', 'Put the robot on a stand, set SERVOS_READY to true, upload again, and check the stance before you type w.')}

${T('KHÁC GÌ VỚI MÔ PHỎNG', 'WHERE THE REAL ROBOT WILL DIFFER')}
${set.mass_in_file === undefined ? T(`Trang giả định robot nặng ${two(set.mass)} kg, theo file URDF. Cân robot thật, tính cả pin. Nếu khác số này thì nhập lại trên trang rồi chấm lại.`, `The page assumes a robot of ${two(set.mass)} kg, as its URDF says. Weigh the real one with its battery. If it differs, type that weight on the page and judge again.`) : T(`Trang giả định robot nặng ${two(set.mass)} kg, số bạn nhập, chia cho các phần theo tỉ lệ trong file URDF. Lắp thêm đồ nặng thì cân và chấm lại.`, `The page assumes a robot of ${two(set.mass)} kg, as you typed, shared among the parts as in the URDF. If you add something heavy, weigh it and judge again.`)}
${D.kgcm ? T(`Trang giả định servo ${two(D.kgcm)} kg·cm, ${said(D.sec, 2)} giây cho 60 độ khi không tải, càng quay nhanh kéo càng yếu${D.like ? `, như ${D.like}` : ''}. Servo yếu hơn thì kết quả kém hơn, có thể không đi nổi.`, `The page assumes servos of ${two(D.kgcm)} kg·cm that take ${said(D.sec, 2)} s for 60 degrees without a load and pull less the faster they turn${D.like ? `, like the ${D.like}` : ''}. Weaker servos do worse, or cannot walk at all.`) : T(`Trang giả định khớp khỏe nhất gồng được ${two(D.tau)} N·m${D.guess ? ' (số trang đoán, file robot không ghi số hợp lý)' : ' (theo file robot)'} và giữ góc cứng gấp ${D.times} lần mức đoán theo cân nặng robot. Động cơ yếu hơn thì kết quả kém hơn.`, `The page assumes that the strongest joint pulls ${two(D.tau)} N·m${D.guess ? ' (guessed by the page, the robot file has no sensible number)' : ' (from the robot file)'} and that joints hold their angle ${D.times} times stiffer than it guesses from the weight. Weaker motors do worse.`)}
${D.kgcm ? T('Chưa ai đo: servo lệch bao nhiêu độ mới ra hết lực. Trang lấy 2 độ. Độ trễ và độ rơ của servo chưa tính.', 'Nobody measured how far off a servo has to be before it pulls with all it has. The page takes 2 degrees. Delay and play are left out.') : T('Độ trễ và độ rơ của động cơ chưa tính.', 'Delay and play of the motors are left out.')}
${T('MPU được mô phỏng với độ lệch và độ rung theo tờ dữ liệu của InvenSense. Rung động của servo thật chưa tính.', 'The MPU is simulated with the offset and noise of its InvenSense data sheet. The shaking of real servos is not.')}
` };
}
