import { get, patch, post } from "./http";
import type { AdminStats, Page, UserInfo, Project, Skill } from "../types";
export const adminApi = {
  stats: (s?: AbortSignal) => get<AdminStats>("/admin/stats", undefined, s),
  users: (
    params: { search: string; role?: string; page: number; limit: number },
    s?: AbortSignal,
  ) => get<Page<UserInfo>>("/admin/users", params, s),
  projects: (
    params: { search: string; status?: string; page: number; limit: number },
    s?: AbortSignal,
  ) => get<Page<Project>>("/admin/projects", params, s),
  cancel: (id: number) => patch<Project>(`/admin/projects/${id}/cancel`, {}),
  addSkill: (name: string) => post<Skill>("/admin/skills", { name }),
  editSkill: (id: number, name: string) =>
    patch<Skill>(`/admin/skills/${id}`, { name }),
};
