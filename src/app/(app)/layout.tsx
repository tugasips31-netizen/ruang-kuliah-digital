import { requireUser } from "@/lib/auth";
import { listNotifications, unreadNotificationCount } from "@/lib/data";
// syncDeadlineNotifications removed during Supabase migration
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  if (user.role === "mahasiswa") {
    
  }
  const notifications = await listNotifications(user.id, 12);
  const unreadCount = await unreadNotificationCount(user.id);

  return (
    <AppShell user={user} notifications={notifications} unreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
