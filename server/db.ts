import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import type {
  ApplicationStatus,
  BackupEntry,
  NotificationPreferences,
  PromptPreferences,
  ResumeVersion,
  SavedJob,
  ScanRecord,
  UserProfile,
  UserRole,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'smart_ats.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export const ADMIN_EMAIL = 'haleemasohail141@gmail.com';
export const ADMIN_PASSWORD = 'besuperior141';

export function isAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function normalizeUserRole(email: string): UserRole {
  return isAdminEmail(email) ? 'admin' : 'user';
}

const DEFAULT_PROMPT_PREFS: PromptPreferences = {
  strictness: 'balanced',
  industryFocus: 'Software & Cloud Engineering',
  bulletTone: 'executive',
  customInstructions: '',
};

const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  scanCompletions: true,
  weeklyDigest: false,
};

function migrateUsersRoleConstraint(): void {
  const tableInfo = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;

  if (!tableInfo?.sql) return;

  const needsMigration =
    !tableInfo.sql.includes("'user'") ||
    !tableInfo.sql.includes("'admin'") ||
    tableInfo.sql.includes("'job_seeker'") ||
    tableInfo.sql.includes("'recruiter'");

  if (!needsMigration) return;

  db.pragma('foreign_keys = OFF');
  try {
    db.exec(`
      BEGIN TRANSACTION;

      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        avatar_url TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
        plan_expires_at TEXT,
        free_scans_used INTEGER NOT NULL DEFAULT 0,
        prompt_preferences TEXT NOT NULL DEFAULT '{}',
        notification_preferences TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      INSERT INTO users_new (
        id, email, password_hash, name, title, phone, location, avatar_url,
        role, plan, plan_expires_at, free_scans_used, prompt_preferences, notification_preferences, created_at
      )
      SELECT
        id, lower(trim(email)), password_hash, name, title, phone, location, avatar_url,
        CASE WHEN lower(trim(email)) = '${ADMIN_EMAIL}' THEN 'admin' ELSE 'user' END,
        plan, plan_expires_at, free_scans_used, prompt_preferences, notification_preferences, created_at
      FROM users;

      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;

      COMMIT;
    `);
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback error
    }
    throw err;
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
      plan_expires_at TEXT,
      free_scans_used INTEGER NOT NULL DEFAULT 0,
      prompt_preferences TEXT NOT NULL DEFAULT '{}',
      notification_preferences TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      original_mime TEXT NOT NULL,
      stored_path TEXT NOT NULL DEFAULT '',
      extracted_text TEXT NOT NULL,
      version_label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      job_description TEXT NOT NULL,
      application_status TEXT NOT NULL DEFAULT 'saved' CHECK (application_status IN ('saved', 'applied', 'interviewing', 'offer', 'archived')),
      linked_resume_id INTEGER REFERENCES resumes(id) ON DELETE SET NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resume_id INTEGER REFERENCES resumes(id) ON DELETE SET NULL,
      saved_job_id INTEGER REFERENCES saved_jobs(id) ON DELETE SET NULL,
      candidate_name TEXT NOT NULL DEFAULT '',
      job_title TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      resume_text TEXT NOT NULL,
      job_description TEXT NOT NULL,
      overall_score INTEGER NOT NULL,
      keyword_score INTEGER NOT NULL,
      experience_score INTEGER NOT NULL,
      formatting_score INTEGER NOT NULL,
      semantic_score INTEGER NOT NULL,
      matched_keywords TEXT NOT NULL DEFAULT '[]',
      missing_hard_skills TEXT NOT NULL DEFAULT '[]',
      missing_soft_skills TEXT NOT NULL DEFAULT '[]',
      section_feedback TEXT NOT NULL DEFAULT '[]',
      bullet_rewrites TEXT NOT NULL DEFAULT '[]',
      summary TEXT NOT NULL DEFAULT '',
      share_token TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS error_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      route TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  migrateUsersRoleConstraint();
  migrateScansTable();
  seedInitialData();
}

function migrateScansTable(): void {
  const cols = db.prepare('PRAGMA table_info(scans)').all() as { name: string }[];
  const hasUserRole = cols.some((c) => c.name === 'user_role');
  if (!hasUserRole) {
    db.exec("ALTER TABLE scans ADD COLUMN user_role TEXT NOT NULL DEFAULT 'user'");
  }
  db.prepare(
    `UPDATE scans
     SET user_role = COALESCE(
       (SELECT CASE WHEN lower(trim(u.email)) = ? THEN 'admin' ELSE 'user' END FROM users u WHERE u.id = scans.user_id),
       'user'
     )`
  ).run(ADMIN_EMAIL);
}

function ensureAdminAccount(): number {
  // Normalize any non-admin email back to 'user' so no other account can hold 'admin'
  db.prepare(
    `UPDATE users
     SET role = 'user'
     WHERE lower(trim(email)) != ? AND role != 'user'`
  ).run(ADMIN_EMAIL);

  const existingAdmin = db
    .prepare('SELECT id, password_hash FROM users WHERE lower(trim(email)) = ?')
    .get(ADMIN_EMAIL) as { id: number; password_hash: string } | undefined;

  const hasExpectedPassword =
    existingAdmin?.password_hash && bcrypt.compareSync(ADMIN_PASSWORD, existingAdmin.password_hash);
  const nextHash = hasExpectedPassword
    ? existingAdmin.password_hash
    : bcrypt.hashSync(ADMIN_PASSWORD, 10);

  if (existingAdmin) {
    db.prepare(
      `UPDATE users
       SET email = ?,
           name = 'Haleema Sohail',
           title = 'Platform Administrator',
           password_hash = ?,
           role = 'admin',
           avatar_url = ''
       WHERE id = ?`
    ).run(ADMIN_EMAIL, nextHash, existingAdmin.id);
    return existingAdmin.id;
  }

  const inserted = db
    .prepare(
      `INSERT INTO users (
        email, password_hash, name, title, phone, location, avatar_url,
        role, plan, plan_expires_at, free_scans_used, prompt_preferences, notification_preferences
      ) VALUES (?, ?, ?, ?, '', '', '', 'admin', 'free', NULL, 0, ?, ?)`
    )
    .run(
      ADMIN_EMAIL,
      nextHash,
      'Haleema Sohail',
      'Platform Administrator',
      JSON.stringify(DEFAULT_PROMPT_PREFS),
      JSON.stringify(DEFAULT_NOTIFICATION_PREFS)
    );

  return Number(inserted.lastInsertRowid);
}

function seedInitialData(): void {
  const adminId = ensureAdminAccount();

  const existingResumes = (
    db.prepare('SELECT COUNT(*) as cnt FROM resumes WHERE user_id = ?').get(adminId) as {
      cnt: number;
    }
  ).cnt;
  if (existingResumes > 0) {
    ensureHaleemaProfile();
    return;
  }

  const insertResume = db.prepare(`
    INSERT INTO resumes (user_id, file_name, original_mime, stored_path, extracted_text, version_label, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleResumeText = `HALEEMA SOHAIL
Full-Stack Software Engineer · ${ADMIN_EMAIL}

SUMMARY
Full-stack engineer with experience designing TypeScript, React, Node.js, and PostgreSQL web applications.

EXPERIENCE
Software Engineer, Northstar Cloud (2023–Present)
- Built React and Node.js customer telemetry portal serving 45,000 monthly active users.
- Reduced API p95 latency from 620ms to 190ms using Redis caching and SQL query optimization.
- Collaborated with product managers to ship role-based access control and SSO workflows.

Associate Engineer, LatticeWorks (2021–2023)
- Developed TypeScript microservices on AWS ECS with Docker and GitHub Actions CI/CD.
- Maintained automated integration test suite achieving 84% code coverage.

SKILLS
TypeScript, React, Next.js, Node.js, Express, PostgreSQL, Redis, Docker, AWS, Tailwind CSS, GraphQL`;

  const resume1 = Number(
    insertResume.run(
      adminId,
      'Haleema_Sohail_Resume_v3.pdf',
      'application/pdf',
      '',
      sampleResumeText,
      'v3 · Cloud & Platform Focus',
      new Date(Date.now() - 18 * 86400000).toISOString()
    ).lastInsertRowid
  );

  const resume2 = Number(
    insertResume.run(
      adminId,
      'Haleema_Sohail_Frontend.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '',
      sampleResumeText.replace('Full-Stack Software Engineer', 'Senior Frontend & UI Systems Engineer'),
      'v4 · Frontend Architecture',
      new Date(Date.now() - 6 * 86400000).toISOString()
    ).lastInsertRowid
  );

  const insertJob = db.prepare(`
    INSERT INTO saved_jobs (user_id, title, company, location, job_description, application_status, linked_resume_id, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const jd1 = `Senior Full-Stack Engineer at Meridian Labs
We are seeking a Senior Full-Stack Engineer experienced in React, TypeScript, Node.js, Kubernetes, Terraform, and distributed PostgreSQL systems. You will lead technical architecture, mentor engineers, establish observability with OpenTelemetry, and drive low-latency SaaS features.`;

  const jd2 = `Senior Frontend Engineer at Kestrel AI
Join our product engineering team building high-density AI analytics workspaces in React 19, TypeScript, Tailwind CSS, and WebSockets. Experience with performance profiling, accessibility (WCAG AA), and design systems required.`;

  const jd3 = `Platform Engineering Lead at HarborGrid
Looking for an engineering leader proficient in Go or Node.js, AWS, Kubernetes, Kafka event streaming, and SOC2 security controls.`;

  const job1 = Number(
    insertJob.run(
      adminId,
      'Senior Full-Stack Engineer',
      'Meridian Labs',
      'Remote',
      jd1,
      'interviewing',
      resume1,
      'Technical screen scheduled for Thursday morning. Focus on Kubernetes & OpenTelemetry prep.',
      new Date(Date.now() - 14 * 86400000).toISOString(),
      new Date(Date.now() - 2 * 86400000).toISOString()
    ).lastInsertRowid
  );

  const job2 = Number(
    insertJob.run(
      adminId,
      'Senior Frontend Engineer',
      'Kestrel AI',
      'Remote',
      jd2,
      'applied',
      resume2,
      'Tailored v4 resume submitted.',
      new Date(Date.now() - 5 * 86400000).toISOString(),
      new Date(Date.now() - 1 * 86400000).toISOString()
    ).lastInsertRowid
  );

  insertJob.run(
    adminId,
    'Platform Engineering Lead',
    'HarborGrid',
    'Hybrid',
    jd3,
    'saved',
    resume1,
    'Need to add Kafka and SOC2 compliance bullets before applying.',
    new Date(Date.now() - 2 * 86400000).toISOString(),
    new Date(Date.now() - 2 * 86400000).toISOString()
  );

  const insertScan = db.prepare(`
    INSERT INTO scans (
      user_id, resume_id, saved_job_id, candidate_name, job_title, company_name,
      resume_text, job_description, overall_score, keyword_score, experience_score,
      formatting_score, semantic_score, matched_keywords, missing_hard_skills,
      missing_soft_skills, section_feedback, bullet_rewrites, summary, share_token, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertScan.run(
    adminId,
    resume1,
    job1,
    'Haleema Sohail',
    'Platform Engineer',
    'CloudScale Systems',
    sampleResumeText,
    jd3,
    68,
    64,
    72,
    82,
    66,
    JSON.stringify([
      { keyword: 'Node.js', category: 'hard', context: 'Production backend services' },
      { keyword: 'AWS', category: 'hard', context: 'ECS container deployments' },
      { keyword: 'Docker', category: 'hard', context: 'CI/CD containerization' },
    ]),
    JSON.stringify([
      { skill: 'Kubernetes', importance: 'critical', suggestion: 'Highlight container orchestration or cluster scaling experience.' },
      { skill: 'Apache Kafka', importance: 'critical', suggestion: 'Mention event-driven pipelines or message broker throughput.' },
      { skill: 'SOC2 Compliance', importance: 'recommended', suggestion: 'Reference RBAC and security audit readiness.' },
    ]),
    JSON.stringify([
      { skill: 'Cross-Team Incident Leadership', importance: 'recommended', suggestion: 'Quantify on-call or reliability mentoring outcomes.' },
    ]),
    JSON.stringify([
      { section: 'Summary', status: 'needs_work', feedback: 'Add explicit infrastructure scale and distributed systems keywords.' },
      { section: 'Experience', status: 'strong', feedback: 'Clear latency reduction metrics (620ms to 190ms).' },
    ]),
    JSON.stringify([
      {
        original: 'Collaborated with product managers to ship role-based access control and SSO workflows.',
        improved: 'Architected enterprise RBAC and SAML SSO workflows aligned with SOC2 controls, accelerating security sign-off across 18 enterprise accounts.',
        impactReason: 'Connects security implementation directly to enterprise compliance and velocity.',
        keywordsAdded: ['SOC2', 'SAML SSO', 'RBAC'],
      },
    ]),
    'Solid backend foundation with TypeScript and AWS, but missing explicit Kubernetes and Kafka streaming keywords required for platform lead roles.',
    'demo-share-haleema-1',
    new Date(Date.now() - 21 * 86400000).toISOString()
  );

  insertScan.run(
    adminId,
    resume1,
    job1,
    'Haleema Sohail',
    'Senior Full-Stack Engineer',
    'Meridian Labs',
    sampleResumeText,
    jd1,
    79,
    76,
    84,
    88,
    80,
    JSON.stringify([
      { keyword: 'TypeScript', category: 'hard', context: 'Primary application language' },
      { keyword: 'React', category: 'hard', context: 'Customer telemetry portal' },
      { keyword: 'PostgreSQL', category: 'hard', context: 'SQL query optimization' },
      { keyword: 'Node.js', category: 'hard', context: 'Microservices runtime' },
    ]),
    JSON.stringify([
      { skill: 'Terraform', importance: 'critical', suggestion: 'Document infrastructure-as-code provisioning experience.' },
      { skill: 'OpenTelemetry', importance: 'recommended', suggestion: 'Tie latency monitoring work to distributed tracing standards.' },
    ]),
    JSON.stringify([
      { skill: 'Technical Mentorship', importance: 'critical', suggestion: 'Explicitly state engineering mentorship and architecture reviews led.' },
    ]),
    JSON.stringify([
      { section: 'Experience', status: 'strong', feedback: 'Strong telemetry and performance metrics.' },
      { section: 'Skills', status: 'needs_work', feedback: 'Group DevOps & Observability tools separately for ATS clarity.' },
    ]),
    JSON.stringify([
      {
        original: 'Maintained automated integration test suite achieving 84% code coverage.',
        improved: 'Standardized end-to-end integration testing and CI quality gates across 12 services, lifting coverage to 84% and cutting production regressions by 38%.',
        impactReason: 'Transforms a maintenance duty into measurable engineering reliability impact.',
        keywordsAdded: ['CI quality gates', 'end-to-end integration'],
      },
    ]),
    'Strong alignment with Meridian Labs full-stack core. Adding Terraform and formal engineering mentorship examples will push compatibility above 90%.',
    null,
    new Date(Date.now() - 10 * 86400000).toISOString()
  );

  insertScan.run(
    adminId,
    resume2,
    job2,
    'Haleema Sohail',
    'Senior Frontend Engineer',
    'Kestrel AI',
    sampleResumeText,
    jd2,
    89,
    88,
    90,
    92,
    87,
    JSON.stringify([
      { keyword: 'React', category: 'hard', context: 'Enterprise portal UI' },
      { keyword: 'TypeScript', category: 'hard', context: 'End-to-end type safety' },
      { keyword: 'Tailwind CSS', category: 'hard', context: 'Component styling system' },
      { keyword: 'Performance Profiling', category: 'domain', context: 'Latency reduction' },
    ]),
    JSON.stringify([
      { skill: 'WebSockets', importance: 'recommended', suggestion: 'Mention real-time streaming or live state synchronization if applicable.' },
      { skill: 'WCAG AA Accessibility', importance: 'recommended', suggestion: 'Include keyboard navigation and contrast compliance audits.' },
    ]),
    JSON.stringify([
      { skill: 'Design System Governance', importance: 'recommended', suggestion: 'Highlight cross-squad UI component adoption.' },
    ]),
    JSON.stringify([
      { section: 'Summary', status: 'strong', feedback: 'Tailored directly to Frontend Systems leadership.' },
      { section: 'Experience', status: 'strong', feedback: 'Quantified user scale and performance improvements.' },
    ]),
    JSON.stringify([
      {
        original: 'Built React and Node.js customer telemetry portal serving 45,000 monthly active users.',
        improved: 'Architected a high-density React and TypeScript telemetry workspace serving 45,000+ MAU, cutting bundle weight by 31% and achieving sub-100ms chart interactions.',
        impactReason: 'Directly speaks to Senior Frontend priorities around rendering performance and scale.',
        keywordsAdded: ['high-density', 'bundle weight', 'TypeScript'],
      },
    ]),
    'Excellent match for Kestrel AI. Your frontend scale and latency metrics align closely with their Senior Frontend expectations.',
    'demo-share-kestrel',
    new Date(Date.now() - 2 * 86400000).toISOString()
  );

  ensureHaleemaProfile();
  createDatabaseBackup('initial-seed');
}

function ensureHaleemaProfile(): void {
  ensureAdminAccount();
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  const promptPrefs = {
    ...DEFAULT_PROMPT_PREFS,
    ...safeJsonParse<Partial<PromptPreferences>>(row.prompt_preferences as string, {}),
  };
  const notifPrefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...safeJsonParse<Partial<NotificationPreferences>>(row.notification_preferences as string, {}),
  };
  const email = String(row.email ?? '').trim().toLowerCase();
  return {
    id: Number(row.id),
    email,
    name: String(row.name),
    title: String(row.title ?? ''),
    phone: String(row.phone ?? ''),
    location: String(row.location ?? ''),
    avatarUrl: String(row.avatar_url ?? ''),
    role: normalizeUserRole(email),
    promptPreferences: promptPrefs,
    notificationPreferences: notifPrefs,
    createdAt: String(row.created_at),
  };
}

export function normalizeIsoTimestamp(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return new Date().toISOString();
  if (str.includes('T')) return str;
  const iso = `${str.replace(' ', 'T')}Z`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? str : parsed.toISOString();
}

export function mapScanRow(row: Record<string, unknown>): ScanRecord {
  const rawRole = String(row.userRole ?? row.user_role ?? 'user');
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    userRole: rawRole === 'admin' ? 'admin' : 'user',
    resumeId: row.resume_id ? Number(row.resume_id) : null,
    savedJobId: row.saved_job_id ? Number(row.saved_job_id) : null,
    candidateName: String(row.candidate_name ?? ''),
    jobTitle: String(row.job_title),
    companyName: String(row.company_name ?? ''),
    resumeText: String(row.resume_text),
    jobDescription: String(row.job_description),
    overallScore: Number(row.overall_score),
    keywordScore: Number(row.keyword_score),
    experienceScore: Number(row.experience_score),
    formattingScore: Number(row.formatting_score),
    semanticScore: Number(row.semantic_score),
    matchedKeywords: safeJsonParse(row.matched_keywords as string, []),
    missingHardSkills: safeJsonParse(row.missing_hard_skills as string, []),
    missingSoftSkills: safeJsonParse(row.missing_soft_skills as string, []),
    sectionFeedback: safeJsonParse(row.section_feedback as string, []),
    bulletRewrites: safeJsonParse(row.bullet_rewrites as string, []),
    summary: String(row.summary ?? ''),
    shareToken: row.share_token ? String(row.share_token) : null,
    createdAt: normalizeIsoTimestamp(row.created_at),
  };
}

export function mapResumeRow(row: Record<string, unknown>): ResumeVersion {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    fileName: String(row.file_name),
    originalMime: String(row.original_mime),
    versionLabel: String(row.version_label),
    extractedText: String(row.extracted_text),
    createdAt: String(row.created_at),
  };
}

export function mapJobRow(row: Record<string, unknown>): SavedJob {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    title: String(row.title),
    company: String(row.company),
    location: String(row.location ?? ''),
    jobDescription: String(row.job_description),
    applicationStatus: row.application_status as ApplicationStatus,
    linkedResumeId: row.linked_resume_id ? Number(row.linked_resume_id) : null,
    linkedResumeLabel: row.linked_resume_label ? String(row.linked_resume_label) : null,
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function enforcePlanExpiration(userRow: Record<string, unknown>): {
  row: Record<string, unknown>;
  autoDowngraded: boolean;
} {
  if (userRow.plan === 'premium' && userRow.plan_expires_at) {
    const expiresAtMs = new Date(String(userRow.plan_expires_at)).getTime();
    if (!Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now()) {
      db.prepare(`UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = ?`).run(userRow.id);
      const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id) as Record<string, unknown>;
      return { row: refreshed, autoDowngraded: true };
    }
  }
  return { row: userRow, autoDowngraded: false };
}

export function logServerError(route: string, message: string, userId?: number): void {
  try {
    db.prepare('INSERT INTO error_logs (user_id, route, message) VALUES (?, ?, ?)').run(
      userId ?? null,
      route,
      message.slice(0, 500)
    );
  } catch {
    // Ignore secondary logging error
  }
}

export async function createDatabaseBackup(label = 'manual'): Promise<BackupEntry> {
  const safeLabel = label.replace(/[^a-z0-9-_]/gi, '').slice(0, 24) || 'backup';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `smart_ats_${safeLabel}_${stamp}.db`;
  const targetPath = path.resolve(BACKUPS_DIR, filename);

  if (!targetPath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Invalid backup path');
  }

  await db.backup(targetPath);
  const stats = fs.statSync(targetPath);

  // Prune old backups beyond latest 8
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((f) => ({
      name: f,
      mtime: fs.statSync(path.resolve(BACKUPS_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  for (const old of files.slice(8)) {
    try {
      fs.unlinkSync(path.resolve(BACKUPS_DIR, old.name));
    } catch {
      // Ignore cleanup errors
    }
  }

  return {
    filename,
    sizeBytes: stats.size,
    createdAt: new Date(stats.mtimeMs).toISOString(),
  };
}

export function listDatabaseBackups(): BackupEntry[] {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  return fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const st = fs.statSync(path.resolve(BACKUPS_DIR, f));
      return {
        filename: f,
        sizeBytes: st.size,
        createdAt: new Date(st.mtimeMs).toISOString(),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}