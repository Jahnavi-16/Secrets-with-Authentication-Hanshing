# Secrets with Authentication

A server-rendered Express application where users can register, sign in, and store a private secret. The project demonstrates local authentication, Google OAuth, password hashing, sessions, protected routes, and PostgreSQL persistence.

## Features

- Email and password registration
- Password hashing with bcryptjs
- Local Passport authentication
- Google OAuth sign-in
- Session-backed protected routes
- Private secret storage per user
- EJS-rendered pages
- PostgreSQL persistence

## Tech stack

- Node.js and Express
- EJS
- Passport and Passport Local
- Google OAuth 2.0
- PostgreSQL
- bcryptjs
- express-session

## Environment variables

Create a local `.env` file with values for:

```text
SESSION_SECRET=replace-with-a-long-random-value
PG_USER=your-postgres-user
PG_HOST=localhost
PG_DATABASE=your-database
PG_PASSWORD=your-postgres-password
PG_PORT=5432
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

Never commit `.env`, OAuth secrets, database passwords, or session secrets.

## Database setup

Create a PostgreSQL database and a users table with columns for the email, hashed password, and stored secret. The application queries the `users` table during registration, login, OAuth sign-in, and protected secret views.

## Run locally

Install dependencies and start the server:

```bash
npm install
node index.js
```

Open http://localhost:3000.

For Google sign-in, configure the OAuth consent screen and add this local callback URL to the Google client:

```
http://localhost:3000/auth/google/secrets
```

## Main routes

- `GET /` — landing page
- `GET /register` — registration form
- `POST /register` — create a user
- `GET /login` and `POST /login` — local sign-in
- `GET /auth/google` — start Google OAuth
- `GET /auth/google/secrets` — OAuth callback
- `GET /secrets` — protected secret view
- `GET /submit` and `POST /submit` — protected secret submission
- `GET /logout` — end the session

## Verification

- Register a local account and confirm the password is stored as a hash.
- Sign in and open the protected secrets page.
- Submit a secret and confirm it is associated with the signed-in user.
- Sign out and confirm protected routes redirect to login.
- Test Google OAuth only with credentials configured in your local environment.

## Current scope

This is an authentication learning project. Before production use, add secure cookie settings, CSRF protection, rate limiting, input validation, centralized error handling, database migrations, and automated authentication tests.


## Database migration

The initial schema is in [`db/schema.sql`](db/schema.sql) and the workflow is documented in [`db/README.md`](db/README.md). Apply it with `psql "$PG_DATABASE" -f db/schema.sql`; create demo users through `/register` so passwords are hashed by the application. Never commit password hashes, secrets, or production exports.

## Security behavior

- Sessions use HTTP-only, SameSite=Lax cookies; production cookies are Secure and empty sessions are not persisted.
- Registration requires a valid email and an eight-character minimum password.
- Login and registration are rate-limited in-process; production deployments should use a shared store such as Redis.
- Secret submissions are trimmed, size-limited, and require an authenticated session.
- Passport serializes only the user's email and reloads a minimal user record on each session.
- Google OAuth uses `GOOGLE_CALLBACK_URL`; configure the exact hosted callback URL in Google Cloud Console.

## Tests

Run `npm test` for authentication security contract tests and `npm run check` for syntax validation. Add a database-backed integration suite before production deployment; the current tests intentionally avoid external credentials.

## Safe deployment checklist

1. Set all variables from [`.env.example`](.env.example) in the host secret manager.
2. Apply `db/schema.sql` through a protected migration job.
3. Set `NODE_ENV=production`, a strong `SESSION_SECRET`, and an HTTPS `GOOGLE_CALLBACK_URL`.
4. Configure PostgreSQL TLS and a shared rate-limit store for multiple instances.
5. Use a disposable demo account with no real secrets; do not publish seeded credentials.
