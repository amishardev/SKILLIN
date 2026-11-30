import { CAREER_GOALS } from '@/data/careers';

/**
 * Which careers a set of taught skills is relevant to.
 *
 * A tag is a statement about the relationship between a course and a role, and
 * that relationship is already expressed by the skills on both sides. Deriving
 * it keeps the two from drifting apart when a role's requirements change, or
 * when a role is added or retired after a dataset was ingested.
 */
export function deriveCareerTags(
  skills: readonly string[],
  only?: ReadonlySet<string>,
): string[] {
  const taught = new Set(skills);
  const tags: string[] = [];

  for (const career of CAREER_GOALS) {
    if (only && !only.has(career.id)) continue;
    let matched = 0;
    let heavy = false;
    for (const req of career.skills) {
      if (!taught.has(req.skillId)) continue;
      matched++;
      if (req.required && req.weight >= 0.7) heavy = true;
    }
    if (matched >= 2 || heavy) tags.push(career.id);
  }
  return tags;
}

/** The single career whose requirements a set of skills overlaps most. */
export function closestCareer(skills: readonly string[]): string | undefined {
  const taught = new Set(skills);
  let best: string | undefined;
  let bestWeight = 0;
  for (const career of CAREER_GOALS) {
    let weight = 0;
    for (const req of career.skills) if (taught.has(req.skillId)) weight += req.weight;
    if (weight > bestWeight) {
      bestWeight = weight;
      best = career.id;
    }
  }
  return best;
}
