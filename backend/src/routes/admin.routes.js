import express from "express";
import {
  createCertificate,
  createProject,
  createProjectFeature,
  createTechnology,
  deleteCertificate,
  deleteComment,
  deleteContactMessage,
  deleteProject,
  deleteProjectFeature,
  deleteTechnology,
  listAdminComments,
  listContactMessages,
  moderateComment,
  updateCertificate,
  updateContactMessageStatus,
  updateProfile,
  updateProject,
  updateProjectFeature,
  updateTechnology,
  uploadCertificateImage,
  uploadFeatureImage,
  uploadProfileAvatar,
  uploadProjectImage,
} from "../controllers/admin.controller.js";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { uploadSingleImage } from "../middleware/upload.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createCertificateSchema,
  createFeatureSchema,
  createProjectSchema,
  createTechnologySchema,
  idParamSchema,
  listAdminCommentsQuerySchema,
  listContactQuerySchema,
  moderateCommentSchema,
  projectFeatureParamSchema,
  projectIdParamSchema,
  updateCertificateSchema,
  updateContactStatusSchema,
  updateFeatureSchema,
  updateProfileSchema,
  updateProjectSchema,
  updateTechnologySchema,
} from "../validators/schemas.js";

const router = express.Router();

// All admin routes require authentication + CSRF token for mutations
router.use(requireAuth, requireCsrf);

// Projects
router.post("/projects", validate(createProjectSchema, "body"), createProject);
router.patch(
  "/projects/:id",
  validate(idParamSchema, "params"),
  validate(updateProjectSchema, "body"),
  updateProject
);
router.delete("/projects/:id", validate(idParamSchema, "params"), deleteProject);
router.post(
  "/projects/:id/image",
  validate(idParamSchema, "params"),
  uploadSingleImage("image"),
  uploadProjectImage
);

// Project Features
router.post(
  "/projects/:projectId/features",
  validate(projectIdParamSchema, "params"),
  validate(createFeatureSchema, "body"),
  createProjectFeature
);
router.patch(
  "/projects/:projectId/features/:featureId",
  validate(projectFeatureParamSchema, "params"),
  validate(updateFeatureSchema, "body"),
  updateProjectFeature
);
router.delete(
  "/projects/:projectId/features/:featureId",
  validate(projectFeatureParamSchema, "params"),
  deleteProjectFeature
);
router.post(
  "/projects/:projectId/features/:featureId/image",
  validate(projectFeatureParamSchema, "params"),
  uploadSingleImage("image"),
  uploadFeatureImage
);

// Technologies
router.post(
  "/technologies",
  validate(createTechnologySchema, "body"),
  createTechnology
);
router.patch(
  "/technologies/:id",
  validate(idParamSchema, "params"),
  validate(updateTechnologySchema, "body"),
  updateTechnology
);
router.delete(
  "/technologies/:id",
  validate(idParamSchema, "params"),
  deleteTechnology
);

// Certificates
router.post(
  "/certificates",
  validate(createCertificateSchema, "body"),
  createCertificate
);
router.patch(
  "/certificates/:id",
  validate(idParamSchema, "params"),
  validate(updateCertificateSchema, "body"),
  updateCertificate
);
router.delete(
  "/certificates/:id",
  validate(idParamSchema, "params"),
  deleteCertificate
);
router.post(
  "/certificates/:id/image",
  validate(idParamSchema, "params"),
  uploadSingleImage("image"),
  uploadCertificateImage
);

// Profile
router.patch("/profile", validate(updateProfileSchema, "body"), updateProfile);
router.post(
  "/profile/avatar",
  uploadSingleImage("image"),
  uploadProfileAvatar
);

// Comments moderation
router.get(
  "/comments",
  validate(listAdminCommentsQuerySchema, "query"),
  listAdminComments
);
router.patch(
  "/comments/:id",
  validate(idParamSchema, "params"),
  validate(moderateCommentSchema, "body"),
  moderateComment
);
router.delete("/comments/:id", validate(idParamSchema, "params"), deleteComment);

// Contact messages
router.get(
  "/contacts",
  validate(listContactQuerySchema, "query"),
  listContactMessages
);
router.patch(
  "/contacts/:id",
  validate(idParamSchema, "params"),
  validate(updateContactStatusSchema, "body"),
  updateContactMessageStatus
);
router.delete(
  "/contacts/:id",
  validate(idParamSchema, "params"),
  deleteContactMessage
);

export default router;
