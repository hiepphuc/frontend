"use client";

interface TagBadgeProps {
  name: string;
  count?: number;
  active?: boolean;
  onClick?: (name: string) => void;
}

export default function TagBadge({
  name,
  count,
  active = false,
  onClick,
}: TagBadgeProps) {
  const baseClass = `inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold transition-colors ${active
      ? "bg-blue-600 text-white dark:bg-blue-500"
      : "bg-zinc-200/80 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
    }`;

  if (!onClick) {
    return (
      <span className={baseClass}>
        <span>{name}</span>
        {typeof count === "number" && (
          <span className="opacity-60 font-normal">{count}</span>
        )}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onClick(name)}
      className={`${baseClass} cursor-pointer ${active
          ? "hover:bg-blue-700 dark:hover:bg-blue-400"
          : "hover:bg-zinc-300/80 dark:hover:bg-zinc-700"
        }`}
    >
      <span>{name}</span>
      {typeof count === "number" && (
        <span className="opacity-60 font-normal">{count}</span>
      )}
    </button>
  );
}