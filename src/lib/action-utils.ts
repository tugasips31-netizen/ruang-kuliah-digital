import "server-only";

import { must, newId, nowIso, sb } from "@/lib/db";
import type { ActionState } from "@/lib/action-state";

export type { ActionState } from "@/lib/action-state";
export { initialActionState } from "@/lib/action-state";

const STORAGE_BUCKET = "course-files";

export function actionError(message: string): ActionState {
  return { ok: false, message };
}

export function actionOk(message: string): ActionState {
  return { ok: true, message };
}

export function field(formData: FormData, name: string, maxLength = 5000): string {
  const value = formData.get(name);
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export function optionalField(formData: FormData, name: string, maxLength = 5000): string | null {
  const value = field(formData, name, maxLength);
  return value === "" ? null : value;
}

export function intField(formData: FormData, name: string): number | null {
  const value = field(formData, name, 20);
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

export function boolField(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 120) || "file";
}

export async function saveUploadedFile(
  value: FormDataEntryValue | null,
  uploadedBy: string | null,
): Promise<string | null> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > 15 * 1024 * 1024) {
    throw new Error("Ukuran file melebihi 15 MB.");
  }

  const id = newId();
  const originalName = value.name || "lampiran";
  const storedName = `${Date.now()}-${safeName(originalName)}`;
  const storagePath = `${id}/${storedName}`;
  const bytes = Buffer.from(await value.arrayBuffer());

  const upload = await sb().storage.from(STORAGE_BUCKET).upload(storagePath, bytes, {
    contentType: value.type || "application/octet-stream",
    upsert: false,
  });
  if (upload.error) {
    throw new Error("Gagal mengunggah file ke storage: " + upload.error.message);
  }

  must(await sb().from("files").insert({
    id,
    original_name: originalName,
    stored_name: storedName,
    mime_type: value.type || "application/octet-stream",
    size: value.size,
    storage_path: storagePath,
    uploaded_by: uploadedBy,
    created_at: nowIso(),
  }), "insert file record");

  return id;
}

export async function deleteStoredFile(fileId: string | null | undefined) {
  if (!fileId) return;
  const { data } = await sb().from("files").select("id, storage_path").eq("id", fileId).maybeSingle();
  if (!data) return;
  const row = data as { id: string; storage_path: string | null };
  if (row.storage_path) {
    await sb().storage.from(STORAGE_BUCKET).remove([row.storage_path]);
  }
  await sb().from("files").delete().eq("id", fileId);
}

export function parseDateOrNull(value: string | null): string | null {
  if (!value) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function isUniqueError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  const message = String((error as { message?: unknown }).message ?? "");
  return code === "23505" || message.includes("duplicate key") || message.toLowerCase().includes("unique");
}

export function friendlyDbError(error: unknown): string {
  if (isUniqueError(error)) {
    return "Data duplikat. Periksa kembali isian yang harus unik.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Terjadi kesalahan. Coba lagi.";
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function emailError(email: string): string | null {
  return validateEmail(email) ? null : "Email tidak valid.";
}
