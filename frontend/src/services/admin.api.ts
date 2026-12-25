import type {
  AuthSessionResponse,
  Certificate,
  CommentItem,
  CommentStatus,
  ContactMessage,
  ContactStatus,
  CreateCertificateInput,
  CreateFeatureInput,
  CreateProjectInput,
  CreateTechnologyInput,
  MediaUploadResult,
  Pagination,
  PortfolioProfile,
  Project,
  ProjectDetail,
  ProjectFeature,
  Technology,
  UpdateProfileInput,
} from "../types/api";

import { apiRequest, buildQueryString, setCsrfToken } from "./http";

export async function loginAdmin(identifier: string, password: string): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>(
    "/auth/login",
    {
      method: "POST",
      body: { identifier, password },
    });

  setCsrfToken(res.csrfToken);
  return res;
}

export async function getAdminSession(): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>(
    "/auth/session");

  setCsrfToken(res.csrfToken);
  return res;
}

export async function logoutAdmin(): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>(
    "/auth/logout",
    {
      method: "POST",
      includeCsrf: true,
    });

  setCsrfToken(null);
  return res;
}

function uploadImageForm(file: File): FormData {
  const formData = new FormData();
  formData.append("image", file);
  return formData;
}

export function createProject(input: CreateProjectInput): Promise<{ project: ProjectDetail }> {
  return apiRequest("/admin/projects", { method: "POST", body: input, includeCsrf: true });
}

export function updateProject(id: number, input: Partial<CreateProjectInput>): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/admin/projects/${id}`, { method: "PATCH", body: input, includeCsrf: true });
}

export function deleteProject(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/projects/${id}`, { method: "DELETE", includeCsrf: true });
}

export function uploadProjectImage(id: number, file: File): Promise<{
  project: Project;
  media: MediaUploadResult;
}> {
  return apiRequest(`/admin/projects/${id}/image`, { method: "POST", body: uploadImageForm(file), includeCsrf: true });
}

export function createProjectFeature(projectId: number, input: CreateFeatureInput): Promise<{ feature: ProjectFeature }> {
  return apiRequest(
    `/admin/projects/${projectId}/features`,
    {
      method: "POST",
      body: input,
      includeCsrf: true,
    });
}

export function updateProjectFeature(projectId: number, featureId: number, input: Partial<CreateFeatureInput>): Promise<{ feature: ProjectFeature }> {
  return apiRequest(
    `/admin/projects/${projectId}/features/${featureId}`,
    {
      method: "PATCH",
      body: input,
      includeCsrf: true,
    });
}

export function deleteProjectFeature(projectId: number, featureId: number): Promise<{ message: string }> {
  return apiRequest(
    `/admin/projects/${projectId}/features/${featureId}`,
    {
      method: "DELETE",
      includeCsrf: true,
    });
}

export function uploadFeatureImage(projectId: number, featureId: number, file: File): Promise<{
  feature: ProjectFeature;
  media: MediaUploadResult;
}> {
  return apiRequest(
    `/admin/projects/${projectId}/features/${featureId}/image`,
    {
      method: "POST",
      body: uploadImageForm(file),
      includeCsrf: true,
    });
}

export function createTechnology(input: CreateTechnologyInput): Promise<{ technology: Technology }> {
  return apiRequest("/admin/technologies", { method: "POST", body: input, includeCsrf: true });
}

export function updateTechnology(id: number, input: Partial<CreateTechnologyInput>): Promise<{ technology: Technology }> {
  return apiRequest(`/admin/technologies/${id}`, { method: "PATCH", body: input, includeCsrf: true });
}

export function deleteTechnology(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/technologies/${id}`, { method: "DELETE", includeCsrf: true });
}

export function uploadTechnologyIcon(id: number, file: File): Promise<{
  message: string;
  iconUrl: string;
  media: MediaUploadResult;
}> {
  return apiRequest(`/admin/technologies/${id}/icon`, { method: "POST", body: uploadImageForm(file), includeCsrf: true });
}

export function createCertificate(input: CreateCertificateInput): Promise<{ certificate: Certificate }> {
  return apiRequest("/admin/certificates", { method: "POST", body: input, includeCsrf: true });
}

export function updateCertificate(id: number, input: Partial<CreateCertificateInput>): Promise<{ certificate: Certificate }> {
  return apiRequest(`/admin/certificates/${id}`, { method: "PATCH", body: input, includeCsrf: true });
}

export function deleteCertificate(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/certificates/${id}`, { method: "DELETE", includeCsrf: true });
}

export function uploadCertificateImage(id: number, file: File): Promise<{
  certificate: Certificate;
  media: MediaUploadResult;
}> {
  return apiRequest(`/admin/certificates/${id}/image`, { method: "POST", body: uploadImageForm(file), includeCsrf: true });
}

export function updateProfile(input: UpdateProfileInput): Promise<{ profile: PortfolioProfile }> {
  return apiRequest("/admin/profile", { method: "PATCH", body: input, includeCsrf: true });
}

export function uploadProfileAvatar(file: File): Promise<{
  avatarUrl: string;
  media: MediaUploadResult;
}> {
  return apiRequest("/admin/profile/avatar", { method: "POST", body: uploadImageForm(file), includeCsrf: true });
}

export function uploadProfileResume(file: File): Promise<{
  message: string;
  resumeUrl: string;
  media: MediaUploadResult;
}> {
  const formData = new FormData();
  formData.append("resume", file);

  return apiRequest("/admin/profile/resume", { method: "POST", body: formData, includeCsrf: true });
}

export function getAdminComments(params: { status?: CommentStatus; page?: number; limit?: number; } = {}): Promise<{
  comments: CommentItem[];
  pagination: Pagination;
}> {
  const qs = buildQueryString(params);
  return apiRequest(`/admin/comments${qs}`);
}

export function moderateComment(id: number, input: { status?: CommentStatus; isPinned?: boolean; }): Promise<{ comment: CommentItem }> {
  return apiRequest(`/admin/comments/${id}`, { method: "PATCH", body: input, includeCsrf: true });
}

export function deleteComment(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/comments/${id}`, { method: "DELETE", includeCsrf: true });
}

export function getAdminContacts(params: { status?: ContactStatus; page?: number; limit?: number; } = {}): Promise<{
  messages: ContactMessage[];
  pagination: Pagination;
}> {
  const qs = buildQueryString(params);
  return apiRequest(`/admin/contacts${qs}`);
}

export function updateContactStatus(id: number, status: ContactStatus): Promise<{ contact: ContactMessage }> {
  return apiRequest(`/admin/contacts/${id}`, {
    method: "PATCH",
    body: { status },
    includeCsrf: true,
  });
}

export function deleteContact(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/contacts/${id}`, { method: "DELETE", includeCsrf: true });
}

// ---------- Experiences ----------

export function createExperience(input: import('../types/api').CreateExperienceInput): Promise<{ experience: import('../types/api').Experience }> {
  return apiRequest('/admin/experiences', { method: 'POST', body: input, includeCsrf: true });
}

export function updateExperience(id: number, input: Partial<import('../types/api').CreateExperienceInput>): Promise<{ experience: import('../types/api').Experience }> {
  return apiRequest(`/admin/experiences/${id}`, { method: 'PATCH', body: input, includeCsrf: true });
}

export function deleteExperience(id: number): Promise<{ message: string }> {
  return apiRequest(`/admin/experiences/${id}`, { method: 'DELETE', includeCsrf: true });
}
