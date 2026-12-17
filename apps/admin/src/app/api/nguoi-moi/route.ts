import { NextResponse } from "next/server";

import { danhSachNguoiMoi } from "../../../lib/nguoiMoi";
import { teacherHienTai } from "../../../lib/phien";

export async function GET() {
  return NextResponse.json(await danhSachNguoiMoi(await teacherHienTai()));
}
