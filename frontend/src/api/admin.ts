import { get, patch, post, remove } from "./http";
import type {
  AdminStats,
  AdminUser,
  AdminProject,
  Page,
  Project,
  Skill,
} from "../types";

export const adminApi = {
  stats: (s?: AbortSignal) => get<AdminStats>("/admin/stats", undefined, s),
  users: async (
    params: {
      search: string;
      role?: string;
      page: number;
      limit: number;
    },
    s?: AbortSignal,
  ): Promise<Page<AdminUser>> => {
    // Retrieve users from backend
    const users = await get<AdminUser[]>(
      "/admin/users",
      { search: params.search },
      s,
    );

    // Filter users by role
    const filteredUsers = params.role
      ? users.filter((user) => user.role.some((role) => role === params.role))
      : users;

    // Calculate pagination
    const start = (params.page - 1) * params.limit;

    const items = filteredUsers.slice(start, start + params.limit);

    return {
      items: items,
      total: filteredUsers.length,
      page: params.page,
      limit: params.limit,
    };
  },
  projects: async (
    params: {
      search: string;
      status?: string;
      page: number;
      limit: number;
    },
    s?: AbortSignal,
  ): Promise<Page<AdminProject>> => {
    // Retrieve projects from backend
    const projects = await get<AdminProject[]>(
      "/admin/projects",
      { search: params.search },
      s,
    );

    // Filter projects by status
    const filteredProjects = params.status
      ? projects.filter((project) => project.status === params.status)
      : projects;

    // Calculate pagination
    const start = (params.page - 1) * params.limit;

    const items = filteredProjects.slice(start, start + params.limit);

    return {
      items: items,
      total: filteredProjects.length,
      page: params.page,
      limit: params.limit,
    };
  },
  cancel: (id: number) =>
    patch<Pick<Project, "id" | "status">>(`/admin/projects/${id}/status`, {
      status: "cancelled",
    }),
  addSkill: (name: string) => post<Skill>("/admin/skills", { name }),
  editSkill: (id: number, name: string) =>
    patch<Skill>(`/admin/skills/${id}`, { name }),
  skills: (s?: AbortSignal) => get<Skill[]>("/admin/skills", undefined, s),
  deleteSkill: (id: number) => remove(`/admin/skills/${id}`),
};
