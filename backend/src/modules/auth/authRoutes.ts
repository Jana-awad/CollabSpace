import { Router } from "express";
import { requireAuth } from "../../middlewares/authMiddleware.js";
import {
  login,
  logout,
  me,
  refresh,
  register,
  resendVerification,
  verifyEmail,
} from "./authController.js";

export const authRoutes = Router();

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             email: "client@example.com"
 *             password: "Password123!"
 *             fullName: "Nadia Haddad"
 *             role: "client"
 *     responses:
 *       201:
 *         description: Account created successfully
 *       400:
 *         description: Validation error or invalid JSON
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *       409:
 *         description: Email is already registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.post("/register", register);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Log in with email and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             email: "client@example.com"
 *             password: "Password123!"
 *     responses:
 *       200:
 *         description: Authenticated; returns access token and sets HttpOnly refreshToken cookie
 *       400:
 *         description: Validation error or invalid JSON
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *       401:
 *         description: Invalid email or password
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.post("/login", login);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Refresh the access token using the HttpOnly refreshToken cookie
 *     responses:
 *       200:
 *         description: New access token issued
 *       401:
 *         description: Missing, invalid, or expired refresh token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.post("/refresh", refresh);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Log out and clear the refreshToken cookie
 *     responses:
 *       200:
 *         description: Logged out successfully
 */
authRoutes.post("/logout", logout);

/**
 * @openapi
 * /api/auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify a user's email address with a verification token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             token: "your-verification-token"
 *     responses:
 *       200:
 *         description: Email verified successfully
 *       400:
 *         description: Validation error or invalid/expired token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.post("/verify-email", verifyEmail);

/**
 * @openapi
 * /api/auth/resend-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Resend the email verification link
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             email: "client@example.com"
 *     responses:
 *       200:
 *         description: Verification email sent (or generic success response)
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.post("/resend-verification", resendVerification);

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get the currently authenticated user's profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile and role claims
 *       401:
 *         description: Missing or invalid Bearer token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
authRoutes.get("/me", requireAuth, me);