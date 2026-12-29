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

// Whose photo each part card shows, and the page it was taken from. The (i) on the photo opens this line. A part without a line here is shown without a photo.
// Only photos under an open licence are in this repository. real2dsim.com also shows photos that belong to makers and shops; those are not ours to give away.
// To add one: put it in assets/components/<id>.webp and write its line here, with page: the page with this very photo, never just the front page of a shop.
// licence: name and address, if the author gives one, then changed says what was done to the photo. A photo the maker gave you also gets site and sponsor:
//   ak70: { by: 'Name of the company', page: 'https://their page of this part', site: 'https://their website', sponsor: true },
export const PHOTO_OF = {
  mpu: { by: 'Nevit Dilmen', page: 'https://commons.wikimedia.org/wiki/File:GY-521_MPU-6050_Module_3_Axis_Gyroscope_%2B_Accelerometer_0487.jpg', licence: ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'], changed: ['Đã thu nhỏ và đặt lên nền trắng.', 'Scaled down and set on white.'] },
};
