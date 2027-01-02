"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import PostCard from "@/components/PostCard";
import EditPostModal from "@/components/EditPostModal";
import ConfirmDeleteModal from "@/components/ConfirmDeleteModal";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { PostItem } from "@/lib/posts";

type Toast = { text: string; type: "success" | "error" } | null;

export default function PostDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();

  const postId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [post, setPost] = useState<PostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [toast, setToast] = useState<Toast>(null);

  const showToast = (text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !postId || !token) return;
    let active = true;

    const loadPost = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(
          `/posts/${encodeURIComponent(postId)}`,
          {},
          token
        );
        if (!active) return;
        if (!res.ok) {
          setError(await getErrorMessage(res, "Không thể tải bài viết."));
          return;
        }
        setPost(await res.json());
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (active) setError("Mất kết nối tới máy chủ khi tải bài viết.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPost();
    return () => {
      active = false;
    };
  }, [postId, currentUserId]);

  const handleReact = async (targetPostId: string, reactionType: string) => {
    if (!session || !post) return;
    const userId = session.user.id;
    const previousPost = post;

    const existingIdx = post.reactions.findIndex((r) => r.userId === userId);
    const nextReactions = [...post.reactions];

    if (existingIdx !== -1) {
      if (nextReactions[existingIdx].type === reactionType) {
        nextReactions.splice(existingIdx, 1);
      } else {
        nextReactions[existingIdx] = {
          ...nextReactions[existingIdx],
          type: reactionType,
        };
      }
    } else {
      nextReactions.push({
        id: "temp-id",
        userId,
        postId: targetPostId,
        type: reactionType,
      });
    }

    setPost({ ...post, reactions: nextReactions });

    try {
      const res = await apiFetch(
        `/posts/${encodeURIComponent(targetPostId)}/react`,
        {
          method: "POST",
          body: JSON.stringify({ type: reactionType }),
        },
        session.access_token
      );
      if (!res.ok) {
        setPost(previousPost);
        showToast(
          await getErrorMessage(res, "Không thể gửi tương tác. Vui lòng thử lại."),
          "error"
        );
      }
    } catch (err) {
      setPost(previousPost);
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối khi gửi tương tác.", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!session || !post) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiFetch(
        `/posts/${encodeURIComponent(post.id)}`,
        { method: "DELETE" },
        session.access_token
      );
      if (!res.ok) {
        setDeleteError(await getErrorMessage(res, "Không thể xóa bài viết."));
        return;
      }
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setDeleteError("Mất kết nối khi xóa bài viết.");
    } finally {
      setDeleting(false);
    }
  };

  if (!session) return null;

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6 font-sans pb-20">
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
      ) : error || !post ? (
        <div className="p-10 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
          <p className="text-red-500 font-medium">
            {error || "Bài viết không tồn tại."}
          </p>
          <Link
            href="/"
            className="inline-block text-sm text-blue-600 dark:text-blue-400 hover:underline"
          >
            Về trang chủ
          </Link>
        </div>
      ) : (
        <PostCard
          post={post}
          currentUserId={session.user.id}
          accessToken={session.access_token}
          isDetailView
          onTagClick={(tagName) =>
            router.push(`/?tag=${encodeURIComponent(tagName)}`)
          }
          onReact={handleReact}
          onEditClick={() => setShowEditModal(true)}
          onDeleteClick={() => {
            setDeleteError(null);
            setShowDeleteModal(true);
          }}
          onCommentCountChange={(_id, delta) =>
            setPost((prev) =>
              prev
                ? {
                    ...prev,
                    _count: {
                      ...prev._count,
                      comments: Math.max(0, (prev._count?.comments || 0) + delta),
                    },
                  }
                : prev
            )
          }
          onNotify={showToast}
          onAcceptedAnswerChange={(_id, data) =>
            setPost((prev) =>
              prev
                ? {
                    ...prev,
                    isResolved: data.isResolved,
                    acceptedCommentId: data.acceptedCommentId,
                  }
                : prev
            )
          }
        />
      )}

      {showEditModal && post && (
        <EditPostModal
          post={post}
          accessToken={session.access_token}
          onClose={() => setShowEditModal(false)}
          onSaved={(updated) => {
            setPost(updated);
            setShowEditModal(false);
            showToast("Đã cập nhật bài viết!", "success");
          }}
        />
      )}

      {showDeleteModal && post && (
        <ConfirmDeleteModal
          title="Xóa bài viết?"
          description={`Bạn chắc chắn muốn xóa "${post.title}"? Toàn bộ bình luận, tương tác và tài liệu đính kèm của bài viết này cũng sẽ bị xóa vĩnh viễn.`}
          loading={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) setShowDeleteModal(false);
          }}
          onConfirm={handleConfirmDelete}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl text-white text-sm shadow-lg ${
            toast.type === "error" ? "bg-red-600" : "bg-green-600"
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