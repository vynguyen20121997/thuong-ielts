import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { baiDuocGiaoCho } from "@thuong-ielts/db";

import { currentStudent } from "../../../features/account/server/guard";
import { listAttemptsByStudent } from "../../../features/practice/server/attemptRepository";
import { tyLeNop, xepViec, type Viec } from "../../../features/goc-hoc-vien/domain/viecCanLam";

export const metadata: Metadata = {
  title: "Góc học viên",
  description: "Bài cô giao, hạn nộp và kết quả gần nhất của bạn.",
};

export const dynamic = "force-dynamic";

const KY_NANG: Record<string, string> = {
  reading: "Reading",
  listening: "Listening",
  writing: "Writing",
};

/*
  Góc học viên — trang mở ra để biết HÔM NAY làm gì.

  Danh tính lấy từ phiên, không từ đường dẫn. Chỉ bắt đăng nhập, không bắt
  khai xong hồ sơ (cùng lý do với /hoc-phi).

  Band lấy từ `listAttemptsByStudent`, hàm vốn đã giấu điểm của buổi cô chưa
  mở — đọc thẳng bảng `attempts` ở đây là mở cửa hậu cho tính năng che kết quả.
  Không có Overall: chưa đo đủ bốn kỹ năng thì không có cơ sở quy đổi.
*/
export default async function TrangGocHocVien() {
  const student = await currentStudent();
  if (!student) redirect("/dang-nhap?next=%2Fgoc-hoc-vien");

  const [bai, luot] = await Promise.all([
    baiDuocGiaoCho(student.id),
    listAttemptsByStudent(student.id, 100),
  ]);

  const viec = xepViec(bai);
  const canLam = viec.filter((v) => v.trangThai === "can-lam");
  const nop = tyLeNop(viec);

  // Band gần nhất mỗi kỹ năng: ưu tiên lượt làm CẢ BÀI (40 câu); lượt lẻ một
  // passage chỉ dùng khi chưa có lượt cả bài nào.
  const bandGanNhat = (skill: "reading" | "listening") => {
    const coBand = luot.filter((l) => l.skill === skill && l.band !== null);
    return coBand.find((l) => l.scope === "test") ?? coBand[0] ?? null;
  };
  const band = { reading: bandGanNhat("reading"), listening: bandGanNhat("listening") };

  return (
    <main className="relative z-10 min-h-screen bg-white pb-20 pt-24 md:pt-28">
      <div className="mx-auto max-w-4xl gutter">
        <nav className="mb-6 text-2xs font-medium text-ink/65">
          <Link href="/" className="hover:text-brand">
            Trang chủ
          </Link>{" "}
          / <span className="text-ink">Góc học viên</span>
        </nav>

        <h1 className="text-3xl font-extrabold text-brand">
          Chào {student.name ?? "bạn"}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/70">
          {canLam.length
            ? `Bạn có ${canLam.length} bài cô giao đang chờ làm.`
            : "Không còn bài nào cô giao đang chờ. Tự luyện thêm một đề nhé."}
        </p>

        <section className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Tóm tắt">
          <O nhan="Cần làm" so={String(canLam.length)} phu="bài đang mở" />
          <O
            nhan="Tỷ lệ nộp"
            so={nop.tong ? `${nop.daNop}/${nop.tong}` : "—"}
            phu={nop.tong ? "bài đã tới hạn" : "chưa có bài tới hạn"}
          />
          <O
            nhan="Band Reading"
            so={band.reading?.band != null ? band.reading.band.toFixed(1) : "—"}
            phu={band.reading ? "ước lượng, lượt gần nhất" : "chưa làm đề nào"}
          />
          <O
            nhan="Mục tiêu"
            so={student.profile?.targetBand ? student.profile.targetBand.toFixed(1) : "—"}
            phu={student.profile?.targetBand ? "band Overall" : "chưa đặt"}
            link={student.profile?.targetBand ? undefined : "/ho-so"}
          />
        </section>

        <section className="mt-10">
          <h2 className="mb-3 text-2xs font-extrabold uppercase tracking-wider text-ink/65">
            Bài cô giao
          </h2>
          {viec.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-sage-3 px-6 py-10 text-center text-sm leading-relaxed text-ink/65">
              Chưa có bài nào giao cho lớp của bạn. Bài cô giao vào lớp sẽ hiện ở đây,
              kèm hạn nộp.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {viec.map((v) => (
                <DongViec key={v.id} v={v} />
              ))}
            </ul>
          )}
        </section>

        <section className="mt-10">
          <h2 className="mb-3 text-2xs font-extrabold uppercase tracking-wider text-ink/65">
            Band gần nhất
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(["reading", "listening"] as const).map((k) => {
              const l = band[k];
              return (
                <div key={k} className="rounded-2xl border border-sage-3 px-5 py-4">
                  <p className="text-2xs font-bold uppercase tracking-wider text-ink/65">{KY_NANG[k]}</p>
                  <p className="mt-1 font-mono text-3xl font-extrabold text-brand">
                    {l?.band != null ? l.band.toFixed(1) : "—"}
                  </p>
                  <p className="mt-1 text-2xs text-ink/65">
                    {l
                      ? `${l.title}${l.scope === "paper" ? " · một passage, band nhiễu" : ""}`
                      : "Chưa có lượt nào có điểm."}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-2xs leading-relaxed text-ink/65">
            Band ước lượng từ số câu đúng, không phải band thi. Không có band Overall
            vì chưa đủ bốn kỹ năng. Writing và Speaking chấm ở màn luyện riêng.{" "}
            <Link href="/lich-su" className="font-bold text-brand underline">
              Xem mọi bài đã làm
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

function O({ nhan, so, phu, link }: { nhan: string; so: string; phu: string; link?: string }) {
  const ben = (
    <>
      <p className="text-2xs font-bold uppercase tracking-wider text-ink/65">{nhan}</p>
      <p className="mt-1 font-mono text-2xl font-extrabold text-brand">{so}</p>
      <p className="text-2xs text-ink/65">{phu}</p>
    </>
  );
  const lop = "block rounded-2xl bg-mist px-4 py-3";
  return link ? (
    <Link href={link} className={`${lop} hover:bg-sage-2`}>
      {ben}
    </Link>
  ) : (
    <div className={lop}>{ben}</div>
  );
}

function DongViec({ v }: { v: Viec }) {
  const mauNhan =
    v.trangThai === "da-nop"
      ? "bg-sage-2 text-brand"
      : v.trangThai === "qua-han" || v.gap
        ? "bg-warn-soft text-warn"
        : "bg-mist text-ink/75";
  const han = v.hanNop
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(v.hanNop)
    : null;
  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-sage-3 px-4 py-3 ${
        v.trangThai === "da-nop" ? "opacity-75" : ""
      }`}
    >
      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
        <p className="text-sm font-bold text-ink">{v.label ?? v.title}</p>
        <p className="text-2xs text-ink/65">
          {KY_NANG[v.skill] ?? v.skill} · {v.label ? `${v.title} · ` : ""}
          {v.className}
          {han ? ` · hạn ${han}` : ""}
        </p>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-2xs font-bold ${mauNhan} mr-auto sm:mr-0`}>{v.nhanHan}</span>
      {v.trangThai === "can-lam" && (
        <Link
          href={`/vao/${v.shareToken}`}
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-deep"
        >
          Làm bài
        </Link>
      )}
    </li>
  );
}
