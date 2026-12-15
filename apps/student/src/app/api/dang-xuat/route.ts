import { cookies } from "next/headers";

import { COOKIE_PHIEN } from "../../../lib/phien";

/** POST chứ không GET: một thẻ ảnh ở trang khác cũng gọi được GET. */
export async function POST() {
  (await cookies()).delete(COOKIE_PHIEN);
  // 303 để trình duyệt đổi sang GET. `redirect()` ở route trả 307, giữ nguyên
  // POST, nên tải lại trang là bị hỏi "gửi lại biểu mẫu?".
  return new Response(null, { status: 303, headers: { Location: "/dang-nhap" } });
}
