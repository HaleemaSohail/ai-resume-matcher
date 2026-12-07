import 'dotenv/config';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { extractText } from 'unpdf';
import {
  requireAdmin,
  requireAuth,
  signAuthToken,
  validateEmail,
  validatePassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  createDatabaseBackup,
  db,
  initDatabase,
  isAdminEmail,
  listDatabaseBackups,
  logServerError,
  mapJobRow,
  mapResumeRow,
  mapScanRow,
  mapUserRow,
  normalizeUserRole,
  UPLOADS_DIR,
} from './server/db.ts';
import { analyzeResumeWithGemini, rewriteBulletWithGemini } from './server/gemini.ts';
import type { AnalyticsOverview, ApplicationStatus, SkillGapCategoryStat } from './src/types.ts';

initDatabase();

// Automatic hourly database backup
setInterval(() => {
  createDatabaseBackup('auto').catch(() => {
    // Non-fatal background backup
  });
}, 60 * 60 * 1000).unref();

const app = express();
app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ---------------- ADMIN RBAC & SCAN HELPERS ----------------

function getConfiguredAdminStatus() {
  const adminUser = db
    .prepare("SELECT id, email, name, role FROM users WHERE lower(trim(email)) = ? LIMIT 1")
    .get(ADMIN_EMAIL) as { id: number; email: string; name: string; role: string } | undefined;

  return {
    configured: true,
    passcodeEnabled: false,
    adminAccountExists: Boolean(adminUser),
    adminEmail: adminUser?.email ?? ADMIN_EMAIL,
  };
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'Job Seeker';
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, ' ')
    .trim();
  if (!cleaned) return 'Job Seeker';
  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function getAtsScoreStatus(score: number): 'Strong Match' | 'Moderate Fit' | 'Needs Improvement' {
  if (score >= 80) return 'Strong Match';
  if (score >= 60) return 'Moderate Fit';
  return 'Needs Improvement';
}

function ensureAdminDbRecord(): Record<string, unknown> {
  let adminRow = db
    .prepare('SELECT * FROM users WHERE lower(trim(email)) = ?')
    .get(ADMIN_EMAIL) as Record<string, unknown> | undefined;

  const expectedHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
  if (!adminRow) {
    const insert = db
      .prepare(
        `INSERT INTO users (email, password_hash, name, title, avatar_url, role, plan)
         VALUES (?, ?, 'Haleema Sohail', 'Platform Administrator', '', 'admin', 'free')`
      )
      .run(ADMIN_EMAIL, expectedHash);
    adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as Record<
      string,
      unknown
    >;
  } else if (String(adminRow.role) !== 'admin' || String(adminRow.email) !== ADMIN_EMAIL) {
    db.prepare("UPDATE users SET email = ?, role = 'admin', password_hash = ? WHERE id = ?").run(
      ADMIN_EMAIL,
      expectedHash,
      adminRow.id
    );
    adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(adminRow.id) as Record<string, unknown>;
  }
  return adminRow;
}

function queryJobSeekerScans(options: { q?: string; minScore?: number; limit?: number } = {}) {
  const q = String(options.q ?? '').trim().toLowerCase();
  const minScore = Number(options.minScore ?? 0);
  const limit = Number.isInteger(options.limit) && (options.limit ?? 0) > 0 ? options.limit! : 200;

  const clauses: string[] = ["u.role = 'user'", 'lower(trim(u.email)) != ?'];
  const params: unknown[] = [ADMIN_EMAIL];

  if (!Number.isNaN(minScore) && minScore > 0) {
    clauses.push('s.overall_score >= ?');
    params.push(minScore);
  }
  if (q) {
    clauses.push(
      `(lower(s.job_title) LIKE ? OR lower(s.company_name) LIKE ? OR lower(s.candidate_name) LIKE ? OR lower(s.summary) LIKE ? OR lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(COALESCE(r.file_name, '')) LIKE ?)`
    );
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
  }

  params.push(limit);

  const rows = db
    .prepare(
      `SELECT
        s.*,
        u.name as userName,
        u.email as userEmail,
        u.role as userRole,
        r.file_name as resumeFileName,
        r.version_label as resumeVersionLabel
       FROM scans s
       INNER JOIN users u ON u.id = s.user_id
       LEFT JOIN resumes r ON r.id = s.resume_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY s.created_at DESC, s.id DESC
       LIMIT ?`
    )
    .all(...params) as Record<string, unknown>[];

  return rows.map((row) => {
    const mapped = mapScanRow(row);
    const missingCount =
      (Array.isArray(mapped.missingHardSkills) ? mapped.missingHardSkills.length : 0) +
      (Array.isArray(mapped.missingSoftSkills) ? mapped.missingSoftSkills.length : 0);
    return {
      ...mapped,
      userName: String(row.userName ?? mapped.candidateName ?? 'Job Seeker'),
      userEmail: String(row.userEmail ?? '—'),
      userRole: 'user' as const,
      resumeFileName: row.resumeFileName ? String(row.resumeFileName) : null,
      resumeVersionLabel: row.resumeVersionLabel ? String(row.resumeVersionLabel) : null,
      scoreStatus: getAtsScoreStatus(mapped.overallScore),
      missingCount,
    };
  });
}

// ---------------- HEALTH CHECK ----------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'healthy', service: 'smart-ats-backend' });
});

// ---------------- AUTHENTICATION ----------------

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name, title } = req.body as {
      email?: string;
      password?: string;
      name?: string;
      title?: string;
    };

    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    const cleanName = String(name ?? '').trim();
    const cleanTitle = String(title ?? '').trim();

    if (!validateEmail(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
      return;
    }
    if (isAdminEmail(normalizedEmail)) {
      res.status(403).json({
        error: 'The administrator account cannot be registered here. Please use Sign In.',
        code: 'ADMIN_REGISTRATION_FORBIDDEN',
      });
      return;
    }
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.', code: 'INVALID_NAME' });
      return;
    }
    const pwError = validatePassword(String(password ?? ''));
    if (pwError) {
      res.status(400).json({ error: pwError, code: 'WEAK_PASSWORD' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE lower(trim(email)) = ?')
      .get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.', code: 'ACCOUNT_EXISTS' });
      return;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const insert = db
      .prepare(
        `INSERT INTO users (email, password_hash, name, title, avatar_url, role, plan)
         VALUES (?, ?, ?, ?, '', 'user', 'free')`
      )
      .run(normalizedEmail, passwordHash, cleanName, cleanTitle || 'Job Seeker');

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as Record<
      string,
      unknown
    >;
    const user = mapUserRow(userRow);
    const token = signAuthToken(user.id, 'user');

    res.status(201).json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Registration failed';
    logServerError('/api/auth/register', msg);
    res.status(500).json({ error: 'Unable to create account right now.', detail: msg });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!validateEmail(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
      return;
    }
    if (!rawPassword) {
      res.status(400).json({ error: 'Password is required to sign in.', code: 'MISSING_PASSWORD' });
      return;
    }

    // Strict Admin check: ONLY haleemasohail141@gmail.com + besuperior141 opens Admin
    if (isAdminEmail(normalizedEmail)) {
      if (!safeTimingEqual(rawPassword, ADMIN_PASSWORD)) {
        res.status(401).json({
          error: 'Invalid password for the administrator account.',
          code: 'INVALID_ADMIN_CREDENTIALS',
        });
        return;
      }

      const adminRow = ensureAdminDbRecord();
      const user = mapUserRow(adminRow);
      const token = signAuthToken(user.id, 'admin');
      res.json({ token, user });
      return;
    }

    // All non-admin emails strictly open Job Seeker workspace (role: 'user')
    let userRow = db
      .prepare('SELECT * FROM users WHERE lower(trim(email)) = ?')
      .get(normalizedEmail) as Record<string, unknown> | undefined;

    if (!userRow) {
      if (rawPassword.length < 4) {
        res.status(400).json({
          error: 'Password must be at least 4 characters to create your Job Seeker workspace.',
          code: 'WEAK_PASSWORD',
        });
        return;
      }

      const passwordHash = await bcrypt.hash(rawPassword, 10);
      const displayName = deriveNameFromEmail(normalizedEmail);
      const insert = db
        .prepare(
          `INSERT INTO users (email, password_hash, name, title, avatar_url, role, plan)
           VALUES (?, ?, ?, 'Job Seeker', '', 'user', 'free')`
        )
        .run(normalizedEmail, passwordHash, displayName);

      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid) as Record<
        string,
        unknown
      >;
      const user = mapUserRow(userRow);
      const token = signAuthToken(user.id, 'user');
      res.status(200).json({ token, user, provisioned: true });
      return;
    }

    const valid = await bcrypt.compare(rawPassword, String(userRow.password_hash));
    if (!valid) {
      res.status(401).json({
        error: 'Incorrect password for this email address. Please try again.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    // Normalize any legacy or non-matching role (e.g. prior 'admin' / 'job_seeker' / 'recruiter') to 'user'
    const expectedRole = normalizeUserRole(normalizedEmail);
    if (String(userRow.role) !== expectedRole || String(userRow.email) !== normalizedEmail) {
      db.prepare('UPDATE users SET email = ?, role = ? WHERE id = ?').run(
        normalizedEmail,
        expectedRole,
        userRow.id
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id) as Record<string, unknown>;
    }

    const user = mapUserRow(userRow);
    const token = signAuthToken(user.id, 'user');
    res.json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Login failed';
    logServerError('/api/auth/login', msg);
    res.status(500).json({ error: 'Unable to sign in right now.', detail: msg });
  }
});

// Strict Admin Login endpoint (never bypasses password verification)
app.post('/api/auth/quick-admin', (req, res) => {
  try {
    const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!isAdminEmail(normalizedEmail) || !safeTimingEqual(rawPassword, ADMIN_PASSWORD)) {
      res.status(401).json({
        error: 'Admin access requires haleemasohail141@gmail.com and the authorized password.',
        code: 'INVALID_ADMIN_CREDENTIALS',
      });
      return;
    }

    const adminRow = ensureAdminDbRecord();
    const user = mapUserRow(adminRow);
    const token = signAuthToken(user.id, 'admin');
    res.json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Admin login failed';
    logServerError('/api/auth/quick-admin', msg);
    res.status(500).json({ error: 'Unable to open admin workspace right now.', detail: msg });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// ---------------- ADMIN AUTH & RBAC ENDPOINTS ----------------

app.get('/api/admin/auth/status', (_req, res) => {
  res.json(getConfiguredAdminStatus());
});

app.post('/api/admin/auth/login', (req, res) => {
  try {
    const { email, password } = (req.body ?? {}) as {
      email?: string;
      password?: string;
    };

    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!validateEmail(normalizedEmail) || !rawPassword) {
      res.status(400).json({ error: 'Admin email and password are required.', code: 'MISSING_CREDENTIALS' });
      return;
    }

    if (!isAdminEmail(normalizedEmail) || !safeTimingEqual(rawPassword, ADMIN_PASSWORD)) {
      res.status(401).json({ error: 'Invalid admin credentials.', code: 'INVALID_ADMIN_CREDENTIALS' });
      return;
    }

    const adminRow = ensureAdminDbRecord();
    const user = mapUserRow(adminRow);
    const token = signAuthToken(user.id, 'admin');
    res.json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Admin login failed';
    logServerError('/api/admin/auth/login', msg);
    res.status(500).json({ error: 'Unable to authenticate admin right now.', detail: msg });
  }
});

app.get('/api/admin/scans', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const minScore = Number(req.query.minScore ?? 0);
    const scans = queryJobSeekerScans({ q, minScore, limit: 250 });
    res.json({ scans, total: scans.length });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load job seeker scans';
    logServerError('/api/admin/scans', msg, req.authUser?.id);
    res.status(500).json({ error: 'Unable to load job seeker ATS scans.', detail: msg });
  }
});

app.get('/api/admin/overview', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  try {
    // Normalize any non-admin email that previously held admin/legacy role back to 'user'
    db.prepare(
      `UPDATE users
       SET role = 'user'
       WHERE lower(trim(email)) != ? AND role != 'user'`
    ).run(ADMIN_EMAIL);

    const users = db
      .prepare(
        `SELECT
          u.id,
          u.email,
          u.name,
          u.title,
          u.role,
          u.plan,
          u.created_at as createdAt,
          (SELECT COUNT(*) FROM scans s WHERE s.user_id = u.id) as scanCount,
          (SELECT COUNT(*) FROM resumes r WHERE r.user_id = u.id) as resumeCount,
          (SELECT COUNT(*) FROM saved_jobs j WHERE j.user_id = u.id) as jobCount
         FROM users u
         ORDER BY u.created_at DESC`
      )
      .all() as {
      id: number;
      email: string;
      name: string;
      title: string;
      role: string;
      plan: string;
      createdAt: string;
      scanCount: number;
      resumeCount: number;
      jobCount: number;
    }[];

    const recentScans = queryJobSeekerScans({ limit: 200 });

    const errorLogs = db
      .prepare('SELECT id, route, message, created_at as createdAt FROM error_logs ORDER BY id DESC LIMIT 25')
      .all() as { id: number; route: string; message: string; createdAt: string }[];

    const backups = listDatabaseBackups();

    const scoreTotals = db
      .prepare(
        `SELECT COUNT(*) as total, COALESCE(AVG(s.overall_score), 0) as avgScore
         FROM scans s
         INNER JOIN users u ON u.id = s.user_id
         WHERE u.role = 'user' AND lower(trim(u.email)) != ?`
      )
      .get(ADMIN_EMAIL) as { total: number; avgScore: number };

    const totalResumesRow = db
      .prepare(
        `SELECT COUNT(*) as count
         FROM resumes r
         INNER JOIN users u ON u.id = r.user_id
         WHERE u.role = 'user'`
      )
      .get() as { count: number };

    const totalJobsRow = db
      .prepare(
        `SELECT COUNT(*) as count
         FROM saved_jobs j
         INNER JOIN users u ON u.id = j.user_id
         WHERE u.role = 'user'`
      )
      .get() as { count: number };

    res.json({
      stats: {
        totalUsers: users.length,
        jobSeekerUsers: users.filter((u) => String(u.role) === 'user').length,
        adminUsers: users.filter((u) => String(u.role) === 'admin').length,
        totalScans: Number(scoreTotals.total ?? 0),
        avgPlatformScore: Math.round(Number(scoreTotals.avgScore ?? 0)),
        totalResumes: Number(totalResumesRow.count ?? 0),
        totalSavedJobs: Number(totalJobsRow.count ?? 0),
        errorCount: errorLogs.length,
      },
      users,
      recentScans,
      errorLogs,
      backups,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load admin overview';
    logServerError('/api/admin/overview', msg, req.authUser?.id);
    res.status(500).json({ error: 'Unable to load admin overview data.', detail: msg });
  }
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const targetId = Number(req.params.id);
  const nextRole = String(req.body?.role ?? '');

  if (!Number.isInteger(targetId) || targetId <= 0 || (nextRole !== 'user' && nextRole !== 'admin')) {
    res.status(400).json({ error: "Valid user ID and role ('user' or 'admin') are required." });
    return;
  }

  const existing = db.prepare('SELECT id, email, role FROM users WHERE id = ?').get(targetId) as
    | { id: number; email: string; role: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (nextRole === 'admin' && !isAdminEmail(existing.email)) {
    res.status(403).json({
      error: `Only ${ADMIN_EMAIL} can hold the admin role. All other accounts must remain Job Seekers ('user').`,
    });
    return;
  }

  const enforcedRole = normalizeUserRole(existing.email);
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(enforcedRole, targetId);
  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as Record<string, unknown>;
  res.json({ user: mapUserRow(updatedRow) });
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  if (req.authUser!.id === targetId) {
    res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    return;
  }

  const result = db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ deleted: true, id: targetId });
});

app.delete('/api/admin/scans/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const scanId = Number(req.params.id);
  if (!Number.isInteger(scanId) || scanId <= 0) {
    res.status(400).json({ error: 'Invalid scan ID.' });
    return;
  }

  const result = db.prepare('DELETE FROM scans WHERE id = ?').run(scanId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Scan not found.' });
    return;
  }
  res.json({ deleted: true, id: scanId });
});

app.post('/api/admin/backups/create', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const backup = await createDatabaseBackup(`admin-${req.authUser!.id}`);
    res.status(201).json({ backup, backups: listDatabaseBackups() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Admin backup failed';
    logServerError('/api/admin/backups/create', msg, req.authUser!.id);
    res.status(500).json({ error: 'Could not create database backup.' });
  }
});

app.delete('/api/admin/errors', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM error_logs').run();
  res.json({ cleared: true });
});

// ---------------- RESUME UPLOAD & EXTRACTION ----------------

app.post('/api/resume/parse', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please attach a PDF, DOCX, or TXT resume file.' });
      return;
    }

    const originalName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(originalName).toLowerCase();
    const versionLabel = String(req.body?.versionLabel ?? '').trim() || originalName.replace(/\.[^.]+$/, '');

    let extractedText = '';
    if (ext === '.pdf' || req.file.mimetype === 'application/pdf') {
      try {
        const pdfResult = await extractText(new Uint8Array(req.file.buffer), { mergePages: true });
        extractedText = Array.isArray(pdfResult.text)
          ? pdfResult.text.join('\n')
          : String(pdfResult.text ?? '');
      } catch {
        extractedText = '';
      }

      if (!extractedText.trim()) {
        const rawLatin1 = req.file.buffer.toString('latin1');
        const matches = [...rawLatin1.matchAll(/\(([^()\\]{2,200})\)/g)]
          .map((m) => m[1].replace(/\\[nrt()\\]/g, ' ').trim())
          .filter((str) => /[a-zA-Z]{2,}/.test(str));
        if (matches.length > 0) {
          extractedText = matches.join(' ');
        }
      }
    } else if (
      ext === '.docx' ||
      req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const docResult = await mammoth.extractRawText({ buffer: req.file.buffer });
      extractedText = docResult.value ?? '';
    } else if (ext === '.txt' || ext === '.md' || req.file.mimetype.startsWith('text/')) {
      extractedText = req.file.buffer.toString('utf-8');
    } else {
      res.status(400).json({ error: 'Unsupported format. Upload a .pdf, .docx, or .txt resume.' });
      return;
    }

    extractedText = extractedText.replace(/\r\n/g, '\n').trim();
    if (extractedText.length === 0) {
      res.status(400).json({
        error: 'No selectable text found in this file. Please upload a text-based PDF, DOCX, or TXT CV file.',
      });
      return;
    }

    const userUploadDir = path.resolve(UPLOADS_DIR, String(user.id));
    fs.mkdirSync(userUploadDir, { recursive: true });
    const safeFilename = `${Date.now()}_${originalName}`;
    const storedPath = path.resolve(userUploadDir, safeFilename);

    if (!storedPath.startsWith(userUploadDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination path.' });
      return;
    }
    fs.writeFileSync(storedPath, req.file.buffer);

    const insert = db
      .prepare(
        `INSERT INTO resumes (user_id, file_name, original_mime, stored_path, extracted_text, version_label)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(user.id, originalName, req.file.mimetype, storedPath, extractedText, versionLabel);

    const row = db.prepare('SELECT * FROM resumes WHERE id = ?').get(insert.lastInsertRowid) as Record<
      string,
      unknown
    >;

    res.status(201).json({ resume: mapResumeRow(row) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Resume parsing failed';
    logServerError('/api/resume/parse', msg, user.id);
    res.status(500).json({ error: `Failed to parse resume: ${msg}` });
  }
});

app.get('/api/resumes', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM resumes WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.authUser!.id) as Record<string, unknown>[];
  res.json({ resumes: rows.map(mapResumeRow) });
});

app.post('/api/resumes', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const label = String(req.body?.versionLabel ?? '').trim() || 'Custom Resume Version';
  const text = String(req.body?.extractedText ?? '').trim();
  if (text.length === 0) {
    res.status(400).json({ error: 'Please enter resume text before saving.' });
    return;
  }
  const insert = db
    .prepare(
      `INSERT INTO resumes (user_id, file_name, original_mime, stored_path, extracted_text, version_label)
       VALUES (?, ?, 'text/plain', '', ?, ?)`
    )
    .run(user.id, `${label.replace(/[^a-z0-9-_]/gi, '_')}.txt`, text, label);

  const row = db.prepare('SELECT * FROM resumes WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ resume: mapResumeRow(row) });
});

// ---------------- CORE ATS MATCHING ENGINE ----------------

async function handleRunAtsScan(req: AuthenticatedRequest, res: express.Response): Promise<void> {
  const user = req.authUser!;
  try {
    const body = (req.body ?? {}) as {
      resumeText?: string;
      jobDescription?: string;
      jobTitle?: string;
      roleTitle?: string;
      title?: string;
      companyName?: string;
      company?: string;
      resumeId?: number | null;
      savedJobId?: number | null;
    };

    const { resumeText, jobDescription, resumeId, savedJobId } = body;
    const jobTitleHint = String(body.jobTitle ?? body.roleTitle ?? body.title ?? '').trim();
    const companyHint = String(body.companyName ?? body.company ?? '').trim();

    let cleanResume = String(resumeText ?? '').trim();
    const cleanJd = String(jobDescription ?? '').trim();

    let verifiedResumeId: number | null = null;
    if (resumeId !== undefined && resumeId !== null && Number.isInteger(Number(resumeId)) && Number(resumeId) > 0) {
      const savedResume = db
        .prepare('SELECT id, extracted_text FROM resumes WHERE id = ? AND user_id = ?')
        .get(Number(resumeId), user.id) as { id: number; extracted_text?: string } | undefined;
      if (savedResume) {
        verifiedResumeId = savedResume.id;
        if (!cleanResume && savedResume.extracted_text) {
          cleanResume = savedResume.extracted_text.trim();
        }
      }
    }

    let verifiedSavedJobId: number | null = null;
    if (
      savedJobId !== undefined &&
      savedJobId !== null &&
      Number.isInteger(Number(savedJobId)) &&
      Number(savedJobId) > 0
    ) {
      const savedJob = db
        .prepare('SELECT id FROM saved_jobs WHERE id = ? AND user_id = ?')
        .get(Number(savedJobId), user.id) as { id: number } | undefined;
      if (savedJob) {
        verifiedSavedJobId = savedJob.id;
      }
    }

    if (!cleanResume) {
      res.status(400).json({
        error: 'Please paste your CV content or upload a CV file to run matching.',
        code: 'MISSING_RESUME',
      });
      return;
    }
    if (cleanJd.length > 2000) {
      res.status(400).json({
        error: `Job description must be between 0 and 2,000 characters (received ${cleanJd.length}).`,
        code: 'JD_TOO_LONG',
      });
      return;
    }

    const analysis = await analyzeResumeWithGemini({
      resumeText: cleanResume,
      jobDescription: cleanJd,
      jobTitleHint: jobTitleHint || undefined,
      companyHint: companyHint || undefined,
      preferences: user.promptPreferences,
    });

    const userRole = normalizeUserRole(user.email);
    const createdAtIso = new Date().toISOString();

    const insertScan = db
      .prepare(
        `INSERT INTO scans (
          user_id, user_role, resume_id, saved_job_id, candidate_name, job_title, company_name,
          resume_text, job_description, overall_score, keyword_score, experience_score,
          formatting_score, semantic_score, matched_keywords, missing_hard_skills,
          missing_soft_skills, section_feedback, bullet_rewrites, summary, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        user.id,
        userRole,
        verifiedResumeId,
        verifiedSavedJobId,
        analysis.candidateName,
        analysis.jobTitle,
        analysis.companyName,
        cleanResume,
        cleanJd,
        analysis.overallScore,
        analysis.keywordScore,
        analysis.experienceScore,
        analysis.formattingScore,
        analysis.semanticScore,
        JSON.stringify(analysis.matchedKeywords),
        JSON.stringify(analysis.missingHardSkills),
        JSON.stringify(analysis.missingSoftSkills),
        JSON.stringify(analysis.sectionFeedback),
        JSON.stringify(analysis.bulletRewrites),
        analysis.summary,
        createdAtIso
      );

    const scanRow = db.prepare('SELECT * FROM scans WHERE id = ?').get(insertScan.lastInsertRowid) as
      | Record<string, unknown>
      | undefined;

    if (!scanRow) {
      throw new Error('Failed to verify persisted scan record in SQLite.');
    }

    const updatedUserRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
    const savedScan = mapScanRow(scanRow);

    res.status(201).json({
      success: true,
      scanId: savedScan.id,
      scan: savedScan,
      user: mapUserRow(updatedUserRow),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ATS analysis failed';
    logServerError(req.originalUrl || '/api/analyze', msg, user.id);
    res.status(502).json({ error: msg, detail: 'Unable to complete and save ATS compatibility scan.' });
  }
}

app.post('/api/analyze', requireAuth, handleRunAtsScan);
app.post('/api/scan', requireAuth, handleRunAtsScan);

// AI Bullet Point Rewriter Studio
app.post('/api/rewrite-bullet', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  try {
    const { bulletText, jobDescription, tone } = req.body as {
      bulletText?: string;
      jobDescription?: string;
      tone?: 'executive' | 'technical' | 'leadership';
    };

    const cleanBullet = String(bulletText ?? '').trim();
    if (cleanBullet.length < 10) {
      res.status(400).json({ error: 'Enter a resume bullet point of at least 10 characters.' });
      return;
    }

    const selectedTone =
      tone === 'technical' || tone === 'leadership' || tone === 'executive'
        ? tone
        : user.promptPreferences.bulletTone;

    const variants = await rewriteBulletWithGemini({
      bulletText: cleanBullet,
      jobDescription: jobDescription?.trim(),
      tone: selectedTone,
    });

    res.json({ variants });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Bullet rewrite failed';
    logServerError('/api/rewrite-bullet', msg, user.id);
    res.status(502).json({ error: msg });
  }
});

// ---------------- SCANS & HISTORY REGISTER ----------------

app.get('/api/scans', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  try {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const minScore = Number(req.query.minScore ?? 0);
    const fromDate = String(req.query.from ?? '').trim();
    const toDate = String(req.query.to ?? '').trim();

    const clauses: string[] = ['user_id = ?'];
    const params: unknown[] = [user.id];

    if (!Number.isNaN(minScore) && minScore > 0) {
      clauses.push('overall_score >= ?');
      params.push(minScore);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      clauses.push('date(created_at) >= date(?)');
      params.push(fromDate);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      clauses.push('date(created_at) <= date(?)');
      params.push(toDate);
    }
    if (q) {
      clauses.push(
        '(lower(job_title) LIKE ? OR lower(company_name) LIKE ? OR lower(candidate_name) LIKE ? OR lower(summary) LIKE ?)'
      );
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }

    const rows = db
      .prepare(`SELECT * FROM scans WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, id DESC`)
      .all(...params) as Record<string, unknown>[];

    res.json({ scans: rows.map(mapScanRow) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load scans';
    logServerError('/api/scans', msg, user.id);
    res.status(500).json({ error: 'Unable to load scan history.', detail: msg });
  }
});

app.delete('/api/scans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM scans WHERE id = ? AND user_id = ?').run(id, req.authUser!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.post('/api/scans/:id/share', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM scans WHERE id = ? AND user_id = ?').get(id, req.authUser!.id) as
    | Record<string, unknown>
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }

  let token = row.share_token ? String(row.share_token) : '';
  if (!token) {
    token = crypto.randomBytes(10).toString('hex');
    db.prepare('UPDATE scans SET share_token = ? WHERE id = ?').run(token, id);
  }

  res.json({ shareToken: token });
});

app.get('/api/shared/:token', (req, res) => {
  const token = String(req.params.token ?? '').trim();
  if (!token) {
    res.status(400).json({ error: 'Missing share token.' });
    return;
  }
  const row = db.prepare('SELECT * FROM scans WHERE share_token = ?').get(token) as
    | Record<string, unknown>
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Shared analysis report not found or expired.' });
    return;
  }
  const scan = mapScanRow(row);
  res.json({
    scan: {
      ...scan,
      resumeText: '',
    },
  });
});

// ---------------- SAVED JOBS & APPLICATION TRACKING ----------------

app.get('/api/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT j.*, r.version_label as linked_resume_label
       FROM saved_jobs j
       LEFT JOIN resumes r ON r.id = j.linked_resume_id
       WHERE j.user_id = ?
       ORDER BY j.updated_at DESC`
    )
    .all(req.authUser!.id) as Record<string, unknown>[];

  res.json({ jobs: rows.map(mapJobRow) });
});

app.post('/api/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const title = String(req.body?.title ?? '').trim();
  const company = String(req.body?.company ?? '').trim();
  const location = String(req.body?.location ?? '').trim();
  const jobDescription = String(req.body?.jobDescription ?? '').trim();
  const status = String(req.body?.applicationStatus ?? 'saved');
  const linkedResumeId = req.body?.linkedResumeId ? Number(req.body.linkedResumeId) : null;
  const notes = String(req.body?.notes ?? '').trim();

  if (!title || !company || jobDescription.length > 2000) {
    res.status(400).json({
      error: 'Job title, company, and a job description between 0 and 2,000 characters are required.',
    });
    return;
  }

  const validStatuses = ['saved', 'applied', 'interviewing', 'offer', 'archived'];
  const safeStatus = validStatuses.includes(status) ? status : 'saved';

  const insert = db
    .prepare(
      `INSERT INTO saved_jobs (user_id, title, company, location, job_description, application_status, linked_resume_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(user.id, title, company, location, jobDescription, safeStatus, linkedResumeId, notes);

  const row = db
    .prepare(
      `SELECT j.*, r.version_label as linked_resume_label
       FROM saved_jobs j LEFT JOIN resumes r ON r.id = j.linked_resume_id
       WHERE j.id = ?`
    )
    .get(insert.lastInsertRowid) as Record<string, unknown>;

  res.status(201).json({ job: mapJobRow(row) });
});

app.patch('/api/jobs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM saved_jobs WHERE id = ? AND user_id = ?')
    .get(id, req.authUser!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Saved job not found.' });
    return;
  }

  const validStatuses = ['saved', 'applied', 'interviewing', 'offer', 'archived'];
  const nextStatus =
    req.body?.applicationStatus && validStatuses.includes(String(req.body.applicationStatus))
      ? String(req.body.applicationStatus)
      : String(existing.application_status);
  const nextResumeId =
    req.body?.linkedResumeId !== undefined
      ? req.body.linkedResumeId
        ? Number(req.body.linkedResumeId)
        : null
      : (existing.linked_resume_id as number | null);
  const nextNotes = req.body?.notes !== undefined ? String(req.body.notes) : String(existing.notes ?? '');

  db.prepare(
    `UPDATE saved_jobs
     SET application_status = ?, linked_resume_id = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(nextStatus, nextResumeId, nextNotes, id, req.authUser!.id);

  const updated = db
    .prepare(
      `SELECT j.*, r.version_label as linked_resume_label
       FROM saved_jobs j LEFT JOIN resumes r ON r.id = j.linked_resume_id
       WHERE j.id = ?`
    )
    .get(id) as Record<string, unknown>;

  res.json({ job: mapJobRow(updated) });
});

app.delete('/api/jobs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM saved_jobs WHERE id = ? AND user_id = ?').run(id, req.authUser!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Saved job not found.' });
    return;
  }
  res.json({ deleted: true });
});

// ---------------- REPORTS & ANALYTICS ----------------

app.get('/api/analytics', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const period = req.query.period === 'monthly' ? 'monthly' : 'weekly';

  const scanRows = db
    .prepare('SELECT * FROM scans WHERE user_id = ? ORDER BY created_at ASC')
    .all(user.id) as Record<string, unknown>[];
  const scans = scanRows.map(mapScanRow);

  const jobRows = db
    .prepare('SELECT * FROM saved_jobs WHERE user_id = ?')
    .all(user.id) as Record<string, unknown>[];
  const jobs = jobRows.map(mapJobRow);

  const totalScans = scans.length;
  const avgMatchScore =
    totalScans > 0 ? Math.round(scans.reduce((acc, s) => acc + s.overallScore, 0) / totalScans) : 0;

  const statusBreakdown: Record<ApplicationStatus, number> = {
    saved: 0,
    applied: 0,
    interviewing: 0,
    offer: 0,
    archived: 0,
  };
  for (const job of jobs) {
    statusBreakdown[job.applicationStatus] = (statusBreakdown[job.applicationStatus] ?? 0) + 1;
  }

  const applicationsTracked = jobs.filter(
    (j) => j.applicationStatus !== 'saved' && j.applicationStatus !== 'archived'
  ).length;

  const parseScanDate = (raw: string): Date => {
    const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? new Date(raw) : parsed;
  };

  const buildBuckets = (granularity: 'monthly' | 'weekly' | 'daily' | 'scan') => {
    const map = new Map<string, { scores: number[]; keywordScores: number[] }>();
    scans.forEach((scan, index) => {
      const d = parseScanDate(scan.createdAt);
      let key = '';
      if (granularity === 'monthly') {
        key = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      } else if (granularity === 'weekly') {
        const startOfWeek = new Date(d);
        startOfWeek.setDate(d.getDate() - d.getDay());
        key = startOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else if (granularity === 'daily') {
        key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else {
        const dayStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        key = `${dayStr} · #${index + 1}`;
      }
      const entry = map.get(key) ?? { scores: [], keywordScores: [] };
      entry.scores.push(scan.overallScore);
      entry.keywordScores.push(scan.keywordScore);
      map.set(key, entry);
    });
    return map;
  };

  let trendMap = buildBuckets(period);
  // If multiple scans collapse into a single bucket (e.g., all in one week/month),
  // progressively refine granularity so the trajectory graph renders a real curve.
  if (scans.length > 1 && trendMap.size <= 1) {
    if (period === 'monthly') {
      const weeklyMap = buildBuckets('weekly');
      if (weeklyMap.size > 1) {
        trendMap = weeklyMap;
      }
    }
    if (trendMap.size <= 1) {
      const dailyMap = buildBuckets('daily');
      if (dailyMap.size > 1) {
        trendMap = dailyMap;
      } else {
        trendMap = buildBuckets('scan');
      }
    }
  }

  const trend = Array.from(trendMap.entries()).map(([label, bucket]) => ({
    label,
    avgScore: Math.round(bucket.scores.reduce((a, b) => a + b, 0) / bucket.scores.length),
    keywordScore: Math.round(bucket.keywordScores.reduce((a, b) => a + b, 0) / bucket.keywordScores.length),
    scanCount: bucket.scores.length,
  }));

  const scoreDelta =
    scans.length >= 2 ? scans[scans.length - 1].overallScore - scans[0].overallScore : 0;

  let topRole = '—';
  if (scans.length > 0) {
    const best = [...scans].sort((a, b) => b.overallScore - a.overallScore)[0];
    topRole = best.jobTitle || '—';
  }

  const gapCounts = new Map<string, { skill: string; category: 'hard' | 'soft'; count: number }>();
  for (const scan of scans) {
    for (const item of scan.missingHardSkills ?? []) {
      const existing = gapCounts.get(item.skill) ?? {
        skill: item.skill,
        category: 'hard' as const,
        count: 0,
      };
      existing.count += 1;
      gapCounts.set(item.skill, existing);
    }
    for (const item of scan.missingSoftSkills ?? []) {
      const existing = gapCounts.get(item.skill) ?? {
        skill: item.skill,
        category: 'soft' as const,
        count: 0,
      };
      existing.count += 1;
      gapCounts.set(item.skill, existing);
    }
  }

  const totalGapMentions = Array.from(gapCounts.values()).reduce((sum, g) => sum + g.count, 0);

  const skillGaps: SkillGapCategoryStat[] = Array.from(gapCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((g) => ({
      ...g,
      share: totalGapMentions > 0 ? Math.round((g.count / totalGapMentions) * 100) : 0,
    }));

 const savedJobsCount = jobs.length;
  const firstGap = skillGaps[0] as unknown as Record<string, unknown> | undefined;
  const topMissingSkill = firstGap
    ? String(firstGap.label ?? firstGap.name ?? firstGap.keyword ?? firstGap.skill ?? '—')
    : '—';

  const overview: AnalyticsOverview = {
    period,
    totalScans,
    avgMatchScore,
    applicationsTracked,
    savedJobsCount,
    scoreDelta,
    topRole,
    topMissingSkill,
    statusBreakdown,
    trend,
    skillGaps,
  };

  res.json({ analytics: overview });
});
// ---------------- USER SETTINGS ----------------

app.patch('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : user.name;
  const title = req.body?.title !== undefined ? String(req.body.title).trim() : user.title;
  const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : user.phone;
  const location = req.body?.location !== undefined ? String(req.body.location).trim() : user.location;

  const promptPreferences = req.body?.promptPreferences
    ? { ...user.promptPreferences, ...req.body.promptPreferences }
    : user.promptPreferences;
  const notificationPreferences = req.body?.notificationPreferences
    ? { ...user.notificationPreferences, ...req.body.notificationPreferences }
    : user.notificationPreferences;

  db.prepare(
    `UPDATE users
     SET name = ?, title = ?, phone = ?, location = ?, prompt_preferences = ?, notification_preferences = ?
     WHERE id = ?`
  ).run(
    name || user.name,
    title,
    phone,
    location,
    JSON.stringify(promptPreferences),
    JSON.stringify(notificationPreferences),
    user.id
  );

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  res.json({ user: mapUserRow(updatedRow) });
});

// ---------------- API FALLBACK & ERROR HANDLING ----------------

app.use('/api', (req, res) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
});

app.use(
  (
    err: unknown,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Uploaded file exceeds the 5 MB size limit.'
          : `File upload error: ${err.message}`;
      res.status(400).json({ error: msg, code: err.code });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'INVALID_JSON',
      });
      return;
    }

    const msg = err instanceof Error ? err.message : 'Unexpected server error.';
    logServerError(req.originalUrl || '/api', msg);
    res.status(500).json({
      error: msg || 'Unexpected internal server error.',
      code: 'INTERNAL_SERVER_ERROR',
    });
  }
);

// ---------------- SERVER START ----------------

const PORT = Number(process.env.PORT) || 3001;

if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }
}

app.listen(PORT, () => {
  console.log(`SMART ATS backend listening on http://localhost:${PORT}`);
});