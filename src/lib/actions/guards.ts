import "server-only";

import { redirect } from "next/navigation";
import { requireUser, type SessionUser } from "@/lib/auth";
import { canManageCourse, canViewCourse } from "@/lib/data";
import { homeForRole } from "@/lib/utils";

export async function requireCourseManager(courseId: string): Promise<SessionUser> {
  const user = await requireUser();
  if (!(await canManageCourse(user, courseId))) {
    redirect(homeForRole(user.role));
  }
  return user;
}

export async function requireCourseViewer(courseId: string): Promise<SessionUser> {
  const user = await requireUser();
  if (!(await canViewCourse(user, courseId))) {
    redirect(homeForRole(user.role));
  }
  return user;
}
