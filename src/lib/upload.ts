import { createClient } from "@/lib/supabase/browser";

/**
 * Downscales a photo in the browser (phone photos are often 5 MB or more) and
 * uploads it straight to Supabase Storage. Storage policies only accept owners.
 */
export async function uploadImage(file: File, bucket: "catalog" | "business", folder: string, maxSize = 1600) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format isn't supported. Use a JPG, PNG or WebP.");
  }
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new Error("This image couldn't be processed.");
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await createClient().storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error("Upload failed. Check your connection and try again.");
  return path;
}
