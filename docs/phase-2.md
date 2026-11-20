# Nghiệm thu Phase 2

| Hạng mục | Tiêu chí và cách kiểm tra |
|---|---|
| Điều khiển, bản đồ, combat | Test Phase 2 kiểm tra nhảy, lướt, cầu, bục nhảy, tầng, dốc, vùng an toàn, rơi, hồi sinh, các tick sinh và ưu tiên kết quả. |
| Gió Lạc | Đêm 2/3 sinh theo lịch. Scenario drifter kiểm tra cướp trước khi Bóng Mực đánh, chuyển flee và trả đom đóm khi trúng pulse. |
| Bùa Gió | Scenario charm kiểm tra nhặt, tăng tốc, lướt liên tiếp, hết hiệu lực và tái sinh. |
| Chuỗi ba Đêm | Playthrough dùng fixture đom đóm để đi qua bản đồ và nạp đèn. Browser fixture kiểm tra giới thiệu, chuyển đêm, tổng điểm Bình Minh và chơi lại sau khi thua. |
| Tạm dừng | Scenario pause kiểm tra sim_tick và bộ đếm đóng băng. Edge kiểm tra mở menu, cài đặt, tiếp tục và chơi lại. |
| Cài đặt | Hai thanh trượt điều chỉnh âm lượng và độ nhạy kéo camera. Browser test xác nhận giá trị âm lượng ghi vào localStorage. |
| Âm thanh | Web Audio phát nhạc nền và các tín hiệu theo sự kiện, kể cả báo gió và 10 giây cuối. Chưa nghe thử thủ công toàn bộ hiệu ứng. |
| HUD và WebGL | Kiểm tra hiển thị máu, thời gian, đèn, điểm, 10 ô, hồi chiêu, nhắc nạp và chỉ hướng. Ảnh và số đo Edge ở thư mục proof. |

Điểm xuất phát Đêm 3 đặt trên tầng 2 cạnh tháp vì đề không chỉ định tọa độ xuất phát của đêm này. Các bài kiểm thử ẩn của bên chấm chưa có kết quả. Ba đêm đã qua playthrough với fixture, chưa chơi thủ công hết chiến dịch mặc định.

## Kết quả kiểm thử ngày 2026-11-27

Chạy bằng Node.js v24.22.3 có sẵn trong Codex vì lệnh node mặc định đi qua nvm chưa có phiên bản hoạt động.

- tests/phase1.mjs đạt cả 4 nhóm kiểm tra.
- tests/phase2.mjs đạt cả 16 nhóm kiểm tra. Lượt headless 21.600 tick mất 260,9 ms.
- tests/playthrough.mjs đạt cả ba Đêm với fixture. Đêm 1 mất 1.399 tick và đạt 1.702 điểm. Đêm 2 mất 2.181 tick và đạt 1.936 điểm. Đêm 3 mất 2.018 tick và đạt 2.202 điểm.
- tests/browser.mjs đạt trên Edge WebGL ở 1280×720. FPS trung bình lần lượt là 60,0, 58,3 và 59,0 cho ba Đêm. Trình duyệt không ghi nhận ngoại lệ JavaScript. Báo cáo và ảnh nằm trong thư mục proof.
