"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Paperclip,
  X,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";
import RedditEditor from "@/components/RedditEditor";
import TagInput from "@/components/TagInput";
import TagBadge from "@/components/TagBadge";
import PostCard from "@/components/PostCard";
import EditPostModal from "@/components/EditPostModal";
import ConfirmDeleteModal from "@/components/ConfirmDeleteModal";
import CourseSelect from "@/components/CourseSelect";
import CourseBadge from "@/components/CourseBadge";
import { CourseItem } from "@/lib/courses";
import { uploadToAttachments } from "@/lib/storage";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { hasContentOrDocs, PostItem } from "@/lib/posts";
import { TagItem } from "@/lib/tags";

type StatusMsg = { text: string; type: "info" | "success" | "error" } | null;
type Toast = { text: string; type: "success" | "error" } | null;

function HomeFeed() {
  const { session } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedTag = searchParams.get("tag") || null;
  const initialCourseId = searchParams.get("courseId") || "";

  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [allPosts, setAllPosts] = useState<PostItem[]>([]);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const selectedCourse = courses.find((c) => c.id === courseId);

  const [isAnonymous, setIsAnonymous] = useState(false);
  const [postType, setPostType] = useState<"DISCUSSION" | "QA">("DISCUSSION");
  const [filter, setFilter] = useState<"ALL" | "DISCUSSION" | "QA">("ALL");

  const [popularTags, setPopularTags] = useState<TagItem[]>([]);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);

  const [message, setMessage] = useState<StatusMsg>(null);
  const [toast, setToast] = useState<Toast>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const showToast = (text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  // Khôi phục bản nháp
  useEffect(() => {
    const saved = localStorage.getItem("post_draft");
    if (!saved) return;
    try {
      const draft = JSON.parse(saved);
      if (draft.title) setTitle(draft.title);
      if (draft.content) setContent(draft.content);
      if (Array.isArray(draft.tags)) setTags(draft.tags);
      if (draft.postType) setPostType(draft.postType);
      if (draft.courseId && !initialCourseId) setCourseId(draft.courseId);
      if (typeof draft.isAnonymous === "boolean")
        setIsAnonymous(draft.isAnonymous);
    } catch {
      localStorage.removeItem("post_draft");
    }
  }, [initialCourseId]);

  useEffect(() => {
    if (initialCourseId) {
      setCourseId(initialCourseId);
    }
  }, [initialCourseId]);

  const loadPopularTags = async (token: string) => {
    try {
      const res = await apiFetch("/tags?limit=10", {}, token);
      if (res.ok) {
        setPopularTags(await res.json());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
    }
  };

  const loadPosts = async (
    token: string,
    pageNum: number,
    currentFilter: string,
    currentTag: string | null,
    isReset: boolean = false
  ) => {
    setIsFetching(true);
    try {
      const params = new URLSearchParams({
        filter: currentFilter,
        page: String(pageNum),
        limit: "5",
      });
      if (currentTag) params.set("tag", currentTag);

      const res = await apiFetch(`/posts?${params.toString()}`, {}, token);
      if (!res.ok) {
        showToast(
          await getErrorMessage(res, "Không thể tải bảng tin. Vui lòng thử lại."),
          "error"
        );
        return;
      }

      const data: PostItem[] = await res.json();
      if (data.length < 5) setHasMore(false);
      setAllPosts((prev) => (isReset ? data : [...prev, ...data]));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast("Mất kết nối tới máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setIsFetching(false);
    }
  };

  const loadCourses = async (token: string) => {
    try {
      const res = await apiFetch("/courses", {}, token);
      if (res.ok) {
        setCourses(await res.json());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
    }
  };

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    loadPopularTags(token);
    loadCourses(token);
  }, [currentUserId]);

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    setPage(1);
    setHasMore(true);
    loadPosts(token, 1, filter, selectedTag, true);
  }, [currentUserId, filter, selectedTag]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const token = tokenRef.current;
        if (entries[0].isIntersecting && hasMore && !isFetching && token) {
          const nextPage = page + 1;
          setPage(nextPage);
          loadPosts(token, nextPage, filter, selectedTag, false);
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasMore, isFetching, page, filter, selectedTag]);

  if (!session) return null;

  const setTagInUrl = (tagName: string | null) => {
    const nextUrl = tagName ? `/?tag=${encodeURIComponent(tagName)}` : "/";
    router.replace(nextUrl, { scroll: false });
  };

  const handleToggleTag = (tagName: string) => {
    setTagInUrl(selectedTag === tagName ? null : tagName);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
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
            text: `Lỗi tải file "${file.name}": ${err.message}`,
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
            title,
            content,
            isAnonymous,
            type: postType,
            documents: uploadedDocs,
            tags,
            courseId: courseId || undefined
          }),
        },
        session.access_token
      );

      if (!res.ok) {
        setMessage({
          text: await getErrorMessage(res, "Có lỗi khi lưu bài viết."),
          type: "error",
        });
        return;
      }

      setCourseId("")

      const submittedTags = [...tags];
      setMessage({ text: "Đăng bài thành công!", type: "success" });
      setTitle("");
      setContent("");
      setTags([]);
      setIsAnonymous(false);
      setPostType("DISCUSSION");
      setSelectedFiles([]);
      localStorage.removeItem("post_draft");

      if (selectedTag && !submittedTags.includes(selectedTag)) {
        setTagInUrl(null);
      } else {
        setPage(1);
        setHasMore(true);
        loadPosts(session.access_token, 1, filter, selectedTag, true);
      }
      loadPopularTags(session.access_token);
      setTimeout(() => setMessage(null), 3000);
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
          await getErrorMessage(res, "Không thể gửi tương tác. Vui lòng thử lại."),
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
      showToast("Đã xóa bài viết.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setDeleteError("Mất kết nối khi xóa bài viết.");
    } finally {
      setDeleting(false);
    }
  };

  const handleUploadInlineImage = async (file: File): Promise<string | null> => {
    try {
      const uploaded = await uploadToAttachments(file, "post-images");
      return uploaded.url;
    } catch (err: any) {
      setMessage({
        text: `Tải ảnh lên thất bại: ${err.message}`,
        type: "error",
      });
      return null;
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6 font-sans pb-20">
      <form
        onSubmit={handleCreatePost}
        className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800"
      >
        <div className="flex gap-2 mb-4">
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

        <div className="space-y-4">
          <input
            type="text"
            placeholder={
              postType === "QA" ? "Câu hỏi của bạn là gì?" : "Tiêu đề bài viết..."
            }
            required
            maxLength={300}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />

          <CourseSelect courses={courses} onChange={setCourseId} value={courseId} />
          {/* Hiển thị badge xem trước ngay dưới ô chọn môn */}
          {selectedCourse && (
            <CourseBadge course={selectedCourse} showName linkable={false} />
          )}

          <TagInput
            value={tags}
            onChange={setTags}
            accessToken={session.access_token}
          />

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
                    key={idx}
                    className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-3 py-1 rounded-full text-xs font-medium"
                  >
                    <FileText className="w-3 h-3" /> {file.name}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="hover:text-red-500"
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

          <div className="space-y-2 pt-1">
            {message && (
              <p
                className={`text-sm text-right ${message.type === "error"
                  ? "text-red-500"
                  : message.type === "success"
                    ? "text-green-600 dark:text-green-400"
                    : "text-blue-500"
                  }`}
              >
                {message.text}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                  onClick={() => {
                    localStorage.setItem(
                      "post_draft",
                      JSON.stringify({
                        title,
                        content,
                        tags,
                        postType,
                        isAnonymous,
                        courseId
                      })
                    );
                    setMessage({
                      text: "Đã lưu nháp tạm trên trình duyệt!",
                      type: "success",
                    });
                  }}
                  className="px-5 py-2 rounded-full bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  Lưu nháp
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="px-6 py-2 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {isUploading ? "Đang xử lý..." : "Đăng bài"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Tabs lọc loại bài */}
      <div className="flex space-x-2 border-b border-zinc-200 dark:border-zinc-800 pb-px">
        {["ALL", "DISCUSSION", "QA"].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab as any)}
            className={`px-4 py-2 font-semibold text-sm transition-colors border-b-2 ${filter === tab
              ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
              : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
              }`}
          >
            {tab === "ALL"
              ? "Tất cả Bảng tin"
              : tab === "DISCUSSION"
                ? "Bài viết"
                : "Hỏi & Đáp"}
          </button>
        ))}
      </div>

      {/* Thanh thẻ phổ biến & trạng thái đang lọc */}
      {(popularTags.length > 0 || selectedTag) && (
        <div className="space-y-2.5">
          {popularTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-zinc-500 mr-1">Thẻ phổ biến:</span>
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
          )}

          {selectedTag && (
            <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              <span>Đang lọc theo thẻ:</span>
              <TagBadge name={selectedTag} active onClick={handleToggleTag} />
              <button
                type="button"
                onClick={() => setTagInUrl(null)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline ml-1"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-6">
        {allPosts.length === 0 && !isFetching ? (
          <div className="text-center py-10 text-zinc-500">
            {selectedTag
              ? `Chưa có bài viết nào với thẻ "${selectedTag}".`
              : "Chưa có bài viết nào."}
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
                          comments: Math.max(0, (p._count?.comments || 0) + delta),
                        },
                      }
                      : p
                  )
                )
              }
              onNotify={showToast}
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
        {!hasMore && allPosts.length > 0 && (
          <div className="text-center py-8 text-sm text-zinc-500">
            Bạn đã xem hết bảng tin 🎉
          </div>
        )}
      </div>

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