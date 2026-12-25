create schema if not exists recipes;
grant usage on schema recipes to anon, authenticated, service_role;

create table recipes.recipes (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  category text not null,
  subcategory text,
  prep_minutes int,
  cook_minutes int,
  extra_minutes int,
  total_minutes int,
  servings int not null default 4 check (servings between 1 and 500),
  yield_text text,
  ingredients jsonb not null,
  steps jsonb not null,
  nutrition jsonb not null default '[]',
  calories int,
  diet text[] not null default '{}',
  allergens text[] not null default '{}',
  ingredient_keys text[] not null default '{}',
  source_rating numeric(2,1),
  source_url text,
  source_name text,
  image_url text,
  avg_rating numeric(3,2),
  review_count int not null default 0,
  status text not null default 'pending' check (status in ('published','pending','rejected')),
  author_id uuid references auth.users(id) on delete set null,
  author_name text,
  created_at timestamptz not null default now(),
  search tsvector not null default ''
);

create function recipes.set_search() returns trigger language plpgsql set search_path = '' as $$
begin
  new.search :=
    setweight(to_tsvector('english', new.title), 'A') ||
    setweight(to_tsvector('english', new.category || ' ' || coalesce(new.subcategory,'')), 'B') ||
    setweight(to_tsvector('english', array_to_string(new.ingredient_keys, ' ')), 'C');
  return new;
end $$;
create trigger recipes_search before insert or update of title, category, subcategory, ingredient_keys
  on recipes.recipes for each row execute function recipes.set_search();

create index on recipes.recipes using gin (search);
create index on recipes.recipes using gin (ingredient_keys);
create index on recipes.recipes using gin (title extensions.gin_trgm_ops);
create index on recipes.recipes (category) where status = 'published';
create index on recipes.recipes (author_id);

create table recipes.admins (user_id uuid primary key references auth.users(id) on delete cascade);

create table recipes.reviews (
  id bigint generated always as identity primary key,
  recipe_id bigint not null references recipes.recipes(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 40),
  rating int not null check (rating between 1 and 5),
  made_it boolean not null default true,
  body text check (char_length(body) <= 2000),
  tweak text check (char_length(tweak) <= 500),
  created_at timestamptz not null default now(),
  unique (recipe_id, user_id)
);
create index on recipes.reviews (user_id);

-- Saved recipes, shopping list, meal plan, pantry and private notes, synced per person.
create table recipes.kitchens (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}' check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);

create function recipes.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from recipes.admins where user_id = (select auth.uid())) $$;

create function recipes.refresh_rating() returns trigger language plpgsql security definer set search_path = '' as $$
declare rid bigint := coalesce(new.recipe_id, old.recipe_id);
begin
  update recipes.recipes set
    avg_rating = (select round(avg(rating), 2) from recipes.reviews where recipe_id = rid),
    review_count = (select count(*) from recipes.reviews where recipe_id = rid)
  where id = rid;
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on recipes.reviews
  for each row execute function recipes.refresh_rating();

alter table recipes.recipes enable row level security;
alter table recipes.reviews enable row level security;
alter table recipes.kitchens enable row level security;
alter table recipes.admins enable row level security;

create policy "read published" on recipes.recipes for select to anon, authenticated
  using (status = 'published' or author_id = (select auth.uid()) or (select recipes.is_admin()));
create policy "admin moderates" on recipes.recipes for update to authenticated
  using ((select recipes.is_admin())) with check ((select recipes.is_admin()));
create policy "read reviews" on recipes.reviews for select to anon, authenticated using (true);
create policy "write own review" on recipes.reviews for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from recipes.recipes r where r.id = recipe_id and r.status = 'published'));
create policy "edit own review" on recipes.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own or admin" on recipes.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select recipes.is_admin()));
create policy "own kitchen" on recipes.kitchens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "see own admin row" on recipes.admins for select to authenticated using (user_id = (select auth.uid()));

grant select on recipes.recipes, recipes.reviews to anon, authenticated;
grant update (status) on recipes.recipes to authenticated;
grant insert (recipe_id, author_name, rating, made_it, body, tweak) on recipes.reviews to authenticated;
grant update (author_name, rating, made_it, body, tweak) on recipes.reviews to authenticated;
grant delete on recipes.reviews to authenticated;
grant select, insert, update, delete on recipes.kitchens to authenticated;
grant select on recipes.admins to authenticated;
grant all on all tables in schema recipes to service_role;

create type recipes.card as (
  id bigint, slug text, title text, category text, subcategory text, total_minutes int, servings int,
  source_rating numeric, avg_rating numeric, review_count int, image_url text, diet text[], calories int, total bigint
);

create function recipes.search(
  q text default null, p_category text default null, p_max_minutes int default null, p_max_calories int default null,
  p_diet text default null, p_without text[] default '{}', p_allergen_free text[] default '{}',
  p_sort text default 'best', p_limit int default 24, p_offset int default 0
) returns setof recipes.card language sql stable set search_path = '' as $$
  with term as (
    select nullif(btrim(left(q, 100)), '') as t
  ), hits as (
    select r.*,
      case when term.t is null then 0 else
        pg_catalog.ts_rank(r.search, pg_catalog.websearch_to_tsquery('english', term.t))
        + extensions.word_similarity(term.t, r.title) end as relevance
    from recipes.recipes r, term
    where r.status = 'published'
      and (term.t is null
        or r.search @@ pg_catalog.websearch_to_tsquery('english', term.t)
        or extensions.word_similarity(term.t, r.title) > 0.45)
      and (p_category is null or r.category = p_category)
      and (p_max_minutes is null or r.total_minutes <= p_max_minutes)
      and (p_max_calories is null or r.calories <= p_max_calories)
      and (p_diet is null or r.diet @> array[p_diet])
      and not (r.ingredient_keys && coalesce(p_without, '{}'))
      and not (r.allergens && coalesce(p_allergen_free, '{}'))
  )
  select id, slug, title, category, subcategory, total_minutes, servings, source_rating, avg_rating, review_count,
         image_url, diet, calories, count(*) over ()
  from hits
  order by
    case when p_sort = 'best' then relevance end desc nulls last,
    case when p_sort = 'quick' then total_minutes end asc nulls last,
    case when p_sort = 'light' then calories end asc nulls last,
    case when p_sort = 'new' then created_at end desc nulls last,
    coalesce(avg_rating, source_rating) desc nulls last,
    (image_url is not null) desc,
    pg_catalog.md5(slug)
  limit least(greatest(p_limit, 1), 60) offset least(greatest(p_offset, 0), 5000)
$$;

create type recipes.pantry_hit as (
  id bigint, slug text, title text, category text, subcategory text, total_minutes int, servings int,
  source_rating numeric, avg_rating numeric, review_count int, image_url text, diet text[], calories int,
  have_count int, need_count int, missing text[]
);

-- Ranks recipes by how few ingredients are missing. Staples never count.
create function recipes.pantry_match(p_have text[], p_staples text[] default '{}', p_limit int default 36)
returns setof recipes.pantry_hit language sql stable set search_path = '' as $$
  select r.id, r.slug, r.title, r.category, r.subcategory, r.total_minutes, r.servings, r.source_rating,
         r.avg_rating, r.review_count, r.image_url, r.diet, r.calories,
         m.have_count, m.need_count, m.missing
  from recipes.recipes r
  cross join lateral (
    select count(*) filter (where k = any(p_have))::int as have_count,
           count(*)::int as need_count,
           coalesce(array_agg(k) filter (where not (k = any(p_have))), '{}') as missing
    from unnest(r.ingredient_keys) k
    where not (k = any(coalesce(p_staples, '{}')))
  ) m
  where r.status = 'published' and r.ingredient_keys && p_have and m.have_count > 0
  order by cardinality(m.missing), m.have_count desc, coalesce(r.avg_rating, r.source_rating) desc nulls last
  limit least(greatest(p_limit, 1), 60)
$$;

create function recipes.pantry_options() returns table (name text, uses bigint)
language sql stable set search_path = '' as $$
  select k, count(*) from recipes.recipes r, unnest(r.ingredient_keys) k
  where r.status = 'published' group by k having count(*) >= 4 order by count(*) desc, k
$$;

-- Community submissions always arrive as "pending".
create function recipes.submit_recipe(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); s text; t text := btrim(p->>'title');
begin
  if uid is null then raise exception 'Sign in to submit a recipe'; end if;
  if char_length(coalesce(t,'')) not between 3 and 100 then raise exception 'Give the recipe a title of 3 to 100 characters'; end if;
  if jsonb_typeof(p->'ingredients') is distinct from 'array' or jsonb_array_length(p->'ingredients') not between 1 and 60 then raise exception 'Add between 1 and 60 ingredients'; end if;
  if jsonb_typeof(p->'steps') is distinct from 'array' or jsonb_array_length(p->'steps') not between 1 and 40 then raise exception 'Add between 1 and 40 steps'; end if;
  if pg_column_size(p) > 40000 then raise exception 'That recipe is too long'; end if;
  if (p->>'category') not in ('Desserts','Sides','Meat and poultry','Salads','Drinks','World kitchen','Appetizers and snacks','Bread','Main dishes','Breakfast and brunch','Soups and stews','Seafood') then raise exception 'Pick a category'; end if;
  if (select count(*) from recipes.recipes where author_id = uid and status = 'pending') >= 5 then raise exception 'You already have 5 recipes waiting for review'; end if;
  s := btrim(regexp_replace(lower(t), '[^a-z0-9]+', '-', 'g'), '-') || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  insert into recipes.recipes (slug, title, category, total_minutes, servings, ingredients, steps, diet, allergens, ingredient_keys, status, author_id, author_name)
  values (s, t, p->>'category', least(greatest((p->>'total_minutes')::int, 1), 10080), coalesce((p->>'servings')::int, 4),
    p->'ingredients', p->'steps',
    array(select jsonb_array_elements_text(coalesce(p->'diet','[]'))),
    array(select jsonb_array_elements_text(coalesce(p->'allergens','[]'))),
    array(select jsonb_array_elements_text(coalesce(p->'ingredient_keys','[]'))),
    'pending', uid, left(coalesce(nullif(btrim(p->>'author_name'),''), 'A home cook'), 40));
  return s;
end $$;

revoke execute on all functions in schema recipes from public, anon, authenticated;
grant execute on function recipes.search, recipes.pantry_match, recipes.pantry_options, recipes.is_admin to anon, authenticated;
grant execute on function recipes.submit_recipe to authenticated;
