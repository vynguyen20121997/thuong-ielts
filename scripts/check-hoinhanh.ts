import dotenv from "dotenv";
dotenv.config({ path: "apps/web/.env.local" });
dotenv.config({ path: "apps/admin/.env.local" });

/*
  Câu hỏi nhanh — cô hỏi miệng, học sinh điền ô.

  Đi đúng đường thật qua HTTP: cô tạo buổi và đẩy câu ở admin, khách gõ tên rồi
  đọc câu và nộp ở web. Các chốt phải giữ:

  - Đáp án đúng KHÔNG đi ra trình duyệt học sinh, kể cả sau khi nộp.
  - Mỗi em một bài mỗi câu; nộp lại không ghi đè.
  - Câu đã khoá không nhận bài tự bấm; chỉ nhận bài TỰ NỘP trong ân hạn.
  - Cô khác không đọc được bảng, không đẩy/khoá được câu.
  - Khách của link khác không vào được buổi này.
  - Kết thúc buổi thì không nộp tay được nữa.

  Cần cả hai dev server: web :2000 và admin :2100.
*/

const WEB = process.env.CHECK_BASE_URL ?? "http://localhost:2000";
const ADMIN = process.env.CHECK_ADMIN_URL ?? "http://localhost:2100";
const CO = "sim-hn-co-chu";
const CO_KHAC = "sim-hn-co-khac";

let hong = 0;
function kiem(ten: string, dat: boolean, thuc?: unknown) {
  if (dat) return console.log(`  ok   ${ten}`);
  hong += 1;
  console.error(`  HỎNG ${ten}${thuc === undefined ? "" : `: nhận ${JSON.stringify(thuc).slice(0, 240)}`}`);
}

async function main() {
  const { pool } = await import("@thuong-ielts/db");
  const phien = await import("../apps/admin/src/lib/sessionToken.js");

  const don = async () => {
    for (const co of [CO, CO_KHAC]) {
      await pool.query("DELETE FROM assignments WHERE teacher_id = $1", [co]);
      await pool.query("DELETE FROM teachers WHERE id = $1", [co]);
    }
  };
  await don();
  for (const co of [CO, CO_KHAC])
    await pool.query(`INSERT INTO teachers (id, username, password_hash, name) VALUES ($1,$1,'x','Cô ảo')`, [co]);

  const ve = (co: string) => `${phien.SESSION_COOKIE}=${phien.createSessionToken(co)}`;
  const json = (body: unknown) => ({
    method: "POST",
    headers: { "Content-Type": "application/json" } as Record<string, string>,
    body: JSON.stringify(body),
  });
  const admin = async (co: string, duong: string, body?: unknown) => {
    const init = body === undefined ? { headers: {} as Record<string, string> } : json(body);
    init.headers.cookie = ve(co);
    const res = await fetch(`${ADMIN}${duong}`, init);
    return { status: res.status, data: (await res.json().catch(() => null)) as any };
  };
  const taoBuoi = async (label: string) => {
    const r = await admin(CO, "/api/bai-giao", { skill: "hoi-nhanh", label, allowGuest: true, showAnswers: "ngay" });
    return r.data as { id: string; token: string };
  };
  /** Khách gõ tên ở link `token`, trả về cookie khách. */
  const vaoBangTen = async (token: string, ten: string) => {
    const res = await fetch(`${WEB}/api/vao-bang-ten`, json({ token, ten }));
    const c = res.headers.getSetCookie().find((x) => x.startsWith("khach="));
    return c ? c.split(";")[0] : "";
  };
  const hs = async (cookie: string, token: string, body?: unknown) => {
    const init = body === undefined ? { headers: {} as Record<string, string> } : json(body);
    init.headers.cookie = cookie;
    const res = await fetch(`${WEB}/api/hoi-nhanh/${token}`, init);
    const text = await res.text();
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      /* không phải JSON */
    }
    return { status: res.status, text, data };
  };

  console.log("\n1) Cô tạo buổi, khách vào bằng tên");
  const buoi = await taoBuoi("check hỏi nhanh");
  kiem("tạo được buổi hỏi nhanh", !!buoi?.token, buoi);
  const em = await vaoBangTen(buoi.token, "Em Một");
  const em2 = await vaoBangTen(buoi.token, "Em Hai");
  kiem("khách gõ tên nhận được cookie", !!em && !!em2);
  const truoc = await hs(em, buoi.token);
  kiem("chưa có câu nào thì cau = null", truoc.status === 200 && truoc.data?.cau === null, truoc.data);

  console.log("\n2) Đẩy câu, nộp, chấm — đáp án không ra trình duyệt");
  const c1 = await admin(CO, `/api/hoi-nhanh/${buoi.id}`, {
    action: "tiep",
    slots: 2,
    dapAn: ["smog / pollution", ""],
  });
  kiem("cô đẩy được câu 1", c1.status === 200 && c1.data?.cau?.seq === 1, c1.data);
  const q1 = c1.data.cau.id as string;

  const thay = await hs(em, buoi.token);
  kiem("học sinh thấy câu 1, đúng 2 ô", thay.data?.cau?.id === q1 && thay.data?.cau?.slots === 2, thay.data);
  kiem("phản hồi KHÔNG mang đáp án đúng (trước khi nộp)", !/pollution|smog/i.test(thay.text), thay.text);

  const nop = await hs(em, buoi.token, { questionId: q1, answers: ["Smog", "car"], auto: false });
  kiem("nộp được", nop.status === 200, nop.data);
  const nopLai = await hs(em, buoi.token, { questionId: q1, answers: ["sai", "sai"], auto: false });
  const sau = await hs(em, buoi.token);
  kiem(
    "nộp lại không ghi đè bài đầu",
    nopLai.status === 200 && JSON.stringify(sau.data?.daNop) === JSON.stringify(["Smog", "car"]),
    sau.data,
  );
  kiem("chấm không phân biệt hoa thường; ô không đáp án thì không chấm", JSON.stringify(sau.data?.ketQua) === "[true,null]", sau.data);
  kiem(
    "sau khi nộp vẫn KHÔNG có đáp án đúng trong phản hồi",
    !/pollution/i.test(sau.text) && !("dapAn" in (sau.data?.cau ?? {})),
    sau.text,
  );

  console.log("\n3) Cô khác không đụng được buổi này");
  const bangKhac = await admin(CO_KHAC, `/api/hoi-nhanh/${buoi.id}`);
  kiem("cô khác đọc bảng: 404", bangKhac.status === 404, bangKhac);
  const dayKhac = await admin(CO_KHAC, `/api/hoi-nhanh/${buoi.id}`, { action: "tiep", slots: 1 });
  kiem("cô khác đẩy câu: bị từ chối", dayKhac.status === 409, dayKhac);
  await admin(CO_KHAC, `/api/hoi-nhanh/${buoi.id}`, { action: "khoa" });
  const vanMo = await hs(em2, buoi.token);
  kiem("cô khác bấm khoá: câu vẫn mở", vanMo.data?.cau?.id === q1 && vanMo.data?.cau?.locked === false, vanMo.data);

  console.log("\n4) Khoá câu: chỉ nhận bài tự nộp trong ân hạn");
  const c2 = await admin(CO, `/api/hoi-nhanh/${buoi.id}`, { action: "tiep", slots: 1, dapAn: ["greenhouse"] });
  const q2 = c2.data?.cau?.id as string;
  kiem("đẩy câu 2 thì câu 1 bị khoá", c2.status === 200 && c2.data?.cau?.seq === 2, c2.data);
  const tayMuon = await hs(em2, buoi.token, { questionId: q1, answers: ["x", "y"], auto: false });
  kiem("nộp TAY vào câu đã khoá: 409", tayMuon.status === 409, tayMuon);
  const tuNop = await hs(em2, buoi.token, { questionId: q1, answers: ["pollution", ""], auto: true });
  kiem("TỰ NỘP ngay sau khi khoá: nhận", tuNop.status === 200, tuNop);

  await admin(CO, `/api/hoi-nhanh/${buoi.id}`, { action: "khoa" });
  const sauKhoa = await hs(em, buoi.token, { questionId: q2, answers: ["greenhouse"], auto: false });
  kiem("bấm Khoá rồi thì nộp tay câu 2: 409", sauKhoa.status === 409, sauKhoa);

  const bang = await admin(CO, `/api/hoi-nhanh/${buoi.id}`);
  const bangC1 = (bang.data?.cau ?? []).find((c: any) => c.id === q1);
  kiem("bảng của cô: câu 1 có đúng 2 bài", bangC1?.traLoi?.length === 2, bangC1);
  const tuNopTrongBang = bangC1?.traLoi?.find((t: any) => t.name === "Em Hai");
  kiem(
    "bảng của cô: bài tự nộp mang cờ auto và được chấm",
    tuNopTrongBang?.auto === true && tuNopTrongBang?.dung?.[0] === true,
    tuNopTrongBang,
  );

  console.log("\n5) Khách của link khác không vào được");
  const buoiKhac = await taoBuoi("check hỏi nhanh 2");
  const emKhac = await vaoBangTen(buoiKhac.token, "Em Lạc");
  const lac = await hs(emKhac, buoi.token);
  kiem("cookie khách của buổi khác: 401", lac.status === 401, lac.data);

  console.log("\n6) Kết thúc buổi");
  const c3 = await admin(CO, `/api/hoi-nhanh/${buoi.id}`, { action: "tiep", slots: 1 });
  const q3 = c3.data?.cau?.id as string;
  await fetch(`${ADMIN}/api/bai-giao/${buoi.id}`, { method: "DELETE", headers: { cookie: ve(CO) } });
  const ket = await hs(em, buoi.token);
  kiem("học sinh thấy buổi đã kết thúc", ket.data?.ketThuc === true && ket.data?.cau?.locked === true, ket.data);
  const tayKet = await hs(em, buoi.token, { questionId: q3, answers: ["muộn"], auto: false });
  kiem("kết thúc rồi thì nộp tay: 409", tayKet.status === 409, tayKet);
  const dayKet = await admin(CO, `/api/hoi-nhanh/${buoi.id}`, { action: "tiep", slots: 1 });
  kiem("kết thúc rồi thì không đẩy câu được nữa", dayKet.status === 409, dayKet);

  await don();
  await pool.end();
  if (hong) {
    console.error(`\n${hong} chốt HỎNG.`);
    process.exit(1);
  }
  console.log("\nCâu hỏi nhanh: đáp án kín, một bài mỗi câu, khoá là khoá, cô nào lo buổi nấy.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
