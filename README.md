# Học Viên
- Tên: Dương Văn Công
- MSSV: 2A202603468
- Lớp: L3A

# Đảo Đèn Lồng — Phase 3

Mở trực tiếp [src/index.html](src/index.html) trong Edge hoặc Chrome có WebGL. Chọn **Bắt đầu hành trình**, rồi **Vào đảo**. Game chạy offline. Có thể chạy qua localhost bằng `node src/serve.mjs` với Node.js 22 trở lên.

WASD di chuyển, kéo chuột hoặc dùng ← → để xoay camera, Space nhảy, Shift lướt, E nạp đèn hoặc châm dầu, Q tỏa sáng và Esc/P tạm dừng.

Đèn cần 10 đom đóm để thắp lần đầu và 5 để thắp lại. Khi đèn còn dưới 30 dầu, vùng an toàn biến mất và Bóng Mực có thể hút dầu. Giữ ít nhất 3, 4 hoặc 5 đèn sáng lúc bình minh ở Đêm 1, 2 hoặc 3. Bật **Bảng màu dễ phân biệt** trong Cài đặt để đổi màu viền, mắt Bóng Mực và ký hiệu cảnh báo.

```sh
node src/build-web.mjs
node tests/phase1.mjs
node tests/phase2.mjs
node tests/phase3.mjs
node tests/playthrough.mjs
node src/headless.mjs --seed 468 --night 3 --ticks 18000 --out result.jsonl
```

Quyết định thiết kế, thay đổi contract và kết quả kiểm thử nằm trong [ghi chép Phase 3](docs/phase-3.md).
