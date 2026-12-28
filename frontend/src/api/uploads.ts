import { post } from "./http";

type UploadResponse = {
  image_url: string;
};

export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();

  formData.append("image", file);

  const response = await post<UploadResponse>("/uploads/images", formData);

  return response.image_url;
}
