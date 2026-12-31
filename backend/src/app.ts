import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import projectRouter from "./modules/projects/projects.routes.js";
import { authRoutes } from "./modules/auth/authRoutes.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { profileRoutes } from "./modules/profiles/profileRoutes.js";
import portfolioRoutes from "./modules/portfolios/portfolioRoutes.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.js";
import skillRoutes from "./modules/skills/skillRoutes.js";
import proposalRouter from "./modules/proposals/proposals.routes.js";
import talentRoutes from "./modules/talent/talentRoutes.js";
import uploadRoutes from "./modules/uploads/uploadRoutes.js";
import matchingRoutes from "./modules/ai_matches/matchingRoutes.js";
import { UPLOAD_DIRECTORY } from "./modules/uploads/uploadService.js";
import adminRoutes from "./modules/admin/adminRoutes.js";
import conversationRouter from "./modules/conversations/conversations.routes.js";
import deliverableRoutes from "./modules/deliverables/deliverables.routes.js";
import helmet from "helmet";
import { AppError } from "./errors/AppError.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
const app = express();
// Security headers
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        upgradeInsecureRequests: process.env.RENDER === "true" ? [] : null,
      },
    },
  }),
);
// Allowed origins
const allowedOrigins = [
  process.env.APP_BASE_URL,
  process.env.RENDER_EXTERNAL_URL,
  "http://localhost:5174",
  "http://localhost:5173",
  "http://localhost:5001",
]
  .filter((value): value is string => Boolean(value))
  .flatMap((value) => value.split(",").map((origin) => origin.trim()))
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new AppError(403, "CORS_FORBIDDEN", "This origin is not allowed."),
      );
    },
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use("/api", matchingRoutes);
// Deliverable submission and resubmission routes.
app.use("/api", deliverableRoutes);

app.use("/api/projects", projectRouter);

app.use("/api/proposals", proposalRouter);
app.use("/api/conversations", conversationRouter);
// Authentication routes
app.use("/api/auth", authRoutes);

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    message: "CollabSpace API is running",
  });
});

app.use("/api/profiles", profileRoutes);
app.use("/api", portfolioRoutes);
app.use("/api", skillRoutes);
app.use("/api", talentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use(
  "/uploads",
  express.static(UPLOAD_DIRECTORY, {
    index: false,
    setHeaders: (res) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);
// Swagger JSON documentation
app.get("/api/docs.json", (_req, res) => {
  res.status(200).json(swaggerSpec);
});

// Swagger UI
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// Serve React frontend in production
if (process.env.NODE_ENV === "production") {
  const frontendDist = fileURLToPath(
    new URL("../../frontend/dist/", import.meta.url),
  );

  // Unknown API and upload routes must return errors
  app.use("/api", notFoundHandler);
  app.use("/uploads", notFoundHandler);

  // Serve compiled React files
  app.use(express.static(frontendDist));

  // Support React Router when refreshing a page
  app.get("/{*splat}", (req, res, next) => {
    if (path.extname(req.path) || !req.accepts("html")) {
      return next();
    }

    return res.sendFile(path.join(frontendDist, "index.html"));
  });
}

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
