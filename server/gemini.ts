import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BulletVariant,
  MatchedKeyword,
  MissingSkill,
  PromptPreferences,
  SectionFeedbackItem,
} from '../src/types.ts';

function hasValidGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey.trim() !== '' && apiKey !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY!;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractReadableErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown AI error');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Not a JSON string
  }
  return raw;
}

function isTransientError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('timeout') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  );
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  buildParams: (model: string, useThinkingLow: boolean) => Parameters<typeof ai.models.generateContent>[0]
) {
  const attempts: { model: string; useThinkingLow: boolean; delayMs: number }[] = [
    { model: 'gemini-4-hydrogen', useThinkingLow: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useThinkingLow: true, delayMs: 700 },
    { model: 'gemini-3.1-flash-lite', useThinkingLow: false, delayMs: 400 },
    { model: 'gemini-3.1-flash-lite', useThinkingLow: false, delayMs: 1000 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      return await ai.models.generateContent(buildParams(attempt.model, attempt.useThinkingLow));
    } catch (err) {
      lastError = err;
      const msg = extractReadableErrorMessage(err);
      if (!isTransientError(msg)) {
        throw new Error(msg);
      }
    }
  }

  throw new Error(extractReadableErrorMessage(lastError));
}

function cleanJsonResponse(rawText: string): string {
  return rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

export interface GeminiAtsResult {
  overallScore: number;
  keywordScore: number;
  experienceScore: number;
  formattingScore: number;
  semanticScore: number;
  candidateName: string;
  jobTitle: string;
  companyName: string;
  matchedKeywords: MatchedKeyword[];
  missingHardSkills: MissingSkill[];
  missingSoftSkills: MissingSkill[];
  sectionFeedback: SectionFeedbackItem[];
  bulletRewrites: {
    original: string;
    improved: string;
    impactReason: string;
    keywordsAdded: string[];
  }[];
  summary: string;
}

// ============================================================================
// OFFLINE ATS FALLBACK ENGINE (Runs when GEMINI_API_KEY is missing or fails)
// ============================================================================
function runOfflineAtsAnalysis(params: {
  resumeText: string;
  jobDescription: string;
  jobTitleHint?: string;
  companyHint?: string;
  preferences: PromptPreferences;
}): GeminiAtsResult {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will',
    'your', 'are', 'you', 'can', 'all', 'not', 'our', 'work', 'experience',
    'years', 'role', 'team', 'skills', 'required', 'preferred', 'using',
    'ability', 'strong', 'knowledge', 'understanding', 'working', 'job',
    'description', 'must', 'plus', 'etc', 'including', 'related', 'field',
  ]);

  const softSkillDictionary = new Set([
    'communication', 'leadership', 'teamwork', 'collaboration', 'agile',
    'scrum', 'problem-solving', 'mentorship', 'stakeholder', 'ownership',
    'adaptability', 'time-management', 'critical', 'analytical', 'presentation',
  ]);

  const tokenize = (text: string): string[] => {
    const tokens = text
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));
    return [...new Set(tokens)];
  };

  const jdKeywords = tokenize(params.jobDescription);
  const resumeLower = params.resumeText.toLowerCase();
  const resumeLines = params.resumeText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const matched: MatchedKeyword[] = [];
  const missingHard: MissingSkill[] = [];
  const missingSoft: MissingSkill[] = [];

  for (const kw of jdKeywords) {
    if (resumeLower.includes(kw)) {
      const matchingLine = resumeLines.find((line) => line.toLowerCase().includes(kw)) || 'Found in resume text';
      matched.push({
        keyword: kw,
        category: softSkillDictionary.has(kw) ? 'soft' : 'hard',
        context: matchingLine.slice(0, 90),
      });
    } else if (softSkillDictionary.has(kw)) {
      if (missingSoft.length < 6) {
        missingSoft.push({
          skill: kw,
          importance: 'recommended',
          suggestion: `Demonstrate "${kw}" through concrete project or cross-functional examples.`,
        });
      }
    } else if (missingHard.length < 10) {
      missingHard.push({
        skill: kw,
        importance: missingHard.length < 5 ? 'critical' : 'recommended',
        suggestion: `Include "${kw}" in your Skills section and show hands-on usage in a project bullet.`,
      });
    }
  }

  // Strictness multiplier
  const strictnessAdjust =
    params.preferences.strictness === 'strict' ? -6 : params.preferences.strictness === 'lenient' ? 6 : 0;

  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  const rawKeywordRatio = jdKeywords.length > 0 ? (matched.length / jdKeywords.length) * 100 : 60;
  const keywordScore = clamp(rawKeywordRatio * 1.15 + strictnessAdjust);

  const hasExperience = /(experience|employment|work history|internship)/i.test(params.resumeText);
  const hasEducation = /(education|university|college|degree|bachelor|master|bscs|ics)/i.test(params.resumeText);
  const hasSkills = /(skills|technologies|technical skills|tools|frameworks)/i.test(params.resumeText);
  const hasProjects = /(projects|portfolio|github|built|developed)/i.test(params.resumeText);
  const hasMetrics = /\d+%|\d+\+|\$\d+/i.test(params.resumeText);

  const formattingScore = clamp(
    40 +
      (hasExperience ? 15 : 0) +
      (hasEducation ? 15 : 0) +
      (hasSkills ? 15 : 0) +
      (hasProjects ? 15 : 0)
  );

  const experienceScore = clamp(
    45 + (hasExperience ? 20 : 0) + (hasProjects ? 15 : 0) + (hasMetrics ? 15 : 0) + strictnessAdjust
  );

  const semanticScore = clamp(Math.round((keywordScore * 0.6 + experienceScore * 0.4)));
  const overallScore = clamp(
    Math.round(keywordScore * 0.4 + experienceScore * 0.25 + formattingScore * 0.2 + semanticScore * 0.15)
  );

  const candidateName =
    resumeLines[0] && resumeLines[0].length < 45 && !resumeLines[0].includes('@')
      ? resumeLines[0]
      : 'Candidate';

  const sectionFeedback: SectionFeedbackItem[] = [
    {
      section: 'Skills & Keywords',
      status: keywordScore >= 70 ? 'strong' : 'needs_work',
      feedback:
        keywordScore >= 70
          ? 'Strong alignment with target job keywords.'
          : `Add missing high-priority keywords (${missingHard.slice(0, 3).map((s) => s.skill).join(', ') || 'domain tools'}) to pass automated keyword filters.`,
    },
    {
      section: 'Experience & Impact',
      status: hasExperience && hasMetrics ? 'strong' : hasExperience ? 'needs_work' : 'missing',
      feedback: hasMetrics
        ? 'Quantified metrics detected in your experience/projects.'
        : 'Add measurable outcomes (percentages, load time reductions, user counts) to strengthen impact.',
    },
    {
      section: 'Projects & Portfolio',
      status: hasProjects ? 'strong' : 'needs_work',
      feedback: hasProjects
        ? 'Project section is present and parsable by ATS.'
        : 'Include a dedicated Projects section highlighting tech stack and live/GitHub links.',
    },
    {
      section: 'Education',
      status: hasEducation ? 'strong' : 'missing',
      feedback: hasEducation
        ? 'Education credentials clearly detected.'
        : 'Add an Education section with degree title, institution, and graduation year.',
    },
  ];

  // Pick up to 3 candidate bullet lines to improve locally
  const candidateBullets = resumeLines
    .filter((line) => /^[-•*]\s+/.test(line) && line.length > 25)
    .slice(0, 3);

  const topMissing = missingHard.slice(0, 2).map((m) => m.skill);
  const bulletRewrites = candidateBullets.map((rawLine) => {
    const cleanOriginal = rawLine.replace(/^[-•*]\s+/, '');
    const addedTag = topMissing.length > 0 ? ` leveraging ${topMissing.join(' and ')}` : '';
    return {
      original: cleanOriginal,
      improved: `Engineered and delivered ${cleanOriginal.charAt(0).toLowerCase() + cleanOriginal.slice(1).replace(/\.$/, '')}${addedTag}, improving workflow efficiency by [X%].`,
      impactReason: 'Starts with a strong action verb, integrates target keywords, and adds a quantified impact placeholder.',
      keywordsAdded: topMissing,
    };
  });

  const inferJobMeta = (jd: string): { title: string; company: string } => {
    const clean = jd.trim();
    if (!clean) return { title: 'Target Role', company: '' };

    const hiringMatch = clean.match(
      /(?:hiring|seeking|looking for)\s+(?:an?|the)\s+([A-Z][A-Za-z0-9/&+\- ]{3,50}?)(?:\s+(?:at|to|who|with|in|for)\b|[.,\n])/
    );
    const titleAtMatch = clean.match(
      /^([A-Z][A-Za-z0-9/&+\- ]{3,50}?)\s+at\s+([A-Z][A-Za-z0-9.&\- ]{2,40})(?:\n|$)/m
    );
    const companySeekingMatch = clean.match(
      /^([A-Z][A-Za-z0-9.&\- ]{2,40})\s+(?:is seeking|builds|is hiring)\b/m
    );

    const inferredTitle =
      titleAtMatch?.[1]?.trim() ||
      hiringMatch?.[1]?.trim() ||
      'Target Role';
    const inferredCompany =
      titleAtMatch?.[2]?.trim() ||
      companySeekingMatch?.[1]?.trim() ||
      '';
    return { title: inferredTitle, company: inferredCompany };
  };

  const inferred = inferJobMeta(params.jobDescription);

  return {
    overallScore,
    keywordScore,
    experienceScore,
    formattingScore,
    semanticScore,
    candidateName,
    jobTitle: params.jobTitleHint || inferred.title,
    companyName: params.companyHint || inferred.company,
    matchedKeywords: matched.slice(0, 20),
    missingHardSkills: missingHard,
    missingSoftSkills: missingSoft,
    sectionFeedback,
    bulletRewrites,
    summary: `[Offline ATS Mode] Matched ${matched.length} of ${jdKeywords.length} extracted job keywords (${overallScore}% overall compatibility). Focus on incorporating ${missingHard.slice(0, 3).map((s) => s.skill).join(', ') || 'quantified metrics'} to boost ATS ranking.`,
  };
}

function runOfflineBulletRewrite(params: {
  bulletText: string;
  tone: 'executive' | 'technical' | 'leadership';
}): BulletVariant[] {
  const clean = params.bulletText.trim().replace(/^[-•*]\s+/, '').replace(/\.$/, '');
  const lowerStart = clean.charAt(0).toLowerCase() + clean.slice(1);

  return [
    {
      style: 'Quantified Impact',
      rewritten: `Spearheaded ${lowerStart}, driving a [X%] improvement in operational efficiency and reducing turnaround time by [Y%].`,
      rationale: 'Anchors the accomplishment with measurable KPI placeholders for ATS and recruiter scannability.',
      keywordsIntegrated: ['Operational Efficiency', 'Process Optimization'],
    },
    {
      style: 'Technical & ATS Keyword Rich',
      rewritten: `Architected and implemented ${lowerStart} using scalable, maintainable best practices to enhance system reliability and performance.`,
      rationale: 'Uses high-signal engineering verbs suited for technical ATS keyword parsing.',
      keywordsIntegrated: ['Architecture', 'Scalability', 'System Reliability'],
    },
    {
      style: 'Concise Executive',
      rewritten: `Delivered end-to-end execution of ${lowerStart}, aligning cross-functional deliverables with core business objectives.`,
      rationale: `Tailored for ${params.tone} clarity with concise, ownership-driven phrasing.`,
      keywordsIntegrated: ['End-to-End Execution', 'Cross-Functional Alignment'],
    },
  ];
}

// ============================================================================
// MAIN EXPORTED FUNCTIONS (Hybrid: Gemini AI primary -> Offline fallback)
// ============================================================================
export async function analyzeResumeWithGemini(params: {
  resumeText: string;
  jobDescription: string;
  jobTitleHint?: string;
  companyHint?: string;
  preferences: PromptPreferences;
}): Promise<GeminiAtsResult> {
  // 1. Agar GEMINI_API_KEY missing hai -> directly Offline ATS chalao
  if (!hasValidGeminiKey()) {
    return runOfflineAtsAnalysis(params);
  }

  try {
    const ai = getGeminiClient();

    const strictnessGuidance =
      params.preferences.strictness === 'strict'
        ? 'Apply strict enterprise ATS filtering: penalize vague phrasing, unquantified bullets, and missing exact hard skill keywords.'
        : params.preferences.strictness === 'lenient'
          ? 'Apply growth-oriented ATS evaluation: credit transferable skills and adjacent frameworks while still flagging core gaps.'
          : 'Apply balanced industry-standard ATS evaluation weighing exact keyword match, semantic alignment, and measurable impact.';

    const toneGuidance =
      params.preferences.bulletTone === 'technical'
        ? 'Write bullet rewrites with concise engineering precision, highlighting architecture, latency, throughput, and specific tools.'
        : params.preferences.bulletTone === 'leadership'
          ? 'Write bullet rewrites emphasizing cross-functional ownership, mentorship, stakeholder alignment, and strategic outcomes.'
          : 'Write bullet rewrites in an executive, metrics-driven style leading with strong action verbs and quantified business results.';

    const customNote = params.preferences.customInstructions?.trim()
      ? `Additional user tuning instruction: ${params.preferences.customInstructions.trim()}`
      : '';

    const prompt = `Analyze the compatibility between the candidate's resume and the target job description.

Target Industry Focus: ${params.preferences.industryFocus}
Job Title Hint: ${params.jobTitleHint || 'Infer from job description'}
Company Hint: ${params.companyHint || 'Infer from job description or leave blank'}

${strictnessGuidance}
${toneGuidance}
${customNote}

RESUME:
"""
${params.resumeText.slice(0, 25000)}
"""

JOB DESCRIPTION:
"""
${params.jobDescription.slice(0, 25000)}
"""

Return a rigorous, honest ATS compatibility breakdown with scores from 0 to 100, extracted matched keywords, missing hard and soft skills with concrete remediation suggestions, section-by-section feedback, 3 to 5 rewritten high-impact resume bullet points (drawing directly from weak or improvable lines in the resume), and an actionable executive summary.`;

    const response = await generateWithRetryAndFallback(ai, (model, useThinkingLow) => ({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert Applicant Tracking System (ATS) analyst and executive career strategist. Ground every score, keyword, and rewrite strictly in the provided resume and job description.',
        ...(useThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER, description: 'Overall ATS compatibility score from 0 to 100' },
            keywordScore: { type: Type.INTEGER, description: 'Keyword match score from 0 to 100' },
            experienceScore: { type: Type.INTEGER, description: 'Experience depth & role alignment score 0 to 100' },
            formattingScore: { type: Type.INTEGER, description: 'ATS readability & structure score 0 to 100' },
            semanticScore: { type: Type.INTEGER, description: 'Semantic & domain fit score 0 to 100' },
            candidateName: { type: Type.STRING, description: 'Candidate full name inferred from resume' },
            jobTitle: { type: Type.STRING, description: 'Target job title' },
            companyName: { type: Type.STRING, description: 'Target company name if present' },
            summary: { type: Type.STRING, description: '2-3 sentence executive summary of match and top next step' },
            matchedKeywords: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  keyword: { type: Type.STRING },
                  category: { type: Type.STRING, description: 'hard, soft, or domain' },
                  context: { type: Type.STRING, description: 'Short evidence snippet from resume' },
                },
                required: ['keyword', 'category', 'context'],
              },
            },
            missingHardSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  importance: { type: Type.STRING, description: 'critical or recommended' },
                  suggestion: { type: Type.STRING },
                },
                required: ['skill', 'importance', 'suggestion'],
              },
            },
            missingSoftSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  importance: { type: Type.STRING, description: 'critical or recommended' },
                  suggestion: { type: Type.STRING },
                },
                required: ['skill', 'importance', 'suggestion'],
              },
            },
            sectionFeedback: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  section: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'strong, needs_work, or missing' },
                  feedback: { type: Type.STRING },
                },
                required: ['section', 'status', 'feedback'],
              },
            },
            bulletRewrites: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                  impactReason: { type: Type.STRING },
                  keywordsAdded: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['original', 'improved', 'impactReason', 'keywordsAdded'],
              },
            },
          },
          required: [
            'overallScore',
            'keywordScore',
            'experienceScore',
            'formattingScore',
            'semanticScore',
            'candidateName',
            'jobTitle',
            'companyName',
            'summary',
            'matchedKeywords',
            'missingHardSkills',
            'missingSoftSkills',
            'sectionFeedback',
            'bulletRewrites',
          ],
        },
      },
    }));

    const text = cleanJsonResponse(response.text ?? '');
    if (!text) {
      return runOfflineAtsAnalysis(params);
    }

    const parsed = JSON.parse(text) as GeminiAtsResult;
    const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

    return {
      ...parsed,
      overallScore: clamp(parsed.overallScore),
      keywordScore: clamp(parsed.keywordScore),
      experienceScore: clamp(parsed.experienceScore),
      formattingScore: clamp(parsed.formattingScore),
      semanticScore: clamp(parsed.semanticScore),
      candidateName: parsed.candidateName || 'Candidate',
      jobTitle: parsed.jobTitle || params.jobTitleHint || 'Target Role',
      companyName: parsed.companyName || params.companyHint || '',
      matchedKeywords: (parsed.matchedKeywords ?? []).map((item) => ({
        ...item,
        category: item.category === 'soft' || item.category === 'domain' ? item.category : 'hard',
      })),
      missingHardSkills: (parsed.missingHardSkills ?? []).map((item) => ({
        ...item,
        importance: item.importance === 'critical' ? 'critical' : 'recommended',
      })),
      missingSoftSkills: (parsed.missingSoftSkills ?? []).map((item) => ({
        ...item,
        importance: item.importance === 'critical' ? 'critical' : 'recommended',
      })),
      sectionFeedback: (parsed.sectionFeedback ?? []).map((item) => ({
        ...item,
        status:
          item.status === 'strong' || item.status === 'missing' ? item.status : 'needs_work',
      })),
      bulletRewrites: parsed.bulletRewrites ?? [],
    };
  } catch (err) {
    // 2. Agar API key invalid ho, quota khatam ho, ya internet off ho -> Offline fallback
    console.warn('Gemini ATS failed, falling back to offline engine:', extractReadableErrorMessage(err));
    return runOfflineAtsAnalysis(params);
  }
}

export async function rewriteBulletWithGemini(params: {
  bulletText: string;
  jobDescription?: string;
  tone: 'executive' | 'technical' | 'leadership';
}): Promise<BulletVariant[]> {
  if (!hasValidGeminiKey()) {
    return runOfflineBulletRewrite(params);
  }

  try {
    const ai = getGeminiClient();

    const prompt = `Transform this weak or generic resume bullet point into 3 distinct, ATS-optimized, achievement-driven variations.

Preferred Tone: ${params.tone}
Original Resume Bullet:
"${params.bulletText.slice(0, 1500)}"

${params.jobDescription ? `Target Job Context:\n"""\n${params.jobDescription.slice(0, 8000)}\n"""` : ''}

Provide 3 styles:
1. "Quantified Impact" (focus on measurable outcomes, percentages, or scale placeholders if metrics aren't supplied—use realistic bracketed placeholders like [X%] only when needed without inventing false facts)
2. "Technical & ATS Keyword Rich" (weave relevant technical action verbs and domain terms naturally)
3. "Concise Executive" (tight, punchy 1-line leadership statement)`;

    const response = await generateWithRetryAndFallback(ai, (model, useThinkingLow) => ({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive resume writer. Rewrite resume bullets into crisp, achievement-driven single-sentence statements without fabricating metrics.',
        ...(useThinkingLow ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              style: { type: Type.STRING },
              rewritten: { type: Type.STRING },
              rationale: { type: Type.STRING },
              keywordsIntegrated: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['style', 'rewritten', 'rationale', 'keywordsIntegrated'],
          },
        },
      },
    }));

    const text = cleanJsonResponse(response.text ?? '[]');
    return JSON.parse(text) as BulletVariant[];
  } catch (err) {
    console.warn('Gemini bullet rewrite failed, falling back to offline engine:', extractReadableErrorMessage(err));
    return runOfflineBulletRewrite(params);
  }
}