"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { CourseItem } from "@/lib/courses";

type Toast = { text: string; type: "success" | "error" } | null;

export default function CoursesPage() {
  const { session } = useAuth();
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [faculties, setFaculties] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const requestIdRef = useRef(0);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newFaculty, setNewFaculty] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [toast, setToast] = useState<Toast>(null);

  const showToast = (text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;

    const reqId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (selectedFaculty) params.set("faculty", selectedFaculty);
        const qs = params.toString();

        const res = await apiFetch(
          `/courses${qs ? `?${qs}` : ""}`,
          {},
          token
        );
        if (reqId !== requestIdRef.current) return;

        if (!res.ok) {
          setError(await getErrorMessage(res, "Không thể tải danh sách môn học."));
          return;
        }

        const data: CourseItem[] = await res.json();
        setCourses(data);

        if (!query.trim() && !selectedFaculty) {
          const uniqueFaculties = Array.from(
            new Set(data.map((c) => c.faculty))
          ).sort((a, b) => a.localeCompare(b, "vi"));
          setFaculties(uniqueFaculties);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (reqId === requestIdRef.current) {
          setError("Mất kết nối tới máy chủ khi tải môn học.");
        }
      } finally {
        if (reqId === requestIdRef.current) setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [currentUserId, query, selectedFaculty]);

  useEffect(() => {
    if (!showCreateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !creating) setShowCreateModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreateModal, creating]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setCreateError(null);
    setCreating(true);

    try {
      const res = await apiFetch(
        "/courses",
        {
          method: "POST",
          body: JSON.stringify({
            code: newCode.trim(),
            name: newName.trim(),
            faculty: newFaculty.trim(),
          }),
        },
        session.access_token
      );

      if (!res.ok) {
        setCreateError(await getErrorMessage(res, "Không thể tạo môn học."));
        return;
      }

      const created: CourseItem = await res.json();
      setFaculties((prev) =>
        prev.includes(created.faculty)
          ? prev
          : [...prev, created.faculty].sort((a, b) => a.localeCompare(b, "vi"))
      );

      const matchesFaculty =
        !selectedFaculty || created.faculty === selectedFaculty;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        created.code.toLowerCase().includes(q) ||
        created.name.toLowerCase().includes(q) ||
        created.faculty.toLowerCase().includes(q);

      if (matchesFaculty && matchesQuery) {
        setCourses((prev) =>
          [...prev, created].sort(
            (a, b) =>
              a.faculty.localeCompare(b.faculty, "vi") ||
              a.code.localeCompare(b.code)
          )
        );
      }

      setNewCode("");
      setNewName("");
      setNewFaculty("");
      setShowCreateModal(false);
      showToast(`Đã thêm môn ${created.code} — ${created.name}`, "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setCreateError("Mất kết nối khi tạo môn học.");
    } finally {
      setCreating(false);
    }
  };

  if (!session) return null;

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 font-sans pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white flex items-center gap-2.5">
            <GraduationCap className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            <span>Danh sách Môn học</span>
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Tìm tài liệu, hỏi đáp và chia sẻ kinh nghiệm theo từng học phần.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm môn học</span>
        </button>
      </div>

      {/* Tìm kiếm & Lọc khoa */}
      <div className="space-y-3 bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã môn (IT001), tên môn hoặc khoa..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {faculties.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-zinc-500 mr-1">Khoa:</span>
            <button
              type="button"
              onClick={() => setSelectedFaculty("")}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${selectedFaculty === ""
                  ? "bg-blue-600 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
            >
              Tất cả
            </button>
            {faculties.map((fac) => (
              <button
                key={fac}
                type="button"
                onClick={() =>
                  setSelectedFaculty((prev) => (prev === fac ? "" : fac))
                }
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${selectedFaculty === fac
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
              >
                {fac}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Danh sách thẻ môn học */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
        </div>
      ) : error ? (
        <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-red-500 text-sm">
          {error}
        </div>
      ) : courses.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <p className="text-zinc-600 dark:text-zinc-400 font-medium">
            {query || selectedFaculty
              ? "Không tìm thấy môn học phù hợp."
              : "Chưa có môn học nào trong hệ thống."}
          </p>
          <p className="text-xs text-zinc-500">
            Bấm &ldquo;Thêm môn học&rdquo; để khởi tạo học phần đầu tiên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/70">
                    <BookOpen className="w-3 h-3" />
                    {course.code}
                  </span>
                </div>
                <h2 className="font-bold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                  {course.name}
                </h2>
                <p className="text-xs text-zinc-500">{course.faculty}</p>
              </div>

              <div className="flex items-center gap-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  {course._count?.posts ?? 0} bài viết
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {course._count?.enrollments ?? 0} sinh viên
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Modal tạo môn học */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => {
            if (!creating) setShowCreateModal(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Thêm môn học mới
              </h2>
              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="flex items-start gap-2 p-3 rounded-xl text-sm bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCourse} className="space-y-3.5">
              <label className="block space-y-1">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Mã môn học *
                </span>
                <input
                  type="text"
                  required
                  maxLength={20}
                  placeholder="VD: IT001"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm uppercase outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Tên môn học *
                </span>
                <input
                  type="text"
                  required
                  maxLength={150}
                  placeholder="VD: Nhập môn Lập trình"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Khoa / Bộ môn *
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="VD: Khoa học Máy tính"
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white cursor-pointer"
                >
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{creating ? "Đang tạo..." : "Tạo môn học"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl text-white text-sm shadow-lg ${toast.type === "error" ? "bg-red-600" : "bg-green-600"
            }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-80 hover:opacity-100"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}