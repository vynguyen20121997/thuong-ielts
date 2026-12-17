# Từ bài test đầu vào tới học viên: lộ trình học thử

Trạng thái: đã duyệt 18/12/2026

## Vì sao

Để cô Thương có thêm học viên mới đăng ký học. Hôm nay một bạn làm xong bài kiểm tra
nền là nhận luôn toàn bộ lộ trình và kế hoạch bốn tuần, nên không còn lý do nói chuyện
với cô; còn cô không có danh sách ai cần liên hệ.

## User story

> Một bạn đang tìm hiểu IELTS làm test đầu vào. Bạn thấy điểm, chỗ yếu và tên các chặng,
> rồi bấm "Nhận lộ trình từ cô Thương". Cô xem kết quả, sửa lộ trình máy soạn sẵn, chọn
> vài bài tập và gửi link qua Zalo. Bạn học thử chặng 1 trong Góc học viên. Cô thấy ai
> đang làm bài thật nên biết gọi ai trước. Bạn đăng ký thì các chặng sau mở ra.

## Mục tiêu

- Cô mở một trang là biết ai mới làm test, ai chờ lộ trình, ai đang học thử tới đâu.
- Gửi một lộ trình chỉ tốn vài phút: máy soạn sẵn, cô sửa phần cần sửa.
- Người học thử làm được bài tập thật mà không cần vào lớp.

## Không làm đợt này

Thanh toán tự động; tự gửi Zalo, ZNS hay email; AI tự chọn bài tập; nhắc hẹn; lộ trình
cho học viên cũ chưa từng làm test; giao bài riêng qua MCP.

## Hỏng nếu

- Có thêm đăng nhập hay form TRƯỚC bài test làm rụng người.
- Người học thử lẫn vào lớp, học phí hay tỷ lệ nộp của lớp.
- Giao diện hứa tăng band, hoặc quy kết quả test ra band đầu vào.
- Một người cầm link lộ trình của người khác mà đọc được.

## Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **1. Lộ trình riêng từng em (đã chọn)** | Mỗi em một lộ trình và bài riêng, có trạng thái để lên danh sách | Đụng cả ba app, sửa luật "ai được giao bài nào" |
| 2. Lớp học thử chung | Gần như không sửa phần giao bài | Cả lớp một bộ bài; lẫn vào học phí |
| 3. Chỉ gửi link | Ít việc nhất | Không biết ai đã làm bài |

Chọn 1 vì biết ai làm bài nghiêm túc là lý do của mức học thử; hai cách kia làm yếu nó.

## Bạn đã quyết

- Mục đích: thêm học viên đăng ký.
- Học thử chặng 1 kèm bài tập thật; các chặng sau mở khi đăng ký.
- Liên hệ qua Zalo. Lộ trình riêng cho từng em (cách 1).

## Luồng học sinh

### 1. Trang kết quả (`apps/web`, bài kiểm tra nền)

- Các câu hỏi của form, bài test, chấm, nhận xét, đáp án, giải thích: giữ nguyên.
- Sửa CHỮ ở trang giới thiệu bài test và ở ô đồng ý liên hệ: hiện đang hứa có ngay kế
  hoạch bốn tuần. Chữ mới hứa đúng thứ nhận được: điểm, chỗ yếu, tên các chặng, và lộ
  trình riêng do cô gửi. Không để học sinh làm xong 60 phút mới biết phải cho số Zalo.
- Tab kế hoạch chỉ còn TÊN, kỹ năng và số tháng của từng chặng. Bỏ chi tiết chặng và
  phần "Bốn tuần đầu, chi tiết từng buổi"; bản tải về và bản in cũng bỏ theo.
- Khối cuối trang đổi nút chính thành **"Nhận lộ trình từ cô Thương"**. Link tư vấn cũ
  giữ làm nút phụ.

Chi tiết chặng sinh từ luật chung chạy ở trình duyệt, không phải bí mật; ở đây chỉ là
không bày ra. Thứ phải giữ kín là bản cô đã sửa, và bản đó chỉ đi ra từ server.

### 2. Nhận lộ trình

1. Chưa đăng nhập thì đăng nhập Google, rồi trở lại đúng trang kết quả. Luồng này KHÔNG
   ghé `/ho-so`: form của bài test đã hỏi mục tiêu rồi.
2. Một ô số Zalo, điền sẵn số đã khai. Bắt buộc, kiểm bằng `normalizePhone` sẵn có.
3. Server gắn lượt test với tài khoản. Trang báo "Cô Thương sẽ xem và nhắn bạn qua Zalo".

Luật ở server: cần cả token của lượt test lẫn phiên đăng nhập; lượt phải đã nộp; một lượt
chỉ gắn được với một tài khoản, gắn lại bằng chính tài khoản đó thì không sao, tài khoản
khác thì từ chối. Số Zalo lưu ở yêu cầu này, không ghi vào `students.phone` (cột đó UNIQUE
và dùng để đăng nhập OTP, mà số này chưa xác minh).

Một em gắn nhiều lượt test: cô thấy MỘT người, theo lượt gắn mới nhất. Đã được gửi lộ
trình rồi mà test lại thì lộ trình đang có giữ nguyên, cô chỉ thấy có lượt test mới.

### 3. Góc học viên (`apps/student`)

Mục mới **"Lộ trình"** trên thanh bên, địa chỉ `/lo-trinh`:

```
Lộ trình tới IELTS 6.5                    Cô Thương gửi 18/12
"Em nắm ý chính tốt, mình vá ngữ pháp trước nhé."

1  Nền ngữ pháp & từ vựng · 2 tháng       ĐANG HỌC   2/3 bài
   Mục tiêu chặng, các bước, mốc kiểm tra
   [x] Reading: ...        Đã nộp
   [ ] Listening: ...      Còn 5 ngày     [Làm bài]
2  Làm quen đề thi 4 kỹ năng · 1 tháng    Mở khi đăng ký học
3  ...
[Nhắn cô Thương qua Zalo]
```

- Nút Zalo mở số chung đang ở trang Liên hệ, chuyển thành một hằng dùng chung.
- Chưa gửi: "Cô đang xem kết quả của bạn". Chưa từng yêu cầu: mời làm test.
- Chặng khoá: server chỉ gửi tên, kỹ năng, số tháng; không gửi phần còn lại.
- Bài của lộ trình cũng hiện ở "Bài cô giao" và "Tổng quan", nhãn "Lộ trình riêng" thay
  cho tên lớp, và tính vào tỷ lệ nộp của chính em theo luật `tyLeNop` hiện có.
- Ô "Mục tiêu" ở Tổng quan: chưa khai hồ sơ thì lấy mục tiêu của lộ trình.

## Luồng cô Thương (`apps/admin`)

### Trang "Người mới" `/nguoi-moi`, trong nhóm dạy học

| Nhóm | Điều kiện | Việc của cô |
|---|---|---|
| Chờ gửi lộ trình | Đã yêu cầu, chưa gửi | Xem & gửi |
| Đang học thử | Đã gửi, chưa vào lớp nào | Xem bài đã làm, nhắn Zalo |
| Đã đăng ký | Đã có lộ trình và đang ở một lớp | Mở trang lớp |
| Không học | Cô bấm đánh dấu | Bỏ dấu nếu cần |
| Làm test nhưng chưa yêu cầu | Đã nộp, chưa gắn tài khoản, trong 90 ngày | Chỉ hiện SĐT khi em đã khai VÀ đồng ý liên hệ |

**"Đang ở một lớp"** nghĩa là có dòng `class_members` với `left_on IS NULL`, của bất kỳ cô
nào, kể cả lớp đã lưu trữ: học xong khoá thì không bị khoá lại.

Dấu "Không học" chung cho mọi cô, ai cũng bỏ được, và tự hết hiệu lực khi em gửi yêu cầu
mới sau lúc đánh dấu.

**Xem bài đã làm** gồm từng bài: đã nộp chưa, lúc nào, điểm. Writing dẫn sang trang đọc bài
nộp sẵn có. Không dùng bảng lớp trực tiếp vì nó chỉ giữ bài trong một hai ngày.

Nhóm được SUY RA từ dữ liệu khi đọc, không lưu một cột trạng thái để khỏi lệch với danh
sách lớp. Ưu tiên khi trùng: đã đăng ký, không học, đang học thử, chờ gửi. Nhóm học thử
xếp theo lần nộp bài gần nhất, vì đó là người đáng gọi trước. Lượt demo bị loại ra.

Người chờ gửi thì cô nào cũng thấy, như trang `/chan-doan` hiện nay. Gửi xong, lộ trình
thuộc về cô đã gửi; cô khác không thấy lời nhắn, bài làm hay sửa được.

### Trang soạn `/nguoi-moi/[id]`

- Bên trên: điểm L/R/G, Writing nếu có, nhóm yếu, mục tiêu, ngày thi, giờ tự học, Zalo.
- Các chặng do `buildRoadmap` soạn sẵn. Cô sửa được tên, mục tiêu, các bước, mốc kiểm
  tra, số tháng; bỏ được chặng (còn ít nhất một). Không thêm chặng mới, không đổi thứ tự.
- Bài tập: lúc gửi chỉ giao cho chặng 1. Bài của chặng sau giao khi chặng đã mở, vì hạn
  nộp cũng là giờ đóng link: giao sớm thì em vừa đăng ký đã thấy một loạt bài quá hạn. Chọn từ chính danh sách của trang Giao bài, kể cả đề nội bộ của cô,
  kèm hạn nộp. Mặc định 14 ngày. Không có câu hỏi nhanh.
- Lời nhắn, tối đa 1000 ký tự.
- **Gửi** cần chặng 1 có ít nhất một bài. Gửi là một transaction: hỏng giữa chừng thì
  không có lộ trình dở hay bài giao mồ côi. Hai cô cùng gửi, hay bấm hai lần, chỉ lần đầu
  thành công.
- Không lưu nháp ở server. Rời trang khi chưa gửi thì trình duyệt hỏi lại.
- Gửi xong hiện đoạn tin kèm link Góc học viên để cô chép, và nút mở `zalo.me/<số>`.
- Sau khi gửi vẫn sửa chữ, thêm bài và dời hạn nộp được. Bài đã giao thì chỉ đóng, không xoá.

### Đăng ký học

Cô thêm em vào lớp như hiện nay ở `/hoc-vien`. Từ lúc đó mọi chặng mở. Em rời hết các
lớp thì chặng sau khoá lại: bài đã nộp vẫn hiện và vẫn tính, bài chưa nộp thì ẩn và link
của nó không mở được. Trang "Người mới" có nút dẫn sang thêm
vào lớp, không tự tạo học phí.

## Dữ liệu

Trong `migrate:class`, chạy lại nhiều lần vẫn an toàn:

- `diagnostic_attempts` thêm `student_id` (xoá học sinh thì về NULL), `zalo`, `requested_at`.
- `guide_paths`: `id`, `student_id` (UNIQUE: mỗi em một lộ trình), `teacher_id`,
  `attempt_hash`, `target`, `message`, `phases` jsonb (bản chụp sau khi cô sửa),
  `rules_version`, `sent_at`, `updated_at`. Chỉ tồn tại khi ĐÃ gửi.
- `lead_dismissals`: `student_id` (khoá chính), `teacher_id` (ai đánh dấu), `created_at` cho dấu "Không học".
- `assignments` thêm `path_id` và `phase_id`. Có `path_id` thì không được có `class_id`.

Lộ trình lưu bản chụp, không tính lại: sửa luật trong `roadmap.ts` không được làm đổi thứ
cô đã gửi. Đây là cùng lý do với cột `exam` của lượt test.

## Luật giao bài

"Ai được giao bài nào" vẫn có MỘT bản ở `packages/db/src/baiGiao.ts`, thêm nhánh thứ hai:
bài có `path_id` thuộc về em của lộ trình đó, khi chặng của bài đang mở HOẶC em đã nộp.

- Tab "Nộp bài" của lớp KHÔNG đếm bài lộ trình.
- Bài lộ trình tạo với `allow_guest = false`, và web chỉ cho đúng em đó vào. Link bị
  chuyển cho người khác thì báo "Bài này giao riêng cho bạn khác".
- Giao bài vẫn đi qua `giaoBai()`, để kiểm đề có thật và quyền đề nội bộ một chỗ. Hàm đó
  cần nhận kết nối của transaction.

## Kiểm

Thêm `npm run check:lotrinh`, đi qua HTTP thật trên cả ba app, có dọn dữ liệu. Mỗi chốt
phải được phá cho đỏ trước khi tin:

1. Không đăng nhập, sai token, hoặc lượt đã thuộc người khác thì không nhận được.
2. Gửi hai lần cùng lúc chỉ ra một lộ trình và một bộ bài giao.
3. Phản hồi cho người học thử không chứa nội dung chặng 2.
4. Vào lớp thì chặng 2 mở; rời lớp thì khoá, bài chặng 2 đã nộp vẫn còn; lưu trữ lớp thì
   không khoá.
5. Em khác mở link bài riêng thì bị chặn.
6. Cô B không đọc và không sửa được lộ trình cô A gửi.
7. Tỷ lệ nộp của lớp không đổi khi có bài lộ trình.

Chạy lại `check:giaolop`, `check:baigiao`, `check:mcp`, `check:class`,
`check:diagnostic-api`, `check:personas`. Xem bằng trình duyệt ở cỡ điện thoại và máy tính.

## Thứ tự dựng

1. Dữ liệu và luật giao bài. 2. Nhận lộ trình ở web. 3. "Người mới" và trang soạn ở admin.
4. "Lộ trình" ở Góc học viên. 5. Thu gọn trang kết quả, làm CUỐI để không có lúc nào học
sinh mất lộ trình cũ mà chưa có đường nhận lộ trình mới.

Migrate chạy trên DB thật trước khi deploy; mọi cột mới đều cho phép NULL nên bản code cũ
vẫn chạy.

## Người dựng tự quyết

Bố cục và chữ chi tiết (theo token và component sẵn có), tên hàm và file, dạng JSON của
`phases`, cách chia component.
