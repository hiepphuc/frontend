"use client";

import { useEffect, useRef, useState } from "react";
import { Tag as TagIcon, X } from "lucide-react";
import { MAX_TAGS_PER_POST, normalizeTag, TagItem } from "@/lib/tags";
import { apiFetch } from "@/lib/api"

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  accessToken?: string;
}

export default function TagInput({
  value,
  onChange,
  accessToken,
}: TagInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<TagItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const isFull = value.length >= MAX_TAGS_PER_POST;

  const addTags = (rawItems: string[]) => {
    const next = [...value];
    for (const raw of rawItems) {
      if (next.length >= MAX_TAGS_PER_POST) break;
      const clean = normalizeTag(raw);
      if (clean && !next.includes(clean)) {
        next.push(clean);
      }
    }
    if (next.length !== value.length) {
      onChange(next);
    }
    setHighlightIndex(-1);
  };

  const removeTag = (tagToRemove: string) => {
    onChange(value.filter((t) => t !== tagToRemove));
  };

  useEffect(() => {
    if (!isOpen || !accessToken || isFull) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const q = inputValue.trim().replace(/^#+/, "");
        const url = `${process.env.NEXT_PUBLIC_API_URL}/tags?q=${encodeURIComponent(q)}&limit=8`;
        const res = await apiFetch(
          `/tags?q=${encodeURIComponent(q)}&limit=8`,
          {},
          accessToken
        );
        if (!res.ok || cancelled) return;
        const data: TagItem[] = await res.json();
        if (cancelled) return;
        setSuggestions(data.filter((item) => !value.includes(item.name)));
        setHighlightIndex(-1);
      } catch {
        // Bỏ qua lỗi mạng tạm thời khi gõ tìm kiếm
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [inputValue, isOpen, accessToken, value, isFull]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw.includes(",")) {
      const parts = raw.split(",");
      const toAdd = parts.slice(0, -1);
      const remaining = parts[parts.length - 1];
      addTags(toAdd);
      setInputValue(remaining);
      return;
    }
    setInputValue(raw);
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Tránh xung đột khi đang gõ dấu tiếng Việt (IME)
    if (e.nativeEvent.isComposing) return;

    if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setHighlightIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }

    if (e.key === "ArrowUp" && suggestions.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setHighlightIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === "Escape") {
      setIsOpen(false);
      setHighlightIndex(-1);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault(); // Không submit form đăng bài khi nhấn Enter thêm thẻ
      if (highlightIndex >= 0 && suggestions[highlightIndex]) {
        addTags([suggestions[highlightIndex].name]);
        setInputValue("");
      } else if (inputValue.trim()) {
        addTags([inputValue]);
        setInputValue("");
      }
      return;
    }

    if (e.key === "Backspace" && !inputValue && value.length > 0) {
      removeTag(value[value.length - 1]);
    }
  };

  const previewClean = normalizeTag(inputValue);
  const exactMatchExists =
    suggestions.some((s) => s.name === previewClean) ||
    value.includes(previewClean);

  return (
    <div className="relative space-y-1.5">
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex flex-wrap items-center gap-1.5 min-h-[46px] px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus-within:ring-2 focus-within:ring-blue-500 cursor-text"
      >
        <TagIcon className="w-4 h-4 text-zinc-400 shrink-0 mr-1" />

        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold bg-zinc-200/80 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {tag}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeTag(tag);
              }}
              className="hover:text-red-500 transition-colors"
              aria-label={`Xóa thẻ ${tag}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        {!isFull && (
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsOpen(true)}
            onBlur={() => setIsOpen(false)}
            placeholder={
              value.length === 0
                ? "Thêm thẻ (ví dụ: next.js, c++, it001)..."
                : "Thêm thẻ khác..."
            }
            className="flex-1 min-w-[140px] bg-transparent text-sm outline-none text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
          />
        )}
      </div>

      {/* Dropdown gợi ý thẻ */}
      {isOpen && !isFull && (suggestions.length > 0 || (previewClean && !exactMatchExists)) && (
        <div className="absolute left-0 right-0 z-20 mt-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden">
          {suggestions.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault(); // Giữ focus để không bị onBlur đóng sớm
                addTags([item.name]);
                setInputValue("");
              }}
              className={`w-full flex items-center justify-between px-3 py-2 text-left text-sm transition-colors ${idx === highlightIndex
                ? "bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                }`}
            >
              <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold bg-zinc-200/80 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                {item.name}
              </span>
              <span className="text-xs text-zinc-500">
                {item._count?.posts ?? 0} bài viết
              </span>
            </button>
          ))}

          {previewClean && !exactMatchExists && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                addTags([previewClean]);
                setInputValue("");
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-left text-xs text-zinc-600 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <span>
                Tạo thẻ mới{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {previewClean}
                </strong>
              </span>
              <span className="opacity-70">Enter</span>
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
        <span>Nhấn Enter hoặc dấu phẩy (,) để thêm thẻ</span>
        <span>
          {value.length}/{MAX_TAGS_PER_POST}
        </span>
      </div>
    </div>
  );
}