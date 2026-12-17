import { danhDauKhongHoc } from "../../../../../lib/guiLoTrinh";
import { teacherHienTai } from "../../../../../lib/phien";
import { traLoi } from "../../../../../lib/traLoi";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(_req: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => danhDauKhongHoc(co, (await params).id, true));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const co = await teacherHienTai();
  return traLoi(async () => danhDauKhongHoc(co, (await params).id, false));
}
