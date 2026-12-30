export const MAX_TAGS_PER_POST = 5;
export const MAX_TAG_LENGTH = 30;

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF.+#-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_TAG_LENGTH);
}

export interface TagItem {
  id: string;
  name: string;
  _count?: { posts: number };
}