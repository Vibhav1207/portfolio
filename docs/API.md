# Crimson Blade Portfolio API Reference

All endpoints return JSON and convert database `snake_case` columns to `camelCase`.

Errors follow a consistent envelope:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "path": "email", "message": "Invalid email" }]
  }
}
```

## System

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Liveness check (`200 { "status": "ok" }`) |
| `GET` | `/api/ready` | Readiness check verifying PostgreSQL (`200` / `503`) |

## Public Portfolio

### Projects
| Method | Endpoint | Query Params | Description |
|--------|----------|--------------|-------------|
| `GET` | `/api/projects` | `search`, `technology`, `featured` (`true`/`false`), `page`, `limit` | Paginated project list with attached technologies |
| `GET` | `/api/projects/:slug` | — | Full project details including `technologies[]` and `features[]` |

### Developer Toolkit (Technologies)
| Method | Endpoint | Query Params | Description |
|--------|----------|--------------|-------------|
| `GET` | `/api/technologies` | `category`, `search`, `featured` (`true`/`false`) | Ordered list of technologies |

### Certificates
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/certificates` | Ordered list of certificates |
| `GET` | `/api/certificates/:id` | Single certificate details |

### Profile & Stats
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/profile` | Singleton portfolio profile with `socialLinks[]` |
| `GET` | `/api/stats` | Real counts computed from PostgreSQL (`totalProjects`, `featuredProjects`, `totalTechnologies`, `totalCertificates`, `approvedComments`, `totalCommentLikes`) |

### Comments
| Method | Endpoint | Body / Type | Description |
|--------|----------|-------------|-------------|
| `GET` | `/api/comments` | `?page=1&limit=20` | Public approved comments (pinned first) |
| `POST` | `/api/comments` | JSON or `multipart/form-data` (`authorName`, `authorRole?`, `content`, `image?`) | Submits comment as `pending` for moderation (`201`) |
| `POST` | `/api/comments/:id/like` | — | Increments like count; deduplicated per comment/client (`409 ALREADY_LIKED`) |

### Contact
| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| `POST` | `/api/contact` | `{ name, email, subject, message }` | Validates, stores message, sends optional SMTP notification (`201`) |

## Admin Authentication

All admin mutations (`POST`, `PATCH`, `DELETE`) require:
1. Valid `HttpOnly` session cookie (`cb_session`, set on login).
2. `X-CSRF-Token` header matching the `csrfToken` returned by `/api/auth/login` or `/api/auth/session`.

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/login` | `{ identifier, password }` | Authenticates by username or email, sets cookie, returns `{ admin, csrfToken, expiresAt }` |
| `GET` | `/api/auth/session` | — | Verifies current session and returns `{ admin, csrfToken, expiresAt }` |
| `POST` | `/api/auth/logout` | — | Revokes DB session and clears cookie |

## Admin Management (`/api/admin`)

### Projects
- `POST /api/admin/projects` — `{ slug, title, summary, description, imageUrl?, liveUrl?, githubUrl?, featured?, displayOrder?, technologyIds? }`
- `PATCH /api/admin/projects/:id` — partial update (replaces `technologyIds` in a transaction when provided)
- `DELETE /api/admin/projects/:id` — deletes project, cascades features/links, cleans up stored images
- `POST /api/admin/projects/:id/image` — `multipart/form-data` with field `image`

### Project Features
- `POST /api/admin/projects/:projectId/features` — `{ title, description, imageUrl?, displayOrder? }`
- `PATCH /api/admin/projects/:projectId/features/:featureId` — partial update
- `DELETE /api/admin/projects/:projectId/features/:featureId` — deletes feature & stored image
- `POST /api/admin/projects/:projectId/features/:featureId/image` — `multipart/form-data` with field `image`

### Technologies
- `POST /api/admin/technologies` — `{ name, slug?, category, iconUrl?, description?, featured?, displayOrder? }`
- `PATCH /api/admin/technologies/:id` — partial update
- `DELETE /api/admin/technologies/:id` — deletes technology and join rows

### Certificates
- `POST /api/admin/certificates` — `{ title, issuer, issueDate, expiryDate?, credentialId?, credentialUrl?, imageUrl?, description?, featured?, displayOrder? }`
- `PATCH /api/admin/certificates/:id` — partial update
- `DELETE /api/admin/certificates/:id` — deletes certificate & stored image
- `POST /api/admin/certificates/:id/image` — `multipart/form-data` with field `image`

### Profile
- `PATCH /api/admin/profile` — `{ fullName?, headline?, tagline?, bio?, location?, email?, availabilityStatus?, resumeUrl?, avatarUrl?, socialLinks? }`
- `POST /api/admin/profile/avatar` — `multipart/form-data` with field `image`

### Comments Moderation
- `GET /api/admin/comments` — `?status=pending|approved|rejected&page=1&limit=20`
- `PATCH /api/admin/comments/:id` — `{ status?, isPinned? }`
- `DELETE /api/admin/comments/:id` — deletes comment & stored image

### Contact Messages
- `GET /api/admin/contacts` — `?status=unread|read|replied|archived&page=1&limit=20`
- `PATCH /api/admin/contacts/:id` — `{ status }`
- `DELETE /api/admin/contacts/:id` — deletes message
