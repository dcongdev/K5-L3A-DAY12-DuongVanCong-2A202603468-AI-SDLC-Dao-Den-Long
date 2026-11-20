# Học Viên
- Tên: Dương Văn Công
- MSSV: 2A202603468
- Lớp: L3A

# Đảo Đèn Lồng — Phase 2

Mở trực tiếp [src/index.html](src/index.html) trong Edge hoặc Chrome có WebGL. Chọn **Bắt đầu hành trình**, rồi **Vào đảo**. Game chạy offline. Có thể chạy qua localhost bằng `node src/serve.mjs` với Node.js 22 trở lên.

WASD di chuyển, kéo chuột hoặc dùng ← → để xoay camera, Space nhảy, Shift lướt, E nạp đèn, Q tỏa sáng và Esc/P tạm dừng. Mỗi đèn cần 10 đom đóm và giữ tiến độ giữa các lần nạp.

```sh
node src/build-web.mjs
node tests/phase1.mjs
node tests/phase2.mjs
node tests/playthrough.mjs
node src/headless.mjs --seed 468 --night 3 --ticks 21600 --out result.jsonl
```

Các tiêu chí nghiệm thu, giả định và bằng chứng nằm trong [ghi chép Phase 2](docs/phase-2.md).