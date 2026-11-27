import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createDatabaseAdapter, type DbJobInsert, type DbSheetInsert } from './server/db';
import type { CalendarConfig, JobStatus, PageConfig } from './src/types/calendar';

const PORT = Number(process.env.PORT || 3000);
const AUTH_SECRET = process.env.AUTH_SECRET || 'kalameja-secret-key-change-in-production';
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'kalameja123';
const ADMIN_DISPLAY_NAME = (process.env.ADMIN_DISPLAY_NAME || 'Tim Produksi KalaMeja').trim();

export interface SessionUser {
  uid: string;
  username: string;
  displayName: string;
  email: string;
}

interface TokenPayload {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  exp: number;
}

function signToken(user: SessionUser): string {
  const payload: TokenPayload = {
    ...user,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
  };
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return {
      uid: payload.uid,
      username: payload.username,
      displayName: payload.displayName,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

function clampString(val: unknown, maxLen: number): string {
  const s = typeof val === 'string' ? val : '';
  return s.slice(0, maxLen);
}

function isValidStatus(status: unknown): status is JobStatus {
  return (
    typeof status === 'string' &&
    ['draft', 'review', 'approved', 'printing', 'done'].includes(status)
  );
}

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildDimensionsLabel(cfg: CalendarConfig): string {
  const base = `${cfg.widthCm} × ${cfg.heightCm} cm`;
  if (cfg.customCoverSize) {
    return clampString(`${base} (Cover ${cfg.frontCoverWidthCm}×${cfg.frontCoverHeightCm})`, 60);
  }
  return clampString(base, 60);
}

interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const user = token ? verifyToken(token) : null;
  if (!user) {
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }
  req.user = user;
  next();
}

async function startServer() {
  const db = createDatabaseAdapter();
  await db.init();
  console.log(`[KalaMeja DB] Connected using ${db.clientName.toUpperCase()} adapter.`);

  const app = express();
  app.use(express.json({ limit: '30mb' }));

  // =========================================================================
  // Auth Endpoints
  // =========================================================================
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    if (username.toLowerCase() !== ADMIN_USERNAME.toLowerCase() || password !== ADMIN_PASSWORD) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const user: SessionUser = {
      uid: `user_${ADMIN_USERNAME.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`,
      username: ADMIN_USERNAME,
      displayName: ADMIN_DISPLAY_NAME,
      email: `${ADMIN_USERNAME}@kalameja.local`,
    };
    const token = signToken(user);
    res.json({ user, token });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // Job List CRUD Endpoints
  // =========================================================================
  app.get('/api/jobs', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const jobs = await db.listJobs();
      res.json({ jobs });
    } catch (err) {
      console.error('GET /api/jobs error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar project dari database.' });
    }
  });

  app.get('/api/jobs/:jobId/sheets', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const jobId = String(req.params.jobId || '');
      const sheets = await db.getJobSheets(jobId);
      res.json({ sheets });
    } catch (err) {
      console.error('GET /api/jobs/:jobId/sheets error:', err);
      res.status(500).json({ error: 'Gagal memuat lembar kalender dari database.' });
    }
  });

  app.post('/api/jobs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const body = req.body || {};
      const config = body.config as CalendarConfig;
      if (!config || typeof config !== 'object') {
        res.status(400).json({ error: 'Konfigurasi kalender tidak valid.' });
        return;
      }

      const now = Date.now();
      const jobId = makeSafeId('job');
      const rawStatus: JobStatus = isValidStatus(body.status) ? body.status : 'draft';
      const safeStatus: JobStatus = rawStatus === 'done' ? 'printing' : rawStatus;

      const jobInsert: DbJobInsert = {
        id: jobId,
        ownerId: uid,
        title: clampString((body.title || '').trim() || 'Project Mockup Baru', 120),
        clientName: clampString((body.clientName || '').trim(), 120),
        notes: clampString((body.notes || '').trim(), 600),
        status: safeStatus,
        calendarType: config.calendarType === 'wall' ? 'wall' : 'desk',
        sheetCount: Number(config.sheetCount || 7),
        printSides: config.printSides === 'double' ? 'double' : 'single',
        dimensionsLabel: clampString(body.dimensionsLabel || buildDimensionsLabel(config), 60),
        thumbnail: clampString(body.thumbnail || '', 250000),
        config,
        createdAtMs: now,
        updatedAtMs: now,
      };

      const incomingSheets = Array.isArray(body.sheets) ? body.sheets.slice(0, 16) : [];
      const sheetInserts: DbSheetInsert[] = incomingSheets.map(
        (s: { id?: string; sheetNumber?: number; front: PageConfig; back: PageConfig }, idx: number) => ({
          id: `sheet_${idx + 1}`,
          jobId,
          ownerId: uid,
          sheetNumber: Number(s.sheetNumber || idx + 1),
          front: s.front,
          back: s.back,
          createdAtMs: now,
          updatedAtMs: now,
        })
      );

      await db.createJobWithSheets(jobInsert, sheetInserts);
      res.status(201).json({ jobId });
    } catch (err) {
      console.error('POST /api/jobs error:', err);
      res.status(500).json({ error: 'Gagal menyimpan project baru ke database.' });
    }
  });

  app.put('/api/jobs/:jobId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const jobId = String(req.params.jobId || '');
      const existing = await db.getJobById(jobId);
      if (!existing) {
        res.status(404).json({ error: 'Project tidak ditemukan.' });
        return;
      }
      if (existing.status === 'done') {
        res.status(403).json({
          error: 'Project dengan status Selesai Cetak terkunci. Duplikasi untuk membuat revisi baru.',
        });
        return;
      }

      const body = req.body || {};
      const config = body.config as CalendarConfig;
      if (!config || typeof config !== 'object') {
        res.status(400).json({ error: 'Konfigurasi kalender tidak valid.' });
        return;
      }

      const now = Date.now();
      const safeStatus: JobStatus = isValidStatus(body.status) ? body.status : existing.status;

      const jobUpdate: DbJobInsert = {
        id: jobId,
        ownerId: existing.ownerId || uid,
        title: clampString((body.title || '').trim() || existing.title, 120),
        clientName: clampString((body.clientName || '').trim(), 120),
        notes: clampString((body.notes || '').trim(), 600),
        status: safeStatus,
        calendarType: config.calendarType === 'wall' ? 'wall' : 'desk',
        sheetCount: Number(config.sheetCount || 7),
        printSides: config.printSides === 'double' ? 'double' : 'single',
        dimensionsLabel: clampString(body.dimensionsLabel || buildDimensionsLabel(config), 60),
        thumbnail: clampString(body.thumbnail ?? existing.thumbnail, 250000),
        config,
        createdAtMs: existing.createdAtMs,
        updatedAtMs: now,
      };

      const incomingSheets = Array.isArray(body.sheets) ? body.sheets.slice(0, 16) : [];
      const sheetInserts: DbSheetInsert[] = incomingSheets.map(
        (s: { id?: string; sheetNumber?: number; front: PageConfig; back: PageConfig }, idx: number) => ({
          id: `sheet_${idx + 1}`,
          jobId,
          ownerId: existing.ownerId || uid,
          sheetNumber: Number(s.sheetNumber || idx + 1),
          front: s.front,
          back: s.back,
          createdAtMs: existing.createdAtMs,
          updatedAtMs: now,
        })
      );

      await db.updateJobWithSheets(jobUpdate, sheetInserts);
      res.json({ ok: true });
    } catch (err) {
      console.error('PUT /api/jobs/:jobId error:', err);
      res.status(500).json({ error: 'Gagal memperbarui project di database.' });
    }
  });

  app.patch(
    '/api/jobs/:jobId/metadata',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const jobId = String(req.params.jobId || '');
        const existing = await db.getJobById(jobId);
        if (!existing) {
          res.status(404).json({ error: 'Project tidak ditemukan.' });
          return;
        }
        if (existing.status === 'done') {
          res.status(403).json({
            error: 'Project dengan status Selesai Cetak terkunci. Duplikasi untuk membuat revisi baru.',
          });
          return;
        }

        const body = req.body || {};
        const status: JobStatus = isValidStatus(body.status) ? body.status : existing.status;

        await db.updateJobMetadata(jobId, {
          title: clampString((body.title || '').trim() || existing.title, 120),
          clientName: clampString((body.clientName ?? existing.clientName).trim(), 120),
          notes: clampString((body.notes ?? existing.notes).trim(), 600),
          status,
          updatedAtMs: Date.now(),
        });

        res.json({ ok: true });
      } catch (err) {
        console.error('PATCH /api/jobs/:jobId/metadata error:', err);
        res.status(500).json({ error: 'Gagal memperbarui informasi project.' });
      }
    }
  );

  app.delete('/api/jobs/:jobId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const jobId = String(req.params.jobId || '');
      await db.deleteJob(jobId);
      res.json({ ok: true });
    } catch (err) {
      console.error('DELETE /api/jobs/:jobId error:', err);
      res.status(500).json({ error: 'Gagal menghapus project dari database.' });
    }
  });

  // =========================================================================
  // Frontend Serving (Vite Middleware in Dev, Static dist/ in Production)
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[KalaMeja Server] Running at http://localhost:${PORT} (DB: ${db.clientName})`);
  });
}

void startServer();
