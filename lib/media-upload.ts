import { getSupabaseBrowser } from "./supabase/client";

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "image";
}

/** Fallback upload via Supabase Storage when Cloudinary is unavailable. */
export async function uploadImageToFirebaseStorage(file: File): Promise<string> {
  return uploadImageToSupabaseStorage(file);
}

export async function uploadImageToSupabaseStorage(file: File): Promise<string> {
  const supabase = getSupabaseBrowser();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("سجل الدخول أولاً");

  try {
    const path = `uploads/${user.id}/${Date.now()}-${safeName(file.name)}`;
    const { error } = await supabase.storage.from("wanas").upload(path, file, {
      contentType: file.type || "image/jpeg",
      upsert: false,
      cacheControl: "31536000",
    });
    if (error) throw error;
    const { data } = supabase.storage.from("wanas").getPublicUrl(path);
    if (!data.publicUrl) throw new Error("فشل رفع الصورة");
    return data.publicUrl;
  } catch (cause) {
    const raw = cause instanceof Error ? cause.message : String(cause);
    if (/bucket|not.?found|unauthorized|permission|row-level/i.test(raw)) {
      throw new Error(
        "رفع الملفات غير مفعّل بعد. الصقي رابط صورة (Unsplash أو أي URL) في الحقل بالأسفل.",
      );
    }
    throw cause instanceof Error ? cause : new Error("فشل رفع الصورة");
  }
}
