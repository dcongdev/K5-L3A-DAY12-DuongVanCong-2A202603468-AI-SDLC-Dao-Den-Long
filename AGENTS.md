# Đảo Đèn Lồng

- Đọc Ticket-03 trong `thamkhao/phase3.md` và dùng `thamkhao/phase2.md` cho các luật được kế thừa. Contract v1.2 chạy ở 60 tick mỗi giây. Tách tick đầu vào khỏi sim_tick khi pause.
- Lưu dầu theo đơn vị nguyên 1/60 và chỉ làm tròn khi hiển thị hoặc ghi contract. Trừ dầu trước tương tác và xét bình minh cuối tick.
- Giữ mô phỏng trong `src/game.mjs` và bản đồ trong `src/maps.mjs`, độc lập với trình duyệt. Dùng WebGL cho phần hiển thị.
- Tạo lại HTML bằng `node src/build-web.mjs` khi sửa mã game hoặc contract.
- Chạy `node tests/phase1.mjs`, `node tests/phase2.mjs`, `node tests/phase3.mjs` và `node tests/playthrough.mjs`. Chạy thêm `node tests/browser.mjs` khi thay đổi WebGL hoặc HUD. Lưu kết quả thực tế trong ghi chép Phase 3.
- Phase 4 dùng `scripts/package-release.ps1` để đóng gói ZIP ngoại tuyến. Chạy lại các test từ bản sao nguồn sạch, mở HTML từ ZIP qua `LANTERN_WEB_ENTRY` và lưu số đo vào ghi chép Phase 4.
- Dùng `node scripts/check-release.mjs` trước bàn giao. Harness kiểm tra HTML sinh lại có khớp bản lưu và chạy toàn bộ test headless. Khi trả lời về phạm vi, đọc cả lộ trình trong `thamkhao/README.md`.
