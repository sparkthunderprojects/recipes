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

## Caching

Pages and recipe lists are cached in the R2 bucket `recipes-cache` and refresh within about five minutes.

## Make yourself a moderator

Create your account on the site, then run this in the Supabase SQL editor:

    insert into recipes.admins (user_id) select id from auth.users where email = 'YOUR EMAIL';

The review queue is at `/admin`.

## Recipes

The collection is 58 Recipeverse recipes. They have not been kitchen-tested, and have no photos or
nutrition figures yet.
