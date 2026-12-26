export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HealthResponse {
  status: 'ok';
}

export interface ReadyResponse {
  status: 'ready' | 'not_ready';
  database: 'connected' | 'disconnected';
}

export interface TechnologySummary {
  id: number;
  name: string;
  slug: string;
  category: string;
  iconUrl: string | null;
}

export interface Technology extends TechnologySummary {
  description: string | null;
  featured: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFeature {
  id: number;
  projectId: number;
  title: string;
  description: string;
  imageUrl: string | null;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: number;
  slug: string;
  title: string;
  summary: string;
  description: string;
  imageUrl: string | null;
  liveUrl: string | null;
  githubUrl: string | null;
  featured: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
  technologies: TechnologySummary[];
}

export interface ProjectDetail extends Omit<Project, 'technologies'> {
  technologies: Technology[];
  features: ProjectFeature[];
}

export type DatePrecision = "day" | "month" | "year";

export interface Certificate {
  id: number;
  title: string;
  issuer: string;
  issueDate: string;
  issueDatePrecision: DatePrecision;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  imageUrl: string | null;
  description: string | null;
  featured: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SocialLink {
  id?: number;
  profileId?: number;
  platform: string;
  label: string;
  url: string;
  icon?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PortfolioProfile {
  id: number;
  fullName: string;
  headline: string;
  tagline: string | null;
  bio: string;
  location: string | null;
  email: string | null;
  availabilityStatus: string | null;
  resumeUrl: string | null;
  avatarUrl: string | null;
  updatedAt: string;
  socialLinks: SocialLink[];
}

export interface PortfolioStats {
  totalProjects: number;
  featuredProjects: number;
  totalTechnologies: number;
  totalCertificates: number;
  approvedComments: number;
  totalCommentLikes: number;
}

export type CommentStatus = 'pending' | 'approved' | 'rejected';

export interface CommentItem {
  id: number;
  authorName: string;
  authorRole: string | null;
  content: string;
  imageUrl: string | null;
  status?: CommentStatus;
  isPinned: boolean;
  likesCount: number;
  createdAt: string;
  updatedAt?: string;
}

export type ContactStatus = 'unread' | 'read' | 'replied' | 'archived';

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message?: string;
  status: ContactStatus;
  notificationSent?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  displayName: string;
  role: string;
}

export interface AuthSessionResponse {
  admin: AdminUser;
  csrfToken: string;
  expiresAt: string;
}

export interface MediaUploadResult {
  key: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface ListProjectsParams {
  search?: string;
  technology?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}

export interface ListTechnologiesParams {
  category?: string;
  search?: string;
  featured?: boolean;
}

export interface CreateProjectInput {
  slug: string;
  title: string;
  summary: string;
  description: string;
  imageUrl?: string | null;
  liveUrl?: string | null;
  githubUrl?: string | null;
  featured?: boolean;
  displayOrder?: number;
  technologyIds?: number[];
}

export interface CreateFeatureInput {
  title: string;
  description: string;
  imageUrl?: string | null;
  displayOrder?: number;
}

export interface CreateTechnologyInput {
  name: string;
  slug?: string;
  category: string;
  iconUrl?: string | null;
  description?: string | null;
  featured?: boolean;
  displayOrder?: number;
}

export interface CreateCertificateInput {
  title: string;
  issuer: string;
  issueDate: string;
  issueDatePrecision?: DatePrecision;
  expiryDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  featured?: boolean;
  displayOrder?: number;
}

export interface UpdateProfileInput {
  fullName?: string;
  headline?: string;
  tagline?: string | null;
  bio?: string;
  location?: string | null;
  email?: string | null;
  availabilityStatus?: string | null;
  resumeUrl?: string | null;
  avatarUrl?: string | null;
  socialLinks?: SocialLink[];
}

export interface CreateContactInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface Experience {
  id: number;
  role: string;
  organization: string;
  description: string;
  startDate: string;
  endDate: string | null;
  location: string | null;
  experienceType: string;
  isCurrent: boolean;
  proofUrl: string | null;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExperienceInput {
  role: string;
  organization: string;
  description?: string;
  startDate: string;
  endDate?: string | null;
  location?: string | null;
  experienceType?: string;
  isCurrent?: boolean;
  proofUrl?: string | null;
  displayOrder?: number;
}

export type DojoTrialId =
  | "ember-strike"
  | "perfect-parry"
  | "falling-leaves"
  | "shadow-dodge"
  | "silent-focus"
  | "blade-memory"
  | "wind-runner"
  | "precision-cut"
  | "final-trial";

export interface DojoLeaderboardEntry {
  id?: number;
  trialId?: DojoTrialId;
  playerName: string;
  score: number;
  durationMs?: number;
  trialsCompleted?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubmitDojoScoreInput {
  trialId: DojoTrialId;
  playerName: string;
  score: number;
  durationMs: number;
  visitorId?: string;
}

export type DuelDifficulty = "easy" | "normal" | "hard";

export interface DuelLeaderboardEntry {
  id: number;
  playerName: string;
  difficulty: DuelDifficulty;
  won: boolean;
  roundsWon: number;
  roundsLost: number;
  perfectParries: number;
  damageDealt: number;
  durationMs: number;
  score: number;
  createdAt: string;
}

export interface SubmitDuelScoreInput {
  playerName: string;
  difficulty: DuelDifficulty;
  won: boolean;
  roundsWon: number;
  roundsLost: number;
  perfectParries: number;
  damageDealt: number;
  durationMs: number;
  score: number;
  visitorId?: string;
}
