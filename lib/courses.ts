export interface CourseItem {
  id: string;
  code: string;
  name: string;
  faculty: string;
  _count?: {
    posts: number;
    enrollments: number;
  };
}