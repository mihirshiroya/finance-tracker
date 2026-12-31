-- Fail fast before any financial data is stored on an unsupported database.
DO $$
BEGIN
    IF current_setting('server_version_num')::integer < 180000 THEN
        RAISE EXCEPTION 'Finance Tracker requires PostgreSQL 18 or newer';
    END IF;
END $$;
