# Agent skills

The following skill instructions were reviewed before applying their guidance to NEXA:

- `frontend-design` from `anthropics/skills`
- `react-best-practices` from `vercel-labs/agent-skills`
- `supabase-postgres-best-practices` from `supabase/agent-skills`
- `taste-skill` from `Leonxlnx/taste-skill`

The implementation follows the relevant guidance for mobile-first composition, accessible motion, React lifecycle correctness, Supabase RLS and server-side authorization, and restrained visual hierarchy.

## Install locally

Run these commands from the repository root in a shell with npm and GitHub access:

```bash
npx skills add anthropics/skills --skill frontend-design
npx skills add vercel-labs/agent-skills
npx skills add supabase/agent-skills
npx skills add https://github.com/Leonxlnx/taste-skill
```

The skills CLI could not be executed from this hosted editing session because it has no outbound npm/GitHub shell access. The skill instructions were reviewed and used; this file preserves the exact install commands for the local repository environment.
