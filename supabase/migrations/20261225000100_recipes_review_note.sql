-- Why a recipe is being held back, shown to moderators.
alter table recipes.recipes add column review_note text;
