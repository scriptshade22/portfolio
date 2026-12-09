import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ContributionTooltipLayer } from '@/components/contribution-tooltip-layer';
import type { CSSProperties } from 'react';
import {
  GITHUB_USERNAME,
  getGitHubContributions,
  type ContributionDay,
  type ContributionMonth,
  type GitHubContributionCalendarData,
} from '@/lib/github-contributions';

const weekdayLabels = ['Sun', '', 'Tue', '', 'Thu', '', 'Sat'];

function formatDisplayDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00.000Z'),
  );
}

function buildWeeks(days: ContributionDay[], rangeStart: string, rangeEnd: string) {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const start = new Date(rangeStart + 'T00:00:00.000Z');
  const end = new Date(rangeEnd + 'T00:00:00.000Z');
  const firstSunday = new Date(start);
  firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());

  const weeks: Array<Array<ContributionDay | null>> = [];
  const cursor = new Date(firstSunday);

  while (cursor <= end) {
    const week: Array<ContributionDay | null> = [];
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const date = cursor.toISOString().slice(0, 10);
      const isInRange = date >= rangeStart && date <= rangeEnd;
      week.push(isInRange ? byDate.get(date) ?? null : null);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }

  return { weeks, gridStart: firstSunday.toISOString().slice(0, 10) };
}

function buildMonthLabels(months: ContributionMonth[], gridStart: string, weekCount: number) {
  const firstGridDay = new Date(gridStart + 'T00:00:00.000Z');
  let previousColumn = -4;

  return months.flatMap((month) => {
    const firstDay = new Date(month.firstDay + 'T00:00:00.000Z');
    const weekIndex = Math.floor((firstDay.getTime() - firstGridDay.getTime()) / (7 * 86_400_000));
    const column = Math.max(0, Math.min(weekCount - 1, weekIndex));

    if (column < previousColumn + 3) return [];
    previousColumn = column;

    return [{
      key: month.year + '-' + month.name,
      name: month.name.slice(0, 3),
      column: column + 1,
    }];
  });
}

function ContributionCalendarView({ calendar }: { calendar: GitHubContributionCalendarData }) {
  const { weeks, gridStart } = buildWeeks(calendar.days, calendar.rangeStart, calendar.rangeEnd);
  const monthLabels = buildMonthLabels(calendar.months, gridStart, weeks.length);

  return (
    <div className="contribution-panel">
      <div className="contribution-panel-heading">
        <div>
          <strong className="contribution-total">{calendar.totalContributions.toLocaleString('en-US')}</strong>
          <span> contributions in the last six months</span>
        </div>
        <Link
          className="contribution-profile-link"
          href={'https://github.com/' + GITHUB_USERNAME}
          target="_blank"
          rel="noreferrer"
          aria-label={'View ' + GITHUB_USERNAME + ' on GitHub'}
        >
          GitHub <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <p className="contribution-range">
        {formatDisplayDate(calendar.rangeStart, { month: 'short', day: 'numeric', year: 'numeric' })}
        {' — '}
        {formatDisplayDate(calendar.rangeEnd, { month: 'short', day: 'numeric', year: 'numeric' })}
        <span> · Updated from GitHub</span>
      </p>

      <div className="contribution-scroll" role="region" aria-label="Scrollable GitHub contribution calendar" tabIndex={0}>
        <div className="contribution-calendar" style={{ '--week-count': weeks.length } as CSSProperties}>
          <div className="contribution-months" aria-hidden="true">
            {monthLabels.map((month) => (
              <span key={month.key} style={{ gridColumn: month.column + 1 }}>{month.name}</span>
            ))}
          </div>
          <div
            className="contribution-weeks"
            style={{ '--week-count': weeks.length } as CSSProperties}
            role="group"
            aria-label={'Daily contributions from ' + calendar.rangeStart + ' through ' + calendar.rangeEnd}
          >
            {weekdayLabels.map((label, index) => (
              <span
                className="contribution-weekday"
                key={'weekday-' + index}
                aria-hidden="true"
                style={{ gridColumn: 1, gridRow: index + 1 }}
              >
                {label}
              </span>
            ))}
            {weeks.flatMap((week, weekIndex) => week.map((day, weekday) => {
              if (!day) return null;
              const label = formatDisplayDate(day.date, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              }) + ': ' + day.contributionCount + ' ' +
                (day.contributionCount === 1 ? 'contribution' : 'contributions');

              return (
                <button
                  className="contribution-day"
                  key={day.date}
                  type="button"
                  data-level={day.contributionLevel.toLowerCase().replace('_', '-')}
                  data-tooltip={label}
                  style={{ gridColumn: weekIndex + 2, gridRow: weekday + 1 }}
                  aria-label={label}
                />
              );
            }))}
          </div>
        </div>
      </div>

      <ContributionTooltipLayer />

      <div className="contribution-panel-footer">
        <div className="contribution-legend" aria-label="Contribution intensity legend">
          <span>Less</span>
          <i data-level="none" />
          <i data-level="first-quartile" />
          <i data-level="second-quartile" />
          <i data-level="third-quartile" />
          <i data-level="fourth-quartile" />
          <span>More</span>
        </div>
        <p className="contribution-private-note">
          {calendar.includesAnonymizedPrivateContributions
            ? 'Includes anonymized private contributions.'
            : 'Private contributions follow GitHub profile visibility settings.'}
        </p>
      </div>
    </div>
  );
}

export async function GitHubContributionCalendar() {
  const result = await getGitHubContributions();

  if (result.status === 'unavailable') {
    return (
      <div className="contribution-panel contribution-unavailable" role="status">
        <p className="eyebrow">LIVE DATA UNAVAILABLE</p>
        <p>GitHub contributions are temporarily unavailable. Visit the profile for the latest public activity.</p>
        <Link href={'https://github.com/' + GITHUB_USERNAME} target="_blank" rel="noreferrer">
          Open {GITHUB_USERNAME} on GitHub <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return <ContributionCalendarView calendar={result.calendar} />;
}

