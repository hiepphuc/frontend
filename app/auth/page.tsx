"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Shield, Users, Zap, AlertCircle, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { getErrorMessage } from "@/lib/api";

type Notice = { text: string; type: "error" | "warning" | "success" } | null;

export default function AuthPage() {
  const router = useRouter();
  const { setPauseAuthRedirect } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [studentId, setStudentId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    const expiredMsg = sessionStorage.getItem("auth_notice");
    if (expiredMsg) {
      setNotice({ text: expiredMsg, type: "warning" });
      sessionStorage.removeItem("auth_notice");
    }
  }, []);

  const switchMode = (loginMode: boolean) => {
    setIsLogin(loginMode);
    setNotice(null);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);

    const safeEmail = email.trim();
    const safePassword = password.trim();

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: safeEmail,
          password: safePassword,
        });
        if (error) throw error;
        router.replace("/");
      } else {
        setPauseAuthRedirect(true);

        const { data, error } = await supabase.auth.signUp({
          email: safeEmail,
          password: safePassword,
        });
        if (error) throw error;

        if (data.session) {
          const API_URL =
            process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
          const res = await fetch(`${API_URL}/auth/sync`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.session.access_token}`,
            },
            body: JSON.stringify({
              username: username.trim(),
              studentId: studentId.trim(),
            }),
          });

          if (!res.ok) {
            const msg = await getErrorMessage(
              res,
              "Lỗi khi đồng bộ dữ liệu tài khoản vào hệ thống."
            );
            await supabase.auth.signOut();
            throw new Error(msg);
          }

          setPauseAuthRedirect(false);
          router.replace("/");
        } else {
          setPauseAuthRedirect(false);
          setNotice({
            text: "Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản.",
            type: "success",
          });
        }
      }
    } catch (error: any) {
      setPauseAuthRedirect(false);
      setNotice({
        text: error?.message || "Đã có lỗi xảy ra. Vui lòng thử lại.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-zinc-50 dark:bg-black">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        {/* Cột trái: Giới thiệu thương hiệu */}
        <div className="space-y-6 text-center md:text-left">
          <div className="inline-flex items-center gap-2.5 text-3xl font-black text-blue-600 dark:text-blue-500">
            <BookOpen className="w-9 h-9" />
            <span>EduConnect</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight leading-tight">
            Cộng đồng học thuật dành cho sinh viên
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Đăng nhập để đặt câu hỏi, chia sẻ tài liệu, thảo luận môn học và kết
            nối cùng bạn bè trong trường.
          </p>

          <div className="hidden md:grid gap-3 pt-2 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-blue-500 shrink-0" />
              <span>Hỗ trợ đăng bài và bình luận ẩn danh an toàn</span>
            </div>
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-purple-500 shrink-0" />
              <span>Gắn thẻ chủ đề & kết nối qua hồ sơ kỹ năng</span>
            </div>
            <div className="flex items-center gap-3">
              <Zap className="w-5 h-5 text-yellow-500 shrink-0" />
              <span>Soạn thảo phong phú, đính kèm ảnh và tài liệu trực tiếp</span>
            </div>
          </div>
        </div>

        {/* Cột phải: Form Đăng nhập / Đăng ký */}
        <div className="w-full max-w-md mx-auto p-6 sm:p-8 bg-white dark:bg-zinc-900 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-800 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => switchMode(true)}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${isLogin
                  ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => switchMode(false)}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${!isLogin
                  ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
            >
              Đăng ký
            </button>
          </div>

          {notice && (
            <div
              className={`flex items-start gap-2.5 p-3 rounded-xl text-sm border ${notice.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300"
                  : notice.type === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300"
                    : "bg-green-50 border-green-200 text-green-700 dark:bg-green-950/40 dark:border-green-900 dark:text-green-300"
                }`}
            >
              {notice.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-3.5">
            {!isLogin && (
              <>
                <input
                  type="text"
                  placeholder="Tên hiển thị (Username)"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  placeholder="Mã số sinh viên (không bắt buộc)"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </>
            )}

            <input
              type="email"
              placeholder="Email sinh viên"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="password"
              placeholder="Mật khẩu"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {submitting
                ? "Đang xử lý..."
                : isLogin
                  ? "Đăng nhập"
                  : "Tạo tài khoản"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}