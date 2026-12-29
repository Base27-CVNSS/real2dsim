# Component Photos (`site/assets/components/`)

Photos of real parts, resized to **WebP** (`.webp`), **4:3** (`640×480`), under **80 KB** each. The page loads them from here (`img-src 'self'`, no hotlinking).

Only `mpu.webp` is here, because it has an open licence. The page works without the others: a part without a photo says so on its card. real2dsim.com also shows photos that belong to makers and shops, and those are not ours to give away.

Whose photo each one is, and the page it was taken from, is in [`site/component_photos.js`](../../component_photos.js). The (i) on the photo shows that line. The tables below name the file each part would use.

## Adding or replacing a photo

1. Check that it shows **exactly** the part on the card: same model, same board, same supply voltage. A look-alike can cost a student a burnt board.
2. Save it here as `<id>.webp`.
3. Write or replace its line in `site/component_photos.js` with the exact page it is from. A sponsor's own photo also gets `site` (their website) and `sponsor: true`; the card then says "Sponsor".
4. Run `node test/frames.mjs`. It fails on a photo without a source and on a source without a photo.

## Motors & Servos

| File | Component | Manufacturer | Part Number |
| --- | --- | --- | --- |
| `kg35.webp` | DS3235 35kg Digital Servo | DSSERVO | `DS3235SG-270` |
| `kg25.webp` | DS3225 25kg Digital Servo | DSSERVO | `DS3225MG` |
| `mg996r.webp` | MG996R High-Torque Servo | TowerPro | `MG996R` |
| `ak60.webp` | CubeMars AK60-6 V3.0 KV80 | CubeMars | `AK60-6-V3.0-KV80` |
| `ak70.webp` | CubeMars AK70-10 KV100 | CubeMars | `AK70-10-KV100` |
| `m2006.webp` | RoboMaster M2006 + C610 | DJI RoboMaster | `M2006-P36 / C610` |
| `m3508.webp` | RoboMaster M3508 + C620 | DJI RoboMaster | `M3508-P19 / C620` |
| `pololu.webp` | Pololu 37D 50:1 Metal Gearmotor 24V | Pololu | `4693` |

## Batteries

| File | Component | Manufacturer | Part Number |
| --- | --- | --- | --- |
| `ma2375s2.webp` | MaxAmps LiPo 2375mAh 2S 7.4V | MaxAmps | `LiPo-2375-2S` |
| `ma5450s2.webp` | MaxAmps LiPo 5450mAh 2S 7.4V | MaxAmps | `LiPo-5450-2S` |
| `ma2375s3.webp` | MaxAmps LiPo 2375mAh 3S 11.1V | MaxAmps | `LiPo-2375-3S` |
| `ma5450s3.webp` | MaxAmps LiPo 5450mAh 3S 11.1V | MaxAmps | `LiPo-5450-3S` |
| `ma2000.webp` | MaxAmps LiPo 2000mAh 6S 22.2V | MaxAmps | `LiPo-2000-6S` |
| `ma3750.webp` | MaxAmps LiPo 3750mAh 6S 22.2V | MaxAmps | `LiPo-3750-6S` |
| `ma5200.webp` | MaxAmps LiPo 5200mAh 6S 22.2V | MaxAmps | `LiPo-5200-6S` |
| `ma5600.webp` | MaxAmps LiPo 5600mAh 7S 25.9V | MaxAmps | `LiPo-5600-7S` |

## BEC / Buck Regulators & MCU

| File | Component | Manufacturer | Part Number |
| --- | --- | --- | --- |
| `d24v150f6.webp` | Pololu D24V150F6 6V 15A Buck | Pololu | `2882` |
| `d24v150f7.webp` | Pololu D24V150F7 7.5V 15A Buck | Pololu | `2883` |
| `ubec6.webp` | Hobbywing UBEC 10A HV (6V / 7.4V) | Hobbywing | `30603000` |
| `xl4015.webp` | XL4015 5A Step-Down Module | XLSEMI | `XL4015E1` |
| `lm2596.webp` | LM2596 3A Buck Module | Texas Instruments | `LM2596S-ADJ` |
| `d24v50f5.webp` | Pololu D24V50F5 5V 5A Buck (MCU) | Pololu | `2851` |
| `uno5.webp` | Arduino Uno R3 | Arduino | `A000066` |

## Power Wiring

| File | Component | Spec |
| --- | --- | --- |
| `awg14.webp` | 14 AWG Silicone Wire | 2.08 mm² tinned copper |
| `awg18.webp` | 18 AWG Silicone Wire | 0.82 mm² tinned copper |
| `awg22.webp` | 22 AWG Silicone Wire | 0.33 mm² tinned copper |

## Sensors (10)

| File | Component | Manufacturer | Part Number |
| --- | --- | --- | --- |
| `mid360.webp` | Livox Mid-360 | Livox | `MID-360` |
| `l2.webp` | Unitree 4D LiDAR L2 | Unitree Robotics | `4D-LiDAR-L2` |
| `xt32.webp` | Hesai PandarXT-32 | Hesai Technology | `XT32` |
| `vlp16.webp` | Velodyne VLP-16 (Puck) | Ouster / Velodyne | `VLP-16` |
| `a1.webp` | Slamtec RPLIDAR A1M8 | Slamtec | `RPLIDAR-A1M8-R6` |
| `d435i.webp` | Intel RealSense D435i | Intel RealSense | `82635D435IDK5P` |
| `vl53.webp` | ST VL53L5CX 8×8 ToF | STMicroelectronics | `VL53L5CXV0GC/1` |
| `luna.webp` | Benewake TF-Luna ToF | Benewake | `TF-LUNA` |
| `sr04.webp` | HC-SR04 Ultrasonic Sensor | Generic / SparkFun | `HC-SR04` |
| `mpu.webp` | MPU-6050 6-Axis IMU | TDK InvenSense | `MPU-6050 (GY-521)` |

## Rights

The photos belong to the people and companies named in `site/component_photos.js`. The licence of this project does not cover them. Prefer photos you took yourself, photos under an open licence (CC0, CC BY, CC BY-SA) or photos the maker gave you.
