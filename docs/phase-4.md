# Phase 4 — Bản phát hành v1.0.0

## Phạm vi

Workspace có checklist Checkpoint 4–5, rubric và hướng dẫn nộp bài. Ticket-04 chi tiết chưa có trong thư mục đề. Bản này dùng các tiêu chí công khai trong những tài liệu hiện có và giữ Test Contract v1.2. Ngưỡng đo sử dụng mức kế thừa từ Phase 2 là trung bình từ 30 FPS ở 1280×720 và headless hoàn tất một đêm trong 30 giây.

## Gói web ngoại tuyến

- Chạy `powershell -ExecutionPolicy Bypass -File scripts/package-release.ps1` trên Windows có Node.js 22 trở lên để tạo ZIP trong `dist/`. Giải nén và mở `index.html` bằng trình duyệt có WebGL. Người chơi không cần cài Node.js.
- Bản ZIP kiểm tra ngày 2026-11-27 có 4 tệp gồm `index.html`, `README.md`, `LICENSE` và `CREDITS.md`. SHA-256 là `39d5f2f2dc9f4ca8ba803abfbcb9d079234fa769e33d710a76ea972a9022d955`. Khi tạo lại ZIP, dùng mã băm do script in ra cho bản mới.
- Chạy build trong thư mục tạm chỉ có nguồn, contract và bài kiểm thử. SHA-256 của HTML build lại trùng với HTML trong ZIP. Bản ZIP không chứa cấu hình môi trường hoặc lịch sử Git.

## Kiểm tra và đo

| Kiểm tra | Kết quả |
| --- | --- |
| Phase 1 trên bản sao nguồn sạch | 4 nhóm đạt |
| Phase 2 trên bản sao nguồn sạch | 16 nhóm đạt |
| Phase 3 trên bản sao nguồn sạch | Đạt, gồm dầu, hút dầu, thắp lại và kết quả bình minh |
| Playthrough trên bản sao nguồn sạch | Đạt cả 3 đêm bằng fixture |
| Headless Đêm 3 trên Node.js v24.22.3 | 18.000 tick trong 188,6 ms |
| Edge WebGL mở HTML đã giải nén ở 1280×720 | Đạt. FPS trung bình theo đêm là 60,0 / 59,3 / 60,0. Không ghi nhận ngoại lệ JavaScript. |
| Video demo | MP4 H.264, 30,07 giây, 675.320 byte. FFmpeg giải mã đủ 451 khung hình. |

Máy đo dùng Intel Core i5-1135G7 và Intel Iris Xe Graphics với ANGLE D3D11. Bài kiểm tra trình duyệt chạy đoạn chơi, tạm dừng, lưu cài đặt, châm dầu bằng E, chuyển đêm và màn Bình Minh. Các cảnh chuyển đêm dùng fixture để tới nhanh các điểm kiểm tra. Video không có track âm thanh. [Báo cáo Edge](proof/phase4/browser.json) · [Ảnh ba đêm](proof/phase4/) · [Video demo](demo/demo.mp4)

Test ẩn của bên chấm và lượt chơi thủ công hết chiến dịch mặc định chưa được xác nhận. Playthrough kiểm tra đường đi và luật thắng bằng dữ liệu kiểm thử có kiểm soát.

## Hồi cứu

- **Phase 1:** Kiểm thử headless đặt nền cho di chuyển, nạp đèn và giao tranh. Giữ kịch bản hồi quy khi đổi luật về sau. [Ghi chép Phase 1](phase-1.md)
- **Phase 2:** Tách WebGL khỏi mô phỏng để cùng một luật chạy trong game và CLI. Playthrough dùng fixture giúp phát hiện đường đi kẹt sau thay đổi ưu tiên bục nhảy. [Ghi chép Phase 2](phase-2.md)
- **Phase 3:** Lưu dầu bằng số nguyên theo tick giúp kiểm thử chính xác ngưỡng 30 và tick cạn dầu. Test thắng sớm phải đổi khi mục tiêu chuyển sang sống tới bình minh. [Ghi chép Phase 3](phase-3.md)
- **Phase 4:** Build lại từ bản sao sạch và chạy từ HTML đã giải nén để xác minh gói bàn giao. Video ghi đoạn chơi và các điểm kiểm thử bằng trình duyệt.
- Khi rà toàn bộ đề, trợ lý ban đầu đếm thiếu phase vì chỉ nhìn phạm vi game đang triển khai. Lộ trình trong thư mục tài liệu tham khảo cũng cần được đọc, kể cả khi thư mục đó nằm trong `.gitignore`.
- Codex hỗ trợ đọc ticket, sửa mã, kiểm thử và soạn tài liệu. Test tự động và việc tái sử dụng bộ kiểm tra giúp giảm số vòng xử lý lại. [Nhật ký AI và ước tính](ai-log.md)

## Bàn giao trước commit

- Harness `node scripts/check-release.mjs` đã chạy đạt. Build HTML cho cùng SHA-256 và các test Phase 1–3, playthrough đều đạt. Lượt headless Đêm 3 trong lần chạy harness mất 151,6 ms.
- Kiểm tra hồi quy và playthrough từ snapshot Git sạch tại `2723fb7`, `9553acc`, `6d9fc5f` và `be842d6` đều đạt.
- Mốc đề xuất để chốt tag là `9553acc` cho Phase 1, `6d9fc5f` cho Phase 2 và `be842d6` cho Phase 3. Tag Phase 1 cục bộ hiện trỏ vào `2723fb7`, commit có cùng kết quả headless nhưng trước phần hoàn thiện giao diện và build offline ở `9553acc`.
- Khi phát hành, commit Phase 4 rồi gắn `phase-4` và `v1.0.0` vào commit đó. Dùng ZIP trong `dist/` làm asset cho GitHub Release. Sau khi push, kiểm tra bốn tag bằng bản clone GitHub và dùng cửa sổ ẩn danh để xác nhận Release, ZIP và video mở được công khai.

## Rà theo RULES.md ngày 2026-11-30

- Chạy lại `node scripts/check-release.mjs`. HTML sinh lại khớp bản lưu, các nhóm kiểm tra Phase 1–3 và playthrough đều đạt. Lượt headless đủ 18.000 tick mất 186,8 ms.
- Git cục bộ mới có tag `phase-1`. Reflog ghi nhận commit Phase 2 từng được amend từ `05220ed` thành `6d9fc5f`. Mốc hạn bài lab dựa trên tag và Release trên GitHub. Các mốc ngày giờ trong commit không chứng minh thời điểm nộp.
- Git bỏ qua `.env` và không thấy tệp này trong lịch sử các ref được kiểm tra. Rà theo một số mẫu khóa phổ biến không thấy kết quả. Đây là kiểm tra theo mẫu.
- Theo xác nhận của học viên sau lượt rà, Coach đã cho phép nộp ngoài hạn. Trạng thái Public của repo, Release và video vẫn chờ kiểm tra sau khi phát hành.

## Nội dung GitHub Release v1.0.0

**Đảo Đèn Lồng v1.0.0** là bản game WebGL ba đêm. Người chơi thu thập đom đóm, châm dầu và giữ đủ đèn sáng tới bình minh. Bản phát hành có chế độ bảng màu dễ phân biệt và hỗ trợ kiểm thử headless theo Test Contract v1.2.

Tải `dao-den-long-v1.0.0-web.zip`, giải nén rồi mở `index.html` bằng Edge hoặc Chrome. Có thể chơi offline.

- Asset phát hành là `dist/dao-den-long-v1.0.0-web.zip`. SHA-256 của gói này được ghi ở mục **Gói web ngoại tuyến**.
- Video demo nằm ở `docs/demo/demo.mp4`, được liên kết ở đầu README.
- Lượt đo Edge ở 1280×720, thông tin cấu hình máy và kết quả test được ghi trong mục **Kiểm tra và đo**.

## Kiểm chứng lại trước khi chốt nguồn

- Từ bản sao nguồn sạch, harness chạy đạt Phase 1–3 và playthrough cả ba đêm. Headless xử lý đủ 18.000 tick trong 135,8 ms.
- ZIP có đúng bốn tệp. HTML, LICENSE và CREDITS trong ZIP có cùng SHA-256 với các tệp tương ứng trong bản sao nguồn. SHA-256 của ZIP giữ nguyên như mục **Gói web ngoại tuyến**.
- Edge mở trực tiếp HTML đã giải nén và đạt trung bình 59,3 / 58,3 / 60,0 FPS ở 1280×720 qua ba đêm. Không ghi nhận ngoại lệ JavaScript. Luồng chuyển đêm sử dụng fixture.
