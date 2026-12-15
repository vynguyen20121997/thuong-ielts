import dotenv from "dotenv";
dotenv.config({ path: "apps/web/.env.local" });
dotenv.config({ path: "apps/admin/.env.local" });

/*
  Bài giao gắn vào LỚP HỌC — nền của Góc học viên.

  Ba thứ phải đúng, và cả ba đều là lỗi im lặng nếu sai:
  - cô chỉ giao được vào lớp CỦA MÌNH (id lớp do client gửi);
  - em chỉ thấy bài của lớp mình đang học — không thấy lớp khác, rời lớp thì thôi;
  - "đã nộp" đếm đúng lượt nộp của chính em, đi qua route nộp bài thật.

  Cần cả hai dev server: web :2000 và admin :2100.
*/

const WEB = process.env.CHECK_BASE_URL ?? "http://localhost:2000";
const ADMIN = process.env.CHECK_ADMIN_URL ?? "http://localhost:2100";
const CO_A = "sim-gl-co-a";
const CO_B = "sim-gl-co-b";
const EM_X = "sim-gl-em-x"; // lớp A1
const EM_Y = "sim-gl-em-y"; // lớp A2 — cùng cô, khác lớp
const EM_Z = "sim-gl-em-z"; // từng ở A1, đã rời
const LOP_A1 = "sim-gl-lop-a1";
const LOP_A2 = "sim-gl-lop-a2";
const LOP_B = "sim-gl-lop-b";

let hong = 0;
function kiem(ten: string, dat: boolean, thuc?: unknown) {
  if (dat) return console.log(`  ok   ${ten}`);
  hong += 1;
  console.error(`  HỎNG ${ten}${thuc === undefined ? "" : `: nhận ${JSON.stringify(thuc).slice(0, 200)}`}`);
}

async function main() {
  const { pool, baiDuocGiaoCho } = await import("@thuong-ielts/db");
  const { encode } = await import("@auth/core/jwt");
  const phien = await import("../apps/admin/src/lib/sessionToken.js");

  const don = async () => {
    for (const em of [EM_X, EM_Y, EM_Z]) {
      await pool.query("DELETE FROM attempts WHERE student_id = $1", [em]);
      await pool.query("DELETE FROM students WHERE id = $1", [em]);
    }
    for (const co of [CO_A, CO_B]) {
      await pool.query("DELETE FROM assignments WHERE teacher_id = $1", [co]);
      await pool.query("DELETE FROM classes WHERE teacher_id = $1", [co]);
      await pool.query("DELETE FROM teachers WHERE id = $1", [co]);
    }
  };
  await don();

  for (const co of [CO_A, CO_B])
    await pool.query(`INSERT INTO teachers (id, username, password_hash, name) VALUES ($1,$1,'x','Cô ảo')`, [co]);
  for (const [id, co] of [[LOP_A1, CO_A], [LOP_A2, CO_A], [LOP_B, CO_B]])
    await pool.query("INSERT INTO classes (id, teacher_id, name) VALUES ($1,$2,$1)", [id, co]);
  for (const em of [EM_X, EM_Y, EM_Z]) {
    await pool.query("INSERT INTO students (id, name, email) VALUES ($1,$1,$2)", [em, `${em}@vidu.test`]);
    await pool.query(
      `INSERT INTO student_profiles (student_id, age, occupation, target_band, completed_at)
       VALUES ($1, 17, 'student', 6.5, now()) ON CONFLICT (student_id) DO UPDATE SET completed_at = now()`,
      [em],
    );
  }
  // Ngày vào lớp lùi về hôm qua để bài giao hôm nay chắc chắn tính.
  await pool.query(
    `INSERT INTO class_members (class_id, student_id, joined_on) VALUES
       ($1,$3, CURRENT_DATE - 1), ($2,$4, CURRENT_DATE - 1), ($1,$5, CURRENT_DATE - 1)`,
    [LOP_A1, LOP_A2, EM_X, EM_Y, EM_Z],
  );
  await pool.query("UPDATE class_members SET left_on = CURRENT_DATE WHERE student_id = $1", [EM_Z]);

  const veCo = `${phien.SESSION_COOKIE}=${phien.createSessionToken(CO_A)}`;
  const giao = async (them: Record<string, unknown>) => {
    const res = await fetch(`${ADMIN}/api/bai-giao`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: veCo },
      body: JSON.stringify({ skill: "reading", target: "cam15-test1", ...them }),
    });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as { id?: string; token?: string } };
  };
  const ngayMai = new Date(Date.now() + 24 * 3600 * 1000);

  console.log("1) Cô giao vào lớp");
  const bai = await giao({ classId: LOP_A1, hanNop: ngayMai.toISOString(), label: "check giao lớp" });
  kiem("giao được vào lớp của mình", bai.status === 200, bai);
  const { rows: dong } = await pool.query("SELECT class_id, closes_at FROM assignments WHERE id = $1", [bai.body.id]);
  kiem("bài giao mang đúng lớp", dong[0]?.class_id === LOP_A1, dong[0]);
  kiem(
    "hạn nộp thành giờ đóng link (lệch dưới 1 giây)",
    Math.abs(new Date(dong[0]?.closes_at).getTime() - ngayMai.getTime()) < 1000,
    dong[0]?.closes_at,
  );

  console.log("\n2) Những gì cô KHÔNG giao được");
  const vaoLopNguoiKhac = await giao({ classId: LOP_B, hanNop: ngayMai.toISOString() });
  kiem("không giao được vào lớp của cô khác", vaoLopNguoiKhac.status === 404, vaoLopNguoiKhac);
  const hanQuaKhu = await giao({ classId: LOP_A1, hanNop: new Date(Date.now() - 3600 * 1000).toISOString() });
  kiem("hạn nộp ở quá khứ bị từ chối", hanQuaKhu.status === 400, hanQuaKhu);
  const { rows: soBai } = await pool.query("SELECT count(*)::int n FROM assignments WHERE teacher_id = $1", [CO_A]);
  kiem("hai lần bị từ chối không để lại bài giao nào", soBai[0].n === 1, soBai[0].n);

  console.log("\n3) Ai thấy bài");
  const cuaX = await baiDuocGiaoCho(EM_X);
  kiem("em trong lớp thấy bài, chưa nộp, còn mở", cuaX.length === 1 && !cuaX[0].daNop && cuaX[0].conMo, cuaX);
  kiem("em lớp khác của cùng cô không thấy", (await baiDuocGiaoCho(EM_Y)).length === 0);
  kiem("em đã rời lớp không thấy", (await baiDuocGiaoCho(EM_Z)).length === 0);

  console.log("\n4) Nộp qua route thật thì thành 'đã nộp'");
  const veEm = `authjs.session-token=${await encode({
    token: { sub: EM_X, studentId: EM_X, name: EM_X },
    secret: process.env.AUTH_SECRET!,
    salt: "authjs.session-token",
    maxAge: 3600,
  })}`;
  const mo = await fetch(`${WEB}/api/practice/attempt/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: veEm },
    body: JSON.stringify({ skill: "reading", scope: "test", target: "cam15-test1", token: bai.body.token }),
  });
  const { attemptId } = (await mo.json()) as { attemptId?: string };
  const nop = await fetch(`${WEB}/api/practice/reading/test/cam15-test1/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: veEm },
    body: JSON.stringify({ answers: {}, elapsedSeconds: 60, attemptId }),
  });
  kiem("mở lượt và nộp được", mo.ok && nop.ok, { mo: mo.status, nop: nop.status });
  const sauNop = await baiDuocGiaoCho(EM_X);
  kiem("bài chuyển sang đã nộp", sauNop[0]?.daNop === true, sauNop);

  console.log("\n5) Trang Góc học viên");
  const trang = async (ve: string) => {
    const r = await fetch(`${WEB}/goc-hoc-vien`, { headers: { cookie: ve }, redirect: "manual" });
    return { status: r.status, html: await r.text() };
  };
  const veY = `authjs.session-token=${await encode({
    token: { sub: EM_Y, studentId: EM_Y, name: EM_Y },
    secret: process.env.AUTH_SECRET!,
    salt: "authjs.session-token",
    maxAge: 3600,
  })}`;
  const tX = await trang(veEm);
  kiem("em trong lớp thấy bài trên trang, kèm 'Đã nộp'", tX.status === 200 && tX.html.includes("check giao lớp") && tX.html.includes("Đã nộp"), tX.status);
  const tY = await trang(veY);
  kiem("em lớp khác mở trang không thấy bài đó", tY.status === 200 && !tY.html.includes("check giao lớp"), tY.status);
  const khach = await trang("");
  kiem("chưa đăng nhập thì bị đẩy sang đăng nhập", khach.status >= 300 && khach.status < 400, khach.status);

  await don();
  console.log("");
  if (hong) {
    console.error(`${hong} mục HỎNG.`);
    process.exit(1);
  }
  console.log("Bài giao vào đúng lớp, đúng người thấy, nộp thì được đếm.");
  process.exit(0);
}

void main();
