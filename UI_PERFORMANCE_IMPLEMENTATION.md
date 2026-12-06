# Kết quả tối ưu UI — bảy nhóm ưu tiên

Ngày: 29/11/2026. Thực hiện theo bảng **Nhận định chung và thứ tự thực hiện** trong [báo cáo rà soát](UI_PERFORMANCE_REVIEW.md).

## Các thay đổi đã thực hiện

| Nhóm | Component | Thay đổi | Hành vi được giữ |
| --- | --- | --- | --- |
| 1 | Hai multiselect | Cache `Set` lựa chọn; dùng `has()` cho membership và bổ sung các option chưa chọn. Tái sử dụng nhãn chip trong cùng lượt render. | Identity object, primitive, thứ tự chip và giá trị emit, loại trùng, select-all. Autocomplete vẫn giữ các lựa chọn từ kết quả tìm kiếm trước. |
| 2 | Bốn select/autocomplete | Chỉ subscribe `ScrollDispatcher` khi panel mở; hủy khi đóng hoặc destroy. | Scroll vẫn đóng panel; mở lại panel vẫn đăng ký đúng; không đổi keyboard navigation hoặc timing tìm kiếm. |
| 3 | Table | `computed` lập chỉ mục các template keyed và fallback, thay cho việc quét `find()` ở từng ô/cột. | Template đầu tiên khi trùng key, fallback và cập nhật khi key của projected template thay đổi; không cache callback giá trị hàng. |
| 4 | Input filter | Đo width một lần khi mở; bỏ phép đo riêng của component khi có `menuWidth`. | Mở từ click hoặc parent; click lại khi đang mở vẫn cập nhật width sau resize; chỉ emit onOpen một lần cho lần mở đó. CDK vẫn tự đo origin để đặt vị trí overlay. |
| 5 | Date picker | `ngOnChanges` chỉ đồng bộ giá trị/adapter khi value hoặc định dạng thay đổi. Thêm metadata Injectable cho adapter riêng từng instance. | NgModel, các định dạng và dấu phân cách, Date value, min/max và adapter độc lập. Thay đổi màu/width không gán lại giá trị input. |
| 6 | Toast và container | Dùng scheduler chung với tối đa một countdown timeout đang được đặt lịch; giữ deadline 50ms riêng từng toast. Tái sử dụng context rỗng cho content chuỗi. | Progress và thông tin accessibility vẫn cập nhật; duration=0, đổi duration, dismiss, animation thoát 180ms, closed đúng một lần, cleanup. Template context vẫn được tạo mới để hỗ trợ dữ liệu mutable và thứ tự override cũ. |
| 7 | Skeleton | Chuyển shimmer từ background-position sang transform trên pseudo-element, giữ gradient lặp và độ dịch tương ứng. | Kích thước, màu, các variant, chu kỳ 1,4 giây/ease-in-out và prefers-reduced-motion. Không thêm observer hoặc will-change cho mỗi instance. |

Hai helper nội bộ được bổ sung: [close-panel-on-scroll](projects/ui/src/lib/utils/close-panel-on-scroll.ts) và [toast-timer](projects/ui/src/lib/toast-notification/toast-timer.ts). Public inputs/outputs của các component không được đổi tên.

## Bằng chứng và giới hạn của phép đo

### Scroll

Playground có 26 instance thuộc bốn loại select/autocomplete. Sau thay đổi, kiểm tra dev-mode trên cả Chrome và Firefox ghi nhận `_scrolledCount = 0` khi tất cả panel đóng. Trước thay đổi, source đăng ký một subscription của thư viện cho mỗi instance ngay trong constructor. Bộ test helper xác nhận không đăng ký trùng, unsubscribe khi đóng/destroy và đăng ký lại khi mở.

Số đếm runtime sử dụng nội bộ CDK chỉ để kiểm chứng, không được đưa vào source triển khai. Khi overlay mở, CDK còn có thể có subscription riêng để định vị panel.

### Toast

Test với năm countdown khởi tạo cùng thời điểm xác nhận chỉ có một timeout đang được đặt lịch, thay cho năm interval riêng. Các countdown lệch thời điểm vẫn nhận tick theo nhịp riêng; hủy hết countdown sẽ không còn timer của scheduler.

Thay đổi này giảm số timer handle và gom dispatch khi các deadline trùng nhau, **không loại bỏ nhu cầu cập nhật progress của từng toast**. Việc đóng theo thời gian thực và progress accessibility được giữ; chưa có số đo phần trăm giảm CPU cho màn hình production.

### Skeleton

Phép thử có kiểm soát: Chrome headless 156.0.8078.47, viewport 1500 × 1000, DPR 1, 100 skeleton kích thước 110 × 20 CSS px, cùng màu/gradient, ghi trace 2,1 giây sau warm-up. Đo bản cũ và phương án transform trên cùng fixture.

| Chỉ số trong một lượt ghi trace | Bản cũ | Transform |
| --- | ---: | ---: |
| Sự kiện Paint trong khoảng ghi | 254 | 0 |
| Tổng duration của các sự kiện Paint | khoảng 601ms | 0ms |
| Layer có drawsContent trong snapshot CDP | 2 | 102 |
| Tổng width × height của các layer đó | 1.500.000 | 2.879.400 |

Đây là phép đo cho fixture cụ thể, không phải cam kết tốc độ hay FPS chung. Không có Paint trong đoạn trace không có nghĩa không có GPU/compositing hoặc không có chi phí raster ban đầu.

**Đánh đổi:** pseudo-element cần vùng gradient rộng để duy trì chu kỳ và che kín mép trong quá trình dịch; compositor tạo thêm layer. Tổng diện tích layer chỉ là chỉ số hình học, không phải phép đo VRAM/heap thực. Với nhiều skeleton hình chữ nhật lớn hoặc DPR cao, cần theo dõi bộ nhớ compositor khi triển khai. Không thêm will-change để ép giữ layer ngoài nhu cầu animation.

Đã so sánh ảnh tại nhiều pha animation và xem lại các variant trong playground. Có thể có khác biệt nhỏ ở raster/anti-aliasing quanh mép bo góc; không đặt điều kiện ảnh phải trùng tuyệt đối từng pixel.

## Kiểm tra đã hoàn tất

- `ng test ui --watch=false`: **207 test pass**, 30 file test.
- Bộ test playground: **5 test pass**, 2 file test.
- Build thư viện `ui`, playground development và frontend Room Rental development: thành công.
- `git diff --check`: thành công.
- Playwright trên Chrome **156.0.8078.47** và Firefox do Playwright cung cấp **153.0** tại `http://localhost:40373/`: select/clear, keyboard, panel đóng khi scroll, filter popover, date picker, table filter, toast content chuỗi/template, progress giảm, dismiss và tự đóng, skeleton và reduced motion đều qua.
- Đã xem trực quan ảnh chụp playground trên hai trình duyệt. Các kiểm tra này không thay thế profiling trên thiết bị người dùng thực.

Các test bổ sung bao phủ identity/thứ tự lựa chọn, giữ lựa chọn từ kết quả API trước, vòng đời subscription, template trùng key/fallback/key thay đổi, số lần đo width, không gán lại Date khi chỉ đổi style, countdown lệch pha và cleanup.

## Các kiểm tra baseline được sửa

Không vô hiệu hóa test để đạt kết quả xanh. Các kỳ vọng/test locator lỗi trước đó được sửa theo hành vi hiện hành:

- Date picker: lấy `MatDatepickerInput` qua injector của directive, thay vì đọc `componentInstance` của DebugElement không phải component đó; giữ nguyên kiểm tra min/max.
- Table: `maxHeight` giới hạn viewport nhưng không bắt buộc `height` cố định. Test vẫn kiểm tra max-height và xác nhận không ép height.
- Playground table: cột tên đang dùng projected chip chữ hoa. Test đọc chính chip đó, thay vì chỉ số của các ô text mặc định vốn đã trỏ sang cột owner.

`npm run lint:ui` vẫn báo hai tên output có sẵn: `select-chip.remove` và `toast-notification.closed` chưa có prefix `on`. Không đổi chúng trong lượt tối ưu vì sẽ thay đổi public API; không có lỗi convention mới từ các helper vừa thêm.

## Những đề xuất được giữ lại để tránh thay đổi hành vi

- Không thêm debounce/distinct cho output tìm kiếm.
- Không cache lâu dài nhãn option, context template hoặc callback giá trị hàng theo reference: vẫn cho phép dữ liệu mutable như trước.
- Không tự áp dụng virtual scroll, giới hạn danh sách trang hoặc đổi row tracking.
- Giữ hai lượt cập nhật vị trí panel hiện tại; lượt này tối ưu membership và vòng đời scroll, chưa có bằng chứng cần loại bỏ lượt cập nhật layout thứ hai.
