import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("index.js", "utf8");
const readme = readFileSync("README.md", "utf8");

test("sessions use secure cookie defaults and do not persist empty sessions", () => {
  assert.match(source, /httpOnly:\s*true/);
  assert.match(source, /sameSite:\s*"lax"/);
  assert.match(source, /saveUninitialized:\s*false/);
  assert.match(source, /secure:\s*process\.env\.NODE_ENV === "production"/);
});

test("auth routes validate and rate-limit user input", () => {
  assert.match(source, /rateLimit\(10\)/);
  assert.match(source, /rateLimit\(5\)/);
  assert.match(source, /password\.length < 8/);
  assert.match(source, /Secret must be between 1 and 2000 characters/);
});

test("protected auth behavior and OAuth callback are documented", () => {
  assert.match(source, /req\.isAuthenticated\(\)/);
  assert.match(source, /GOOGLE_CALLBACK_URL/);
  assert.match(source, /passport\.serializeUser/);
  assert.match(readme, /registration|Register/i);
  assert.match(readme, /callback URL/i);
});
