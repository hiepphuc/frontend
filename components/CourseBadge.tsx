"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";

interface CourseBadgeProps {
  course: {
    id: string;
    code: string;
    name: string;
  };
  showName?: boolean;
  linkable?: boolean;
}

export default function CourseBadge({
  course,
  showName = false,
  linkable = true,
}: CourseBadgeProps) {
  const className =
    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/70 transition-colors";

  const content = (
    <>
      <BookOpen className="w-3 h-3 shrink-0" />
      <span>{showName ? `${course.code} - ${course.name}` : course.code}</span>
    </>
  );

  if (!linkable) {
    return (
      <span className={className} title={`${course.code} - ${course.name}`}>
        {content}
      </span>
    );
  }

  return (
    <Link
      href={`/courses/${course.id}`}
      title={`${course.code} - ${course.name}`}
      className={`${className} hover:bg-emerald-100 dark:hover:bg-emerald-900/50`}
    >
      {content}
    </Link>
  );
}