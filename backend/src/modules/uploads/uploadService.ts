import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";

export const UPLOAD_DIRECTORY = path.join(process.cwd(), "uploads");

export const saveImage = async (file: Express.Multer.File) => {
  // Detect the actual file type
  const fileType = await fileTypeFromBuffer(file.buffer).catch(() => undefined);

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  // Reject unsupported file types
  if (!fileType || !allowedTypes.includes(fileType.mime)) {
    return null;
  }

  // Create a unique filename
  const filename = `${randomUUID()}.${fileType.ext}`;

  // Create the uploads folder if it doesn't exist
  await mkdir(UPLOAD_DIRECTORY, { recursive: true });

  // Generate the full file path
  const filePath = path.join(UPLOAD_DIRECTORY, filename);

  // Save the image permanently
  await writeFile(filePath, file.buffer);

  // Return the relative image URL
  return `/uploads/${filename}`;
};
