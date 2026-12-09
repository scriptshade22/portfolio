import 'server-only';

import { createHash } from 'node:crypto';
import { unstable_cache } from 'next/cache';

export const GITHUB_USERNAME = 'stefonkye';
const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const CONTRIBUTIONS_QUERY = [
  'query PortfolioContributionCalendar($login: String!, $from: DateTime!, $to: DateTime!) {',
  '  user(login: $login) {',
  '    contributionsCollection(from: $from, to: $to) {',
  '      restrictedContributionsCount',
  '      contributionCalendar {',
  '        totalContributions',
  '        months { firstDay name totalWeeks year }',
  '        weeks {',
  '          contributionDays { contributionCount contributionLevel date weekday }',
  '        }',
  '      }',
  '    }',
  '  }',
  '}',
].join('\n');

export type ContributionLevel =
  | 'NONE'
  | 'FIRST_QUARTILE'
  | 'SECOND_QUARTILE'
  | 'THIRD_QUARTILE'
  | 'FOURTH_QUARTILE';

export type ContributionDay = {
  date: string;
  contributionCount: number;
  contributionLevel: ContributionLevel;
  weekday: number;
};

export type ContributionMonth = {
  firstDay: string;
  name: string;
  totalWeeks: number;
  year: number;
};

export type GitHubContributionCalendarData = {
  totalContributions: number;
  days: ContributionDay[];
  months: ContributionMonth[];
  rangeStart: string;
  rangeEnd: string;
  includesAnonymizedPrivateContributions: boolean;
};

export type GitHubContributionsResult =
  | { status: 'available'; calendar: GitHubContributionCalendarData }
  | { status: 'unavailable' };

type GraphQLResponse = {
  data?: {
    user?: {
      contributionsCollection?: {
        restrictedContributionsCount?: number;
        contributionCalendar?: {
          totalContributions?: number;
          months?: ContributionMonth[];
          weeks?: Array<{ contributionDays?: ContributionDay[] }>;
        } | null;
      } | null;
    } | null;
  };
  errors?: unknown[];
};

const allowedLevels = new Set<ContributionLevel>([
  'NONE',
  'FIRST_QUARTILE',
  'SECOND_QUARTILE',
  'THIRD_QUARTILE',
  'FOURTH_QUARTILE',
]);

function asDate(value: string): Date {
  const date = new Date(value + 'T00:00:00.000Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) {
    throw new Error('Invalid contribution date');
  }
  return date;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function subtractUtcMonths(date: Date, months: number): Date {
  const targetMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0),
  ).getUTCDate();
  targetMonth.setUTCDate(Math.min(date.getUTCDate(), lastDayOfTargetMonth));
  return targetMonth;
}

export function getContributionRange(now: Date) {
  const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const rangeEnd = formatDate(utcToday);
  const rollingStart = subtractUtcMonths(utcToday, 6);
  const earliestStart = asDate('2026-06-01');
  const rangeStart = formatDate(rollingStart < earliestStart ? earliestStart : rollingStart);

  return {
    from: rangeStart + 'T00:00:00.000Z',
    to: rangeEnd + 'T23:59:59.999Z',
    rangeStart,
    rangeEnd,
  };
}

function validateCalendar(
  payload: GraphQLResponse,
  range: ReturnType<typeof getContributionRange>,
): GitHubContributionCalendarData {
  if (payload.errors?.length) {
    throw new Error('GitHub GraphQL returned an error');
  }

  const collection = payload.data?.user?.contributionsCollection;
  const rawCalendar = collection?.contributionCalendar;
  if (
    !collection ||
    !rawCalendar ||
    (typeof rawCalendar.totalContributions !== 'number' || !Number.isSafeInteger(rawCalendar.totalContributions)) ||
    !Array.isArray(rawCalendar.weeks) ||
    !Array.isArray(rawCalendar.months)
  ) {
    throw new Error('GitHub returned an incomplete contribution calendar');
  }

  const startTime = asDate(range.rangeStart).getTime();
  const endTime = asDate(range.rangeEnd).getTime();
  const rawDays = rawCalendar.weeks.flatMap((week) => week.contributionDays ?? []);
  const days = rawDays
    .filter((day) => day.date >= range.rangeStart && day.date <= range.rangeEnd)
    .map((day): ContributionDay => {
      if (
        !Number.isSafeInteger(day.contributionCount) ||
        day.contributionCount < 0 ||
        !allowedLevels.has(day.contributionLevel) ||
        !Number.isInteger(day.weekday) ||
        day.weekday < 0 ||
        day.weekday > 7
      ) {
        throw new Error('GitHub returned an invalid contribution day');
      }

      const dayTime = asDate(day.date).getTime();
      if (dayTime < startTime || dayTime > endTime) {
        throw new Error('GitHub returned a date outside the requested range');
      }

      return {
        date: day.date,
        contributionCount: day.contributionCount,
        contributionLevel: day.contributionLevel,
        weekday: day.weekday,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const expectedDayCount = Math.round((endTime - startTime) / 86_400_000) + 1;
  if (days.length !== expectedDayCount || new Set(days.map((day) => day.date)).size !== days.length) {
    throw new Error('GitHub returned an incomplete or duplicated contribution range');
  }

  const totalFromDays = days.reduce((total, day) => total + day.contributionCount, 0);
  if (totalFromDays !== rawCalendar.totalContributions) {
    throw new Error('GitHub calendar total did not match its daily counts');
  }

  return {
    totalContributions: rawCalendar.totalContributions,
    days,
    months: rawCalendar.months.filter((month) => {
      const monthKey = month.firstDay.slice(0, 7);
      return monthKey >= range.rangeStart.slice(0, 7) && monthKey <= range.rangeEnd.slice(0, 7);
    }),
    rangeStart: range.rangeStart,
    rangeEnd: range.rangeEnd,
    includesAnonymizedPrivateContributions: (collection.restrictedContributionsCount ?? 0) > 0,
  };
}

async function fetchContributionCalendar(token: string): Promise<GitHubContributionCalendarData> {
  const now = new Date();
  const range = getContributionRange(now);
  const response = await fetch(GITHUB_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({
      query: CONTRIBUTIONS_QUERY,
      variables: { login: GITHUB_USERNAME, from: range.from, to: range.to },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error('GitHub contribution request failed');
  }

  const payload = (await response.json()) as GraphQLResponse;
  return validateCalendar(payload, range);
}

export async function getGitHubContributions(): Promise<GitHubContributionsResult> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) return { status: 'unavailable' };

  const tokenFingerprint = createHash('sha256').update(token).digest('hex');
  const getCachedCalendar = unstable_cache(
    async () => fetchContributionCalendar(token),
    ['github-contributions-calendar-v3', tokenFingerprint],
    {
      revalidate: 3600,
      tags: ['github-contributions'],
    },
  );

  try {
    return { status: 'available', calendar: await getCachedCalendar() };
  } catch {
    return { status: 'unavailable' };
  }
}
