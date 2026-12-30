"use client";

import { useEffect, useState } from "react";

interface AvatarProps {
  username?: string | null;
  avatarUrl?: string | null;
  isAnonymous?: boolean;
  size?: "sm" | "md" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  xl: "w-28 h-28 sm:w-32 sm:h-32 text-4xl",
};

export default function Avatar({
  username,
  avatarUrl,
  isAnonymous = false,
  size = "md",
  className = "",
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_CLASSES[size];

  if (isAnonymous) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-zinc-400 dark:bg-zinc-700 flex items-center justify-center font-bold text-white shrink-0 ${className}`}
      >
        ?
      </div>
    );
  }

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={username || "Avatar"}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-linear-to-tr from-blue-500 to-purple-500 flex items-center justify-center font-bold text-white shrink-0 ${className}`}
    >
      {(username || "?").charAt(0).toUpperCase()}
    </div>
  );
}