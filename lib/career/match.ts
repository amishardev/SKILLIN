import { CAREER_GOALS, type CareerGoal } from '@/data/careers';
import { MEDIAN_RANGE, roleEarnings, type RoleEarnings } from '@/data/earnings';
import { demandScore, leadSignal, type DemandSignal } from '@/data/market';
import { buildStudentSkills, levelOf, toVector } from '@/lib/skills/vector';
import type { SkillVector, StudentProfile } from '@/types';

/**
 * Career matching: which roles suit this learner, and why.
 *
 * The resource ranker answers "what should I learn next" once a goal is chosen.
 * This answers the question before it: "which goal". It is deliberately a
 * separate, small model, and it leaves the resource weights untouched, because
 * a role's demand and pay are the same for every course under that role and so
 * cannot change the order of courses. They can only change which role is worth
 * choosing, which is the decision this informs.
 *
 * Three signals, each traceable:
 *
 *   fit       how much of the role's required skill level the profile already
 *             evidences. From the learner's own skill vector.
 *   demand    published evidence the role is growing. From data/market.ts.
 *   earnings  the role's median pay against the other roles on file. From
 *             data/earnings.ts. The median, not the average, because a few
 *             very large packages move an average and say little about the
 *             person in the middle.
 *
 * Deterministic, like everything else that decides. No model is asked.
 */

export const CAREER_MATCH_WEIGHTS = {
  fit: 0.6,
  demand: 0.25,
  earnings: 0.15,
} as const;

/** Below this fit a role is a fresh start, not a match, and is not suggested. */
export const MIN_FIT_FOR_MATCH = 0.2;

export interface CareerMatch {
  career: CareerGoal;
  /** 0 to 1. Weighted sum of the signals that exist for this role. */
  score: number;
  fit: number;
  demand: number;
  /** Normalised median, or null when the role has no usable pay page. */
  earnings: number | null;
  /** Each signal's contribution to `score`, after renormalising for a missing one. */
  contributions: { fit: number; demand: number; earnings: number };
  /** Required skills the profile already evidences at the confirmed level. */
  held: string[];
  /** Required skills with the largest remaining gap, biggest first. */
  missing: string[];
  pay?: RoleEarnings;
  evidence?: DemandSignal;
}

/**
 * Share of a role's required level the learner already holds.
 *
 * Weighted by how central each skill is, and capped per skill at the level the
 * role asks for, so being far beyond the requirement in Python cannot stand in
 * for having no Deep Learning at all.
 */
export function careerFit(vector: SkillVector, career: CareerGoal): number {
  const required = career.skills.filter((s) => s.required);
  const needed = required.reduce((sum, s) => sum + s.weight, 0);
  if (needed === 0) return 0;
  const held = required.reduce((sum, s) => sum + Math.min(levelOf(vector, s.skillId), s.weight), 0);
  return held / needed;
}

/** A role's median placed between the lowest and highest medians on file. */
export function earningsScore(careerId: string): number | null {
  const pay = roleEarnings(careerId);
  if (!pay) return null;
  const span = MEDIAN_RANGE.max - MEDIAN_RANGE.min;
  return span === 0 ? 1 : (pay.medianLpa - MEDIAN_RANGE.min) / span;
}

export function matchCareer(vector: SkillVector, career: CareerGoal): CareerMatch {
  const fit = careerFit(vector, career);
  const demand = demandScore(career.id);
  const earnings = earningsScore(career.id);

  /*
   * A role with no pay page is not scored as if it paid nothing. The earnings
   * weight is removed and the other two are scaled up to sum to one, so a
   * missing figure is neutral: it neither helps the role nor hurts it.
   */
  const w = CAREER_MATCH_WEIGHTS;
  const total = earnings === null ? w.fit + w.demand : w.fit + w.demand + w.earnings;
  const contributions = {
    fit: (w.fit * fit) / total,
    demand: (w.demand * demand) / total,
    earnings: earnings === null ? 0 : (w.earnings * earnings) / total,
  };

  const required = career.skills.filter((s) => s.required);
  const held = required
    .filter((s) => levelOf(vector, s.skillId) >= Math.min(0.55, s.weight))
    .map((s) => s.skillId);
  const missing = required
    .map((s) => ({ id: s.skillId, gap: Math.max(0, s.weight - levelOf(vector, s.skillId)) }))
    .filter((s) => s.gap > 0.15)
    .sort((a, b) => b.gap - a.gap)
    .map((s) => s.id);

  return {
    career,
    score: contributions.fit + contributions.demand + contributions.earnings,
    fit,
    demand,
    earnings,
    contributions,
    held,
    missing,
    pay: roleEarnings(career.id),
    evidence: leadSignal(career.id),
  };
}

/** Every role, best match first. Ties fall back to title so the order is stable. */
export function rankCareers(vector: SkillVector, careers: readonly CareerGoal[] = CAREER_GOALS): CareerMatch[] {
  return careers
    .map((career) => matchCareer(vector, career))
    .sort((a, b) => b.score - a.score || a.career.title.localeCompare(b.career.title));
}

/**
 * The few roles worth putting in front of a learner before they browse.
 *
 * Only roles the profile actually reaches toward are suggested. Without that
 * floor, an empty profile would be "matched" to whichever role pays most, which
 * is a ranking of the job market and not a statement about the person.
 */
export function suggestCareers(profile: StudentProfile, limit = 3): CareerMatch[] {
  const vector = toVector(buildStudentSkills(profile));
  return rankCareers(vector).filter((m) => m.fit >= MIN_FIT_FOR_MATCH).slice(0, limit);
}
