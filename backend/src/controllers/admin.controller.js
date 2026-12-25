import { pool, withTransaction } from "../config/db.js";
import { deleteImageByUrl, saveImage } from "../services/storage.service.js";
import { AppError } from "../utils/AppError.js";
import { toCamelCase } from "../utils/case.js";
import { toSlug } from "../utils/slug.js";

async function syncProjectTechnologies(client, projectId, technologyIds) {
  await client.query("DELETE FROM project_technologies WHERE project_id = $1", [
    projectId,
  ]);

  if (!technologyIds || technologyIds.length === 0) return;

  const uniqueIds = [...new Set(technologyIds)];
  const existing = await client.query(
    "SELECT id FROM technologies WHERE id = ANY($1::int[])",
    [uniqueIds]);

  if (existing.rows.length !== uniqueIds.length) {
    throw new AppError(
      400,
      "One or more technologyIds do not exist",
      "INVALID_TECHNOLOGY_ID");
  }

  for (const techId of uniqueIds) {
    await client.query(
      "INSERT INTO project_technologies (project_id, technology_id) VALUES ($1, $2)",
      [projectId, techId]);
  }
}

async function fetchFullProject(client, projectId) {
  const projectResult = await client.query(
    "SELECT * FROM projects WHERE id = $1",
    [projectId]);
  if (projectResult.rows.length === 0) return null;

  const [techResult, featureResult] = await Promise.all([
    client.query(
      `SELECT t.*
       FROM technologies t
       INNER JOIN project_technologies pt ON pt.technology_id = t.id
       WHERE pt.project_id = $1
       ORDER BY t.display_order ASC, t.name ASC`,
      [projectId]
    ),
    client.query(
      `SELECT *
       FROM project_features
       WHERE project_id = $1
       ORDER BY display_order ASC, id ASC`,
      [projectId]
    ),
  ]);

  return { ...toCamelCase(projectResult.rows[0]), technologies: toCamelCase(techResult.rows), features: toCamelCase(featureResult.rows) };
}

// ---------- Projects ----------

export async function createProject(req, res, next) {
  try {
    const data = req.validated.body;

    const project = await withTransaction(async (client) => {
      const insertResult = await client.query(
        `INSERT INTO projects (slug, title, summary, description, image_url, live_url, github_url, featured, display_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          data.slug,
          data.title,
          data.summary,
          data.description,
          data.imageUrl ?? null,
          data.liveUrl ?? null,
          data.githubUrl ?? null,
          data.featured ?? false,
          data.displayOrder ?? 0,
        ]);

      const projectId = insertResult.rows[0].id;
      if (data.technologyIds?.length) {
        await syncProjectTechnologies(client, projectId, data.technologyIds);
      }

      return fetchFullProject(client, projectId);
    });

    return res.status(201).json({ project });
  } catch (error) {
    return next(error);
  }
}

export async function updateProject(req, res, next) {
  try {
    const { id } = req.validated.params;
    const data = req.validated.body;

    const project = await withTransaction(async (client) => {
      const existing = await client.query("SELECT * FROM projects WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        throw new AppError(404, "Project not found", "PROJECT_NOT_FOUND");
      }

      const fields = [];
      const values = [];
      const map = {
        slug: "slug",
        title: "title",
        summary: "summary",
        description: "description",
        imageUrl: "image_url",
        liveUrl: "live_url",
        githubUrl: "github_url",
        featured: "featured",
        displayOrder: "display_order",
      };

      for (const [key, column] of Object.entries(map)) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          values.push(data[key]);
          fields.push(`${column} = $${values.length}`);
        }
      }

      if (fields.length > 0) {
        values.push(id);
        await client.query(
          `UPDATE projects
           SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
           WHERE id = $${values.length}`,
          values);
      }

      if (Object.prototype.hasOwnProperty.call(data, "technologyIds")) {
        await syncProjectTechnologies(client, id, data.technologyIds || []);
      }

      return fetchFullProject(client, id);
    });

    return res.status(200).json({ project });
  } catch (error) {
    return next(error);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const { id } = req.validated.params;

    const deletedMedia = await withTransaction(async (client) => {
      const existing = await client.query(
        "SELECT image_url FROM projects WHERE id = $1",
        [id]);
      if (existing.rows.length === 0) {
        throw new AppError(404, "Project not found", "PROJECT_NOT_FOUND");
      }

      const features = await client.query(
        "SELECT image_url FROM project_features WHERE project_id = $1 AND image_url IS NOT NULL",
        [id]);

      await client.query("DELETE FROM projects WHERE id = $1", [id]);

      return [
        existing.rows[0].image_url,
        ...features.rows.map((r) => r.image_url),
      ].filter(Boolean);
    });

    await Promise.all(deletedMedia.map((url) => deleteImageByUrl(url)));

    return res.status(200).json({ message: "Project deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

export async function uploadProjectImage(req, res, next) {
  try {
    const { id } = req.validated.params;

    const existing = await pool.query(
      "SELECT id, image_url FROM projects WHERE id = $1",
      [id]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, "Project not found", "PROJECT_NOT_FOUND"));
    }

    const saved = await saveImage(req.file, "projects");
    const updated = await pool.query(
      `UPDATE projects
       SET image_url = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [saved.url, id]);

    if (existing.rows[0].image_url) {
      await deleteImageByUrl(existing.rows[0].image_url);
    }

    return res.status(200).json({ project: toCamelCase(updated.rows[0]), media: saved });
  } catch (error) {
    return next(error);
  }
}

// ---------- Project Features ----------

export async function createProjectFeature(req, res, next) {
  try {
    const { projectId } = req.validated.params;
    const data = req.validated.body;

    const projectCheck = await pool.query("SELECT id FROM projects WHERE id = $1", [
      projectId,
    ]);
    if (projectCheck.rows.length === 0) {
      return next(new AppError(404, "Project not found", "PROJECT_NOT_FOUND"));
    }

    const result = await pool.query(
      `INSERT INTO project_features (project_id, title, description, image_url, display_order)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        projectId,
        data.title,
        data.description,
        data.imageUrl ?? null,
        data.displayOrder ?? 0,
      ]);

    return res.status(201).json({ feature: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function updateProjectFeature(req, res, next) {
  try {
    const { projectId, featureId } = req.validated.params;
    const data = req.validated.body;

    const fields = [];
    const values = [];
    const map = { title: "title", description: "description", imageUrl: "image_url", displayOrder: "display_order" };

    for (const [key, column] of Object.entries(map)) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        values.push(data[key]);
        fields.push(`${column} = $${values.length}`);
      }
    }

    values.push(featureId, projectId);
    const result = await pool.query(
      `UPDATE project_features
       SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length - 1} AND project_id = $${values.length}
       RETURNING *`,
      values);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Project feature not found", "FEATURE_NOT_FOUND"));
    }

    return res.status(200).json({ feature: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteProjectFeature(req, res, next) {
  try {
    const { projectId, featureId } = req.validated.params;

    const result = await pool.query(
      `DELETE FROM project_features
       WHERE id = $1 AND project_id = $2
       RETURNING image_url`,
      [featureId, projectId]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Project feature not found", "FEATURE_NOT_FOUND"));
    }

    if (result.rows[0].image_url) {
      await deleteImageByUrl(result.rows[0].image_url);
    }

    return res.status(200).json({ message: "Project feature deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

export async function uploadFeatureImage(req, res, next) {
  try {
    const { projectId, featureId } = req.validated.params;

    const existing = await pool.query(
      "SELECT id, image_url FROM project_features WHERE id = $1 AND project_id = $2",
      [featureId, projectId]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, "Project feature not found", "FEATURE_NOT_FOUND"));
    }

    const saved = await saveImage(req.file, "features");
    const updated = await pool.query(
      `UPDATE project_features
       SET image_url = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND project_id = $3
       RETURNING *`,
      [saved.url, featureId, projectId]);

    if (existing.rows[0].image_url) {
      await deleteImageByUrl(existing.rows[0].image_url);
    }

    return res.status(200).json({ feature: toCamelCase(updated.rows[0]), media: saved });
  } catch (error) {
    return next(error);
  }
}

// ---------- Technologies ----------

export async function createTechnology(req, res, next) {
  try {
    const data = req.validated.body;
    const slug = data.slug || toSlug(data.name);

    const result = await pool.query(
      `INSERT INTO technologies (name, slug, category, icon_url, description, featured, display_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        data.name,
        slug,
        data.category,
        data.iconUrl ?? null,
        data.description ?? null,
        data.featured ?? false,
        data.displayOrder ?? 0,
      ]);

    return res.status(201).json({ technology: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function updateTechnology(req, res, next) {
  try {
    const { id } = req.validated.params;
    const data = req.validated.body;

    const fields = [];
    const values = [];
    const map = {
      name: "name",
      slug: "slug",
      category: "category",
      iconUrl: "icon_url",
      description: "description",
      featured: "featured",
      displayOrder: "display_order",
    };

    for (const [key, column] of Object.entries(map)) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        values.push(data[key]);
        fields.push(`${column} = $${values.length}`);
      }
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE technologies
       SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length}
       RETURNING *`,
      values);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Technology not found", "TECHNOLOGY_NOT_FOUND"));
    }

    return res.status(200).json({ technology: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteTechnology(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query(
      "DELETE FROM technologies WHERE id = $1 RETURNING id",
      [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Technology not found", "TECHNOLOGY_NOT_FOUND"));
    }

    return res.status(200).json({ message: "Technology deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

// ---------- Certificates ----------

function normalizeCanonicalDate(dateStr, precision) {
  if (!dateStr) return dateStr;
  const [year, month = "01", day = "01"] = dateStr.slice(0, 10).split("-");
  if (precision === "year") return `${year}-01-01`;
  if (precision === "month") return `${year}-${month}-01`;
  return `${year}-${month}-${day}`;
}

export async function createCertificate(req, res, next) {
  try {
    const data = req.validated.body;
    const precision = data.issueDatePrecision ?? "day";
    const canonicalIssueDate = normalizeCanonicalDate(data.issueDate, precision);
    const result = await pool.query(
      `INSERT INTO certificates (title, issuer, issue_date, issue_date_precision, expiry_date, credential_id, credential_url, image_url, description, featured, display_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.title,
        data.issuer,
        canonicalIssueDate,
        precision,
        data.expiryDate ?? null,
        data.credentialId ?? null,
        data.credentialUrl ?? null,
        data.imageUrl ?? null,
        data.description ?? null,
        data.featured ?? false,
        data.displayOrder ?? 0,
      ]);

    return res.status(201).json({ certificate: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function updateCertificate(req, res, next) {
  try {
    const { id } = req.validated.params;
    const data = req.validated.body;

    const existing = await pool.query(
      "SELECT issue_date, issue_date_precision, expiry_date FROM certificates WHERE id = $1",
      [id]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, "Certificate not found", "CERTIFICATE_NOT_FOUND"));
    }

    const effectivePrecision = data.issueDatePrecision ?? existing.rows[0].issue_date_precision ?? "day";
    const rawIssueDate = data.issueDate ?? existing.rows[0].issue_date.toISOString().slice(0, 10);
    const effectiveIssueDate = normalizeCanonicalDate(rawIssueDate, effectivePrecision);
    const effectiveExpiryDate = Object.prototype.hasOwnProperty.call(data, "expiryDate") ? data.expiryDate : existing.rows[0].expiry_date
      ? existing.rows[0].expiry_date.toISOString().slice(0, 10)
      : null;

    if (effectiveExpiryDate && effectiveExpiryDate < effectiveIssueDate) {
      return next(
        new AppError(
          400,
          "expiryDate cannot be before issueDate",
          "INVALID_DATE_RANGE"
        ));
    }

    const fields = [];
    const values = [];
    const normalizedData = { ...data };
    if (Object.prototype.hasOwnProperty.call(data, "issueDate") || Object.prototype.hasOwnProperty.call(data, "issueDatePrecision")) {
      normalizedData.issueDate = effectiveIssueDate;
    }

    const map = {
      title: "title",
      issuer: "issuer",
      issueDate: "issue_date",
      issueDatePrecision: "issue_date_precision",
      expiryDate: "expiry_date",
      credentialId: "credential_id",
      credentialUrl: "credential_url",
      imageUrl: "image_url",
      description: "description",
      featured: "featured",
      displayOrder: "display_order",
    };

    for (const [key, column] of Object.entries(map)) {
      if (Object.prototype.hasOwnProperty.call(normalizedData, key)) {
        values.push(normalizedData[key]);
        fields.push(`${column} = $${values.length}`);
      }
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE certificates
       SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length}
       RETURNING *`,
      values);

    return res.status(200).json({ certificate: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCertificate(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query(
      "DELETE FROM certificates WHERE id = $1 RETURNING image_url",
      [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Certificate not found", "CERTIFICATE_NOT_FOUND"));
    }

    if (result.rows[0].image_url) {
      await deleteImageByUrl(result.rows[0].image_url);
    }

    return res.status(200).json({ message: "Certificate deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

export async function uploadCertificateImage(req, res, next) {
  try {
    const { id } = req.validated.params;
    const existing = await pool.query(
      "SELECT id, image_url FROM certificates WHERE id = $1",
      [id]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, "Certificate not found", "CERTIFICATE_NOT_FOUND"));
    }

    const saved = await saveImage(req.file, "certificates");
    const updated = await pool.query(
      `UPDATE certificates
       SET image_url = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [saved.url, id]);

    if (existing.rows[0].image_url) {
      await deleteImageByUrl(existing.rows[0].image_url);
    }

    return res.status(200).json({ certificate: toCamelCase(updated.rows[0]), media: saved });
  } catch (error) {
    return next(error);
  }
}

// ---------- Profile & Social Links ----------

export async function updateProfile(req, res, next) {
  try {
    const data = req.validated.body;

    const profile = await withTransaction(async (client) => {
      await client.query(
        "INSERT INTO portfolio_profile (id) VALUES (1) ON CONFLICT (id) DO NOTHING");

      const fields = [];
      const values = [];
      const map = {
        fullName: "full_name",
        headline: "headline",
        tagline: "tagline",
        bio: "bio",
        location: "location",
        email: "email",
        availabilityStatus: "availability_status",
        resumeUrl: "resume_url",
        avatarUrl: "avatar_url",
      };

      for (const [key, column] of Object.entries(map)) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          values.push(data[key]);
          fields.push(`${column} = $${values.length}`);
        }
      }

      if (fields.length > 0) {
        await client.query(
          `UPDATE portfolio_profile
           SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
           WHERE id = 1`,
          values);
      }

      if (Object.prototype.hasOwnProperty.call(data, "socialLinks")) {
        await client.query("DELETE FROM social_links WHERE profile_id = 1");
        for (const link of data.socialLinks || []) {
          await client.query(
            `INSERT INTO social_links (profile_id, platform, label, url, icon, display_order)
             VALUES (1, $1, $2, $3, $4, $5)`,
            [
              link.platform,
              link.label,
              link.url,
              link.icon ?? null,
              link.displayOrder ?? 0,
            ]);
        }
      }

      const [profileRow, linksRows] = await Promise.all([
        client.query("SELECT * FROM portfolio_profile WHERE id = 1"),
        client.query("SELECT * FROM social_links WHERE profile_id = 1 ORDER BY display_order ASC, id ASC"),
      ]);

      return { ...toCamelCase(profileRow.rows[0]), socialLinks: toCamelCase(linksRows.rows) };
    });

    return res.status(200).json({ profile });
  } catch (error) {
    return next(error);
  }
}

export async function uploadProfileAvatar(req, res, next) {
  try {
    const existing = await pool.query(
      "SELECT avatar_url FROM portfolio_profile WHERE id = 1");
    const saved = await saveImage(req.file, "profile");

    await pool.query(
      `INSERT INTO portfolio_profile (id, avatar_url)
       VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE
       SET avatar_url = EXCLUDED.avatar_url, updated_at = CURRENT_TIMESTAMP`,
      [saved.url]);

    if (existing.rows[0]?.avatar_url) {
      await deleteImageByUrl(existing.rows[0].avatar_url);
    }

    return res.status(200).json({ avatarUrl: saved.url, media: saved });
  } catch (error) {
    return next(error);
  }
}

// ---------- Comments Moderation ----------

export async function listAdminComments(req, res, next) {
  try {
    const { status, page, limit } = req.validated.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM comments ${whereClause}`,
      params);
    const total = countResult.rows[0].total;

    const listParams = [...params, limit, offset];
    const result = await pool.query(
      `SELECT *
       FROM comments
       ${whereClause}
       ORDER BY is_pinned DESC, created_at DESC, id DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams);

    return res.status(200).json({
      comments: toCamelCase(result.rows),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function moderateComment(req, res, next) {
  try {
    const { id } = req.validated.params;
    const data = req.validated.body;

    const fields = [];
    const values = [];

    if (Object.prototype.hasOwnProperty.call(data, "status")) {
      values.push(data.status);
      fields.push(`status = $${values.length}`);
    }

    if (Object.prototype.hasOwnProperty.call(data, "isPinned")) {
      values.push(data.isPinned);
      fields.push(`is_pinned = $${values.length}`);
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE comments
       SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length}
       RETURNING *`,
      values);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Comment not found", "COMMENT_NOT_FOUND"));
    }

    return res.status(200).json({ comment: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query(
      "DELETE FROM comments WHERE id = $1 RETURNING image_url",
      [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Comment not found", "COMMENT_NOT_FOUND"));
    }

    if (result.rows[0].image_url) {
      await deleteImageByUrl(result.rows[0].image_url);
    }

    return res.status(200).json({ message: "Comment deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

// ---------- Contact Messages ----------

export async function listContactMessages(req, res, next) {
  try {
    const { status, page, limit } = req.validated.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM contact_messages ${whereClause}`,
      params);
    const total = countResult.rows[0].total;

    const listParams = [...params, limit, offset];
    const result = await pool.query(
      `SELECT *
       FROM contact_messages
       ${whereClause}
       ORDER BY created_at DESC, id DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams);

    return res.status(200).json({
      messages: toCamelCase(result.rows),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateContactMessageStatus(req, res, next) {
  try {
    const { id } = req.validated.params;
    const { status } = req.validated.body;

    const result = await pool.query(
      `UPDATE contact_messages
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [status, id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Contact message not found", "CONTACT_NOT_FOUND"));
    }

    return res.status(200).json({ contact: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteContactMessage(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query(
      "DELETE FROM contact_messages WHERE id = $1 RETURNING id",
      [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Contact message not found", "CONTACT_NOT_FOUND"));
    }

    return res.status(200).json({ message: "Contact message deleted successfully" });
  } catch (error) {
    return next(error);
  }
}

// ---------- Experiences ----------

export async function createExperience(req, res, next) {
  try {
    const data = req.validated.body;
    const endDate = data.isCurrent ? null : data.endDate ?? null;

    const result = await pool.query(
      `INSERT INTO experiences (role, organization, description, start_date, end_date, location, experience_type, is_current, proof_url, display_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.role,
        data.organization,
        data.description ?? "",
        data.startDate,
        endDate,
        data.location ?? null,
        data.experienceType ?? "Internship",
        data.isCurrent ?? false,
        data.proofUrl ?? null,
        data.displayOrder ?? 0,
      ]);

    return res.status(201).json({ experience: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function updateExperience(req, res, next) {
  try {
    const { id } = req.validated.params;
    const data = req.validated.body;

    const existing = await pool.query(
      "SELECT start_date, end_date, is_current FROM experiences WHERE id = $1",
      [id]);
    if (existing.rows.length === 0) {
      return next(new AppError(404, "Experience not found", "EXPERIENCE_NOT_FOUND"));
    }

    const effectiveCurrent = Object.prototype.hasOwnProperty.call(data, "isCurrent") ? data.isCurrent : existing.rows[0].is_current;
    const effectiveStart = data.startDate ?? existing.rows[0].start_date.toISOString().slice(0, 10);
    const effectiveEnd = effectiveCurrent
      ? null
      : Object.prototype.hasOwnProperty.call(data, "endDate")
        ? data.endDate
        : existing.rows[0].end_date
          ? existing.rows[0].end_date.toISOString().slice(0, 10)
          : null;

    if (effectiveEnd && effectiveEnd < effectiveStart) {
      return next(new AppError(400, "endDate cannot be before startDate", "INVALID_DATE_RANGE"));
    }

    const normalized = { ...data };
    if (effectiveCurrent) normalized.endDate = null;

    const fields = [];
    const values = [];
    const map = {
      role: "role",
      organization: "organization",
      description: "description",
      startDate: "start_date",
      endDate: "end_date",
      location: "location",
      experienceType: "experience_type",
      isCurrent: "is_current",
      proofUrl: "proof_url",
      displayOrder: "display_order",
    };

    for (const [key, column] of Object.entries(map)) {
      if (Object.prototype.hasOwnProperty.call(normalized, key)) {
        values.push(normalized[key]);
        fields.push(`${column} = $${values.length}`);
      }
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE experiences
       SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length}
       RETURNING *`,
      values);

    return res.status(200).json({ experience: toCamelCase(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteExperience(req, res, next) {
  try {
    const { id } = req.validated.params;
    const result = await pool.query("DELETE FROM experiences WHERE id = $1 RETURNING id", [id]);

    if (result.rows.length === 0) {
      return next(new AppError(404, "Experience not found", "EXPERIENCE_NOT_FOUND"));
    }

    return res.status(200).json({ message: "Experience deleted successfully" });
  } catch (error) {
    return next(error);
  }
}
