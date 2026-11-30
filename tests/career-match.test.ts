import { describe, it, expect } from 'vitest';
import { CAREER_GOALS, CAREER_MAP } from '@/data/careers';
import { ALL_EARNINGS, MIN_PROFILES, roleEarnings } from '@/data/earnings';
import {
  DEMAND_SOURCES, ROLES_WITH_DEMAND_EVIDENCE, demandScore, demandSignals, signalStrength,
} from '@/data/market';
import {
  CAREER_MATCH_WEIGHTS, MIN_FIT_FOR_MATCH, careerFit, matchCareer, rankCareers, suggestCareers,
} from '@/lib/career/match';
import { buildStudentSkills, toVector } from '@/lib/skills/vector';
import { analyze } from '@/lib/analysis';
import { isInDemand } from '@/data/market';
import { demoProfile, DEMO_PLAN } from './fixtures/sample-profile';

const vector = toVector(buildStudentSkills(demoProfile()));

describe('role earnings', () => {
  it('belong to real careers', () => {
    for (const row of ALL_EARNINGS) expect(CAREER_MAP.has(row.careerId), row.careerId).toBe(true);
  });

  it('never rest on a sample too small to be a market', () => {
    for (const row of ALL_EARNINGS) expect(row.profiles, row.careerId).toBeGreaterThanOrEqual(MIN_PROFILES);
  });

  it('carry a source page for every figure', () => {
    for (const row of ALL_EARNINGS) {
      expect(row.sourceUrl.startsWith('https://6figr.com/in/salary/'), row.careerId).toBe(true);
      expect(row.averageLpa, row.careerId).toBeGreaterThan(1.5);
      expect(row.medianLpa, row.careerId).toBeGreaterThan(1.5);
    }
  });

  it('invent nothing for a role with no usable page', () => {
    // Each of these was looked up and had zero profiles, or a handful.
    for (const id of [
      'llmops-engineer', 'ai-evaluation-engineer', 'edge-ai-engineer', 'xr-developer',
      'autonomous-systems-engineer', 'ai-agent-engineer', 'rag-engineer', 'prompt-engineer',
    ]) {
      expect(roleEarnings(id), id).toBeUndefined();
    }
  });
});

describe('demand evidence', () => {
  it('names only real careers and real sources', () => {
    for (const id of ROLES_WITH_DEMAND_EVIDENCE) {
      expect(CAREER_MAP.has(id), id).toBe(true);
      for (const signal of demandSignals(id)) {
        expect(DEMAND_SOURCES[signal.source].url.startsWith('https://'), id).toBe(true);
        expect(signal.named.length, id).toBeGreaterThan(3);
      }
    }
  });

  it('stays inside its ranked list', () => {
    for (const id of ROLES_WITH_DEMAND_EVIDENCE) {
      for (const signal of demandSignals(id)) {
        if (signal.rank === undefined) continue;
        expect(signal.rank, id).toBeGreaterThanOrEqual(1);
        expect(signal.rank, id).toBeLessThanOrEqual(DEMAND_SOURCES[signal.source].listSize);
      }
    }
  });

  it('gives no credit where no report names the role', () => {
    expect(demandSignals('xr-developer')).toEqual([]);
    expect(demandScore('xr-developer')).toBe(0);
  });

  it('never reaches certainty, and a second source raises it', () => {
    for (const id of ROLES_WITH_DEMAND_EVIDENCE) {
      expect(demandScore(id), id).toBeGreaterThan(0);
      expect(demandScore(id), id).toBeLessThan(1);
    }
    const signals = demandSignals('ai-engineer');
    expect(signals.length).toBeGreaterThan(1);
    expect(demandScore('ai-engineer')).toBeGreaterThan(Math.max(...signals.map(signalStrength)));
  });

  it('ranks a titled listing above a category figure', () => {
    expect(demandScore('prompt-engineer')).toBeGreaterThan(demandScore('rag-engineer'));
  });
});

describe('career matching', () => {
  it('uses weights that sum to one', () => {
    const { fit, demand, earnings } = CAREER_MATCH_WEIGHTS;
    expect(fit + demand + earnings).toBeCloseTo(1, 10);
  });

  it('keeps every score between zero and one and equal to its parts', () => {
    for (const match of rankCareers(vector)) {
      expect(match.score, match.career.id).toBeGreaterThanOrEqual(0);
      expect(match.score, match.career.id).toBeLessThanOrEqual(1);
      const { fit, demand, earnings } = match.contributions;
      expect(fit + demand + earnings, match.career.id).toBeCloseTo(match.score, 10);
    }
  });

  it('is deterministic', () => {
    const a = rankCareers(vector).map((m) => m.career.id);
    const b = rankCareers(vector).map((m) => m.career.id);
    expect(a).toEqual(b);
  });

  it('puts a data science profile on AI and data roles, not design', () => {
    const top = rankCareers(vector).slice(0, 5).map((m) => m.career.category);
    expect(top.every((c) => c === 'ai-ml-data')).toBe(true);
    expect(careerFit(vector, CAREER_MAP.get('data-scientist')!))
      .toBeGreaterThan(careerFit(vector, CAREER_MAP.get('motion-designer')!) + 0.4);
  });

  it('does not let being far past one requirement stand in for another', () => {
    const career = CAREER_MAP.get('ai-engineer')!;
    const onlyPython = new Map([['python', 1]]);
    const python = career.skills.find((s) => s.skillId === 'python')!;
    const needed = career.skills.filter((s) => s.required).reduce((sum, s) => sum + s.weight, 0);
    expect(careerFit(onlyPython, career)).toBeCloseTo(python.weight / needed, 10);
  });

  it('treats a missing pay figure as neutral, not as zero pay', () => {
    const match = matchCareer(vector, CAREER_MAP.get('rag-engineer')!);
    expect(match.earnings).toBeNull();
    expect(match.contributions.earnings).toBe(0);
    const { fit, demand } = CAREER_MATCH_WEIGHTS;
    expect(match.score).toBeCloseTo((fit * match.fit + demand * match.demand) / (fit + demand), 10);
  });

  it('lets demand and pay separate roles the learner fits equally', () => {
    const ranked = rankCareers(new Map<string, number>());
    expect(ranked.every((m) => m.fit === 0)).toBe(true);
    expect(ranked[0].score).toBeGreaterThan(ranked[ranked.length - 1].score);
  });

  it('suggests only roles the profile reaches toward, with reasons', () => {
    const suggestions = suggestCareers(demoProfile());
    expect(suggestions.length).toBe(3);
    for (const s of suggestions) {
      expect(s.fit).toBeGreaterThanOrEqual(MIN_FIT_FOR_MATCH);
      expect(s.held.length).toBeGreaterThan(0);
    }
  });

  it('covers every career', () => {
    expect(rankCareers(vector).length).toBe(CAREER_GOALS.length);
  });
});

describe('every career is usable end to end', () => {
  const run = (careerGoalId: string) =>
    analyze({ profile: demoProfile(), plan: { ...DEMO_PLAN, careerGoalId } });

  it('analyses without throwing and produces a roadmap', () => {
    for (const career of CAREER_GOALS) {
      const analysis = run(career.id);
      expect(analysis.ranked.length, career.id).toBeGreaterThan(0);
      expect(analysis.roadmap.milestones.length, career.id).toBeGreaterThan(0);
    }
  });

  /*
   * The new roles were added after the curated resources were tagged, so none
   * of those resources names them. They must still lead on merit, because a
   * new role whose first screen is a list of search links is not a usable role.
   */
  it('leads the new AI roles with curated, directly linked resources', () => {
    for (const id of ['ai-agent-engineer', 'rag-engineer', 'prompt-engineer', 'llmops-engineer']) {
      const top = run(id).ranked.slice(0, 3);
      for (const entry of top) expect(entry.resource.linkKind, `${id} ${entry.resource.id}`).toBe('direct');
    }
  });

  it('leaves the resource ranking for an existing role untouched', () => {
    const top = run('ai-engineer').ranked[0];
    expect(top.resource.id).toBe('openai-cookbook');
    expect(top.score.total).toBeCloseTo(0.4243, 4);
  });
});

describe('the in demand mark', () => {
  it('follows the evidence, not a hand set label', () => {
    expect(isInDemand('prompt-engineer')).toBe(true);
    expect(isInDemand('ai-engineer')).toBe(true);
    // A category level hiring figure alone does not earn the mark.
    expect(isInDemand('ai-agent-engineer')).toBe(false);
    expect(isInDemand('xr-developer')).toBe(false);
  });
});
