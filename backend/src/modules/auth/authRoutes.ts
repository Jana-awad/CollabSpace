import { Router } from "express";
import {
  login,
  logout,
  refresh,
  register,
  resendVerification,
  verifyEmail,
} from "./authController.js";

export const authRoutes = Router();

authRoutes.post("/register", register);
authRoutes.post("/login", login);
authRoutes.post("/refresh", refresh);
authRoutes.post("/logout", logout);
authRoutes.post("/verify-email", verifyEmail);
authRoutes.post("/resend-verification", resendVerification);
