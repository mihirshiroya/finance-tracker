# Finance Tracker

The 2.0 development stack lives in `server/` (Spring Boot, Java 25, Flyway and PostgreSQL 18) and `web/` (React, TypeScript and Vite). The original Express and React applications remain in `Backend/` and `Frontend/` for the migration period. The two stacks use different databases. Starting the new stack never imports or deletes old records.

## Local development

From this directory with Docker Compose v2, run

```sh
docker compose up --build
```

Open http://localhost:5173 when the API has started. The web dev server proxies `/api` to Spring. Check `curl -fsS http://localhost:5173/api/v1/status` for a database-backed readiness response. Use `WEB_PORT=5174` if the original client is already running. Run `docker compose down` to stop the stack and retain the database volume. The isolated database and sample credentials are for local development only. Do not expose the Vite server to the internet.

## Verify changes

Use a disposable PostgreSQL 18 database with the three `SPRING_DATASOURCE_*` variables from the verification workflow for host-side builds. The tests apply real migrations.

```sh
mvn -B -f server/pom.xml verify
cd web
npm ci
npm run generate
npm test
npm run build
cd ../e2e
npm ci
npx playwright install chromium
npm test
```

The browser suite needs a running stack. Set `APP_URL` for another origin. Edit `openapi.yaml` first and commit regenerated client code with API changes. For hot reload run `npm run dev` in `web/` with Spring listening on port 8080, or set `API_TARGET` to its origin.

## Legacy privacy upgrade

Stop legacy writes before cleaning any existing database. Use the updated client and API together. From `Backend/` with the intended `MONGO_URI` configured, run `npm run privacy:purge` for a count only. After confirming the target and authorizing irreversible removal, run `npm run privacy:purge -- --apply` and repeat the count. It must be zero before reopening writes. Review any historical backups and logs separately under your retention policy. Never upload production data to CI.

## Identity and local mail

Use **Create account** and check the development inbox at http://localhost:8025 to verify the email address. Compose runs Mailpit locally and sends no mail externally. Use disposable test credentials. In Settings you can manage appearance, currency, time zone, passkeys and sessions. Passkeys require a supported browser on localhost or HTTPS. The relying-party origin must match the page origin exactly, including the port.

For a host-side development server, use SMTP on localhost port 1025 and set `APP_ORIGIN` when using a different origin. The browser tests use a dedicated local Mailpit inbox (`MAIL_URL`) and create test accounts. Never point them at production. Configure trusted HTTPS, the external origin, private SMTP and production-grade secrets before deployment. The current rate limit is process-local and groups requests by source IP.

## Rehearse a legacy import

Use a frozen copy of a cleaned MongoDB database and a separate PostgreSQL target. Set LEGACY_MONGO_URI with an explicit database name and read-only access, and configure the three Spring datasource variables for the target. From server run `java -jar target/finance-server.jar --migrate-legacy` twice. Compare counts, monthly spending and balances before any cutover. Resolve conflicts before reopening writes. Unverified legacy users must recover access by email. Imported users review the currency, time zone and card balance signs before posting.

## Operations and privacy

Settings offers a personal JSON export. Confirmed deletion is immediate in the active database and revokes sessions. Shared ledgers are excluded. Before a beta, define the retention period and deletion process for external backups and legacy systems.

Set APP_OPERATOR_EMAIL on the API to an existing verified operator's email to enable the authenticated /api/v1/operations page. With no operator configured, the page is unavailable. The scheduler checks upcoming bills hourly and compares balances to opening values plus postings nightly at 02:00 UTC. Monitor the finance.job.runs counter and ERROR logs for failed jobs and mismatches. The reconciliation job freezes affected ledgers. Investigate against a verified backup, reconcile postings and verify that balance_discrepancy is empty for the affected ledger before an authorized operator clears its frozen flag.

For a disposable restore drill, run `bash scripts/restore-drill.sh finance-pg finance` with Docker, GnuPG and OpenSSL. Supply the local container name and migrated template database as arguments. The drill copies only schema, inserts synthetic data, encrypts and restores the dump, then checks the restored balance. The one-time drill key is discarded. Production backups require separate protected key storage and a retention schedule.

To run the optional authenticated load test, use an empty disposable PostgreSQL database with a name ending in `_benchmark` and the development datasource variables. Set `FINANCE_BENCHMARK=true` and run `mvn -f server/pom.xml -Dtest=PlanningLoadTests test`. This creates 20 synthetic users with 10,000 transactions and 100 schedules each and leaves the fixtures for inspection. Run in isolation to avoid competing for CPU. Thresholds are 500 ms for forecast and 900 ms for settlement at p95.

## Statements

Use **Import and export** to compare a statement ending balance with the selected account. Review mapped dates, merchant names and signed amounts before confirming a batch. The importer accepts CSV, XLS, XLSX and OFX bank transactions, up to 1 MB and 500 rows at a time. Undo preserves edited and linked transactions. Use CSV for names outside the ASCII character set. PDF output is limited to ASCII.
