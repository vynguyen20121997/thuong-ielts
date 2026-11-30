import { NextResponse } from "next/server";
import {
  cauMoiNhat,
  chamChoHocSinh,
  conMo,
  nopTraLoi,
  timBaiGiaoTheoToken,
  traLoiCua,
  type BaiGiao,
} from "@thuong-ielts/db";

import { currentStudent } from "../../../../features/account/server/guard";
import { khachHienTai } from "../../../../features/account/server/khach";

/**
 * Câu hỏi nhanh, phía học sinh.
 *
 * GET  — câu mới nhất của buổi + bài em ấy đã nộp cho câu đó. Trang hỏi lại
 *        mỗi 2 giây để biết cô vừa đẩy câu mới hay khoá câu.
 * POST — { questionId, answers, auto } nộp bài cho một câu.
 *
 * KHÔNG BAO GIỜ trả đáp án đúng. Sau khi nộp, nếu cô cho xem, chỉ trả cờ
 * đúng/sai từng ô (`ketQua`) — biết đúng/sai ô của chính mình thì không suy
 * ra được gì cho bạn bên cạnh, còn đáp án thì có.
 */
export const dynamic = "force-dynamic";
const RIENG_TU = { "Cache-Control": "private, no-store", Vary: "Cookie" };

/** Ai đang làm: tài khoản, hoặc khách của ĐÚNG link này. */
async function aiDangLam(token: string): Promise<{ who: string; name: string } | null> {
  const student = await currentStudent();
  if (student) return { who: `s:${student.id}`, name: student.name ?? "Học viên" };
  // Nhận cả khách của buổi vừa kết thúc: em ấy đang gõ dở thì vẫn phải tự nộp được.
  const khach = await khachHienTai({ choNopBaiDangDo: true });
  return khach && khach.token === token ? { who: `g:${khach.key}`, name: khach.ten } : null;
}

async function baiHoiNhanh(token: string): Promise<BaiGiao | null> {
  const bai = await timBaiGiaoTheoToken(token);
  return bai && bai.skill === "hoi-nhanh" ? bai : null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const bai = await baiHoiNhanh(token);
  if (!bai) return NextResponse.json({ error: "Không tìm thấy buổi hỏi." }, { status: 404 });
  const ai = await aiDangLam(token);
  if (!ai) return NextResponse.json({ error: "Chưa vào buổi hỏi." }, { status: 401 });

  const ketThuc = !conMo(bai);
  const cau = await cauMoiNhat(bai.id);
  if (!cau) return NextResponse.json({ ketThuc, cau: null }, { headers: RIENG_TU });

  const daNop = await traLoiCua(cau.id, ai.who);
  const khoa = cau.locked || ketThuc;
  // "Chờ cô mở" ở câu hỏi nhanh nghĩa là chờ cô khoá câu — lúc cô chữa chung.
  const choXem = bai.showAnswers === "ngay" || (bai.showAnswers === "khi_co_mo" && khoa);
  const ketQua = daNop && choXem ? await chamChoHocSinh(cau.id, daNop.answers) : null;

  return NextResponse.json(
    {
      ketThuc,
      cau: { id: cau.id, seq: cau.seq, slots: cau.slots, locked: khoa },
      daNop: daNop?.answers ?? null,
      ketQua: ketQua?.some((k) => k !== null) ? ketQua : null,
    },
    { headers: RIENG_TU },
  );
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const bai = await baiHoiNhanh(token);
  if (!bai) return NextResponse.json({ error: "Không tìm thấy buổi hỏi." }, { status: 404 });
  const ai = await aiDangLam(token);
  if (!ai) return NextResponse.json({ error: "Chưa vào buổi hỏi." }, { status: 401 });

  let body: { questionId?: unknown; answers?: unknown; auto?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  const auto = body.auto === true;
  // Buổi đã kết thúc thì chỉ nhận bài TỰ nộp (em đang gõ dở lúc cô bấm kết thúc).
  if (!conMo(bai) && !auto) {
    return NextResponse.json({ error: "Buổi hỏi đã kết thúc." }, { status: 409 });
  }

  const nhan = await nopTraLoi({
    assignmentId: bai.id,
    questionId: String(body.questionId ?? ""),
    who: ai.who,
    name: ai.name,
    answers: body.answers,
    auto,
  });
  if (!nhan) return NextResponse.json({ error: "Câu này cô đã khoá." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
