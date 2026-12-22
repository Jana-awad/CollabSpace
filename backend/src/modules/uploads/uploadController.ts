import type { Request, Response, NextFunction } from "express";

import { saveImage } from "./uploadService.js";

export const uploadImageController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    // Check if an image was provided
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: "FILE_REQUIRED",
          message: "Please select an image.",
        },
      });
    }

    // Save the image
    const imagePath = await saveImage(req.file);

    // Check if the image type is valid
    if (!imagePath) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_IMAGE_TYPE",
          message: "Only JPEG, PNG and WebP images are allowed.",
        },
      });
    }

    const baseUrl = process.env.PUBLIC_BASE_URL || "http://localhost:5001";

    const imageUrl = new URL(imagePath, baseUrl).href;

    return res.status(201).json({
      success: true,
      message: "Image uploaded successfully.",
      data: {
        image_url: imageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};
