import axios from "axios";
import { get, post, patch, remove } from "./http";

import type {
  Project,
  ProjectInput,
  Proposal,
  ProposalInput,
  Page,
  AiMatch,
} from "../types";

export const projectsApi = {
  list: (
    params: {
      search?: string;
      category?: string;
      skill_id?: number;
      min_budget?: number;
      max_budget?: number;
      page: number;
      limit: number;
    },
    s?: AbortSignal,
  ) => get<Page<Project>>("/projects", params, s),

  // The mine endpoint is restricted to project owners. A freelancer's
  // collaborations are the projects for their accepted proposals.
  mine: async (
    role: "client" | "freelancer",
    s?: AbortSignal,
    proposals?: Proposal[],
  ): Promise<Project[]> => {
    if (role === "client") return get<Project[]>("/projects/mine", { role }, s);
    const rows = proposals ?? (await proposalsApi.mine(s));
    return Promise.all(
      rows
        .filter((row) => row.status === "accepted")
        .map(async (row) => ({
          ...(await projectsApi.get(row.project_id, s)),
          accepted_proposal: row,
          my_proposal: row,
        })),
    );
  },

  get: async (id: number, s?: AbortSignal) => {
    try {
      return await get<Project>(`/projects/${id}`, undefined, s);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new Error(
          "This project is no longer available. It may have closed or been removed.",
        );
      }
      throw error;
    }
  },

  create: (body: ProjectInput) => post<Project>("/projects", body),

  update: (id: number, body: ProjectInput) =>
    patch<Project>(`/projects/${id}`, body),

  closeApplications: (id: number) =>
    patch<Project>(`/projects/${id}/applications/close`),

  delete: (id: number) => remove(`/projects/${id}`),

  cancel: (id: number) =>
    patch<Project>(`/projects/${id}/status`, {
      status: "cancelled",
    }),

  complete: (id: number) => post<Project>(`/projects/${id}/complete`),
};

export const proposalsApi = {
  mine: (s?: AbortSignal) => get<Proposal[]>("/proposals/mine", undefined, s),

  list: (id: number, s?: AbortSignal) =>
    get<Proposal[]>(`/projects/${id}/proposals`, undefined, s),

  // CS-56: Connect proposal submission to backend
  create: (id: number, body: ProposalInput) =>
    post<Proposal>("/proposals", {
      ...body,
      project_id: id,
    }),

  // CS-97: Withdraw a pending proposal
  withdraw: (id: number) => patch<Proposal>(`/proposals/${id}/withdraw`, {}),

  accept: (id: number) =>
    patch<Proposal>(`/proposals/${id}/status`, {
      status: "accepted",
    }),

  reject: (id: number) =>
    patch<Proposal>(`/proposals/${id}/status`, {
      status: "rejected",
    }),
};

export const matchesApi = {
  generateFreelancers: (id: number) =>
    post<AiMatch[]>(`/projects/${id}/matches`, undefined, { timeout: 120_000 }),
  freelancers: (id: number, s?: AbortSignal) =>
    get<AiMatch[]>(`/projects/${id}/matches`, undefined, s),

  // Retrieve saved recommendations using GET
  projects: (s?: AbortSignal) =>
    get<AiMatch[]>("/matches/projects", undefined, s),

  // CS-65: Generate or regenerate project recommendations.
  // and save recommendations using POST
  generateProjects: () =>
    post<AiMatch[]>("/matches/projects", undefined, {
      timeout: 120_000,
    }),
};
