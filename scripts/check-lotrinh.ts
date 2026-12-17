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

  `--luat` chỉ chạy phần luật (không cần server).
  Đủ bộ thì cần cả ba dev server: web :2000, admin :2100, student :2200.
*/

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

async function main() {
  const db = await import("@thuong-ielts/db");
  try {
    await don(db);
    await dung(db);
    await phanLuat(db);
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
