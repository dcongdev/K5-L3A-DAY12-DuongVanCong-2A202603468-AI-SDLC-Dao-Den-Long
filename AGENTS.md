# Đảo Đèn Lồng

- Đề Phase 1 nằm trong `thamkhao/phas1.md`. Giữ nguyên tên trường, mốc tick và thứ tự xuất JSONL của Test Contract.
- Giữ logic mô phỏng chung trong `src/game.mjs`, tách khỏi DOM, mạng và thời gian thực.
- Đọc tuning từ `game.contract.json` ở cả hai chế độ.
- Kiểm tra với `node --check src/game.mjs` và `node tests/phase1.mjs`. Chạy giao diện bằng `node src/serve.mjs`.
- Lưu kết quả kiểm chứng thật và ghi rõ trường hợp chưa chạy.
