"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import Avatar from "@/components/Avatar";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { CommentItem } from "@/lib/posts";

interface CommentSectionProps {
  postId: string;
  accessToken: string;
  currentUserId: string;
  onCountChange: (delta: number) => void;
  onNotify?: (text: string, type: "success" | "error") => void;
}

export default function CommentSection({
  postId,
  accessToken,
  currentUserId,
  onCountChange,
  onNotify,
}: CommentSectionProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentContent, setCommentContent] = useState("");
  const [isCommentAnon, setIsCommentAnon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editAnon, setEditAnon] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadComments = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(
          `/comments?postId=${encodeURIComponent(postId)}`,
          {},
          accessToken
        );
        if (!active) return;
        if (!res.ok) {
          setError(await getErrorMessage(res, "Không thể tải bình luận."));
          return;
        }
        setComments(await res.json());
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (active) setError("Mất kết nối khi tải bình luận.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadComments();
    return () => {
      active = false;
    };
  }, [postId, accessToken]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentContent.trim()) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch(
        "/comments",
        {
          method: "POST",
          body: JSON.stringify({
            content: commentContent.trim(),
            postId,
            isAnonymous: isCommentAnon,
          }),
        },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể gửi bình luận."));
        return;
      }

      const created: CommentItem = await res.json();
      setComments((prev) => [...prev, created]);
      setCommentContent("");
      setIsCommentAnon(false);
      onCountChange(1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi gửi bình luận.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (comment: CommentItem) => {
    setConfirmDeleteId(null);
    setError(null);
    setEditingId(comment.id);
    setEditContent(comment.content);
    setEditAnon(comment.isAnonymous);
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editContent.trim()) {
      setError("Nội dung bình luận không được để trống.");
      return;
    }

    setEditSaving(true);
    setError(null);
    try {
      const res = await apiFetch(
        `/comments/${encodeURIComponent(commentId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            content: editContent.trim(),
            isAnonymous: editAnon,
          }),
        },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể sửa bình luận."));
        return;
      }

      const updated: CommentItem = await res.json();
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? updated : c))
      );
      setEditingId(null);
      onNotify?.("Đã cập nhật bình luận.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi sửa bình luận.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    setError(null);
    try {
      const res = await apiFetch(
        `/comments/${encodeURIComponent(commentId)}`,
        { method: "DELETE" },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể xóa bình luận."));
        return;
      }

      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setConfirmDeleteId(null);
      onCountChange(-1);
      onNotify?.("Đã xóa bình luận.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi xóa bình luận.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="px-6 py-4 bg-zinc-50 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800">
      <div className="space-y-4 mb-5">
        {loading ? (
          <div className="flex justify-center py-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
          </div>
        ) : comments.length === 0 && !error ? (
          <p className="text-sm text-center text-zinc-500 italic">
            Chưa có bình luận nào. Hãy là người đầu tiên!
          </p>
        ) : (
          comments.map((comment) => {
            const profileHref =
              !comment.isAnonymous &&
              comment.author?.id &&
              comment.author.id !== "hidden"
                ? comment.author.id === currentUserId
                  ? "/profile"
                  : `/users/${comment.author.id}`
                : null;

            const isEditing = editingId === comment.id;
            const isConfirmingDelete = confirmDeleteId === comment.id;

            return (
              <div key={comment.id} className="flex space-x-3">
                {profileHref ? (
                  <Link href={profileHref} className="mt-1 shrink-0">
                    <Avatar
                      username={comment.author?.username}
                      avatarUrl={comment.author?.avatarUrl}
                      size="sm"
                    />
                  </Link>
                ) : (
                  <Avatar isAnonymous size="sm" className="mt-1" />
                )}

                <div className="flex-1 min-w-0 bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {profileHref ? (
                        <Link
                          href={profileHref}
                          className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate"
                        >
                          {comment.author?.username}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-zinc-500 truncate">
                          {comment.author?.username}
                        </span>
                      )}
                      {comment.isAnonymous && comment.isOwner && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                          của bạn
                        </span>
                      )}
                      <span className="text-[10px] text-zinc-400">
                        {new Date(comment.createdAt).toLocaleTimeString(
                          "vi-VN",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </span>
                    </div>

                    {comment.isOwner && !isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === comment.id}
                              onClick={() => handleDelete(comment.id)}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white cursor-pointer"
                            >
                              {deletingId === comment.id
                                ? "Đang xóa..."
                                : "Xác nhận"}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === comment.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
                            >
                              Hủy
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(comment)}
                              className="p-1 rounded-md text-zinc-400 hover:text-blue-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              aria-label="Sửa bình luận"
                              title="Sửa bình luận"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(comment.id);
                              }}
                              className="p-1 rounded-md text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                              aria-label="Xóa bình luận"
                              title="Xóa bình luận"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 mt-2">
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape" && !editSaving) {
                            setEditingId(null);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-sm outline-none focus:border-blue-500 resize-y"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-zinc-500 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editAnon}
                            onChange={(e) => setEditAnon(e.target.checked)}
                            className="w-3.5 h-3.5 rounded accent-blue-600"
                          />
                          <span>Ẩn danh</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={editSaving}
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1 rounded-lg text-xs font-medium bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={editSaving || !editContent.trim()}
                            onClick={() => handleSaveEdit(comment.id)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white cursor-pointer"
                          >
                            {editSaving ? "Đang lưu..." : "Lưu"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap break-words">
                      {comment.content}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <p className="text-xs text-red-500 mb-3 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <form onSubmit={handleCreate} className="flex flex-col space-y-3">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            maxLength={2000}
            placeholder="Viết bình luận..."
            value={commentContent}
            onChange={(e) => setCommentContent(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none text-sm focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={submitting || !commentContent.trim()}
            className="p-2.5 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <label className="flex items-center space-x-2 cursor-pointer text-xs text-zinc-500 ml-2">
          <input
            type="checkbox"
            checked={isCommentAnon}
            onChange={(e) => setIsCommentAnon(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-zinc-300 accent-blue-600"
          />
          <span>Bình luận ẩn danh</span>
        </label>
      </form>
    </div>
  );
}