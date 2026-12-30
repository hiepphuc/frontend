"use client";

import { Paperclip } from "lucide-react";
import { isImageFile, PostDocument } from "@/lib/posts";

export default function PostAttachments({
  documents,
}: {
  documents: PostDocument[];
}) {
  const imageDocs = (documents || []).filter((doc) => isImageFile(doc.fileName));
  const otherDocs = (documents || []).filter((doc) => !isImageFile(doc.fileName));

  return (
    <>
      {imageDocs.length > 0 && (
        <div
          className={`mt-4 gap-2 ${imageDocs.length === 1 ? "block" : "grid grid-cols-2"
            }`}
        >
          {imageDocs.map((doc, idx) => (
            <a
              key={doc.id}
              href={doc.url}
              target="_blank"
              rel="noreferrer"
              className={`block overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 ${imageDocs.length === 3 && idx === 0 ? "col-span-2" : ""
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

      {otherDocs.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-dashed border-zinc-200 dark:border-zinc-800">
          {otherDocs.map((doc) => (
            <a
              key={doc.id}
              href={doc.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 px-3 py-1.5 rounded-lg text-sm transition-colors shadow-sm"
            >
              <Paperclip className="w-4 h-4 text-blue-500" />
              <span className="truncate max-w-50">{doc.fileName}</span>
              <span className="text-xs opacity-50">
                ({(doc.size / 1024 / 1024).toFixed(2)} MB)
              </span>
            </a>
          ))}
        </div>
      )}
    </>
  );
}