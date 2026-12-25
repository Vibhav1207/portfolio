import express from "express";
import {
  getCertificateById,
  listCertificates,
} from "../controllers/certificates.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { idParamSchema } from "../validators/schemas.js";

const router = express.Router();

router.get("/", listCertificates);
router.get("/:id", validate(idParamSchema, "params"), getCertificateById);

export default router;
