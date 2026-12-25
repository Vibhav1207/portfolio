import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { pool } from "../src/config/db.js";
import { hashPassword } from "../src/utils/crypto.js";

async function prompt(rl, label, fallback = "") {
  const answer = await rl.question(fallback ? `${label} (${fallback}): ` : `${label}: `);
  return answer.trim() || fallback;
}

async function main() {
  let username = process.env.ADMIN_USERNAME?.trim() || "";
  let email = process.env.ADMIN_EMAIL?.trim() || "";
  let displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || "";
  let password = process.env.ADMIN_PASSWORD || "";

  if (!username || !email || !password) {
    if (!input.isTTY) {
      console.error(
        "Missing credentials. Set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables, or run interactively in a TTY."
      );
      process.exit(1);
    }

    const rl = readline.createInterface({ input, output });
    try {
      username = username || (await prompt(rl, "Admin username"));
      email = email || (await prompt(rl, "Admin email"));
      displayName = displayName || (await prompt(rl, "Display name", username));
      password = password || (await prompt(rl, "Admin password (min 12 chars)"));
    } finally {
      rl.close();
    }
  }

  if (!username || username.length < 3) {
    throw new Error("Username must be at least 3 characters.");
  }
  if (!email || !email.includes("@")) {
    throw new Error("A valid email address is required.");
  }
  if (!password || password.length < 12) {
    throw new Error("Password must be at least 12 characters long.");
  }

  const finalDisplayName = displayName || username;
  const passwordHash = await hashPassword(password);

  const result = await pool.query(
    `INSERT INTO admin_users (username, email, password_hash, display_name, role, is_active)
     VALUES ($1, $2, $3, $4, 'admin', TRUE)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, username, email, display_name, role`,
    [username, email, passwordHash, finalDisplayName]
  );

  if (result.rows.length === 0) {
    console.log(`Admin user with email "${email}" already exists. No changes made.`);
  } else {
    console.log("Created admin user:", result.rows[0]);
  }
}

main()
  .catch((error) => {
    console.error("Failed to create admin user:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
