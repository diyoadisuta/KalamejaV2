-- ============================================================================
-- KalaMeja Self-Hosted Database Schema (MySQL / MariaDB & SQLite Compatible)
-- ============================================================================
-- Catatan:
-- Saat aplikasi dijalankan (`npm run dev` atau `npm start`), server akan
-- membuat tabel ini secara otomatis jika belum ada.
-- File ini juga dapat Anda import manual melalui phpMyAdmin / MySQL CLI.

CREATE TABLE IF NOT EXISTS jobs (
  id VARCHAR(128) PRIMARY KEY,
  owner_id VARCHAR(128) NOT NULL,
  title VARCHAR(120) NOT NULL,
  client_name VARCHAR(120) NOT NULL DEFAULT '',
  notes VARCHAR(600) NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  calendar_type VARCHAR(16) NOT NULL DEFAULT 'desk',
  sheet_count INT NOT NULL DEFAULT 7,
  print_sides VARCHAR(16) NOT NULL DEFAULT 'single',
  dimensions_label VARCHAR(60) NOT NULL DEFAULT '',
  thumbnail MEDIUMTEXT NOT NULL,
  config_json LONGTEXT NOT NULL,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_sheets (
  id VARCHAR(128) NOT NULL,
  job_id VARCHAR(128) NOT NULL,
  owner_id VARCHAR(128) NOT NULL,
  sheet_number INT NOT NULL,
  front_json LONGTEXT NOT NULL,
  back_json LONGTEXT NOT NULL,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  PRIMARY KEY (job_id, id),
  CONSTRAINT fk_job_sheets_job
    FOREIGN KEY (job_id) REFERENCES jobs(id)
    ON DELETE CASCADE
);
