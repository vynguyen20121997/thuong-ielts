# Lộ trình học thử Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người làm test đầu vào xin được lộ trình, cô sửa và gửi kèm bài tập, em học thử chặng 1 ở Góc học viên, đăng ký thì mở các chặng sau.

**Architecture:** `packages/db` giữ dữ liệu lộ trình và luật "ai được giao bài nào" cho cả ba app. Web gắn lượt test với tài khoản; admin liệt kê và gửi trong một transaction; student chỉ đọc. Trạng thái của một người được suy ra khi đọc, không lưu.

**Tech Stack:** Next 16, React 19, Tailwind v4, Postgres (`pg`), script kiểm bằng `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-17-lo-trinh-hoc-thu-design.md`

## Global Constraints

- Postgres là nguồn duy nhất. Migrate chạy lại nhiều lần vẫn an toàn; cột mới cho phép NULL.
- Component client không import file có `pool`: kiểu và hàm thuần để ở file riêng.
- Web và student dùng token màu của `packages/theme`, không viết hex rời. Admin theo màu đang có của nó.
- Chốt chống bấm lặp là ref. Đọc rồi ghi cùng một dòng thì khoá dòng.
- Không hứa tăng band, không quy điểm test ra band đầu vào.
- Không tự gửi tin. Không thêm đăng nhập hay ô nào trước bài test.
- Lời nhắn tối đa 1000 ký tự; hạn nộp mặc định 14 ngày, trần 90 ngày.
- Mỗi chốt kiểm phải được phá cho đỏ rồi khôi phục. Dữ liệu thử mang tiền tố `sim-lt-` và được dọn trong `finally`.
- Không push `main` trước Task 7: push là Render tự deploy. Commit viết tiếng Anh, nói vì sao.

## Review Focus

1. Xin lộ trình xong đăng nhập trên máy khác, hoặc bộ nhớ trình duyệt đã xoá: về trang test bình thường kèm lời giải thích, không kẹt (Task 2).
2. Đề cô chọn bị gỡ ngay trước khi bấm gửi: không gửi gì cả, báo đúng bài nào hỏng (Task 3).
3. Cô gõ ký tự `<`, dòng trống hoặc bước rỗng: hiện đúng như chữ, bước rỗng bị bỏ (Task 3).
4. Em đang học một lớp rồi mới xin lộ trình: cô vẫn thấy ở "Chờ gửi"; gửi xong thì mọi chặng mở ngay (Task 4).
5. Hạn chặng 1 đã qua mà em vẫn muốn học: cô dời hạn là bài mở lại (Task 3).

---

### Task 1: Dữ liệu và luật giao bài

**Files:**
- Modify: `scripts/class-schema.sql`, `scripts/migrate-class.ts` (in thêm hai bảng mới)
- Create: `packages/db/src/loTrinhKieu.ts` (kiểu và hàm thuần, không import gì)
- Create: `packages/db/src/loTrinh.ts`; Modify: `packages/db/src/index.ts` (export cả hai)
- Modify: `packages/db/src/baiGiao.ts`
- Create: `scripts/check-lotrinh.ts`; Modify: `package.json` (`check:lotrinh`)

**Interfaces — Produces:**

```ts
// loTrinhKieu.ts
export interface Chang { id: string; title: string; skills: string[]; months: number; aim: string; steps: string[]; checkpoint: string }
export type ChangChoEm =
  | (Chang & { mo: true })
  | { mo: false; id: string; title: string; skills: string[]; months: number };
export interface LoTrinhCuaEm { id: string; target: string; message: string; sentAt: string; chang: ChangChoEm[] }
export type NhomNguoiMoi = "cho-gui" | "hoc-thu" | "da-dang-ky" | "khong-hoc";
export function nhomCua(x: { daGui: boolean; dangOLop: boolean; khongHoc: boolean }): NhomNguoiMoi;

// loTrinh.ts
export function loTrinhCuaEm(studentId: string): Promise<LoTrinhCuaEm | null>;
export function yeuCauCuaEm(studentId: string): Promise<{ requestedAt: string } | null>;

// baiGiao.ts
// BaiGiao thêm: pathId: string | null; phaseId: string | null
// BaiCuaEm thêm: phaseId: string | null; className = "Lộ trình riêng" khi là bài lộ trình
// taoBaiGiao nhận thêm: pathId?, phaseId?, db?: Pick<PoolClient, "query"> (mặc định là pool)
export function duocVaoBaiRieng(bai: BaiGiao, studentId: string | null): Promise<boolean>;
```

Schema: `diagnostic_attempts` thêm `student_id text REFERENCES students ON DELETE SET NULL`,
`zalo text`, `requested_at timestamptz`, kèm index theo `student_id`. `guide_paths` và
`lead_dismissals` theo spec; `guide_paths.teacher_id` và `student_id` đều `ON DELETE CASCADE`.
`assignments.path_id REFERENCES guide_paths ON DELETE CASCADE`, `phase_id text`, và CHECK
`path_id IS NULL OR (class_id IS NULL AND phase_id IS NOT NULL)`.

Luật SQL dùng chung, mỗi cái một hằng:
- "Đang ở một lớp": có `class_members` với `left_on IS NULL`, không xét `is_active`.
- "Chặng mở": `phase_id = phases->0->>'id'` hoặc đang ở một lớp.
- `baiDuocGiaoCho` = nhánh lớp hiện có UNION ALL nhánh lộ trình (chặng mở HOẶC đã nộp).

`duocVaoBaiRieng`: bài không có `pathId` thì `true`; có thì phải đúng em, và chặng đang mở hoặc
em đã nộp. `nopBaiCuaLop` không đổi. `danhSachBaiGiao` thêm `path_id IS NULL` để trang Giao bài
không ngập bài riêng.

- [ ] **Step 1: Viết `check-lotrinh.ts` phần 1 cho đỏ.** Dựng cô A, cô B, em X, em Y, lớp của A; chèn một lộ trình ba chặng và hai bài (chặng 1, chặng 2) bằng SQL. Khẳng định:

```ts
kiem("học thử chỉ thấy bài chặng 1", (await baiDuocGiaoCho(X)).map(b => b.phaseId).join() === "c1");
kiem("em khác không thấy", (await baiDuocGiaoCho(Y)).length === 0);
kiem("chặng khoá không lộ nội dung", !JSON.stringify(await loTrinhCuaEm(X)).includes("BI-MAT-C2"));
// vào lớp
kiem("vào lớp thì mở chặng 2", (await baiDuocGiaoCho(X)).length === 2);
kiem("lớp không đếm bài lộ trình", (await nopBaiCuaLop(A, LOP)).length === 0);
// lớp lưu trữ: vẫn 2. Rời lớp, chặng 2 chưa nộp: còn 1. Rời lớp, chặng 2 đã nộp: 2.
kiem("em khác không vào được bài riêng", !(await duocVaoBaiRieng(bai1, Y)) && !(await duocVaoBaiRieng(bai1, null)));
kiem("ưu tiên nhóm", nhomCua({ daGui: true, dangOLop: true, khongHoc: true }) === "da-dang-ky"
  && nhomCua({ daGui: true, dangOLop: false, khongHoc: true }) === "khong-hoc"
  && nhomCua({ daGui: false, dangOLop: true, khongHoc: false }) === "cho-gui");
```

- [ ] **Step 2:** `npm run check:lotrinh` → hỏng vì chưa có export.
- [ ] **Step 3:** Viết schema, chạy `npm run migrate:class` hai lần, cả hai thoát 0. DB này là DB thật; chỉ có lệnh thêm cột và bảng.
- [ ] **Step 4:** Viết hai file lộ trình và sửa `baiGiao.ts` theo interface trên.
- [ ] **Step 5:** `npm run check:lotrinh` xanh. Phá từng chốt (bỏ điều kiện chặng mở; bỏ lọc em; trả cả chặng khoá), thấy đỏ đúng mục, khôi phục.
- [ ] **Step 6:** `npm run check:giaolop` và `npm run check:class` xanh; `npx tsc --noEmit -p` cho ba app thoát 0. Commit.

### Task 2: Nhận lộ trình và chặn bài riêng ở web

**Files:**
- Create: `apps/web/src/app/api/diagnostic/nhan-lo-trinh/route.ts`
- Create: `apps/web/src/features/diagnostic/ui/NhanLoTrinh.tsx`
- Modify: `apps/web/src/features/diagnostic/ui/Diagnostic.tsx` (khối cuối trang kết quả; nhánh quay về sau đăng nhập)
- Modify: `apps/web/src/app/(site)/dang-nhap/page.tsx`
- Modify, thêm chặn `duocVaoBaiRieng`: `app/vao/[token]/page.tsx`, `api/practice/attempt/start/route.ts`, `features/account/server/guard.ts`, `kiem-tra-kien-thuc/writing/bai/[token]/page.tsx`, `api/practice/writing/bai-giao/route.ts`, `deRiengMoDuoc` trong `features/practice/server/readingRepository.ts`
- Test: `scripts/check-lotrinh.ts` phần 2

**Interfaces:**
- Consumes: `duocVaoBaiRieng`, các cột mới ở Task 1.
- Produces: `POST /api/diagnostic/nhan-lo-trinh`, header `Authorization: Bearer <token lượt>`, body `{ zalo: string }` → 200 `{ ok: true }`; 401 chưa đăng nhập hoặc thiếu token; 404 không có lượt; 400 số sai hoặc chưa nộp; 409 lượt thuộc tài khoản khác. Cùng kiểm `origin` như `/api/diagnostic`.
- Produces: `deRiengMoDuoc(slug, token, studentId: string | null)`.

Gắn bằng một câu `UPDATE … WHERE token_hash = $1 AND submitted_at IS NOT NULL AND (student_id IS NULL OR student_id = $2)`,
`zalo` lưu dạng `+84…` của `normalizePhone`. Không đụng `students.phone`.

Luồng: nút "Nhận lộ trình từ cô Thương" → chưa đăng nhập thì sang
`/dang-nhap?next=` + `encodeURIComponent("/kiem-tra-nen-tang-ielts?nhan=1")`. Trang đăng nhập không ép `/ho-so` khi đích
bắt đầu bằng `/kiem-tra-nen-tang-ielts`. Về với `nhan=1` và có lượt đã nộp trên máy: bỏ hộp
"Bạn đã làm bài này rồi", mở thẳng kết quả với ô Zalo. Không có lượt: hiện "Không tìm thấy bài
vừa làm trên thiết bị này. Mở lại đường dẫn kết quả trên máy bạn đã làm bài."

- [ ] **Step 1:** Viết kiểm qua HTTP cho đỏ: không phiên → 401; token lạ → 404; chưa nộp → 400; số `123` → 400; em X → 200 và DB có `+84912345678`; em X gửi lại → 200; em Y cùng token → 409 và `student_id` vẫn là X; `students.phone` của X vẫn NULL.
- [ ] **Step 2:** Thêm kiểm cho bài riêng: em Y mở `/vao/<token>` thấy "Bài này giao riêng cho bạn khác"; em Y gọi `attempt/start` → 403 và không có dòng `attempts`; em Y gọi nộp Writing → 403; em Y mở đề nội bộ bằng token ấy → 404; em X mở lượt → 200. Chạy, thấy đỏ.
- [ ] **Step 3:** Viết route, các chỗ chặn và giao diện. Nút có ref chống bấm lặp; lỗi hiện cạnh ô Zalo.
- [ ] **Step 4:** Chạy lại xanh; phá điều kiện `student_id` trong UPDATE và chặn ở `attempt/start`, thấy đỏ, khôi phục.
- [ ] **Step 5:** Trình duyệt, persona ở `127.0.0.1`: làm lượt demo, xin lộ trình, F5 vẫn nói "đã gửi yêu cầu"; mở `?nhan=1` khi đã xoá localStorage thì thấy câu giải thích. Xem ở 375px và 1280px.
- [ ] **Step 6:** `npm run check:baigiao`, `check:diagnostic-api`, `check:practice` xanh. Commit.

### Task 3: Gửi và sửa lộ trình ở admin (server)

**Files:**
- Create: `apps/admin/src/lib/nguoiMoi.ts` (truy vấn), `nguoiMoiKieu.ts` (kiểu cho client), `guiLoTrinh.ts` (ghi), `danhMucDe.ts` (tách bốn truy vấn chọn đề khỏi `lop/giao/page.tsx`, trang đó dùng lại)
- Modify: `apps/admin/src/lib/giaoBai.ts`
- Create: `apps/admin/src/app/api/nguoi-moi/[id]/route.ts` (POST gửi, PATCH sửa), `…/[id]/bai/route.ts` (POST thêm, PATCH dời hạn), `…/[id]/khong-hoc/route.ts` (PUT, DELETE)
- Test: `scripts/check-lotrinh.ts` phần 3

**Interfaces:**
- Consumes: `taoBaiGiao({ pathId, phaseId, db })`, `Chang`, `nhomCua`, `dongBaiGiao`.
- Produces (`[id]` luôn là `student_id`):

```ts
danhSachNguoiMoi(teacherId: string): Promise<{ nguoi: NguoiMoi[]; chuaYeuCau: LuotChuaYeuCau[] }>;
docNguoiMoi(teacherId: string, studentId: string): Promise<ChiTietNguoiMoi | null>;
giaoBai(teacherId, body, them?: { pathId: string; phaseId: string; db: PoolClient });
// POST gửi:  { message: string; phases: Chang[]; bai: { skill: string; target: string; hanNop: string }[] }
// PATCH sửa: { message: string; phases: Chang[] }
// POST bài:  { phaseId: string; skill: string; target: string; hanNop: string }
// PATCH bài: { assignmentId: string; hanNop: string }
```

`NguoiMoi` có: id, tên, email, zalo, nhóm, mục tiêu, thời điểm thi, điểm L/R/G, hai nhóm yếu
nhất, `requestedAt`, `sentAt`, `daNop`/`tongBai` của lộ trình, `nopLanCuoi`, `testLai` (có lượt
gắn mới hơn `sentAt`). `ChiTietNguoiMoi` thêm chặng soạn sẵn hoặc đã gửi, lời nhắn và từng bài:
tên, đã nộp, lúc nộp, đúng/tổng, hạn, còn mở.

Luật:
- Chặng: `id` phải nằm trong `buildRoadmap` của lượt đó, đúng thứ tự, không trùng, ít nhất một. Tên 1–120 ký tự, `months` nguyên 1–24, tối đa 12 bước, mỗi bước tối đa 500. Bước rỗng bị bỏ. `skills` lấy từ bản máy soạn, không nhận từ client.
- Sửa sau khi gửi: không bỏ được chặng đã có bài giao, và chặng đầu phải giữ nguyên.
- Gửi: `BEGIN` → `INSERT guide_paths … ON CONFLICT (student_id) DO NOTHING RETURNING`; không có dòng thì 409 → `giaoBai` từng bài cho chặng đầu, 1–10 bài → `COMMIT`. `LoiGiao` thì ROLLBACK và trả tên bài hỏng.
- Bài lộ trình: `allowGuest: false`, `audience: "one"`, từ chối `hoi-nhanh`.
- Thêm bài vào chặng chưa mở → 400. Dời hạn đặt cả `closes_at` và `is_open = true`.
- Mọi lệnh sửa lọc `teacher_id` là chủ lộ trình; của cô khác → 404. Cô khác thấy người đã gửi chỉ ở mức tên và nhóm.
- `chuaYeuCau`: đã nộp trong 90 ngày, `student_id` NULL, email không thuộc `example.com/net/org`. SĐT chỉ trả khi `contactOptIn`.
- "Không học" còn hiệu lực khi `created_at` của nó sau `requested_at` mới nhất.

- [ ] **Step 1:** Viết kiểm HTTP cho đỏ, bằng vé của cô A và cô B:
  gửi không có bài → 400; hai lệnh gửi song song → đúng một 200, một 409, và DB có một lộ trình, số bài bằng một lần gửi; có một `target` không tồn tại → 404, DB không có lộ trình lẫn bài; `steps: ["<b>a</b>", "", "b"]` lưu thành hai bước nguyên văn; thêm bài chặng 2 khi chưa vào lớp → 400, sau khi vào lớp → 200; cô B PATCH → 404, GET không có lời nhắn; dời hạn một bài đã quá hạn → `conMo` là true; em "không học" gửi yêu cầu mới → về "cho-gui"; SĐT của lượt không đồng ý liên hệ không có trong phản hồi.
- [ ] **Step 2:** Viết ba file lib và các route. Thêm `GET /api/nguoi-moi` và `GET /api/nguoi-moi/[id]` gọi đúng hai hàm đọc để script kiểm được.
- [ ] **Step 3:** Xanh; phá ba chốt (ON CONFLICT, lọc `teacher_id`, ROLLBACK), thấy đỏ, khôi phục.
- [ ] **Step 4:** `npm run check:mcp` và `check:giaolop` xanh. Commit.

### Task 4: Trang "Người mới" ở admin

**Files:**
- Create: `apps/admin/src/app/(protected)/nguoi-moi/page.tsx`, `DanhSachNguoiMoi.tsx`, `[id]/page.tsx`, `[id]/SoanLoTrinh.tsx`, `[id]/BaiDaGiao.tsx`
- Modify: `apps/admin/src/components/AdminNav.tsx` (mục "Người mới" đứng sau "Tổng quan"), `apps/admin/.env.example` (`NEXT_PUBLIC_STUDENT_URL`)

**Interfaces:** Consumes các hàm đọc và route của Task 3, `danhMucDe.ts`.

- Danh sách theo bốn nhóm của spec, rồi "Làm test nhưng chưa yêu cầu". Nhóm rỗng thì ẩn, trừ "Chờ gửi lộ trình".
- Trang soạn như spec. Rời trang khi đã sửa mà chưa gửi: `beforeunload`.
- Đoạn tin sau khi gửi: `Chào <tên>, cô đã xem bài test và soạn lộ trình riêng cho em. Em vào đây xem và làm thử chặng đầu nhé: <STUDENT_URL>/lo-trinh`. Nút chép và nút mở `https://zalo.me/<84…>`.
- "Đã đăng ký" có link sang trang lớp; "Đang học thử" có nút sang `/hoc-vien` để thêm vào lớp.

- [ ] **Step 1:** Dựng hai trang.
- [ ] **Step 2:** Trình duyệt với dữ liệu thử, đi hết: xem → sửa chặng → chọn hai bài → gửi → chép tin → dời hạn → đánh dấu rồi bỏ dấu "Không học". Bấm gửi hai lần liền nhau chỉ ra một lộ trình. Em đã ở lớp mà mới xin thì nằm ở "Chờ gửi". Console sạch, không tràn ngang ở 375px và 1280px.
- [ ] **Step 3:** `npm run build:admin` thoát 0 (bắt lỗi kéo `pg` vào client). Commit.

### Task 5: "Lộ trình" ở Góc học viên

**Files:**
- Create: `apps/student/src/app/(hoc-vien)/lo-trinh/page.tsx`
- Modify: `apps/student/src/components/KhungHocVien.tsx` (mục "Lộ trình" sau "Tổng quan"), `(hoc-vien)/page.tsx` và `lib/phien.ts` (mục tiêu dự phòng), `domain/viecCanLam.ts` (thêm `phaseId`)
- Create: `packages/db/src/lienHe.ts` (`ZALO_CO_THUONG = "0783836912"`, không import gì); Modify: `apps/web/src/components/Contact.tsx` dùng hằng ấy
- Test: `scripts/check-lotrinh.ts` phần 4

**Interfaces:** Consumes `loTrinhCuaEm`, `yeuCauCuaEm`, `baiDuocGiaoCho`, `xepViec`, `DanhSachViec`.

- [ ] **Step 1:** Viết kiểm HTTP cho đỏ, bằng phiên học viên của em X: HTML `/lo-trinh` có tên chặng 2 và "Mở khi đăng ký học", KHÔNG có `BI-MAT-C2` (cả trong dữ liệu RSC); vào lớp thì có; em chưa yêu cầu thấy link làm test; em đã yêu cầu thấy "Cô đang xem kết quả của bạn"; Tổng quan của em chưa khai hồ sơ hiện mục tiêu của lộ trình.
- [ ] **Step 2:** Dựng trang theo phác thảo trong spec. Mục tiêu `8.5+` hiện nguyên văn, không ép ra số.
- [ ] **Step 3:** Xanh; phá bằng cách trả cả chặng khoá, thấy đỏ, khôi phục. Xem ở 375px và 1280px.
- [ ] **Step 4:** `npm run build:student` và `npm run check:giaolop` xanh. Commit.

### Task 6: Thu gọn trang kết quả

**Files:**
- Modify: `apps/web/src/features/diagnostic/ui/Roadmap.tsx`, `Diagnostic.tsx`, `diagnostic.css` (bỏ luật hết dùng), `packages/diagnostic/src/roadmap.ts` (`roadmapToText` chỉ còn tên, kỹ năng, số tháng)
- Delete: `apps/web/src/features/diagnostic/ui/StudyPlan.tsx`
- Modify: `scripts/check-diagnostic.ts`, `scripts/check-diagnostic-plan.ts` nếu chúng kiểm phần bị bỏ

Chữ mới:
- Giới thiệu: thay "kế hoạch tự học trong 4 tuần" bằng "lộ trình riêng do cô Thương xem và gửi".
- Ô đồng ý: "Tôi muốn nhận tư vấn lộ trình và thông tin khóa học. Không chọn mục này vẫn xem được điểm và nhận xét."
- Tên nút tải: "Tải nhận xét".

Giữ các action `progress` và `study-time` ở API để lượt cũ và tab đang mở không lỗi.

- [ ] **Step 1:** Thêm vào `check-diagnostic-plan.ts`: `roadmapToText(...)` có mọi `phase.title` và không có `phase.steps[0]` của bất kỳ chặng nào. Chạy, thấy đỏ.
- [ ] **Step 2:** Sửa và xoá. `grep -rn "4 tuần\|StudyPlan" apps/web/src` không còn kết quả ngoài chú thích lịch sử.
- [ ] **Step 3:** `npm run check:diagnostic`, `check:diagnostic-plan`, `check:diagnostic-api` xanh. Trình duyệt: lượt cũ mở lại bình thường, bản in và file tải không còn chi tiết chặng. `npm run build:web` thoát 0. Commit.

### Task 7: Đi hết vòng và đưa lên thật

- [ ] **Step 1:** Một persona đi trọn: test → xin → cô gửi → làm một bài thật → cô thấy điểm → thêm vào lớp → chặng 2 mở. Chụp màn hình từng chặng.
- [ ] **Step 2:** Chạy `check:lotrinh`, `giaolop`, `baigiao`, `mcp`, `class`, `diagnostic-api`, `personas`, `practice`. Ghi lại bộ nào không chạy được và vì sao.
- [ ] **Step 3:** `CLAUDE.md`: thêm `/nguoi-moi` và `/lo-trinh` vào bản đồ, `check:lotrinh` vào danh sách lệnh, và một đoạn quyết định: bản chụp, trạng thái suy ra, hạn nộp của chặng sau, số Zalo không ghi vào `students.phone`. Commit.
- [ ] **Step 4:** Một reviewer mới đọc toàn bộ thay đổi; sửa lỗi thật.
- [ ] **Step 5:** Hỏi người dùng trước khi push. Đặt `NEXT_PUBLIC_STUDENT_URL` trên admin ở Render TRƯỚC khi push, vì nó nhúng lúc build. Push, chờ ba deploy `live`, rồi thử trang thật.
