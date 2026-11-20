# Phase 3 — Đèn cạn dầu

## Quyết định thiết kế

Mô phỏng biểu diễn dầu bằng số nguyên, mỗi đơn vị tương ứng 1/60 dầu. Mỗi tick mô phỏng trừ 1 đơn vị do tự hao và thêm 5 đơn vị cho mỗi Bóng Mực đang hút hợp lệ. Snapshot và sự kiện làm tròn đến một chữ số thập phân. HUD, điều kiện vùng an toàn và thưởng bình minh dùng cùng trạng thái mô phỏng.

Đèn giữ `ever_lit` và `relit_count` khi tắt, đồng thời xóa tiến độ nạp. Mỗi lần thắp thành công tăng bộ đếm sức chứa của Mây. Vùng an toàn được tính lại sau nạp hoặc châm dầu. Bóng Mực nằm bên trong vùng vừa hoạt động được đưa ra mép ngay trong tick đó. Kiểm tra kết quả diễn ra cuối tick, ưu tiên hết Ngọn Lửa, sau đó mới xét số đèn đang sáng ở bình minh.

## Changelog Contract v1.2

- Đêm 1–3 dài 240, 270 và 300 giây. `dawn_survived` thay `all_lit`. Thắp hết đèn vẫn tiếp tục chơi cho tới bình minh với ngưỡng 3/5, 4/6 và 5/7.
- Đèn sáng tự hao dầu, có thể nhận thêm đom đóm và có thể tắt. Đèn đã từng sáng cần 5 đom đóm để thắp lại.
- Snapshot thêm `fuel`, `ever_lit`, `relit_count` và `player.capacity`. Scenario thêm `fuel`, `ever_lit`, `successful_lights` và `target_lantern_id`. Bóng Mực có thêm trạng thái `drain` và chuyển về `wander` khi hết choáng.
- Sự kiện mới gồm `refuel`, `lantern_out` và `fuel_drain`. `lantern_lit` thêm cờ `relight`.
- Điểm nạp giảm xuống 5 mỗi đom đóm. Thắp lại được 40 điểm. Tỏa Sáng trúng Bóng Mực đang hút dầu được 15 điểm mỗi con. Điểm thưởng bình minh dựa trên đèn sáng, dầu và Ngọn Lửa còn lại.

## Kiểm thử

- Phase 1 và Phase 2 cập nhật kỳ vọng về thời lượng, điểm, kết quả và trạng thái hết choáng theo Ticket-03. Bài đo Đêm 3 dùng đủ 18.000 tick theo thời lượng mới.
- Playthrough chạy các tuyến đường qua cả ba bản đồ, kiểm tra thắp hết đèn chưa kết thúc đêm, sau đó chờ đến bình minh. Fixture rút thời lượng mỗi đêm còn 60 giây và đặt đom đóm tại đèn để kiểm tra đường đi và nạp.
- Phase 3 kiểm tra dầu hết chính xác theo tick, thắp lại, châm dầu, sức chứa, pause, hút cộng dồn, ngưỡng vùng an toàn, Tỏa Sáng và kết quả ở tick cuối.

### Kết quả ngày 2026-11-27

- Phase 1 đạt 4 nhóm. Phase 2 đạt 16 nhóm, gồm lượt headless 18.000 tick trong 218,2 ms. Phase 3 và playthrough ba đêm đều đạt.
- Playthrough kết thúc ở tick 3.600 mỗi đêm và đạt lần lượt 1.416, 1.708 và 1.941 điểm.
- Edge WebGL ở 1280×720 đạt trung bình 60,0, 59,7 và 60,0 FPS cho ba đêm. Bài kiểm tra xác nhận lưu bảng màu, chuyển đêm, màn Bình Minh và chơi lại sau khi thua. [Báo cáo và ảnh](proof/phase3/)
- Kết quả trên dùng bộ test trong repo. Chưa có kết quả test ẩn hoặc lượt chơi thủ công toàn bộ chiến dịch mặc định.
