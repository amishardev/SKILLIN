'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Sparkles, TrendingUp } from 'lucide-react';
import CategoryFilter from '@/components/career/CategoryFilter';
import {
  CAREER_CATEGORIES, CAREER_GOALS,
  type CareerGoal, type CareerCategoryId, type CareerGroupId,
} from '@/data/careers';
import { skillName, skillShortName } from '@/data/skills';
import { Bar, Chip } from '@/components/ui/primitives';
import OnboardingContinue from './OnboardingContinue';
import { roleSalary } from '@/data/salaries';
import { EARNINGS_BASIS, EARNINGS_SOURCE, roleEarnings } from '@/data/earnings';
import { DEMAND_SOURCES, isInDemand, leadSignal, type DemandSignal } from '@/data/market';
import { suggestCareers, type CareerMatch } from '@/lib/career/match';
import type { StudentProfile } from '@/types';

/**
 * Career explorer: searchable, grouped by field, with each role's real skill
 * requirements visible before the learner commits to it.
 */
export default function CareerStep({
  selected,
  onSelect,
  onContinue,
  profile,
}: {
  /** The confirmed profile. When present, the best matching roles lead the page. */
  profile?: StudentProfile | null;
  selected: string | null;
  onSelect: (careerId: string) => void;
  onContinue: () => void;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<CareerGroupId | 'all'>('all');
  const [category, setCategory] = useState<CareerCategoryId | 'all'>('all');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inGroup = new Set(
      CAREER_CATEGORIES.filter((x) => group === 'all' || x.group === group).map((x) => x.id),
    );
    return CAREER_GOALS.filter((career) => {
      if (!inGroup.has(career.category)) return false;
      if (category !== 'all' && career.category !== category) return false;
      if (!q) return true;
      if (career.title.toLowerCase().includes(q)) return true;
      if (career.description.toLowerCase().includes(q)) return true;
      return career.skills.some((s) => skillName(s.skillId).toLowerCase().includes(q));
    });
  }, [query, category, group]);

  /*
   * Roles this profile already reaches toward, ranked by fit, published demand
   * and median pay. Computed from the confirmed profile alone, before any goal
   * is chosen, so it can inform the choice instead of following it.
   */
  const suggestions = useMemo(() => (profile ? suggestCareers(profile, 3) : []), [profile]);

  const grouped = useMemo(() => {
    const map = new Map<string, CareerGoal[]>();
    for (const career of results) {
      const list = map.get(career.category) ?? [];
      list.push(career);
      map.set(career.category, list);
    }
    return map;
  }, [results]);

  return (
    <div className="stack-lg onb-step" style={{ width: '100%', maxWidth: 900 }}>
      <div className="stack-sm">
        <h1 className="title-xl">What do you want to become?</h1>
        <p className="lede">
          Pick the role you&apos;re aiming at. Everything after this, your gaps, your
          roadmap, your projects, is measured against it.
        </p>
      </div>

      {suggestions.length > 0 ? (
        <section className="stack-md" aria-label="Best matches for your profile">
          <div className="row-tight">
            <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
            <h2 className="eyebrow" style={{ margin: 0 }}>Best matches for your profile</h2>
          </div>
          <div className="grid-3">
            {suggestions.map((match) => (
              <MatchCard
                key={match.career.id}
                match={match}
                selected={selected === match.career.id}
                onSelect={() => onSelect(match.career.id)}
              />
            ))}
          </div>
          <p className="meta">
            Ranked from your confirmed profile: 60% how much of the role you already show,
            25% published evidence the role is growing, 15% its median pay. Roles with no pay
            figure are ranked on the first two alone.
          </p>
        </section>
      ) : null}

      {/* ── Search ── */}
      <div className="row" style={{ position: 'relative' }}>
        <Search
          size={16}
          aria-hidden="true"
          style={{ position: 'absolute', left: 14, color: 'var(--ink-3)', pointerEvents: 'none' }}
        />
        <input
          className="field"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search roles or skills, try “transformers” or “security”"
          aria-label="Search career goals"
          style={{ paddingLeft: 40 }}
        />
      </div>

      {/* ── Category filter ── */}
      <CategoryFilter
        group={group}
        category={category}
        onGroup={setGroup}
        onCategory={setCategory}
      />

      {/* ── Results ── */}
      {results.length === 0 ? (
        <div className="card">
          <p className="body">
            No roles match “{query}”. Try a broader term, or browse by field above.
          </p>
        </div>
      ) : (
        <div className="stack-lg">
          {CAREER_CATEGORIES.filter((cat) => grouped.has(cat.id)).map((cat) => (
            <section key={cat.id} className="stack-md">
              <h2 className="eyebrow">{cat.label}</h2>
              <div className="grid-2">
                {grouped.get(cat.id)!.map((career) => (
                  <CareerCard
                    key={career.id}
                    career={career}
                    selected={selected === career.id}
                    onSelect={() => onSelect(career.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <OnboardingContinue
        visible={Boolean(selected)}
        hint="Your goal"
        label={`Continue with ${CAREER_GOALS.find((c) => c.id === selected)?.title ?? ''}`}
        onClick={onContinue}
      />
    </div>
  );
}

function CareerCard({
  career,
  selected,
  onSelect,
}: {
  career: CareerGoal;
  selected: boolean;
  onSelect: () => void;
}) {
  const headline = career.skills.filter((s) => s.required).slice(0, 5);
  const salary = roleSalary(career.id);
  const earnings = roleEarnings(career.id);
  const evidence = leadSignal(career.id);

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      whileTap={{ scale: 0.99 }}
      className="card card-hover"
      style={{
        textAlign: 'left',
        cursor: 'pointer',
        border: selected ? '2px solid var(--ink)' : '2px solid transparent',
        background: selected ? 'var(--card-alt)' : 'var(--card)',
        width: '100%',
        font: 'inherit',
        color: 'inherit',
      }}
    >
      <div className="spread" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
        <h3 className="title-sm">{career.title}</h3>
        {isInDemand(career.id) ? <Chip tone="accent">In demand</Chip> : null}
      </div>
      <p className="body" style={{ marginBottom: 14, fontSize: '0.875rem' }}>
        {career.description}
      </p>
      <div className="wrap" style={{ marginBottom: 12 }}>
        {headline.map((s) => (
          <Chip key={s.skillId} title={skillName(s.skillId)}>{skillShortName(s.skillId)}</Chip>
        ))}
        {career.skills.length > headline.length ? (
          <Chip>+{career.skills.length - headline.length} more</Chip>
        ) : null}
      </div>
      <div className="meta">Typically {career.typicalRamp} of focused study</div>
      {evidence ? <div className="meta" style={{ marginTop: 2 }}>{demandLine(evidence)}</div> : null}

      {/*
        Average and median, from one page of one publisher, with the sample size
        beside them. The median is there because pay in these roles is skewed:
        a few very large packages lift the average well above what the person in
        the middle is paid. Stated as what the role pays today, never as what
        this learner will earn.
      */}
      {earnings ? (
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
          <div className="row" style={{ gap: 18, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span>
              <span className="meta" style={{ fontWeight: 500 }}>Average </span>
              <span style={{ fontWeight: 600, fontSize: '1.0625rem', letterSpacing: '-0.02em' }}>
                {'₹'}{earnings.averageLpa.toFixed(1)} LPA
              </span>
            </span>
            <span>
              <span className="meta" style={{ fontWeight: 500 }}>Median </span>
              <span style={{ fontWeight: 600, fontSize: '1.0625rem', letterSpacing: '-0.02em' }}>
                {'₹'}{earnings.medianLpa.toFixed(1)} LPA
              </span>
            </span>
          </div>
          <div className="meta" style={{ marginTop: 2 }}>
            {EARNINGS_SOURCE}, {EARNINGS_BASIS}, {earnings.profiles.toLocaleString('en-IN')} profiles
            {earnings.titleCovered ? `, listed as ${earnings.titleCovered}` : ''}
          </div>
        </div>
      ) : null}

      {/*
        Salary appears here and nowhere else in the product. It is context for
        choosing a goal, not a number worth staring at afterwards, and a figure
        repeated on every screen quietly becomes a promise.

        Only roles with a verified source show anything. The other 35 show
        nothing at all rather than a placeholder.

        Two numbers, deliberately, and the order is the point. The figure worth
        aiming at leads, because someone choosing a career should be looking at
        what the work can pay rather than at the midpoint of today's job ads.

        It is phrased as a target and not as a report. It carries a flat SkillIn
        adjustment, so it is nobody's published figure and is never attributed
        to one. The sourced average follows, named, because a publisher's name
        may only ever sit beside the number that publisher actually gave.
      */}
      {salary && earnings ? (
        <div className="meta" style={{ marginTop: 4 }}>
          {salary.source} puts the average base salary at {'₹'}{salary.averageLpa} LPA
        </div>
      ) : null}
      {salary && !earnings ? (
        <div
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid var(--line)',
          }}
        >
          <div className="row-tight" style={{ alignItems: 'baseline', gap: 7 }}>
            <TrendingUp size={15} strokeWidth={2.2} aria-hidden="true" />
            <span style={{ fontWeight: 600, fontSize: '1.0625rem', letterSpacing: '-0.02em' }}>
              {'₹'}{salary.displayLpa.toFixed(1)} LPA
            </span>
            <span className="meta" style={{ fontWeight: 500 }}>to aim for</span>
          </div>
          <div className="meta" style={{ marginTop: 2 }}>
            {salary.source} puts the average today at {'₹'}{salary.averageLpa} LPA
          </div>
        </div>
      ) : null}

      {career.credential ? (
        <div className="meta" style={{ marginTop: 6, color: 'var(--warn)' }}>
          {career.credential}
        </div>
      ) : null}
    </motion.button>
  );
}

/** One line citing the strongest published evidence that a role is growing. */
function demandLine(signal: DemandSignal): string {
  const source = DEMAND_SOURCES[signal.source].label;
  if (signal.match === 'category') return `${source}: ${signal.named}`;
  const place = signal.rank ? `#${signal.rank} ` : '';
  if (signal.match === 'exact') return `${place}fastest growing, ${source}`;
  return `${place}fastest growing as "${signal.named}", ${source}`;
}

/**
 * A suggested role with its reasons showing.
 *
 * The three bars are the three signals the ranking used, in the order of their
 * weight, so the card is the explanation and not a summary of one.
 */
function MatchCard({
  match,
  selected,
  onSelect,
}: {
  match: CareerMatch;
  selected: boolean;
  onSelect: () => void;
}) {
  const { career, fit, demand, earnings, held, missing, pay, evidence } = match;
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      whileTap={{ scale: 0.99 }}
      className="card card-hover"
      style={{
        textAlign: 'left',
        cursor: 'pointer',
        border: selected ? '2px solid var(--ink)' : '2px solid transparent',
        background: 'var(--card-alt)',
        width: '100%',
        font: 'inherit',
        color: 'inherit',
      }}
    >
      <div className="spread" style={{ alignItems: 'flex-start', marginBottom: 10 }}>
        <h3 className="title-sm">{career.title}</h3>
        <Chip tone="accent">{Math.round(match.score * 100)}% match</Chip>
      </div>

      <div className="stack-sm" style={{ marginBottom: 12 }}>
        <Signal label="Your fit" value={fit} />
        <Signal label="Demand" value={demand} />
        {earnings === null ? null : <Signal label="Median pay" value={earnings} />}
      </div>

      {held.length > 0 ? (
        <div className="meta" style={{ marginBottom: 2 }}>
          You already show {held.slice(0, 3).map(skillShortName).join(', ')}
        </div>
      ) : null}
      {missing.length > 0 ? (
        <div className="meta">To learn: {missing.slice(0, 3).map(skillShortName).join(', ')}</div>
      ) : null}

      {pay ? (
        <div className="meta" style={{ marginTop: 8 }}>
          Median {'₹'}{pay.medianLpa.toFixed(1)} LPA, average {'₹'}{pay.averageLpa.toFixed(1)} LPA
        </div>
      ) : null}
      {evidence ? <div className="meta" style={{ marginTop: 2 }}>{demandLine(evidence)}</div> : null}
    </motion.button>
  );
}

function Signal({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="spread meta" style={{ marginBottom: 3 }}>
        <span>{label}</span>
        <span>{Math.round(value * 100)}%</span>
      </div>
      <Bar value={value} label={label} />
    </div>
  );
}
