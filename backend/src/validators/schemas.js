import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((val) => /^https?:\/\//i.test(val) || val.startsWith("/"), {
    message: "URL must use http, https, or a relative path",
  })
  .nullable()
  .optional();

const relativeOrHttpUrl = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (val) => /^https?:\/\//i.test(val) || val.startsWith("/"),
    "Must be an http(s) URL or relative path"
  )
  .nullable()
  .optional();

const positiveInt = z.coerce.number().int().positive();

export const idParamSchema = z.object({
  id: positiveInt,
});

export const projectFeatureParamSchema = z.object({
  projectId: positiveInt,
  featureId: positiveInt,
});

export const projectIdParamSchema = z.object({
  projectId: positiveInt,
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  technology: z.string().trim().max(120).optional(),
  featured: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const listTechnologiesQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
  featured: z.enum(["true", "false"]).optional(),
});

export const createProjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().trim().min(1).max(150),
  summary: z.string().trim().min(1).max(1000),
  description: z.string().trim().min(1).max(20000),
  imageUrl: relativeOrHttpUrl,
  liveUrl: optionalUrl,
  githubUrl: optionalUrl,
  featured: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
  technologyIds: z.array(positiveInt).default([]),
});

export const updateProjectSchema = createProjectSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided");

export const createFeatureSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(5000),
  imageUrl: relativeOrHttpUrl,
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const updateFeatureSchema = createFeatureSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided");

export const createTechnologySchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case")
    .optional(),
  category: z.string().trim().min(1).max(80),
  iconUrl: relativeOrHttpUrl,
  description: z.string().trim().max(1000).nullable().optional(),
  featured: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const updateTechnologySchema = createTechnologySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided");

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

const datePrecisionSchema = z.enum(["day", "month", "year"]);

export const createCertificateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    issuer: z.string().trim().min(1).max(150),
    issueDate: isoDateString,
    issueDatePrecision: datePrecisionSchema.default("day"),
    expiryDate: isoDateString.nullable().optional(),
    credentialId: z.string().trim().max(150).nullable().optional(),
    credentialUrl: optionalUrl,
    imageUrl: relativeOrHttpUrl,
    description: z.string().trim().max(2000).nullable().optional(),
    featured: z.boolean().default(false),
    displayOrder: z.coerce.number().int().min(0).default(0),
  })
  .refine(
    (d) => !d.expiryDate || d.expiryDate >= d.issueDate,
    "expiryDate cannot be before issueDate");

export const updateCertificateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    issuer: z.string().trim().min(1).max(150).optional(),
    issueDate: isoDateString.optional(),
    issueDatePrecision: datePrecisionSchema.optional(),
    expiryDate: isoDateString.nullable().optional(),
    credentialId: z.string().trim().max(150).nullable().optional(),
    credentialUrl: optionalUrl,
    imageUrl: relativeOrHttpUrl,
    description: z.string().trim().max(2000).nullable().optional(),
    featured: z.boolean().optional(),
    displayOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field must be provided");

export const socialLinkSchema = z.object({
  id: positiveInt.optional(),
  platform: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  url: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .refine((val) => /^https?:\/\//i.test(val), "URL must use http or https"),
  icon: z.string().trim().max(80).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().max(150).optional(),
    headline: z.string().trim().max(200).optional(),
    tagline: z.string().trim().max(250).nullable().optional(),
    bio: z.string().trim().max(10000).optional(),
    location: z.string().trim().max(150).nullable().optional(),
    email: z.string().trim().email().max(254).nullable().optional(),
    availabilityStatus: z.string().trim().max(80).nullable().optional(),
    resumeUrl: optionalUrl,
    avatarUrl: relativeOrHttpUrl,
    socialLinks: z.array(socialLinkSchema).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field must be provided");

export const createCommentSchema = z.object({
  authorName: z.string().trim().min(2).max(100),
  authorRole: z.string().trim().max(100).nullable().optional(),
  content: z.string().trim().min(2).max(2000),
});

export const moderateCommentSchema = z
  .object({ status: z.enum(["pending", "approved", "rejected"]).optional(), isPinned: z.boolean().optional() })
  .refine((data) => Object.keys(data).length > 0, "Provide status and/or isPinned");

export const listAdminCommentsQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(5000),
});

export const updateContactStatusSchema = z.object({
  status: z.enum(["unread", "read", "replied", "archived"]),
});

export const listContactQuerySchema = z.object({
  status: z.enum(["unread", "read", "replied", "archived"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
});

export const createExperienceSchema = z
  .object({
    role: z.string().trim().min(1).max(150),
    organization: z.string().trim().min(1).max(150),
    description: z.string().trim().max(5000).default(""),
    startDate: isoDateString,
    endDate: isoDateString.nullable().optional(),
    location: z.string().trim().max(150).nullable().optional(),
    experienceType: z.string().trim().min(1).max(60).default("Internship"),
    isCurrent: z.boolean().default(false),
    proofUrl: optionalUrl,
    displayOrder: z.coerce.number().int().min(0).default(0),
  })
  .refine((d) => !d.isCurrent || !d.endDate, "Ongoing experience cannot have an endDate")
  .refine((d) => !d.endDate || d.endDate >= d.startDate, "endDate cannot be before startDate");

export const updateExperienceSchema = z
  .object({
    role: z.string().trim().min(1).max(150).optional(),
    organization: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(5000).optional(),
    startDate: isoDateString.optional(),
    endDate: isoDateString.nullable().optional(),
    location: z.string().trim().max(150).nullable().optional(),
    experienceType: z.string().trim().min(1).max(60).optional(),
    isCurrent: z.boolean().optional(),
    proofUrl: optionalUrl,
    displayOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field must be provided");

const dojoTrialIds = [
  "ember-strike",
  "perfect-parry",
  "falling-leaves",
  "shadow-dodge",
  "silent-focus",
  "blade-memory",
  "wind-runner",
  "precision-cut",
  "final-trial",
];

export const dojoLeaderboardQuerySchema = z.object({
  trial: z.enum(["overall", ...dojoTrialIds]).default("overall"),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

export const submitDojoScoreSchema = z.object({
  trialId: z.enum(dojoTrialIds),
  playerName: z.string().trim().min(2).max(40),
  score: z.coerce.number().int().min(0).max(5000),
  durationMs: z.coerce.number().int().min(1000).max(600000),
  visitorId: z.string().trim().min(8).max(128).optional(),
});

const duelDifficulties = ["easy", "normal", "hard"];

export const duelLeaderboardQuerySchema = z.object({
  difficulty: z.enum(["all", ...duelDifficulties]).default("all"),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

export const submitDuelScoreSchema = z.object({
  playerName: z.string().trim().min(2).max(40),
  difficulty: z.enum(duelDifficulties),
  won: z.boolean(),
  roundsWon: z.coerce.number().int().min(0).max(2),
  roundsLost: z.coerce.number().int().min(0).max(2),
  perfectParries: z.coerce.number().int().min(0).max(50),
  damageDealt: z.coerce.number().int().min(0).max(400),
  durationMs: z.coerce.number().int().min(1000).max(600000),
  score: z.coerce.number().int().min(0).max(3500),
  visitorId: z.string().trim().min(8).max(128).optional(),
});
