import { Router } from "express";
import {
  createProject,
  deleteProject,
  getProject,
  listMyProjects,
  listProjects,
  updateProject,
} from "./projects.controller.js";

const projectRouter = Router();

projectRouter.get("/", listProjects);
projectRouter.get("/mine", listMyProjects);
projectRouter.get("/:id", getProject);
projectRouter.post("/", createProject);
projectRouter.patch("/:id", updateProject);
projectRouter.delete("/:id", deleteProject);

export default projectRouter;