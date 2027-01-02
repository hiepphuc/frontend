export interface AchievementItem {
  id: string;
  title: string;
  description?: string | null;
  date?: string | null;
}

export interface EnrollmentItem {
  id: string;
  semester: string;
  grade?: string | null;
  course: {
    id: string;
    code: string;
    name: string;
    faculty: string;
  };
}

export interface ProfilePost {
  id: string;
  type: "DISCUSSION" | "QA";
  isResolved?: boolean;
  title: string;
  content: string;
  createdAt: string;
  tags: { id: string; name: string }[];
  _count: { comments: number; reactions: number };
}

export interface UserProfile {
  id: string;
  username: string;
  email?: string;
  studentId?: string | null;
  avatarUrl?: string | null;
  role: "STUDENT" | "MODERATOR" | "ADMIN";
  bio?: string | null;
  major?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  skills: string[];
  createdAt: string;
  achievements: AchievementItem[];
  enrollments: EnrollmentItem[];
  posts: ProfilePost[];
  isOwner: boolean;
  publicPostCount: number;
}

export function safeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}