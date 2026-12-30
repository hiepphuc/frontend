"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, Loader2, Trash2, X } from "lucide-react";
import Avatar from "@/components/Avatar";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { uploadToAttachments } from "@/lib/storage";
import { UserProfile } from "@/lib/profile";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_SKILLS = 20;

interface EditProfileModalProps {
  profile: UserProfile;
  accessToken: string;
  onClose: () => void;
  onSaved: (updated: UserProfile) => void;
}

export default function EditProfileModal({
  profile,
  accessToken,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const [username, setUsername] = useState(profile.username || "");
  const [studentId, setStudentId] = useState(profile.studentId || "");
  const [major, setMajor] = useState(profile.major || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl || "");
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl || "");
  const [skills, setSkills] = useState<string[]>(profile.skills || []);
  const [skillInput, setSkillInput] = useState("");

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!avatarFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  const displayedAvatar = previewUrl
    ? previewUrl
    : removeAvatar
      ? null
      : profile.avatarUrl;

  const handleAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn file ảnh (JPG, PNG, WebP, GIF...).");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setError("Ảnh đại diện tối đa 5 MB.");
      return;
    }

    setError(null);
    setAvatarFile(file);
    setRemoveAvatar(false);
  };

  const addSkills = (rawItems: string[]) => {
    const next = [...skills];
    const seen = new Set(next.map((s) => s.toLowerCase()));

    for (const raw of rawItems) {
      if (next.length >= MAX_SKILLS) break;
      const clean = raw.trim().replace(/\s+/g, " ").slice(0, 30);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        next.push(clean);
      }
    }
    if (next.length !== skills.length) setSkills(next);
  };

  const handleSkillChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw.includes(",")) {
      const parts = raw.split(",");
      addSkills(parts.slice(0, -1));
      setSkillInput(parts[parts.length - 1]);
      return;
    }
    setSkillInput(raw);
  };

  const handleSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (skillInput.trim()) {
        addSkills([skillInput]);
        setSkillInput("");
      }
    } else if (e.key === "Backspace" && !skillInput && skills.length > 0) {
      setSkills((prev) => prev.slice(0, -1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 2) {
      setError("Tên hiển thị phải từ 2 ký tự trở lên.");
      return;
    }

    setSaving(true);
    try {
      let avatarUrlPayload: string | null | undefined = undefined;
      if (avatarFile) {
        const uploaded = await uploadToAttachments(avatarFile, "avatars");
        avatarUrlPayload = uploaded.url;
      } else if (removeAvatar) {
        avatarUrlPayload = null;
      }

      const payload: Record<string, any> = {
        username: username.trim(),
        studentId: studentId.trim() || null,
        major: major.trim() || null,
        bio: bio.trim() || null,
        githubUrl: githubUrl.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        skills,
      };
      if (avatarUrlPayload !== undefined) {
        payload.avatarUrl = avatarUrlPayload;
      }

      const res = await apiFetch(
        "/users/me",
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể cập nhật hồ sơ."));
        return;
      }

      const updated: UserProfile = await res.json();
      onSaved(updated);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) return;
      setError(err?.message || "Đã có lỗi xảy ra khi lưu hồ sơ.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
            Chỉnh sửa hồ sơ
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl text-sm bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Ảnh đại diện */}
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <Avatar
              username={username || profile.username}
              avatarUrl={displayedAvatar}
              size="xl"
              className="shadow-md"
            />
            <div className="space-y-2 text-center sm:text-left">
              <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Đổi ảnh đại diện</span>
                </button>
                {displayedAvatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarFile(null);
                      setRemoveAvatar(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Gỡ ảnh</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Hỗ trợ JPG, PNG, WebP, GIF (tối đa 5 MB). Ảnh sẽ tải lên khi bấm
                Lưu thay đổi.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarPick}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Tên hiển thị *
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={30}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Mã số sinh viên
              </span>
              <input
                type="text"
                maxLength={30}
                placeholder="VD: 21520001"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Chuyên ngành
            </span>
            <input
              type="text"
              maxLength={100}
              placeholder="VD: Kỹ thuật Phần mềm"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Giới thiệu bản thân
              </span>
              <span className="text-xs text-zinc-500">{bio.length}/500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              placeholder="Chia sẻ ngắn về sở thích học thuật, dự án đang làm..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-y"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                GitHub
              </span>
              <input
                type="url"
                placeholder="https://github.com/username"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                LinkedIn
              </span>
              <input
                type="url"
                placeholder="https://linkedin.com/in/username"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>

          {/* Kỹ năng */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Kỹ năng nổi bật
              </span>
              <span className="text-xs text-zinc-500">
                {skills.length}/{MAX_SKILLS}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus-within:ring-2 focus-within:ring-blue-500">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-200/80 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() =>
                      setSkills((prev) => prev.filter((s) => s !== skill))
                    }
                    className="hover:text-red-500"
                    aria-label={`Xóa kỹ năng ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {skills.length < MAX_SKILLS && (
                <input
                  type="text"
                  value={skillInput}
                  onChange={handleSkillChange}
                  onKeyDown={handleSkillKeyDown}
                  placeholder="Nhập kỹ năng (React, Figma...) rồi nhấn Enter"
                  className="flex-1 min-w-[160px] bg-transparent text-sm outline-none text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                />
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Nhấn Enter hoặc dấu phẩy (,) để thêm kỹ năng.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{saving ? "Đang lưu..." : "Lưu thay đổi"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}