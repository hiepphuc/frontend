"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import ProfileView from "@/components/ProfileView";
import EditProfileModal from "@/components/EditProfileModal";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { AchievementItem, EnrollmentItem, UserProfile } from "@/lib/profile";
import { CourseItem } from "@/lib/courses";


type Toast = { text: string; type: "success" | "error" } | null;

export default function ProfilePage() {
  const { session } = useAuth();
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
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
    let active = true;

    const fetchProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const [profileRes, coursesRes] = await Promise.all([
          apiFetch("/users/me", {}, token),
          apiFetch("/courses", {}, token),
        ]);
        if (!active) return;
        if (!profileRes.ok) {
          setError(await getErrorMessage(profileRes, "Không thể tải hồ sơ."));
          return;
        }
        setProfile(await profileRes.json());
        if (coursesRes.ok) {
          setCourses(await coursesRes.json());
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (active) setError("Mất kết nối tới máy chủ khi tải hồ sơ.");
      } finally {
        if (active) setLoading(false);
      }
    };


    fetchProfile();
    return () => {
      active = false;
    };
  }, [currentUserId]);

  const handleAddAchievement = async (payload: {
    title: string;
    description: string;
    date: string;
  }): Promise<string | null> => {
    if (!session) return "Phiên đăng nhập không hợp lệ.";
    try {
      const res = await apiFetch(
        "/users/me/achievements",
        {
          method: "POST",
          body: JSON.stringify({
            title: payload.title,
            description: payload.description || null,
            date: payload.date || null,
          }),
        },
        session.access_token
      );

      if (!res.ok) {
        return await getErrorMessage(res, "Không thể thêm thành tích.");
      }

      const created: AchievementItem = await res.json();
      setProfile((prev) =>
        prev
          ? {
            ...prev,
            achievements: [created, ...prev.achievements],
          }
          : prev
      );
      showToast("Đã thêm thành tích mới!", "success");
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      return "Mất kết nối khi lưu thành tích.";
    }
  };

  const handleDeleteAchievement = async (id: string) => {
    if (!session) return;
    try {
      const res = await apiFetch(
        `/users/me/achievements/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        session.access_token
      );
      if (!res.ok) {
        showToast(
          await getErrorMessage(res, "Không thể xóa thành tích."),
          "error"
        );
        return;
      }

      setProfile((prev) =>
        prev
          ? {
            ...prev,
            achievements: prev.achievements.filter((a) => a.id !== id),
          }
          : prev
      );
      showToast("Đã xóa thành tích.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối khi xóa thành tích.", "error");
    }
  };

  const handleAddEnrollment = async (payload: {
    courseId: string;
    semester: string;
    grade: string;
  }): Promise<string | null> => {
    if (!session) return "Phiên đăng nhập không hợp lệ.";
    try {
      const res = await apiFetch(
        "/users/me/enrollments",
        {
          method: "POST",
          body: JSON.stringify({
            courseId: payload.courseId,
            semester: payload.semester,
            grade: payload.grade || null,
          }),
        },
        session.access_token
      );
      if (!res.ok) {
        return await getErrorMessage(res, "Không thể thêm học phần.");
      }

      const created: EnrollmentItem = await res.json();
      setProfile((prev) =>
        prev
          ? {
            ...prev,
            enrollments: [created, ...prev.enrollments].sort((a, b) =>
              b.semester.localeCompare(a.semester)
            ),
          }
          : prev
      );
      showToast("Đã thêm học phần!", "success");
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      return "Mất kết nối khi lưu học phần.";
    }
  };

  const handleUpdateEnrollment = async (
    id: string,
    payload: { semester: string; grade: string }
  ): Promise<string | null> => {
    if (!session) return "Phiên đăng nhập không hợp lệ.";
    try {
      const res = await apiFetch(
        `/users/me/enrollments/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            semester: payload.semester,
            grade: payload.grade || null,
          }),
        },
        session.access_token
      );
      if (!res.ok) {
        return await getErrorMessage(res, "Không thể cập nhật học phần.");
      }

      const updated: EnrollmentItem = await res.json();
      setProfile((prev) =>
        prev
          ? {
            ...prev,
            enrollments: prev.enrollments
              .map((en) => (en.id === id ? updated : en))
              .sort((a, b) => b.semester.localeCompare(a.semester)),
          }
          : prev
      );
      showToast("Đã cập nhật học phần!", "success");
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      return "Mất kết nối khi cập nhật học phần.";
    }
  };

  const handleDeleteEnrollment = async (id: string) => {
    if (!session) return;
    try {
      const res = await apiFetch(
        `/users/me/enrollments/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        session.access_token
      );
      if (!res.ok) {
        showToast(
          await getErrorMessage(res, "Không thể xóa học phần."),
          "error"
        );
        return;
      }

      setProfile((prev) =>
        prev
          ? {
            ...prev,
            enrollments: prev.enrollments.filter((en) => en.id !== id),
          }
          : prev
      );
      showToast("Đã xóa học phần.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối khi xóa học phần.", "error");
    }
  };

  if (!session) return null;
  if (loading) return <div className="text-center p-10">Đang tải hồ sơ...</div>;
  if (error || !profile) {
    return (
      <div className="text-center p-10 text-red-500">
        {error || "Không tìm thấy hồ sơ."}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black font-sans py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <ProfileView
          profile={profile}
          isOwner
          courses={courses}
          onEditClick={() => setShowEditModal(true)}
          onAddAchievement={handleAddAchievement}
          onDeleteAchievement={handleDeleteAchievement}
          onAddEnrollment={handleAddEnrollment}
          onUpdateEnrollment={handleUpdateEnrollment}
          onDeleteEnrollment={handleDeleteEnrollment}
        />
      </div>

      {showEditModal && (
        <EditProfileModal
          profile={profile}
          accessToken={session.access_token}
          onClose={() => setShowEditModal(false)}
          onSaved={(updated) => {
            setProfile(updated);
            setShowEditModal(false);
            showToast("Đã cập nhật hồ sơ thành công!", "success");
          }}
        />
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