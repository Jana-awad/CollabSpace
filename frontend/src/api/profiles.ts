import { get, post, put, patch, remove } from "./http";
import type {
  Profile,
  UserInfo,
  UserSkill,
  PortfolioItem,
  Skill,
  PublicUser,
  Page,
} from "../types";
export type ProfileInput = Partial<
  Pick<
    UserInfo,
    | "first_name"
    | "last_name"
    | "profile_image_url"
    | "bio"
    | "professional_title"
    | "years_of_experience"
    | "availability_status"
  >
>;
type PortfolioInput = Pick<
  PortfolioItem,
  "title" | "description" | "project_url" | "image_url"
>;
export const profileApi = {
  me: (s?: AbortSignal) =>
    get<UserInfo & Partial<Profile>>("/profiles/me", undefined, s),
  get: (id: number, s?: AbortSignal) =>
    get<PublicUser & Partial<Profile>>(`/profiles/${id}`, undefined, s),
  update: (body: ProfileInput) => patch<UserInfo>("/profiles/me", body),
  skills: (s?: AbortSignal) => get<Skill[]>("/skills", undefined, s),

  createSkill: (name: string) => post<Skill>("/skills", { name }),
  setSkills: (skills: Pick<UserSkill, "skill_id" | "proficiency_level">[]) =>
    put<UserSkill[]>("/profiles/me/skills", { skills }),
  portfolios: {
    list: (s?: AbortSignal) =>
      get<PortfolioItem[]>("/profiles/me/portfolio", undefined, s),

    create: (body: PortfolioInput) =>
      post<PortfolioItem>("/profiles/me/portfolio", body),

    update: (id: number, body: PortfolioInput) =>
      patch<PortfolioItem>(`/profiles/me/portfolio/${id}`, body),

    delete: (id: number) => remove(`/profiles/me/portfolio/${id}`),
  },
  talent: (
    params: { search?: string; skill_id?: number; page: number; limit: number },
    s?: AbortSignal,
  ) => get<Page<PublicUser>>("/freelancers", params, s),
};
