"use client";

import { useEffect, useState } from "react";
import { AlertCircle, FileText, Loader2, Paperclip, X } from "lucide-react";
import RedditEditor from "@/components/RedditEditor";
import TagInput from "@/components/TagInput";
import CourseSelect from "@/components/CourseSelect";
import { CourseItem } from "@/lib/courses";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { uploadToAttachments } from "@/lib/storage";
import {
  hasContentOrDocs,
  isImageFile,
  PostDocument,
  PostItem,
} from "@/lib/posts";

interface EditPostModalProps {
  post: PostItem;
  accessToken: string;
  courses?: CourseItem[];
  onClose: () => void;
  onSaved: (updated: PostItem) => void;
}

export default function EditPostModal({
  post,
  accessToken,
  courses,
  onClose,
  onSaved,
}: EditPostModalProps) {
  const [postType, setPostType] = useState<"DISCUSSION" | "QA">(post.type);
  const [title, setTitle] = useState(post.title);
  const [content, setContent] = useState(post.content);
  const [courseId, setCourseId] = useState<string>(
    post.courseId || post.course?.id || ""
  );
  const [courseList, setCourseList] = useState<CourseItem[]>(courses ?? []);
  const [tags, setTags] = useState<string[]>(post.tags.map((t) => t.name));
  const [isAnonymous, setIsAnonymous] = useState(post.isAnonymous);

  const [existingDocs, setExistingDocs] = useState<PostDocument[]>(
    post.documents || []
  );
  const [newFiles, setNewFiles] = useState<File[]>([]);

  const [saving, setSaving] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (courses !== undefined) {
      setCourseList(courses);
      return;
    }
    let active = true;
    apiFetch("/courses", {}, accessToken)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active && Array.isArray(data)) setCourseList(data);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [courses, accessToken]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  const handleUploadInlineImage = async (file: File): Promise<string | null> => {
    try {
      const uploaded = await uploadToAttachments(file, "post-images");
      return uploaded.url;
    } catch (err: any) {
      setError(`Tải ảnh lên thất bại: ${err?.message || "Lỗi không xác định"}`);
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Tiêu đề bài viết không được để trống.");
      return;
    }
    if (!hasContentOrDocs(content, existingDocs.length + newFiles.length)) {
      setError("Vui lòng nhập nội dung hoặc đính kèm ít nhất 1 file.");
      return;
    }

    setSaving(true);
    try {
      const uploadedNewDocs = [];
      if (newFiles.length > 0) {
        setStatusText("Đang tải file mới lên...");
        for (const file of newFiles) {
          try {
            uploadedNewDocs.push(await uploadToAttachments(file, "post-docs"));
          } catch (err: any) {
            setError(`Lỗi tải file "${file.name}": ${err?.message}`);
            return;
          }
        }
      }

      setStatusText("Đang lưu thay đổi...");
      const res = await apiFetch(
        `/posts/${encodeURIComponent(post.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: title.trim(),
            content,
            type: postType,
            isAnonymous,
            courseId: courseId || null,
            tags,
            keepDocumentIds: existingDocs.map((doc) => doc.id),
            newDocuments: uploadedNewDocs,
          }),
        },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể cập nhật bài viết."));
        return;
      }

      const updated: PostItem = await res.json();
      onSaved(updated);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) return;
      setError(err?.message || "Mất kết nối khi lưu bài viết.");
    } finally {
      setStatusText(null);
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
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
            Chỉnh sửa bài viết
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl text-sm bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPostType("DISCUSSION")}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${postType === "DISCUSSION"
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
            >
              ✏️ Bài viết
            </button>
            <button
              type="button"
              onClick={() => setPostType("QA")}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${postType === "QA"
                  ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
            >
              ❓ Hỏi đáp
            </button>
          </div>

          {post.type === "QA" && post.isResolved && postType === "DISCUSSION" && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Chuyển sang Bài viết sẽ gỡ trạng thái câu trả lời được chấp nhận.
            </p>
          )}

          <input
            type="text"
            required
            maxLength={300}
            placeholder={
              postType === "QA" ? "Câu hỏi của bạn là gì?" : "Tiêu đề bài viết..."
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />

          <CourseSelect
            courses={courseList}
            value={courseId}
            onChange={setCourseId}
            placeholder="-- Không gắn môn học --"
          />
          <TagInput value={tags} onChange={setTags} accessToken={accessToken} />

          {/* Tài liệu đính kèm hiện có & thêm mới */}
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-zinc-500">Tài liệu đính kèm</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium cursor-pointer transition-colors">
                <Paperclip className="w-3.5 h-3.5" />
                <span>Thêm file mới</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      setNewFiles((prev) => [
                        ...prev,
                        ...Array.from(e.target.files!),
                      ]);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            {existingDocs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {existingDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-2.5 py-1 rounded-lg text-xs"
                  >
                    {isImageFile(doc.fileName) ? (
                      <img
                        src={doc.url}
                        alt={doc.fileName}
                        className="w-6 h-6 rounded object-cover shrink-0"
                      />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    )}
                    <span className="truncate max-w-44">{doc.fileName}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setExistingDocs((prev) =>
                          prev.filter((d) => d.id !== doc.id)
                        )
                      }
                      className="hover:text-red-500"
                      aria-label={`Gỡ file ${doc.fileName}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {newFiles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {newFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-3 py-1 rounded-full text-xs font-medium"
                  >
                    <FileText className="w-3 h-3" />
                    <span className="truncate max-w-44">{file.name}</span>
                    <span className="opacity-70">(mới)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="hover:text-red-500"
                      aria-label={`Bỏ file ${file.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {existingDocs.length === 0 && newFiles.length === 0 && (
              <p className="text-xs text-zinc-400 text-center">
                Chưa có tài liệu đính kèm.
              </p>
            )}
          </div>

          <RedditEditor
            value={content}
            onChange={setContent}
            placeholder="Nội dung bài viết..."
            onUploadImage={handleUploadInlineImage}
          />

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
              {statusText && (
                <span className="text-xs text-blue-500">{statusText}</span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-50 text-sm font-semibold transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{saving ? "Đang lưu..." : "Lưu thay đổi"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}