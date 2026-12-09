# Stefon Kye — Portfolio

A Next.js App Router portfolio shell for `stefonkye.tech`, built with TypeScript, Tailwind CSS, Motion for React, Lucide, and Simple Icons.

## Development

```bash
npm install
npm run dev
```

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Structure

- `src/app/` — route pages, metadata, and global styles
- `src/components/` — navigation, spotlight glass, atmospheric background, technology pills, project cards
- `src/lib/projects.ts` — typed project content and case-study evidence boundaries

Project records distinguish private, public, and pending repositories and avoid unsupported metrics or acceptance claims.

## GitHub contributions setup

The homepage reads the GitHub contributions calendar for stefonkye from June 1, 2026 through the current UTC date using GraphQL contributionsCollection.contributionCalendar. It requests only daily counts, dates, levels, the period total, and GitHub's aggregate restricted-contribution count. It does not request repository names, code, or repository metadata. The server-side cache refreshes hourly.

Create a GitHub personal access token (classic) with only the read:user scope; do not grant the repo scope. GitHub's GraphQL documentation says private/internal contribution totals are available with read:user, and profile settings control whether those totals are included. When enabled, GitHub returns anonymized counts without private repository details.

For local WSL development, enter the token into a hidden prompt and write it to the ignored .env.local file:

    cd "/mnt/c/Users/Dizzy/.cursor/projects/My Portfolio"
    umask 077
    read -rsp "GitHub token: " GH_TOKEN
    printf '\n'
    printf 'GITHUB_TOKEN=%s\n' "$GH_TOKEN" > .env.local
    unset GH_TOKEN
    npm run dev

Do not add a NEXT_PUBLIC_ prefix or commit .env.local. If the variable is absent or GitHub is unavailable, the section displays an unavailable state instead of placeholder activity.

For Vercel, add GITHUB_TOKEN under Project Settings → Environment Variables for the required deployment environments, then redeploy. Keep the value server-side and do not expose it to the browser.
