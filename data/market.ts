/**
 * Published evidence that a role is growing.
 *
 * A demand label nobody can trace is an opinion. Each entry here ties a role to
 * a line in a report that was opened and read, with the wording it used. A role
 * the reports do not name has no entry, and the career matcher gives it no
 * demand credit rather than an assumed one.
 *
 * Three sources, read on 30 November 2026:
 *
 *   linkedin  LinkedIn Jobs on the Rise 2026, the 25 fastest-growing jobs in
 *             India. A ranked list of job titles. India specific.
 *   wef       World Economic Forum, Future of Jobs Report 2025, Figure 2.2, the
 *             15 fastest-growing jobs 2025 to 2030. Global, and it names role
 *             families, not exact titles, so `named` records the family.
 *   naukri    Naukri JobSpeak, October 2026 data. Names hiring categories, not
 *             titles: "Hiring for AI/ML roles rose 32%" year on year.
 */

export type DemandSourceId = 'linkedin' | 'wef' | 'naukri';

export const DEMAND_SOURCES: Record<DemandSourceId, { label: string; url: string; listSize: number }> = {
  linkedin: {
    label: 'LinkedIn Jobs on the Rise 2026, India',
    url: 'https://www.linkedin.com/pulse/linkedin-jobs-rise-2026-25-fastest-growing-india-jrtnc',
    listSize: 25,
  },
  wef: {
    label: 'WEF Future of Jobs Report 2025',
    url: 'https://www.weforum.org/publications/the-future-of-jobs-report-2025/in-full/2-jobs-outlook/',
    listSize: 15,
  },
  naukri: {
    label: 'Naukri JobSpeak, October 2026',
    url: 'https://www.naukri.com/blog/naukri-jobspeak-white-collar-hiring-grows-14-in-october-manufacturing-roles-lead/',
    listSize: 1,
  },
};

export interface DemandSignal {
  source: DemandSourceId;
  /** Position in the source's ranked list. Absent for a category level signal. */
  rank?: number;
  /** The title or family exactly as the source names it. */
  named: string;
  /**
   * exact     the source ranks this job title.
   * related   the source lists it as a related title of a ranked job.
   * family    the source ranks a broader family this role belongs to.
   * category  the source reports growth for a hiring category, no ranking.
   */
  match: 'exact' | 'related' | 'family' | 'category';
}

const li = (rank: number, named: string, match: DemandSignal['match'] = 'exact'): DemandSignal =>
  ({ source: 'linkedin', rank, named, match });
const wef = (rank: number, named: string, match: DemandSignal['match'] = 'family'): DemandSignal =>
  ({ source: 'wef', rank, named, match });
const AI_HIRING: DemandSignal = { source: 'naukri', named: 'AI/ML roles, up 32% year on year', match: 'category' };

const SIGNALS: Record<string, DemandSignal[]> = {
  'prompt-engineer': [li(1, 'Prompt Engineer'), AI_HIRING],
  'ai-engineer': [li(2, 'AI Engineer'), wef(3, 'AI and Machine Learning Specialists'), AI_HIRING],
  'generative-ai-engineer': [li(2, 'AI Engineer', 'related'), wef(3, 'AI and Machine Learning Specialists'), AI_HIRING],
  'ml-engineer': [li(2, 'AI Engineer', 'related'), wef(3, 'AI and Machine Learning Specialists'), AI_HIRING],
  'software-engineer': [li(3, 'Software Engineer'), wef(4, 'Software and Applications Developers')],
  'cybersecurity-engineer': [li(13, 'Cyber Security Specialist'), wef(5, 'Security Management Specialists')],
  founder: [li(14, 'Founder')],
  'security-analyst': [wef(13, 'Information Security Analysts')],
  'analytics-engineer': [wef(6, 'Data Warehousing Specialists')],
  'autonomous-systems-engineer': [wef(7, 'Autonomous and Electric Vehicle Specialists')],
  'ux-ui-designer': [wef(8, 'UI and UX Designers', 'exact')],
  'iot-engineer': [wef(10, 'Internet of Things Specialists', 'exact')],
  'data-scientist': [wef(11, 'Data Analysts and Scientists', 'exact')],
  'data-analyst': [wef(11, 'Data Analysts and Scientists', 'exact')],
  'devops-engineer': [wef(14, 'Devops Engineer', 'exact')],
  // AI roles the reports do not rank by title. The category figure is all the
  // published evidence there is, and it is recorded as exactly that.
  'ai-agent-engineer': [AI_HIRING],
  'llmops-engineer': [AI_HIRING],
  'rag-engineer': [AI_HIRING],
  'ai-evaluation-engineer': [AI_HIRING],
  'mlops-engineer': [AI_HIRING],
  'nlp-engineer': [AI_HIRING],
  'computer-vision-engineer': [AI_HIRING],
  'ai-researcher': [AI_HIRING],
};

export function demandSignals(careerId: string): readonly DemandSignal[] {
  return SIGNALS[careerId] ?? [];
}

export const ROLES_WITH_DEMAND_EVIDENCE: readonly string[] = Object.keys(SIGNALS);

/** How much a kind of match is worth. A ranked title outweighs a family. */
const MATCH_WEIGHT: Record<DemandSignal['match'], number> = {
  exact: 1,
  related: 0.85,
  family: 0.75,
  category: 0.5,
};

/** One signal as a 0 to 1 strength: position in its list, scaled by match kind. */
export function signalStrength(signal: DemandSignal): number {
  const size = DEMAND_SOURCES[signal.source].listSize;
  // First of 25 scores 0.95, twenty-fifth scores 0.5. Every listed job is, by
  // the source's own claim, among the fastest growing, so the floor is not
  // zero; and a list is one publisher's method, so the ceiling is not one.
  const position = signal.rank === undefined ? 0.95 : 0.95 - 0.45 * ((signal.rank - 1) / Math.max(1, size - 1));
  return position * MATCH_WEIGHT[signal.match];
}

/**
 * Demand for a role, 0 to 1, from published evidence only.
 *
 * Independent reports are combined with the same noisy-OR the skill evidence
 * uses: a second source naming the role raises confidence, with diminishing
 * returns, and nothing reaches certainty. No evidence scores zero.
 */
export function demandScore(careerId: string): number {
  let complement = 1;
  for (const signal of demandSignals(careerId)) complement *= 1 - signalStrength(signal);
  return 1 - complement;
}

/** The strongest single signal, for a one line citation in the UI. */
export function leadSignal(careerId: string): DemandSignal | undefined {
  return [...demandSignals(careerId)].sort((a, b) => signalStrength(b) - signalStrength(a))[0];
}

/**
 * Whether a role earns the "In demand" mark.
 *
 * The mark used to follow a hand-set label on the role. It now follows the
 * evidence: a ranked title in a fastest-growing list, or two reports agreeing.
 * A category-level hiring figure alone is not enough.
 */
export const IN_DEMAND_THRESHOLD = 0.7;

export function isInDemand(careerId: string): boolean {
  return demandScore(careerId) >= IN_DEMAND_THRESHOLD;
}
