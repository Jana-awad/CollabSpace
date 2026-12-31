import type { Request, Response } from "express";
import { ZodError } from "zod";

// Import validation schemas from DTO.
import {
  createProjectSchema,
  updateProjectSchema,
  projectDiscoverySchema,
} from "../../dto/projectValidation.js";

// Import service functions.
import {
  createProject as createProjectService,
  deleteProject as deleteProjectService,
  getProjectById as getProjectByIdService,
  listMyProjects as listMyProjectsService,
  listProjects as listProjectsService,
  ProjectServiceError,
  updateProject as updateProjectService,
  cancelProjectWithoutHiring,
  closeProjectApplications as closeProjectApplicationsService,
} from "./projects.service.js";

// ==============================
// HELPER FUNCTIONS
// ==============================

// Get the authenticated client's profile ID.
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

// Get and validate the project ID.
function getProjectId(req: Request): number {
  const projectId = Number(req.params.id);

  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new ProjectServiceError("Project ID must be a positive number.", 400);
  }

  return projectId;
}

// ==============================
// ERROR HANDLING
// ==============================

function sendError(res: Response, error: unknown) {
  // Handle DTO validation errors.
  if (error instanceof ZodError) {
    return res.status(400).json({
      message: error.issues[0].message,
    });
  }

  // Handle service errors.
  if (error instanceof ProjectServiceError) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  // Handle unexpected errors.
  console.error(error);

  return res.status(500).json({
    message: "An unexpected server error occurred.",
  });
}

// ==============================
// 1. LIST ALL PROJECTS
// ==============================

export async function listProjects(req: Request, res: Response) {
  try {
    if (!req.user) {
      throw new ProjectServiceError("Authentication required.", 401);
    }

    if (!req.user.roles.includes("freelancer")) {
      throw new ProjectServiceError(
        "Only freelancers can discover projects.",
        403,
      );
    }

    const filters = projectDiscoverySchema.parse(req.query);

    const projects = await listProjectsService(req.user.profileId, filters);

    return res.status(200).json(projects);
  } catch (error) {
    return sendError(res, error);
  }
}

// ==============================
// 2. LIST MY PROJECTS
// ==============================

export async function listMyProjects(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);

    const projects = await listMyProjectsService(clientId);

    return res.status(200).json(projects);
  } catch (error) {
    return sendError(res, error);
  }
}

// ==============================
// 3. GET PROJECT BY ID
// ==============================

export async function getProject(req: Request, res: Response) {
  try {
    const user = req.user;
    if (!user) {
      throw new ProjectServiceError("Authentication required.", 401);
    }

    const projectId = getProjectId(req);

    const project = await getProjectByIdService(
      projectId,
      user.profileId,
      user.roles,
    );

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

// ==============================
// 4. CREATE PROJECT
// ==============================

export async function createProject(req: Request, res: Response) {
  try {
    // Get the authenticated client ID.
    const clientId = getClientId(req);

    // Validate the request body using DTO.
    const data = createProjectSchema.parse(req.body);

    // Send validated data to the service.
    const project = await createProjectService(clientId, data);

    return res.status(201).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

// ==============================
// 5. UPDATE PROJECT
// ==============================

export async function updateProject(req: Request, res: Response) {
  try {
    // Get the authenticated client ID.
    const clientId = getClientId(req);

    // Get the project ID from the URL.
    const projectId = getProjectId(req);

    // Validate the request body using DTO.
    const data = updateProjectSchema.parse(req.body);

    // Send validated changes to the service.
    const project = await updateProjectService(clientId, projectId, data);

    return res.status(200).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

export async function closeProjectApplications(req: Request, res: Response) {
  try {
    const clientId = getClientId(req);
    const projectId = getProjectId(req);
    const project = await closeProjectApplicationsService(projectId, clientId);
    return res.status(200).json(project);
  } catch (error) {
    return sendError(res, error);
  }
}

// ==============================
// 6. DELETE PROJECT
// ==============================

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
// CS-58: Cancel a project without hiring
export async function cancelProject(req: Request, res: Response) {
  try {
    const clientId = req.user?.profileId;

    if (!clientId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Invalid project ID.",
      });
    }

    const projectId = Number(id);

    if (req.body?.status !== "cancelled") {
      return res.status(400).json({
        message: "Invalid project status.",
      });
    }

    const project = await cancelProjectWithoutHiring(projectId, clientId);

    return res.status(200).json(project);
  } catch (error) {
    if (error instanceof ProjectServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}
