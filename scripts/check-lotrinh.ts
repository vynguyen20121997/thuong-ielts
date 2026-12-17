import { createHash, randomBytes } from "node:crypto";
import dotenv from "dotenv";
dotenv.config({ path: "apps/web/.env.local" });
dotenv.config({ path: "apps/admin/.env.local" });
dotenv.config({ path: "apps/student/.env.local" });

/*
  Lộ trình học thử: từ bài test đầu vào tới học viên.

  Thứ phải đúng, và sai thì không bên nào báo lỗi:
  - học thử chỉ thấy chặng 1; chặng khoá không gửi nội dung xuống;
  - bài riêng chỉ đúng em đó vào được;
  - lớp, tỷ lệ nộp của lớp không dính bài lộ trình;
  - gửi hai lần chỉ ra một lộ trình, hỏng giữa chừng thì không để lại gì.

  `--chi=luat|web|admin|hoc` chỉ chạy một phần (luat không cần server).
  Đủ bộ thì cần cả ba dev server: web :2000, admin :2100, student :2200.
*/

const WEB = process.env.CHECK_BASE_URL ?? "http://localhost:2000";
const HOC = process.env.CHECK_STUDENT_URL ?? "http://localhost:2200";
const ADMIN = process.env.CHECK_ADMIN_URL ?? "http://localhost:2100";
const A = "sim-lt-co-a";
const B = "sim-lt-co-b";
const X = "sim-lt-em-x";
const Y = "sim-lt-em-y";
const LOP = "sim-lt-lop";
const BI_MAT = "BI-MAT-C2";

let hong = 0;
function kiem(ten: string, dat: boolean, thuc?: unknown) {
  if (dat) return console.log(`  ok   ${ten}`);
  hong += 1;
  console.error(`  HỎNG ${ten}${thuc === undefined ? "" : `: nhận ${JSON.stringify(thuc).slice(0, 300)}`}`);
}

type Db = typeof import("@thuong-ielts/db");

async function don({ pool }: Db) {
  await pool.query("DELETE FROM diagnostic_attempts WHERE profile->>'email' LIKE 'sim-lt-%'");
  for (const em of [X, Y]) {
    await pool.query("DELETE FROM attempts WHERE student_id = $1", [em]);
    await pool.query("DELETE FROM students WHERE id = $1", [em]);
  }
  for (const co of [A, B]) {
    await pool.query("DELETE FROM assignments WHERE teacher_id = $1", [co]);
    // Xoá đề riêng TRƯỚC cô: `owner_id` về NULL là đề rơi vào kho công khai.
    await pool.query("DELETE FROM reading_tests WHERE owner_id = $1", [co]);
    await pool.query("DELETE FROM writing_prompts WHERE owner_id = $1", [co]);
    await pool.query("DELETE FROM classes WHERE teacher_id = $1", [co]);
    await pool.query("DELETE FROM teachers WHERE id = $1", [co]);
  }
}

async function dung({ pool }: Db) {
  for (const co of [A, B])
    await pool.query("INSERT INTO teachers (id, username, password_hash, name) VALUES ($1,$1,'x','Cô ảo')", [co]);
  for (const em of [X, Y])
    await pool.query("INSERT INTO students (id, name, email) VALUES ($1,$1,$2)", [em, `${em}@vidu.test`]);
  await pool.query("INSERT INTO classes (id, teacher_id, name) VALUES ($1,$2,$1)", [LOP, A]);
}

const chang = (id: string, ten: string, biMat: string) => ({
  id, title: ten, skills: ["Reading"], months: 1, aim: biMat, steps: [biMat], checkpoint: biMat,
});

async function phanLuat(db: Db) {
  const { pool, baiDuocGiaoCho, nopBaiCuaLop, loTrinhCuaEm, duocVaoBaiRieng, taoBaiGiao, nhomCua } = db;
  console.log("1) Luật giao bài");
  const { linkGocHocVien } = await import("../apps/admin/src/app/(protected)/nguoi-moi/hienThi");
  kiem("bản thật thiếu cấu hình thì không có link localhost", linkGocHocVien?.(undefined, true) === null);
  kiem("có cấu hình thì ra đúng trang lộ trình", linkGocHocVien?.("https://hv.vidu/", true) === "https://hv.vidu/lo-trinh");
  kiem("máy dev vẫn dùng localhost", linkGocHocVien?.(undefined, false) === "http://localhost:2200/lo-trinh");
  const pathId = "sim-lt-path";
  await pool.query(
    `INSERT INTO guide_paths (id, student_id, teacher_id, target, message, phases)
     VALUES ($1,$2,$3,'6.5','chào em',$4)`,
    [pathId, X, A, JSON.stringify([chang("c1", "Chặng một", "lo-c1"), chang("c2", "Chặng hai", BI_MAT), chang("c3", "Chặng ba", BI_MAT)])],
  );
  const giao = (phaseId: string) =>
    taoBaiGiao({
      teacherId: A, skill: "reading", scope: "test", target: "cam15-test1", title: `bài ${phaseId}`,
      allowGuest: false, audience: "one", pathId, phaseId,
    });
  const bai1 = await giao("c1");
  const bai2 = await giao("c2");

  const cua = async (em: string) => (await baiDuocGiaoCho(em)).map((b) => b.phaseId).sort().join();
  kiem("học thử chỉ thấy bài chặng 1", (await cua(X)) === "c1", await cua(X));
  kiem("nhãn là Lộ trình riêng", (await baiDuocGiaoCho(X))[0]?.className === "Lộ trình riêng");
  kiem("em khác không thấy", (await baiDuocGiaoCho(Y)).length === 0);
  const lt = await loTrinhCuaEm(X);
  kiem("lộ trình có đủ ba chặng, chỉ chặng 1 mở", lt?.chang.map((c) => c.mo).join() === "true,false,false", lt);
  kiem("chặng khoá không lộ nội dung", !JSON.stringify(lt).includes(BI_MAT), lt);
  kiem("em khác không có lộ trình", (await loTrinhCuaEm(Y)) === null);
  kiem("đúng em vào được bài chặng 1", await duocVaoBaiRieng(bai1, X));
  kiem("bài chặng khoá thì đúng em cũng chưa vào được", !(await duocVaoBaiRieng(bai2, X)));
  kiem("em khác và khách không vào được", !(await duocVaoBaiRieng(bai1, Y)) && !(await duocVaoBaiRieng(bai1, null)));
  kiem("bài thường thì ai cũng qua chốt này", await duocVaoBaiRieng({ ...bai1, pathId: null, phaseId: null }, null));

  await pool.query("INSERT INTO class_members (class_id, student_id, joined_on) VALUES ($1,$2,CURRENT_DATE-1)", [LOP, X]);
  kiem("vào lớp thì mở chặng 2", (await cua(X)) === "c1,c2", await cua(X));
  kiem("vào lớp thì thấy nội dung chặng 2", JSON.stringify(await loTrinhCuaEm(X)).includes(BI_MAT));
  kiem("lớp không đếm bài lộ trình", (await nopBaiCuaLop(A, LOP)).length === 0);
  await pool.query("UPDATE classes SET is_active = false WHERE id = $1", [LOP]);
  kiem("lưu trữ lớp không khoá lại", (await cua(X)) === "c1,c2");
  await pool.query("UPDATE class_members SET left_on = CURRENT_DATE WHERE student_id = $1", [X]);
  kiem("rời lớp thì chặng 2 khoá lại", (await cua(X)) === "c1", await cua(X));
  await pool.query(
    `INSERT INTO attempts (id, student_id, skill, scope, target, title, assignment_id, status, correct, total, expires_at, submitted_at)
     VALUES ('sim-lt-att',$1,'reading','test','cam15-test1','x',$2,'submitted',1,40,now(),now())`,
    [X, bai2.id],
  );
  kiem("rời lớp nhưng bài chặng 2 đã nộp vẫn còn", (await cua(X)) === "c1,c2", await cua(X));
  kiem("bài đã nộp thì vẫn mở xem được", await duocVaoBaiRieng(bai2, X));

  kiem(
    "ưu tiên nhóm",
    nhomCua({ daGui: true, dangOLop: true, khongHoc: true }) === "da-dang-ky" &&
      nhomCua({ daGui: true, dangOLop: false, khongHoc: true }) === "khong-hoc" &&
      nhomCua({ daGui: true, dangOLop: false, khongHoc: false }) === "hoc-thu" &&
      nhomCua({ daGui: false, dangOLop: true, khongHoc: false }) === "cho-gui",
  );
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

async function veEm(em: string) {
  const { encode } = await import("@auth/core/jwt");
  return `authjs.session-token=${await encode({
    token: { sub: em, studentId: em, name: em },
    secret: process.env.AUTH_SECRET!,
    salt: "authjs.session-token",
    maxAge: 3600,
  })}`;
}

async function goi(url: string, init: RequestInit & { cookie?: string; bearer?: string; gui?: unknown } = {}) {
  const { cookie, bearer, gui, ...rest } = init;
  const res = await fetch(url, {
    redirect: "manual",
    ...rest,
    ...(gui === undefined ? {} : { method: rest.method ?? "POST", body: JSON.stringify(gui) }),
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    },
  });
  const text = await res.text();
  let body: Record<string, any> = {};
  try {
    body = JSON.parse(text);
  } catch {
    /* trang HTML */
  }
  return { status: res.status, text, body, toi: res.headers.get("location") ?? "" };
}

/** Một lượt test thật: đề thật, chấm bằng đúng `grade()`, đúng nửa số câu. */
async function lamTest({ pool }: Db, email: string, them: { nop?: boolean; dongY?: boolean } = {}) {
  const { exam, grade, emptyProfile, LEVELS, TARGETS, PURPOSES, EXAM_TIMINGS, RULES_VERSION } = await import(
    "../packages/diagnostic/src/index"
  );
  const token = randomBytes(32).toString("hex");
  const answers = Object.fromEntries(exam.questions.map((q, i) => [q.id, i % 2 ? q.accepted[0] : "zzz"]));
  const profile = {
    ...emptyProfile, name: "Em ảo", email, phone: "0987654321", level: LEVELS[2], target: TARGETS[3],
    purpose: PURPOSES[0], examTiming: EXAM_TIMINGS[2], consent: true, dailyMinutes: 45, contactOptIn: them.dongY ?? false,
  };
  await pool.query(
    `INSERT INTO diagnostic_attempts (token_hash, version, exam, profile, answers, result, submitted_at, rules_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [sha(token), exam.version, JSON.stringify(exam), JSON.stringify(profile), JSON.stringify(answers),
      JSON.stringify(grade(answers, exam)), them.nop === false ? null : new Date(), RULES_VERSION],
  );
  return token;
}

async function phanWeb(db: Db) {
  const { pool, taoBaiGiao } = db;
  const vX = await veEm(X);
  const vY = await veEm(Y);
  console.log("\n2) Nhận lộ trình");
  const token = await lamTest(db, "sim-lt-x@vidu.test");
  const chuaNop = await lamTest(db, "sim-lt-x@vidu.test", { nop: false });
  const nhan = (bearer: string | undefined, cookie: string | undefined, zalo = "0912 345 678") =>
    goi(`${WEB}/api/diagnostic/nhan-lo-trinh`, { bearer, cookie, gui: { zalo } });

  let r = await nhan(token, undefined);
  kiem("chưa đăng nhập thì 401", r.status === 401, r.status);
  r = await nhan(undefined, vX);
  kiem("thiếu mã lượt thì 401", r.status === 401, r.status);
  r = await nhan("f".repeat(64), vX);
  kiem("mã lượt lạ thì 404", r.status === 404, r.status);
  r = await nhan(chuaNop, vX);
  kiem("chưa nộp thì 400", r.status === 400, r.status);
  r = await nhan(token, vX, "123");
  kiem("số Zalo sai thì 400", r.status === 400, r.status);
  const dong = async () =>
    (await pool.query("SELECT student_id, zalo, requested_at FROM diagnostic_attempts WHERE token_hash=$1", [sha(token)])).rows[0];
  kiem("năm lần bị từ chối không gắn gì", (await dong()).student_id === null, await dong());
  r = await nhan(token, vX);
  kiem("đúng em thì nhận được", r.status === 200 && r.body.ok === true, r.body);
  kiem("lưu đúng em và số dạng +84", (await dong()).student_id === X && (await dong()).zalo === "+84912345678", await dong());
  r = await nhan(token, vX, "0911111111");
  kiem("gửi lại bằng chính em thì được, số mới được lưu", r.status === 200 && (await dong()).zalo === "+84911111111", r.body);
  r = await nhan(token, vY);
  kiem("em khác cùng mã lượt thì 409", r.status === 409, r.status);
  kiem("và lượt vẫn của em đầu", (await dong()).student_id === X, await dong());
  const { rows: hs } = await pool.query("SELECT phone FROM students WHERE id=$1", [X]);
  kiem("không ghi vào số đăng nhập", hs[0].phone === null, hs[0]);
  r = await goi(`${WEB}/api/diagnostic`, { bearer: token, gui: { action: "resume", editor: "sim-lt" } });
  kiem("mở lại kết quả thì biết đã gửi yêu cầu", !!r.body.requestedAt, r.body.error);
  const dichTest = "/kiem-tra-nen-tang-ielts?nhan=1";
  r = await goi(`${WEB}/dang-nhap?next=${encodeURIComponent(dichTest)}`, { cookie: vX });
  kiem("đăng nhập xong về thẳng kết quả, không ghé hồ sơ", r.toi.endsWith(dichTest), r.toi || r.status);
  r = await goi(`${WEB}/dang-nhap?next=/phong-luyen-tap`, { cookie: vX });
  kiem("các luồng khác vẫn hỏi hồ sơ", r.toi.includes("/ho-so"), r.toi || r.status);

  console.log("\n3) Bài riêng chỉ đúng em vào được");
  await pool.query(
    `INSERT INTO guide_paths (id, student_id, teacher_id, target, phases) VALUES ('sim-lt-path',$1,$2,'6.5',$3)`,
    [X, A, JSON.stringify([chang("c1", "Chặng một", "lo-c1"), chang("c2", "Chặng hai", BI_MAT)])],
  );
  const slug = "rieng-sim-lt";
  await pool.query(
    `INSERT INTO reading_tests SELECT (jsonb_populate_record(t, $1::jsonb)).* FROM reading_tests t
      WHERE status='published' AND owner_id IS NULL ORDER BY slug LIMIT 1`,
    [JSON.stringify({ id: slug, slug, owner_id: A, title: "Đề riêng ảo" })],
  );
  await pool.query(
    `INSERT INTO writing_prompts SELECT (jsonb_populate_record(t, $1::jsonb)).* FROM writing_prompts t ORDER BY id LIMIT 1`,
    [JSON.stringify({ id: "wn-sim-lt", slug: "wn-sim-lt", owner_id: A, title: "Writing ảo", published: true })],
  );
  const giao = (skill: "reading" | "writing", scope: "test" | "paper", target: string, phaseId = "c1") =>
    taoBaiGiao({ teacherId: A, skill, scope, target, title: target, allowGuest: false, audience: "one", pathId: "sim-lt-path", phaseId });
  const de = await giao("reading", "test", "cam15-test1");
  const rieng = await giao("reading", "paper", slug);
  const viet = await giao("writing", "test", "wn-sim-lt");
  const khoa = await giao("reading", "test", "cam15-test2", "c2");
  const CAU = "giao riêng cho bạn khác";

  r = await goi(`${WEB}/vao/${de.shareToken}`, { cookie: vY });
  kiem("em khác mở link thấy lời giải thích", r.status === 200 && r.text.includes(CAU), r.toi || r.status);
  r = await goi(`${WEB}/vao/${de.shareToken}`, { cookie: vX });
  kiem("đúng em thì vào thẳng bài", r.toi.includes("cam15-test1"), r.toi || r.status);
  r = await goi(`${WEB}/vao/${khoa.shareToken}`, { cookie: vX });
  kiem("chặng khoá thì chính em cũng chưa vào", r.status === 200 && r.text.includes(CAU), r.toi || r.status);
  const mo = (cookie: string, token: string, target: string, scope = "test") =>
    goi(`${WEB}/api/practice/attempt/start`, { cookie, gui: { skill: "reading", scope, target, token } });
  r = await mo(vY, de.shareToken, "cam15-test1");
  const { rows: dem } = await pool.query("SELECT count(*)::int n FROM attempts WHERE student_id=$1", [Y]);
  kiem("em khác mở lượt thì 403 và không có lượt nào", r.status === 403 && dem[0].n === 0, [r.status, dem[0].n]);
  r = await mo(vX, khoa.shareToken, "cam15-test2");
  kiem("mở lượt bài chặng khoá thì 403", r.status === 403, r.status);
  r = await mo(vX, de.shareToken, "cam15-test1");
  kiem("đúng em thì mở được lượt", r.status === 200 && !!r.body.attemptId, r.body);
  r = await goi(`${WEB}/kiem-tra-kien-thuc/reading/test/cam15-test1?bai=${de.shareToken}`, { cookie: vY });
  kiem("em khác vào thẳng trang làm bài thì bị đưa về trang link", 
    // Trang đã bắt đầu stream thì Next chuyển hướng bằng mã trong HTML, không phải 307.
    r.toi.includes("/vao/") || /NEXT_REDIRECT;[^"]*\/vao\//.test(r.text), r.toi || r.status);
  r = await goi(`${WEB}/api/practice/reading/${slug}?bai=${rieng.shareToken}`, { cookie: vY });
  kiem("em khác không đọc được đề riêng", r.status === 404, r.status);
  r = await goi(`${WEB}/api/practice/reading/${slug}?bai=${rieng.shareToken}`, { cookie: vX });
  kiem("đúng em đọc được đề riêng", r.status === 200, r.status);
  const essay = "Remote work saves time because people do not commute. ".repeat(12);
  const nop = (cookie: string) =>
    goi(`${WEB}/api/practice/writing/bai-giao`, { cookie, gui: { action: "nop", token: viet.shareToken, essay, elapsedSeconds: 60 } });
  r = await nop(vY);
  kiem("em khác nộp Writing thì 403", r.status === 403, r.status);
  r = await nop(vX);
  kiem("đúng em nộp được Writing", r.status === 200, r.body);
}

async function phanAdmin(db: Db) {
  const { pool } = db;
  const phien = await import("../apps/admin/src/lib/sessionToken.js");
  const ve = (co: string) => `${phien.SESSION_COOKIE}=${phien.createSessionToken(co)}`;
  const coA = ve(A);
  const coB = ve(B);
  const api = `${ADMIN}/api/nguoi-moi`;
  const han = (ngay: number) => new Date(Date.now() + ngay * 86400_000).toISOString();
  const demLoTrinh = async () =>
    (await pool.query(
      `SELECT (SELECT count(*) FROM guide_paths WHERE student_id=$1)::int lt,
              (SELECT count(*) FROM assignments WHERE teacher_id = ANY($2) AND path_id IS NOT NULL)::int bai`,
      [X, [A, B]],
    )).rows[0] as { lt: number; bai: number };
  const gan = async (token: string, em: string) =>
    pool.query("UPDATE diagnostic_attempts SET student_id=$2, zalo='+84912345678', requested_at=now() WHERE token_hash=$1", [sha(token), em]);

  console.log("\n4) Danh sách người mới");
  await gan(await lamTest(db, "sim-lt-x@vidu.test"), X);
  await lamTest(db, "sim-lt-kin@vidu.test", { dongY: false });
  await lamTest(db, "sim-lt-mo@vidu.test", { dongY: true });
  const ds = async (c: string) => (await goi(api, { cookie: c })).body as { nguoi: any[]; chuaYeuCau: any[] };
  const cuaX = async (c: string) => (await ds(c)).nguoi?.find((n) => n.studentId === X);
  kiem("chưa đăng nhập admin thì không đọc được", (await goi(api)).status !== 200);
  kiem("em vừa xin nằm ở Chờ gửi, cô nào cũng thấy", (await cuaX(coA))?.nhom === "cho-gui" && (await cuaX(coB))?.nhom === "cho-gui");
  const chua = (await ds(coA)).chuaYeuCau ?? [];
  const tim = (e: string) => chua.find((c) => c.email === e);
  kiem("người chưa yêu cầu vẫn hiện", !!tim("sim-lt-kin@vidu.test") && !!tim("sim-lt-mo@vidu.test"), chua.length);
  kiem("không đồng ý liên hệ thì không lộ số", tim("sim-lt-kin@vidu.test")?.phone === null, tim("sim-lt-kin@vidu.test"));
  kiem("có đồng ý thì có số", tim("sim-lt-mo@vidu.test")?.phone === "0987654321", tim("sim-lt-mo@vidu.test"));

  console.log("\n5) Gửi lộ trình");
  let r = await goi(`${api}/${X}`, { cookie: coA });
  const may = r.body.chang as ReturnType<typeof chang>[];
  kiem("có lộ trình máy soạn sẵn", r.status === 200 && may?.length > 1 && may[0].steps.length > 0, r.body);
  const bandViet = async (overall: number | null) => {
    await pool.query("UPDATE diagnostic_attempts SET writing=$2 WHERE student_id=$1", [X, JSON.stringify({ kind: "graded", result: { overall } })]);
    return (await goi(`${api}/${X}`, { cookie: coA })).body.writing;
  };
  kiem("đọc đúng band Writing", (await bandViet(5.5)) === 5.5);
  kiem("thiếu band thì để trống, không thành 0", (await bandViet(null)) === null);
  const bai = (target: string, skill = "reading") => ({ skill, target, hanNop: han(14) });
  const gui = (cookie: string, phases: unknown, dsBai: unknown[]) =>
    goi(`${api}/${X}`, { cookie, gui: { message: "Chào em <3", phases, bai: dsBai } });
  r = await gui(coA, may, []);
  kiem("thiếu bài tập thì 400", r.status === 400, r.body);
  r = await gui(coA, [{ ...may[0], id: "la-hoac" }], [bai("cam15-test1")]);
  kiem("chặng lạ thì 400", r.status === 400, r.body);
  r = await gui(coA, [...may].reverse(), [bai("cam15-test1")]);
  kiem("đổi thứ tự chặng thì 400", r.status === 400, r.body);
  r = await gui(coA, may, [bai("hoi-nhanh", "hoi-nhanh")]);
  kiem("câu hỏi nhanh thì 400", r.status === 400, r.body);
  r = await gui(coA, may, [{ skill: "reading", target: "cam15-test1" }]);
  kiem("thiếu hạn nộp thì 400", r.status === 400, r.body);
  r = await gui(coA, may, [bai("cam15-test1"), bai("cam99-test9")]);
  kiem("một đề không có thật thì 404, nói rõ đề nào", r.status === 404 && String(r.body.error).includes("Bài số 2 (cam99-test9)"), r.body);
  kiem("và không để lại gì", JSON.stringify(await demLoTrinh()) === '{"lt":0,"bai":0}', await demLoTrinh());
  const sua = may.map((c, i) => ({
    ...c,
    ...(i === 0 ? { title: "Nền tảng của em", steps: ["<b>a</b>", "  ", "b"] } : {}),
    ...(i === 1 ? { aim: BI_MAT } : {}),
    skills: ["Bịa"],
  }));
  const hai = await Promise.all([1, 2].map(() => gui(coA, sua, [bai("cam15-test1"), bai("cam15-test2")])));
  kiem("hai lần gửi cùng lúc: một được, một 409", hai.map((h) => h.status).sort().join() === "200,409", hai.map((h) => [h.status, h.body]));
  kiem("chỉ một lộ trình và một bộ bài", JSON.stringify(await demLoTrinh()) === '{"lt":1,"bai":2}', await demLoTrinh());
  r = await goi(`${api}/${X}`, { cookie: coA });
  kiem("bước rỗng bị bỏ, chữ giữ nguyên văn", JSON.stringify(r.body.chang?.[0]?.steps) === '["<b>a</b>","b"]', r.body.chang?.[0]);
  kiem("kỹ năng lấy từ bản máy, không nhận từ client", !JSON.stringify(r.body.chang).includes("Bịa"));
  const { rows: ag } = await pool.query("SELECT DISTINCT allow_guest, audience, class_id, phase_id FROM assignments WHERE teacher_id=$1", [A]);
  kiem("bài riêng: không khách, một bạn, không lớp, chặng đầu", ag.length === 1 && !ag[0].allow_guest && ag[0].audience === "one" && ag[0].class_id === null && ag[0].phase_id === may[0].id, ag);
  kiem("em thành Đang học thử, 0/2 bài", (await cuaX(coA))?.nhom === "hoc-thu" && (await cuaX(coA))?.tongBai === 2, await cuaX(coA));

  console.log("\n6) Cô khác, và sửa sau khi gửi");
  const b = await cuaX(coB);
  kiem("cô khác chỉ thấy tên và nhóm", b?.nhom === "hoc-thu" && b?.zalo === null && b?.diem === null && b?.cuaToi === false, b);
  r = await goi(`${api}/${X}`, { cookie: coB });
  kiem("cô khác không đọc được", r.status === 404 && !r.text.includes("Chào em"), r.text.slice(0, 80));
  const patch = (cookie: string, phases: unknown, message = "Sửa rồi") =>
    goi(`${api}/${X}`, { method: "PATCH", cookie, gui: { message, phases } });
  kiem("cô khác không sửa được", (await patch(coB, sua)).status === 404);
  const bai1 = (await goi(`${api}/${X}`, { cookie: coA })).body.bai?.[0];
  const doiHan = (cookie: string) =>
    goi(`${api}/${X}/bai`, { method: "PATCH", cookie, gui: { assignmentId: bai1?.id, hanNop: han(5) } });
  kiem("cô khác không dời hạn được", (await doiHan(coB)).status === 404);
  const themBai = (cookie: string, phaseId: string) =>
    goi(`${api}/${X}/bai`, { cookie, gui: { phaseId, ...bai("cam15-test3") } });
  kiem("cô khác không thêm bài được", (await themBai(coB, may[0].id)).status === 404);
  kiem("cô sửa được chữ", (await patch(coA, sua)).status === 200 && (await goi(`${api}/${X}`, { cookie: coA })).body.message === "Sửa rồi");
  kiem("không bỏ được chặng đang có bài", (await patch(coA, sua.slice(1))).status === 400);
  kiem("lời nhắn quá 1000 ký tự thì 400", (await patch(coA, sua, "a".repeat(1001))).status === 400);
  await pool.query("UPDATE assignments SET closes_at = now() - interval '1 day', is_open = false WHERE id=$1", [bai1?.id]);
  r = await doiHan(coA);
  const { rows: mo } = await pool.query("SELECT is_open AND closes_at > now() AS mo FROM assignments WHERE id=$1", [bai1?.id]);
  kiem("dời hạn thì bài quá hạn mở lại", r.status === 200 && mo[0]?.mo === true, r.body);
  kiem("thêm bài chặng chưa mở thì 400", (await themBai(coA, may[1].id)).status === 400);
  await pool.query("INSERT INTO class_members (class_id, student_id, joined_on) VALUES ($1,$2,CURRENT_DATE)", [LOP, X]);
  r = await themBai(coA, may[1].id);
  kiem("vào lớp rồi thì thêm được bài chặng 2", r.status === 200, r.body);
  kiem("em thành Đã đăng ký", (await cuaX(coA))?.nhom === "da-dang-ky");

  console.log("\n7) Không học");
  await gan(await lamTest(db, "sim-lt-y@vidu.test"), Y);
  const nhomY = async () => (await ds(coA)).nguoi.find((n) => n.studentId === Y)?.nhom;
  const dau = (method: string) => goi(`${api}/${Y}/khong-hoc`, { method, cookie: coA, gui: {} });
  kiem("đánh dấu được", (await dau("PUT")).status === 200 && (await nhomY()) === "khong-hoc", await nhomY());
  kiem("bỏ dấu được", (await dau("DELETE")).status === 200 && (await nhomY()) === "cho-gui", await nhomY());
  await dau("PUT");
  await gan(await lamTest(db, "sim-lt-y@vidu.test"), Y);
  kiem("em xin lại thì dấu tự hết hiệu lực", (await nhomY()) === "cho-gui", await nhomY());
}

async function phanHoc(db: Db) {
  const { pool, taoPhienHocVien } = db;
  console.log("\n8) Góc học viên");
  const ve = (em: string) => `hoc_vien_session=${taoPhienHocVien(em)}`;
  const trang = async (duong: string, em = X) => (await goi(`${HOC}${duong}`, { cookie: ve(em) })).text;

  let html = await trang("/lo-trinh");
  kiem("chưa yêu cầu thì mời làm test", html.includes("/kiem-tra-nen-tang-ielts"));
  const token = await lamTest(db, "sim-lt-x@vidu.test");
  await pool.query("UPDATE diagnostic_attempts SET student_id=$2, zalo='+84912345678', requested_at=now() WHERE token_hash=$1", [sha(token), X]);
  html = await trang("/lo-trinh");
  kiem("đã yêu cầu thì báo cô đang xem", html.includes("Cô đang xem kết quả của bạn"));

  await pool.query(
    `INSERT INTO guide_paths (id, student_id, teacher_id, target, message, phases)
     VALUES ('sim-lt-path',$1,$2,'8.5+','<b>chào em</b>',$3)`,
    [X, A, JSON.stringify([chang("c1", "Chặng một", "lo-c1"), chang("c2", "Chặng hai", BI_MAT)])],
  );
  await db.taoBaiGiao({
    teacherId: A, skill: "reading", scope: "test", target: "cam15-test1", title: "Bài chặng một",
    allowGuest: false, audience: "one", pathId: "sim-lt-path", phaseId: "c1",
  });
  html = await trang("/lo-trinh");
  kiem("có nội dung và bài của chặng 1", html.includes("lo-c1") && html.includes("Bài chặng một"));
  kiem("chặng 2 hiện tên và báo khoá", html.includes("Chặng hai") && html.includes("Mở khi đăng ký học"));
  kiem("HTML lẫn dữ liệu RSC không lộ chặng khoá", !html.includes(BI_MAT));
  kiem("mục tiêu 8.5+ hiện nguyên văn", html.includes("8.5+"));
  kiem("lời nhắn là chữ, không phải HTML", !html.includes("<b>chào em</b>") && html.includes("chào em"));
  const tong = await trang("/");
  kiem("Tổng quan mượn mục tiêu và có bài lộ trình", tong.includes("8.5+") && tong.includes("Lộ trình riêng"));
  await pool.query("UPDATE guide_paths SET target='Chưa xác định' WHERE id='sim-lt-path'");
  html = await trang("/lo-trinh");
  kiem("chưa chọn mục tiêu thì tiêu đề không ghép chữ", !html.includes("IELTS Chưa xác định") && html.includes("Lộ trình của bạn"));
  kiem("và Tổng quan mời đặt mục tiêu", !(await trang("/")).includes("Chưa xác định"));
  kiem("em khác không thấy gì của em này", !(await trang("/lo-trinh", Y)).includes("Chặng một"));
  await pool.query("INSERT INTO class_members (class_id, student_id, joined_on) VALUES ($1,$2,CURRENT_DATE)", [LOP, X]);
  kiem("vào lớp thì đọc được chặng 2", (await trang("/lo-trinh")).includes(BI_MAT));
}

/** Mỗi phần tự dọn, để phần sau không vớ phải dữ liệu của phần trước. */
async function phan(db: Db, chay: (db: Db) => Promise<void>) {
  await don(db);
  await dung(db);
  await chay(db);
}

async function main() {
  const db = await import("@thuong-ielts/db");
  try {
    const chi = process.argv.find((x) => x.startsWith("--chi="))?.slice(6);
    const phanNao: Record<string, (db: Db) => Promise<void>> = { luat: phanLuat, web: phanWeb, admin: phanAdmin, hoc: phanHoc };
    for (const [ten, chay] of Object.entries(phanNao)) if (!chi || chi === ten) await phan(db, chay);
  } finally {
    await don(db);
  }
  console.log(hong ? `\n${hong} mục HỎNG` : "\nĐạt hết.");
  process.exit(hong ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
