import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sb } from "@/lib/db";
import { isCoursePj } from "@/lib/data";

type FileRow = {
  id: string;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  storage_path: string | null;
  uploaded_by: string | null;
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  const { id } = await context.params;
  const { data: file } = await sb().from("files").select("*").eq("id", id).maybeSingle();
  const row = file as FileRow | null;
  if (!row) {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }

  let allowed = user.role === "admin" || row.uploaded_by === user.id;

  if (!allowed) {
    const [{ data: taskLinks }, { data: materialLinks }] = await Promise.all([
      sb().from("tasks").select("course_id").eq("attachment_id", id),
      sb().from("materials").select("course_id").eq("file_id", id),
    ]);
    const links = [...((taskLinks ?? []) as Array<{ course_id: string }>), ...((materialLinks ?? []) as Array<{ course_id: string }>)];

    if (user.role === "pj") {
      for (const link of links) {
        if (await isCoursePj(user.id, link.course_id)) { allowed = true; break; }
      }
    }

    if (!allowed && user.role === "mahasiswa" && user.student_id) {
      const courseIds = [...new Set(links.map((l) => l.course_id))];
      if (courseIds.length > 0) {
        const { data } = await sb().from("course_students").select("course_id").eq("student_id", user.student_id).in("course_id", courseIds).limit(1);
        allowed = (data ?? []).length > 0;
      }
    }
  }

  if (!allowed) {
    return NextResponse.json({ error: "Anda tidak berhak mengakses file ini." }, { status: 403 });
  }

  if (!row.storage_path) {
    return NextResponse.json({ error: "File belum memiliki lokasi storage." }, { status: 404 });
  }

  const { data: blob, error } = await sb().storage.from("course-files").download(row.storage_path);
  if (error || !blob) {
    return NextResponse.json({ error: "File fisik tidak ditemukan di storage." }, { status: 404 });
  }

  const body = Buffer.from(await blob.arrayBuffer());
  return new Response(body, {
    headers: {
      "Content-Type": row.mime_type || "application/octet-stream",
      "Content-Length": String(body.byteLength),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.original_name)}`,
      "Cache-Control": "private, max-age=0, no-store",
    },
  });
}
