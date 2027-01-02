"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  GraduationCap,
  Link as LinkIcon,
  Mail,
  Medal,
  MessageCircle,
  Pencil,
  Plus,
  ThumbsUp,
  Trash2,
  Check,
  X
} from "lucide-react";
import Avatar from "@/components/Avatar";
import TagBadge from "@/components/TagBadge";
import CourseSelect from "@/components/CourseSelect";
import { safeExternalUrl, UserProfile } from "@/lib/profile";
import { CourseItem } from "@/lib/courses";
import Link from "next/link";

function PostTextPreview({ html }: { html: string }) {
  const [text, setText] = useState("");

  useEffect(() => {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    setText((doc.body.textContent || "").replace(/\s+/g, " ").trim());
  }, [html]);

  if (!text) {
    return (
      <p className="text-sm text-zinc-400 italic">
        (Bài viết chỉ chứa hình ảnh hoặc tài liệu đính kèm)
      </p>
    );
  }

  return (
    <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
      {text}
    </p>
  );
}

interface ProfileViewProps {
  profile: UserProfile;
  isOwner: boolean;
  courses?: CourseItem[];
  onEditClick?: () => void;
  onAddAchievement?: (payload: {
    title: string;
    description: string;
    date: string;
  }) => Promise<string | null>;
  onDeleteAchievement?: (id: string) => Promise<void>;
  onAddEnrollment?: (payload: {
    courseId: string;
    semester: string;
    grade: string;
  }) => Promise<string | null>;
  onUpdateEnrollment?: (
    id: string,
    payload: { semester: string; grade: string }
  ) => Promise<string | null>;
  onDeleteEnrollment?: (id: string) => Promise<void>;
}

export default function ProfileView({
  profile,
  isOwner,
  courses,
  onEditClick,
  onAddAchievement,
  onDeleteAchievement,
  onAddEnrollment,
  onUpdateEnrollment,
  onDeleteEnrollment
}: ProfileViewProps) {
  const [showAchForm, setShowAchForm] = useState(false);
  const [achTitle, setAchTitle] = useState("");
  const [achDesc, setAchDesc] = useState("");
  const [achDate, setAchDate] = useState("");
  const [achSaving, setAchSaving] = useState(false);
  const [achError, setAchError] = useState<string | null>(null);
  const [deletingAchId, setDeletingAchId] = useState<string | null>(null);

  const [showEnForm, setShowEnForm] = useState(false);
  const [enCourseId, setEnCourseId] = useState("");
  const [enSemester, setEnSemester] = useState("");
  const [enGrade, setEnGrade] = useState("");
  const [enSaving, setEnSaving] = useState(false);
  const [enError, setEnError] = useState<string | null>(null);

  const [editingEnId, setEditingEnId] = useState<string | null>(null);
  const [editEnSemester, setEditEnSemester] = useState("");
  const [editEnGrade, setEditEnGrade] = useState("");
  const [enEditSaving, setEnEditSaving] = useState(false);
  const [enEditError, setEnEditError] = useState<string | null>(null);
  const [deletingEnId, setDeletingEnId] = useState<string | null>(null);

  const githubHref = safeExternalUrl(profile.githubUrl);
  const linkedinHref = safeExternalUrl(profile.linkedinUrl);

  const handleCreateAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddAchievement) return;
    if (!achTitle.trim()) {
      setAchError("Vui lòng nhập tên thành tích.");
      return;
    }

    setAchSaving(true);
    setAchError(null);
    const errMsg = await onAddAchievement({
      title: achTitle.trim(),
      description: achDesc.trim(),
      date: achDate,
    });
    setAchSaving(false);

    if (errMsg) {
      setAchError(errMsg);
      return;
    }

    setAchTitle("");
    setAchDesc("");
    setAchDate("");
    setShowAchForm(false);
  };

  const handleDeleteAch = async (id: string) => {
    if (!onDeleteAchievement) return;
    setDeletingAchId(id);
    await onDeleteAchievement(id);
    setDeletingAchId(null);
  };

  const handleCreateEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddEnrollment) return;
    if (!enCourseId) {
      setEnError("Vui lòng chọn môn học.");
      return;
    }
    if (!enSemester.trim()) {
      setEnError("Vui lòng nhập học kỳ.");
      return;
    }

    setEnSaving(true);
    setEnError(null);
    const errMsg = await onAddEnrollment({
      courseId: enCourseId,
      semester: enSemester.trim(),
      grade: enGrade.trim(),
    });
    setEnSaving(false);

    if (errMsg) {
      setEnError(errMsg);
      return;
    }

    setEnCourseId("");
    setEnSemester("");
    setEnGrade("");
    setShowEnForm(false);
  };

  const handleSaveEnrollmentEdit = async (id: string) => {
    if (!onUpdateEnrollment) return;
    if (!editEnSemester.trim()) {
      setEnEditError("Học kỳ không được để trống.");
      return;
    }
    setEnEditSaving(true);
    setEnEditError(null);
    const errMsg = await onUpdateEnrollment(id, {
      semester: editEnSemester.trim(),
      grade: editEnGrade.trim(),
    });
    setEnEditSaving(false);

    if (errMsg) {
      setEnEditError(errMsg);
      return;
    }
    setEditingEnId(null);
  };

  const handleDeleteEn = async (id: string) => {
    if (!onDeleteEnrollment) return;
    setDeletingEnId(id);
    await onDeleteEnrollment(id);
    setDeletingEnId(null);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
      {/* CỘT TRÁI: THÔNG TIN CÁ NHÂN & KỸ NĂNG */}
      <div className="md:col-span-1 space-y-6">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm text-center">
          <Avatar
            username={profile.username}
            avatarUrl={profile.avatarUrl}
            size="xl"
            className="mx-auto mb-4 shadow-lg"
          />

          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white break-words">
              {profile.username}
            </h1>
            {profile.role !== "STUDENT" && (
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                {profile.role}
              </span>
            )}
          </div>

          <p className="text-blue-600 dark:text-blue-400 font-medium mt-1 mb-4 text-sm">
            {profile.major || "Chưa cập nhật chuyên ngành"}
          </p>

          <p className="text-zinc-600 dark:text-zinc-400 text-sm italic mb-6 whitespace-pre-line">
            {profile.bio || "Chưa có lời giới thiệu bản thân."}
          </p>

          {isOwner && onEditClick && (
            <button
              type="button"
              onClick={onEditClick}
              className="w-full mb-6 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Chỉnh sửa hồ sơ</span>
            </button>
          )}

          <div className="space-y-3 text-sm text-left px-1">
            {isOwner && profile.email && (
              <div className="flex items-center text-zinc-700 dark:text-zinc-300">
                <Mail className="w-4 h-4 mr-3 text-zinc-400 shrink-0" />
                <span className="truncate">{profile.email}</span>
              </div>
            )}
            {isOwner && (
              <div className="flex items-center text-zinc-700 dark:text-zinc-300">
                <GraduationCap className="w-4 h-4 mr-3 text-zinc-400 shrink-0" />
                <span>MSSV: {profile.studentId || "Trống"}</span>
              </div>
            )}
            {githubHref && (
              <a
                href={githubHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center text-zinc-700 hover:text-black dark:text-zinc-300 dark:hover:text-white transition-colors"
              >
                <Globe className="w-4 h-4 mr-3 shrink-0" />
                <span>GitHub</span>
              </a>
            )}
            {linkedinHref && (
              <a
                href={linkedinHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
              >
                <LinkIcon className="w-4 h-4 mr-3 shrink-0" />
                <span>LinkedIn</span>
              </a>
            )}
          </div>
        </div>

        {/* Kỹ năng */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-4 flex items-center">
            <Award className="w-5 h-5 mr-2 text-yellow-500" /> Kỹ năng nổi bật
          </h2>
          <div className="flex flex-wrap gap-2">
            {profile.skills?.length > 0 ? (
              profile.skills.map((skill, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold rounded-full border border-zinc-200 dark:border-zinc-700"
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-sm text-zinc-500">Chưa thêm kỹ năng nào.</p>
            )}
          </div>
        </div>
      </div>

      {/* CỘT PHẢI: BÀI ĐÃ ĐĂNG, MÔN HỌC & THÀNH TÍCH */}
      <div className="md:col-span-2 space-y-6">
        {/* Bài viết công khai gần đây */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center">
              <FileText className="w-5 h-5 mr-2 text-indigo-500" />
              Bài viết gần đây
            </h2>
            <span className="text-xs text-zinc-500">
              {profile.publicPostCount} bài công khai
            </span>
          </div>

          {profile.posts?.length > 0 ? (
            <div className="space-y-3">
              {profile.posts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${post.type === "QA"
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                          : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          }`}
                      >
                        {post.type === "QA" ? "Hỏi đáp" : "Bài viết"}
                      </span>
                      {post.type === "QA" && post.isResolved && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Đã giải quyết
                        </span>
                      )}

                      <span className="text-xs text-zinc-500">
                        {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        {post._count?.reactions ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5" />
                        {post._count?.comments ?? 0}
                      </span>
                    </div>
                  </div>

                  <Link href={`/posts/${post.id}`} className="block group space-y-1.5">
                    <h3 className="font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {post.title}
                    </h3>
                    <PostTextPreview html={post.content} />
                  </Link>

                  {post.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {post.tags.map((tag) => (
                        <TagBadge key={tag.id} name={tag.name} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {isOwner && (
                <p className="text-xs text-zinc-500 pt-1">
                  Chỉ hiển thị tối đa 5 bài viết công khai gần nhất (các bài ẩn
                  danh không xuất hiện ở đây).
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              Chưa có bài viết công khai nào.
            </p>
          )}
        </div>

        {/* Môn học & Điểm số */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center">
              <BookOpen className="w-6 h-6 mr-2 text-blue-500" /> Lịch sử Môn học
            </h2>
            {isOwner && onAddEnrollment && (
              <button
                type="button"
                onClick={() => {
                  setShowEnForm((prev) => !prev);
                  setEnError(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showEnForm ? "Đóng" : "Thêm môn học"}</span>
              </button>
            )}
          </div>

          {isOwner && showEnForm && (
            <form
              onSubmit={handleCreateEnrollment}
              className="mb-5 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3"
            >
              {enError && (
                <p className="text-xs text-red-500 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{enError}</span>
                </p>
              )}
              <CourseSelect
                courses={courses || []}
                value={enCourseId}
                onChange={setEnCourseId}
                placeholder="-- Chọn môn học --"
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={40}
                  placeholder="Học kỳ (VD: HK1 2025-2026)"
                  value={enSemester}
                  onChange={(e) => setEnSemester(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  maxLength={10}
                  placeholder="Điểm (VD: A, B+, 8.5 - tùy chọn)"
                  value={enGrade}
                  onChange={(e) => setEnGrade(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href="/courses"
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Chưa thấy môn học? Tạo mới tại trang Môn học →
                </Link>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEnForm(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={enSaving}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white cursor-pointer"
                  >
                    {enSaving ? "Đang lưu..." : "Lưu học phần"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {enEditError && (
            <p className="text-xs text-red-500 flex items-center gap-1.5 mb-3">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{enEditError}</span>
            </p>
          )}

          {profile.enrollments?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-zinc-600 dark:text-zinc-300">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-xs uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Mã Môn</th>
                    <th className="px-4 py-3">Tên Môn Học</th>
                    <th className="px-4 py-3">Học Kỳ</th>
                    <th className="px-4 py-3 text-center">Điểm</th>
                    {isOwner && (
                      <th className="px-3 py-3 rounded-tr-lg text-right">
                        Thao tác
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {profile.enrollments.map((en) => {
                    const isEditingRow = editingEnId === en.id;
                    return (
                      <tr
                        key={en.id}
                        className="border-b border-zinc-100 dark:border-zinc-800 last:border-0"
                      >
                        <td className="px-4 py-3 font-medium">
                          <Link
                            href={`/courses/${en.course.id}`}
                            className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            {en.course.code}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {en.course.name}
                        </td>
                        <td className="px-4 py-3">
                          {isEditingRow ? (
                            <input
                              type="text"
                              maxLength={40}
                              value={editEnSemester}
                              onChange={(e) => setEditEnSemester(e.target.value)}
                              className="w-36 px-2 py-1 rounded-md bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          ) : (
                            en.semester
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isEditingRow ? (
                            <input
                              type="text"
                              maxLength={10}
                              value={editEnGrade}
                              placeholder="-"
                              onChange={(e) => setEditEnGrade(e.target.value)}
                              className="w-16 px-2 py-1 text-center rounded-md bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          ) : (
                            <span className="inline-block px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded-md font-bold">
                              {en.grade || "-"}
                            </span>
                          )}
                        </td>
                        {isOwner && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {isEditingRow ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={enEditSaving}
                                  onClick={() => handleSaveEnrollmentEdit(en.id)}
                                  className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 dark:hover:bg-green-950/40 disabled:opacity-50 cursor-pointer"
                                  title="Lưu"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={enEditSaving}
                                  onClick={() => {
                                    setEditingEnId(null);
                                    setEnEditError(null);
                                  }}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                                  title="Hủy"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEnEditError(null);
                                    setEditingEnId(en.id);
                                    setEditEnSemester(en.semester);
                                    setEditEnGrade(en.grade || "");
                                  }}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-blue-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                  title="Sửa học phần"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingEnId === en.id}
                                  onClick={() => handleDeleteEn(en.id)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 transition-colors cursor-pointer"
                                  title="Xóa học phần"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Chưa có dữ liệu môn học.</p>
          )}
        </div>

        {/* Thành tích */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center">
              <Medal className="w-6 h-6 mr-2 text-purple-500" /> Thành tựu &
              Giải thưởng
            </h2>
            {isOwner && onAddAchievement && (
              <button
                type="button"
                onClick={() => {
                  setShowAchForm((prev) => !prev);
                  setAchError(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:hover:bg-purple-900/60 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAchForm ? "Đóng" : "Thêm thành tích"}</span>
              </button>
            )}
          </div>

          {isOwner && showAchForm && (
            <form
              onSubmit={handleCreateAchievement}
              className="mb-5 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3"
            >
              {achError && (
                <p className="text-xs text-red-500 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{achError}</span>
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Tên thành tích (VD: Giải Nhất Hackathon)"
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
                <input
                  type="date"
                  value={achDate}
                  onChange={(e) => setAchDate(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <textarea
                rows={2}
                maxLength={500}
                placeholder="Mô tả ngắn (không bắt buộc)..."
                value={achDesc}
                onChange={(e) => setAchDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm outline-none focus:ring-2 focus:ring-purple-500 resize-y"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAchForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={achSaving}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white cursor-pointer"
                >
                  {achSaving ? "Đang lưu..." : "Lưu thành tích"}
                </button>
              </div>
            </form>
          )}

          {profile.achievements?.length > 0 ? (
            <div className="space-y-4">
              {profile.achievements.map((ach) => (
                <div
                  key={ach.id}
                  className="flex gap-4 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-800"
                >
                  <div className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center shrink-0">
                    <Medal className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-zinc-900 dark:text-zinc-100">
                      {ach.title}
                    </h3>
                    {ach.date && (
                      <p className="text-xs text-zinc-500 mb-1">
                        {new Date(ach.date).toLocaleDateString("vi-VN")}
                      </p>
                    )}
                    {ach.description && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        {ach.description}
                      </p>
                    )}
                  </div>
                  {isOwner && onDeleteAchievement && (
                    <button
                      type="button"
                      disabled={deletingAchId === ach.id}
                      onClick={() => handleDeleteAch(ach.id)}
                      className="self-start p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 transition-colors cursor-pointer"
                      aria-label={`Xóa thành tích ${ach.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              Chưa có thành tích nào được ghi nhận.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}