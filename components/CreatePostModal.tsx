"use client";

import { useEffect, useState } from "react";
import { AlertCircle, FileText, Loader2, Paperclip, X } from "lucide-react";
import RedditEditor from "@/components/RedditEditor";
import TagInput from "@/components/TagInput";
import CourseSelect from "@/components/CourseSelect";
import CourseBadge from "@/components/CourseBadge";
import { CourseItem } from "@/lib/courses";
import { uploadToAttachments } from "@/lib/storage";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { hasContentOrDocs, PostItem } from "@/lib/posts";

interface CreatePostModalProps {
  accessToken: string;
  courses: CourseItem[];
  initialCourseId?: string;
  initialPostType?: "DISCUSSION" | "QA";
  onClose: () => void;
  onCreated: (created: PostItem) => void;
  onDraftSaved?: () => void;
}

type StatusMsg = { text: string; type: "info" | "success" | "error" } | null;

export default function CreatePostModal({
  accessToken,
  courses,
  initialCourseId,
  initialPostType,
  onClose,
  onCreated,
  onDraftSaved,
}: CreatePostModalProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [courseId, setCourseId] = useState(initialCourseId || "");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [postType, setPostType] = useState<"DISCUSSION" | "QA">(
    initialPostType || "DISCUSSION"
  );
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<StatusMsg>(null);

  const selectedCourse = courses.find((c) => c.id === courseId);

  useEffect(() => {
    const saved = localStorage.getItem("post_draft");
    if (saved) {
      try {
        const draft = JSON.parse(saved);
        if (draft.title) setTitle(draft.title);
        if (draft.content) setContent(draft.content);
        if (Array.isArray(draft.tags)) setTags(draft.tags);
        if (
          !initialPostType &&
          (draft.postType === "DISCUSSION" || draft.postType === "QA")
        ) {
          setPostType(draft.postType);
        }
        if (!initialCourseId && typeof draft.courseId === "string") {
          setCourseId(draft.courseId);
        }
        if (typeof draft.isAnonymous === "boolean") {
          setIsAnonymous(draft.isAnonymous);
        }
      } catch {
        localStorage.removeItem("post_draft");
      }
    }

    if (initialCourseId) setCourseId(initialCourseId);
    if (initialPostType) setPostType(initialPostType);
  }, [initialCourseId, initialPostType]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isUploading) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUploading, onClose]);

  const handleUploadInlineImage = async (file: File): Promise<string | null> => {
    try {
      const uploaded = await uploadToAttachments(file, "post-images");
      return uploaded.url;
    } catch (err: any) {
      setMessage({
        text: `Tải ảnh lên thất bại: ${err?.message || "Lỗi không xác định"}`,
        type: "error",
      });
      return null;
    }
  };

  const handleSaveDraft = () => {
    localStorage.setItem(
      "post_draft",
      JSON.stringify({
        title,
        content,
        tags,
        postType,
        isAnonymous,
        courseId,
      })
    );
    setMessage({
      text: "Đã lưu nháp tạm trên trình duyệt!",
      type: "success",
    });
    onDraftSaved?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setMessage({
        text: "Tiêu đề bài viết không được để trống!",
        type: "error",
      });
      return;
    }
    if (!hasContentOrDocs(content, selectedFiles.length)) {
      setMessage({
        text: "Vui lòng nhập nội dung hoặc đính kèm file!",
        type: "error",
      });
      return;
    }

    setIsUploading(true);
    const uploadedDocs = [];

    if (selectedFiles.length > 0) {
      setMessage({ text: "Đang tải file lên...", type: "info" });
      for (const file of selectedFiles) {
        try {
          uploadedDocs.push(await uploadToAttachments(file, "post-docs"));
        } catch (err: any) {
          setMessage({
            text: `Lỗi tải file "${file.name}": ${err?.message || "Lỗi không xác định"}`,
            type: "error",
          });
          setIsUploading(false);
          return;
        }
      }
    }

    setMessage({ text: "Đang lưu bài viết...", type: "info" });

    try {
      const res = await apiFetch(
        "/posts",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            content,
            isAnonymous,
            type: postType,
            documents: uploadedDocs,
            tags,
            courseId: courseId || undefined,
          }),
        },
        accessToken
      );

      if (!res.ok) {
        setMessage({
          text: await getErrorMessage(res, "Có lỗi khi lưu bài viết."),
          type: "error",
        });
        return;
      }

      const created: PostItem = await res.json();
      localStorage.removeItem("post_draft");
      onCreated(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setMessage({
        text: "Không thể kết nối tới máy chủ để đăng bài.",
        type: "error",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={() => {
        if (!isUploading) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
            {postType === "QA" ? "Đặt câu hỏi mới" : "Tạo bài viết mới"}
          </h2>
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPostType("DISCUSSION")}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${postType === "DISCUSSION"
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
            >
              ✏️ Bài viết
            </button>
            <button
              type="button"
              onClick={() => setPostType("QA")}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${postType === "QA"
                  ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
            >
              ❓ Hỏi đáp
            </button>
          </div>

          <input
            type="text"
            placeholder={
              postType === "QA"
                ? "Câu hỏi của bạn là gì?"
                : "Tiêu đề bài viết..."
            }
            required
            maxLength={300}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />

          <div className="space-y-2">
            <CourseSelect
              courses={courses}
              onChange={setCourseId}
              value={courseId}
            />
            {selectedCourse && (
              <CourseBadge course={selectedCourse} showName linkable={false} />
            )}
          </div>

          <TagInput value={tags} onChange={setTags} accessToken={accessToken} />

          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-4 text-center space-y-3">
            <p className="text-xs text-zinc-500">Tài liệu đính kèm (tùy chọn)</p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-sm font-medium cursor-pointer transition-colors">
              <Paperclip className="w-4 h-4" />
              <span>Thêm ảnh hoặc tài liệu</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    setSelectedFiles((prev) => [
                      ...prev,
                      ...Array.from(e.target.files!),
                    ]);
                  }
                  e.target.value = "";
                }}
              />
            </label>

            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-3 py-1 rounded-full text-xs font-medium"
                  >
                    <FileText className="w-3 h-3" />
                    <span className="truncate max-w-48">{file.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="hover:text-red-500 cursor-pointer"
                      aria-label={`Bỏ file ${file.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <RedditEditor
            value={content}
            onChange={setContent}
            onUploadImage={handleUploadInlineImage}
          />

          {message && (
            <div
              className={`flex items-start gap-2 p-3 rounded-xl text-sm border ${message.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300"
                  : message.type === "success"
                    ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-950/40 dark:border-green-900 dark:text-green-300"
                    : "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-300"
                }`}
            >
              {message.type === "error" && (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Đăng ẩn danh</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUploading}
                onClick={handleSaveDraft}
                className="px-5 py-2 rounded-full bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-50 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Lưu nháp
              </button>
              <button
                type="submit"
                disabled={isUploading}
                className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {isUploading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isUploading ? "Đang xử lý..." : "Đăng bài"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}