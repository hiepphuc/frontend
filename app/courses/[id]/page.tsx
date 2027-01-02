"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Loader2,
  PenSquare,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import PostCard from "@/components/PostCard";
import EditPostModal from "@/components/EditPostModal";
import ConfirmDeleteModal from "@/components/ConfirmDeleteModal";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { CourseItem } from "@/lib/courses";
import {
  PostFilter,
  PostItem,
  PostSort,
  PostsPageResponse,
  QaResolvedFilter
} from "@/lib/posts";

type Toast = { text: string; type: "success" | "error" } | null;

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();

  const courseId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [courseError, setCourseError] = useState<string | null>(null);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [filter, setFilter] = useState<PostFilter>("ALL");
  const [resolvedFilter, setResolvedFilter] = useState<QaResolvedFilter>("all");
  const [sort, setSort] = useState<PostSort>("newest");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);

  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [toast, setToast] = useState<Toast>(null);

  const showToast = useCallback((text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !courseId || !token) return;
    let active = true;

    const loadCourse = async () => {
      setCourseLoading(true);
      setCourseError(null);
      try {
        const res = await apiFetch(
          `/courses/${encodeURIComponent(courseId)}`,
          {},
          token
        );
        if (!active) return;
        if (!res.ok) {
          setCourseError(
            await getErrorMessage(res, "Không thể tải thông tin môn học.")
          );
          return;
        }
        setCourse(await res.json());
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (active) setCourseError("Mất kết nối khi tải thông tin môn học.");
      } finally {
        if (active) setCourseLoading(false);
      }
    };

    loadCourse();
    return () => {
      active = false;
    };
  }, [courseId, currentUserId]);

  const loadPosts = useCallback(
    async (
      token: string,
      pageNum: number,
      currentFilter: PostFilter,
      currentSort: PostSort,
      currentResolved: QaResolvedFilter,
      isReset: boolean
    ) => {
      if (!courseId) return;
      const reqId = ++requestIdRef.current;
      setIsFetching(true);
      try {
        const qs = new URLSearchParams({
          filter: currentFilter,
          sort: currentSort,
          courseId,
          page: String(pageNum),
          limit: "5",
        });

        if (currentFilter === "QA" && currentResolved !== "all") {
          qs.set("resolved", currentResolved);
        }

        const res = await apiFetch(`/posts?${qs.toString()}`, {}, token);
        if (reqId !== requestIdRef.current) return;

        if (!res.ok) {
          showToast(
            await getErrorMessage(res, "Không thể tải bài viết của môn học."),
            "error"
          );
          return;
        }

        const data: PostsPageResponse = await res.json();
        setHasMore(Boolean(data.hasMore));
        setPosts((prev) => {
          if (isReset) return data.items;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (reqId === requestIdRef.current) {
          showToast("Mất kết nối tới máy chủ.", "error");
        }
      } finally {
        if (reqId === requestIdRef.current) setIsFetching(false);
      }
    },
    [courseId, showToast]
  );

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !courseId || !token) return;
    setPage(1);
    setHasMore(true);
    loadPosts(token, 1, filter, sort, resolvedFilter, true);
  }, [currentUserId, courseId, filter, sort, loadPosts, resolvedFilter]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const token = tokenRef.current;
        if (
          entries[0].isIntersecting &&
          hasMore &&
          !isFetching &&
          posts.length > 0 &&
          token
        ) {
          const nextPage = page + 1;
          setPage(nextPage);
          loadPosts(token, nextPage, filter, sort, resolvedFilter, false);
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [hasMore, isFetching, posts.length, page, filter, sort, loadPosts, resolvedFilter]);

  const handleReact = async (postId: string, reactionType: string) => {
    if (!session) return;
    const userId = session.user.id;
    const previousPosts = [...posts];

    setPosts((current) =>
      current.map((post) => {
        if (post.id !== postId) return post;
        const idx = post.reactions.findIndex((r) => r.userId === userId);
        const nextReactions = [...post.reactions];

        if (idx !== -1) {
          if (nextReactions[idx].type === reactionType) {
            nextReactions.splice(idx, 1);
          } else {
            nextReactions[idx] = { ...nextReactions[idx], type: reactionType };
          }
        } else {
          nextReactions.push({ id: "temp-id", userId, postId, type: reactionType });
        }
        return { ...post, reactions: nextReactions };
      })
    );

    try {
      const res = await apiFetch(
        `/posts/${encodeURIComponent(postId)}/react`,
        {
          method: "POST",
          body: JSON.stringify({ type: reactionType }),
        },
        session.access_token
      );
      if (!res.ok) {
        setPosts(previousPosts);
        showToast(
          await getErrorMessage(res, "Không thể gửi tương tác."),
          "error"
        );
      }
    } catch (err) {
      setPosts(previousPosts);
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối khi gửi tương tác.", "error");
    }
  };

  const handlePostSaved = (updated: PostItem) => {
    setEditingPost(null);
    const leftCourse = (updated.courseId || updated.course?.id) !== courseId;
    const matchesFilter = filter === "ALL" || updated.type === filter;

    if (leftCourse) {
      setPosts((prev) => prev.filter((p) => p.id !== updated.id));
      setCourse((prev) =>
        prev && prev._count
          ? {
            ...prev,
            _count: {
              ...prev._count,
              posts: Math.max(0, prev._count.posts - 1),
            },
          }
          : prev
      );
    } else if (!matchesFilter) {
      setPosts((prev) => prev.filter((p) => p.id !== updated.id));
    } else {
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    }

    showToast("Đã cập nhật bài viết!", "success");
  };

  const handleConfirmDelete = async () => {
    if (!session || !deletingPost) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await apiFetch(
        `/posts/${encodeURIComponent(deletingPost.id)}`,
        { method: "DELETE" },
        session.access_token
      );
      if (!res.ok) {
        setDeleteError(await getErrorMessage(res, "Không thể xóa bài viết."));
        return;
      }

      setPosts((prev) => prev.filter((p) => p.id !== deletingPost.id));
      setCourse((prev) =>
        prev && prev._count
          ? {
            ...prev,
            _count: {
              ...prev._count,
              posts: Math.max(0, prev._count.posts - 1),
            },
          }
          : prev
      );
      setDeletingPost(null);
      showToast("Đã xóa bài viết.", "success");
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
        href="/courses"
        className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Quay lại danh sách môn học</span>
      </Link>

      {courseLoading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
        </div>
      ) : courseError || !course ? (
        <div className="p-10 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
          <p className="text-red-500 font-medium">
            {courseError || "Môn học không tồn tại."}
          </p>
          <Link
            href="/courses"
            className="inline-block text-sm text-blue-600 dark:text-blue-400 hover:underline"
          >
            Về danh sách môn học
          </Link>
        </div>
      ) : (
        <>
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/70">
                  <BookOpen className="w-3.5 h-3.5" />
                  {course.code}
                </span>
                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
                  {course.name}
                </h1>
                <p className="text-sm text-zinc-500">{course.faculty}</p>
              </div>

              <Link
                href={`/?courseId=${encodeURIComponent(course.id)}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors shrink-0"
              >
                <PenSquare className="w-4 h-4" />
                <span>Đăng bài trong môn này</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-500" />
                <span>{course._count?.posts ?? 0} bài viết & tài liệu</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-500" />
                <span>{course._count?.enrollments ?? 0} sinh viên đã học</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex space-x-2">
              {(["ALL", "DISCUSSION", "QA"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setFilter(tab);
                    if (tab !== "QA") setResolvedFilter("all");
                  }}
                  className={`px-4 py-2 font-semibold text-sm transition-colors border-b-2 -mb-px cursor-pointer ${filter === tab
                    ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
                    }`}
                >
                  {tab === "ALL"
                    ? "Tất cả"
                    : tab === "DISCUSSION"
                      ? "Bài viết"
                      : "Hỏi & Đáp"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 mb-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setSort("newest")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${sort === "newest"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Mới nhất</span>
              </button>
              <button
                type="button"
                onClick={() => setSort("top")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${sort === "top"
                  ? "bg-white dark:bg-zinc-800 text-orange-600 dark:text-orange-400 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Nổi bật</span>
              </button>
            </div>
          </div>

          {filter === "QA" && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: "all", label: "Tất cả câu hỏi" },
                  { value: "false", label: "Chưa giải quyết" },
                  { value: "true", label: "Đã giải quyết" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setResolvedFilter(item.value)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    resolvedFilter === item.value
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-6">
            {posts.length === 0 && !isFetching ? (
              <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 text-sm">
                Chưa có bài viết nào trong môn {course.code}. Hãy mở màn thảo luận!
              </div>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={session.user.id}
                  accessToken={session.access_token}
                  onTagClick={(tagName) =>
                    router.push(`/?tag=${encodeURIComponent(tagName)}`)
                  }
                  onReact={handleReact}
                  onEditClick={(target) => setEditingPost(target)}
                  onDeleteClick={(target) => {
                    setDeleteError(null);
                    setDeletingPost(target);
                  }}
                  onCommentCountChange={(postId, delta) =>
                    setPosts((prev) =>
                      prev.map((p) =>
                        p.id === postId
                          ? {
                            ...p,
                            _count: {
                              ...p._count,
                              comments: Math.max(
                                0,
                                (p._count?.comments || 0) + delta
                              ),
                            },
                          }
                          : p
                      )
                    )
                  }
                  onNotify={showToast}
                  onAcceptedAnswerChange={(postId, data) =>
                    setPosts((prev) =>
                      prev.map((p) =>
                        p.id === postId
                          ? {
                              ...p,
                              isResolved: data.isResolved,
                              acceptedCommentId: data.acceptedCommentId,
                            }
                          : p
                      )
                    )
                  }
                />
              ))
            )}

            {hasMore && (
              <div
                ref={observerTarget}
                className="py-8 flex justify-center items-center"
              >
                {isFetching && (
                  <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                )}
              </div>
            )}
          </div>
        </>
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          accessToken={session.access_token}
          onClose={() => setEditingPost(null)}
          onSaved={handlePostSaved}
        />
      )}

      {deletingPost && (
        <ConfirmDeleteModal
          title="Xóa bài viết?"
          description={`Bạn chắc chắn muốn xóa "${deletingPost.title}"? Toàn bộ bình luận, tương tác và tài liệu đính kèm của bài viết này cũng sẽ bị xóa vĩnh viễn.`}
          loading={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) setDeletingPost(null);
          }}
          onConfirm={handleConfirmDelete}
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
            className="opacity-80 hover:opacity-100 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}