"use client";

import { BookOpen } from "lucide-react";
import { CourseItem } from "@/lib/courses";

interface CourseSelectProps {
  courses: CourseItem[];
  value: string;
  onChange: (courseId: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export default function CourseSelect({
  courses,
  value,
  onChange,
  placeholder = "-- Không gắn môn học --",
  required = false,
  disabled = false,
  className = "",
}: CourseSelectProps) {
  return (
    <div className={`relative ${className}`}>
      <BookOpen className="w-4 h-4 text-zinc-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
      <select
        value={value}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
      >
        <option value="" className="bg-white dark:bg-zinc-900">
          {placeholder}
        </option>
        {courses.map((course) => (
          <option
            key={course.id}
            value={course.id}
            className="bg-white dark:bg-zinc-900"
          >
            {course.code} — {course.name}
          </option>
        ))}
      </select>
    </div>
  );
}