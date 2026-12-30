-- Creates the isolated test database alongside the development database.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'researchflow_test') THEN
    CREATE DATABASE researchflow_test;
  END IF;
END
$$;
