/**
 * Average and median earnings by role, India.
 *
 * `salaries.ts` carries one publisher's average. A learner choosing a goal is
 * better served by two numbers from one sample: the average, and the median
 * beside it, because pay in these roles is skewed and a handful of very large
 * packages drags an average well above what the person in the middle earns.
 *
 * Rules this file keeps, and the test suite asserts:
 *
 *   - Both figures come from the same page of the same publisher. A median from
 *     one site is never set beside an average from another, because the sites
 *     measure different things and differ two to threefold for the same title.
 *   - Nothing is computed. No median is derived from an average or a range, and
 *     nothing is converted from another currency.
 *   - A page built on fewer than MIN_PROFILES salary profiles is not used. The
 *     publisher will show a "median" over one profile; that is a person, not a
 *     market.
 *   - Where the page covers a broader title than the role, `titleCovered` says
 *     so and the UI prints it.
 *   - A role with no usable page has no entry and shows nothing.
 *
 * These are market figures for a role. They are not a forecast of what any
 * one learner will be paid, and the UI never phrases them as one.
 *
 * Source for every row: 6figr.com, self-reported pay from its verified
 * profiles. Its own wording for the median is "approximately calculated from
 * salary profiles measured so far". Pages read on 30 November 2026.
 */

export const MIN_PROFILES = 20;

export const EARNINGS_SOURCE = '6figr';
export const EARNINGS_BASIS = 'self-reported pay, India';
export const EARNINGS_ACCESSED = '2026-11-30';

export interface RoleEarnings {
  careerId: string;
  /** Annual average in lakh rupees, as the page states it. */
  averageLpa: number;
  /** Annual median in lakh rupees, as the page states it. */
  medianLpa: number;
  /** Salary profiles the page is built on. */
  profiles: number;
  sourceUrl: string;
  /** Set when the page is for a broader or differently named title. */
  titleCovered?: string;
}

const page = (slug: string) => `https://6figr.com/in/salary/${slug}--t`;

const row = (
  careerId: string, averageLpa: number, medianLpa: number, profiles: number,
  slug: string, titleCovered?: string,
): RoleEarnings => ({ careerId, averageLpa, medianLpa, profiles, sourceUrl: page(slug), titleCovered });

const ROWS: RoleEarnings[] = [
  // AI, ML and data
  row('ai-engineer', 37.5, 27.5, 2873, 'ai-engineer', 'AI Engineer, includes ML Engineer titles'),
  row('generative-ai-engineer', 18.0, 12.4, 26, 'generative-ai-engineer'),
  row('ml-engineer', 39.0, 28.8, 2538, 'machine-learning-engineer'),
  row('data-scientist', 33.2, 26.5, 5456, 'data-scientist'),
  row('data-engineer', 25.9, 19.6, 6873, 'data-engineer'),
  row('data-analyst', 12.7, 10.1, 3876, 'data-analyst'),
  row('analytics-engineer', 23.6, 18.1, 53, 'analytics-engineer'),
  // Software
  row('software-engineer', 31.5, 23.6, 86180, 'software-engineer'),
  row('frontend-developer', 29.1, 22.0, 4702, 'frontend-developer'),
  row('backend-developer', 42.6, 34.1, 21543, 'backend-developer'),
  row('fullstack-developer', 30.6, 23.3, 12708, 'full-stack-developer'),
  row('mobile-developer', 33.0, 26.9, 1161, 'mobile-developer'),
  // Infrastructure
  row('devops-engineer', 24.9, 18.7, 3437, 'devops-engineer'),
  row('cloud-engineer', 22.4, 17.2, 543, 'cloud-engineer'),
  row('sre', 31.9, 24.8, 844, 'site-reliability-engineer'),
  row('platform-engineer', 24.9, 21.6, 173, 'platform-engineer', 'Platform Engineer, includes DevOps and data platform titles'),
  // Security
  row('cybersecurity-engineer', 32.5, 24.1, 1176, 'security-engineer', 'Security Engineer'),
  row('security-analyst', 9.3, 7.4, 129, 'soc-analyst', 'SOC Analyst'),
  row('cloud-security-engineer', 34.0, 22.0, 23, 'cloud-security-engineer'),
  // Hardware
  row('embedded-engineer', 29.5, 22.3, 121, 'embedded-systems-engineer'),
  // Product, design, growth
  row('product-manager', 40.9, 31.0, 9747, 'product-manager'),
  row('ai-solutions-architect', 32.6, 26.9, 3244, 'solutions-architect', 'Solutions Architect'),
  row('product-designer', 26.8, 20.9, 1423, 'product-designer'),
  row('ux-ui-designer', 16.5, 15.0, 225, 'ui-ux-designer'),
  row('digital-marketing-specialist', 19.9, 17.5, 49, 'digital-marketing-specialist'),
];

const EARNINGS = new Map<string, RoleEarnings>(
  ROWS.filter((r) => r.profiles >= MIN_PROFILES).map((r) => [r.careerId, r]),
);

/** Average and median for a role, or undefined when no usable page exists. */
export function roleEarnings(careerId: string): RoleEarnings | undefined {
  return EARNINGS.get(careerId);
}

export const ALL_EARNINGS: readonly RoleEarnings[] = [...EARNINGS.values()];

/** Lowest and highest median on file, for normalising one against the rest. */
export const MEDIAN_RANGE = {
  min: Math.min(...ALL_EARNINGS.map((r) => r.medianLpa)),
  max: Math.max(...ALL_EARNINGS.map((r) => r.medianLpa)),
};
