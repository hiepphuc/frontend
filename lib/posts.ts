export type PostFilter = "ALL" | "DISCUSSION" | "QA";
export type PostSort = "newest" | "top";
export type QaResolvedFilter = "all" | "true" | "false";

export interface PostAuthor {
  id: string;
  username: string;
  avatarUrl?: string | null;
  role: string;
}

export interface PostDocument {
  id: string;
  url: string;
  fileName: string;
  size: number;
}

export interface PostReaction {
  id: string;
  userId: string;
  postId: string;
  type: string;
}

export interface PostTag {
  id: string;
  name: string;
}

export interface PostItem {
  id: string;
  type: "DISCUSSION" | "QA";
  title: string;
  content: string;
  isAnonymous: boolean;
  isOwner: boolean;
  isResolved: boolean;
  acceptedCommentId?: string | null;
  courseId?: string | null;
  course?: {
    id: string;
    code: string;
    name: string;
    faculty: string;
  } | null;
  author: PostAuthor;
  documents: PostDocument[];
  reactions: PostReaction[];
  tags: PostTag[];
  _count: { comments: number };
  createdAt: string;
  updatedAt: string;
}

export interface PostsPageResponse {
  items: PostItem[];
  hasMore: boolean;
  page: number;
  limit: number;
}

export interface CommentItem {
  id: string;
  content: string;
  isAnonymous: boolean;
  isOwner: boolean;
  postId: string;
  parentId?: string | null;
  author: PostAuthor;
  createdAt: string;
}

export interface DeleteCommentResponse {
  deleted: boolean;
  id: string;
  postId: string;
  deletedCount: number;
  isResolved: boolean;
  acceptedCommentId: string | null;
}

export interface AcceptAnswerResponse {
  id: string;
  isResolved: boolean;
  acceptedCommentId: string | null;
}

export const isImageFile = (fileName: string) =>
  /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(fileName || "");

export const hasContentOrDocs = (html: string, docsCount: number) => {
  const plain = html.replace(/<[^>]*>/g, "").trim();
  const hasInlineImage = /<img\b/i.test(html);
  return plain.length > 0 || hasInlineImage || docsCount > 0;
};

export const isPostEdited = (post: Pick<PostItem, "createdAt" | "updatedAt">) =>
  new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime() > 1000;

export const countReaction = (reactions: PostReaction[], type: string) =>
  reactions.filter((r) => r.type === type).length;

export const hasReacted = (
  reactions: PostReaction[],
  type: string,
  userId?: string
) => Boolean(userId && reactions.some((r) => r.type === type && r.userId === userId));