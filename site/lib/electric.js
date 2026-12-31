// DroneLab VN modification: use the TowerPro MG996R product specifications.
// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Motors, servos, batteries and step-down regulators, as their makers describe them. Used by power.js (Robocon) and supply.js (every other robot).
// motors: at 24 V. n0: rpm without a load, idle: A, at: [N m, rpm, A] at the rated point, peak: N m, stall: [N m, A] or wire: [ohm between two phases, N m/A, gear].
// servos: volts: [V, stall torque kg cm, s for 60 degrees, stall A], range: V the maker allows, size: mm. hot: the highest temperature the sheet allows around it.
// batteries: mohm at 1 kHz, amps: continuous. regulators: for the computer. rails: for servos; amps: all day, peak: where the current limit of the maker cuts in, drop: V lost between input and output without a load and at full load.
// shop: a servo as it may come out of a shop, where copies and poor ones are sold too. torque: share of the sheet; one DS3225 pulled 19.9 kg cm on a luggage scale at 6.8 V, about 0.8 of what its sheet gives at the voltage it still had. late: s between the command and the servo, on top of what the simulation has anyway, play: degrees the joint is loose; both from the angle sensors of one walking robot with servos of the 25 kg cm class. Three measurements, no statistics.
// guess (at the end): numbers no maker prints. copper: share of the losses at the rated point, heat: J/kg K, air_cooling: W/m2 K in still air, board: V an ESP32 board needs, reboot: s, burnt: this many times the highest voltage allowed kills a servo.
export const PARTS = {
  about: "Parts that can be bought, with the numbers their makers print. motors: at 24 V. chart: read off a chart of the maker, so only as exact as the drawing. guess: the maker prints nothing, the number is an estimate of this page.",
  motors: {
    m2006: {"name": "RoboMaster M2006 + C610", "short": "M2006", "kg": 0.107, "n0": 500, "idle": 0.6, "at": [1, 416, 3], "peak": 1.7, "stall": [7, 27.3], "hot": null, "size": "24.4 x 64.8 mm", "url": "https://www.robomaster.com/en-US/products/components/detail/1277", "chart": ["peak"], "guess": ["hot"]},
    m3508: {"name": "RoboMaster M3508 + C620", "short": "M3508", "kg": 0.4, "n0": 482, "idle": 0.78, "at": [3, 469, 9], "peak": 4.5, "stall": [4.5, 2.5], "hot": 125, "size": "42 x 98.4 mm", "url": "https://www.robomaster.com/en-US/products/components/general/M3508", "chart": ["at current: the chart shows 68 % efficiency at 3 N m, which is 9 A. The table of the same manual prints 10 A"], "guess": []},
    pololu: {"name": "Pololu 37D 50:1, 24 V", "short": "Pololu 37D", "pwm": true, "kg": 0.22, "n0": 200, "idle": 0.1, "at": [0.98, 113, 1.36], "peak": 2.26, "stall": [2.26, 3], "hot": null, "size": "37 x 70 mm", "url": "https://www.pololu.com/product/4693", "chart": [], "guess": ["hot", "15 g for a motor driver"]},
    ak60: {"name": "CubeMars AK60-6 V3.0 KV80", "short": "AK60-6", "kg": 0.38, "n0": 320, "idle": null, "at": [3, 233, 3.8], "peak": 9, "wire": [0.595, 0.135, 6], "hot": null, "size": "79 x 43 mm", "url": "https://www.cubemars.com/product/ak60-6-v3-0-kv80-robotic-actuator.html", "chart": [], "guess": ["idle", "hot"]},
    ak70: {"name": "CubeMars AK70-10 KV100", "short": "AK70-10", "kg": 0.621, "n0": 240, "idle": null, "at": [8.3, 148, 7.2], "peak": 24.8, "wire": [0.272, 0.123, 10], "hot": null, "size": "89 x 50.25 mm", "url": "https://www.cubemars.com/goods-1031-AK70-10.html", "chart": [], "guess": ["idle", "hot"]},
  },
  servos: {
    kg35: {"name": "DS3235", "kg": 0.06, "volts": [[5, 29, 0.13, 1.9], [6, 32, 0.12, 2.1], [7.4, 35, 0.11, 2.3]], "range": [5, 7.4], "idle": 0.005, "hot": 70, "size": [40, 20, 38.5], "url": "https://hajim.rochester.edu/me/sites/kelley/me240/DS3235-270_datasheet.pdf"},
    kg25: {"name": "DS3225", "kg": 0.06, "volts": [[5, 24.5, 0.16, 2.1], [6.8, 28, 0.14, 2.9]], "range": [4.8, 6.8], "idle": 0.005, "hot": 70, "size": [40, 20, 40.5], "url": "https://wiki-md.52pi.com/docs/D-0001"},
    mg996r: {"name": "MG996R", "kg": 0.055, "volts": [[4.8, 9.4, 0.19, 1.12], [6, 11, 0.15, 1.4]], "range": [4.8, 6.6], "idle": 0.01, "hot": 70, "size": [40.7, 19.7, 42.9], "url": "https://towerpro.com.tw/product/mg996r/", "guess": ["current at 4.8 V", "voltage of stall current", "hot"]},
  },
  batteries: {
    ma2375s2: {"name": "MaxAmps 2375 2S", "cells": 2, "ah": 2.375, "mohm": 6, "amps": 49.88, "kg": 0.112, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_2375_2S_LiPo_Data_Sheet.pdf"},
    ma5450s2: {"name": "MaxAmps 5450 2S", "cells": 2, "ah": 5.45, "mohm": 6, "amps": 163.5, "kg": 0.258, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_5450_2S_LiPo_Data_Sheet.pdf"},
    ma2375s3: {"name": "MaxAmps 2375 3S", "cells": 3, "ah": 2.375, "mohm": 9, "amps": 49.88, "kg": 0.158, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_2375_3S_LiPo_Data_Sheet.pdf"},
    ma5450s3: {"name": "MaxAmps 5450 3S", "cells": 3, "ah": 5.45, "mohm": 9, "amps": 163.5, "kg": 0.364, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_5450_3S_LiPo_Data_Sheet.pdf"},
    ma2000: {"name": "MaxAmps 2000 6S", "cells": 6, "ah": 2, "mohm": 18, "amps": 54, "kg": 0.313, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_2000_6S_LiPo_Data_Sheet.pdf"},
    ma3750: {"name": "MaxAmps 3750 6S", "cells": 6, "ah": 3.75, "mohm": 18, "amps": 142.5, "kg": 0.586, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_3750_6S_LiPo_Data_Sheet.pdf"},
    ma5200: {"name": "MaxAmps 5200 6S", "cells": 6, "ah": 5.2, "mohm": 18, "amps": 234, "kg": 0.754, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_5200_6S_LiPo_Data_Sheet.pdf"},
    ma5600: {"name": "MaxAmps 5600 7S", "cells": 7, "ah": 5.6, "mohm": 21, "amps": 140, "kg": 0.844, "url": "https://cdn.shopify.com/s/files/1/0609/0811/0079/files/MaxAmps_5600_7S_LiPo_Data_Sheet.pdf"},
  },
  regulators: {
    d24v50f5: {"name": "Pololu D24V50F5", "volt": 5, "amps": 5, "in": [6, 38], "eff": 0.9, "kg": 0.003, "url": "https://www.pololu.com/product/2851"},
    d24v150f5: {"name": "Pololu D24V150F5", "volt": 5, "amps": 15, "in": [6, 40], "eff": 0.88, "kg": 0.019, "url": "https://www.pololu.com/product/2881"},
    d42v110f12: {"name": "Pololu D42V110F12", "volt": 12, "amps": 9, "in": [12, 60], "eff": 0.9, "kg": 0.019, "url": "https://www.pololu.com/product/5677", "guess": ["kg"]},
  },
  rails: {
    d24v150f6: {"name": "Pololu D24V150F6", "volt": 6, "amps": 15, "peak": 32, "in": [7.2, 40], "drop": [1.2, 1.6], "eff": 0.88, "kg": 0.019, "url": "https://www.pololu.com/product/2882"},
    d24v150f7: {"name": "Pololu D24V150F7", "volt": 7.5, "amps": 15, "peak": 32, "in": [9, 40], "drop": [1.5, 2], "eff": 0.88, "kg": 0.019, "url": "https://www.pololu.com/product/2883"},
    ubec6: {"name": "Hobbywing UBEC 10A HV", "volt": 6, "amps": 10, "peak": 25, "in": [9, 58.8], "drop": [1, 1.5], "eff": 0.88, "kg": 0.035, "url": "https://www.hobbywing.com/en/products/ubec-10a-hv289", "guess": ["drop", "eff"]},
    ubec7: {"name": "Hobbywing UBEC 10A HV", "volt": 7.4, "amps": 10, "peak": 25, "in": [9, 58.8], "drop": [1, 1.5], "eff": 0.88, "kg": 0.035, "url": "https://www.hobbywing.com/en/products/ubec-10a-hv289", "guess": ["drop", "eff"]},
    xl4015: {"name": "XL4015", "volt": 6, "amps": 5, "peak": 7, "in": [8, 36], "drop": [0.3, 0.3], "eff": 0.9, "kg": 0.02, "url": "https://www.xlsemi.com/datasheet/XL4015-EN.pdf", "guess": ["kg"]},
    uno5: {"name": "Arduino Uno, 5V", "volt": 5, "amps": 0.8, "peak": 1, "in": [7, 12], "drop": [1.2, 1.2], "eff": 0.65, "kg": 0, "url": "https://forum.arduino.cc/t/maximum-current-from-the-5v-pin/3246", "guess": ["peak", "drop", "eff"]},
    lm2596: {"name": "LM2596", "volt": 6, "amps": 3, "peak": 4.5, "in": [7.2, 40], "drop": [1.16, 1.16], "eff": 0.8, "kg": 0.011, "url": "https://www.ti.com/lit/ds/symlink/lm2596.pdf", "guess": ["kg"]},
  },
  wires: {"awg22": {"name": "22 AWG", "ohm": 0.0529}, "awg18": {"name": "18 AWG", "ohm": 0.0209}, "awg14": {"name": "14 AWG", "ohm": 0.0083}, "from": "ohm per metre of copper at 20 °C, from the cross-section"},
  air: {"bores": [10, 12, 16, 20, 25], "share": 0.9, "kg": 0.45, "from": "share: a Robocon team prints 72 N at 4 bar for a 16 mm cylinder and 434 N at 6 bar for one of 32 mm, both 0.9 of pressure times area. kg: a guess for two small cylinders, a valve and the tubes.", "url": "https://www.pcbway.com/project/sponsor/ROBOCON_BOTS.html"},
  shop: {"torque": 0.8, "late": 0.03, "play": 1.5, "url": "https://www.rockcrawler.de/thread/44471-der-servo-test-thread-ist-den-werksangaben-zu-trauen/?pageNo=4"},
  guess: {"hot": 120, "idle": 0.03, "copper": 0.5, "heat": 450, "belt": 0.95, "spool": 0.85, "wires": 10, "air_around": 25, "air_cooling": 10, "board": 4.5, "reboot": 1.5, "burnt": 1.25, "logic": 3.9, "spread": 0.05, "wake": 0.15, "slack": 0.08, "cooked": 130, "tired": 0.15, "copper_heat": 0.00393, "lost": {"none": 0.3, "wild": 0.25, "off": 0.25, "far": 0.9, "can": 0.6}},
  rules: {"nominal": 24, "highest": 42, "bar": 6, "from": "Rules 11.13, 11.14 and 11.15 of the Rulebook V1.1"},
};
