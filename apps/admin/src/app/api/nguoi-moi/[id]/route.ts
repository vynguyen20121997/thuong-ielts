import { NextResponse } from "next/server";

import { guiLoTrinh, suaLoTrinh } from "../../../../lib/guiLoTrinh";
import { docNguoiMoi } from "../../../../lib/nguoiMoi";
import { teacherHienTai } from "../../../../lib/phien";
import { docBody, traLoi } from "../../../../lib/traLoi";

type Ctx = { params: Promise<{ id: string }> };

/** `id` là học sinh, không phải lộ trình: trước khi gửi thì chưa có lộ trình nào. */
export async function GET(_req: Request, { params }: Ctx) {
  const ct = await docNguoiMoi(await teacherHienTai(), (await params).id);
  return ct ? NextResponse.json(ct) : NextResponse.json({ error: "Không tìm thấy em này." }, { status: 404 });
}

export async function POST(request: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => guiLoTrinh(co, (await params).id, await docBody(request)));
}

export async function PATCH(request: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => suaLoTrinh(co, (await params).id, await docBody(request)));
}
