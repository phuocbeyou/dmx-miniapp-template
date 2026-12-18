import { host, isInSuperApp, requestJson } from "@dmx/mini-sdk";

/**
 * Chỗ DUY NHẤT biết trang đang chạy trên web hay trong super app. Màn hình chỉ gọi các hàm ở đây, nên cùng một bản
 * build chạy được cả hai nơi. Phải hỏi `isInSuperApp()` lúc CHẠY — đừng tách bằng biến môi trường lúc build.
 */
export const inApp = isInSuperApp();

/**
 * GET JSON. Trong app đi qua host (không vướng CORS, host tự gắn thông tin đăng nhập cho API nội bộ); trên web là fetch
 * thường. URL phải TUYỆT ĐỐI: trong app, `/api/x` trỏ vào file của bundle chứ không tới server.
 */
export async function getJson<T>(url: string): Promise<T> {
  if (inApp) return requestJson<T>({ url, method: "GET" });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Tên khách để điền sẵn. Web chưa đăng nhập ⇒ null. App cần quyền `userInfo` — host hỏi khách ở lần đầu. */
export async function getCustomerName(): Promise<string | null> {
  if (!inApp) return null;
  return (await host.auth.getUserInfo()).fullName;
}

/** Quét mã QR bằng camera của host. Cần quyền `camera` (khai trong dmx.config.json). Trên web chưa hỗ trợ ⇒ null. */
export async function scanCode(): Promise<string | null> {
  if (!inApp) return null;
  const r = await host.camera.open({ mode: "scan" });
  return r.cancelled ? null : (r.code ?? null);
}

export function notify(message: string): void {
  if (inApp) void host.ui.showToast(message, "success");
  else window.alert(message);
}
