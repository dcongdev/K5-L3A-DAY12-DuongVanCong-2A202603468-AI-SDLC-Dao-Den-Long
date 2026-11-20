# Đảo Đèn Lồng v1.0.0

[Video demo MP4](docs/demo/demo.mp4) · [Ghi chép phát hành Phase 4](docs/phase-4.md) · [Nhật ký AI](docs/ai-log.md) · [Changelog](CHANGELOG.md)

## Học viên
- Tên: Dương Văn Công
- MSSV: 2A202603468
- Lớp: L3A

## Chơi offline

Mở [src/index.html](src/index.html) bằng Edge hoặc Chrome có WebGL. Nếu dùng ZIP phát hành, giải nén rồi mở `index.html`. Chọn **Bắt đầu hành trình** → **Vào đảo**.

WASD di chuyển, kéo chuột hoặc dùng ← → để xoay camera, Space nhảy, Shift lướt, E nạp đèn hoặc châm dầu, Q tỏa sáng và Esc/P tạm dừng.

Đèn cần 10 đom đóm để thắp lần đầu và 5 để thắp lại. Khi đèn còn dưới 30 dầu, vùng an toàn biến mất và Bóng Mực có thể hút dầu. Giữ ít nhất 3, 4 hoặc 5 đèn sáng lúc bình minh ở Đêm 1, 2 hoặc 3. Bật **Bảng màu dễ phân biệt** trong Cài đặt để đổi màu viền, mắt Bóng Mực và ký hiệu cảnh báo.

## Kiểm thử

Cần Node.js 22 trở lên để build, chạy server và kiểm thử.

```powershell
node scripts/check-release.mjs
node tests/browser.mjs
node src/headless.mjs --seed 468 --night 3 --ticks 18000 --out result.jsonl
```

`tests/browser.mjs` dùng Edge headless trên Windows. Có thể đặt `EDGE_PATH` nếu Edge nằm ở vị trí khác.

## Đóng gói web

```powershell
.\scripts\package-release.ps1
```

ZIP được tạo tại `dist/dao-den-long-v1.0.0-web.zip`. Script in mã SHA-256 để đối chiếu khi tải hoặc phát hành.
