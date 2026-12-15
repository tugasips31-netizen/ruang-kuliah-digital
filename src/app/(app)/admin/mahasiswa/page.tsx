import { redirect } from "next/navigation";

/**
 * Student accounts are now created from one place so every login uses an
 * access code. Kept as a redirect so old bookmarks do not break.
 */
export default function LegacyStudentsPage() {
  redirect("/admin/pengguna");
}
