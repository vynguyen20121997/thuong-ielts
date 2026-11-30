import crypto from "crypto";
import { pool } from "@thuong-ielts/db";

/**
 * Google Calendar của cô — chỉ ĐỌC, chỉ để gợi ý tên buổi học khi giao bài.
 *
 * Không kéo thư viện `googleapis`: ba lời gọi (đổi mã, làm mới token, liệt kê
 * sự kiện) là ba `fetch`. Refresh token lưu mã hoá; access token không lưu —
 * nó sống một giờ, xin lại mỗi lần đọc lịch là đủ (cô mở trang Giao bài vài
 * lần một ngày, không phải vài lần một giây).
 *
 * File này có `pool` — component client KHÔNG được import nó (xem CLAUDE.md).
 */

export const SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

function clientId(): string | null {
  return process.env.GOOGLE_CLIENT_ID ?? null;
}
function clientSecret(): string | null {
  return process.env.GOOGLE_CLIENT_SECRET ?? null;
}
export function daCauHinh(): boolean {
  return !!clientId() && !!clientSecret() && !!process.env.ADMIN_SESSION_SECRET;
}

/** Redirect URI phải khớp ĐÚNG chuỗi đã khai ở Google Cloud Console. */
export function redirectUri(): string {
  const goc = process.env.ADMIN_URL ?? "http://localhost:2100";
  return `${goc.replace(/\/$/, "")}/api/google/callback`;
}

function khoa(): Buffer {
  return crypto.createHash("sha256").update(`google-lich:${process.env.ADMIN_SESSION_SECRET}`).digest();
}
function maHoa(s: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", khoa(), iv);
  const enc = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
function giaiMa(s: string): string {
  const [iv, tag, enc] = s.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = crypto.createDecipheriv("aes-256-gcm", khoa(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export function urlXinQuyen(state: string): string {
  const q = new URLSearchParams({
    client_id: clientId() ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: `openid email ${SCOPE}`,
    // `offline` + `consent`: bắt Google trả refresh token cả khi cô đã từng
    // đồng ý trước đó — không có nó thì lần kết nối lại không nhận được token.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

interface MaDoi {
  refreshToken: string | null;
  scope: string;
  email: string | null;
}

/** Đổi `code` lấy token + Gmail ĐÃ XÁC MINH (chưa xác minh thì coi như không có). */
export async function doiMa(code: string): Promise<MaDoi> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId() ?? "",
      client_secret: clientSecret() ?? "",
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const data = (await res.json()) as { refresh_token?: string; access_token?: string; scope?: string };
  if (!res.ok || !data.access_token) throw new Error("Google không đổi được mã.");
  const u = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  const info = (await u.json()) as { email?: string; email_verified?: boolean };
  return {
    refreshToken: data.refresh_token ?? null,
    scope: data.scope ?? "",
    email: info.email && info.email_verified ? info.email.toLowerCase() : null,
  };
}

/** Lưu refresh token (mã hoá) cho cô. */
export async function luuKetNoi(teacherId: string, ma: MaDoi): Promise<void> {
  if (!ma.refreshToken) throw new Error("Google không trả refresh token.");
  if (!ma.scope.includes(SCOPE)) throw new Error("Cô chưa tích quyền xem lịch.");
  await pool.query(
    `INSERT INTO teacher_google (teacher_id, email, refresh_token) VALUES ($1, $2, $3)
     ON CONFLICT (teacher_id) DO UPDATE SET email = $2, refresh_token = $3, connected_at = now()`,
    [teacherId, ma.email, maHoa(ma.refreshToken)],
  );
}

export async function daNoi(teacherId: string): Promise<boolean> {
  const { rowCount } = await pool.query(`SELECT 1 FROM teacher_google WHERE teacher_id = $1`, [teacherId]);
  return !!rowCount;
}

export async function ketNoiCua(teacherId: string): Promise<{ email: string | null; token: string } | null> {
  const { rows } = await pool.query(`SELECT email, refresh_token FROM teacher_google WHERE teacher_id = $1`, [
    teacherId,
  ]);
  if (!rows[0]) return null;
  try {
    return { email: rows[0].email, token: giaiMa(rows[0].refresh_token) };
  } catch {
    return null; // đổi ADMIN_SESSION_SECRET thì token cũ không giải được: coi như chưa nối
  }
}

/** Ngắt: thu hồi ở Google (cố gắng) rồi xoá dòng. */
export async function ngatKetNoi(teacherId: string): Promise<void> {
  const kn = await ketNoiCua(teacherId);
  if (kn) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(kn.token)}`, {
      method: "POST",
    }).catch(() => {});
  }
  await pool.query(`DELETE FROM teacher_google WHERE teacher_id = $1`, [teacherId]);
}

export interface BuoiLich {
  ten: string;
  /** ISO, giờ bắt đầu (hoặc ngày, với sự kiện cả ngày). */
  batDau: string;
}

/**
 * Sự kiện từ hôm qua tới 7 ngày tới, lịch chính của cô. Trả về null nếu cô
 * chưa nối; ném lỗi `HetHan` nếu Google từ chối refresh token (cô thu hồi,
 * hoặc ứng dụng còn ở chế độ thử nghiệm và token đã quá 7 ngày).
 */
export class HetHan extends Error {}

export async function buoiSapToi(teacherId: string): Promise<BuoiLich[] | null> {
  const kn = await ketNoiCua(teacherId);
  if (!kn) return null;

  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId() ?? "",
      client_secret: clientSecret() ?? "",
      refresh_token: kn.token,
      grant_type: "refresh_token",
    }),
  });
  const tok = (await t.json()) as { access_token?: string; error?: string };
  if (!t.ok || !tok.access_token) {
    if (tok.error === "invalid_grant") {
      await pool.query(`DELETE FROM teacher_google WHERE teacher_id = $1`, [teacherId]);
      throw new HetHan("Kết nối Google đã hết hạn.");
    }
    throw new Error("Google không cấp quyền đọc lịch lúc này.");
  }

  const tu = new Date(Date.now() - 24 * 3600_000).toISOString();
  const den = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
  const q = new URLSearchParams({
    timeMin: tu,
    timeMax: den,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100",
    // Chỉ xin hai trường cần dùng: tên và giờ. Không lấy mô tả, khách mời, địa điểm.
    fields: "items(summary,start)",
  });
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`, {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  });
  if (!r.ok) throw new Error("Không đọc được lịch.");
  const data = (await r.json()) as { items?: { summary?: string; start?: { dateTime?: string; date?: string } }[] };
  return (data.items ?? [])
    .filter((e) => e.summary?.trim())
    .map((e) => ({ ten: e.summary!.trim().slice(0, 120), batDau: e.start?.dateTime ?? e.start?.date ?? "" }));
}
