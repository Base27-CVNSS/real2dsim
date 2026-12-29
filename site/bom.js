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

// Bill of Materials (BOM) generator, risk checker, preview modal renderer, and text/CSV/Markdown/TXT exporters.
import { T, num } from './lib/lang.js';
import { PARTS } from './lib/electric.js';
import { readSupply, wire } from './lib/supply.js';
import { SENSORS } from './lib/sensors.js';
import { actuatorCount } from './setup_store.js';
import { lookupPart, partName } from './component_catalog.js';
import { faults } from './supply.js';
import { part } from './frame.js';
import { MEANS, sensing } from './sensing.js';

export const GENUINE_NOTICE = {
  vi: 'KHUYẾN NGHỊ KỸ THUẬT: Để hệ thống ngoài thực tế vận hành ổn định và đạt độ tương đồng cao nhất với kết quả mô phỏng trên real2Dsim, khuyến nghị mua linh kiện chính hãng, đúng mã nhà sản xuất (Part Number) và đúng thông số định mức (đặc biệt với động cơ, pin dòng xả cao, mạch hạ áp và dây nguồn đúng tiết diện AWG). Linh kiện không rõ nguồn gốc thường bị sai lệch nội trở, dòng chịu tải và mô-men thực tế, dễ gây sụt áp, mất điều khiển hoặc cháy hỏng khác với tính toán mô phỏng.',
  en: 'ENGINEERING RECOMMENDATION: To achieve reliable real-world operation and the closest match to real2Dsim simulation results, we strongly recommend purchasing genuine components matching the exact manufacturer Part Number and rated specifications (especially actuators, high-discharge batteries, voltage regulators, and true-gauge AWG silicone wiring). Counterfeit or off-spec parts often exhibit higher internal resistance, lower stall torque, and lower current capacity, leading to unexpected voltage sag, control instability, or hardware failure.',
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Collect structured BOM data and hardware risks from current simulation state S. */
export function buildBom(S) {
  const botName = S.bot?.name || T('Chưa rõ robot', 'Unknown robot');
  const totalJoints = S.set?.joints?.length || 0;
  const driven = actuatorCount(S);
  const massKg = S.set?.mass ?? S.parsed?.mass ?? null;
  const kindLabel = ({ quad: T('Robot 4 chân', 'Quadruped'), biped: T('Robot 2 chân', 'Humanoid / Biped'), wheels: T('Xe 4 bánh / có bánh xe', 'Wheeled robot') })[S.kind] || T('Robot tùy chỉnh', 'Custom robot');
  const c = S.opt?.power ? readSupply(S.opt.power) : null;
  const w = c ? wire(c, driven) : null;
  const items = [];
  const risks = [];

  // 1. Robot frame reference
  const jointSummary = S.set?.wheels
    ? T(`${driven} bánh chủ động (${totalJoints} khớp URDF)`, `${driven} driven wheels (${totalJoints} URDF joints)`)
    : driven !== totalJoints && totalJoints
      ? T(`${driven} khớp truyền động chân / ${totalJoints} tổng khớp URDF`, `${driven} driven leg joints / ${totalJoints} total URDF joints`)
      : T(`${driven} khớp truyền động`, `${driven} driven joints`);
  items.push({
    group: T('Khung robot tham chiếu', 'Reference robot frame'),
    name: botName,
    manufacturer: S.bot?.sample ? T('Mẫu sẵn trên real2Dsim', 'Built-in real2Dsim model') : T('URDF của người dùng', 'User URDF'),
    partNumber: S.bot?.id || 'custom-urdf',
    qty: '1',
    specs: `${kindLabel} · ${massKg != null ? `${num(massKg, 2)} kg` : T('chưa ghi khối lượng', 'mass not set')} · ${jointSummary}`,
    note: c?.plus ? T('Khối lượng mô phỏng đã cộng thêm pin và mạch hạ áp.', 'Simulated mass includes battery and regulators.') : T('Kiểm tra cân nặng thực tế cả khung, pin và gá cảm biến.', 'Verify real-world total mass including frame, battery and mounts.'),
  });

  // 2. Motors / Actuators
  if (c && w) {
    if (c.motor === 'own') {
      const o = c.own_servo;
      items.push({
        group: T('Động cơ / Servo', 'Actuators / Motors'),
        name: T('Động cơ tự nhập thông số', 'Custom-spec actuator'),
        manufacturer: T('Tự nhập', 'User specified'),
        partNumber: 'CUSTOM',
        qty: String(driven),
        specs: `${num(o.kgcm, 1)} kg·cm @ ${num(o.volt, 1)} V · ${num(o.sec, 2)} s/60° · ${num(o.amp, 1)} A · ${num(o.kg, 2)} ${T('kg/cái', 'kg each')}`,
        note: T('Người dùng tự nhập thông số; cần chọn đúng linh kiện thực tế đạt hoặc vượt mức này.', 'User-entered specs; source real actuators meeting or exceeding these ratings.'),
      });
    } else {
      const cat = lookupPart(c.motor);
      const unitSpec = w.M.small
        ? `${num(w.M.kgcm(w.rail), 0)} kg·cm @ ${num(w.rail, 1)} V · ${num(w.M.kg * 1000, 0)} ${T('g/cái', 'g each')}`
        : `${num(w.M.stall(w.rail), 1)} N·m peak @ ${num(w.rail, 1)} V · ${num(w.M.kg * 1000, 0)} ${T('g/cái', 'g each')}`;
      items.push({
        group: T('Động cơ / Servo', 'Actuators / Motors'),
        name: cat ? partName(cat) : w.M.name,
        manufacturer: cat?.manufacturer || '—',
        partNumber: cat?.partNumber || c.motor,
        qty: String(driven),
        specs: `${unitSpec} (${T(`tổng ${num(driven * w.M.kg, 2)} kg`, `total ${num(driven * w.M.kg, 2)} kg`)})`,
        note: T(`Tính theo đúng ${driven} khớp chủ động của ${botName}.`, `Quantity matched to ${driven} active driven joints on ${botName}.`),
      });
    }

    // 3. Battery
    if (c.battery === 'own') {
      const b = c.own_battery;
      items.push({
        group: T('Pin nguồn', 'Battery pack'),
        name: T(`Pin LiPo tự nhập ${b.cells}S ${Math.round(b.ah * 1000)}mAh`, `Custom LiPo ${b.cells}S ${Math.round(b.ah * 1000)}mAh`),
        manufacturer: T('Tự nhập', 'User specified'),
        partNumber: 'CUSTOM-LIPO',
        qty: T('1 bộ', '1 pack'),
        specs: `${b.cells}S (${num(b.cells * 3.7, 1)} V) · ${num(b.ah, 2)} Ah · ${num(b.amps, 0)} A · ${num(b.mohm, 0)} mΩ · SOC ${num(100 * c.charge, 0)}%`,
        note: T('Dùng giắc chống ngược cực XT30/XT60/XT90 tương ứng dòng đỉnh.', 'Use keyed XT30/XT60/XT90 connectors rated for peak current.'),
      });
    } else {
      const cat = lookupPart(c.battery);
      const b = PARTS.batteries[c.battery];
      items.push({
        group: T('Pin nguồn', 'Battery pack'),
        name: cat ? partName(cat) : b.name,
        manufacturer: cat?.manufacturer || 'MaxAmps',
        partNumber: cat?.partNumber || c.battery,
        qty: T('1 bộ', '1 pack'),
        specs: `${b.cells}S (${num(w.B.nominal, 1)} V) · ${Math.round(b.ah * 1000)} mAh · ${num(b.amps, 0)} A · ${num(b.kg, 2)} kg · SOC ${num(100 * c.charge, 0)}%`,
        note: T('Kèm mạch/còi báo áp thấp 3,5 V/cell và sạc cân bằng.', 'Pair with a 3.5 V/cell low-voltage alarm and balance charger.'),
      });
    }

    // 4. BEC / Buck Regulator
    if (!c.rail) {
      items.push({
        group: T('Mạch hạ áp động cơ (BEC/Buck)', 'Motor regulator (BEC/Buck)'),
        name: T('Nối thẳng vào pin (không dùng mạch hạ áp)', 'Direct from battery (no motor regulator)'),
        manufacturer: '—',
        partNumber: 'DIRECT',
        qty: '0',
        specs: `${T('Điện áp nguồn', 'Supply voltage')}: ${num(w.B.nominal, 1)} V (${T('đầy', 'full')} ${num(w.full, 1)} V)`,
        note: T('Chỉ an toàn nếu động cơ hỗ trợ trực tiếp dải điện áp đầy của pin.', 'Safe only if actuators are rated for the full charged battery voltage.'),
      });
    } else {
      const r = PARTS.rails[c.rail];
      const cat = lookupPart(c.rail);
      const jumperNote = c.rail === 'ubec6' || c.rail === 'ubec7'
        ? T(`Đặt jumper đầu ra ở mức ${num(r.volt, 1)} V.`, `Set output jumper to ${num(r.volt, 1)} V.`)
        : T('Đảm bảo tản nhiệt và đấu dây đúng tiết diện ở cả đầu vào lẫn đầu ra.', 'Ensure adequate cooling and wire gauge on both input and output.');
      items.push({
        group: T('Mạch hạ áp động cơ (BEC/Buck)', 'Motor regulator (BEC/Buck)'),
        name: cat ? partName(cat) : r.name,
        manufacturer: cat?.manufacturer || '—',
        partNumber: cat?.partNumber || c.rail,
        qty: '1',
        specs: `${T('Ra', 'Out')} ${num(r.volt, 1)} V · ${num(r.amps, 1)} A ${T('liên tục', 'cont.')} (${num(r.peak, 0)} A ${T('đỉnh', 'peak')}) · ${num(r.kg * 1000, 0)} g`,
        note: jumperNote,
      });
    }

    // 5. MCU & Controller Power
    if (c.board === 'own') {
      const r5 = lookupPart('d24v50f5');
      items.push({
        group: T('Mạch điều khiển & Nguồn mạch', 'Controller board & MCU power'),
        name: T('Nguồn 5 V riêng cho MCU (Pololu D24V50F5)', 'Dedicated 5 V MCU supply (Pololu D24V50F5)'),
        manufacturer: r5?.manufacturer || 'Pololu',
        partNumber: r5?.partNumber || '2851',
        qty: '1',
        specs: `${T('Tải mạch điều khiển', 'MCU load')}: ${num(c.load5, 1)} A @ 5.0 V (${T('tách riêng nhánh động cơ', 'isolated from motor rail')})`,
        note: T('Dùng với ESP32 / Arduino / SBC (Raspberry Pi, Jetson). Vẫn phải nối chung GND với nguồn động cơ.', 'Works with ESP32 / Arduino / SBC. Still requires common GND with motor power.'),
      });
    } else {
      items.push({
        group: T('Mạch điều khiển & Nguồn mạch', 'Controller board & MCU power'),
        name: T('Mạch điều khiển dùng chung nguồn động cơ', 'Controller sharing motor power rail'),
        manufacturer: '—',
        partNumber: 'SHARED-RAIL',
        qty: '1',
        specs: `${T('Tải mạch điều khiển', 'MCU load')}: ${num(c.load5, 1)} A`,
        note: T('Cảnh báo: khi động cơ kéo sụt áp, mạch điều khiển sẽ tự khởi động lại. Nên tách mạch 5 V riêng.', 'Warning: motor voltage sag can brown out and reboot the MCU. Prefer a separate 5 V buck.'),
      });
    }

    // 6. Power Wiring
    const wireCat = lookupPart(c.wire);
    const totalLen = num(c.length * 2, 1);
    items.push({
      group: T('Dây dẫn nguồn', 'Power wiring'),
      name: wireCat ? partName(wireCat) : PARTS.wires[c.wire].name,
      manufacturer: wireCat?.manufacturer || 'Silicone Tinned Copper',
      partNumber: wireCat?.partNumber || c.wire.toUpperCase(),
      qty: T(`${totalLen} m tổng (${num(c.length, 1)} m/chiều × 2 dây +/−)`, `${totalLen} m total (${num(c.length, 1)} m one-way × 2 leads +/−)`),
      specs: `${PARTS.wires[c.wire].name} · ${num(PARTS.wires[c.wire].ohm * 1000, 1)} mΩ/m`,
      note: T('Nên dùng dây lõi đồng mềm mạ thiếc bọc Silicone chịu nhiệt (UL3135), tránh dây nhôm mạ đồng.', 'Use flexible tinned-copper heat-resistant silicone wire (UL3135); avoid copper-clad aluminum.'),
    });

    // Collect hardware risks from real simulation checks
    for (const [title, detail] of faults(w)) risks.push(detail ? `${title}. ${detail}` : title);
    if (c.board === 'shared') {
      risks.push(T('Mạch điều khiển đang ăn chung nguồn động cơ, dễ sụt áp và khởi động lại giữa chừng.', 'Controller shares the motor power rail, prone to brownout reboots under load.'));
    }
    if (massKg != null) {
      if (c.motor === 'mg996r' && massKg > 3.5) {
        risks.push(T(`Động cơ MG996R quá yếu so với khối lượng robot (${num(massKg, 1)} kg).`, `MG996R servos are undersized for this robot mass (${num(massKg, 1)} kg).`));
      } else if (c.motor === 'ak60' && massKg > 22) {
        risks.push(T(`Động cơ AK60-6 có thể quá tải liên tục với robot nặng ${num(massKg, 1)} kg.`, `AK60-6 actuators may overheat under continuous load at ${num(massKg, 1)} kg.`));
      }
    }
  } else {
    items.push({
      group: T('Hệ truyền động & Nguồn điện', 'Actuators & Power'),
      name: T('Đang dùng nguồn điện hoàn hảo (chưa chọn phần cứng thật)', 'Perfect simulated supply (real hardware not configured)'),
      manufacturer: '—',
      partNumber: 'IDEAL',
      qty: String(driven),
      specs: T(`Số khớp truyền động cần động cơ: ${driven}`, `Driven joints needing actuators: ${driven}`),
      note: T('Mở Phần cứng → Động cơ và bấm “Lắp động cơ và pin thật” để mô phỏng và xuất mã linh kiện cụ thể.', 'Open Hardware → Motors and press “Fit real motors and a battery” to select and validate real part numbers.'),
    });
  }

  // 7. Sensors, each with what the robot does with it
  const eyes = sensing(S);
  for (const o of eyes) {
    const s = SENSORS[o.id];
    const cat = lookupPart(o.id);
    items.push({
      group: T('Cảm biến', 'Sensor'),
      name: cat ? partName(cat) : s.name,
      manufacturer: cat?.manufacturer || '—',
      partNumber: cat?.partNumber || o.id.toUpperCase(),
      qty: '1',
      specs: `${s.max ? `${T('Tầm đo', 'Range')} ${num(s.max, 1)} m · ` : ''}${num(s.hz, s.hz % 1 ? 1 : 0)} Hz`,
      note: [MEANS()[o.job], cat ? T(cat.wiringNote[0], cat.wiringNote[1]) : ''].filter(Boolean).join(' '),
    });
  }
  if (!eyes.length) {
    items.push({
      group: T('Cảm biến', 'Sensor'),
      name: T('Chưa gắn cảm biến ngoài', 'No external sensor attached'),
      manufacturer: '—',
      partNumber: 'NONE',
      qty: '0',
      specs: '—',
      note: T('Có thể gắn thêm LiDAR / Depth / ToF / IMU ở mục Phần cứng → Cảm biến.', 'Optional: attach LiDAR, depth camera, ToF, or IMU under Hardware → Sensors.'),
    });
  }

  // Mandatory wiring & firmware checklist
  const checklist = [
    {
      label: T('Nối chung GND (mạch điều khiển ↔ nguồn động cơ)', 'Common GND (controller ↔ motor supply)'),
      ok: !c || c.gnd,
      value: !c ? T('Chưa bật phần cứng thật', 'Real hardware off') : c.gnd ? T('Đã bật. Bắt buộc nối dây GND chung ngoài thực tế.', 'Enabled. Tie GND physically on the robot.') : T('Chưa nối (nguy hiểm: động cơ sẽ nhận lệnh loạn).', 'Not connected (dangerous: motors receive garbled commands).'),
    },
    {
      label: T('Tự bảo vệ trong firmware (giảm tải, ngắt khi tụt áp hoặc quá nhiệt)', 'Firmware self-protection (derate or cutoff on brownout or overheat)'),
      ok: !c || c.guard,
      value: !c ? T('Chưa bật phần cứng thật', 'Real hardware off') : c.guard ? T('Đã bật. Cần viết phần ngắt bảo vệ tương ứng trong firmware thật.', 'Enabled. Add matching cutoffs in real firmware.') : T('Đang tắt. Nên bật kiểm thử và viết phần ngắt bảo vệ trong firmware.', 'Off. Enable in testing and add matching cutoffs in firmware.'),
    },
    {
      label: T('Cộng khối lượng pin & mạch hạ áp vào cân nặng mô phỏng', 'Battery & regulator mass included in simulation weight'),
      ok: true,
      value: !c ? '—' : c.plus ? T(`Có (+${num(w.kg, 2)} kg)`, `Yes (+${num(w.kg, 2)} kg)`) : T(`Chưa cộng (${num(w.kg, 2)} kg)`, `Not added (${num(w.kg, 2)} kg)`),
    },
  ];

  return {
    botName,
    robotSlug: (S.bot?.id || 'robot').replace(/[^a-z0-9_-]/gi, '_'),
    driven,
    totalJoints,
    massKg,
    items,
    checklist,
    risks,
    notice: T(GENUINE_NOTICE.vi, GENUINE_NOTICE.en),
  };
}

/** Render HTML for the BOM Preview Modal. */
export function renderBomModal(S) {
  const b = buildBom(S);
  const riskHtml = b.risks.length
    ? `<div class="bad" role="alert"><p><b>${T('Cấu hình này đang có rủi ro phần cứng trong mô phỏng — nên kiểm tra và sửa trước khi đặt mua thật.', 'This configuration has hardware risks in simulation — review and fix them before ordering real parts.')}</b></p><ul>${b.risks.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`
    : '';
  const rows = b.items.map(i => `<tr>
    <th scope="row"><b>${esc(i.group)}</b><small>${esc(i.name)}</small></th>
    <td>${esc(i.manufacturer)}<small><code>${esc(i.partNumber)}</code></small></td>
    <td class="bom-qty">${esc(i.qty)}</td>
    <td>${esc(i.specs)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</td>
  </tr>`).join('');
  const checkRows = b.checklist.map(c => `<li><b>${esc(c.label)}</b><span class="tag ${c.ok ? '' : 'red'}">${c.ok ? T('Đạt', 'OK') : T('Rủi ro', 'Risk')}</span><small>${esc(c.value)}</small></li>`).join('');
  const body = `${riskHtml}
    <div class="bom-wrap">
      <table class="bom-table">
        <thead><tr>
          <th scope="col">${T('Hạng mục / Linh kiện', 'Category / Component')}</th>
          <th scope="col">${T('Hãng / Part Number', 'Maker / Part Number')}</th>
          <th scope="col">${T('SL', 'Qty')}</th>
          <th scope="col">${T('Thông số & Ghi chú', 'Specs & Notes')}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    ${part(T('Checklist đấu nối & firmware bắt buộc', 'Mandatory wiring & firmware checklist'), `<ul class="lines">${checkRows}</ul>`)}
    <div class="bom-notice" role="note"><p>${esc(b.notice)}</p></div>`;
  const foot = `<button type="button" class="go" id="bomCopy">${T('Sao chép danh sách', 'Copy list')}</button>
    <button type="button" id="bomCsv">${T('Tải file .csv', 'Download .csv')}</button>
    <button type="button" id="bomMd">${T('Tải file .md', 'Download .md')}</button>
    <button type="button" id="bomTxt">${T('Tải file .txt', 'Download .txt')}</button>`;
  return { title: T('Danh sách linh kiện (BOM)', 'Bill of Materials (BOM)'), body, foot, bom: b };
}

/** Clean aligned plain-text export for Zalo / Word / Notes / .txt. */
export function formatBomText(S) {
  const b = buildBom(S);
  const out = [
    `REAL2DSIM — ${T('DANH SÁCH LINH KIỆN (BOM)', 'BILL OF MATERIALS (BOM)')}`,
    `${T('Robot tham chiếu', 'Reference robot')}: ${b.botName} (${b.massKg != null ? `${num(b.massKg, 2)} kg, ` : ''}${b.driven} ${T('khớp chủ động', 'driven joints')})`,
    '='.repeat(72),
  ];
  if (b.risks.length) {
    out.push('');
    out.push(`[!] ${T('CẢNH BÁO RỦI RO PHẦN CỨNG: Cấu hình này đang có rủi ro trong mô phỏng — nên kiểm tra và sửa trước khi đặt mua thật:', 'HARDWARE RISK WARNING: This setup has risks in simulation — review and fix before ordering real parts:')}`);
    for (const r of b.risks) out.push(`    - ${r}`);
  }
  out.push('');
  for (const [idx, i] of b.items.entries()) {
    out.push(`${idx + 1}. ${i.group}: ${i.name}`);
    out.push(`   ${T('Hãng', 'Maker')}: ${i.manufacturer} | Part Number: ${i.partNumber} | ${T('Số lượng', 'Qty')}: ${i.qty}`);
    out.push(`   ${T('Thông số', 'Specs')}: ${i.specs}`);
    if (i.note) out.push(`   ${T('Ghi chú', 'Note')}: ${i.note}`);
  }
  out.push('');
  out.push(T('CHECKLIST ĐẤU NỐI & FIRMWARE BẮT BUỘC:', 'MANDATORY WIRING & FIRMWARE CHECKLIST:'));
  for (const c of b.checklist) out.push(`- [${c.ok ? 'OK' : '!'}] ${c.label}: ${c.value}`);
  out.push('');
  out.push('-'.repeat(72));
  out.push(b.notice);
  return out.join('\n') + '\n';
}

/** Structured Markdown export (.md). */
export function formatBomMarkdown(S) {
  const b = buildBom(S);
  const cell = s => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const out = [
    `# ${T('Danh sách linh kiện (BOM)', 'Bill of Materials (BOM)')} — ${b.botName}`,
    '',
    `- **${T('Robot tham chiếu', 'Reference robot')}:** ${b.botName}`,
    `- **${T('Khối lượng ước tính', 'Estimated mass')}:** ${b.massKg != null ? `${num(b.massKg, 2)} kg` : '—'}`,
    `- **${T('Số khớp truyền động', 'Driven joints')}:** ${b.driven}${b.totalJoints && b.totalJoints !== b.driven ? ` (${b.totalJoints} URDF)` : ''}`,
    '',
  ];
  if (b.risks.length) {
    out.push(`> **${T('CẢNH BÁO RỦI RO PHẦN CỨNG', 'HARDWARE RISK WARNING')}:** ${T('Cấu hình này đang có rủi ro phần cứng trong mô phỏng — nên kiểm tra và sửa trước khi đặt mua thật.', 'This configuration has hardware risks in simulation — review and fix them before ordering real parts.')}`);
    for (const r of b.risks) out.push(`> - ${r}`);
    out.push('');
  }
  out.push(`| ${T('Hạng mục', 'Category')} | ${T('Linh kiện', 'Component')} | ${T('Hãng', 'Manufacturer')} | Part Number | ${T('Số lượng', 'Qty')} | ${T('Thông số', 'Specs')} | ${T('Ghi chú', 'Notes')} |`);
  out.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const i of b.items) {
    out.push(`| ${cell(i.group)} | ${cell(i.name)} | ${cell(i.manufacturer)} | \`${cell(i.partNumber)}\` | ${cell(i.qty)} | ${cell(i.specs)} | ${cell(i.note)} |`);
  }
  out.push('');
  out.push(`## ${T('Checklist đấu nối & firmware bắt buộc', 'Mandatory wiring & firmware checklist')}`);
  out.push('');
  for (const c of b.checklist) out.push(`- [${c.ok ? 'x' : ' '}] **${c.label}:** ${c.value}`);
  out.push('');
  out.push('---');
  out.push('');
  out.push(`> ${b.notice}`);
  return out.join('\n') + '\n';
}

/** UTF-8 BOM CSV export (.csv) so Microsoft Excel opens Vietnamese without garbled characters. */
export function formatBomCsv(S) {
  const b = buildBom(S);
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const lines = [
    [T('Hạng mục', 'Category'), T('Linh kiện', 'Component'), T('Hãng', 'Manufacturer'), 'Part Number', T('Số lượng', 'Qty'), T('Thông số', 'Specs'), T('Ghi chú', 'Notes')].map(q).join(','),
  ];
  for (const i of b.items) {
    lines.push([i.group, i.name, i.manufacturer, i.partNumber, i.qty, i.specs, i.note].map(q).join(','));
  }
  lines.push('');
  lines.push([T('Checklist bắt buộc', 'Mandatory checklist'), T('Trạng thái', 'Status'), T('Chi tiết', 'Details'), '', '', '', ''].map(q).join(','));
  for (const c of b.checklist) {
    lines.push([c.label, c.ok ? T('Đạt', 'OK') : T('Rủi ro', 'Risk'), c.value, '', '', '', ''].map(q).join(','));
  }
  if (b.risks.length) {
    lines.push('');
    for (const r of b.risks) lines.push([T('Cảnh báo rủi ro', 'Hardware risk'), r, '', '', '', '', ''].map(q).join(','));
  }
  lines.push('');
  lines.push([T('Khuyến nghị chính hãng', 'Genuine parts notice'), b.notice, '', '', '', '', ''].map(q).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
