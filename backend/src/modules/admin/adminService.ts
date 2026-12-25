import {
  getAdminStats,
  getAdminUsers,
  getAdminProjects,
  cancelAdminProject,
} from "./adminRepository.js";
import { getAllSkills, createSkill } from "../skills/skillService.js";

import type { CreateSkillData } from "../../dto/skillValidation.js";

import { renameAdminSkill, deleteAdminSkill } from "./adminRepository.js";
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
// GET ALL SKILLS
export async function getSkills() {
  return await getAllSkills();
}

// CREATE OR REUSE SKILL
export async function addSkill(data: CreateSkillData) {
  return await createSkill(data);
}

// RENAME SKILL
export async function renameSkill(skillId: number, name: string) {
  return await renameAdminSkill(skillId, name);
}

// DELETE SKILL
export async function deleteSkill(skillId: number) {
  await deleteAdminSkill(skillId);
}
