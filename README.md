# Học Viên
- Tên: Dương Văn Công
- MSSV: 2A202603468
- Lớp: L3A

# Đảo Đèn Lồng — Phase 1

Đêm 1 · Đảo Bến. Điều khiển Mây gom đom đóm, thắp năm Đèn Lồng Lớn và tránh Bóng Mực trước bình minh.

## Chơi

Bấm đúp vào [src/index.html](src/index.html) để mở game trực tiếp bằng trình duyệt. Nếu muốn chạy qua localhost, dùng Node.js 22 trở lên và chạy lệnh sau từ thư mục gốc:

```sh
node src/serve.mjs
```

Mở [http://127.0.0.1:8080](http://127.0.0.1:8080) và chọn **Vào đảo**. Dùng WASD để đi, ←/→ để xoay camera, Space để nhảy, E để nạp đèn gần nhất và Q để tỏa sáng. Khi kết thúc, chọn **Chơi lại**.

Mỗi đom đóm nhặt được cộng 10 điểm, mỗi đèn thắp được cộng 100 điểm và mỗi Bóng Mực làm choáng cộng 20 điểm. Khi thắng, cộng 2 điểm cho mỗi giây nguyên còn lại và 50 điểm cho mỗi lửa còn lại.

Sau khi sửa mô phỏng, giao diện hoặc tuning, chạy `node src/build-web.mjs` để tạo lại bản HTML mở trực tiếp.

## Headless và kiểm chứng

```sh
node src/headless.mjs --seed 468 --night 1 --ticks 120 --out result.jsonl
node tests/phase1.mjs
node tests/playthrough.mjs
```

Dùng `--scenario`, `--inputs` và `--snapshot-every` để chạy tình huống tùy chỉnh. `game.contract.json` chứa lệnh và thông số được dùng chung bởi hai chế độ. Xem [ghi chép Phase 1](docs/phase-1.md) để biết các giả định và bằng chứng.

## Sáng tạo của tôi

Các lớp mây trôi, ánh trăng và quầng đom đóm được vẽ theo thời gian của trình duyệt. Chúng chỉ nằm trong lớp hiển thị. Bộ test chạy cùng seed hai lần và đối chiếu từng byte JSONL.
