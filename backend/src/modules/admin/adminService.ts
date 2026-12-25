import {
  getAdminStats,
  getAdminUsers,
  getAdminProjects,
  cancelAdminProject,
} from "./adminRepository.js";

import { closeExpiredProjects } from "../projects/projects.service.js";
// GET DASHBOARD STATISTICS
export async function getDashboardStatistics() {
  return await getAdminStats();
}

// GET USERS
export async function getUsers(search: string = "") {
  return await getAdminUsers(search);
}
// GET ALL PROJECTS
export async function getProjects(search: string = "") {
  await closeExpiredProjects();

  return await getAdminProjects(search);
}

// CANCEL PROJECT
export async function cancelProject(projectId: number) {
  return await cancelAdminProject(projectId);
}
