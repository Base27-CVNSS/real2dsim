# DroneLab VN · Mô phỏng drone trên WebGIS Việt Nam

[Chạy DroneLab VN](https://base27-cvnss.github.io/real2dsim/) · [URDF X450](x450.urdf) · [Policy ONNX](waypoint.onnx) · [Mô phỏng mặt đất real2Dsim](https://base27-cvnss.github.io/real2dsim/site/?lang=vi)

Dùng trình duyệt hiện đại hỗ trợ WebGL 2 và DecompressionStream. Quá trình suy luận ONNX, đọc URDF và mô phỏng diễn ra ngay trong trình duyệt. Có thể thử bản đồ địa hình 2D nếu máy thiếu WebGL 2.

## Bay thử

1. Giữ mẫu Drone X450 và chọn **Bắt đầu bay**. AI theo tuyến năm điểm rồi lặp lại. Kéo để xoay camera, cuộn để thay khoảng cách. Chọn địa danh ở góc trái để đổi sân.
2. Mở **WebGIS → Đặt điểm**. Lần chạm đầu thay tuyến cũ, mỗi lần tiếp theo thêm một điểm. Chọn **Xong**, thu bản đồ và chạy tiếp. Có thể đặt tối đa 64 điểm trong bán kính 1,4 km. Trần thử là 400 m trên bề mặt.
3. Với **Thủ công**, dùng W/A/S/D để di chuyển theo hướng robot, Q/E để quay, Space và Shift trái để lên xuống. Nhấn P để tạm dừng. Điện thoại có cụm phím cảm ứng. **Hạ cánh tại chỗ** giảm độ cao. Dùng nút đặt lại sau va chạm.
4. Để thử SpotMicro, đổi mẫu ngay trong **Mô phỏng**. Robot dùng khớp và lưới từ [bộ SpotMicro](../robots/spotmicro), bước theo động học nghịch trên sàn bán kính thử 14 m. Chọn tuyết, cát xốp và quan sát hệ số ma sát, độ lún. Mở trình mô phỏng gốc để thử cân bằng động lực học với MuJoCo.

## URDF & AI

Chọn kiểu bay bốn động cơ hoặc chạy trên sàn trước khi nạp. Chọn một tệp URDF (tối đa 2 MiB) cùng tất cả lưới STL, OBJ, DAE cần dùng (tổng tối đa 48 MiB). Dùng tên tệp riêng biệt, đơn vị mét và kg, tối đa 256 link. Kiểm tra tổng khối lượng, cây khớp, cảnh báo và dùng thanh trượt thử từng khớp. X450 có vỏ hiển thị chi tiết dựng theo vị trí khớp. Khi nạp lại URDF mẫu, ứng dụng hiển thị trực tiếp các hình khối trong tệp.

Drone dùng mô hình chất điểm bước 1/60 giây, giới hạn lực đẩy theo khối lượng và bảng động cơ, với gió ngang và tư thế hiển thị xấp xỉ. Tệp URDF thay hình học và khối lượng. Vùng va chạm, khoảng sáng và bộ điều khiển theo loại robot dùng kích thước quy ước. Chưa giải động lực học 6 bậc tự do, lực từng cánh hoặc mô-men từng khớp từ URDF. Các tư thế và vùng va chạm của robot tùy chỉnh có thể khác phần cứng.

### Giao diện policy

[Waypoint-10](waypoint.onnx) là mạng học bám điểm đích từ dữ liệu tổng hợp, gồm các lớp 10 → 32 → 24 → 3 với kích hoạt tanh giữa các lớp. Chương trình gọi mạng 20 lần/giây qua [bộ đọc ONNX của real2Dsim](../lib/onnx.js). Chọn **Chạy thử** để xem đầu ra với quan sát gần nhất hoặc bộ mẫu trước khi bắt đầu. **Dùng mẫu** khôi phục mạng đi kèm.

Tệp ONNX tối đa 5 MiB, một đầu vào float32 [1,10], một đầu ra [1,3]. Dùng các toán tử được bộ đọc hỗ trợ, ví dụ Gemm, Tanh, Relu. Nên dùng tệp từ nguồn tin cậy. Ứng dụng kiểm tra số chiều, suy luận thử và từ chối đầu ra không hữu hạn.

| Chỉ số đầu vào | Nội dung và quy ước chuẩn hóa |
|---|---|
| 0, 1 | Sai số đích theo Đông và Bắc chia L. Khi bay, L = max(12 m, vận tốc đặt × 2 s). Khi đi, L = 0,7 m. |
| 2 | (Độ cao đặt − đo cao + độ tăng địa hình dự báo sau 2 giây) / 8 m. Bỏ phần địa hình giảm. Bằng 0 với robot trên sàn. |
| 3, 4 | Vận tốc Đông và Bắc chia vận tốc đặt. |
| 5 | Vận tốc lên chia 4 m/s. |
| 6–9 | Tia Đông, Bắc, Tây, Nam chia giá trị nhỏ hơn giữa tầm quét và L khi bay. Trên sàn dùng 1,25 m thay L. |

Các giá trị có dấu giới hạn trong [−1, 1], khoảng cách trong [0, 1]. Ba đầu ra là lệnh vận tốc Đông, Bắc, lên trong [−1, 1]. Giới hạn độ lớn vector ngang theo tốc độ đặt, chiều đứng tối đa 4 m/s. SpotMicro bỏ qua trục đứng. AI cần GNSS, IMU, LiDAR và khi bay cần cả đo cao. Không đảm bảo tránh được mọi vật cản. Nút **Đặt lại** xóa trạng thái policy và đưa robot về gốc.

## Cảm biến và địa hình

- Trục ENU gồm X Đông, Y Bắc, Z lên. GNSS hiển thị tọa độ WGS 84, IMU hiển thị góc nghiêng, chúi và hướng. Đây là số đo lý tưởng.
- LiDAR quét 72 tia ngang mỗi 5° trong khung ENU. Máy đo cao quét xuống từ tâm robot, tối đa 500 m. [Bộ dò tia](../lib/rays.js) chọn giao điểm gần nhất với tam giác địa hình, mặt nước, sàn và khối thử. Bật **Vật cản thử nghiệm** tại điểm đầu Hạ Long để kiểm tra bốn hướng lần lượt 27, 51, 41, 65 m. Vân phủ thực vật được vẽ trên bề mặt.
- Hệ số ma sát dùng [bảng thời tiết](../lib/weather_table.js) theo loại nền và thời tiết. Áp suất tiếp xúc p = mg/A với A giả định 18 cm² cho bốn chân và 24 cm² cho càng đáp. Độ lún theo [tham số nền](../lib/soil.js) là (p/k)^(1/n), chặn ở 12 cm cho cát và cộng tối đa 5 cm lớp tuyết. Robot bay tự do không bị lún. Ma sát và lún giới hạn gia tốc đi trên sàn.
- Năm vùng thử là Vịnh Hạ Long, Tam Cốc, Sa Pa, Sơn Trà và Bến Tre. Mỗi vùng dùng 321 × 321 mẫu cách 1 giây cung (khoảng 30 m), gốc ở giữa. Tệp .dem là Int16 little-endian nén gzip, thứ tự từ Bắc xuống Nam và Tây sang Đông. Nội suy theo tam giác. Hạ Long và Sơn Trà hạ lưới 5 m để dựng đường nước mô phỏng. Tọa độ là quy đổi cục bộ gần đúng.
- Nguồn [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) lớp Skadi, gồm SRTM và dữ liệu độ cao toàn cầu. [Ghi công theo nguồn](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Nền đường phố tùy chọn của [OpenStreetMap và cộng đồng đóng góp](https://www.openstreetmap.org/copyright) cần Internet. Ứng dụng trở lại lớp địa hình cục bộ khi tải nền thất bại.

Đây là sân thử mô phỏng. Công trình, thời tiết, nước và bề mặt tiếp xúc đều giả lập. Không sử dụng để dẫn đường, xác định vùng được phép bay hoặc điều khiển thiết bị thật.

## Điện & tải

Mở **Linh kiện** để xem danh sách theo cấu hình. Xuất **BOM · CSV** dạng UTF-8 có số lượng, thông số và đường dẫn đối chiếu. Danh sách chỉ là mẫu tham khảo.

| Servo | Nguồn | Mô-men khóa | Tốc độ không tải | Dòng khóa ban đầu |
|---|---|---|---|---|
| [TowerPro SG90 Analog](https://towerpro.com.tw/product/sg90-analog/) | 4,8 V | 1,8 kgf·cm | 0,12 s/60° | 0,80 A giả định |
| [TowerPro MG90S](https://towerpro.com.tw/product/mg90s-3/) | 4,8 V | 1,8 kgf·cm | 0,10 s/60° | 0,95 A giả định |
| [TowerPro MG996R](https://towerpro.com.tw/product/mg996r/) | 6 V | 11 kgf·cm | 0,15 s/60° | 1,4 A theo hãng, chưa nêu điện áp đo |

- Dòng khi chạy không tải lần lượt là 0,15 và 0,16 A giả định cho hai servo nhỏ, 0,17 A theo hãng cho MG996R. Bảng trong mô phỏng mặt đất dùng 1,12 A ở 4,8 V cho MG996R, nội suy từ giả định 1,4 A ở 6 V. Đây chưa phải số đo ở 4,8 V.
- **Giả định hàng lô** giữ yêu cầu mô-men theo tỷ lệ của mẫu hãng. Mặc định chỉ còn 70% mô-men khóa. Đây là kịch bản chưa đo, có thể thay đổi cả tỷ lệ và dòng khóa. Với u bằng mô-men yêu cầu chia mô-men khóa khả dụng, giới hạn 0 đến 1, tốc độ = (π/3) × (1 − u) / thời gian quay 60°. Dòng chạy nội suy tuyến tính từ không tải đến khóa. Khi u đạt 1, ứng dụng cảnh báo kẹt tải.
- Dòng BEC cho servo lấy số servo × dòng khóa × 1,25. Mức dự phòng 25% là lựa chọn mô phỏng. Tải điện tử 4 W dùng đường riêng. Hiệu suất quy đổi giả định 90%. Pin LiPo 3S có điện áp danh định 11,1 V, đầy 12,6 V. Ứng dụng so sánh dòng đỉnh với dung lượng Ah × hệ số C và ước lượng thời gian dùng 80% pin.
- Với [SunnySky X2212 V3](https://sunnyskyusa.com/products/sunnsky-x2212), mô hình nội suy dòng theo lực đẩy tại 11,1 V. Cấu hình 980 KV dùng APC9045, 1250 và 1400 KV dùng APC9047. Khi treo, mỗi động cơ gánh 1/4 trọng lượng. Công suất đỉnh ước tính bằng 4 × 11,1 × dòng lớn nhất trong bảng thử cộng (công suất khóa đồng thời của servo + 4 W) / 0,9. Khi dùng SpotMicro, bỏ phần động cơ bay.
- Điện áp đầy khác với xung quá áp. Các kết quả chưa tính xung đóng cắt, nhiệt, sụt áp dây và nội trở pin. Kiểm tra datasheet của đúng phiên bản, đo dòng, điện áp và nhiệt độ dưới tải trước khi chọn nguồn hay lắp ráp.

## Chạy cục bộ và kiểm thử

Tại thư mục gốc, chạy `node server/dev.mjs` với Node.js 24 rồi mở [localhost:8120/drone/](http://localhost:8120/drone/). Bản GitHub Pages phục vụ thư mục gốc nhánh `gh-pages` với `.nojekyll`. Mỗi lần phát hành cần đồng bộ nhánh này với commit đã kiểm thử trên `main`.

```sh
node test/drone.mjs
node test/sensors.mjs
node test/objects.mjs
node test/supply.mjs
```

Bài thử DroneLab kiểm tra ONNX, URDF, đặc tính servo, cảnh báo nguồn, ma sát và lún, tia, va chạm, hạ cánh, SpotMicro và một vòng AI trên mỗi địa hình. Khi có esbuild trong PATH, chạy `node tools/drone_offline.mjs DroneLab-VN.html` để tạo tệp HTML độc lập. Bản này chứa mã, phông, địa hình, mô hình và policy. Ảnh hãng, liên kết ngoài và lớp bản đồ đường phố vẫn cần mạng.

## Mã nguồn và hình ảnh

Kế thừa [real2Dsim của Phan Tran Anh Quan](https://github.com/Jokejoker-designer/real2dsim). Giữ [NOTICE](../../NOTICE) và [giấy phép](../../LICENSES.md) của dự án. Lõi mô phỏng và sửa đổi thuộc MPL-2.0, giao diện và công cụ đóng gói thuộc Apache-2.0. [Three.js](../vendor/three/LICENSE.txt) và [SpotMicro](../robots/spotmicro/LICENSE) theo giấy phép kèm mã. Biểu tượng [Lucide](LICENSE-Lucide.txt), phông [IBM Plex Sans](../fonts/LICENSE-IBM-PLEX.txt).

Ảnh [SG90](https://commons.wikimedia.org/wiki/File:Micro_Servo_Motor_TowerPro_SG90_e_Acess%C3%B3rios.png) và [MG90S](https://commons.wikimedia.org/wiki/File:Micro_Servo_Motor_TowerPro_MG90S_e_Acess%C3%B3rios.png) của Luiz Augusto Souza de Mesquita theo CC0. [GY-521](https://commons.wikimedia.org/wiki/File:GY-521_MPU-6050_Module_3_Axis_Gyroscope_%2B_Accelerometer_0487.jpg) của Nevit Dilmen, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), được real2Dsim thu nhỏ và đặt lên nền trắng. Ảnh X2212 và MG996R được tải trực tiếp từ trang hãng khi xem danh sách. Tệp URDF, lưới và ONNX người dùng chọn được đọc tại máy.
