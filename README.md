# The Recipeverse

therecipeverse.com, part of the Sparkthunder Interactive family.
Next.js 16, React 19 and Supabase (project "My sparkthunder", schema `recipes`).

## Run it

    npm install
    npm run dev

The public Supabase address and key have built-in defaults, so no setup is needed. See `.env.example`.
`npm test` and `npm run typecheck` check the logic.

## Put it live on Cloudflare

In Cloudflare: Workers & Pages, Create, Import a repository, pick `recipes`.

| Setting | Value |
|---|---|
| Build command | `npm run cf:build` |
| Deploy command | `npm run deploy` |

The first deploy attaches therecipeverse.com and www (see `wrangler.jsonc`). Remove any existing DNS records
for those two names first. The site stays hidden from search engines until you add the build variable
`SITE_INDEXING=true` and redeploy.

## Make yourself a moderator

Create your account on the site, then run this in the Supabase SQL editor:

    insert into recipes.admins (user_id) select id from auth.users where email = 'YOUR EMAIL';

The review queue is at `/admin`.

## Before you open it to search engines

The imported recipes, method text and photos come from Allrecipes. Crediting and linking them, which the site
does, is not the same as having permission to republish. Get permission or replace them with your own first.
`NEXT_PUBLIC_IMPORTED_PHOTOS=off` swaps the photos for drawn covers.

## Data

`scripts/transform.ts` turns the two CSV files into records, `scripts/audit.ts` finds recipes with missing
ingredients, and `scripts/load.ts` loads them. The CSV files are deliberately not in this repository.

Loaded: 1,018 recipes, of which 949 are published and 69 are held for review.
