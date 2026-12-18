import { get, post, patch } from "./http";
import type {
  Conversation,
  Message,
  Deliverable,
  DeliverableInput,
  Review,
} from "../types";
export const chatApi = {
  list: (role: "client" | "freelancer", s?: AbortSignal) =>
    get<Conversation[]>("/conversations", { role }, s),
  create: (project_id: number, freelancer_id: number) =>
    post<Conversation>("/conversations", { project_id, freelancer_id }),
  messages: (id: number, s?: AbortSignal) =>
    get<Message[]>(`/conversations/${id}/messages`, undefined, s),
  send: (id: number, content: string) =>
    post<Message>(`/conversations/${id}/messages`, { content }),
  read: (id: number) => patch<void>(`/conversations/${id}/read`, {}),
};
export const deliveryApi = {
  list: (projectId: number, s?: AbortSignal) =>
    get<Deliverable[]>(`/projects/${projectId}/deliverables`, undefined, s),
  submit: (projectId: number, body: DeliverableInput) =>
    post<Deliverable>(`/projects/${projectId}/deliverables`, body),
  resubmit: (id: number, body: DeliverableInput) =>
    patch<Deliverable>(`/deliverables/${id}/resubmit`, body),
  approve: (id: number) =>
    patch<Deliverable>(`/deliverables/${id}/review`, { status: "approved" }),
  revise: (id: number, revision_feedback: string) =>
    patch<Deliverable>(`/deliverables/${id}/review`, {
      status: "revision_requested",
      revision_feedback,
    }),
};
export const reviewsApi = {
  mine: (s?: AbortSignal) => get<Review[]>("/reviews/mine", undefined, s),
  list: (projectId: number, s?: AbortSignal) =>
    get<Review[]>(`/projects/${projectId}/reviews`, undefined, s),
  create: (
    projectId: number,
    body: { reviewee_id: number; rating: number; comment: string | null },
  ) => post<Review>(`/projects/${projectId}/reviews`, body),
};
