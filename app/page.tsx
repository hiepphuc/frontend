"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  Loader2,
  PenSquare,
  Search,
  Tag,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";
import Avatar from "@/components/Avatar";
import TagBadge from "@/components/TagBadge";
import PostCard from "@/components/PostCard";
import CreatePostModal from "@/components/CreatePostModal";
import EditPostModal from "@/components/EditPostModal";
import ConfirmDeleteModal from "@/components/ConfirmDeleteModal";
import { CourseItem } from "@/lib/courses";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import {
  PostFilter,
  PostItem,
  PostSort,
  PostsPageResponse,
  QaResolvedFilter
} from "@/lib/posts";
import { TagItem } from "@/lib/tags";

type Toast = { text: string; type: "success" | "error" } | null;

function HomeFeed() {
  const { session } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const selectedTag = searchParams.get("tag") || null;
  const searchQuery = searchParams.get("q")?.trim() || "";
  const rawFilter = searchParams.get("filter");
  const filter: PostFilter =
    rawFilter === "DISCUSSION" || rawFilter === "QA" ? rawFilter : "ALL";
  const sort: PostSort = searchParams.get("sort") === "top" ? "top" : "newest";
  const rawResolved = searchParams.get("resolved");
  const resolvedFilter: QaResolvedFilter =
    filter === "QA" && (rawResolved === "true" || rawResolved === "false")
      ? rawResolved
      : "all";

  const initialCourseId = searchParams.get("courseId") || "";

  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);
  const requestIdRef = useRef(0);
  const handledCourseParamRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [allPosts, setAllPosts] = useState<PostItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [popularTags, setPopularTags] = useState<TagItem[]>([]);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalCourseId, setModalCourseId] = useState<string | undefined>(
    undefined
  );
  const [modalPostType, setModalPostType] = useState<
    "DISCUSSION" | "QA" | undefined
  >(undefined);
  const [hasDraft, setHasDraft] = useState(false);

  const [toast, setToast] = useState<Toast>(null);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const showToast = useCallback((text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  const updateUrlParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        const shouldRemove =
          value === null ||
          value === "" ||
          (key === "filter" && value === "ALL") ||
          (key === "sort" && value === "newest") ||
          (key === "resolved" && value === "all");
        if (shouldRemove) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    },
    [router, searchParams]
  );

  useEffect(() => {
    setHasDraft(Boolean(localStorage.getItem("post_draft")));
  }, []);

  // Tự mở modal đăng bài khi đi từ nút "Đăng bài trong môn này" (/courses/[id])
  useEffect(() => {
    if (!initialCourseId || handledCourseParamRef.current === initialCourseId) {
      return;
    }
    handledCourseParamRef.current = initialCourseId;
    setModalCourseId(initialCourseId);
    setModalPostType(undefined);
    setShowCreateModal(true);
    updateUrlParams({ courseId: null });
  }, [initialCourseId, updateUrlParams]);

  const loadPopularTags = useCallback(async (token: string) => {
    try {
      const res = await apiFetch("/tags?limit=10", {}, token);
      if (res.ok) {
        setPopularTags(await res.json());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
    }
  }, []);

  const loadCourses = useCallback(async (token: string) => {
    try {
      const res = await apiFetch("/courses", {}, token);
      if (res.ok) {
        setCourses(await res.json());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
    }
  }, []);

  const loadPosts = useCallback(
    async (
      token: string,
      pageNum: number,
      currentFilter: PostFilter,
      currentSort: PostSort,
      currentTag: string | null,
      currentQuery: string,
      currentResolved: QaResolvedFilter,
      isReset: boolean = false
    ) => {
      const reqId = ++requestIdRef.current;
      setIsFetching(true);
      if (isReset) setIsResetting(true);

      try {
        const params = new URLSearchParams({
          filter: currentFilter,
          sort: currentSort,
          page: String(pageNum),
          limit: "5",
        });
        if (currentTag) params.set("tag", currentTag);
        if (currentQuery) params.set("q", currentQuery);
        if (currentFilter === "QA" && currentResolved !== "all") {
          params.set("resolved", currentResolved);
        }

        const res = await apiFetch(`/posts?${params.toString()}`, {}, token);
        if (reqId !== requestIdRef.current) return;

        if (!res.ok) {
          showToast(
            await getErrorMessage(
              res,
              "Không thể tải bảng tin. Vui lòng thử lại."
            ),
            "error"
          );
          return;
        }

        const data: PostsPageResponse = await res.json();
        setHasMore(Boolean(data.hasMore));
        setAllPosts((prev) => {
          if (isReset) return data.items;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        if (reqId === requestIdRef.current) {
          showToast("Mất kết nối tới máy chủ. Vui lòng thử lại.", "error");
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setIsFetching(false);
          setIsResetting(false);
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    loadPopularTags(token);
    loadCourses(token);
  }, [currentUserId, loadPopularTags, loadCourses]);

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    setPage(1);
    setHasMore(true);
    loadPosts(token, 1, filter, sort, selectedTag, searchQuery, resolvedFilter, true);
  }, [currentUserId, filter, sort, selectedTag, searchQuery, loadPosts, resolvedFilter]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const token = tokenRef.current;
        if (
          entries[0].isIntersecting &&
          hasMore &&
          !isFetching &&
          allPosts.length > 0 &&
          token
        ) {
          const nextPage = page + 1;
          setPage(nextPage);
          loadPosts(
            token,
            nextPage,
            filter,
            sort,
            selectedTag,
            searchQuery,
            resolvedFilter,
            false
          );
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [
    hasMore,
    isFetching,
    allPosts.length,
    page,
    filter,
    sort,
    selectedTag,
    searchQuery,
    loadPosts,
    resolvedFilter
  ]);

  const popularCourses = useMemo(
    () =>
      [...courses]
        .sort(
          (a, b) =>
            (b._count?.posts ?? 0) - (a._count?.posts ?? 0) ||
            (b._count?.enrollments ?? 0) - (a._count?.enrollments ?? 0) ||
            a.code.localeCompare(b.code)
        )
        .slice(0, 6),
    [courses]
  );

  if (!session) return null;

  const composerName =
    (typeof session.user.user_metadata?.username === "string" &&
      session.user.user_metadata.username) ||
    session.user.email ||
    "Bạn";
  const composerAvatar =
    typeof session.user.user_metadata?.avatar_url === "string"
      ? session.user.user_metadata.avatar_url
      : null;

  const openCreateModal = (type?: "DISCUSSION" | "QA") => {
    setModalCourseId(undefined);
    setModalPostType(type);
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setModalCourseId(undefined);
    setModalPostType(undefined);
    handledCourseParamRef.current = null;
  };

  const handleToggleTag = (tagName: string) => {
    updateUrlParams({ tag: selectedTag === tagName ? null : tagName });
  };

  const handlePostCreated = (created: PostItem) => {
    closeCreateModal();
    setHasDraft(false);
    showToast("Đăng bài thành công!", "success");

    loadPopularTags(session.access_token);
    loadCourses(session.access_token);

    const matchesFilter = filter === "ALL" || created.type === filter;
    const matchesTag =
      !selectedTag || created.tags.some((t) => t.name === selectedTag);
    const shouldResetQuery = Boolean(searchQuery);
    const shouldSwitchToNewest = sort !== "newest";
    const shouldResetResolved = filter === "QA" && resolvedFilter === "true";

    if (
      !matchesFilter ||
      !matchesTag ||
      shouldResetQuery ||
      shouldSwitchToNewest ||
      shouldResetResolved
    ) {
      updateUrlParams({
        filter: matchesFilter ? filter : null,
        tag: matchesTag ? selectedTag : null,
        q: null,
        sort: null,
         ...(shouldResetResolved ? { resolved: null } : {})
      });
    } else {
      setPage(1);
      setHasMore(true);
      loadPosts(
        session.access_token,
        1,
        filter,
        sort,
        selectedTag,
        searchQuery,
        resolvedFilter,
        true
      );
    }
  };

  const handleReact = async (postId: string, reactionType: string) => {
    const userId = session.user.id;
    const previousPosts = [...allPosts];

    setAllPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) return post;
        const existingReactionIndex = post.reactions.findIndex(
          (r) => r.userId === userId
        );
        const newReactions = [...post.reactions];

        if (existingReactionIndex !== -1) {
          if (newReactions[existingReactionIndex].type === reactionType) {
            newReactions.splice(existingReactionIndex, 1);
          } else {
            newReactions[existingReactionIndex] = {
              ...newReactions[existingReactionIndex],
              type: reactionType,
            };
          }
        } else {
          newReactions.push({ id: "temp-id", userId, postId, type: reactionType });
        }
        return { ...post, reactions: newReactions };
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
        setAllPosts(previousPosts);
        showToast(
          await getErrorMessage(
            res,
            "Không thể gửi tương tác. Vui lòng thử lại."
          ),
          "error"
        );
      }
    } catch (err) {
      setAllPosts(previousPosts);
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối khi gửi tương tác. Vui lòng thử lại.", "error");
    }
  };

  const handlePostSaved = (updated: PostItem) => {
    setEditingPost(null);
    setAllPosts((prev) => {
      const matchesFilter = filter === "ALL" || updated.type === filter;
      const matchesTag =
        !selectedTag || updated.tags.some((t) => t.name === selectedTag);

      if (!matchesFilter || !matchesTag) {
        return prev.filter((p) => p.id !== updated.id);
      }
      return prev.map((p) => (p.id === updated.id ? updated : p));
    });
    loadPopularTags(session.access_token);
    loadCourses(session.access_token);
    showToast("Đã cập nhật bài viết!", "success");
  };

  const handleConfirmDelete = async () => {
    if (!deletingPost) return;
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

      setAllPosts((prev) => prev.filter((p) => p.id !== deletingPost.id));
      setDeletingPost(null);
      loadPopularTags(session.access_token);
      loadCourses(session.access_token);
      showToast("Đã xóa bài viết.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setDeleteError("Mất kết nối khi xóa bài viết.");
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(selectedTag || searchQuery);

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:px-8 font-sans pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        {/* CỘT CHÍNH: COMPOSER GỌN + BỘ LỌC + BẢNG TIN */}
        <div className="min-w-0 space-y-5">
          {/* Thanh mở modal đăng bài */}
          <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center gap-3">
              <Avatar
                username={composerName}
                avatarUrl={composerAvatar}
                size="md"
              />
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="flex-1 text-left px-4 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 text-sm text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer truncate"
              >
                {hasDraft
                  ? "Tiếp tục hoàn thiện bản nháp của bạn..."
                  : "Chia sẻ tài liệu, thảo luận hoặc đặt câu hỏi..."}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openCreateModal("DISCUSSION")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                >
                  <PenSquare className="w-4 h-4" />
                  <span>Viết bài</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateModal("QA")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 transition-colors cursor-pointer"
                >
                  <span>❓</span>
                  <span>Hỏi đáp</span>
                </button>
              </div>

              {hasDraft && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Có bản nháp đã lưu
                </button>
              )}
            </div>
          </div>

          {/* Tabs lọc loại bài & Chuyển kiểu sắp xếp */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex space-x-1 sm:space-x-2">
              {(["ALL", "DISCUSSION", "QA"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() =>
                    updateUrlParams({
                      filter: tab,
                      resolved: tab === "QA" ? resolvedFilter : null,
                    })
                  }
                  className={`px-3 sm:px-4 py-2 font-semibold text-sm transition-colors border-b-2 -mb-px cursor-pointer ${filter === tab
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
                onClick={() => updateUrlParams({ sort: "newest" })}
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
                onClick={() => updateUrlParams({ sort: "top" })}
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
                  onClick={() => updateUrlParams({ resolved: item.value })}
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

          {/* Dải thẻ phổ biến trên màn hình nhỏ (desktop đã có sidebar) */}
          {popularTags.length > 0 && (
            <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-xs text-zinc-500 shrink-0 mr-1">Thẻ:</span>
              {popularTags.map((tag) => (
                <div key={tag.id} className="shrink-0">
                  <TagBadge
                    name={tag.name}
                    count={tag._count?.posts}
                    active={selectedTag === tag.name}
                    onClick={handleToggleTag}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Trạng thái đang lọc theo từ khóa / thẻ */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 bg-white dark:bg-zinc-900 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <span>Đang lọc:</span>
              {searchQuery && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
                  <Search className="w-3 h-3" />
                  <span className="max-w-48 truncate">{searchQuery}</span>
                  <button
                    type="button"
                    onClick={() => updateUrlParams({ q: null })}
                    className="hover:text-red-500 cursor-pointer"
                    aria-label="Xóa từ khóa tìm kiếm"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {selectedTag && (
                <TagBadge
                  name={selectedTag}
                  active
                  onClick={handleToggleTag}
                />
              )}
              <button
                type="button"
                onClick={() => updateUrlParams({ q: null, tag: null })}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline ml-auto cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}

          {/* Danh sách bài viết */}
          {isResetting && allPosts.length === 0 ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
            </div>
          ) : (
            <div
              className={`space-y-5 transition-opacity ${isResetting ? "opacity-60 pointer-events-none" : "opacity-100"
                }`}
            >
              {allPosts.length === 0 && !isFetching ? (
                <div className="text-center py-12 px-4 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2">
                  <p className="text-zinc-600 dark:text-zinc-400 font-medium">
                    {searchQuery && selectedTag
                      ? `Không tìm thấy bài viết khớp "${searchQuery}" với thẻ "${selectedTag}".`
                      : searchQuery
                        ? `Không tìm thấy bài viết nào khớp "${searchQuery}".`
                        : selectedTag
                          ? `Chưa có bài viết nào với thẻ "${selectedTag}".`
                          : "Chưa có bài viết nào."}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => updateUrlParams({ q: null, tag: null })}
                      className="text-sm text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Xóa bộ lọc để xem toàn bộ bảng tin
                    </button>
                  )}
                </div>
              ) : (
                allPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUserId={session.user.id}
                    accessToken={session.access_token}
                    selectedTag={selectedTag}
                    onTagClick={handleToggleTag}
                    onReact={handleReact}
                    onEditClick={(target) => setEditingPost(target)}
                    onDeleteClick={(target) => {
                      setDeleteError(null);
                      setDeletingPost(target);
                    }}
                    onCommentCountChange={(postId, delta) =>
                      setAllPosts((prev) =>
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
                      setAllPosts((prev) =>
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
                  {isFetching && !isResetting && (
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  )}
                </div>
              )}
              {!hasMore && allPosts.length > 0 && (
                <div className="text-center py-8 text-sm text-zinc-500">
                  Bạn đã xem hết bảng tin 🎉
                </div>
              )}
            </div>
          )}
        </div>

        {/* SIDEBAR DESKTOP */}
        <aside className="hidden lg:block lg:sticky lg:top-24 space-y-5">
          {/* Thẻ phổ biến */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Tag className="w-4 h-4 text-blue-500" />
                <span>Thẻ phổ biến</span>
              </h2>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => updateUrlParams({ tag: null })}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Bỏ lọc
                </button>
              )}
            </div>

            {popularTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {popularTags.map((tag) => (
                  <TagBadge
                    key={tag.id}
                    name={tag.name}
                    count={tag._count?.posts}
                    active={selectedTag === tag.name}
                    onClick={handleToggleTag}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Chưa có thẻ nào.</p>
            )}
          </div>

          {/* Môn học nổi bật */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Môn học nổi bật</span>
              </h2>
              <Link
                href="/courses"
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
              >
                Xem tất cả
              </Link>
            </div>

            {popularCourses.length > 0 ? (
              <div className="space-y-2">
                {popularCourses.map((course) => (
                  <Link
                    key={course.id}
                    href={`/courses/${course.id}`}
                    className="group block p-2.5 -mx-1.5 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/70 shrink-0">
                        <BookOpen className="w-3 h-3" />
                        {course.code}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                      {course.name}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        {course._count?.posts ?? 0} bài
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {course._count?.enrollments ?? 0} SV
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500 space-y-1.5">
                <p>Chưa có môn học nào.</p>
                <Link
                  href="/courses"
                  className="inline-block text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Thêm môn học đầu tiên →
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>

      {showCreateModal && (
        <CreatePostModal
          accessToken={session.access_token}
          courses={courses}
          initialCourseId={modalCourseId}
          initialPostType={modalPostType}
          onClose={closeCreateModal}
          onCreated={handlePostCreated}
          onDraftSaved={() => setHasDraft(true)}
        />
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          accessToken={session.access_token}
          onClose={() => setEditingPost(null)}
          onSaved={handlePostSaved}
          courses={courses}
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

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
        </div>
      }
    >
      <HomeFeed />
    </Suspense>
  );
}