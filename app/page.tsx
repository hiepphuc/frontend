"use client";

import { useState, useEffect, useRef } from "react";
import {
  MessageCircle,
  Send,
  Paperclip,
  FileText,
  X,
  ThumbsUp,
  Lightbulb,
  PartyPopper,
  Smile,
  ArrowBigUp,
  ArrowBigDown,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/components/AuthProvider";
import RedditEditor from "@/components/RedditEditor";
import PostContent from "@/components/PostContent";
import TagInput from "@/components/TagInput";
import TagBadge from "@/components/TagBadge";
import { uploadToAttachments } from "@/lib/storage";
import { apiFetch, ApiError, getErrorMessage } from "@/lib/api";
import { TagItem } from "@/lib/tags";

const isImageFile = (fileName: string) =>
  /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(fileName || "");

type StatusMsg = { text: string; type: "info" | "success" | "error" } | null;

export default function Home() {
  const { session } = useAuth();
  const currentUserId = session?.user?.id;
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const [allPosts, setAllPosts] = useState<any[]>([]);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [postType, setPostType] = useState<"DISCUSSION" | "QA">("DISCUSSION");
  const [filter, setFilter] = useState<"ALL" | "DISCUSSION" | "QA">("ALL");

  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [popularTags, setPopularTags] = useState<TagItem[]>([]);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);

  const [message, setMessage] = useState<StatusMsg>(null);
  const [toastError, setToastError] = useState<string | null>(null);

  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentContent, setCommentContent] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isCommentAnon, setIsCommentAnon] = useState(false);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const showToastError = (text: string) => {
    setToastError(text);
    setTimeout(() => {
      setToastError((curr) => (curr === text ? null : curr));
    }, 4000);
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
      if (typeof draft.isAnonymous === "boolean")
        setIsAnonymous(draft.isAnonymous);
    } catch {
      localStorage.removeItem("post_draft");
    }
  }, []);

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
        showToastError(
          await getErrorMessage(res, "Không thể tải bảng tin. Vui lòng thử lại.")
        );
        return;
      }

      const data = await res.json();
      if (data.length < 5) setHasMore(false);
      setAllPosts((prev) => (isReset ? data : [...prev, ...data]));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToastError("Mất kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setIsFetching(false);
    }
  };

  // Tải lại bảng tin khi đổi tài khoản, loại bài hoặc thẻ (không reset khi chỉ refresh token ngầm)
  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    setPage(1);
    setHasMore(true);
    loadPosts(token, 1, filter, selectedTag, true);
  }, [currentUserId, filter, selectedTag]);

  useEffect(() => {
    const token = tokenRef.current;
    if (!currentUserId || !token) return;
    loadPopularTags(token);
  }, [currentUserId]);

  // Cuộn vô hạn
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

  const handleToggleTag = (tagName: string) => {
    setSelectedTag((prev) => (prev === tagName ? null : tagName));
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && selectedFiles.length === 0) {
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
        setSelectedTag(null);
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
          (r: any) => r.userId === userId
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
        `/posts/${postId}/react`,
        {
          method: "POST",
          body: JSON.stringify({ type: reactionType }),
        },
        session.access_token
      );
      if (!res.ok) {
        setAllPosts(previousPosts);
        showToastError(
          await getErrorMessage(res, "Không thể gửi tương tác. Vui lòng thử lại.")
        );
      }
    } catch (err) {
      setAllPosts(previousPosts);
      if (err instanceof ApiError && err.status === 401) return;
      showToastError("Mất kết nối khi gửi tương tác. Vui lòng thử lại.");
    }
  };

  const countReaction = (reactions: any[], type: string) =>
    reactions.filter((r) => r.type === type).length;
  const hasReacted = (reactions: any[], type: string) =>
    reactions.some((r) => r.type === type && r.userId === session.user.id);

  const toggleComments = async (postId: string) => {
    setCommentError(null);
    if (activePostId === postId) {
      setActivePostId(null);
      return;
    }
    setActivePostId(postId);
    setComments([]);
    setLoadingComments(true);

    try {
      const res = await apiFetch(
        `/comments?postId=${encodeURIComponent(postId)}`,
        {},
        session.access_token
      );
      if (!res.ok) {
        setCommentError(await getErrorMessage(res, "Không thể tải bình luận."));
        return;
      }
      setComments(await res.json());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setCommentError("Mất kết nối khi tải bình luận.");
    } finally {
      setLoadingComments(false);
    }
  };

  const handleCreateComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!commentContent.trim()) return;
    setCommentError(null);

    try {
      const res = await apiFetch(
        "/comments",
        {
          method: "POST",
          body: JSON.stringify({
            content: commentContent,
            postId,
            isAnonymous: isCommentAnon,
          }),
        },
        session.access_token
      );

      if (!res.ok) {
        setCommentError(await getErrorMessage(res, "Không thể gửi bình luận."));
        return;
      }

      setCommentContent("");
      setIsCommentAnon(false);

      // Cập nhật bộ đếm bình luận trên bài viết
      setAllPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
              ...p,
              _count: { ...p._count, comments: (p._count?.comments || 0) + 1 },
            }
            : p
        )
      );

      const refreshRes = await apiFetch(
        `/comments?postId=${encodeURIComponent(postId)}`,
        {},
        session.access_token
      );
      if (refreshRes.ok) {
        setComments(await refreshRes.json());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setCommentError("Mất kết nối khi gửi bình luận.");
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />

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

          {/* Rich Text Editor kiểu Reddit */}
          <RedditEditor
            value={content}
            onChange={setContent}
            onUploadImage={handleUploadInlineImage}
          />

          {/* Hàng thông báo & nút hành động dưới cùng */}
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
                onClick={() => setSelectedTag(null)}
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
          allPosts.map((post) => {
            const upvotes = countReaction(post.reactions, "UPVOTE");
            const downvotes = countReaction(post.reactions, "DOWNVOTE");
            const qaScore = upvotes - downvotes;

            const imageDocs = (post.documents || []).filter((doc: any) =>
              isImageFile(doc.fileName)
            );
            const otherDocs = (post.documents || []).filter(
              (doc: any) => !isImageFile(doc.fileName)
            );

            return (
              <div
                key={post.id}
                className="border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900 overflow-hidden shadow-sm"
              >
                <div className="p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    {!post.isAnonymous && post.author?.id && post.author.id !== "hidden" ? (
                      <Link
                        href={
                          post.author.id === session.user.id
                            ? "/profile"
                            : `/users/${post.author.id}`
                        }
                        className="flex items-center space-x-3 group"
                      >
                        <Avatar
                          username={post.author?.username}
                          avatarUrl={post.author?.avatarUrl}
                          size="md"
                        />
                        <div>
                          <span className="inline-flex items-center text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {post.author?.username}
                            {post.type === "QA" && (
                              <span className="ml-2 px-2 py-0.5 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs rounded-full">
                                Q&A
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <>
                        <Avatar isAnonymous size="md" />
                        <div>
                          <span className="inline-flex items-center text-sm font-semibold text-zinc-900 dark:text-white">
                            {post.author?.username}
                            {post.type === "QA" && (
                              <span className="ml-2 px-2 py-0.5 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs rounded-full">
                                Q&A
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <h3 className="text-xl font-bold mb-2 text-zinc-900 dark:text-white leading-snug">
                    {post.title}
                  </h3>

                  <PostContent html={post.content} />

                  {/* HIỂN THỊ ẢNH ĐÍNH KÈM */}
                  {imageDocs.length > 0 && (
                    <div
                      className={`mt-4 gap-2 ${imageDocs.length === 1 ? "block" : "grid grid-cols-2"
                        }`}
                    >
                      {imageDocs.map((doc: any, idx: number) => (
                        <a
                          key={doc.id}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`block overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 ${imageDocs.length === 3 && idx === 0
                            ? "col-span-2"
                            : ""
                            }`}
                        >
                          <img
                            src={doc.url}
                            alt={doc.fileName}
                            loading="lazy"
                            className={`w-full transition-opacity hover:opacity-95 ${imageDocs.length === 1
                              ? "max-h-[500px] object-contain"
                              : "h-64 object-cover"
                              }`}
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* HIỂN THỊ FILE TÀI LIỆU KHÁC */}
                  {otherDocs.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-dashed border-zinc-200 dark:border-zinc-800">
                      {otherDocs.map((doc: any) => (
                        <a
                          key={doc.id}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 px-3 py-1.5 rounded-lg text-sm transition-colors shadow-sm"
                        >
                          <Paperclip className="w-4 h-4 text-blue-500" />
                          <span className="truncate max-w-50">
                            {doc.fileName}
                          </span>
                          <span className="text-xs opacity-50">
                            ({(doc.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* HIỂN THỊ THẺ KIỂU STACKOVERFLOW */}
                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-4">
                      {post.tags.map((tag: { id: string; name: string }) => (
                        <TagBadge
                          key={tag.id}
                          name={tag.name}
                          active={selectedTag === tag.name}
                          onClick={handleToggleTag}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="px-4 py-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-wrap gap-2">
                  {post.type === "QA" ? (
                    <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 rounded-full">
                      <button
                        onClick={() => handleReact(post.id, "UPVOTE")}
                        className={`p-2 rounded-l-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors ${hasReacted(post.reactions, "UPVOTE")
                          ? "text-orange-500"
                          : "text-zinc-500"
                          }`}
                      >
                        <ArrowBigUp
                          className="w-5 h-5"
                          fill={
                            hasReacted(post.reactions, "UPVOTE")
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                      <span
                        className={`px-2 font-bold text-sm ${qaScore > 0
                          ? "text-orange-500"
                          : qaScore < 0
                            ? "text-blue-500"
                            : "text-zinc-600 dark:text-zinc-400"
                          }`}
                      >
                        {qaScore}
                      </span>
                      <button
                        onClick={() => handleReact(post.id, "DOWNVOTE")}
                        className={`p-2 rounded-r-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors ${hasReacted(post.reactions, "DOWNVOTE")
                          ? "text-blue-500"
                          : "text-zinc-500"
                          }`}
                      >
                        <ArrowBigDown
                          className="w-5 h-5"
                          fill={
                            hasReacted(post.reactions, "DOWNVOTE")
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 sm:gap-2">
                      <button
                        onClick={() => handleReact(post.id, "LIKE")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${hasReacted(post.reactions, "LIKE")
                          ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20"
                          : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <ThumbsUp className="w-4 h-4" />{" "}
                        <span className="hidden sm:inline">Thích</span>{" "}
                        {countReaction(post.reactions, "LIKE") > 0 && (
                          <span className="ml-1 opacity-70">
                            ({countReaction(post.reactions, "LIKE")})
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => handleReact(post.id, "INSIGHTFUL")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${hasReacted(post.reactions, "INSIGHTFUL")
                          ? "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20"
                          : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <Lightbulb className="w-4 h-4" />{" "}
                        <span className="hidden sm:inline">Sáng giá</span>{" "}
                        {countReaction(post.reactions, "INSIGHTFUL") > 0 && (
                          <span className="ml-1 opacity-70">
                            ({countReaction(post.reactions, "INSIGHTFUL")})
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => handleReact(post.id, "CELEBRATE")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${hasReacted(post.reactions, "CELEBRATE")
                          ? "text-green-600 bg-green-50 dark:bg-green-900/20"
                          : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <PartyPopper className="w-4 h-4" />{" "}
                        <span className="hidden sm:inline">Chúc mừng</span>{" "}
                        {countReaction(post.reactions, "CELEBRATE") > 0 && (
                          <span className="ml-1 opacity-70">
                            ({countReaction(post.reactions, "CELEBRATE")})
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => handleReact(post.id, "FUNNY")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${hasReacted(post.reactions, "FUNNY")
                          ? "text-purple-600 bg-purple-50 dark:bg-purple-900/20"
                          : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <Smile className="w-4 h-4" />{" "}
                        <span className="hidden sm:inline">Hài hước</span>{" "}
                        {countReaction(post.reactions, "FUNNY") > 0 && (
                          <span className="ml-1 opacity-70">
                            ({countReaction(post.reactions, "FUNNY")})
                          </span>
                        )}
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => toggleComments(post.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-zinc-500 hover:text-blue-600 transition-colors ml-auto"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      Bình luận{" "}
                      {post._count?.comments > 0 &&
                        `(${post._count.comments})`}
                    </span>
                  </button>
                </div>

                {activePostId === post.id && (
                  <div className="px-6 py-4 bg-zinc-50 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800">
                    <div className="space-y-4 mb-6">
                      {loadingComments ? (
                        <div className="flex justify-center py-2">
                          <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                        </div>
                      ) : comments.length === 0 && !commentError ? (
                        <p className="text-sm text-center text-zinc-500 italic">
                          Chưa có bình luận nào. Hãy là người đầu tiên!
                        </p>
                      ) : (
                        comments.map((comment) => (
                          <div key={comment.id} className="flex space-x-3">
                            {!comment.isAnonymous &&
                              comment.author?.id &&
                              comment.author.id !== "hidden" ? (
                              <Link
                                href={
                                  comment.author.id === session.user.id
                                    ? "/profile"
                                    : `/users/${comment.author.id}`
                                }
                                className="mt-1 shrink-0"
                              >
                                <Avatar
                                  username={comment.author?.username}
                                  avatarUrl={comment.author?.avatarUrl}
                                  size="sm"
                                />
                              </Link>
                            ) : (
                              <Avatar isAnonymous size="sm" className="mt-1" />
                            )}

                            <div className="flex-1 bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                              <div className="flex items-baseline justify-between mb-1">
                                {!comment.isAnonymous &&
                                  comment.author?.id &&
                                  comment.author.id !== "hidden" ? (
                                  <Link
                                    href={
                                      comment.author.id === session.user.id
                                        ? "/profile"
                                        : `/users/${comment.author.id}`
                                    }
                                    className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                  >
                                    {comment.author?.username}
                                  </Link>
                                ) : (
                                  <span className="text-sm font-semibold text-zinc-500">
                                    {comment.author?.username}
                                  </span>
                                )}
                                <span className="text-[10px] text-zinc-400">
                                  {new Date(comment.createdAt).toLocaleTimeString("vi-VN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              <p className="text-sm text-zinc-700 dark:text-zinc-300">{comment.content}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {commentError && (
                      <p className="text-xs text-red-500 mb-3 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{commentError}</span>
                      </p>
                    )}

                    <form
                      onSubmit={(e) => handleCreateComment(e, post.id)}
                      className="flex flex-col space-y-3"
                    >
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          placeholder="Viết bình luận..."
                          value={commentContent}
                          onChange={(e) => setCommentContent(e.target.value)}
                          className="flex-1 px-4 py-2.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none text-sm focus:border-blue-500"
                        />
                        <button
                          type="submit"
                          disabled={!commentContent.trim()}
                          className="p-2.5 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
                )}
              </div>
            );
          })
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

      {/* Toast thông báo lỗi khi thao tác trên bảng tin */}
      {toastError && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl bg-red-600 text-white text-sm shadow-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{toastError}</span>
          <button
            type="button"
            onClick={() => setToastError(null)}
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