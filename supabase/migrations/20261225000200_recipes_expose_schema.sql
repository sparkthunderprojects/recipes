-- Make the schema reachable through the API, alongside the other apps in this project.
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, elixir, homeverb, roomverb, recipes';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
