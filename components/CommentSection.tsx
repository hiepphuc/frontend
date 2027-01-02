"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Loader2,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import Avatar from "@/components/Avatar";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import {
  AcceptAnswerResponse,
  CommentItem,
  DeleteCommentResponse,
} from "@/lib/posts";

interface CommentSectionProps {
  postId: string;
  accessToken: string;
  currentUserId: string;
  postType?: "DISCUSSION" | "QA";
  isPostOwner?: boolean;
  acceptedCommentId?: string | null;
  onAcceptedChange?: (data: {
    isResolved: boolean;
    acceptedCommentId: string | null;
  }) => void;
  onCountChange: (delta: number) => void;
  onNotify?: (text: string, type: "success" | "error") => void;
}

function formatCommentTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return `${date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  })} ${date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function collectSubtreeIds(list: CommentItem[], rootId: string): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const item of list) {
    if (!item.parentId) continue;
    const bucket = childrenByParent.get(item.parentId);
    if (bucket) {
      bucket.push(item.id);
    } else {
      childrenByParent.set(item.parentId, [item.id]);
    }
  }

  const removed = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = childrenByParent.get(current);
    if (!children) continue;
    for (const childId of children) {
      if (!removed.has(childId)) {
        removed.add(childId);
        queue.push(childId);
      }
    }
  }
  return removed;
}

export default function CommentSection({
  postId,
  accessToken,
  currentUserId,
  postType = "DISCUSSION",
  isPostOwner = false,
  acceptedCommentId = null,
  onAcceptedChange,
  onCountChange,
  onNotify,
}: CommentSectionProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentContent, setCommentContent] = useState("");
  const [isCommentAnon, setIsCommentAnon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replyAnon, setReplyAnon] = useState(false);
  const [replySubmitting, setReplySubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editAnon, setEditAnon] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [expandedOverrides, setExpandedOverrides] = useState<
    Record<string, boolean>
  >({});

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

  const { rootComments, childrenByParent, acceptedAncestorIds } =
    useMemo(() => {
      const byId = new Map<string, CommentItem>();
      for (const c of comments) {
        byId.set(c.id, c);
      }

      const children = new Map<string, CommentItem[]>();
      const roots: CommentItem[] = [];

      for (const c of comments) {
        if (c.parentId && byId.has(c.parentId)) {
          const bucket = children.get(c.parentId);
          if (bucket) bucket.push(c);
          else children.set(c.parentId, [c]);
        } else {
          roots.push(c);
        }
      }

      const ancestors = new Set<string>();
      let acceptedRootId: string | null = null;

      if (
        postType === "QA" &&
        acceptedCommentId &&
        byId.has(acceptedCommentId)
      ) {
        let current = byId.get(acceptedCommentId);
        const visited = new Set<string>();
        while (current && !visited.has(current.id)) {
          visited.add(current.id);
          if (current.parentId && byId.has(current.parentId)) {
            ancestors.add(current.parentId);
            current = byId.get(current.parentId);
          } else {
            acceptedRootId = current.id;
            break;
          }
        }
      }

      if (acceptedRootId) {
        const idx = roots.findIndex((r) => r.id === acceptedRootId);
        if (idx > 0) {
          const [acceptedRoot] = roots.splice(idx, 1);
          roots.unshift(acceptedRoot);
        }
      }

      return {
        rootComments: roots,
        childrenByParent: children,
        acceptedAncestorIds: ancestors,
      };
    }, [comments, postType, acceptedCommentId]);

  const isRepliesExpanded = (commentId: string, directReplyCount: number) => {
    if (commentId in expandedOverrides) return expandedOverrides[commentId];
    if (acceptedAncestorIds.has(commentId)) return true;
    return directReplyCount <= 2;
  };

  const toggleReplies = (commentId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [commentId]: !currentlyExpanded,
    }));
  };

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
            parentId: null,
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

  const startReply = (comment: CommentItem) => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setError(null);
    if (replyingToId === comment.id) {
      setReplyingToId(null);
      return;
    }
    setReplyingToId(comment.id);
    setReplyContent("");
    setReplyAnon(false);
  };

  const handleCreateReply = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!replyContent.trim()) return;
    setError(null);
    setReplySubmitting(true);

    try {
      const res = await apiFetch(
        "/comments",
        {
          method: "POST",
          body: JSON.stringify({
            content: replyContent.trim(),
            postId,
            isAnonymous: replyAnon,
            parentId,
          }),
        },
        accessToken
      );

      if (!res.ok) {
        setError(await getErrorMessage(res, "Không thể gửi phản hồi."));
        return;
      }

      const created: CommentItem = await res.json();
      setComments((prev) => [...prev, created]);
      setExpandedOverrides((prev) => ({ ...prev, [parentId]: true }));
      setReplyingToId(null);
      setReplyContent("");
      setReplyAnon(false);
      onCountChange(1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi gửi phản hồi.");
    } finally {
      setReplySubmitting(false);
    }
  };

  const startEdit = (comment: CommentItem) => {
    setConfirmDeleteId(null);
    setReplyingToId(null);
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

      const data: DeleteCommentResponse = await res.json();
      const removedIds = collectSubtreeIds(comments, commentId);

      setComments((prev) => prev.filter((c) => !removedIds.has(c.id)));
      setConfirmDeleteId(null);
      if (replyingToId && removedIds.has(replyingToId)) setReplyingToId(null);
      if (editingId && removedIds.has(editingId)) setEditingId(null);

      onCountChange(-Math.max(1, data.deletedCount ?? removedIds.size));

      if (postType === "QA" && data.acceptedCommentId !== acceptedCommentId) {
        onAcceptedChange?.({
          isResolved: data.isResolved,
          acceptedCommentId: data.acceptedCommentId,
        });
      }

      onNotify?.("Đã xóa bình luận.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi xóa bình luận.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleAccept = async (commentId: string) => {
    if (acceptingId) return;
    setAcceptingId(commentId);
    setError(null);

    const isCurrentlyAccepted = acceptedCommentId === commentId;
    const nextCommentId = isCurrentlyAccepted ? null : commentId;

    try {
      const res = await apiFetch(
        `/posts/${encodeURIComponent(postId)}/accept-answer`,
        {
          method: "PATCH",
          body: JSON.stringify({ commentId: nextCommentId }),
        },
        accessToken
      );

      if (!res.ok) {
        setError(
          await getErrorMessage(res, "Không thể cập nhật câu trả lời được chấp nhận.")
        );
        return;
      }

      const data: AcceptAnswerResponse = await res.json();
      onAcceptedChange?.({
        isResolved: data.isResolved,
        acceptedCommentId: data.acceptedCommentId,
      });
      onNotify?.(
        data.acceptedCommentId
          ? "Đã đánh dấu câu trả lời được chấp nhận!"
          : "Đã bỏ đánh dấu câu trả lời.",
        "success"
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError("Mất kết nối khi cập nhật đáp án.");
    } finally {
      setAcceptingId(null);
    }
  };

  const renderCommentNode = (
    comment: CommentItem,
    depth: number,
    parentAuthorName?: string
  ): React.ReactNode => {
    const profileHref =
      !comment.isAnonymous &&
        comment.author?.id &&
        comment.author.id !== "hidden"
        ? comment.author.id === currentUserId
          ? "/profile"
          : `/users/${comment.author.id}`
        : null;

    const isEditing = editingId === comment.id;
    const isReplying = replyingToId === comment.id;
    const isConfirmingDelete = confirmDeleteId === comment.id;
    const isAccepted = postType === "QA" && acceptedCommentId === comment.id;
    const directReplies = childrenByParent.get(comment.id) ?? [];
    const totalDescendants =
      directReplies.length > 0
        ? collectSubtreeIds(comments, comment.id).size - 1
        : 0;
    const expanded = isRepliesExpanded(comment.id, directReplies.length);

    const indentClass =
      depth === 0
        ? ""
        : depth === 1
          ? "ml-6 sm:ml-10 pl-3 border-l-2 border-zinc-200 dark:border-zinc-800"
          : depth === 2
            ? "ml-4 sm:ml-6 pl-3 border-l-2 border-zinc-200 dark:border-zinc-800"
            : "mt-2.5";

    return (
      <div key={comment.id} className={indentClass}>
        <div className="flex space-x-2.5 sm:space-x-3">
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

          <div className="flex-1 min-w-0">
            <div
              className={`p-3 rounded-2xl border transition-colors ${isAccepted
                  ? "bg-emerald-50/75 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700"
                  : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800"
                }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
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

                  {isAccepted && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                      <CheckCircle2 className="w-3 h-3" />
                      Câu trả lời được chấp nhận
                    </span>
                  )}

                  <span className="text-[10px] text-zinc-400">
                    {formatCommentTime(comment.createdAt)}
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
                            : totalDescendants > 0
                              ? `Xóa (+${totalDescendants})`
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
                            setReplyingToId(null);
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

              {depth >= 2 && parentAuthorName && (
                <p className="text-[11px] text-zinc-400 mb-1 flex items-center gap-1">
                  <CornerDownRight className="w-3 h-3" />
                  <span>Trả lời {parentAuthorName}</span>
                </p>
              )}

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

            {!isEditing && (
              <div className="flex flex-wrap items-center gap-3 px-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => startReply(comment)}
                  className={`inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${isReplying
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-zinc-500 hover:text-blue-600 dark:hover:text-blue-400"
                    }`}
                >
                  <CornerDownRight className="w-3.5 h-3.5" />
                  <span>{isReplying ? "Hủy trả lời" : "Trả lời"}</span>
                </button>

                {postType === "QA" && isPostOwner && (
                  <button
                    type="button"
                    disabled={acceptingId !== null}
                    onClick={() => handleToggleAccept(comment.id)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${isAccepted
                        ? "text-emerald-700 dark:text-emerald-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                        : "text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                      }`}
                  >
                    {acceptingId === comment.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isAccepted ? "Bỏ chấp nhận" : "Chấp nhận đáp án"}</span>
                  </button>
                )}

                {directReplies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleReplies(comment.id, expanded)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {expanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Ẩn phản hồi</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Xem {totalDescendants} phản hồi</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {isReplying && (
              <form
                onSubmit={(e) => handleCreateReply(e, comment.id)}
                className="mt-2.5 ml-1 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    maxLength={2000}
                    placeholder={`Trả lời ${comment.author?.username || "bình luận"}...`}
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && !replySubmitting) {
                        setReplyingToId(null);
                      }
                    }}
                    className="flex-1 min-w-0 px-3 py-2 rounded-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 outline-none text-sm focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={replySubmitting || !replyContent.trim()}
                    className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                    aria-label="Gửi phản hồi"
                  >
                    {replySubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between px-1">
                  <label className="flex items-center gap-1.5 text-xs text-zinc-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replyAnon}
                      onChange={(e) => setReplyAnon(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-blue-600"
                    />
                    <span>Trả lời ẩn danh</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setReplyingToId(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {directReplies.length > 0 && expanded && (
          <div className="mt-2.5 space-y-2.5">
            {directReplies.map((reply) =>
              renderCommentNode(reply, depth + 1, comment.author?.username)
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="px-4 sm:px-6 py-4 bg-zinc-50 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800">
      <div className="space-y-4 mb-5">
        {loading ? (
          <div className="flex justify-center py-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
          </div>
        ) : rootComments.length === 0 && !error ? (
          <p className="text-sm text-center text-zinc-500 italic">
            {postType === "QA"
              ? "Chưa có câu trả lời nào. Hãy chia sẻ lời giải của bạn!"
              : "Chưa có bình luận nào. Hãy là người đầu tiên!"}
          </p>
        ) : (
          rootComments.map((comment) => renderCommentNode(comment, 0))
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
            placeholder={
              postType === "QA"
                ? "Viết câu trả lời hoặc gợi ý..."
                : "Viết bình luận..."
            }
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