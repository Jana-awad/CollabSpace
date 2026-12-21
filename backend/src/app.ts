import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import projectRouter from "./modules/projects/projects.routes.js";
const app = express();

app.use(
  cors({
    origin: "http://localhost:5174",
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/projects", projectRouter);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    message: "CollabSpace API is running",
  });
});

export default app;
