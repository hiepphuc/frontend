"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import ProfileView from "@/components/ProfileView";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { UserProfile } from "@/lib/profile";

export default function UserProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();

  const userId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUserId || !userId) return;

    if (userId === currentUserId) {
      router.replace("/profile");
      return;
    }

    const token = tokenRef.current;
    if (!token) return;
    let active = true;

    const fetchUser = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(
          `/users/${encodeURIComponent(userId)}`,
          {},
          token
        );
        if (!active) return;
        if (!res.ok) {
          setError(await getErrorMessage(res, "Không thể tải hồ sơ người dùng."));
          return;
        }
        setProfile(await res.json());
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (active) setError("Mất kết nối tới máy chủ khi tải hồ sơ.");
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchUser();
    return () => {
      active = false;
    };
  }, [userId, currentUserId, router]);

  if (!session || userId === currentUserId) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black font-sans py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại bảng tin</span>
        </Link>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
          </div>
        ) : error || !profile ? (
          <div className="p-10 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
            <p className="text-red-500 font-medium">
              {error || "Người dùng không tồn tại."}
            </p>
            <Link
              href="/"
              className="inline-block text-sm text-blue-600 dark:text-blue-400 hover:underline"
            >
              Về trang chủ
            </Link>
          </div>
        ) : (
          <ProfileView profile={profile} isOwner={false} />
        )}
      </div>
    </div>
  );
}