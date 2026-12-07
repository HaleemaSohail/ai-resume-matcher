export type UserRole = 'user' | 'admin';
export type ApplicationStatus = 'saved' | 'applied' | 'interviewing' | 'offer' | 'archived';

export interface PromptPreferences {
  strictness: 'balanced' | 'strict' | 'lenient';
  industryFocus: string;
  bulletTone: 'executive' | 'technical' | 'leadership';
  customInstructions: string;
}

export interface NotificationPreferences {
  scanCompletions: boolean;
  weeklyDigest: boolean;
}

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  title: string;
  phone: string;
  location: string;
  avatarUrl: string;
  role: UserRole;
  promptPreferences: PromptPreferences;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
}

export interface MatchedKeyword {
  keyword: string;
  category: 'hard' | 'soft' | 'domain';
  context: string;
}

export interface MissingSkill {
  skill: string;
  importance: 'critical' | 'recommended';
  suggestion: string;
}

export interface SectionFeedbackItem {
  section: string;
  status: 'strong' | 'needs_work' | 'missing';
  feedback: string;
}

export interface BulletRewriteItem {
  original: string;
  improved: string;
  impactReason: string;
  keywordsAdded: string[];
}

export interface ScanRecord {
  id: number;
  userId: number;
  userRole?: UserRole;
  resumeId: number | null;
  savedJobId: number | null;
  candidateName: string;
  jobTitle: string;
  companyName: string;
  resumeText: string;
  jobDescription: string;
  overallScore: number;
  keywordScore: number;
  experienceScore: number;
  formattingScore: number;
  semanticScore: number;
  matchedKeywords: MatchedKeyword[];
  missingHardSkills: MissingSkill[];
  missingSoftSkills: MissingSkill[];
  sectionFeedback: SectionFeedbackItem[];
  bulletRewrites: BulletRewriteItem[];
  summary: string;
  shareToken: string | null;
  createdAt: string;
}

export interface ResumeVersion {
  id: number;
  userId: number;
  fileName: string;
  originalMime: string;
  versionLabel: string;
  extractedText: string;
  createdAt: string;
}

export interface SavedJob {
  id: number;
  userId: number;
  title: string;
  company: string;
  location: string;
  jobDescription: string;
  applicationStatus: ApplicationStatus;
  linkedResumeId: number | null;
  linkedResumeLabel?: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsTrendPoint {
  label: string;
  avgScore: number;
  scanCount: number;
  keywordScore: number;
}

export interface SkillGapCategoryStat {
  category: string;
  count: number;
  share: number;
}

export interface AnalyticsOverview {
  period: 'weekly' | 'monthly';
  totalScans: number;
  avgMatchScore: number;
  applicationsTracked: number;
  savedJobsCount: number;
  scoreDelta: number;
  topRole: string;
  topMissingSkill: string;
  trend: AnalyticsTrendPoint[];
  skillGaps: SkillGapCategoryStat[];
  statusBreakdown: Record<ApplicationStatus, number>;
}

export interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface BulletVariant {
  style: string;
  rewritten: string;
  rationale: string;
  keywordsIntegrated: string[];
}
