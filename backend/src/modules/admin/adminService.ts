import { getAdminStats, getAdminUsers } from "./adminRepository.js";

// GET DASHBOARD STATISTICS
export async function getDashboardStatistics() {
  return await getAdminStats();
}

// GET USERS
export async function getUsers(search: string = "") {
  return await getAdminUsers(search);
}
