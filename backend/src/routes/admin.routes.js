import express from "express";
import {
  createCertificate,
  createExperience,
  createProject,
  createProjectFeature,
  createTechnology,
  deleteCertificate,
  deleteComment,
  deleteContactMessage,
  deleteExperience,
  deleteProject,
  deleteProjectFeature,
  deleteTechnology,
  listAdminComments,
  listContactMessages,
  moderateComment,
  updateCertificate,
  updateContactMessageStatus,
  updateExperience,
  updateProfile,
  updateProject,
  updateProjectFeature,
  updateTechnology,
  uploadCertificateImage,
  uploadFeatureImage,
  uploadProfileAvatar,
  uploadProjectImage,
} from "../controllers/admin.controller.js";

import { uploadProfileResume } from "../controllers/resume.controller.js";
import { uploadTechnologyIcon } from "../controllers/technology-icon.controller.js";
import { requireAuth, requireCsrf } from "../middleware/auth.middleware.js";
import { uploadSingleImage, uploadSinglePdf } from "../middleware/upload.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createCertificateSchema,
  createExperienceSchema,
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
  updateExperienceSchema,
  updateFeatureSchema,
  updateProfileSchema,
  updateProjectSchema,
  updateTechnologySchema,
} from "../validators/schemas.js";

const router = express.Router();

router.use(requireAuth, requireCsrf);

// ==================== PROJECTS ====================

router.post("/projects", validate(createProjectSchema, "body"), createProject);

router.patch("/projects/:id", validate(idParamSchema, "params"), validate(updateProjectSchema, "body"), updateProject);

router.delete("/projects/:id", validate(idParamSchema, "params"), deleteProject);

router.post("/projects/:id/image", validate(idParamSchema, "params"), uploadSingleImage("image"), uploadProjectImage);

// ==================== PROJECT FEATURES ====================

router.post("/projects/:projectId/features", validate(projectIdParamSchema, "params"), validate(createFeatureSchema, "body"), createProjectFeature);

router.patch("/projects/:projectId/features/:featureId", validate(projectFeatureParamSchema, "params"), validate(updateFeatureSchema, "body"), updateProjectFeature);

router.delete("/projects/:projectId/features/:featureId", validate(projectFeatureParamSchema, "params"), deleteProjectFeature);

router.post("/projects/:projectId/features/:featureId/image", validate(projectFeatureParamSchema, "params"), uploadSingleImage("image"), uploadFeatureImage);

// ==================== TECHNOLOGIES ====================

router.post("/technologies", validate(createTechnologySchema, "body"), createTechnology);

router.patch("/technologies/:id", validate(idParamSchema, "params"), validate(updateTechnologySchema, "body"), updateTechnology);

router.delete("/technologies/:id", validate(idParamSchema, "params"), deleteTechnology);

router.post("/technologies/:id/icon", validate(idParamSchema, "params"), uploadSingleImage("image"), uploadTechnologyIcon);

// ==================== CERTIFICATES ====================

router.post("/certificates", validate(createCertificateSchema, "body"), createCertificate);

router.patch("/certificates/:id", validate(idParamSchema, "params"), validate(updateCertificateSchema, "body"), updateCertificate);

router.delete("/certificates/:id", validate(idParamSchema, "params"), deleteCertificate);

router.post("/certificates/:id/image", validate(idParamSchema, "params"), uploadSingleImage("image"), uploadCertificateImage);

// ==================== EXPERIENCES ====================

router.post("/experiences", validate(createExperienceSchema, "body"), createExperience);

router.patch("/experiences/:id", validate(idParamSchema, "params"), validate(updateExperienceSchema, "body"), updateExperience);

router.delete("/experiences/:id", validate(idParamSchema, "params"), deleteExperience);

// ==================== PROFILE ====================

router.patch("/profile", validate(updateProfileSchema, "body"), updateProfile);

router.post("/profile/avatar", uploadSingleImage("image"), uploadProfileAvatar);

// ==================== RESUME PDF ====================

router.post("/profile/resume", uploadSinglePdf("resume"), uploadProfileResume);

// ==================== COMMENTS ====================

router.get("/comments", validate(listAdminCommentsQuerySchema, "query"), listAdminComments);

router.patch("/comments/:id", validate(idParamSchema, "params"), validate(moderateCommentSchema, "body"), moderateComment);

router.delete("/comments/:id", validate(idParamSchema, "params"), deleteComment);

// ==================== CONTACT MESSAGES ====================

router.get("/contacts", validate(listContactQuerySchema, "query"), listContactMessages);

router.patch("/contacts/:id", validate(idParamSchema, "params"), validate(updateContactStatusSchema, "body"), updateContactMessageStatus);

router.delete("/contacts/:id", validate(idParamSchema, "params"), deleteContactMessage);

export default router;
