"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { BookOpen, GraduationCap, LogOut, Search, User, X } from "lucide-react";

function NavbarSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = pathname === "/" ? searchParams.get("q") || "" : "";

  const [query, setQuery] = useState(urlQuery);

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();

    if (pathname === "/") {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("courseId");
      if (trimmed) {
        next.set("q", trimmed);
      } else {
        next.delete("q");
      }
      const qs = next.toString();
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
      return;
    }

    router.push(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : "/");
  };

  const handleClear = () => {
    setQuery("");
    if (pathname === "/" && searchParams.get("q")) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex-1 min-w-0 max-w-md mx-2 sm:mx-4"
      role="search"
    >
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={100}
          placeholder="Tìm bài viết, thẻ, mã môn..."
          aria-label="Tìm kiếm bài viết"
          className="w-full pl-9 pr-8 py-1.5 sm:py-2 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 outline-none focus:bg-white dark:focus:bg-zinc-950 focus:ring-2 focus:ring-blue-500 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="p-0.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </form>
  );
}

export default function Navbar() {
  const { session } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!session) return null;

  const handleLogout = async () => {
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
  };

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-1 sm:gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-xl text-blue-600 dark:text-blue-500 hover:opacity-80 transition-opacity shrink-0"
          >
            <BookOpen className="w-6 h-6" />
            <span className="hidden sm:block">EduConnect</span>
          </Link>

          <Suspense
            fallback={
              <div className="flex-1 min-w-0 max-w-md mx-2 sm:mx-4 h-9 rounded-full bg-zinc-100 dark:bg-zinc-900" />
            }
          >
            <NavbarSearch />
          </Suspense>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <Link
              href="/courses"
              className="flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400 transition-colors"
              title="Môn học"
            >
              <GraduationCap className="w-5 h-5" />
              <span className="hidden md:inline">Môn học</span>
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400 transition-colors"
              title="Hồ sơ"
            >
              <User className="w-5 h-5" />
              <span className="hidden md:inline">Hồ sơ</span>
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-5 h-5" />
              <span className="hidden md:inline">
                {loggingOut ? "Đang thoát..." : "Đăng xuất"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}