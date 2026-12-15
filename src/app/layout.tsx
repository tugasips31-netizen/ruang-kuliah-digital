import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { getTheme } from "@/lib/themes";
import { ServiceWorker } from "@/components/service-worker";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ruang Kuliah Digital",
    template: "%s · Ruang Kuliah Digital",
  },
  description:
    "Platform terpadu untuk mengelola absensi, jadwal, tugas, presentasi, dan seluruh kegiatan perkuliahan dalam satu kelas.",
  applicationName: "Ruang Kuliah Digital",
  appleWebApp: {
    capable: true,
    title: "Ruang Kuliah Digital",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f6f3fa",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const theme = user
    ? user.theme
    : getTheme(cookieStore.get("rkd_theme")?.value);

  return (
    <html
      lang="id"
      data-theme={theme}
      suppressHydrationWarning
      className={`${jakarta.variable} ${fraunces.variable} h-full`}
    >
      <body className="min-h-full antialiased">
        {!user ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `try{var t=localStorage.getItem('rkd-theme');if(t && ['lavender','sage','pink','blue','cream','light','dark'].indexOf(t)>-1){document.documentElement.dataset.theme=t}}catch(e){}`,
            }}
          />
        ) : null}
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
