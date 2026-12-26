import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { detectImageType } from "../src/utils/image.js";
import { toCamelCase } from "../src/utils/case.js";

process.env.NODE_ENV = "test";

process.env.SMTP_HOST = "";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";
process.env.SMTP_FROM = "";
process.env.CONTACT_NOTIFY_EMAIL = "";

process.env.STORAGE_DRIVER = "local";
process.env.UPLOAD_PUBLIC_PREFIX = "/uploads";
process.env.MAX_UPLOAD_SIZE_MB = "5";

process.env.COOKIE_SECURE = "false";
process.env.SESSION_COOKIE_NAME = "cb_session";

const TEST_DB = process.env.TEST_PGDATABASE;

const MAIN_DB = process.env.PGDATABASE;

const ALLOWED_TEST_DB = "portfolio_test_db";

// DATABASE SAFETY

if (TEST_DB) {
  if (TEST_DB !== ALLOWED_TEST_DB || TEST_DB === MAIN_DB) {
    throw new Error(
      `Unsafe test database configuration. ` +
      `Only the dedicated "${ALLOWED_TEST_DB}" database is allowed.`);
  }
}

describe("Utility tests", () => {
  it("detects supported image magic bytes", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47,
      0x0d, 0x0a, 0x1a, 0x0a,
      0, 0, 0, 0,
    ]);

    assert.deepEqual(detectImageType(png), { mime: "image/png", ext: "png", });

    assert.equal(detectImageType(Buffer.from("Invalid image")), null);
  });

  it("converts snake_case to camelCase recursively", () => {
    assert.deepEqual(
      toCamelCase({
        image_url: "/x.png",
        nested_items: [
          {
            display_order: 2,
            is_pinned: true,
          },
        ],
      }),

      {
        imageUrl: "/x.png",
        nestedItems: [
          {
            displayOrder: 2,
            isPinned: true,
          },
        ],
      });
  });
});

if (!TEST_DB) {
  describe("Basic HTTP tests", () => {
    it("checks health, authorization and invalid JSON", async () => {
      const { createApp } =
        await import("../src/app.js");

      const { pool } =
        await import("../src/config/db.js");

      const server = http.createServer(createApp());

      await new Promise((resolve) => {
        server.listen(0, "127.0.0.1", resolve);
      });

      const base =
        `http://127.0.0.1:${server.address().port}`;

      try {
        const health =
          await fetch(`${base}/api/health`);

        assert.equal(health.status, 200);

        assert.deepEqual(await health.json(), { status: "ok" });

        const unauthorized = await fetch(
          `${base}/api/admin/projects`,
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
            },
            body: JSON.stringify({}),
          });

        assert.equal(unauthorized.status, 401);
        await unauthorized.text();

        const invalidJson = await fetch(
          `${base}/api/contact`,
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
            },
            body: "{broken-json",
          });

        assert.equal(invalidJson.status, 400);

        const response = await invalidJson.json();

        assert.equal(response.error.code, "INVALID_JSON");
      } finally {
        try {
          await new Promise((resolve, reject) => {
            server.close((err) => {
              if (err) reject(err);
              else resolve();
            });

            server.closeAllConnections();
          });
        } finally {
          await pool.end();
        }
      }
    });
  });
} else {
  // ISOLATED INTEGRATION TEST ENVIRONMENT

  process.env.PGDATABASE = TEST_DB;

  if (process.env.TEST_PGHOST) {
    process.env.PGHOST = process.env.TEST_PGHOST;
  }

  if (process.env.TEST_PGPORT) {
    process.env.PGPORT = process.env.TEST_PGPORT;
  }

  if (process.env.TEST_PGUSER) {
    process.env.PGUSER = process.env.TEST_PGUSER;
  }

  if (process.env.TEST_PGPASSWORD) {
    process.env.PGPASSWORD =
      process.env.TEST_PGPASSWORD;
  }

  process.env.PGCONNECT_TIMEOUT = "5";

  const uploadDir = await fs.mkdtemp(
    path.join(os.tmpdir(), "portfolio-api-test-"));

  process.env.UPLOAD_DIR = uploadDir;

  const { hashPassword } =
    await import("../src/utils/crypto.js");

  const { runMigrations } =
    await import("../db/migrate.js");

  const { createApp } =
    await import("../src/app.js");

  const { pool } =
    await import("../src/config/db.js");

  let server;
  let baseUrl;

  let sessionCookie = "";
  let csrfToken = "";

  let techId;
  let projectId;
  let featureId;
  let certificateId;
  let commentId;
  let contactId;

  const TEST_ADMIN_EMAIL =
    "test-admin@example.com";

  const TEST_ADMIN_PASSWORD =
    "TestAdminStrongPassword!123";

  before(async () => {
    const database = await pool.query(
      "SELECT current_database() AS name");

    assert.equal(database.rows[0].name, ALLOWED_TEST_DB, "Refusing to modify a non-test database.");

    console.log(
      `[test] Using isolated database: ${database.rows[0].name}`);

    await runMigrations({
      targetPool: pool,
      logger: { log() { } },
    });

    await pool.query(`

      TRUNCATE TABLE
        auth_sessions,
        admin_users,
        comment_likes,
        comments,
        contact_messages,
        dojo_scores,
        duel_scores,
        project_features,
        project_technologies,
        technologies,
        certificates,
        social_links,
        projects
      RESTART IDENTITY CASCADE;

    `);

    await pool.query(`

      UPDATE portfolio_profile
      SET
        full_name = '',
        headline = '',
        tagline = NULL,
        bio = '',
        location = NULL,
        email = NULL,
        availability_status = NULL,
        resume_url = NULL,
        avatar_url = NULL
      WHERE id = 1

    `);

    const passwordHash =
      await hashPassword(TEST_ADMIN_PASSWORD);

    await pool.query(
      `INSERT INTO admin_users
         (
           username,
           email,
           password_hash,
           display_name,
           role,
           is_active
         )
       VALUES (
         'testadmin',
         $1,
         $2,
         'Test Admin',
         'admin',
         TRUE
       )`,

      [
        TEST_ADMIN_EMAIL,
        passwordHash,
      ]);

    server = http.createServer(createApp());

    await new Promise((resolve, reject) => {
      server.once("error", reject);

      server.listen(0, "127.0.0.1", resolve);
    });

    baseUrl =
      `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    try {
      if (server?.listening) {
        await new Promise((resolve, reject) => {
          server.close((err) => {
            if (err) reject(err);
            else resolve();
          });

          server.closeAllConnections();
        });
      }
    } finally {
      try {
        await pool.end();
      } finally {
        await fs.rm(uploadDir, {
          recursive: true,
          force: true,
        });
      }
    }
  });

  async function api(route, options = {}) {
    const response = await fetch(
      `${baseUrl}${route}`,
      {
        ...options,

        signal: AbortSignal.timeout(15000),
      });

    const data = await response
      .json()
      .catch(() => null);

    return { status: response.status, headers: response.headers, data };
  }

  function adminHeaders() {
    return { cookie: sessionCookie, "x-csrf-token": csrfToken };
  }

  function jsonRequest(method, body, authenticated = false) {
    return {
      method,

      headers: {
        "content-type": "application/json",

        ...(authenticated ? adminHeaders() : {}),
      },

      body: JSON.stringify(body),
    };
  }

  function fileForm(field, data, mimeType, filename) {
    const form = new FormData();

    const blob = new Blob(
      [data],
      { type: mimeType });

    form.append(field, blob, filename);

    return form;
  }

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=",

    "base64");

  function createPdf(label) {
    const stream =
      `BT /F1 12 Tf 20 100 Td (${label}) Tj ET`;

    const objects = [

      "<< /Type /Catalog /Pages 2 0 R >>",

      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",

      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",

      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",

      `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,

    ];

    let document = "%PDF-1.4\n";

    const offsets = [0];

    objects.forEach((object, index) => {
      offsets.push(
        Buffer.byteLength(document));

      document +=
        `${index + 1} 0 obj\n${object}\nendobj\n`;
    });

    const xrefOffset =
      Buffer.byteLength(document);

    document +=
      `xref\n0 ${offsets.length}\n`;

    document +=
      "0000000000 65535 f \n";

    for (const offset of offsets.slice(1)) {
      document +=
        `${String(offset).padStart(10, "0")} 00000 n \n`;
    }

    document +=

      `trailer\n` +
      `<< /Size ${offsets.length} /Root 1 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(document, "utf8");
  }

  describe("System endpoints", () => {
    it("health endpoint returns 200", async () => {
      const res = await api("/api/health");

      assert.equal(res.status, 200);

      assert.deepEqual(res.data, { status: "ok" });
    });

    it("database readiness returns connected", async () => {
      const res = await api("/api/ready");

      assert.equal(res.status, 200);

      assert.equal(res.data.database, "connected");
    });

    it("unknown endpoint returns 404", async () => {
      const res = await api(
        "/api/does-not-exist");

      assert.equal(res.status, 404);

      assert.equal(res.data.error.code, "NOT_FOUND");
    });
  });

  describe("Authentication and CSRF", () => {
    it("blocks unauthenticated admin requests", async () => {
      const res = await api(
        "/api/admin/projects",

        jsonRequest("POST", {}));

      assert.equal(res.status, 401);
    });

    it("rejects invalid login credentials", async () => {
      const res = await api(
        "/api/auth/login",

        jsonRequest("POST", {
          identifier: TEST_ADMIN_EMAIL,
          password: "wrong-password",
        }));

      assert.equal(res.status, 401);
    });

    it("logs in and creates a session", async () => {
      const res = await api(
        "/api/auth/login",

        jsonRequest("POST", {
          identifier: TEST_ADMIN_EMAIL,
          password: TEST_ADMIN_PASSWORD,
        }));

      assert.equal(res.status, 200);

      const cookie =
        res.headers.get("set-cookie") || "";

      assert.ok(cookie.includes("cb_session="));

      sessionCookie = cookie.split(";")[0];

      csrfToken = res.data.csrfToken;

      assert.ok(csrfToken.length >= 32);
    });

    it("verifies the active session", async () => {
      const res = await api("/api/auth/session", {
        headers: {
          cookie: sessionCookie,
        },
      });

      assert.equal(res.status, 200);

      assert.equal(res.data.admin.email, TEST_ADMIN_EMAIL);
    });

    it("rejects mutations without CSRF token", async () => {
      const res = await api(
        "/api/admin/technologies",
        {
          method: "POST",

          headers: {
            "content-type": "application/json",
            cookie: sessionCookie,
          },

          body: JSON.stringify({
            name: "React",
            category: "Frontend",
          }),
        });

      assert.equal(res.status, 403);

      assert.equal(res.data.error.code, "INVALID_CSRF_TOKEN");
    });
  });

  describe("Portfolio CRUD", () => {
    it("creates technology and rejects duplicate slug", async () => {
      const create = await api(
        "/api/admin/technologies",

        jsonRequest("POST", {
          name: "TypeScript",
          category: "Languages",
          featured: true,
          displayOrder: 1,
        }, true));

      assert.equal(create.status, 201);

      techId = create.data.technology.id;

      const duplicate = await api(
        "/api/admin/technologies",

        jsonRequest("POST", {
          name: "TypeScript",
          category: "Languages",
        }, true));

      assert.equal(duplicate.status, 409);
    });

    it("creates project and linked feature", async () => {
      const project = await api(
        "/api/admin/projects",

        jsonRequest("POST", {
          slug: "crimson-blade",
          title: "Crimson Blade",
          summary: "Portfolio platform.",
          description: "Full-stack personal portfolio built with React and Express.",
          featured: true,
          technologyIds: [techId],
        }, true));

      assert.equal(project.status, 201);

      projectId = project.data.project.id;

      assert.equal(project.data.project.technologies.length, 1);

      const feature = await api(
        `/api/admin/projects/${projectId}/features`,

        jsonRequest("POST", {
          title: "Modular API",
          description: "Clean layered Express backend.",
          displayOrder: 1,
        }, true));

      assert.equal(feature.status, 201);

      featureId = feature.data.feature.id;

      const list = await api(
        "/api/projects?technology=typescript&featured=true");

      assert.equal(list.status, 200);
      assert.equal(list.data.projects.length, 1);
      assert.equal(list.data.pagination.total, 1);

      const detail = await api(
        "/api/projects/crimson-blade");

      assert.equal(detail.status, 200);

      assert.equal(detail.data.project.features[0].id, featureId);
    });

    it("creates certificate and rejects invalid dates", async () => {
      const invalid = await api(
        "/api/admin/certificates",

        jsonRequest("POST", {
          title: "Bad Certificate",
          issuer: "Issuer",
          issueDate: "2026-05-01",
          expiryDate: "2025-05-01",
        }, true));

      assert.equal(invalid.status, 400);

      const created = await api(
        "/api/admin/certificates",

        jsonRequest("POST", {
          title: "Test AWS Certificate",
          issuer: "Amazon Web Services",
          issueDate: "2026-01-15",
          featured: true,
        }, true));

      assert.equal(created.status, 201);

      certificateId =
        created.data.certificate.id;

      const detail = await api(
        `/api/certificates/${certificateId}`);

      assert.equal(detail.status, 200);

      assert.equal(detail.data.certificate.title, "Test AWS Certificate");
    });

    it("updates profile and returns real statistics", async () => {
      const updated = await api(
        "/api/admin/profile",

        jsonRequest("PATCH", {
          fullName: "Portfolio Owner",

          headline: "Frontend Developer",

          socialLinks: [

            {
              platform: "github",
              label: "GitHub",
              url: "https://github.com/example",
              displayOrder: 1,
            },

          ],
        }, true));

      assert.equal(updated.status, 200);

      assert.equal(updated.data.profile.socialLinks.length, 1);

      const stats = await api("/api/stats");

      assert.equal(stats.status, 200);

      assert.equal(stats.data.stats.totalProjects, 1);

      assert.equal(stats.data.stats.totalTechnologies, 1);

      assert.equal(stats.data.stats.totalCertificates, 1);
    });
  });

  describe("Media uploads", () => {
    it("blocks unauthenticated resume upload", async () => {
      const res = await api(
        "/api/admin/profile/resume",
        {
          method: "POST",

          body: fileForm(
            "resume",
            createPdf("Test resume"),
            "application/pdf",
            "resume.pdf"
          ),
        });

      assert.equal(res.status, 401);
    });

    it("requires CSRF for technology icon upload", async () => {
      const res = await api(
        `/api/admin/technologies/${techId}/icon`,
        {
          method: "POST",

          headers: {
            cookie: sessionCookie,
          },

          body: fileForm(
            "image",
            png,
            "image/png",
            "icon.png"
          ),
        });

      assert.equal(res.status, 403);
    });

    it("uploads a valid technology icon", async () => {
      const res = await api(
        `/api/admin/technologies/${techId}/icon`,
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "image",
            png,
            "image/png",
            "icon.png"
          ),
        });

      assert.equal(res.status, 200, JSON.stringify(res.data));

      assert.ok(
        res.data.iconUrl.startsWith("/uploads/technologies/"));

      const technologies =
        await api("/api/technologies");

      const technology =
        technologies.data.technologies.find(
          (item) => item.id === techId);

      assert.equal(technology.iconUrl, res.data.iconUrl);

      const file = await fetch(
        `${baseUrl}${res.data.iconUrl}`);

      assert.equal(file.status, 200);

      assert.match(file.headers.get("content-type"), /image\/png/);

      assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
    });

    it("rejects a fake PNG icon", async () => {
      const res = await api(
        `/api/admin/technologies/${techId}/icon`,
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "image",
            Buffer.from("This is not an image"),
            "image/png",
            "fake.png"
          ),
        });

      assert.equal(res.status, 400);
    });

    it("rejects oversized technology icons", async () => {
      const oversized =
        Buffer.alloc(1024 * 1024 + 1);

      png.copy(oversized);

      const res = await api(
        `/api/admin/technologies/${techId}/icon`,
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "image",
            oversized,
            "image/png",
            "large.png"
          ),
        });

      assert.equal(res.status, 413);
    });

    it("uploads project image successfully", async () => {
      const res = await api(
        `/api/admin/projects/${projectId}/image`,
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "image",
            png,
            "image/png",
            "project.png"
          ),
        });

      assert.equal(res.status, 200);

      assert.ok(res.data.project.imageUrl);
    });

    it("uploads a valid resume PDF", async () => {
      const pdf = createPdf("First resume");

      const res = await api(
        "/api/admin/profile/resume",
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "resume",
            pdf,
            "application/pdf",
            "resume.pdf"
          ),
        });

      assert.equal(res.status, 200, JSON.stringify(res.data));

      assert.ok(
        res.data.resumeUrl.startsWith("/uploads/resumes/"));

      const profile = await api("/api/profile");

      assert.equal(profile.data.profile.resumeUrl, res.data.resumeUrl);

      const download = await fetch(
        `${baseUrl}${res.data.resumeUrl}`);

      assert.equal(download.status, 200);

      assert.match(download.headers.get("content-type"), /application\/pdf/);

      assert.match(download.headers.get("content-disposition"), /attachment/);

      assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
    });

    it("rejects invalid PDF content", async () => {
      const before = await api("/api/profile");

      const res = await api(
        "/api/admin/profile/resume",
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "resume",
            Buffer.from("This is not a PDF"),
            "application/pdf",
            "fake.pdf"
          ),
        });

      assert.equal(res.status, 400);

      const after = await api("/api/profile");

      assert.equal(after.data.profile.resumeUrl, before.data.profile.resumeUrl);
    });

    it("rejects resume larger than 5 MB", async () => {
      const oversized =
        Buffer.alloc(5 * 1024 * 1024 + 1);

      const fixture =
        createPdf("Oversized resume");

      fixture.copy(oversized);

      const before = await api("/api/profile");

      const res = await api(
        "/api/admin/profile/resume",
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "resume",
            oversized,
            "application/pdf",
            "large.pdf"
          ),
        });

      assert.ok(res.status === 400 || res.status === 413);

      const after = await api("/api/profile");

      assert.equal(after.data.profile.resumeUrl, before.data.profile.resumeUrl);
    });

    it("replaces resume and removes previous PDF", async () => {
      const before = await api("/api/profile");

      const oldUrl =
        before.data.profile.resumeUrl;

      assert.ok(oldUrl);

      const res = await api(
        "/api/admin/profile/resume",
        {
          method: "POST",
          headers: adminHeaders(),

          body: fileForm(
            "resume",
            createPdf("Replacement resume"),
            "application/pdf",
            "replacement.pdf"
          ),
        });

      assert.equal(res.status, 200, JSON.stringify(res.data));

      assert.notEqual(res.data.resumeUrl, oldUrl);

      const removed = await fetch(
        `${baseUrl}${oldUrl}`);

      assert.equal(removed.status, 404);

      await removed.text();

      const profile = await api("/api/profile");

      assert.equal(profile.data.profile.resumeUrl, res.data.resumeUrl);
    });

    it("profile update preserves uploaded resume", async () => {
      const before = await api("/api/profile");

      const updated = await api(
        "/api/admin/profile",

        jsonRequest("PATCH", { tagline: "Updated tagline.", }, true));

      assert.equal(updated.status, 200);

      assert.equal(updated.data.profile.resumeUrl, before.data.profile.resumeUrl);
    });
  });

  describe("Comments moderation", () => {
    it("stores pending comment and hides it publicly", async () => {
      const submitted = await api(
        "/api/comments",

        jsonRequest("POST", {
          authorName: "Alice",
          content: "Great portfolio backend!",
        }));

      assert.equal(submitted.status, 201);

      commentId = submitted.data.comment.id;

      const list = await api("/api/comments");

      assert.equal(list.data.comments.length, 0);
    });

    it("approves and pins a comment", async () => {
      const approved = await api(
        `/api/admin/comments/${commentId}`,

        jsonRequest("PATCH", {
          status: "approved",
          isPinned: true,
        }, true));

      assert.equal(approved.status, 200);

      assert.equal(approved.data.comment.isPinned, true);

      const list = await api("/api/comments");

      assert.equal(list.data.comments.length, 1);
    });

    it("prevents duplicate likes", async () => {
      const first = await api(
        `/api/comments/${commentId}/like`,
        { method: "POST" });

      assert.equal(first.status, 200);

      assert.equal(first.data.likesCount, 1);

      const second = await api(
        `/api/comments/${commentId}/like`,
        { method: "POST" });

      assert.equal(second.status, 409);

      assert.equal(second.data.error.code, "ALREADY_LIKED");
    });

    it("rejects comment and hides it again", async () => {
      const res = await api(
        `/api/admin/comments/${commentId}`,

        jsonRequest("PATCH", {
          status: "rejected",
          isPinned: false,
        }, true));

      assert.equal(res.status, 200);

      const list = await api("/api/comments");

      assert.equal(list.data.comments.length, 0);
    });

    it("deletes a comment", async () => {
      const res = await api(
        `/api/admin/comments/${commentId}`,
        {
          method: "DELETE",
          headers: adminHeaders(),
        });

      assert.equal(res.status, 200);
    });
  });

  describe("Contact messages", () => {
    it("rejects invalid contact data", async () => {
      const res = await api(
        "/api/contact",

        jsonRequest("POST", {
          name: "A",
          email: "not-an-email",
          subject: "Hi",
          message: "No",
        }));

      assert.equal(res.status, 400);
    });

    it("stores contact without sending real email", async () => {
      const res = await api(
        "/api/contact",

        jsonRequest("POST", {
          name: "Bob Builder",
          email: "bob@example.com",
          subject: "Project Inquiry",
          message: "I would love to collaborate on a web app.",
        }));

      assert.equal(res.status, 201);

      contactId = res.data.contact.id;

      const stored = await pool.query(
        `SELECT notification_sent
         FROM contact_messages
         WHERE id = $1`,

        [contactId]);

      assert.equal(stored.rows[0].notification_sent, false);
    });

    it("lists messages in the admin inbox", async () => {
      const res = await api(
        "/api/admin/contacts",
        {
          headers: adminHeaders(),
        });

      assert.equal(res.status, 200);

      const message = res.data.messages.find(
        (item) => item.id === contactId);

      assert.ok(message);

      assert.equal(message.email, "bob@example.com");

      assert.equal(message.message, "I would love to collaborate on a web app.");
    });

    it("updates contact message status", async () => {
      const res = await api(
        `/api/admin/contacts/${contactId}`,

        jsonRequest("PATCH", { status: "read" }, true));

      assert.equal(res.status, 200);

      assert.equal(res.data.contact.status, "read");
    });

    it("deletes contact message", async () => {
      const res = await api(
        `/api/admin/contacts/${contactId}`,
        {
          method: "DELETE",
          headers: adminHeaders(),
        });

      assert.equal(res.status, 200);
    });
  });

  describe("Dojo leaderboard", () => {
    it("rejects scores exceeding trial maximum", async () => {
      const res = await api(
        "/api/dojo/scores",
        jsonRequest("POST", {
          trialId: "ember-strike",
          playerName: "Ronin",
          score: 9999,
          durationMs: 30000,
        }));

      assert.equal(res.status, 400);
    });

    it("rejects durations shorter than minimum", async () => {
      const res = await api(
        "/api/dojo/scores",
        jsonRequest("POST", {
          trialId: "perfect-parry",
          playerName: "Ronin",
          score: 90,
          durationMs: 1200,
        }));

      assert.equal(res.status, 400);
    });

    it("stores scores, keeps best per visitor, and hides visitorHash", async () => {
      const first = await api(
        "/api/dojo/scores",
        jsonRequest("POST", {
          trialId: "perfect-parry",
          playerName: "Musashi",
          score: 120,
          durationMs: 30000,
          visitorId: "visitor-test-token-001",
        }));

      assert.equal(first.status, 201);
      assert.equal(first.data.entry.visitorHash, undefined);
      assert.equal(first.data.entry.score, 120);

      const higher = await api(
        "/api/dojo/scores",
        jsonRequest("POST", {
          trialId: "perfect-parry",
          playerName: "Musashi",
          score: 180,
          durationMs: 28000,
          visitorId: "visitor-test-token-001",
        }));

      assert.equal(higher.status, 201);
      assert.equal(higher.data.entry.score, 180);

      const lower = await api(
        "/api/dojo/scores",
        jsonRequest("POST", {
          trialId: "perfect-parry",
          playerName: "Musashi",
          score: 60,
          durationMs: 30000,
          visitorId: "visitor-test-token-001",
        }));

      assert.equal(lower.status, 201);
      assert.equal(lower.data.entry.score, 180);

      const board = await api("/api/dojo/leaderboard?trial=perfect-parry");
      assert.equal(board.status, 200);
      assert.equal(board.data.entries.length, 1);
      assert.equal(board.data.entries[0].playerName, "Musashi");
      assert.equal(board.data.entries[0].visitorHash, undefined);

      const overall = await api("/api/dojo/leaderboard?trial=overall");
      assert.equal(overall.status, 200);
      assert.ok(overall.data.entries.length >= 1);
      assert.equal(overall.data.entries[0].score, 75);
      assert.equal(overall.data.entries[0].trialsCompleted, 1);
    });
  });

  describe("Samurai Duel leaderboard", () => {
    it("rejects invalid difficulty or win without 2 round wins", async () => {
      const badDiff = await api(
        "/api/dojo/duel/scores",
        jsonRequest("POST", {
          playerName: "Ronin",
          difficulty: "impossible",
          won: true,
          roundsWon: 2,
          roundsLost: 0,
          perfectParries: 1,
          damageDealt: 200,
          durationMs: 32000,
          score: 1200,
        }));
      assert.equal(badDiff.status, 400);

      const badWin = await api(
        "/api/dojo/duel/scores",
        jsonRequest("POST", {
          playerName: "Ronin",
          difficulty: "normal",
          won: true,
          roundsWon: 1,
          roundsLost: 2,
          perfectParries: 0,
          damageDealt: 100,
          durationMs: 32000,
          score: 500,
        }));
      assert.equal(badWin.status, 400);
    });

    it("stores duel results separately from Nine Trials and hides visitorHash", async () => {
      const res = await api(
        "/api/dojo/duel/scores",
        jsonRequest("POST", {
          playerName: "Kenshin",
          difficulty: "hard",
          won: true,
          roundsWon: 2,
          roundsLost: 1,
          perfectParries: 3,
          damageDealt: 245,
          durationMs: 54000,
          score: 1980,
          visitorId: "duel-visitor-test-001",
        }));

      assert.equal(res.status, 201);
      assert.equal(res.data.entry.visitorHash, undefined);
      assert.equal(res.data.entry.score, 1980);

      const board = await api("/api/dojo/duel/leaderboard?difficulty=hard");
      assert.equal(board.status, 200);
      assert.equal(board.data.entries.length, 1);
      assert.equal(board.data.entries[0].playerName, "Kenshin");
      assert.equal(board.data.entries[0].visitorHash, undefined);

      // Historical Nine Trials leaderboard remains separate and unaffected
      const trialsBoard = await api("/api/dojo/leaderboard?trial=perfect-parry");
      assert.equal(trialsBoard.status, 200);
      assert.equal(trialsBoard.data.entries.length, 1);
      assert.equal(trialsBoard.data.entries[0].playerName, "Musashi");
    });
  });

  describe("Logout", () => {
    it("logs out and invalidates session", async () => {
      const res = await api(
        "/api/auth/logout",
        {
          method: "POST",
          headers: adminHeaders(),
        });

      assert.equal(res.status, 200);

      const session = await api(
        "/api/auth/session",
        {
          headers: {
            cookie: sessionCookie,
          },
        });

      assert.equal(session.status, 401);
    });
  });
}
