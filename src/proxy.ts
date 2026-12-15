import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/admin",
  "/pj",
  "/mahasiswa",
  "/kelas",
  "/profil",
  "/notifikasi",
];

const GUEST_ONLY = ["/login", "/setup", "/daftar", "/lupa-password"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get("rkd_session")?.value);

  if (PROTECTED_PREFIXES.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  if (hasSession && GUEST_ONLY.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|manifest.webmanifest|sw.js|api/files|api/export).*)",
  ],
};
