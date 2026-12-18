import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser, userCount } from "@/lib/auth";
import { homeForRole } from "@/lib/utils";
import { getTheme } from "@/lib/themes";
import { LoginForm } from "@/components/auth/login-form";
import { AuthLayout } from "@/components/auth/auth-layout";
import { SupabaseStatusLine } from "@/components/auth/supabase-status-line";
import { getSupabaseStatus } from "@/lib/supabase/status";

export const metadata: Metadata = {
  title: "Masuk",
  description:
    "Masuk ke Ruang Kuliah Digital dengan nama pengguna dan kode akses dari admin kelas.",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeForRole(user.role));
  if ((await userCount()) === 0) redirect("/setup");

  const cookieStore = await cookies();
  const theme = getTheme(cookieStore.get("rkd_theme")?.value);
  const supabaseStatus = await getSupabaseStatus();

  return (
    <AuthLayout
      eyebrow="Log In"
      title="Haii, kamu kembali! Yuk masuk lagi!"
      description="Masukkan nama pengguna dan kode akses akunmu."
      theme={theme}
      mascotPose="login"
      mascotGreeting="kamu kembali! 👋"
      footer={
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-center text-[0.72rem] leading-relaxed text-muted">
            Lupa kode akses? <a className="font-semibold text-primary hover:underline" href="/lupa-kode-akses">Ajukan pemulihan</a> (admin akan verifikasi).
          </div>
          <SupabaseStatusLine status={supabaseStatus} />
        </div>
      }
    >
      <LoginForm />
    </AuthLayout>
  );
}
