"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Superscript from "@tiptap/extension-superscript";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import {
  Bold,
  Italic,
  Strikethrough,
  Superscript as SuperscriptIcon,
  Heading2,
  Link2,
  Image as ImageIcon,
  List,
  ListOrdered,
  Quote,
  Code,
  FileCode2,
  Minus,
  Undo2,
  Redo2,
  Check,
  X,
  Loader2,
} from "lucide-react";

interface RedditEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  onUploadImage?: (file: File) => Promise<string | null>;
}

function ToolbarBtn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${active
          ? "bg-zinc-200 text-zinc-950 dark:bg-zinc-700 dark:text-white"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        }`}
    >
      {children}
    </button>
  );
}

const Divider = () => (
  <span className="w-px h-5 bg-zinc-200 dark:bg-zinc-700 mx-1 shrink-0" />
);

export default function RedditEditor({
  value,
  onChange,
  placeholder = "Nội dung bài viết (tùy chọn)...",
  onUploadImage,
}: RedditEditorProps) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false, // Tránh lỗi hydration trong Next.js App Router
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Superscript,
      Placeholder.configure({ placeholder }),
      Link.configure({
        openOnClick: false,
        autolink: true,
      }),
      Image.configure({
        inline: false,
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "reddit-content focus:outline-none min-h-[160px] px-4 py-3.5 text-sm sm:text-base text-zinc-900 dark:text-zinc-100",
      },
    },
    onUpdate: ({ editor }) => {
      // Trả về chuỗi rỗng khi editor trống thay vì "<p></p>"
      onChange(editor.isEmpty ? "" : editor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value === "" && !editor.isEmpty) {
      editor.commands.clearContent();
    } else if (value && editor.isEmpty) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  // Reset nội dung khi form đăng bài thành công (setContent(""))
  useEffect(() => {
    if (!editor) return;
    if (value === "" && !editor.isEmpty) {
      editor.commands.clearContent();
    }
  }, [value, editor]);

  if (!editor) {
    return (
      <div className="min-h-[210px] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 animate-pulse" />
    );
  }

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else {
      const safeUrl =
        trimmed.startsWith("http://") ||
          trimmed.startsWith("https://") ||
          trimmed.startsWith("/")
          ? trimmed
          : `https://${trimmed}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href: safeUrl }).run();
    }
    setLinkUrl("");
    setShowLinkInput(false);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadImage) return;

    setUploadingImg(true);
    const url = await onUploadImage(file);
    setUploadingImg(false);

    if (url) {
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus-within:border-zinc-500 dark:focus-within:border-zinc-500 transition-colors overflow-hidden">
      {/* Vùng soạn thảo 1 cột (cho phép kéo giãn dọc) */}
      <div className="resize-y overflow-auto max-h-[520px] min-h-[160px]">
        <EditorContent editor={editor} />
      </div>

      {/* Thanh nhập Link inline (chỉ hiện khi bấm icon Link) */}
      {showLinkInput && (
        <div className="flex items-center gap-2 px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800">
          <input
            type="text"
            autoFocus
            placeholder="Dán đường dẫn (https://...)"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                setShowLinkInput(false);
              }
            }}
            className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={applyLink}
            className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            title="Áp dụng link"
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput(false)}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            title="Hủy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Thanh công cụ nằm dưới đáy giống Reddit */}
      <div className="flex flex-wrap items-center gap-0.5 px-2.5 py-2 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60">
        {/* Nhóm định dạng chữ */}
        <ToolbarBtn
          title="In đậm (Ctrl+B)"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="w-[18px] h-[18px]" strokeWidth={2.5} />
        </ToolbarBtn>
        <ToolbarBtn
          title="In nghiêng (Ctrl+I)"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Gạch ngang"
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Chỉ số trên (x²)"
          active={editor.isActive("superscript")}
          onClick={() => editor.chain().focus().toggleSuperscript().run()}
        >
          <SuperscriptIcon className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Tiêu đề (Heading)"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="w-[18px] h-[18px]" />
        </ToolbarBtn>

        <Divider />

        {/* Nhóm Link, Ảnh, Đường kẻ */}
        <ToolbarBtn
          title="Chèn liên kết"
          active={editor.isActive("link")}
          onClick={() => {
            setLinkUrl(editor.getAttributes("link").href || "");
            setShowLinkInput((prev) => !prev);
          }}
        >
          <Link2 className="w-[18px] h-[18px]" />
        </ToolbarBtn>

        {onUploadImage && (
          <>
            <ToolbarBtn
              title="Chèn ảnh vào nội dung"
              disabled={uploadingImg}
              onClick={() => imgInputRef.current?.click()}
            >
              {uploadingImg ? (
                <Loader2 className="w-[18px] h-[18px] animate-spin" />
              ) : (
                <ImageIcon className="w-[18px] h-[18px]" />
              )}
            </ToolbarBtn>
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImagePick}
            />
          </>
        )}

        <ToolbarBtn
          title="Đường phân cách (Divider)"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="w-[18px] h-[18px]" />
        </ToolbarBtn>

        <Divider />

        {/* Nhóm danh sách */}
        <ToolbarBtn
          title="Danh sách dấu chấm"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Danh sách đánh số"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="w-[18px] h-[18px]" />
        </ToolbarBtn>

        <Divider />

        {/* Nhóm học thuật / kỹ thuật */}
        <ToolbarBtn
          title="Trích dẫn"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Code nội dòng"
          active={editor.isActive("code")}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code className="w-[18px] h-[18px]" />
        </ToolbarBtn>
        <ToolbarBtn
          title="Khối code (Code Block)"
          active={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <FileCode2 className="w-[18px] h-[18px]" />
        </ToolbarBtn>

        {/* Đẩy Undo / Redo sang phải cùng */}
        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarBtn
            title="Hoàn tác (Ctrl+Z)"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 className="w-[18px] h-[18px]" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Làm lại (Ctrl+Y)"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 className="w-[18px] h-[18px]" />
          </ToolbarBtn>
        </div>
      </div>
    </div>
  );
}