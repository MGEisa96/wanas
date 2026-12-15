#!/usr/bin/env node
/**
 * Sync .env.local → Vercel project env (production + preview + development).
 * Run once after: npx vercel login && npx vercel link
 *
 *   node --env-file=.env.local scripts/sync-vercel-env.mjs
 */
import { spawnSync } from "node:child_process";

const KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CLOUDINARY_URL",
  "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
  "NEXT_PUBLIC_CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const targets = ["production", "preview", "development"];

function run(args, input) {
  const result = spawnSync("npx", ["vercel", ...args], {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  return result;
}

for (const key of KEYS) {
  const value = process.env[key];
  if (!value) {
    console.error(`missing ${key} in env`);
    process.exit(1);
  }
  for (const target of targets) {
    // Remove existing (ignore failure), then add
    spawnSync(
      "npx",
      ["vercel", "env", "rm", key, target, "--yes"],
      { encoding: "utf8", stdio: "ignore" },
    );
    const add = run(
      ["env", "add", key, target, "--sensitive"],
      `${value}\n`,
    );
    if (add.status !== 0) {
      console.error(`fail ${key} (${target}):`, add.stderr || add.stdout);
      process.exit(add.status ?? 1);
    }
    console.log(`ok ${key} → ${target}`);
  }
}

console.log("done. Redeploy without build cache.");
