// DroneLab VN modification: use the TowerPro MG996R product specifications.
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

// Standardized catalog of real hardware components (motors, batteries, BEC/buck regulators,
// microcontrollers, power wiring, and sensors) with local photo paths, part numbers,
// core specs, practical wiring notes, and official datasheet links.
import { T } from './lib/lang.js';
import { PARTS } from './lib/electric.js';
import { SENSORS } from './lib/sensors.js';
import { PHOTO_OF } from './component_photos.js';
import { photoInfo } from './frame.js';

const P = PARTS;

export const CATALOG = {
  // ---- Servos & Brushless Motors ----
  kg35: {
    id: 'kg35', category: 'motor', name: 'DS3235 35kg Digital Servo',
    manufacturer: 'DSSERVO', partNumber: 'DS3235SG-270',
    imagePath: 'assets/components/kg35.webp',
    keySpecs: [
      [['Điện áp làm việc', 'Operating voltage'], ['5,0 – 7,4 V (tối ưu 7,4 V)', '5.0 – 7.4 V (rated at 7.4 V)']],
      [['Mô-men khóa', 'Stall torque'], ['29 kg·cm @ 5 V · 35 kg·cm @ 7,4 V', '29 kg·cm @ 5 V · 35 kg·cm @ 7.4 V']],
      [['Tốc độ không tải', 'No-load speed'], ['0,11 giây / 60° @ 7,4 V', '0.11 s / 60° @ 7.4 V']],
      [['Kích thước & khối lượng', 'Size & mass'], ['40 × 20 × 38,5 mm · 60 g', '40 × 20 × 38.5 mm · 60 g']],
    ],
    wiringNote: [
      'Cấp nguồn qua mạch hạ áp 6–7,4 V dòng cao (≥ 15 A cho 12 servo), nối chung dây đen/nâu (GND) về mạch điều khiển và gắn thêm tụ hóa 1000–2200 µF sát thanh nguồn.',
      'Power through a high-current 6–7.4 V BEC (≥ 15 A for 12 servos), tie the brown/black GND wire to the controller ground, and place a 1000–2200 µF capacitor near the servo rail.',
    ],
    datasheetUrl: P.servos.kg35.url,
  },
  kg25: {
    id: 'kg25', category: 'motor', name: 'DS3225 25kg Digital Servo',
    manufacturer: 'DSSERVO', partNumber: 'DS3225MG',
    imagePath: 'assets/components/kg25.webp',
    keySpecs: [
      [['Điện áp làm việc', 'Operating voltage'], ['4,8 – 6,8 V', '4.8 – 6.8 V']],
      [['Mô-men khóa', 'Stall torque'], ['24,5 kg·cm @ 5 V · 28 kg·cm @ 6,8 V', '24.5 kg·cm @ 5 V · 28 kg·cm @ 6.8 V']],
      [['Tốc độ không tải', 'No-load speed'], ['0,14 giây / 60° @ 6,8 V', '0.14 s / 60° @ 6.8 V']],
      [['Kích thước & khối lượng', 'Size & mass'], ['40 × 20 × 40,5 mm · 60 g', '40 × 20 × 40.5 mm · 60 g']],
    ],
    wiringNote: [
      'Không cắm thẳng pin 2S đầy (8,4 V) vì vượt ngưỡng 6,8 V của hãng; nên dùng mạch hạ áp 6 V và nối chung GND với ESP32/Arduino.',
      'Do not connect straight to a full 2S LiPo (8.4 V) since it exceeds the 6.8 V limit; use a 6 V regulator and tie GND to the microcontroller.',
    ],
    datasheetUrl: P.servos.kg25.url,
  },
  mg996r: {
    id: 'mg996r', category: 'motor', name: 'MG996R High-Torque Servo',
    manufacturer: 'TowerPro', partNumber: 'MG996R',
    imagePath: 'assets/components/mg996r.webp',
    keySpecs: [
      [['Điện áp làm việc', 'Operating voltage'], ['4,8 – 6,6 V', '4.8 – 6.6 V']],
      [['Mô-men khóa', 'Stall torque'], ['9,4 kg·cm @ 4,8 V · 11 kg·cm @ 6 V', '9.4 kg·cm @ 4.8 V · 11 kg·cm @ 6 V']],
      [['Dòng khóa', 'Stall current'], ['1,4 A (hãng không ghi điện áp đo)', '1.4 A (test voltage unspecified)']],
      [['Kích thước & khối lượng', 'Size & mass'], ['40,7 × 19,7 × 42,9 mm · 55 g', '40.7 × 19.7 × 42.9 mm · 55 g']],
    ],
    wiringNote: [
      'Chân nguồn đỏ/nâu dễ bị sụt áp nếu dùng dây cắm breadboard; hàn dây nguồn riêng, không lấy điện từ chân 5V của Arduino Uno.',
      'Avoid breadboard jumpers for servo power; wire a dedicated 6 V rail and never draw servo current from an Arduino Uno 5V pin.',
    ],
    datasheetUrl: P.servos.mg996r.url,
  },
  ak60: {
    id: 'ak60', category: 'motor', name: 'CubeMars AK60-6 V3.0 KV80',
    manufacturer: 'CubeMars', partNumber: 'AK60-6-V3.0-KV80',
    imagePath: 'assets/components/ak60.webp',
    keySpecs: [
      [['Điện áp & giao tiếp', 'Voltage & bus'], ['24 V (6S LiPo) · CAN bus', '24 V (6S LiPo) · CAN bus']],
      [['Mô-men định mức / đỉnh', 'Rated / peak torque'], ['3,0 N·m / 9,0 N·m (hộp số 6:1)', '3.0 N·m / 9.0 N·m (6:1 gear)']],
      [['Tốc độ không tải', 'No-load speed'], ['320 rpm @ 24 V', '320 rpm @ 24 V']],
      [['Kích thước & khối lượng', 'Size & mass'], ['Ø79 × 43 mm · 380 g', 'Ø79 × 43 mm · 380 g']],
    ],
    wiringNote: [
      'Đấu điện trở đầu cuối 120 Ω ở hai đầu bus CAN, dùng dây xoắn đôi CAN-H/CAN-L và nối chung GND giữa bộ chuyển USB-CAN với nguồn 24 V.',
      'Terminate both ends of the CAN bus with 120 Ω resistors, use twisted-pair CAN-H/CAN-L wiring, and share GND between the CAN adapter and 24 V supply.',
    ],
    datasheetUrl: P.motors.ak60.url,
  },
  ak70: {
    id: 'ak70', category: 'motor', name: 'CubeMars AK70-10 KV100',
    manufacturer: 'CubeMars', partNumber: 'AK70-10-KV100',
    imagePath: 'assets/components/ak70.webp',
    keySpecs: [
      [['Điện áp & giao tiếp', 'Voltage & bus'], ['24 V (6S LiPo) · CAN bus', '24 V (6S LiPo) · CAN bus']],
      [['Mô-men định mức / đỉnh', 'Rated / peak torque'], ['8,3 N·m / 24,8 N·m (hộp số 10:1)', '8.3 N·m / 24.8 N·m (10:1 gear)']],
      [['Tốc độ không tải', 'No-load speed'], ['240 rpm @ 24 V', '240 rpm @ 24 V']],
      [['Kích thước & khối lượng', 'Size & mass'], ['Ø89 × 50,25 mm · 621 g', 'Ø89 × 50.25 mm · 621 g']],
    ],
    wiringNote: [
      'Dòng đỉnh rất lớn khi robot nhảy hoặc phanh gấp: dùng giắc XT60/XT90, dây nguồn tối thiểu 14 AWG và công tắc ngắt khẩn cấp (E-stop) phía nguồn chính.',
      'High surge current during landings or braking: use XT60/XT90 plugs, at least 14 AWG power wire, and a hardware E-stop on the main battery rail.',
    ],
    datasheetUrl: P.motors.ak70.url,
  },
  m2006: {
    id: 'm2006', category: 'motor', name: 'RoboMaster M2006 + C610',
    manufacturer: 'DJI RoboMaster', partNumber: 'M2006-P36 / C610',
    imagePath: 'assets/components/m2006.webp',
    keySpecs: [
      [['Điện áp & giao tiếp', 'Voltage & bus'], ['24 V (6S) · CAN 1 Mbps (ESC C610)', '24 V (6S) · 1 Mbps CAN (C610 ESC)']],
      [['Mô-men định mức / đỉnh', 'Rated / peak torque'], ['1,0 N·m / 1,7 N·m (hộp số 36:1)', '1.0 N·m / 1.7 N·m (36:1 gear)']],
      [['Tốc độ không tải', 'No-load speed'], ['500 rpm', '500 rpm']],
      [['Kích thước & khối lượng', 'Size & mass'], ['Ø24,4 × 64,8 mm · 107 g', 'Ø24.4 × 64.8 mm · 107 g']],
    ],
    wiringNote: [
      'Đặt ID riêng cho từng ESC C610 trước khi ghép chung bus CAN, đảm bảo làm mát tốt cho thân động cơ khi chạy tải liên tục.',
      'Assign a unique CAN ID to each C610 ESC before daisy-chaining, and leave airflow around the motor housing under continuous load.',
    ],
    datasheetUrl: P.motors.m2006.url,
  },
  m3508: {
    id: 'm3508', category: 'motor', name: 'RoboMaster M3508 + C620',
    manufacturer: 'DJI RoboMaster', partNumber: 'M3508-P19 / C620',
    imagePath: 'assets/components/m3508.webp',
    keySpecs: [
      [['Điện áp & giao tiếp', 'Voltage & bus'], ['24 V (6S) · CAN 1 Mbps (ESC C620)', '24 V (6S) · 1 Mbps CAN (C620 ESC)']],
      [['Mô-men định mức / đỉnh', 'Rated / peak torque'], ['3,0 N·m / 4,5 N·m (hộp số 19:1)', '3.0 N·m / 4.5 N·m (19:1 gear)']],
      [['Tốc độ không tải', 'No-load speed'], ['482 rpm · chịu nhiệt 125 °C', '482 rpm · 125 °C max']],
      [['Kích thước & khối lượng', 'Size & mass'], ['Ø42 × 98,4 mm · 400 g', 'Ø42 × 98.4 mm · 400 g']],
    ],
    wiringNote: [
      'ESC C620 cần bo phân phối nguồn chịu dòng cao và cố định chắc dây cảm biến Hall để tránh mất phản hồi góc khi xe rung mạnh.',
      'Feed C620 ESCs from a high-current power distribution board and strain-relieve the Hall sensor cable against vibration.',
    ],
    datasheetUrl: P.motors.m3508.url,
  },
  pololu: {
    id: 'pololu', category: 'motor', name: 'Pololu 37D 50:1 Metal Gearmotor 24V',
    manufacturer: 'Pololu', partNumber: '4693 (37Dx70L 50:1)',
    imagePath: 'assets/components/pololu.webp',
    keySpecs: [
      [['Điện áp & điều khiển', 'Voltage & control'], ['24 V DC · Mạch cầu H PWM', '24 V DC · H-bridge PWM']],
      [['Mô-men định mức / khóa', 'Rated / stall torque'], ['0,98 N·m / 2,26 N·m', '0.98 N·m / 2.26 N·m']],
      [['Tốc độ không tải', 'No-load speed'], ['200 rpm · dòng khóa 3 A', '200 rpm · 3 A stall']],
      [['Kích thước & khối lượng', 'Size & mass'], ['Ø37 × 70 mm · 220 g', 'Ø37 × 70 mm · 220 g']],
    ],
    wiringNote: [
      'Cần mạch cầu H ngoài chịu ≥ 5 A / kênh (kèm diode bảo vệ ngược áp) và nối chung GND giữa mạch cầu H với vi điều khiển phát PWM.',
      'Requires an external H-bridge rated ≥ 5 A per channel with flyback protection, sharing GND with the PWM microcontroller.',
    ],
    datasheetUrl: P.motors.pololu.url,
  },

  // ---- Batteries ----
  ma2375s2: {
    id: 'ma2375s2', category: 'battery', name: 'MaxAmps LiPo 2375mAh 2S 7.4V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-2375-2S',
    imagePath: 'assets/components/ma2375s2.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['2S · danh định 7,4 V (đầy 8,4 V)', '2S · 7.4 V nominal (8.4 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['2375 mAh · 6 mΩ', '2375 mAh · 6 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['49,9 A', '49.9 A']],
      [['Khối lượng', 'Mass'], ['112 g', '112 g']],
    ],
    wiringNote: [
      'Dùng giắc chống cắm ngược (XT30/XT60), cài còi báo áp thấp 3,5 V/cell để tránh xả tụt dưới 3,0 V làm phồng pin.',
      'Use keyed XT30/XT60 connectors and a 3.5 V/cell low-voltage alarm so cells never drop below 3.0 V.',
    ],
    datasheetUrl: P.batteries.ma2375s2.url,
  },
  ma5450s2: {
    id: 'ma5450s2', category: 'battery', name: 'MaxAmps LiPo 5450mAh 2S 7.4V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-5450-2S',
    imagePath: 'assets/components/ma5450s2.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['2S · danh định 7,4 V (đầy 8,4 V)', '2S · 7.4 V nominal (8.4 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['5450 mAh · 6 mΩ', '5450 mAh · 6 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['163,5 A', '163.5 A']],
      [['Khối lượng', 'Mass'], ['258 g', '258 g']],
    ],
    wiringNote: [
      'Luôn lắp cầu chì tổng hoặc công tắc ngắt nhanh sau giắc XT60; chập mạch pin xả cao có thể làm nóng chảy dây ngay lập tức.',
      'Fit a main fuse or disconnect switch after the XT60 plug; a dead short on a high-discharge pack melts wiring within seconds.',
    ],
    datasheetUrl: P.batteries.ma5450s2.url,
  },
  ma2375s3: {
    id: 'ma2375s3', category: 'battery', name: 'MaxAmps LiPo 2375mAh 3S 11.1V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-2375-3S',
    imagePath: 'assets/components/ma2375s3.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['3S · danh định 11,1 V (đầy 12,6 V)', '3S · 11.1 V nominal (12.6 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['2375 mAh · 9 mΩ', '2375 mAh · 9 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['49,9 A', '49.9 A']],
      [['Khối lượng', 'Mass'], ['158 g', '158 g']],
    ],
    wiringNote: [
      'Bắt buộc qua mạch hạ áp 6–7,4 V trước khi cấp cho servo thường; cắm thẳng 12,6 V sẽ làm cháy mạch điều khiển trong servo ngay lập tức.',
      'Always step down to 6–7.4 V before powering hobby servos; connecting 12.6 V directly destroys servo electronics instantly.',
    ],
    datasheetUrl: P.batteries.ma2375s3.url,
  },
  ma5450s3: {
    id: 'ma5450s3', category: 'battery', name: 'MaxAmps LiPo 5450mAh 3S 11.1V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-5450-3S',
    imagePath: 'assets/components/ma5450s3.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['3S · danh định 11,1 V (đầy 12,6 V)', '3S · 11.1 V nominal (12.6 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['5450 mAh · 9 mΩ', '5450 mAh · 9 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['163,5 A', '163.5 A']],
      [['Khối lượng', 'Mass'], ['364 g', '364 g']],
    ],
    wiringNote: [
      'Cố định pin vào khung bằng dây đai dán chống trượt và dùng giắc XT60 chính hãng; luôn sạc cân bằng (Balance Charge).',
      'Strap the pack securely to the chassis, use genuine XT60 connectors, and always balance-charge.',
    ],
    datasheetUrl: P.batteries.ma5450s3.url,
  },
  ma2000: {
    id: 'ma2000', category: 'battery', name: 'MaxAmps LiPo 2000mAh 6S 22.2V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-2000-6S',
    imagePath: 'assets/components/ma2000.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['6S · danh định 22,2 V (đầy 25,2 V)', '6S · 22.2 V nominal (25.2 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['2000 mAh · 18 mΩ', '2000 mAh · 18 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['54 A', '54 A']],
      [['Khối lượng', 'Mass'], ['313 g', '313 g']],
    ],
    wiringNote: [
      'Phù hợp cho động cơ 24 V tải nhẹ; kiểm tra điện áp đầu vào mạch hạ áp ≥ 28 V và dùng giắc chống tia lửa (anti-spark) nếu có tụ lớn.',
      'Suited for light 24 V brushless loads; verify regulators are rated ≥ 28 V input and consider an anti-spark plug with large bus capacitors.',
    ],
    datasheetUrl: P.batteries.ma2000.url,
  },
  ma3750: {
    id: 'ma3750', category: 'battery', name: 'MaxAmps LiPo 3750mAh 6S 22.2V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-3750-6S',
    imagePath: 'assets/components/ma3750.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['6S · danh định 22,2 V (đầy 25,2 V)', '6S · 22.2 V nominal (25.2 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['3750 mAh · 18 mΩ', '3750 mAh · 18 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['142,5 A', '142.5 A']],
      [['Khối lượng', 'Mass'], ['586 g', '586 g']],
    ],
    wiringNote: [
      'Dùng dây nguồn chính 12–14 AWG bọc Silicone, giắc XT60/XT90 và cầu chì tổng 60–80 A trước bo phân phối động cơ.',
      'Use 12–14 AWG silicone leads, XT60/XT90 plugs, and a 60–80 A main fuse ahead of the motor distribution bus.',
    ],
    datasheetUrl: P.batteries.ma3750.url,
  },
  ma5200: {
    id: 'ma5200', category: 'battery', name: 'MaxAmps LiPo 5200mAh 6S 22.2V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-5200-6S',
    imagePath: 'assets/components/ma5200.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['6S · danh định 22,2 V (đầy 25,2 V)', '6S · 22.2 V nominal (25.2 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['5200 mAh · 18 mΩ', '5200 mAh · 18 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['234 A', '234 A']],
      [['Khối lượng', 'Mass'], ['754 g', '754 g']],
    ],
    wiringNote: [
      'Pin dòng xả cực cao: dùng giắc XT90-S chống đánh lửa và lắp công tắc ngắt nguồn chính tách biệt khỏi dây tín hiệu CAN.',
      'Very high discharge pack: use XT90-S anti-spark connectors and route high-current cables away from CAN signal pairs.',
    ],
    datasheetUrl: P.batteries.ma5200.url,
  },
  ma5600: {
    id: 'ma5600', category: 'battery', name: 'MaxAmps LiPo 5600mAh 7S 25.9V',
    manufacturer: 'MaxAmps', partNumber: 'LiPo-5600-7S',
    imagePath: 'assets/components/ma5600.webp',
    keySpecs: [
      [['Cấu hình & điện áp', 'Cells & voltage'], ['7S · danh định 25,9 V (đầy 29,4 V)', '7S · 25.9 V nominal (29.4 V full)']],
      [['Dung lượng & nội trở', 'Capacity & IR'], ['5600 mAh · 21 mΩ', '5600 mAh · 21 mΩ']],
      [['Dòng xả liên tục', 'Continuous discharge'], ['140 A', '140 A']],
      [['Khối lượng', 'Mass'], ['844 g', '844 g']],
    ],
    wiringNote: [
      'Điện áp đầy tới 29,4 V: kiểm tra kỹ mức áp chịu đựng tối đa của ESC, bộ nguồn 5 V và động cơ 24 V trước khi cấp nguồn.',
      'Full charge reaches 29.4 V: verify maximum voltage ratings on all ESCs, 5 V regulators and 24 V actuators before plugging in.',
    ],
    datasheetUrl: P.batteries.ma5600.url,
  },

  // ---- BEC / Buck Regulators ----
  d24v150f6: {
    id: 'd24v150f6', category: 'regulator', name: 'Pololu D24V150F6 6V 15A Buck',
    manufacturer: 'Pololu', partNumber: '2882 (D24V150F6)',
    imagePath: 'assets/components/d24v150f6.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['7,2 – 40 V → cố định 6,0 V', '7.2 – 40 V → fixed 6.0 V']],
      [['Dòng liên tục / đỉnh', 'Cont. / Peak current'], ['15 A liên tục · 32 A đỉnh', '15 A cont. · 32 A peak']],
      [['Hiệu suất', 'Efficiency'], ['~88%', '~88%']],
      [['Khối lượng', 'Mass'], ['19 g', '19 g']],
    ],
    wiringNote: [
      'Mạch có 2 cặp pad GND/VIN/VOUT cỡ lớn: hàn dây 14–16 AWG chắc chắn, đặt chỗ thoáng gió vì mạch nóng nhanh khi chạy trên 10 A liên tục.',
      'Solder 14–16 AWG leads to the large power pads and provide airflow; the board warms quickly above 10 A continuous.',
    ],
    datasheetUrl: P.rails.d24v150f6.url,
  },
  d24v150f7: {
    id: 'd24v150f7', category: 'regulator', name: 'Pololu D24V150F7 7.5V 15A Buck',
    manufacturer: 'Pololu', partNumber: '2883 (D24V150F7)',
    imagePath: 'assets/components/d24v150f7.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['9,0 – 40 V → cố định 7,5 V', '9.0 – 40 V → fixed 7.5 V']],
      [['Dòng liên tục / đỉnh', 'Cont. / Peak current'], ['15 A liên tục · 32 A đỉnh', '15 A cont. · 32 A peak']],
      [['Hiệu suất', 'Efficiency'], ['~88%', '~88%']],
      [['Khối lượng', 'Mass'], ['19 g', '19 g']],
    ],
    wiringNote: [
      'Cần pin tối thiểu 3S (≥ 9 V ở đầu vào); kiểm tra servo hỗ trợ HV 7,4–7,5 V (như DS3235) trước khi cấp nguồn.',
      'Requires at least a 3S battery (≥ 9 V input); confirm servos are HV-rated (7.4–7.5 V, e.g. DS3235) before connecting.',
    ],
    datasheetUrl: P.rails.d24v150f7.url,
  },
  ubec6: {
    id: 'ubec6', category: 'regulator', name: 'Hobbywing UBEC 10A HV',
    manufacturer: 'Hobbywing', partNumber: '30603000 (UBEC 10A HV)',
    imagePath: 'assets/components/ubec6.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['9,0 – 58,8 V (3–14S) → chọn 6,0 V / 7,4 V', '9.0 – 58.8 V (3–14S) → selectable 6.0 V / 7.4 V']],
      [['Dòng liên tục / đỉnh', 'Cont. / Peak current'], ['10 A liên tục · 25 A đỉnh', '10 A cont. · 25 A peak']],
      [['Cổng ra', 'Outputs'], ['2 dây ra song song chia tải', 'Dual parallel output leads']],
      [['Khối lượng', 'Mass'], ['35 g', '35 g']],
    ],
    wiringNote: [
      'Kiểm tra đúng jumper chọn mức 6,0 V hay 7,4 V trước khi bật nguồn và cắm cả 2 dây ra vào bo chia nguồn để giảm sụt áp qua giắc servo.',
      'Double-check the 6.0 V / 7.4 V jumper before powering up, and plug both output leads into the power rail to split connector current.',
    ],
    datasheetUrl: P.rails.ubec6.url,
  },
  xl4015: {
    id: 'xl4015', category: 'regulator', name: 'XL4015 5A Step-Down Module',
    manufacturer: 'XLSEMI', partNumber: 'XL4015E1 (5A Buck)',
    imagePath: 'assets/components/xl4015.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['8 – 36 V → chỉnh biến trở (đặt 6,0 V)', '8 – 36 V → adjustable (set 6.0 V)']],
      [['Dòng liên tục / đỉnh', 'Cont. / Peak current'], ['5 A liên tục · 7 A giới hạn', '5 A cont. · 7 A limit']],
      [['Tản nhiệt', 'Cooling'], ['Bắt buộc dán nhôm tản nhiệt khi > 3 A', 'Heatsink mandatory above 3 A']],
      [['Khối lượng', 'Mass'], ['20 g', '20 g']],
    ],
    wiringNote: [
      'Dùng đồng hồ đo và chỉnh đúng 6,0 V TRƯỚC khi nối servo; không đủ dòng cho bộ 12 servo tải nặng cùng lúc.',
      'Measure and dial to 6.0 V with a multimeter BEFORE attaching servos; 5 A is undersized for 12 servos under simultaneous load.',
    ],
    datasheetUrl: P.rails.xl4015.url,
  },
  lm2596: {
    id: 'lm2596', category: 'regulator', name: 'LM2596 3A Buck Module',
    manufacturer: 'Texas Instruments', partNumber: 'LM2596S-ADJ',
    imagePath: 'assets/components/lm2596.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['7,2 – 40 V → chỉnh biến trở (đặt 6,0 V)', '7.2 – 40 V → adjustable (set 6.0 V)']],
      [['Dòng liên tục / đỉnh', 'Cont. / Peak current'], ['3 A tối đa (thực tế ~2 A không tản nhiệt)', '3 A max (~2 A without heatsink)']],
      [['Sụt áp nội', 'Dropout'], ['~1,2 V', '~1.2 V']],
      [['Khối lượng', 'Mass'], ['11 g', '11 g']],
    ],
    wiringNote: [
      'Chỉ phù hợp cấp nguồn cho cảm biến, quạt nhỏ hoặc 1–2 servo nhẹ; dùng cho cả robot 4 chân sẽ sụt áp liên tục và quá nhiệt.',
      'Suitable only for sensors, small fans or 1–2 light servos; powering a full quadruped triggers continuous brownouts and overheating.',
    ],
    datasheetUrl: P.rails.lm2596.url,
  },
  d24v50f5: {
    id: 'd24v50f5', category: 'regulator', name: 'Pololu D24V50F5 5V 5A Buck',
    manufacturer: 'Pololu', partNumber: '2851 (D24V50F5)',
    imagePath: 'assets/components/d24v50f5.webp',
    keySpecs: [
      [['Áp vào / Áp ra', 'Input / Output'], ['6 – 38 V → cố định 5,0 V', '6 – 38 V → fixed 5.0 V']],
      [['Dòng liên tục', 'Continuous current'], ['5 A · hiệu suất ~90%', '5 A · ~90% efficiency']],
      [['Vai trò', 'Role'], ['Nguồn 5 V riêng cho MCU / SBC', 'Dedicated 5 V rail for MCU / SBC']],
      [['Khối lượng', 'Mass'], ['3 g', '3 g']],
    ],
    wiringNote: [
      'Tách riêng nguồn 5 V cho vi điều khiển khỏi nhánh động cơ để tránh khởi động lại khi servo kéo dòng đột ngột; vẫn nối chung GND.',
      'Isolates microcontroller 5 V from motor brownouts; always keep GND tied to the motor power ground.',
    ],
    datasheetUrl: P.regulators.d24v50f5.url,
  },
  uno5: {
    id: 'uno5', category: 'mcu', name: 'Arduino Uno R3 (chân 5V)', nameEn: 'Arduino Uno R3 (5V pin)',
    manufacturer: 'Arduino', partNumber: 'A000066 (Uno Rev3)',
    imagePath: 'assets/components/uno5.webp',
    keySpecs: [
      [['Vi điều khiển', 'MCU'], ['ATmega328P · 16 MHz · logic 5 V', 'ATmega328P · 16 MHz · 5 V logic']],
      [['Áp vào Vin / Jack DC', 'Vin / DC barrel'], ['7 – 12 V (ổn áp tuyến tính NCP1117)', '7 – 12 V (linear regulator)']],
      [['Dòng chân 5V tối đa', '5V pin max current'], ['~0,5 – 0,8 A (USB giới hạn 0,5 A)', '~0.5 – 0.8 A (0.5 A via USB)']],
      [['Giao tiếp', 'Interfaces'], ['PWM, I2C, SPI, UART', 'PWM, I2C, SPI, UART']],
    ],
    wiringNote: [
      'Tuyệt đối KHÔNG cấp nguồn cho servo từ chân 5V của Arduino Uno; chỉ nối chân tín hiệu PWM và dây GND chung về Uno.',
      'NEVER power servos from the Arduino Uno 5V pin; connect only the PWM signal wires and a shared GND reference.',
    ],
    datasheetUrl: P.rails.uno5.url,
  },

  // ---- Power Wires ----
  awg14: {
    id: 'awg14', category: 'wire', name: 'Dây nguồn Silicone 14 AWG', nameEn: '14 AWG Silicone Power Wire',
    manufacturer: 'Silicone Tinned Copper', partNumber: 'UL3135 14 AWG (2.08 mm²)',
    imagePath: 'assets/components/awg14.webp',
    keySpecs: [
      [['Tiết diện đồng', 'Cross-section'], ['2,08 mm² · điện trở 8,3 mΩ/m', '2.08 mm² · 8.3 mΩ/m']],
      [['Dòng chịu tải', 'Current rating'], ['~30 – 55 A (tùy độ dài & thông gió)', '~30 – 55 A (length & airflow dependent)']],
      [['Vỏ cách điện', 'Insulation'], ['Silicone mềm chịu nhiệt 200 °C', 'Flexible 200 °C silicone']],
      [['Ứng dụng', 'Typical use'], ['Dây pin 6S, động cơ BLDC, nguồn chính', '6S battery leads, BLDC & main bus']],
    ],
    wiringNote: [
      'Dùng đúng dây đồng mạ thiếc vỏ Silicone mềm (tránh dây nhôm mạ đồng CCA dễ nóng và sụt áp cao); giữ chiều dài dây nguồn ngắn nhất có thể.',
      'Use genuine tinned-copper silicone wire (avoid copper-clad aluminum) and keep main power runs as short as practical.',
    ],
    datasheetUrl: '',
  },
  awg18: {
    id: 'awg18', category: 'wire', name: 'Dây nguồn Silicone 18 AWG', nameEn: '18 AWG Silicone Power Wire',
    manufacturer: 'Silicone Tinned Copper', partNumber: 'UL3135 18 AWG (0.82 mm²)',
    imagePath: 'assets/components/awg18.webp',
    keySpecs: [
      [['Tiết diện đồng', 'Cross-section'], ['0,82 mm² · điện trở 20,9 mΩ/m', '0.82 mm² · 20.9 mΩ/m']],
      [['Dòng chịu tải', 'Current rating'], ['~15 – 22 A', '~15 – 22 A']],
      [['Vỏ cách điện', 'Insulation'], ['Silicone mềm chịu nhiệt 200 °C', 'Flexible 200 °C silicone']],
      [['Ứng dụng', 'Typical use'], ['Nhánh nguồn servo 2S/3S, robot cỡ nhỏ', '2S/3S servo rails, small robots']],
    ],
    wiringNote: [
      'Phù hợp nhánh cấp nguồn từ mạch hạ áp 10–15 A ra thanh chia servo (dài dưới 0,5 m); nếu dòng đỉnh > 25 A nên nâng lên 14 AWG.',
      'Good for 10–15 A BEC output runs under 0.5 m; step up to 14 AWG if peak current exceeds 25 A.',
    ],
    datasheetUrl: '',
  },
  awg22: {
    id: 'awg22', category: 'wire', name: 'Dây Silicone 22 AWG', nameEn: '22 AWG Silicone Wire',
    manufacturer: 'Silicone Tinned Copper', partNumber: 'UL3135 22 AWG (0.33 mm²)',
    imagePath: 'assets/components/awg22.webp',
    keySpecs: [
      [['Tiết diện đồng', 'Cross-section'], ['0,33 mm² · điện trở 52,9 mΩ/m', '0.33 mm² · 52.9 mΩ/m']],
      [['Dòng chịu tải', 'Current rating'], ['~5 – 7 A (chỉ dùng cho nhánh nhỏ)', '~5 – 7 A (light loads only)']],
      [['Vỏ cách điện', 'Insulation'], ['Silicone mềm chịu nhiệt 200 °C', 'Flexible 200 °C silicone']],
      [['Ứng dụng', 'Typical use'], ['Dây tín hiệu, 1 servo đơn, nguồn cảm biến', 'Signal lines, single servo, sensors']],
    ],
    wiringNote: [
      'Không dùng làm dây nguồn tổng cho nhiều động cơ vì sụt áp rất lớn (52,9 mΩ/m mỗi chiều, nhân 2 cho cả dây dương và dây âm).',
      'Never use as the main bus for multiple motors; round-trip resistance is over 0.1 Ω/m and causes severe voltage drop.',
    ],
    datasheetUrl: '',
  },

  // ---- All 10 Sensors ----
  mid360: {
    id: 'mid360', category: 'sensor', name: 'Livox Mid-360',
    manufacturer: 'Livox', partNumber: 'MID-360',
    imagePath: 'assets/components/mid360.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR 3D bán cầu · 10 Hz · 200k điểm/s', '3D hemispherical LiDAR · 10 Hz · 200k pts/s']],
      [['Tầm đo & góc quét', 'Range & FOV'], ['0,1 – 40 m (70 m @ 80%) · 360° × 59°', '0.1 – 40 m (70 m @ 80%) · 360° × 59°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['9 – 27 V DC (~6,5 W) · Ethernet + IMU tích hợp', '9 – 27 V DC (~6.5 W) · Ethernet + built-in IMU']],
      [['Khối lượng', 'Mass'], ['265 g', '265 g']],
    ],
    wiringNote: [
      'Dùng cáp nguồn 1-to-3 chính hãng (điện áp ổn định 12–24 V), gắn cao thoáng tầm nhìn 360° để tránh thân robot che mất tia gần.',
      'Use the official 1-to-3 splitter cable with clean 12–24 V power and mount clear of body obstructions.',
    ],
    datasheetUrl: SENSORS.mid360.src[0][1],
  },
  l2: {
    id: 'l2', category: 'sensor', name: 'Unitree 4D LiDAR L2',
    manufacturer: 'Unitree Robotics', partNumber: '4D-LiDAR-L2',
    imagePath: 'assets/components/l2.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR 3D bán cầu · 5,55 Hz · 64k điểm/s', '3D hemispherical LiDAR · 5.55 Hz · 64k pts/s']],
      [['Tầm đo & góc quét', 'Range & FOV'], ['0,05 – 15 m (30 m @ 90%) · 360° × 96°', '0.05 – 15 m (30 m @ 90%) · 360° × 96°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['12 V DC · Ethernet / UART + IMU', '12 V DC · Ethernet / UART + IMU']],
      [['Khối lượng', 'Mass'], ['~230 g', '~230 g']],
    ],
    wiringNote: [
      'Cấp đúng 12 V ổn áp; khi gắn ngược dưới cằm robot nhớ khai báo góc chúi (pitch) chuẩn trong URDF/TF.',
      'Feed regulated 12 V; when chin-mounted upside down, verify the pitch rotation in your URDF/TF tree.',
    ],
    datasheetUrl: SENSORS.l2.src[0][1],
  },
  xt32: {
    id: 'xt32', category: 'sensor', name: 'Hesai PandarXT-32',
    manufacturer: 'Hesai Technology', partNumber: 'XT32',
    imagePath: 'assets/components/xt32.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR 3D 32 tia · 10 Hz · 640k điểm/s', '32-ch 3D LiDAR · 10 Hz · 640k pts/s']],
      [['Tầm đo & góc quét', 'Range & FOV'], ['0,05 – 80 m · 360° × 31°', '0.05 – 80 m · 360° × 31°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['9 – 32 V DC (~10 W) · 100M Ethernet + PTP', '9 – 32 V DC (~10 W) · 100M Ethernet + PTP']],
      [['Khối lượng', 'Mass'], ['800 g', '800 g']],
    ],
    wiringNote: [
      'Nặng 0,8 kg nên cần khung nhôm chống rung trên lưng robot và đồng bộ giờ PTP nếu ghép với IMU rời.',
      'At 0.8 kg, mount on a rigid top plate and enable PTP time sync when fusing with an external IMU.',
    ],
    datasheetUrl: SENSORS.xt32.src[0][1],
  },
  vlp16: {
    id: 'vlp16', category: 'sensor', name: 'Velodyne VLP-16 (Puck)',
    manufacturer: 'Ouster / Velodyne', partNumber: 'VLP-16',
    imagePath: 'assets/components/vlp16.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR 3D 16 tia · 10 Hz · 300k điểm/s', '16-ch 3D LiDAR · 10 Hz · 300k pts/s']],
      [['Tầm đo & góc quét', 'Range & FOV'], ['0,5 – 100 m · 360° × 30°', '0.5 – 100 m · 360° × 30°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['9 – 18 V DC (~8 W) · Ethernet', '9 – 18 V DC (~8 W) · Ethernet']],
      [['Khối lượng', 'Mass'], ['830 g', '830 g']],
    ],
    wiringNote: [
      'Dải áp tối đa 18 V. KHÔNG cắm thẳng pin 6S (24 V), bắt buộc dùng mạch hạ áp 12 V (như Pololu D42V110F12).',
      'Max input is 18 V. Do not connect straight to a 6S (24 V) pack; use a 12 V regulator such as Pololu D42V110F12.',
    ],
    datasheetUrl: SENSORS.vlp16.src[0][1],
  },
  a1: {
    id: 'a1', category: 'sensor', name: 'Slamtec RPLIDAR A1M8',
    manufacturer: 'Slamtec', partNumber: 'RPLIDAR-A1M8-R6',
    imagePath: 'assets/components/a1.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR 2D phẳng · 5,5 Hz · 8k mẫu/s', '2D planar LiDAR · 5.5 Hz · 8k samples/s']],
      [['Tầm đo & góc quét', 'Range & FOV'], ['0,15 – 12 m · 360° (1 mặt phẳng)', '0.15 – 12 m · 360° (single plane)']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['5 V DC (~0,5 A) · UART 115200 bps / USB', '5 V DC (~0.5 A) · 115200 bps UART / USB']],
      [['Khối lượng', 'Mass'], ['170 g', '170 g']],
    ],
    wiringNote: [
      'Cấp nguồn 5 V sạch (≥ 1 A lúc khởi động mô-tơ quay) để tốc độ quét ổn định; giữ cảm biến nằm ngang song song mặt sàn.',
      'Supply clean 5 V (≥ 1 A motor startup) for steady spin speed, and mount level with the chassis plane.',
    ],
    datasheetUrl: SENSORS.a1.src[0][1],
  },
  d435i: {
    id: 'd435i', category: 'sensor', name: 'Intel RealSense D435i',
    manufacturer: 'Intel RealSense', partNumber: '82635D435IDK5P',
    imagePath: 'assets/components/d435i.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['Camera độ sâu Stereo IR + RGB + IMU · 30 Hz', 'Active IR stereo depth + RGB + IMU · 30 Hz']],
      [['Tầm đo & góc nhìn', 'Range & FOV'], ['0,105 – 10 m · 87° × 58°', '0.105 – 10 m · 87° × 58°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['5 V qua USB 3.2 Gen 1 Type-C', '5 V via USB 3.2 Gen 1 Type-C']],
      [['Khối lượng', 'Mass'], ['72 g', '72 g']],
    ],
    wiringNote: [
      'Dùng dây USB-C chuẩn USB 3.0 có ốc khóa hoặc nẹp chống tuột; USB 2.0 làm giảm mạnh độ phân giải và tốc độ khung hình.',
      'Use a locking or strain-relieved USB 3.0 Type-C cable; USB 2.0 severely throttles depth resolution and frame rate.',
    ],
    datasheetUrl: SENSORS.d435i.src[0][1],
  },
  vl53: {
    id: 'vl53', category: 'sensor', name: 'ST VL53L5CX 8×8 ToF',
    manufacturer: 'STMicroelectronics', partNumber: 'VL53L5CXV0GC/1',
    imagePath: 'assets/components/vl53.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['ToF đa vùng 8×8 (64 ô) · 15 Hz', '8×8 multizone ToF (64 zones) · 15 Hz']],
      [['Tầm đo & góc nhìn', 'Range & FOV'], ['0,02 – 0,8 m (tới 4 m trong nhà tối) · 45° × 45°', '0.02 – 0.8 m (up to 4 m indoors) · 45° × 45°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['3,3 V · I2C tốc độ cao (tới 1 MHz)', '3.3 V · Fast-mode Plus I2C (up to 1 MHz)']],
      [['Kích thước', 'Size'], ['6,4 × 3,0 × 1,5 mm (module ~2 g)', '6.4 × 3.0 × 1.5 mm (breakout ~2 g)']],
    ],
    wiringNote: [
      'Chỉ cấp 3,3 V (không cắm 5 V trực tiếp nếu bo breakout không có ổn áp), cần điện trở kéo lên SDA/SCL 2,2–4,7 kΩ.',
      'Power at 3.3 V only (unless breakout has an onboard regulator) and use 2.2–4.7 kΩ pull-ups on SDA/SCL.',
    ],
    datasheetUrl: SENSORS.vl53.src[0][1],
  },
  luna: {
    id: 'luna', category: 'sensor', name: 'Benewake TF-Luna ToF',
    manufacturer: 'Benewake', partNumber: 'TF-LUNA',
    imagePath: 'assets/components/luna.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['LiDAR đơn điểm ToF · 100 Hz', 'Single-point ToF LiDAR · 100 Hz']],
      [['Tầm đo & góc tia', 'Range & FOV'], ['0,2 – 2,5 m (tới 8 m vật sáng) · 2°', '0.2 – 2.5 m (up to 8 m bright) · 2°']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['5 V DC (~70 mA) · UART / I2C (logic 3,3 V)', '5 V DC (~70 mA) · UART / I2C (3.3 V logic)']],
      [['Khối lượng', 'Mass'], ['5 g', '5 g']],
    ],
    wiringNote: [
      'Nguồn cấp 5 V nhưng chân TX/RX mức logic 3,3 V: nối thẳng ESP32 được, còn Arduino Uno 5 V nên qua mạch chia áp ở chân RX.',
      'Supply is 5 V but UART logic is 3.3 V: direct-safe for ESP32, use a voltage divider on RX for 5 V Arduino Uno.',
    ],
    datasheetUrl: SENSORS.luna.src[0][1],
  },
  sr04: {
    id: 'sr04', category: 'sensor', name: 'HC-SR04 Ultrasonic Sensor',
    manufacturer: 'Generic / SparkFun', partNumber: 'HC-SR04',
    imagePath: 'assets/components/sr04.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['Siêu âm 40 kHz · ~16 Hz', '40 kHz ultrasonic · ~16 Hz']],
      [['Tầm đo & góc chùm', 'Range & beam'], ['0,02 – 4,0 m · góc nón ~15°', '0.02 – 4.0 m · ~15° cone']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['5 V DC (15 mA) · Trig / Echo', '5 V DC (15 mA) · Trig / Echo']],
      [['Khối lượng', 'Mass'], ['9 g', '9 g']],
    ],
    wiringNote: [
      'Chân Echo xuất mức 5 V: nếu nối vào ESP32 (chân chỉ chịu 3,3 V) bắt buộc dùng cầu chia áp 1 kΩ / 2 kΩ.',
      'Echo outputs 5 V logic: add a 1 kΩ / 2 kΩ resistor divider before feeding an ESP32 3.3 V GPIO.',
    ],
    datasheetUrl: SENSORS.sr04.src[0][1],
  },
  mpu: {
    id: 'mpu', category: 'sensor', name: 'MPU-6050 6-Axis IMU',
    manufacturer: 'TDK InvenSense', partNumber: 'MPU-6050 (GY-521)',
    imagePath: 'assets/components/mpu.webp',
    keySpecs: [
      [['Loại & tần số', 'Type & rate'], ['Gia tốc kế 3 trục + Con quay hồi chuyển 3 trục · 100 Hz+', '3-axis accel + 3-axis gyro · 100 Hz+']],
      [['Dải đo', 'Ranges'], ['±2/4/8/16 g · ±250–2000 °/s', '±2/4/8/16 g · ±250–2000 °/s']],
      [['Nguồn & giao tiếp', 'Power & bus'], ['3,3 – 5 V (GY-521 có LDO) · I2C 0x68', '3.3 – 5 V (GY-521 onboard LDO) · I2C 0x68']],
      [['Khối lượng', 'Mass'], ['~3 g (bo GY-521)', '~3 g (GY-521 breakout)']],
    ],
    wiringNote: [
      'Gắn chặt gần trọng tâm thân robot theo đúng chiều mũi tên trục X/Y in trên mạch; dùng dây I2C ngắn và tránh đi sát dây nguồn động cơ.',
      'Mount rigidly near the chassis center aligned to the silkscreen X/Y axes; keep I2C wires short and away from motor power leads.',
    ],
    datasheetUrl: SENSORS.mpu.src[0][1],
  },
};

/** Resolve any hardware or sensor id (including ubec7 -> ubec6) to its catalog record. */
export function lookupPart(id) {
  if (!id) return null;
  if (id === 'ubec7') return CATALOG.ubec6;
  return CATALOG[id] || null;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Localized display name of a catalog entry. */
export const partName = item => item ? T(item.name, item.nameEn || item.name) : '';

/** What the (i) on a photo says: who took or gave it, the page it is from, and on what terms it is shown. */
function photoSource(p) {
  const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="${p.sponsor ? 'sponsored ' : ''}noopener">${esc(text)}</a>`, host = u => new URL(u).hostname.replace(/^www\./, '');
  if (p.sponsor) return `<b>${T('Ảnh do nhà tài trợ cung cấp', 'Photo provided by a sponsor')}</b><p>${esc(p.by)}: ${out(p.site, host(p.site))}</p><p>${out(p.page, T('Xem linh kiện này trên trang của hãng', 'See this part on their site'))}</p>`;
  const terms = p.licence ? `${T('Giấy phép', 'Licence')} ${out(p.licence[1], p.licence[0])}. ${esc(T(p.changed[0], p.changed[1]))}` : T('Ảnh thuộc về chủ sở hữu. real2Dsim dùng để bạn nhận ra linh kiện, không phải quảng cáo.', 'The photo belongs to its owner. real2Dsim shows it so you can recognise the part, not as an advertisement.');
  return `<b>${T('Nguồn ảnh', 'Photo source')}: ${esc(p.by)}</b><p>${out(p.page, T(`Mở trang có ảnh (${host(p.page)})`, `Open the page of this photo (${host(p.page)})`))}</p><p>${terms}</p>`;
}

/** Render modal body HTML for a component photo & technical card (no inline styles or handlers). */
export function renderPartModal(id) {
  const item = lookupPart(id);
  if (!item) return null;
  const displayName = partName(item);
  const specs = item.keySpecs.map(([k, v]) => `<tr><th scope="row">${esc(T(k[0], k[1]))}</th><td>${esc(T(v[0], v[1]))}</td></tr>`).join('');
  const note = T(item.wiringNote[0], item.wiringNote[1]);
  const photo = PHOTO_OF[item.id];
  const body = `<div class="part-shot">
      ${photo ? `<img class="part-img" src="${esc(item.imagePath)}" alt="${esc(displayName)}" loading="eager">` : ''}
      <div class="part-miss"${photo ? ' hidden' : ''}>
        <svg viewBox="0 0 64 48" aria-hidden="true"><rect x="6" y="8" width="52" height="32" rx="4"/><circle cx="22" cy="21" r="4"/><path d="M12 34l12-10 10 8 8-7 10 9"/></svg>
        <b>${T('Chưa có ảnh đúng món này', 'No photo of this exact part yet')}</b>
      </div>
      ${photo ? photoInfo(T('Nguồn ảnh', 'Photo source'), photoSource(photo)) : ''}
    </div>
    <p class="part-meta"><span class="tag from">${esc(item.manufacturer)}</span> <code>${esc(item.partNumber)}</code>${photo?.sponsor ? ` <span class="tag">${T('Nhà tài trợ', 'Sponsor')}: ${esc(photo.by)}</span>` : ''}</p>
    <table class="pairs part-specs"><tbody>${specs}</tbody></table>
    <div class="part-note"><b>${T('Lưu ý đấu nối thực tế', 'Real-world wiring note')}</b><p>${esc(note)}</p></div>
    ${item.datasheetUrl ? `<div class="row"><a class="btn" href="${esc(item.datasheetUrl)}" target="_blank" rel="noopener">${T('Mở tài liệu chính hãng (Datasheet)', 'Open official datasheet')}</a></div>` : ''}`;
  return { title: displayName, body };
}
