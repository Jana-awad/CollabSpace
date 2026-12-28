CREATE UNIQUE INDEX IF NOT EXISTS skills_name_unique_ci
ON skills (LOWER(TRIM(name)));