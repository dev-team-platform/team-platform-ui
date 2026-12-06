# Rà soát hiệu năng các component UI

> Cập nhật: bảy nhóm ưu tiên đã được triển khai. Xem [kết quả, số đo và kiểm tra](UI_PERFORMANCE_IMPLEMENTATION.md). Phần rà soát bên dưới được giữ làm snapshot trước triển khai.

Ngày rà soát: 29/11/2026.

Phạm vi: 29 component trong `projects/ui/src/lib`, các template, SCSS và utility liên quan, theo trạng thái working tree hiện tại. Báo cáo này chỉ đề xuất công việc; chưa thay đổi source code.

Đây là rà soát tĩnh từ mã nguồn, **chưa phải kết quả benchmark hay profiling mới trên trình duyệt**. Các nhận xét về vòng lặp, timer và phép đo DOM được xác nhận từ code; mức giảm CPU, bộ nhớ, paint hoặc thời gian phản hồi cần đo trước/sau khi triển khai. Không đưa ra tỷ lệ cải thiện khi chưa có số đo.

## Nhận định chung và thứ tự thực hiện

Cả 29 component đều đã dùng `ChangeDetectionStrategy.OnPush`. Nhiều giá trị dẫn xuất đã dùng `computed()`, danh sách đã có `track`, và các subscription scroll đã có `takeUntilDestroyed()`. Vì vậy, không nên thay đổi đồng loạt chỉ để giảm vài dòng code hoặc thay mọi phương thức bằng `computed()`.

| Thứ tự | Component               | Việc nên xem xét trước                                  | Cơ sở                                              | Rủi ro giữ nguyên hành vi                       |
| ------ | ----------------------- | ------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| 1      | Hai multiselect         | Tra cứu lựa chọn bằng `Set` được cache theo giá trị     | Nhiều `includes()` lặp trong mỗi danh sách         | Thấp nếu giữ nguyên identity và thứ tự          |
| 2      | Bốn select/autocomplete | Chỉ xử lý subscription scroll khi panel mở              | Mỗi instance hiện đăng ký scroll suốt vòng đời     | Trung bình: phải giữ quy tắc đóng panel         |
| 3      | Table                   | Lập chỉ mục template theo key                           | `find()` lặp ở từng ô và cột                       | Thấp nếu giữ quy tắc template đầu tiên/fallback |
| 4      | Input filter            | Bỏ phép đo width không cần thiết hoặc lặp               | Có hai nơi gọi `getBoundingClientRect()`           | Thấp–trung bình: kiểm tra thời điểm đo          |
| 5      | Date picker             | Giới hạn đồng bộ ở `ngOnChanges()` theo input liên quan | Hiện gán lại giá trị khi bất kỳ input nào thay đổi | Trung bình: cần kiểm tra định dạng và khởi tạo  |
| 6      | Toast và container      | Giảm cập nhật từ timer và tạo context                   | Một interval mỗi toast; context mới trong template | Trung bình–cao: thời gian, animation, a11y      |
| 7      | Skeleton                | Đo chi phí paint của shimmer                            | Animation thay đổi `background-position` vô hạn    | Cần đo và so sánh hình ảnh                      |

Các mục còn lại có lợi ích nhỏ hoặc chưa đủ cơ sở để thay đổi. Không xem tất cả đề xuất dưới đây là backlog bắt buộc.

## Đề xuất theo từng component

### 1. `input-multiselect` — ưu tiên cao

Nguồn: [TypeScript](projects/ui/src/lib/input-multiselect/input-multiselect.ts), [template](projects/ui/src/lib/input-multiselect/input-multiselect.html).

- `isSelected()` dùng `selectedValues().includes(option)`. Hàm này chạy cho checkbox từng option, đồng thời được gọi trong `allSelected()` và `someSelected()`. Với N option và M giá trị chọn, các lượt kiểm tra có thể cần O(N × M) phép so sánh.
- Đề xuất tạo một `computed` chứa `Set` của lựa chọn, dùng lại cho kiểm tra membership. Vẫn giữ mảng hiện tại cho thứ tự chip, giá trị emit và thao tác chọn/bỏ chọn. Không tạo `Set` mới ngay bên trong từng lần gọi `isSelected()`.
- `optionText()` được gọi nhiều lần cho cùng một chip: nhãn, tooltip và remove label. Có thể dùng biến template để tái sử dụng trong cùng lượt render. Chỉ cache dài hạn nếu có hợp đồng rõ ràng cho `displayWith` và dữ liệu immutable.
- `updatePanelPosition()` hiện gọi `updatePosition()` trong microtask và thêm một lần trong timeout. Trước tiên có thể bỏ việc đặt lịch nếu panel đang đóng; chỉ gộp/bỏ lượt thứ hai sau khi kiểm tra lại wrap chip và thời điểm Angular cập nhật DOM. Code đã có coalescing và cleanup, cần giữ chúng.
- Kiểm tra: primitive/object options, giá trị trùng, thứ tự chip, select-all, pointer/keyboard, xóa chip, clear-all, disabled/readonly, hủy component giữa callback và vị trí panel trên Chrome/Firefox.

### 2. `input-autocomplete-multiselect` — ưu tiên cao

Nguồn: [TypeScript](projects/ui/src/lib/input-autocomplete-multiselect/input-autocomplete-multiselect.ts), [template](projects/ui/src/lib/input-autocomplete-multiselect/input-autocomplete-multiselect.html).

- Có cùng cơ hội tối ưu `includes()`, chuyển đổi nhãn và cập nhật vị trí panel như `input-multiselect`.
- Trong `toggleAllOptions()`, nhánh bổ sung option hiện gọi `values.includes()` cho từng option. Dùng một `Set` tạm của `values` cho riêng thao tác này có thể giảm lượt quét mảng mà vẫn giữ thứ tự kết quả.
- **Phải giữ sự khác nhau với multiselect thường:** bỏ chọn tất cả ở đây chỉ bỏ các option trong danh sách hiện tại, giữ các lựa chọn khác đã có từ kết quả tìm kiếm trước. Không thay bằng `value.set([])`.
- Bố cục nay chỉ còn inline nhưng vẫn có cập nhật vị trí sau khi thay đổi lựa chọn. Có thể đo xem cần cả hai lượt cập nhật không; không suy ra rằng inline đồng nghĩa với không bao giờ thay đổi kích thước.
- Không tự thêm debounce hoặc `distinctUntilChanged` vào `onSearch`: số lần và thời điểm emit hiện tại là hành vi API. Việc clear search emit chuỗi rỗng cũng phải được giữ.
- Kiểm tra thêm: API trả danh sách mới, chọn từ nhiều kết quả tìm kiếm, maxChips, chip còn lại, nhập tiếp sau khi chọn và nhãn nổi sau khi đóng panel.

### 3. `input-singleselect` — ưu tiên trung bình

Nguồn: [TypeScript](projects/ui/src/lib/input-singleselect/input-singleselect.ts), [template](projects/ui/src/lib/input-singleselect/input-singleselect.html).

- `ScrollDispatcher.scrolled()` được subscribe ngay khi khởi tạo; mọi instance đều nhận sự kiện kể cả khi select đóng. Có thể chỉ đăng ký trong thời gian panel mở và hủy khi panel đóng/destroy. Thêm một `if (panelOpen)` chỉ giảm công việc của callback, chưa loại bỏ callback trên từng instance.
- Với danh sách lớn, `optionText()` chạy cho các option mỗi lần view được kiểm tra. Có thể chuẩn bị dữ liệu hiển thị khi options/displayWith thay đổi, nhưng phải xác minh không làm nhãn bị cũ khi object hoặc callback phụ thuộc trạng thái ngoài.
- Chưa đề xuất thay `track option` bằng ID: hiện API dựa vào identity; thay cách track cần thiết kế hợp đồng rõ ràng.
- Kiểm tra: scroll của table/ancestor và trang, panel mở/đóng liên tiếp, bàn phím, clear, object identity, focus và hover nút X.

### 4. `input-autocomplete-singleselect` — ưu tiên trung bình

Nguồn: [TypeScript](projects/ui/src/lib/input-autocomplete-singleselect/input-autocomplete-singleselect.ts), [template](projects/ui/src/lib/input-autocomplete-singleselect/input-autocomplete-singleselect.html).

- Có cùng subscription scroll suốt vòng đời như singleselect; xem xét gắn với vòng đời panel mở.
- `isEmpty()` và `inputText()` đều chuyển đổi nhãn giá trị hiện tại. Có thể tái sử dụng kết quả dẫn xuất nếu giữ đúng trạng thái input và callback `displayWith`.
- `clearValue()` duyệt tất cả Material options để deselect. Cần đo với danh sách lớn và xác minh Material có thể chỉ bỏ option đang chọn trước khi giảm lượt duyệt; không giả định thao tác cập nhật model tự xóa toàn bộ trạng thái chọn nội bộ.
- Không debounce sự kiện tìm kiếm bên trong thư viện khi chưa thay đổi hợp đồng API.
- Kiểm tra: nhập từng ký tự, chọn bằng bàn phím/chuột, clear rồi mở lại, options từ API thay đổi và đóng panel khi scroll.

### 5. `table` — ưu tiên cao khi có nhiều ô

Nguồn: [TypeScript](projects/ui/src/lib/table/table.ts), [template](projects/ui/src/lib/table/table.html).

Các cơ hội có cơ sở:

1. **Chỉ mục template:** `cellContentFor()` và `filterContentFor()` dùng tối đa hai lần `find()` trên tập template. `cellContentFor()` được gọi theo mỗi hàng × cột. Tạo `computed` gồm map theo key và fallback giúp giảm việc quét lại. Phải giữ template đầu tiên khi trùng key, cách nhận fallback bằng `!key()` và phản ứng khi projected template/key đổi.
2. **Context và giá trị ô:** `cellContext()`/`cellPresentation()` tạo object mới trong mỗi lần view chạy. Có thể chuẩn bị presentation cho các hàng đang hiển thị hoặc dùng biến template ở nơi gọi lặp. Cache toàn bộ hàng chỉ nên làm khi xác định được cách invalidation: callback `column.value`, dữ liệu mutate tại chỗ và context của template phải vẫn cập nhật đúng.
3. **So sánh chuỗi:** `compareValues()` gọi `localeCompare()` với options trong comparator. Cân nhắc tái sử dụng `Intl.Collator` có cấu hình tương đương; cần đo trước/sau. Giữ locale, numeric sorting, sensitivity, xử lý null/Date/number và custom `sortFn`.
4. **Rất nhiều trang:** `pageOptions()` tạo mảng cho mọi trang, template tạo một `mat-option` cho mỗi trang. Với lượng trang lớn đây là điểm cần profiling riêng. Render danh sách trang khi mở panel có thể giảm chi phí khởi tạo, nhưng phải giữ đầy đủ khả năng chọn bất kỳ trang nào và keyboard navigation.

Những việc không nên tự thực hiện trong lượt tối ưu giữ nguyên hành vi:

- Không tự chuyển sang virtual scroll, cắt bớt trang hoặc đổi client/server mode.
- Không đổi mặc định `rowTrackBy` từ index sang thuộc tính `id` mà API chưa yêu cầu.
- Không cache vĩnh viễn kết quả callback theo tham chiếu hàng nếu caller vẫn có thể mutate dữ liệu.

Kiểm tra: template keyed/fallback/trùng key, projected context, sort và phân trang ở cả hai mode, reload/loading/empty, sticky filter, tooltip, action menu, focus và số node khi nhiều trang.

### 6. `input-filter` — ưu tiên trung bình

Nguồn: [TypeScript](projects/ui/src/lib/input-filter/input-filter.ts).

- `openFilter()` đo width rồi đặt `open`; effect theo `open` đo width thêm lần nữa. Có thể gom về một đường đo, vẫn hỗ trợ cả mở từ người dùng và parent đặt `open=true`.
- Khi `menuWidth` đã được cấu hình thì kết quả đo không được dùng bởi `effectivePopoverWidth()`: có thể bỏ phép đo ở trường hợp đó.
- `getBoundingClientRect()` là phép đọc hình học; nó **có thể** gây đồng bộ layout nếu trước đó layout bị thay đổi, không có nghĩa mọi lần gọi hiện tại đều gây forced layout.
- Không thêm ResizeObserver cho mọi instance chỉ để thay thế hai phép đo; observer cũng có chi phí và còn thay đổi hành vi tự resize khi panel đang mở.
- Kiểm tra: mở từ click/Enter/parent, width cố định/tự đo, disabled, reopen sau khi thay đổi kích thước và số lần emit onOpen/onClose.

### 7. `input-date-picker` — ưu tiên trung bình

Nguồn: [TypeScript](projects/ui/src/lib/input-date-picker/input-date-picker.ts).

- `ngOnChanges()` hiện gọi `setInputFormat()` và gán `datePickerInput.value` khi bất kỳ input nào đổi, kể cả màu, width hoặc thông báo lỗi.
- Đề xuất phân biệt thay đổi `value`, `dateFormat`, `useSlashSeparator` và lần khởi tạo; chỉ thực hiện đồng bộ cần thiết. Phải giữ việc format lại chuỗi khi đổi định dạng dù giá trị Date không đổi, đồng thời giữ đường `[ngModel]` hiện có.
- Adapter riêng từng instance giúp cấu hình định dạng độc lập; không chuyển thành singleton chỉ để bớt object vì có thể làm các date picker ảnh hưởng nhau.
- Kiểm tra: value từ parent, từng định dạng, dấu phân cách, min/max, clear bằng Backspace/Delete, disabled/readonly và nhiều instance có định dạng khác nhau. Cần xử lý/ghi nhận test khoảng ngày mặc định đang lỗi trước khi dùng suite làm mốc so sánh.

### 8. `toast-notification` — ưu tiên trung bình, cần đo

Nguồn: [TypeScript](projects/ui/src/lib/toast-notification/toast-notification.ts), [template](projects/ui/src/lib/toast-notification/toast-notification.html), [SCSS](projects/ui/src/lib/toast-notification/toast-notification.scss).

- Mỗi toast có interval 50ms, cập nhật signal progress và Material progress bar. Với K toast có thời hạn, khi tab hoạt động và timer không bị throttle có khoảng 20 × K lượt callback/giây. Đây là tính từ tần suất cấu hình, không phải số đo CPU.
- Đề xuất thử nghiệm tách thời điểm đóng bằng timeout và phần hiển thị progress bằng animation có thời lượng tương ứng, hoặc một scheduler chung khi có nhiều toast. Chỉ chọn sau profiling: scheduler chung không tự loại bỏ lượt cập nhật từng progress bar.
- Rủi ro cần giữ: duration=0, đổi duration lúc đang hiện, dismiss thủ công, thời gian animation đóng 180ms, đóng đúng một lần, cleanup và hành vi khi tab bị background. CSS-only progress còn phải xét thông tin progress cho accessibility.
- Không thay interval bằng requestAnimationFrame mặc định: ở tab foreground số callback có thể tăng thay vì giảm.
- Hiện timer được dọn khi destroy và khi dismiss; nên giữ cleanup này.

### 9. `toast-notification-container` — ưu tiên thấp–trung bình

Nguồn: [TypeScript](projects/ui/src/lib/toast-notification/toast-notification-container.ts), [template](projects/ui/src/lib/toast-notification/toast-notification-container.html).

- `contentContext(toast)` tạo object mới mỗi lượt container được kiểm tra, kể cả toast có content là chuỗi và không dùng template context.
- Có thể dẫn xuất presentation/context cho các toast nhìn thấy, tránh tái tạo context khi dữ liệu liên quan không đổi. `stackMaxLength` mặc định là 5 nên lợi ích thực tế thường nhỏ.
- Giữ thứ tự merge hiện tại: `toast.context` có thể ghi đè `$implicit`, `toast`, `type`; không đảo thứ tự spread. Cache phải phản ứng với thay đổi context, không chỉ dựa vào id.
- `visibleToasts()` đã giới hạn số toast được render và `track toast.id` đã có; không cần thêm giới hạn mới.

### 10. `skeleton` — ưu tiên đo paint

Nguồn: [SCSS](projects/ui/src/lib/skeleton/skeleton.scss), [TypeScript](projects/ui/src/lib/skeleton/skeleton.ts).

- Shimmer dùng animation `background-position` vô hạn. Đề xuất dùng Performance/Paint Flashing để kiểm tra nhiều skeleton trước khi đổi.
- Nếu paint là bottleneck, thử lớp gradient pseudo-element di chuyển bằng transform, giữ hình dạng, màu, tốc độ và vùng clipping hiện tại. Không khẳng định transform chắc chắn rẻ hơn: thêm lớp compositing có thể tăng bộ nhớ.
- Đã có `prefers-reduced-motion`; phải giữ. Không gắn `will-change` vào mọi skeleton hoặc tự thêm observer cho từng instance khi chưa đo.
- So sánh hình ảnh ở Chrome/Firefox, nhiều skeleton và khi skeleton không còn hiển thị.

### 11. `popover-menu` — ưu tiên thấp, theo kích thước nội dung

Nguồn: [TypeScript](projects/ui/src/lib/popover-menu/popover-menu.ts), [template](projects/ui/src/lib/popover-menu/popover-menu.html).

- Mỗi outside-click quét phần tử có `aria-owns`/`aria-controls` và tra DOM để nhận biết overlay con. Có thể xem xét cache tham chiếu panel theo attach/detach, nhưng thao tác này chỉ xảy ra khi click và thường trên nội dung nhỏ.
- Không cache vĩnh viễn danh sách ID overlay con: date picker/autocomplete có thể thêm hoặc thay đổi ARIA reference khi mở. Tối ưu sai sẽ làm click trong overlay con đóng popover.
- Hai microtask focus có thể xem xét guard theo trạng thái open/destroy cho độ an toàn; đây không phải nguồn chi phí lớn đã được đo.
- Cần giữ outside-click, Escape, restore focus và tương tác overlay lồng nhau. Chưa nên thêm MutationObserver chỉ để tránh quét DOM theo click.

### 12. `search-bar` — giữ cơ chế hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/search-bar/search-bar.ts).

- Đã debounce bằng timeout và hủy timeout cũ qua cleanup của effect. Không thấy timer liên tục khi không nhập.
- Có thể đo việc dùng signal forms cho một ô duy nhất nếu component xuất hiện rất nhiều, nhưng chưa đủ cơ sở để thay cách bind hiện tại.
- Không thêm distinct hoặc đổi thời gian debounce chỉ vì hiệu năng; số lần emit với chuỗi trim giống nhau và thay đổi `searchAfter` cũng thuộc hành vi cần giữ.

### 13. `input` — chưa có tối ưu đáng ưu tiên

Nguồn: [TypeScript](projects/ui/src/lib/input/input.ts).

- Các phép kiểm tra số/min/max là O(1); giá trị dẫn xuất đã dùng computed.
- Effect theo dõi số hợp lệ cuối cùng còn hỗ trợ cập nhật từ parent. Không bỏ để chỉ xử lý DOM event vì có thể thay đổi khả năng khôi phục số khi giá trị ngoài khoảng.
- Nếu form rất lớn mới đo chi phí các effect; không thêm memoization hay state mới cho phép kiểm tra đơn giản này.

### 14. `text-area` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/text-area/text-area.ts), [SCSS](projects/ui/src/lib/text-area/text-area.scss).

- Đếm ký tự và thông báo lỗi đã được dẫn xuất bằng computed; không có timer, subscription hay observer.
- `.trim()` trong kiểm tra required có thể tạo chuỗi khi nhập nội dung rất dài, nhưng chỉ nên tối ưu khi có trace chứng minh. Nếu thay thuật toán phải giữ đúng tập ký tự whitespace của JavaScript.
- Không debounce `valueChange`, thay quy tắc required hoặc bỏ native resize để giảm cập nhật. Giữ kiểm tra placeholder/label vừa căn chỉnh trên hai trình duyệt.

### 15. `select-chip` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/select-chip/select-chip.ts), [template](projects/ui/src/lib/select-chip/select-chip.html).

- Component nhỏ, binding style trực tiếp và icon remove dùng SVG; không có timer.
- Khi có rất nhiều chip, chi phí chủ yếu nên tìm ở số chip được render và chuyển đổi nhãn của component cha. Tooltip hiện đã disabled khi không có nội dung.
- Không bỏ tooltip hoặc đổi cơ chế remove/focus để giảm DOM mà chưa kiểm tra accessibility. Tách nhánh có/không tooltip có thể tăng churn khi tooltip thay đổi; chưa ưu tiên.

### 16. `chip` — chỉ tối ưu nhỏ sau khi đo

Nguồn: [TypeScript](projects/ui/src/lib/chip/chip.ts), [template](projects/ui/src/lib/chip/chip.html).

- Style/class object đã được cache bằng computed. Có thể thử direct style/class bindings để bỏ differ của NgStyle/NgClass nếu có rất nhiều chip.
- Không mặc định lợi ích này đáng kể. Không thay Material chip/chip-set bằng span vì còn semantics, focus và CSS đã tùy chỉnh.

### 17. `button` — ưu tiên thấp

Nguồn: [TypeScript](projects/ui/src/lib/button/button.ts), [template](projects/ui/src/lib/button/button.html).

- `buttonStyle()`/`buttonClass()` đã dùng computed. Direct bindings có thể giảm directive differ khi đo được nhiều button.
- Nhánh outlined và tonal đều dùng `mat-stroked-button`; có thể gộp cấu trúc để tránh destroy/recreate nút khi chỉ chuyển giữa hai variant này. Lợi ích chỉ xuất hiện khi variant đổi runtime; đây cũng thay đổi cách giữ focus/state, cần kiểm tra.
- Không gộp filled với các variant khác bằng đổi class thuần túy khi còn phụ thuộc directive Material khác nhau. Không bỏ ripple/tooltip mặc định chỉ để giảm chi phí.

### 18. `text-button` — ưu tiên thấp

Nguồn: [TypeScript](projects/ui/src/lib/text-button/text-button.ts).

- Có thể thay NgStyle/NgClass bằng binding trực tiếp nếu component xuất hiện với mật độ cao; các object hiện đã được cache.
- Giữ phép chọn `hoverShape ?? pressEffectShape`, align nội dung và trạng thái underline. Không có timer hay phép đo layout cần xử lý ngay.

### 19. `card` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/card/card.ts).

- Wrapper nhỏ, chỉ computed style và content projection. Chưa thấy vòng lặp hoặc tác vụ nền.
- Bỏ NgStyle chỉ là vi tối ưu cần đo. Không bỏ shadow/Material wrapper để giảm paint khi yêu cầu là giữ giao diện và hành vi hiện tại.

### 20. `checkbox` — ưu tiên thấp khi có số lượng lớn

Nguồn: [TypeScript](projects/ui/src/lib/checkbox/checkbox.ts).

- Có thể dùng hai style binding trực tiếp thay object NgStyle, nhưng ưu tiên tối ưu danh sách cha và membership trước; wrapper này đã nhẹ.
- Phải giữ checked/indeterminate, touched, tabIndex và Material state. Không thay component bằng checkbox HTML thuần trong lượt tối ưu này.

### 21. `radio` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/radio/radio.ts).

- Chỉ có computed style và handler thay đổi trạng thái. Direct binding là tùy chọn lợi ích nhỏ; chưa cần triển khai.
- Giữ semantics của nhóm theo name, value, checked và touched.

### 22. `slide-toggle` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/slide-toggle/slide-toggle.ts).

- Các phép tính kích thước custom nằm trong computed, không chạy như animation theo frame. Đường kích thước mặc định đã trả về style tối giản.
- Không thêm cache theo mọi tổ hợp màu/kích thước: có thể tăng bộ nhớ và phức tạp hơn lợi ích. Giữ phép làm tròn pixel và các tùy chọn disabledInteractive/ripple.

### 23. `avatar` — chỉ đo khi có danh sách ảnh lớn

Nguồn: [TypeScript](projects/ui/src/lib/avatar/avatar.ts), [template](projects/ui/src/lib/avatar/avatar.html).

- Không có tính toán lớn. Với nhiều avatar ngoài màn hình, có thể thử loading/decoding của ảnh như một tùy chọn riêng trong tương lai.
- Không đổi mặc định sang lazy loading trong lượt giữ nguyên hành vi: thời điểm tải ảnh sẽ khác, avatar trên navbar có thể hiện muộn. Giữ fallback khi lỗi và khôi phục khi src đổi.

### 24. `bell-notification` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/bell-notification/bell-notification.ts).

- Component chỉ hiển thị count, badge và tooltip; không tự polling hoặc kết nối mạng.
- Count đã được normalize bởi input transform; normalize thêm trong computed là phép tính rất nhỏ, không đáng ưu tiên. Không rút gọn accessible label xuống `99+`: hiện label vẫn thông báo số unread thực.

### 25. `progress-bar` — tối ưu từ nơi cấp value trước

Nguồn: [TypeScript](projects/ui/src/lib/progress-bar/progress-bar.ts).

- Wrapper chỉ computed màu và chuyển input cho Material. Nếu value thay đổi quá thường xuyên, tối ưu scheduler ở nơi cấp value như toast hiệu quả hơn sửa wrapper.
- Direct binding cho một CSS custom property là tùy chọn nhỏ. Không tự throttle hoặc làm tròn value vì thay đổi độ chính xác/thời điểm cập nhật.

### 26. `spinner` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/spinner/spinner.ts).

- Không có JavaScript timer riêng; dùng Material spinner. Không đổi animation hoặc tạo scheduler mới trong component này.
- Khi một trang có nhiều spinner liên tục, cần đo và kiểm tra component cha có còn render trạng thái loading không; không tự ẩn spinner trong thư viện khi ngoài viewport.

### 27. `divider` — không cần tối ưu

Nguồn: [TypeScript](projects/ui/src/lib/divider/divider.ts), [template](projects/ui/src/lib/divider/divider.html).

- Input/binding đơn giản, không có timer, observer hay computed nặng. Thêm abstraction/cache gần như chỉ tăng chi phí quản lý.

### 28. `dialog` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/dialog/dialog.ts), [template](projects/ui/src/lib/dialog/dialog.html).

- Khung dialog và focus trap nằm trong `@if (isOpen())`, nên không tồn tại khi đóng. Giữ lợi ích này.
- Content projection không đồng nghĩa toàn bộ component con do parent khai báo đều được tạo lazy khi mở. Với nội dung dialog nặng, có thể cân nhắc thêm API template lazy riêng sau profiling; không âm thầm đổi lifecycle của content hiện tại.
- Không bỏ focus trap hoặc giữ dialog ẩn bằng CSS chỉ để tránh tạo lại view.

### 29. `confirmation-dialog` — giữ hiện tại

Nguồn: [TypeScript](projects/ui/src/lib/confirmation-dialog/confirmation-dialog.ts), [template](projects/ui/src/lib/confirmation-dialog/confirmation-dialog.html).

- Cấu hình icon/màu đã là computed; hai button và dialog không phải điểm nóng rõ ràng.
- Tối ưu ở dialog/button có thể dùng lại sau khi được đo; không cần thêm layer cache riêng. Giữ số lần emit confirm/cancel và quan hệ với open.

## Những thay đổi dùng chung chỉ nên cân nhắc sau

- **NgStyle/NgClass → direct bindings:** có thể giảm số directive/differ ở các wrapper nhỏ, nhưng computed đã giữ ổn định object khi dependency không đổi. Cần đo trên màn hình thực với nhiều instance; không tuyên bố giảm bundle hoặc CPU lớn nếu chưa kiểm chứng.
- **CSS lặp của input:** tách SCSS mixin giúp bảo trì, chưa chắc giảm CSS phát ra vì Angular scope style theo component. Chỉ xem là tối ưu runtime khi so sánh được artifact sau build.
- **Module Material → standalone directive imports:** phải xem bundle thực tế; thay import không tự đảm bảo giảm kích thước vì build có tree shaking.
- **Cache nhãn option:** ưu tiên tái sử dụng trong cùng lượt render. Cache lâu dài dựa trên reference có thể làm nhãn sai khi object thay đổi tại chỗ hoặc callback đọc trạng thái ngoài. Nếu cần cache mạnh, trước hết xác định hợp đồng immutable/invalidation.
- **Không thêm debounce, virtualization, lazy loading hay giảm animation mặc định** khi chúng thay đổi timing, keyboard navigation, focus, nội dung hiển thị hoặc lifecycle.

## Kế hoạch đo và điều kiện chấp nhận trước khi sửa

1. Chốt baseline ở cùng working tree và xử lý/tách rõ test đang lỗi sẵn. Từ các lần chạy trước trong cuộc trao đổi đã có lỗi ở date-picker range, table viewport maxHeight và playground table; chưa chạy lại suite trong lượt chỉ viết báo cáo này.
2. Ghi trace trên Chrome và Firefox, dùng cùng viewport/dataset, so sánh bản build cùng chế độ. Phân biệt chi phí của playground nhiều demo với màn hình production thực.
3. Tình huống đo gợi ý: nhiều filter đang đóng khi scroll table; dropdown 100/1.000/5.000 option; 1/5 toast có thời hạn; skeleton số lượng lớn; table nhiều cột/template và nhiều trang trong server mode. Đây là mức tải để khảo sát, không phải ngưỡng cam kết hỗ trợ mới.
4. Đo thời gian mở/select/clear, scripting, layout, paint, số node, số callback/timer và bộ nhớ sau nhiều vòng mở/đóng. Đếm số lần gọi `displayWith`, column callback hoặc `updatePosition` bằng instrumentation chỉ dùng trong đo thử.
5. Chỉ nhận thay đổi nếu chỉ số mục tiêu cải thiện có thể lặp lại, không tăng bộ nhớ đáng kể và không sai hành vi. Không chỉ dựa vào thời gian chạy một unit test.
6. Regression: pointer và keyboard; focus/hover; object identity và primitive; select-all và nhiều kết quả API; loading/readonly/disabled; min/max/validation; nested overlay; thứ tự/timing output; timer cleanup; projected templates; Chrome/Firefox và accessibility.

## Kết luận công việc đề xuất

Bắt đầu bằng `Set` cho hai multiselect, chỉ mục template của table và giảm phép đo width lặp của input-filter. Tiếp theo đo subscription scroll theo vòng đời panel và đồng bộ date-picker theo input liên quan. Toast, shimmer skeleton và danh sách trang lớn cần profiling trước vì cách tối ưu có thể ảnh hưởng animation, accessibility hoặc bộ nhớ.

Các component còn lại đã khá gọn; ưu tiên giữ ổn định thay vì tạo thêm cache, observer hoặc abstraction khi chưa có bằng chứng về chi phí.
