import type {
  Certificate,
  CommentItem,
  ContactMessage,
  CreateContactInput,
  DojoLeaderboardEntry,
  DojoTrialId,
  DuelDifficulty,
  DuelLeaderboardEntry,
  Experience,
  HealthResponse,
  ListProjectsParams,
  ListTechnologiesParams,
  Pagination,
  PortfolioProfile,
  PortfolioStats,
  Project,
  ProjectDetail,
  ReadyResponse,
  SubmitDojoScoreInput,
  SubmitDuelScoreInput,
  Technology,
} from '../types/api';
import { apiRequest, buildQueryString } from './http';

export function getHealth(): Promise<HealthResponse> {
  return apiRequest('/health');
}

export function getReady(): Promise<ReadyResponse> {
  return apiRequest('/ready');
}

export function getProjects(params: ListProjectsParams = {}): Promise<{ projects: Project[]; pagination: Pagination }> {
  const qs = buildQueryString({
    search: params.search,
    technology: params.technology,
    featured: params.featured,
    page: params.page,
    limit: params.limit,
  });
  return apiRequest(`/projects${qs}`);
}

export function getProjectBySlug(slug: string): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/projects/${encodeURIComponent(slug)}`);
}

export function getTechnologies(params: ListTechnologiesParams = {}): Promise<{ technologies: Technology[] }> {
  const qs = buildQueryString({
    category: params.category,
    search: params.search,
    featured: params.featured,
  });
  return apiRequest(`/technologies${qs}`);
}

export function getExperiences(): Promise<{ experiences: Experience[] }> {
  return apiRequest('/experiences');
}

export function getCertificates(): Promise<{ certificates: Certificate[] }> {
  return apiRequest('/certificates');
}

export function getCertificateById(id: number): Promise<{ certificate: Certificate }> {
  return apiRequest(`/certificates/${id}`);
}

export function getProfile(): Promise<{ profile: PortfolioProfile }> {
  return apiRequest('/profile');
}

export function getStats(): Promise<{ stats: PortfolioStats }> {
  return apiRequest('/stats');
}

export function getComments(params: { page?: number; limit?: number } = {}): Promise<{
  comments: CommentItem[];
  pagination: Pagination;
}> {
  const qs = buildQueryString(params);
  return apiRequest(`/comments${qs}`);
}

export function submitComment(input: { authorName: string; authorRole?: string; content: string; image?: File; }): Promise<{ message: string; comment: CommentItem }> {
  if (input.image) {
    const formData = new FormData();
    formData.append('authorName', input.authorName);
    if (input.authorRole) formData.append('authorRole', input.authorRole);
    formData.append('content', input.content);
    formData.append('image', input.image);
    return apiRequest('/comments', { method: 'POST', body: formData });
  }

  return apiRequest('/comments', {
    method: 'POST',
    body: {
      authorName: input.authorName,
      authorRole: input.authorRole,
      content: input.content,
    },
  });
}

export function likeComment(id: number): Promise<{ liked: boolean; likesCount: number }> {
  return apiRequest(`/comments/${id}/like`, { method: 'POST' });
}

export function submitContact(input: CreateContactInput): Promise<{ message: string; contact: ContactMessage }> {
  return apiRequest('/contact', { method: 'POST', body: input });
}

export function getDojoLeaderboard(trial: "overall" | DojoTrialId = "overall", limit = 15): Promise<{
  trial: "overall" | DojoTrialId;
  entries: DojoLeaderboardEntry[];
}> {
  const qs = buildQueryString({ trial, limit });
  return apiRequest(`/dojo/leaderboard${qs}`);
}

export function submitDojoScore(input: SubmitDojoScoreInput): Promise<{ entry: DojoLeaderboardEntry }> {
  return apiRequest('/dojo/scores', { method: 'POST', body: input });
}

export function getDuelLeaderboard(difficulty: "all" | DuelDifficulty = "all", limit = 15): Promise<{
  difficulty: "all" | DuelDifficulty;
  entries: DuelLeaderboardEntry[];
}> {
  const qs = buildQueryString({ difficulty, limit });
  return apiRequest(`/dojo/duel/leaderboard${qs}`);
}

export function submitDuelScore(input: SubmitDuelScoreInput): Promise<{ entry: DuelLeaderboardEntry }> {
  return apiRequest('/dojo/duel/scores', { method: 'POST', body: input });
}
