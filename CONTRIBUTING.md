# Contributing to Taleem360

Thank you for helping. This guide is the short version; the details are in [docs/04-development](docs/04-development/).

## Set up

```bash
npm run setup      # install both apps, build, create the first superadmin (LOGINS.md)
npm run dev        # API on :5050 and web on :3000 with hot reload
```

No database server is needed locally: without `DATABASE_URL` the API uses embedded PostgreSQL (PGlite).

## Make a change

1. Start from an issue (bug or feature) and, for a requirement change, a [change request](docs/01-requirements/change-request-template.md).
2. Branch from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>` ([git workflow](docs/04-development/git-workflow.md)).
3. Follow the [coding standards](docs/04-development/coding-standards.md).
4. Add or update a test. Name it with the requirement ID when there is one (`FEE-013: …`).
5. If you add or change a route, update `apps/api/src/docs/openapi.yaml`. The security test fails if the spec and the routes disagree.
6. Run everything:
   ```bash
   npm test
   npm run build --prefix apps/web
   ```
7. Open a pull request using the template and check the [Definition of Done](docs/04-development/definition-of-done.md).

## Commit messages

Imperative subject under 72 characters ("Lock the challan row while paying"), a blank line, then why the change was needed.

## Security issues

Do not open a public issue for a vulnerability. Contact the maintainers privately (see the repository's security contact) and allow time for a fix.
