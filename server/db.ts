import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import type {
  CalendarConfig,
  CalendarSheet,
  CalendarType,
  JobStatus,
  MockupJobRecord,
  PageConfig,
  PrintSides,
} from '../src/types/calendar';

export interface DbJobInsert {
  id: string;
  ownerId: string;
  title: string;
  clientName: string;
  notes: string;
  status: JobStatus;
  calendarType: CalendarType;
  sheetCount: number;
  printSides: PrintSides;
  dimensionsLabel: string;
  thumbnail: string;
  config: CalendarConfig;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DbSheetInsert {
  id: string;
  jobId: string;
  ownerId: string;
  sheetNumber: number;
  front: Record<string, unknown> | PageConfig;
  back: Record<string, unknown> | PageConfig;
  createdAtMs: number;
  updatedAtMs: number;
}

interface RawJobRow {
  id: string;
  owner_id: string;
  title: string;
  client_name: string;
  notes: string;
  status: string;
  calendar_type: string;
  sheet_count: number;
  print_sides: string;
  dimensions_label: string;
  thumbnail: string;
  config_json: string;
  created_at_ms: number;
  updated_at_ms: number;
}

interface RawSheetRow {
  id: string;
  job_id: string;
  owner_id: string;
  sheet_number: number;
  front_json: string;
  back_json: string;
  created_at_ms: number;
  updated_at_ms: number;
}

function mapRowToJobRecord(row: RawJobRow): MockupJobRecord {
  let parsedConfig: CalendarConfig = {} as CalendarConfig;
  try {
    parsedConfig = JSON.parse(row.config_json) as CalendarConfig;
  } catch {
    parsedConfig = {} as CalendarConfig;
  }
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    title: String(row.title || 'Project Tanpa Nama'),
    clientName: String(row.client_name || ''),
    notes: String(row.notes || ''),
    status: (row.status as JobStatus) || 'draft',
    calendarType: row.calendar_type === 'wall' ? 'wall' : 'desk',
    sheetCount: Number(row.sheet_count || 7),
    printSides: row.print_sides === 'double' ? 'double' : 'single',
    dimensionsLabel: String(row.dimensions_label || ''),
    thumbnail: String(row.thumbnail || ''),
    config: parsedConfig,
    createdAtMs: Number(row.created_at_ms || Date.now()),
    updatedAtMs: Number(row.updated_at_ms || Date.now()),
  };
}

function mapRowToSheet(row: RawSheetRow): CalendarSheet {
  return {
    id: String(row.id),
    sheetNumber: Number(row.sheet_number || 1),
    front: JSON.parse(row.front_json) as PageConfig,
    back: JSON.parse(row.back_json) as PageConfig,
  };
}

export interface DatabaseAdapter {
  clientName: 'sqlite' | 'mysql';
  init(): Promise<void>;
  listJobs(): Promise<MockupJobRecord[]>;
  getJobById(jobId: string): Promise<MockupJobRecord | null>;
  getJobSheets(jobId: string): Promise<CalendarSheet[]>;
  createJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void>;
  updateJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void>;
  updateJobMetadata(
    jobId: string,
    patch: { title: string; clientName: string; notes: string; status: JobStatus; updatedAtMs: number }
  ): Promise<void>;
  deleteJob(jobId: string): Promise<void>;
}

class SqliteAdapter implements DatabaseAdapter {
  public readonly clientName = 'sqlite' as const;
  private db!: DatabaseSync;
  private dbPath: string;

  constructor(sqlitePath: string) {
    this.dbPath = path.resolve(process.cwd(), sqlitePath);
  }

  async init(): Promise<void> {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        title TEXT NOT NULL,
        client_name TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'draft',
        calendar_type TEXT NOT NULL DEFAULT 'desk',
        sheet_count INTEGER NOT NULL DEFAULT 7,
        print_sides TEXT NOT NULL DEFAULT 'single',
        dimensions_label TEXT NOT NULL DEFAULT '',
        thumbnail TEXT NOT NULL DEFAULT '',
        config_json TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS job_sheets (
        id TEXT NOT NULL,
        job_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        sheet_number INTEGER NOT NULL,
        front_json TEXT NOT NULL,
        back_json TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL,
        PRIMARY KEY (job_id, id),
        FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_updated_at ON jobs(updated_at_ms DESC);
      CREATE INDEX IF NOT EXISTS idx_job_sheets_job_id ON job_sheets(job_id, sheet_number ASC);
    `);
  }

  async listJobs(): Promise<MockupJobRecord[]> {
    const stmt = this.db.prepare('SELECT * FROM jobs ORDER BY updated_at_ms DESC');
    const rows = stmt.all() as unknown as RawJobRow[];
    return rows.map(mapRowToJobRecord);
  }

  async getJobById(jobId: string): Promise<MockupJobRecord | null> {
    const stmt = this.db.prepare('SELECT * FROM jobs WHERE id = ? LIMIT 1');
    const row = stmt.get(jobId) as unknown as RawJobRow | undefined;
    return row ? mapRowToJobRecord(row) : null;
  }

  async getJobSheets(jobId: string): Promise<CalendarSheet[]> {
    const stmt = this.db.prepare(
      'SELECT * FROM job_sheets WHERE job_id = ? ORDER BY sheet_number ASC'
    );
    const rows = stmt.all(jobId) as unknown as RawSheetRow[];
    return rows.map(mapRowToSheet);
  }

  async createJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      const insertJob = this.db.prepare(`
        INSERT INTO jobs (
          id, owner_id, title, client_name, notes, status,
          calendar_type, sheet_count, print_sides, dimensions_label,
          thumbnail, config_json, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertJob.run(
        job.id,
        job.ownerId,
        job.title,
        job.clientName,
        job.notes,
        job.status,
        job.calendarType,
        job.sheetCount,
        job.printSides,
        job.dimensionsLabel,
        job.thumbnail,
        JSON.stringify(job.config),
        job.createdAtMs,
        job.updatedAtMs
      );

      const insertSheet = this.db.prepare(`
        INSERT INTO job_sheets (
          id, job_id, owner_id, sheet_number, front_json, back_json, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of sheets) {
        insertSheet.run(
          s.id,
          s.jobId,
          s.ownerId,
          s.sheetNumber,
          JSON.stringify(s.front),
          JSON.stringify(s.back),
          s.createdAtMs,
          s.updatedAtMs
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  async updateJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      const updateJob = this.db.prepare(`
        UPDATE jobs SET
          title = ?,
          client_name = ?,
          notes = ?,
          status = ?,
          calendar_type = ?,
          sheet_count = ?,
          print_sides = ?,
          dimensions_label = ?,
          thumbnail = ?,
          config_json = ?,
          updated_at_ms = ?
        WHERE id = ?
      `);
      updateJob.run(
        job.title,
        job.clientName,
        job.notes,
        job.status,
        job.calendarType,
        job.sheetCount,
        job.printSides,
        job.dimensionsLabel,
        job.thumbnail,
        JSON.stringify(job.config),
        job.updatedAtMs,
        job.id
      );

      const deleteOldSheets = this.db.prepare('DELETE FROM job_sheets WHERE job_id = ?');
      deleteOldSheets.run(job.id);

      const insertSheet = this.db.prepare(`
        INSERT INTO job_sheets (
          id, job_id, owner_id, sheet_number, front_json, back_json, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of sheets) {
        insertSheet.run(
          s.id,
          s.jobId,
          s.ownerId,
          s.sheetNumber,
          JSON.stringify(s.front),
          JSON.stringify(s.back),
          s.createdAtMs,
          s.updatedAtMs
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  async updateJobMetadata(
    jobId: string,
    patch: { title: string; clientName: string; notes: string; status: JobStatus; updatedAtMs: number }
  ): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE jobs
      SET title = ?, client_name = ?, notes = ?, status = ?, updated_at_ms = ?
      WHERE id = ?
    `);
    stmt.run(patch.title, patch.clientName, patch.notes, patch.status, patch.updatedAtMs, jobId);
  }

  async deleteJob(jobId: string): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      this.db.prepare('DELETE FROM job_sheets WHERE job_id = ?').run(jobId);
      this.db.prepare('DELETE FROM jobs WHERE id = ?').run(jobId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}

class MysqlAdapter implements DatabaseAdapter {
  public readonly clientName = 'mysql' as const;
  private pool!: Pool;

  async init(): Promise<void> {
    this.pool = mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'kalameja_db',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    await this.pool.query(`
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
      )
    `);

    await this.pool.query(`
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
      )
    `);
  }

  async listJobs(): Promise<MockupJobRecord[]> {
    const [rows] = await this.pool.query<(RawJobRow & RowDataPacket)[]>(
      'SELECT * FROM jobs ORDER BY updated_at_ms DESC'
    );
    return rows.map(mapRowToJobRecord);
  }

  async getJobById(jobId: string): Promise<MockupJobRecord | null> {
    const [rows] = await this.pool.query<(RawJobRow & RowDataPacket)[]>(
      'SELECT * FROM jobs WHERE id = ? LIMIT 1',
      [jobId]
    );
    return rows[0] ? mapRowToJobRecord(rows[0]) : null;
  }

  async getJobSheets(jobId: string): Promise<CalendarSheet[]> {
    const [rows] = await this.pool.query<(RawSheetRow & RowDataPacket)[]>(
      'SELECT * FROM job_sheets WHERE job_id = ? ORDER BY sheet_number ASC',
      [jobId]
    );
    return rows.map(mapRowToSheet);
  }

  async createJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO jobs (
          id, owner_id, title, client_name, notes, status,
          calendar_type, sheet_count, print_sides, dimensions_label,
          thumbnail, config_json, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          job.id,
          job.ownerId,
          job.title,
          job.clientName,
          job.notes,
          job.status,
          job.calendarType,
          job.sheetCount,
          job.printSides,
          job.dimensionsLabel,
          job.thumbnail,
          JSON.stringify(job.config),
          job.createdAtMs,
          job.updatedAtMs,
        ]
      );

      for (const s of sheets) {
        await conn.query(
          `INSERT INTO job_sheets (
            id, job_id, owner_id, sheet_number, front_json, back_json, created_at_ms, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.jobId,
            s.ownerId,
            s.sheetNumber,
            JSON.stringify(s.front),
            JSON.stringify(s.back),
            s.createdAtMs,
            s.updatedAtMs,
          ]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async updateJobWithSheets(job: DbJobInsert, sheets: DbSheetInsert[]): Promise<void> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `UPDATE jobs SET
          title = ?,
          client_name = ?,
          notes = ?,
          status = ?,
          calendar_type = ?,
          sheet_count = ?,
          print_sides = ?,
          dimensions_label = ?,
          thumbnail = ?,
          config_json = ?,
          updated_at_ms = ?
        WHERE id = ?`,
        [
          job.title,
          job.clientName,
          job.notes,
          job.status,
          job.calendarType,
          job.sheetCount,
          job.printSides,
          job.dimensionsLabel,
          job.thumbnail,
          JSON.stringify(job.config),
          job.updatedAtMs,
          job.id,
        ]
      );

      await conn.query('DELETE FROM job_sheets WHERE job_id = ?', [job.id]);

      for (const s of sheets) {
        await conn.query(
          `INSERT INTO job_sheets (
            id, job_id, owner_id, sheet_number, front_json, back_json, created_at_ms, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.jobId,
            s.ownerId,
            s.sheetNumber,
            JSON.stringify(s.front),
            JSON.stringify(s.back),
            s.createdAtMs,
            s.updatedAtMs,
          ]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async updateJobMetadata(
    jobId: string,
    patch: { title: string; clientName: string; notes: string; status: JobStatus; updatedAtMs: number }
  ): Promise<void> {
    await this.pool.query(
      'UPDATE jobs SET title = ?, client_name = ?, notes = ?, status = ?, updated_at_ms = ? WHERE id = ?',
      [patch.title, patch.clientName, patch.notes, patch.status, patch.updatedAtMs, jobId]
    );
  }

  async deleteJob(jobId: string): Promise<void> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM job_sheets WHERE job_id = ?', [jobId]);
      await conn.query('DELETE FROM jobs WHERE id = ?', [jobId]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
}

export function createDatabaseAdapter(): DatabaseAdapter {
  const client = (process.env.DB_CLIENT || 'sqlite').toLowerCase().trim();
  if (client === 'mysql' || client === 'mariadb') {
    return new MysqlAdapter();
  }
  const sqlitePath = process.env.SQLITE_PATH || './data/kalameja.sqlite';
  return new SqliteAdapter(sqlitePath);
}
