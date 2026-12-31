# Legacy account cleanup

The Express profile API stores an alias, optional four-digit suffix, balance, creation time and MongoDB ID for each account. Old account payloads are rejected. Deploy the updated React client and API together. Retire older API instances before cleanup.

Run these steps from `Backend` with `MONGO_URI` supplied through the process environment. Include the intended database name in the URI. Use a secure environment where MongoDB command logging and profiling cannot capture old records.

1. Pause profile and transaction writes. Run `npm run privacy:purge` to count affected profiles without changing them.
2. With authorization for irreversible cleanup of the selected database, run `npm run privacy:purge -- --apply`. This replaces account arrays with the allowed fields and verifies the result. It derives nicknames from existing account or bank names, falling back to generic names. Transactions continue to reference the original IDs.
3. Run the count again. Expect zero. A concurrent change or malformed list stops the job. Resolve the issue before rerunning. Updates are atomic per profile and safe to repeat.
4. Resume writes with the updated API only. Review existing logs, backups and exports separately because this command only changes the active users collection.

Run `npm test` for unit checks. To include the HTTP and persistence tests, set `TEST_MONGO_URI` to an isolated development server. The tests create and drop a randomly named database.
