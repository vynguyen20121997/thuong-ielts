import dotenv from "dotenv";
dotenv.config({ path: "apps/web/.env.local" });
dotenv.config({ path: "apps/admin/.env.local" });
dotenv.config({ path: "apps/student/.env.local" });

/*
  Bài giao gắn vào LỚP HỌC — nền của Góc học viên.

  Ba thứ phải đúng, và cả ba đều là lỗi im lặng nếu sai:
  - cô chỉ giao được vào lớp CỦA MÌNH (id lớp do client gửi);
  - em chỉ thấy bài của lớp mình đang học — không thấy lớp khác, rời lớp thì thôi;
  - "đã nộp" đếm đúng lượt nộp của chính em, đi qua route nộp bài thật.

  Cần cả ba dev server: web :2000, admin :2100, student :2200.
*/

const WEB = process.env.CHECK_BASE_URL ?? "http://localhost:2000";
const HOC = process.env.CHECK_STUDENT_URL ?? "http://localhost:2200";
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
  const { pool, baiDuocGiaoCho, nopBaiCuaLop, taoPhienHocVien, taoVe } = await import("@thuong-ielts/db");
  const { encode } = await import("@auth/core/jwt");
  const phien = await import("../apps/admin/src/lib/sessionToken.js");

  const don = async () => {
    for (const em of [EM_X, EM_Y, EM_Z]) {
      await pool.query("DELETE FROM attempts WHERE student_id = $1", [em]);
      await pool.query("DELETE FROM students WHERE id = $1", [em]);
    }
    for (const co of [CO_A, CO_B]) {
      await pool.query("DELETE FROM attempts WHERE guest_key = 'check-gl-khach'");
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
  const trang = async (em: string | null, duong = "/bai-tap") => {
    const r = await fetch(`${HOC}${duong}`, {
      headers: em ? { cookie: `hoc_vien_session=${taoPhienHocVien(em)}` } : {},
      redirect: "manual",
    });
    return { status: r.status, html: await r.text() };
  };
  const tX = await trang(EM_X);
  kiem("em trong lớp thấy bài trên trang, kèm 'Đã nộp'", tX.status === 200 && tX.html.includes("check giao lớp") && tX.html.includes("Đã nộp"), tX.status);
  const tY = await trang(EM_Y);
  kiem("em lớp khác mở trang không thấy bài đó", tY.status === 200 && !tY.html.includes("check giao lớp"), tY.status);
  const khach = await trang(null);
  kiem("chưa đăng nhập thì bị đẩy sang đăng nhập", khach.status >= 300 && khach.status < 400, khach.status);

  console.log("\n5b) Cô xem ai chưa nộp");
  const { tyLeNop } = await import("../packages/db/src/tyLeNop");
  const xemLop = async () => (await nopBaiCuaLop(CO_A, LOP_A1)).find((b) => b.id === bai.body.id);
  const b1 = await xemLop();
  kiem("chỉ có em đang học, em đã rời lớp không bị nêu tên", b1?.hocVien.map((h) => h.studentId).join() === EM_X, b1?.hocVien);
  kiem("em đã nộp hiện là đã nộp", b1?.hocVien[0]?.daNop === true, b1?.hocVien);
  kiem("cô khác không đọc được lớp này", (await nopBaiCuaLop(CO_B, LOP_A1)).length === 0);

  await pool.query("INSERT INTO class_members (class_id, student_id, joined_on) VALUES ($1,$2, CURRENT_DATE + 1)", [LOP_A1, EM_Y]);
  kiem("em vào lớp sau ngày giao không bị tính thiếu", (await xemLop())?.hocVien.length === 1);
  await pool.query("UPDATE class_members SET joined_on = CURRENT_DATE - 1 WHERE class_id = $1 AND student_id = $2", [LOP_A1, EM_Y]);
  kiem("em trong lớp chưa nộp thì bị nêu tên", (await xemLop())?.hocVien.find((h) => h.studentId === EM_Y)?.daNop === false);

  await pool.query(
    `INSERT INTO attempts (id, skill, scope, target, title, guest_name, guest_key, assignment_id, total, correct, status)
     VALUES (gen_random_uuid()::text,'reading','test','cam15-test1','check khách','Khách Ảo','check-gl-khach',$1,40,0,'submitted')`,
    [bai.body.id],
  );
  const b2 = await xemLop();
  kiem("bài nộp bằng tên khách được báo riêng", b2?.soKhachNop === 1 && b2.hocVien.length === 2, b2);

  // Bài còn mở thì chưa phải nợ; đóng rồi mới là thiếu. Cô và em phải ra cùng một số.
  const cuaY = async () => {
    const co = (await nopBaiCuaLop(CO_A, LOP_A1)).flatMap((b) =>
      b.hocVien.filter((h) => h.studentId === EM_Y).map((h) => ({ daNop: h.daNop, conMo: b.conMo })),
    );
    return { co: tyLeNop(co), em: tyLeNop(await baiDuocGiaoCho(EM_Y)) };
  };
  const luMo = await cuaY();
  kiem("bài còn mở chưa tính là thiếu", luMo.co.tong === 0, luMo);
  await pool.query("UPDATE assignments SET is_open = false WHERE id = $1", [bai.body.id]);
  const luDong = await cuaY();
  kiem("đóng rồi mà chưa nộp là thiếu", luDong.co.tong === 1 && luDong.co.daNop === 0, luDong);
  kiem("cô và em thấy cùng tỷ lệ", JSON.stringify(luDong.co) === JSON.stringify(luDong.em), luDong);

  const trangLop = (co: string) =>
    fetch(`${ADMIN}/hoc-vien/${LOP_A1}`, { headers: { cookie: `${phien.SESSION_COOKIE}=${phien.createSessionToken(co)}` } });
  const tCo = await trangLop(CO_A);
  kiem("trang lớp có tab Nộp bài", tCo.status === 200 && (await tCo.text()).includes("Nộp bài"), tCo.status);
  const tKhac = await (await trangLop(CO_B)).text();
  kiem("cô khác mở trang lớp không thấy bài giao", !tKhac.includes("check giao lớp"));
  await pool.query("DELETE FROM class_members WHERE class_id = $1 AND student_id = $2", [LOP_A1, EM_Y]);

  console.log("\n6) Dạng câu hay sai");
  const { rows: cau } = await pool.query(
    `SELECT x->>'id' AS id FROM reading_tests t, jsonb_array_elements(t.questions) x WHERE t.slug LIKE 'cam15-test1-%'`,
  );
  const themLuot = (em: string, dung: boolean, phut: number, baiGiao: string | null) =>
    pool.query(
      `INSERT INTO attempts (id, skill, scope, target, title, student_id, assignment_id, submitted_at, total, correct, results, status)
       VALUES (gen_random_uuid()::text,'reading','test','cam15-test1','check dạng câu',$1,$2, now() + make_interval(mins => $3::int),$4,$5,$6::jsonb,'submitted')`,
      [em, baiGiao, phut, cau.length, dung ? cau.length : 0, JSON.stringify(cau.map((c, i) => ({ q: c.id, n: i + 1, ok: dung })))],
    );
  // Bỏ chú thích React chèn giữa các đoạn chữ để dò được "0/13 câu" liền mạch.
  const chu = (html: string) => html.replace(/<!--.*?-->/g, "");

  await themLuot(EM_Y, false, -20, null);
  await themLuot(EM_Y, true, -10, null);
  const dangY = chu((await trang(EM_Y, "/ket-qua")).html);
  kiem("lần đầu sai hết thì hiện dạng câu 0%", /\b0\/\d+ câu · 0%/.test(dangY));
  kiem("lần làm lại đúng hết KHÔNG được tính", !dangY.includes("· 100%") && !/ câu · [1-9]\d?%/.test(dangY));

  const { rows: che } = await pool.query(
    `INSERT INTO assignments (id, teacher_id, skill, scope, target, title, share_token, show_score, show_answers)
     VALUES (gen_random_uuid()::text,$1,'reading','test','cam15-test1','check che',md5(random()::text),'khi_co_mo','ngay') RETURNING id`,
    [CO_A],
  );
  await themLuot(EM_Z, false, -5, che[0].id);
  const tZ = chu((await trang(EM_Z, "/ket-qua")).html);
  kiem("buổi cô đang che điểm thì chưa lộ dạng câu nào", tZ.includes("Chưa đủ dữ liệu") && !/câu · \d+%/.test(tZ));
  await pool.query("UPDATE assignments SET results_opened_at = now() WHERE id = $1", [che[0].id]);
  const tZmo = chu((await trang(EM_Z, "/ket-qua")).html);
  kiem("cô mở kết quả thì thống kê hiện ra", /\b0\/\d+ câu · 0%/.test(tZmo));

  console.log("\n7) Đăng nhập từ web sang app học viên");
  const di = (url: string, cookie = "") => fetch(url, { headers: { cookie }, redirect: "manual" });
  const toi = (r: Response) => r.headers.get("location") ?? "";
  const cookieDat = (r: Response, ten: string) =>
    r.headers.getSetCookie().find((c) => c.startsWith(`${ten}=`) && !c.startsWith(`${ten}=;`))?.split(";")[0];

  const moLuot = await di(`${HOC}/api/dang-nhap?next=%2Fket-qua`);
  const ckState = cookieDat(moLuot, "hoc_vien_state") ?? "";
  kiem("chưa đăng nhập ở web thì web đòi đăng nhập", toi(await di(toi(moLuot))).startsWith("/dang-nhap?next="), toi(moLuot));
  const diVe = toi(await di(toi(moLuot), veEm));
  kiem("đã đăng nhập ở web thì được trao vé về đúng app", diVe.startsWith(`${HOC}/api/vao?ve=`), diVe.slice(0, 60));
  const vao = await di(diVe, ckState);
  const ckPhien = cookieDat(vao, "hoc_vien_session") ?? "";
  kiem("đổi vé xong quay lại đúng trang định vào", !!ckPhien && toi(vao) === "/ket-qua", toi(vao));
  const trangVao = await di(`${HOC}/`, ckPhien);
  kiem("phiên mới đúng là em đó", trangVao.status === 200 && (await trangVao.text()).includes(EM_X), trangVao.status);

  const khongPhien = (r: Response) => !cookieDat(r, "hoc_vien_session");
  kiem("vé dùng ở trình duyệt khác (không có state) bị từ chối", khongPhien(await di(diVe)));
  const luotKhac = cookieDat(await di(`${HOC}/api/dang-nhap`), "hoc_vien_state") ?? "";
  kiem("vé của lượt khác bị từ chối", khongPhien(await di(diVe, luotKhac)));
  const st = ckState.split("=")[1].split(".")[0];
  kiem("vé không đóng vai phiên được", (await di(`${HOC}/`, `hoc_vien_session=${taoVe(EM_X, st)}`)).status !== 200);
  const [than, mac] = taoPhienHocVien(EM_X).split(".");
  const gia = Buffer.from(Buffer.from(than, "base64url").toString().replace(EM_X, EM_Y)).toString("base64url");
  kiem("sửa id trong phiên thì chữ ký hỏng", (await di(`${HOC}/`, `hoc_vien_session=${gia}.${mac}`)).status !== 200);
  const gioThat = Date.now;
  Date.now = () => gioThat() - 5 * 60_000;
  const veCu = taoVe(EM_X, st);
  Date.now = gioThat;
  kiem("vé quá 60 giây bị từ chối", khongPhien(await di(`${HOC}/api/vao?ve=${veCu}`, ckState)));
  const rangoai = await di(`${HOC}/api/dang-nhap?next=${encodeURIComponent("//evil.com")}`);
  kiem("next trỏ ra ngoài bị bỏ", !(cookieDat(rangoai, "hoc_vien_state") ?? "").includes("evil"));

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
