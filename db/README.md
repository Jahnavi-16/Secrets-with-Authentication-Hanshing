`db/schema.sql` is the initial schema migration.

Apply it to a new PostgreSQL database:

```bash
psql "$PG_DATABASE" -f db/schema.sql
```

The `users` table stores an email, a bcrypt password hash, and the user's private secret. Never seed real passwords or secrets in source control. Create a local user through `/register` after configuring `.env`.
