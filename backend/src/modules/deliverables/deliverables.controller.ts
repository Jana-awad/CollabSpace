import type { Request, Response, NextFunction } from "express";

import {
  listDeliverables,
  createDeliverable,
  resubmitDeliverable,
  reviewDeliverable,
  completeProject,
} from "./deliverables.service.js";

import {
  deliverableIdSchema,
  deliverableSchema,
  deliverableReviewSchema,
} from "../../dto/deliverableValidation.js";

import { AppError } from "../../errors/AppError.js";

// Get the authenticated user.
function getUser(req: Request) {
  if (!req.user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Authentication required.",
    );
  }

  return req.user;
}

// CS-70: List project deliverables.
export async function getDeliverables(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getUser(req);
    const projectId = deliverableIdSchema.parse(req.params.id);

    const deliverables = await listDeliverables(
      projectId,
      user,
    );

    return res.status(200).json({
      success: true,
      data: deliverables,
    });
  } catch (error) {
    next(error);
  }
}

// CS-70: Submit a deliverable.
export async function submitDeliverable(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getUser(req);
    const projectId = deliverableIdSchema.parse(req.params.id);
    const data = deliverableSchema.parse(req.body);

    const deliverable = await createDeliverable(
      projectId,
      user,
      data,
    );

    return res.status(201).json({
      success: true,
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
}

// CS-70: Resubmit a revised deliverable.
export async function resubmitWork(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getUser(req);

    const deliverableId = deliverableIdSchema.parse(
      req.params.id,
    );

    const data = deliverableSchema.parse(req.body);

    const deliverable = await resubmitDeliverable(
      deliverableId,
      user,
      data,
    );

    return res.status(200).json({
      success: true,
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
}


// CS-104: Review a submitted deliverable.
export async function reviewWork(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getUser(req);

    const deliverableId = deliverableIdSchema.parse(
      req.params.id,
    );

    const data = deliverableReviewSchema.parse(req.body);

    const deliverable = await reviewDeliverable(
      deliverableId,
      user,
      data,
    );

    return res.status(200).json({
      success: true,
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
}



// CS-104: Complete a collaboration.
export async function completeCollaboration(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getUser(req);

    const projectId = deliverableIdSchema.parse(
      req.params.id,
    );

    const project = await completeProject(
      projectId,
      user,
    );

    return res.status(200).json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
}