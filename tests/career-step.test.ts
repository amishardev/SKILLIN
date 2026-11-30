import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CareerStep from '@/components/onboarding/CareerStep';
import { demoProfile } from './fixtures/sample-profile';

/**
 * The career step is behind sign-in, so it is rendered here to check what a
 * learner is actually shown: the suggested roles with their reasons, and pay
 * as an average and a median with the publisher beside them.
 */
const render = (withProfile: boolean) =>
  renderToStaticMarkup(
    createElement(CareerStep, {
      profile: withProfile ? demoProfile() : null,
      selected: null,
      onSelect: () => {},
      onContinue: () => {},
    }),
  );

describe('career step', () => {
  const html = render(true);

  it('leads with matches for the profile and shows why', () => {
    expect(html).toContain('Best matches for your profile');
    expect(html).toContain('% match');
    expect(html).toContain('Your fit');
    expect(html).toContain('You already show');
  });

  it('shows average and median pay with the publisher and sample size', () => {
    expect(html).toContain('Average ');
    expect(html).toContain('Median ');
    expect(html).toContain('6figr, self-reported pay, India');
    expect(html).toContain('profiles');
  });

  it('cites the report behind a demand claim', () => {
    expect(html).toContain('LinkedIn Jobs on the Rise 2026, India');
  });

  it('offers the new-age roles and none of the retired ones', () => {
    for (const title of ['AI Agent Engineer', 'Prompt Engineer', 'LLMOps Engineer', 'RAG &amp; AI Search Engineer']) {
      expect(html, title).toContain(title);
    }
    for (const title of ['Historian', 'Music Producer', 'HR Manager']) {
      expect(html, title).not.toContain(title);
    }
  });

  it('never phrases pay as a prediction about the learner', () => {
    expect(html.toLowerCase()).not.toContain('you will earn');
    expect(html.toLowerCase()).not.toContain('your salary');
  });

  it('suggests nothing when there is no profile to match', () => {
    expect(render(false)).not.toContain('Best matches for your profile');
  });
});
