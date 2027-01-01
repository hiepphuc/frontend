"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { User, LogOut, BookOpen, GraduationCap } from "lucide-react";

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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-xl text-blue-600 dark:text-blue-500 hover:opacity-80 transition-opacity"
          >
            <BookOpen className="w-6 h-6" />
            <span className="hidden sm:block">EduConnect</span>
          </Link>

          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              href="/courses"
              className="flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400 transition-colors"
            >
              <GraduationCap className="w-5 h-5" />
              <span className="hidden sm:inline">Môn học</span>
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-400 transition-colors"
            >
              <User className="w-5 h-5" />
              <span className="hidden sm:inline">Hồ sơ</span>
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
              <span className="hidden sm:inline">
                {loggingOut ? "Đang thoát..." : "Đăng xuất"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}