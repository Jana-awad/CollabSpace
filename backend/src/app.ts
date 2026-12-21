import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRoutes } from "./modules/auth/authRoutes.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.js";

const app = express();

// credentials: true is required so browsers send the HttpOnly refreshToken cookie.
const allowedOrigins = [
  process.env.APP_BASE_URL,
  "http://localhost:5174",
  "http://localhost:5173",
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
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    message: "CollabSpace API is running",
  });
});

app.use("/api/auth", authRoutes);


app.get("/api/docs.json", (_req, res) => {
  res.status(200).json(swaggerSpec);
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Catch-all 404 and centralized error handler must stay at the end of the chain.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;