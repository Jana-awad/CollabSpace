import { get, patch, post } from "./http";
import type { AdminStats, AdminUser, Page, Project, Skill } from "../types";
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
  projects: (
    params: { search: string; status?: string; page: number; limit: number },
    s?: AbortSignal,
  ) => get<Page<Project>>("/admin/projects", params, s),
  cancel: (id: number) => patch<Project>(`/admin/projects/${id}/cancel`, {}),
  addSkill: (name: string) => post<Skill>("/admin/skills", { name }),
  editSkill: (id: number, name: string) =>
    patch<Skill>(`/admin/skills/${id}`, { name }),
};
