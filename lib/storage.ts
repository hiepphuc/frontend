import { supabase } from "@/lib/supabase";

export interface UploadedFile {
  fileName: string;
  url: string;
  size: number;
}

export type UploadFolder = "post-docs" | "post-images" | "avatars";

export async function uploadToAttachments(
  file: File,
  folder: UploadFolder
): Promise<UploadedFile> {
  const fileExt = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
  const filePath = `${folder}/${uniqueName}`;

  const { error } = await supabase.storage
    .from("attachments")
    .upload(filePath, file);

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from("attachments").getPublicUrl(filePath);

  return {
    fileName: file.name,
    url: data.publicUrl,
    size: file.size,
  };
}