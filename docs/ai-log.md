# Nhật ký sử dụng AI

## Công việc và lời nhắc chính

| Phase | Yêu cầu gửi Codex | Cách xác minh |
| --- | --- | --- |
| 1 | Tái dựng từ ghi chép Phase 1. Đọc PRD-0 và triển khai bản Đêm 1, mô phỏng dùng chung và CLI headless. | Chạy test contract và playthrough seed 468. |
| 2 | “phân tích yc của prj”, rồi “hãy code hoàn thành cái prj cho t”. Dùng Ticket-02 để rà bản ba đêm, sửa lệch luật và build WebGL. | Chạy Phase 1–2, playthrough ba đêm và kiểm tra Edge. |
| 3 | “làm phase 3 cho t”. Dùng Ticket-03 để cập nhật dầu, luật thắng, HUD và contract v1.2. | Thêm scenario cho giới hạn dầu, hút dầu, châm dầu, thắp lại và tick bình minh. Chạy hồi quy và Edge. |
| 4 | “hãy làm phase 4 cho t”, sau đó hoàn thiện phần còn thiếu và dừng trước commit. | Đóng gói, so khớp HTML từ bản nguồn sạch và ZIP, đo Edge, giải mã kiểm tra video, chạy harness bàn giao. |

Phase 4 không có Ticket-04 trong workspace. Codex dùng checklist và rubric làm phạm vi tạm thời. Đường dẫn lab board được kiểm tra, nhưng công cụ web của phiên này không mở được nội dung.

## Ước tính khối lượng

Phiên làm việc không cung cấp số token đầu vào, đầu ra hoặc hóa đơn theo phase. Bảng dưới ước tính token **của nội dung mã và tài liệu được thêm**, dùng khoảng 3–4 ký tự mỗi token. Số ký tự lấy từ phần dòng thêm trong thay đổi của từng phase, bỏ HTML sinh tự động và tệp nhị phân. Đây là chỉ số khối lượng bàn giao. Tổng token phiên và chi phí thực tế cần số liệu từ công cụ sử dụng.

| Phase | Ký tự xấp xỉ | Token nội dung ước tính |
| --- | ---: | ---: |
| 1 | 39.000 | 9.800–13.000 |
| 2 | 78.000 | 19.500–26.000 |
| 3 | 20.000 | 5.000–6.700 |
| 4 | Khoảng 15.000 | 3.750–5.000 |

Để giảm các vòng chạy lại, dùng fixture nhỏ cho luật của một tick, gom hồi quy vào một lệnh và giữ bộ đo trình duyệt riêng khỏi vòng thử headless. Sau lần trả lời thiếu Phase 3 và Phase 4, cập nhật `AGENTS.md` để nhắc đọc lộ trình trong `thamkhao/README.md` trước khi kết luận phạm vi.
