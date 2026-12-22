import { Router } from "express";
import multer from "multer";

import { uploadImageController } from "./uploadController.js";
import { upload } from "../../middlewares/upload.js";
import { requireAuth } from "../../middlewares/authMiddleware.js";

const router = Router();

router.post(
  "/images",
  requireAuth,
  (req, res, next) => {
    upload.single("image")(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
          success: false,
          error: {
            code: error.code,
            message:
              error.code === "LIMIT_FILE_SIZE"
                ? "Image must not exceed 5 MB."
                : "Invalid file upload.",
          },
        });
      }

      if (error) {
        return next(error);
      }

      next();
    });
  },
  uploadImageController,
);

export default router;
