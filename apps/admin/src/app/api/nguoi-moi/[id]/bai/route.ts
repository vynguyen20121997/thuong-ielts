import { doiHanBai, themBaiLoTrinh } from "../../../../../lib/guiLoTrinh";
import { teacherHienTai } from "../../../../../lib/phien";
import { docBody, traLoi } from "../../../../../lib/traLoi";

type Ctx = { params: Promise<{ id: string }> };

/** Thêm bài vào một chặng đang mở. Đóng bài thì dùng `DELETE /api/bai-giao/[id]` sẵn có. */
export async function POST(request: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => themBaiLoTrinh(co, (await params).id, await docBody(request)));
}

/** Dời hạn nộp. */
export async function PATCH(request: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => doiHanBai(co, (await params).id, await docBody(request)));
}
