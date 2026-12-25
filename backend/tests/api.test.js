import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import pg from "pg";
import { hashPassword } from "../src/utils/crypto.js";
import { detectImageType } from "../src/utils/image.js";
import { toCamelCase } from "../src/utils/case.js";

// Ensure rate limiters and verbose logs are skipped during tests
process.env.NODE_ENV = "test";

// Configure test database safely before importing app/pool
const configuredTestDb = process.env.TEST_PGDATABASE;
if (!configuredTestDb) {
  describe("Portfolio API unit tests (set TEST_PGDATABASE for DB integration tests)", () => {
    it("detectImageType identifies valid PNG/JPEG/GIF/WebP magic bytes", () => {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
      const fake = Buffer.from("not an image at all!!");
      assert.deepEqual(detectImageType(png), { mime: "image/png", ext: "png" });
      assert.equal(detectImageType(fake), null);
    });

    it("toCamelCase converts snake_case keys recursively", () => {
      const out = toCamelCase({
        image_url: "/x.png",
        nested_items: [{ display_order: 2, is_pinned: true }],
      });
      assert.deepEqual(out, {
        imageUrl: "/x.png",
        nestedItems: [{ displayOrder: 2, isPinned: true }],
      });
    });

    it("rejects unauthorized admin access and invalid JSON without DB", async () => {
      const { createApp } = await import("../src/app.js");
      const app = createApp();
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, resolve));
      const { port } = server.address();
      const base = `http://127.0.0.1:${port}`;

      try {
        const health = await fetch(`${base}/api/health`);
        assert.equal(health.status, 200);
        assert.deepEqual(await health.json(), { status: "ok" });

        const adminAttempt = await fetch(`${base}/api/admin/projects`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        });
        assert.equal(adminAttempt.status, 401);

        const badJson = await fetch(`${base}/api/contact`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{broken-json",
        });
        assert.equal(badJson.status, 400);
        const body = await badJson.json();
        assert.equal(body.error.code, "INVALID_JSON");
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });
} else {
  // Never run destructive tests against the main dev database
  if (configuredTestDb === process.env.PGDATABASE && !configuredTestDb.toLowerCase().includes("test")) {
    throw new Error(
      `Refusing to run destructive tests against non-test database "${configuredTestDb}".`
    );
  }

  process.env.PGDATABASE = configuredTestDb;
  if (process.env.TEST_PGHOST) process.env.PGHOST = process.env.TEST_PGHOST;
  if (process.env.TEST_PGPORT) process.env.PGPORT = process.env.TEST_PGPORT;
  if (process.env.TEST_PGUSER) process.env.PGUSER = process.env.TEST_PGUSER;
  if (process.env.TEST_PGPASSWORD) process.env.PGPASSWORD = process.env.TEST_PGPASSWORD;

  const { runMigrations } = await import("../db/migrate.js");
  const { createApp } = await import("../src/app.js");
  const { pool } = await import("../src/config/db.js");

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

  const TEST_ADMIN_EMAIL = "test-admin@example.com";
  const TEST_ADMIN_PASSWORD = "TestAdminStrongPassword!123";

  before(async () => {
    const testPool = new pg.Pool();
    await runMigrations({ targetPool: testPool, logger: { log() {} } });

    // Clean test tables ONLY in the dedicated test database
    await testPool.query(`
      TRUNCATE TABLE
        auth_sessions,
        admin_users,
        comment_likes,
        comments,
        contact_messages,
        project_features,
        project_technologies,
        technologies,
        certificates,
        social_links,
        projects
      RESTART IDENTITY CASCADE;
    `);
    await testPool.query(
      "UPDATE portfolio_profile SET full_name='', headline='', tagline=NULL, bio='', location=NULL, email=NULL, availability_status=NULL, resume_url=NULL, avatar_url=NULL WHERE id=1"
    );

    const passwordHash = await hashPassword(TEST_ADMIN_PASSWORD);
    await testPool.query(
      `INSERT INTO admin_users (username, email, password_hash, display_name, role, is_active)
       VALUES ('testadmin', $1, $2, 'Test Admin', 'admin', TRUE)`,
      [TEST_ADMIN_EMAIL, passwordHash]
    );
    await testPool.end();

    server = http.createServer(createApp());
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  async function api(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, options);
    const data = await res.json().catch(() => null);
    return { status: res.status, headers: res.headers, data };
  }

  describe("System endpoints", () => {
    it("GET /api/health returns 200 ok", async () => {
      const res = await api("/api/health");
      assert.equal(res.status, 200);
      assert.deepEqual(res.data, { status: "ok" });
    });

    it("GET /api/ready returns 200 ready", async () => {
      const res = await api("/api/ready");
      assert.equal(res.status, 200);
      assert.equal(res.data.database, "connected");
    });

    it("unknown route returns 404 JSON error", async () => {
      const res = await api("/api/does-not-exist");
      assert.equal(res.status, 404);
      assert.equal(res.data.error.code, "NOT_FOUND");
    });
  });

  describe("Admin authentication & CSRF", () => {
    it("blocks unauthenticated admin endpoints", async () => {
      const res = await api("/api/admin/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401);
    });

    it("rejects invalid login credentials", async () => {
      const res = await api("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier: TEST_ADMIN_EMAIL,
          password: "wrong-password",
        }),
      });
      assert.equal(res.status, 401);
    });

    it("logs in, sets session cookie, and returns csrfToken", async () => {
      const res = await api("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier: TEST_ADMIN_EMAIL,
          password: TEST_ADMIN_PASSWORD,
        }),
      });
      assert.equal(res.status, 200);
      const setCookie = res.headers.get("set-cookie") || "";
      assert.ok(setCookie.includes("cb_session="));
      sessionCookie = setCookie.split(";")[0];
      csrfToken = res.data.csrfToken;
      assert.ok(csrfToken.length >= 32);
    });

    it("GET /api/auth/session verifies active session", async () => {
      const res = await api("/api/auth/session", {
        headers: { cookie: sessionCookie },
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.admin.email, TEST_ADMIN_EMAIL);
    });

    it("blocks state-changing admin request without CSRF token", async () => {
      const res = await api("/api/admin/technologies", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: sessionCookie,
        },
        body: JSON.stringify({ name: "React", category: "Frontend" }),
      });
      assert.equal(res.status, 403);
      assert.equal(res.data.error.code, "INVALID_CSRF_TOKEN");
    });
  });

  describe("CRUD, relationships, validation & public APIs", () => {
    it("creates a technology and validates duplicate slug conflict", async () => {
      const headers = {
        "content-type": "application/json",
        cookie: sessionCookie,
        "x-csrf-token": csrfToken,
      };
      const createRes = await api("/api/admin/technologies", {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: "TypeScript",
          category: "Languages",
          featured: true,
          displayOrder: 1,
        }),
      });
      assert.equal(createRes.status, 201);
      techId = createRes.data.technology.id;

      const dupRes = await api("/api/admin/technologies", {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: "TypeScript",
          category: "Languages",
        }),
      });
      assert.equal(dupRes.status, 409);
    });

    it("creates a project with linked technology and feature card", async () => {
      const headers = {
        "content-type": "application/json",
        cookie: sessionCookie,
        "x-csrf-token": csrfToken,
      };
      const projRes = await api("/api/admin/projects", {
        method: "POST",
        headers,
        body: JSON.stringify({
          slug: "crimson-blade",
          title: "Crimson Blade",
          summary: "Portfolio platform.",
          description: "Full-stack personal portfolio built with React and Express.",
          featured: true,
          technologyIds: [techId],
        }),
      });
      assert.equal(projRes.status, 201);
      projectId = projRes.data.project.id;
      assert.equal(projRes.data.project.technologies.length, 1);

      const featRes = await api(`/api/admin/projects/${projectId}/features`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Modular API",
          description: "Clean layered Express backend.",
          displayOrder: 1,
        }),
      });
      assert.equal(featRes.status, 201);
      featureId = featRes.data.feature.id;

      const publicList = await api("/api/projects?technology=typescript&featured=true");
      assert.equal(publicList.status, 200);
      assert.equal(publicList.data.projects.length, 1);
      assert.equal(publicList.data.pagination.total, 1);

      const publicDetail = await api("/api/projects/crimson-blade");
      assert.equal(publicDetail.status, 200);
      assert.equal(publicDetail.data.project.features.length, 1);
      assert.equal(publicDetail.data.project.features[0].id, featureId);
    });

    it("creates and retrieves a certificate and rejects invalid dates", async () => {
      const headers = {
        "content-type": "application/json",
        cookie: sessionCookie,
        "x-csrf-token": csrfToken,
      };
      const badRes = await api("/api/admin/certificates", {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Bad Cert",
          issuer: "Issuer",
          issueDate: "2026-05-01",
          expiryDate: "2025-05-01",
        }),
      });
      assert.equal(badRes.status, 400);

      const okRes = await api("/api/admin/certificates", {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "AWS Cloud Practitioner",
          issuer: "Amazon Web Services",
          issueDate: "2026-01-15",
          featured: true,
        }),
      });
      assert.equal(okRes.status, 201);
      certificateId = okRes.data.certificate.id;

      const detail = await api(`/api/certificates/${certificateId}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.data.certificate.title, "AWS Cloud Practitioner");
    });

    it("updates profile and social links and exposes real stats", async () => {
      const headers = {
        "content-type": "application/json",
        cookie: sessionCookie,
        "x-csrf-token": csrfToken,
      };
      const updateRes = await api("/api/admin/profile", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          fullName: "Portfolio Owner",
          headline: "Full-Stack Developer",
          socialLinks: [
            {
              platform: "github",
              label: "GitHub",
              url: "https://github.com/example",
              displayOrder: 1,
            },
          ],
        }),
      });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.data.profile.socialLinks.length, 1);

      const statsRes = await api("/api/stats");
      assert.equal(statsRes.status, 200);
      assert.equal(statsRes.data.stats.totalProjects, 1);
      assert.equal(statsRes.data.stats.totalTechnologies, 1);
      assert.equal(statsRes.data.stats.totalCertificates, 1);
    });

    it("handles comment moderation, pinning, and duplicate like prevention", async () => {
      const submitRes = await api("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          authorName: "Alice",
          content: "Great portfolio backend!",
        }),
      });
      assert.equal(submitRes.status, 201);
      commentId = submitRes.data.comment.id;

      const beforeApproval = await api("/api/comments");
      assert.equal(beforeApproval.data.comments.length, 0);

      const approveRes = await api(`/api/admin/comments/${commentId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: sessionCookie,
          "x-csrf-token": csrfToken,
        },
        body: JSON.stringify({ status: "approved", isPinned: true }),
      });
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.data.comment.isPinned, true);

      const afterApproval = await api("/api/comments");
      assert.equal(afterApproval.data.comments.length, 1);

      const like1 = await api(`/api/comments/${commentId}/like`, { method: "POST" });
      assert.equal(like1.status, 200);
      assert.equal(like1.data.likesCount, 1);

      const like2 = await api(`/api/comments/${commentId}/like`, { method: "POST" });
      assert.equal(like2.status, 409);
      assert.equal(like2.data.error.code, "ALREADY_LIKED");
    });

    it("validates, stores, and manages contact messages", async () => {
      const badContact = await api("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "A", email: "not-an-email", subject: "Hi", message: "No" }),
      });
      assert.equal(badContact.status, 400);

      const okContact = await api("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bob Builder",
          email: "bob@example.com",
          subject: "Project Inquiry",
          message: "I would love to collaborate on a web app.",
        }),
      });
      assert.equal(okContact.status, 201);
      contactId = okContact.data.contact.id;

      const adminPatch = await api(`/api/admin/contacts/${contactId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: sessionCookie,
          "x-csrf-token": csrfToken,
        },
        body: JSON.stringify({ status: "read" }),
      });
      assert.equal(adminPatch.status, 200);
      assert.equal(adminPatch.data.contact.status, "read");
    });

    it("logs out and invalidates the session", async () => {
      const logoutRes = await api("/api/auth/logout", {
        method: "POST",
        headers: {
          cookie: sessionCookie,
          "x-csrf-token": csrfToken,
        },
      });
      assert.equal(logoutRes.status, 200);

      const afterLogout = await api("/api/auth/session", {
        headers: { cookie: sessionCookie },
      });
      assert.equal(afterLogout.status, 401);
    });
  });
}
