import type { BaiCuaLop } from "@thuong-ielts/db";
import { tyLeNop } from "@thuong-ielts/db/src/tyLeNop";
import Link from "next/link";

const KY_NANG = { reading: "Reading", listening: "Listening", writing: "Writing", "hoi-nhanh": "Hỏi nhanh" };

const gio = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));

/**
 * Ai chưa nộp bài nào, và từng em nộp được bao nhiêu.
 *
 * Hai bảng vì cô hỏi hai câu khác nhau: "bài hôm qua còn thiếu ai" (để nhắc
 * trong nhóm lớp) và "em này có hay bỏ bài không" (để nói chuyện với em).
 */
export default function NopBai({ bai }: { bai: BaiCuaLop[] }) {
  if (bai.length === 0) {
    return (
      <p className="rounded-2xl border border-black/10 bg-white px-6 py-10 text-center text-sm leading-relaxed text-[#1A1A1A]/65">
        Chưa có bài nào giao cho các em đang học lớp này. Vào{" "}
        <Link href="/lop/giao" className="font-bold text-[#14532D] underline">
          Giao bài
        </Link>{" "}
        và chọn lớp ở ô “Giao vào lớp”.
      </p>
    );
  }

  const theoEm = new Map<string, { ten: string; bai: { daNop: boolean; conMo: boolean }[] }>();
  for (const b of bai) {
    for (const h of b.hocVien) {
      const em = theoEm.get(h.studentId) ?? { ten: h.ten, bai: [] };
      em.bai.push({ daNop: h.daNop, conMo: b.conMo });
      theoEm.set(h.studentId, em);
    }
  }
  const hocVien = [...theoEm]
    .map(([id, em]) => {
      const nop = tyLeNop(em.bai);
      return {
        id,
        ten: em.ten,
        ...nop,
        quaHan: nop.tong - nop.daNop,
        dangCho: em.bai.filter((b) => !b.daNop && b.conMo).length,
      };
    })
    // Em bỏ nhiều bài nhất lên đầu: đó là em cô cần để ý.
    .sort((a, b) => b.quaHan - a.quaHan || a.ten.localeCompare(b.ten, "vi"));

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-lg font-bold text-[#1A1A1A]">Theo từng bài</h2>
        <ul className="flex flex-col gap-2.5">
          {bai.map((b) => {
            const chua = b.hocVien.filter((h) => !h.daNop);
            return (
              <li key={b.id} className="rounded-2xl border border-black/10 bg-white px-5 py-4">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="mr-auto min-w-0">
                    <b className="block text-sm text-[#1A1A1A]">{b.ten}</b>
                    <span className="text-xs text-[#1A1A1A]/65">
                      {KY_NANG[b.skill]}
                      {b.hanNop ? ` · hạn ${gio(b.hanNop)}` : ""} · {b.conMo ? "đang mở" : "đã đóng"}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#14532D]">
                    {`${b.hocVien.length - chua.length}/${b.hocVien.length} đã nộp`}
                  </span>
                </div>
                {chua.length > 0 && (
                  <p className="mt-2.5 text-sm leading-relaxed text-[#1A1A1A]/80">
                    {/* Còn mở thì chưa nộp là bình thường; đã đóng mới là thiếu. */}
                    <span className={`font-bold ${b.conMo ? "text-[#1A1A1A]/70" : "text-[#B45309]"}`}>
                      {b.conMo ? "Chưa nộp: " : "Thiếu bài: "}
                    </span>
                    {chua.map((h) => h.ten).join(", ")}
                  </p>
                )}
                {b.soKhachNop > 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-[#1A1A1A]/65">
                    Có {b.soKhachNop} bài nộp bằng cách gõ tên, không đăng nhập, nên không tính vào
                    em nào. Em bị ghi chưa nộp có thể đã nộp kiểu này.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-[#1A1A1A]">Theo từng em</h2>
        <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-[#1A1A1A]/65">
                <th className="px-4 py-3 font-bold">Học viên</th>
                <th className="px-4 py-3 font-bold">Đã nộp</th>
                <th className="px-4 py-3 font-bold">Thiếu</th>
                <th className="px-4 py-3 font-bold">Đang chờ</th>
              </tr>
            </thead>
            <tbody>
              {hocVien.map((h) => (
                <tr key={h.id} className="border-b border-black/5 last:border-0">
                  <td className="px-4 py-3 font-bold text-[#1A1A1A]">{h.ten}</td>
                  <td className="px-4 py-3 font-mono">
                    {h.tong ? `${h.daNop}/${h.tong} (${Math.round((h.daNop / h.tong) * 100)}%)` : "—"}
                  </td>
                  <td className={`px-4 py-3 font-mono ${h.quaHan ? "font-bold text-[#B45309]" : "text-[#1A1A1A]/65"}`}>
                    {h.quaHan}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#1A1A1A]/65">{h.dangCho}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[#1A1A1A]/65">
          Tỷ lệ tính trên bài đã nộp hoặc đã đóng; bài còn mở nằm ở cột Đang chờ. Em vào lớp giữa
          khoá không bị tính bài giao trước đó. Các em thấy đúng con số này trong Góc học viên.
        </p>
      </section>
    </div>
  );
}
