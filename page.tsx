import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser, userCount } from "@/lib/auth";
import { homeForRole } from "@/lib/utils";
import { getTheme } from "@/lib/themes";
import { AuthLayout } from "@/components/auth/auth-layout";
import { RecoveryForm } from "@/components/auth/recovery-form";

export const metadata: Metadata = {
  title: "Lupa Kode Akses",
  description: "Ajukan pemulihan kode akses Ruang Kuliah Digital.",
};

export default async function ForgotAccessCodePage() {
  const user = await getCurrentUser();
  if (user) redirect(homeForRole(user.role));
  if ((await userCount()) === 0) redirect("/setup");

  const cookieStore = await cookies();
  const theme = getTheme(cookieStore.get("rkd_theme")?.value);

  return (
    <AuthLayout
      eyebrow="Pemulihan Akses"
      title="Lupa kode akses?"
      description="Isi nama dan email/nomor WhatsApp yang terdaftar. Admin akan memverifikasi lalu membuat kode baru."
      theme={theme}
      mascotPose="login"
      mascotGreeting="tenang, bisa dibantu kok"
      footer={
        <div className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-center text-[0.72rem] leading-relaxed text-muted">
          Demi keamanan, kode lama tidak ditampilkan. Admin hanya akan membuat kode baru setelah data cocok.
        </div>
      }
    >
      <RecoveryForm />
    </AuthLayout>
  );
}
