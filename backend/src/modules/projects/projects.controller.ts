import type { Request, Response } from "express";

import {
  createProject as createProjectService,
  deleteProject as deleteProjectService,
  getProjectById as getProjectByIdService,
  listMyProjects as listMyProjectsService,
  listProjects as listProjectsService,
  ProjectServiceError,
  updateProject as updateProjectService,
} from "./projects.service.js";

// Get the authenticated client's profile ID
function getClientId(req: Request): number {
  const user = req.user;

  if (!user) {
    throw new ProjectServiceError("Please log in first.", 401);
  }

  if (!user.roles.includes("client")) {
    throw new ProjectServiceError("Only clients can manage projects.", 403);
  }

  return user.profileId;
}

// Get and validate the project ID
function getProjectId(req: Request): number {
  const projectId = Number(req.params.id);

  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new ProjectServiceError("Project ID must be a positive number.", 400);
  }

  return projectId;
}

// Handle errors
function sendError(res: Response, error: unknown) {
  if (error instanceof ProjectServiceError) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  console.error(error);

  return res.status(500).json({
    message: "An unexpected server error occurred.",
  });
}

// List all projects
export async function listProjects(_req: Request, res: Response) {
  try {
    const projects = await listProjectsService();

    return res.status(200).json(projects);
  } catch (error) {
    return sendError(res, error);
  }
}

// List the authenticated client's projects
export async function listMyProjects(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);

    const projects = await listMyProjectsService(clientId);

    return res.status(200).json(projects);
  } catch (error) {
    return sendError(res, error);
  }
}

// Get a specific project by ID
export async function getProject(req: Request, res: Response) {
  try {
    const projectId = getProjectId(req);

    const project = await getProjectByIdService(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    return res.status(200).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

// Create a new project
export async function createProject(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);

    const project = await createProjectService(clientId, req.body);

    return res.status(201).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

// Update an existing project
export async function updateProject(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);
    const projectId = getProjectId(req);

    const project = await updateProjectService(clientId, projectId, req.body);

    return res.status(200).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

// Delete an existing project
export async function deleteProject(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);
    const projectId = getProjectId(req);

    const deleted = await deleteProjectService(clientId, projectId);

    if (!deleted) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    return res.status(200).json({
      message: "Project deleted successfully.",
    });
  } catch (error) {
    return sendError(res, error);
  }
}
