export type Role = "client" | "freelancer" | "admin";
// Roles that users can select during public registration.
export type MarketplaceRole = "client" | "freelancer";

export type ProjectStatus =
  | "open"
  | "applications_closed"
  | "in_progress"
  | "completed"
  | "cancelled";
export type ProposalStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export type DeliverableStatus = "submitted" | "revision_requested" | "approved";
export type Availability = "available" | "busy" | "unavailable";
export type Proficiency = "beginner" | "intermediate" | "advanced";
export interface Skill {
  id: number;
  name: string;
}
export interface UserSkill {
  user_id: number;
  skill_id: number;
  proficiency_level: Proficiency | null;
  skill?: Skill;
}
export interface UserInfo {
  id: number; // Profile ID from users_info
  account_id: number; // Account ID from users_account
  first_name: string;
  last_name: string;
  email: string;
  role: Role[];
  profile_image_url: string | null;
  bio: string | null;
  professional_title: string | null;
  years_of_experience: number | null;
  availability_status: Availability | null;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}
export type PublicUser = Omit<
  UserInfo,
  "account_id" | "email" | "created_at" | "updated_at"
> & { skills?: UserSkill[] };
export interface PortfolioItem {
  id: number;
  freelancer_id: number;
  title: string;
  description: string;
  project_url: string | null;
  image_url: string | null;
  created_at: string;
}
export interface Profile extends PublicUser {
  portfolio_items: PortfolioItem[];
  reviews: Review[];
  skills: UserSkill[];
  average_rating?: number | null;
}
export interface Session {
  user: UserInfo;
}
export interface Challenge {
  challenge_id: string;
  email: string;
  expires_at: string;
}
export interface Project {
  id: number;
  client_id: number;
  title: string;
  description: string;
  category: string;
  budget: number | string;
  currency: string;
  application_deadline: string;
  delivery_deadline: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  skills: Skill[];
  client?: PublicUser;
  proposal_count?: number;
  accepted_proposal?: Proposal | null;
  my_proposal?: Proposal | null;
}
export interface ProjectInput {
  title: string;
  description: string;
  category: string;
  budget: number;
  currency: string;
  application_deadline: string;
  delivery_deadline: string;
  skill_ids: number[];
}
export interface Proposal {
  id: number;
  project_id: number;
  freelancer_id: number;
  cover_letter: string;
  proposed_price: number | string;
  estimated_duration_days: number;
  status: ProposalStatus;
  submitted_at: string;
  updated_at: string;
  freelancer?: PublicUser;
  project?: Project;
}
export interface ProposalInput {
  cover_letter: string;
  proposed_price: number;
  estimated_duration_days: number;
}
export interface AiMatch {
  id: number;
  project_id: number;
  user_id: number;
  match_type: "freelancer_match" | "project_match";
  match_score: number | string;
  explanation: string;
  generated_at: string;
  project?: Project;
  user?: PublicUser;
}
export interface Conversation {
  id: number;
  project_id: number;
  client_id: number;
  freelancer_id: number;
  created_at: string;
  project?: Project;
  client?: PublicUser;
  freelancer?: PublicUser;
  unread_count?: number;
  last_message?: Message;
}
export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  content: string;
  is_read: boolean;
  sent_at: string;
}
export interface Deliverable {
  id: number;
  project_id: number;
  freelancer_id: number;
  title: string;
  description: string | null;
  file_url: string | null;
  submission_url: string | null;
  status: DeliverableStatus;
  revision_feedback: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}
export interface DeliverableInput {
  title: string;
  description: string | null;
  file_url: string | null;
  submission_url: string | null;
}
export interface Review {
  id: number;
  project_id: number;
  reviewer_id: number;
  reviewee_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: PublicUser;
  reviewee?: PublicUser;
  project?: Project;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export interface AdminStats {
  total_users: number;
  total_clients: number;
  total_freelancers: number;
  total_admins: number;
  total_projects: number;
  open_projects: number;
  applications_closed_projects: number;
  in_progress_projects: number;
  completed_projects: number;
  cancelled_projects: number;
  total_proposals: number;
  total_skills: number;
}
export interface AdminUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: Role[];
  profile_image_url: string | null;
  is_verified: boolean;
  created_at: string;
}
export interface AdminProject {
  id: number;
  client_id: number;
  title: string;
  description: string;
  category: string;
  budget: number | string;
  currency: string;
  application_deadline: string;
  delivery_deadline: string;
  status: ProjectStatus;
  client_first_name: string;
  client_last_name: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}
