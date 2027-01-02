"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowBigDown,
  ArrowBigUp,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Link2,
  MessageCircle,
  MoreHorizontal,
  PartyPopper,
  Pencil,
  Smile,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import Avatar from "@/components/Avatar";
import PostContent from "@/components/PostContent";
import PostAttachments from "@/components/PostAttachments";
import TagBadge from "@/components/TagBadge";
import CommentSection from "@/components/CommentSection";
import CourseBadge from "@/components/CourseBadge";
import {
  countReaction,
  hasReacted,
  isPostEdited,
  PostItem,
} from "@/lib/posts";

interface PostCardProps {
  post: PostItem;
  currentUserId: string;
  accessToken: string;
  isDetailView?: boolean;
  selectedTag?: string | null;
  onTagClick?: (tagName: string) => void;
  onReact: (postId: string, reactionType: string) => void;
  onEditClick: (post: PostItem) => void;
  onDeleteClick: (post: PostItem) => void;
  onCommentCountChange: (postId: string, delta: number) => void;
  onNotify?: (text: string, type: "success" | "error") => void;
  onAcceptedAnswerChange?: (
    postId: string,
    data: { isResolved: boolean; acceptedCommentId: string | null }
  ) => void;
}

export default function PostCard({
  post,
  currentUserId,
  accessToken,
  isDetailView = false,
  selectedTag = null,
  onTagClick,
  onReact,
  onEditClick,
  onDeleteClick,
  onCommentCountChange,
  onNotify,
  onAcceptedAnswerChange
}: PostCardProps) {
  const [showComments, setShowComments] = useState(isDetailView);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const handleCopyLink = async () => {
    setMenuOpen(false);
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/posts/${post.id}`
      );
      onNotify?.("Đã sao chép liên kết bài viết.", "success");
    } catch {
      onNotify?.("Không thể sao chép liên kết trên trình duyệt này.", "error");
    }
  };

  const upvotes = countReaction(post.reactions, "UPVOTE");
  const downvotes = countReaction(post.reactions, "DOWNVOTE");
  const qaScore = upvotes - downvotes;

  const profileHref =
    !post.isAnonymous && post.author?.id && post.author.id !== "hidden"
      ? post.author.id === currentUserId
        ? "/profile"
        : `/users/${post.author.id}`
      : null;

  const qaStatusBadge =
    post.type === "QA" ? (
      post.isResolved ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[11px] font-semibold rounded-full">
          <CheckCircle2 className="w-3 h-3" />
          Đã giải quyết
        </span>
      ) : (
        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60 text-[11px] font-medium rounded-full">
          Chưa giải quyết
        </span>
      )
    ) : null;

  return (
    <article className="border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900 shadow-sm">
      <div className="p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          {profileHref ? (
            <Link
              href={profileHref}
              className="flex items-center space-x-3 group min-w-0"
            >
              <Avatar
                username={post.author?.username}
                avatarUrl={post.author?.avatarUrl}
                size="md"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex-wrap gap-1.5">
                  <span className="truncate">{post.author?.username}</span>
                  {post.type === "QA" && (
                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs rounded-full">
                      Q&A
                    </span>
                  )}
                  {qaStatusBadge}
                </span>
                <span className="block text-xs text-zinc-500">
                  {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                  {isPostEdited(post) && " · đã chỉnh sửa"}
                </span>
              </div>
            </Link>
          ) : (
            <div className="flex items-center space-x-3 min-w-0">
              <Avatar isAnonymous size="md" />
              <div className="min-w-0">
                <span className="inline-flex items-center text-sm font-semibold text-zinc-900 dark:text-white flex-wrap gap-1.5">
                  <span>{post.author?.username}</span>
                  {post.type === "QA" && (
                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs rounded-full">
                      Q&A
                    </span>

                  )}
                  {qaStatusBadge}
                  {post.isAnonymous && post.isOwner && (
                    <span className="px-2 py-0.5 bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 text-[11px] rounded-full">
                      bài của bạn
                    </span>
                  )}
                </span>
                <span className="block text-xs text-zinc-500">
                  {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                  {isPostEdited(post) && " · đã chỉnh sửa"}
                </span>
              </div>
            </div>
          )}

          {/* Menu thao tác bài viết */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="p-2 rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="Tùy chọn bài viết"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1 w-48 z-20 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg py-1 overflow-hidden">
                {!isDetailView && (
                  <Link
                    href={`/posts/${post.id}`}
                    onClick={() => setMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <ExternalLink className="w-4 h-4 text-zinc-400" />
                    <span>Xem chi tiết</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-zinc-400" />
                  <span>Sao chép liên kết</span>
                </button>

                {post.isOwner && (
                  <>
                    <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEditClick(post);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 text-blue-500" />
                      <span>Chỉnh sửa bài viết</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteClick(post);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Xóa bài viết</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {isDetailView ? (
          <h1 className="text-2xl font-bold mb-3 text-zinc-900 dark:text-white leading-snug">
            {post.title}
          </h1>
        ) : (
          <Link href={`/posts/${post.id}`} className="block group">
            <h3 className="text-xl font-bold mb-2 text-zinc-900 dark:text-white leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {post.title}
            </h3>
          </Link>
        )}

        <PostContent html={post.content} />
        <PostAttachments documents={post.documents} />

        {(post.course || (post.tags && post.tags.length > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5 mt-4">
            {post.course && <CourseBadge course={post.course} />}
            {post.tags?.map((tag) => (
              <TagBadge
                key={tag.id}
                name={tag.name}
                active={selectedTag === tag.name}
                onClick={onTagClick}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thanh reaction & bình luận */}
      <div className="px-4 py-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-wrap gap-2">
        {post.type === "QA" ? (
          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 rounded-full">
            <button
              type="button"
              onClick={() => onReact(post.id, "UPVOTE")}
              className={`p-2 rounded-l-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer ${hasReacted(post.reactions, "UPVOTE", currentUserId)
                ? "text-orange-500"
                : "text-zinc-500"
                }`}
            >
              <ArrowBigUp
                className="w-5 h-5"
                fill={
                  hasReacted(post.reactions, "UPVOTE", currentUserId)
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
              type="button"
              onClick={() => onReact(post.id, "DOWNVOTE")}
              className={`p-2 rounded-r-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer ${hasReacted(post.reactions, "DOWNVOTE", currentUserId)
                ? "text-blue-500"
                : "text-zinc-500"
                }`}
            >
              <ArrowBigDown
                className="w-5 h-5"
                fill={
                  hasReacted(post.reactions, "DOWNVOTE", currentUserId)
                    ? "currentColor"
                    : "none"
                }
              />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => onReact(post.id, "LIKE")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${hasReacted(post.reactions, "LIKE", currentUserId)
                ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20"
                : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span className="hidden sm:inline">Thích</span>
              {countReaction(post.reactions, "LIKE") > 0 && (
                <span className="ml-1 opacity-70">
                  ({countReaction(post.reactions, "LIKE")})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onReact(post.id, "INSIGHTFUL")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${hasReacted(post.reactions, "INSIGHTFUL", currentUserId)
                ? "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20"
                : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
            >
              <Lightbulb className="w-4 h-4" />
              <span className="hidden sm:inline">Sáng giá</span>
              {countReaction(post.reactions, "INSIGHTFUL") > 0 && (
                <span className="ml-1 opacity-70">
                  ({countReaction(post.reactions, "INSIGHTFUL")})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onReact(post.id, "CELEBRATE")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${hasReacted(post.reactions, "CELEBRATE", currentUserId)
                ? "text-green-600 bg-green-50 dark:bg-green-900/20"
                : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
            >
              <PartyPopper className="w-4 h-4" />
              <span className="hidden sm:inline">Chúc mừng</span>
              {countReaction(post.reactions, "CELEBRATE") > 0 && (
                <span className="ml-1 opacity-70">
                  ({countReaction(post.reactions, "CELEBRATE")})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onReact(post.id, "FUNNY")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${hasReacted(post.reactions, "FUNNY", currentUserId)
                ? "text-purple-600 bg-purple-50 dark:bg-purple-900/20"
                : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
            >
              <Smile className="w-4 h-4" />
              <span className="hidden sm:inline">Hài hước</span>
              {countReaction(post.reactions, "FUNNY") > 0 && (
                <span className="ml-1 opacity-70">
                  ({countReaction(post.reactions, "FUNNY")})
                </span>
              )}
            </button>
          </div>
        )}

        {isDetailView ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-zinc-500 ml-auto">
            <MessageCircle className="w-4 h-4" />
            <span>
              Bình luận{" "}
              {post._count?.comments > 0 && `(${post._count.comments})`}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-zinc-500 hover:text-blue-600 transition-colors ml-auto cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">
              Bình luận{" "}
              {post._count?.comments > 0 && `(${post._count.comments})`}
            </span>
          </button>
        )}
      </div>

      {showComments && (
        <div className="rounded-b-2xl overflow-hidden">
          <CommentSection
            postId={post.id}
            accessToken={accessToken}
            currentUserId={currentUserId}
            postType={post.type}
            isPostOwner={post.isOwner}
            acceptedCommentId={post.acceptedCommentId ?? null}
            onAcceptedChange={(data) => onAcceptedAnswerChange?.(post.id, data)}
            onCountChange={(delta) => onCommentCountChange(post.id, delta)}
            onNotify={onNotify}
          />
        </div>
      )}
    </article>
  );
}