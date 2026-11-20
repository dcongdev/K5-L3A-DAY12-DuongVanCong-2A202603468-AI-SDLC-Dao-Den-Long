# Đảo Đèn Lồng

- Đọc đề Phase 2 trong `thamkhao/phase2.md`. Contract v1.1 chạy ở 60 tick mỗi giây. Tách tick đầu vào khỏi sim_tick khi pause.
- Giữ mô phỏng trong `src/game.mjs` và bản đồ trong `src/maps.mjs`, độc lập với trình duyệt. Dùng WebGL cho phần hiển thị.
- Tạo lại HTML bằng `node src/build-web.mjs` khi sửa mã game hoặc contract.
- Chạy `node tests/phase1.mjs`, `node tests/phase2.mjs` và `node tests/playthrough.mjs`. Lưu kết quả thực tế trong ghi chép Phase 2.
