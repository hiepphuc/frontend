"use client";

import { useEffect, useState } from "react";
import DOMPurify from "dompurify";

export default function PostContent({ html }: { html: string }) {
  const [safeHtml, setSafeHtml] = useState("");

  useEffect(() => {
    setSafeHtml(DOMPurify.sanitize(html));
  }, [html]);

  return (
    <div
      className="reddit-content text-zinc-700 dark:text-zinc-300 text-sm sm:text-base mb-4"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}