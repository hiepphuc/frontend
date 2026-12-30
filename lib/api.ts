import { supabase } from "@/lib/supabase";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.message === "string") return data.message;
    if (Array.isArray(data?.message)) return data.message.join(", ");
  } catch {
    // response không phải JSON
  }
  return fallback;
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
  accessToken?: string
): Promise<Response> {
  const headers = new Headers(options.headers);

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    const msg = await getErrorMessage(
      res,
      "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );

    if (typeof window !== "undefined" && window.location.pathname !== "/auth") {
      sessionStorage.setItem("auth_notice", msg);
      await supabase.auth.signOut();
    }

    throw new ApiError(401, msg);
  }

  return res;
}