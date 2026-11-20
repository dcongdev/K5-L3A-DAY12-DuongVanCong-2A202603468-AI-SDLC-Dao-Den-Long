# Phase 1 — giả định và kiểm chứng

## Giả định

- Đêm dài 180 giây. Đảo tròn bán kính 30 m có biên chặn, nên không có hình phạt rơi. Va chạm Bóng Mực không làm rơi đom đóm. Không dùng dash.
- Mây mang tối đa 12 đom đóm. Đèn cần 5 đom đóm. Một lần nhấn E nạp tối đa phần thiếu vào đèn chưa sáng gần nhất trong tầm.
- Chỉ đèn đã thắp có vùng an toàn. Tỏa sáng tốn 2 đom đóm cả khi không trúng địch. Bóng Mực choáng 2 giây và bị đẩy 3 m. Mây miễn nhiễm 1,5 giây sau khi bị chạm.
- Đom đóm và Bóng Mực trong màn chơi thường sinh theo seed. Danh sách scenario cung cấp thay thế danh sách mặc định và tắt tái sinh cho nhóm tương ứng.
- Điểm thưởng thời gian và lửa chỉ áp dụng khi thắng. Tất cả bán kính dùng XZ, kể cả khi Mây nhảy.

## Kiểm chứng

Chạy `node tests/phase1.mjs` để tái lập các case tick/di chuyển/nhảy, thắng và điểm, xung sáng và va chạm, bình minh, lỗi định dạng và JSONL tất định.


| Kiểm chứng | Kết quả thực tế |
|---|---|
| `node tests/phase1.mjs` | Đạt bốn nhóm kiểm tra contract. Hai lượt cùng seed cho JSONL giống từng byte. |
| `node tests/playthrough.mjs` | Màn mặc định seed 468 thắp đủ 5 đèn và thắng sau 1.660 tick, với 1.164 điểm và 2 lửa. |
| Máy chủ HTTP | Trang game, hai module JavaScript và tệp contract đều trả HTTP 200. |
| Microsoft Edge headless | Canvas vẽ được, nút Vào đảo hoạt động, gửi phím W thành công, không có ngoại lệ JavaScript trong lượt kiểm tra. |

Kiểm chứng trên Windows với Node.js 24.22.1. macOS và Linux chưa được chạy thử trực tiếp.

## Nhật ký AI

Codex đọc PRD-0, triển khai mô phỏng dùng chung, giao diện trình duyệt và các kịch bản nghiệm thu. Giữ tuning ở một nơi và dùng API chuẩn của Node.js và trình duyệt để tránh cài thêm thư viện. Phiên làm việc không có số liệu token hoặc chi phí chính xác.

Đồ họa được vẽ thủ tục bằng Canvas, không dùng tài sản bên ngoài.
