# Google sign-in and instant publishing

Anyone can read published articles without signing in. A verified Google login is required to create, edit, or delete your own articles and add map nodes. New articles are published immediately; there is no administrator approval queue or writing-time window. PostgreSQL row-level security enforces the same rules.

## Database setup

- For the existing Supabase project, run `supabase/migrations/20261214_google_users_publish_immediately.sql` in its SQL Editor. It removes writing-window requirements from article and child-node policies, requires new articles to be published, and disables the old schedule RPCs.
- After child-node support is installed, run `supabase/migrations/20261220_allow_static_map_parent_nodes.sql` if users need to add children beneath existing static nodes such as clubs. It updates parent validation only; it does not change existing rows or write permissions.
- For child-node deletion, run `supabase/migrations/20261220_allow_own_child_node_deletion.sql`. It allows Google users to delete only their own custom nodes and blocks deleting nodes that still have child nodes, information posts, or reviews attached.
- The migration retains existing article rows, the old writing settings, and `private.writer_allowlist`; none of the retained settings or allowlist rows control writing.
- Existing unpublished articles stay private to their authors. Editing and saving one publishes it. New articles cannot be saved as private drafts.
- For a new project, run `supabase/schema.sql`, which uses the same login-only, instant-publish policy.
- The child-node table is created by `supabase/migrations/20261112_add_school_map_nodes.sql` on existing projects. Run that migration first if it has not been applied yet.

## Student review graph

- For the existing project, run `supabase/migrations/20261214_student_reviews.sql` after the instant-publishing migration, then run `supabase/migrations/20261214_student_reviews_direct_publish.sql`. If the review table and moderation policies were already created, run only the direct-publish migration.
- Reviews remain in their own `student_reviews` table and do not alter `school_articles` or information posts.
- The map has one `후기 둘러보기` node under `학생 후기`. It shows up to five recent public reviews at a time and offers a `더 보기` node; the same detail panel contains the writing form.
- Signed-in Google users can save drafts or publish a review immediately. The administrator review queue has been removed. The upgrade migration preserves older pending/rejected content by changing those rows to private drafts, which their authors can edit and publish themselves.
- Public review cards contain no author name, email, student number, or author ID. The table stores an internal `author_id` for ownership checks; public table grants omit that column, and a restricted RPC returns only the signed-in author's own reviews and statuses.
- On a new project, `supabase/schema.sql` also defines the review table and policies.

## Google OAuth

Enable Google in Supabase Auth and configure it with the Web OAuth Client ID and Client Secret from Google Cloud. Register the deployed site as an authorized JavaScript origin in Google Cloud. Register the Supabase Auth callback URL as the Google OAuth redirect URI. Set the deployed site as the Supabase Site URL and add it to the Supabase redirect URL allowlist.

The client-side `supabase-config.js` contains only the Supabase URL and publishable/anon key. Never place a service-role key, Google Client Secret, or other server secret in browser code or GitHub.

The Google OAuth provider must allow the intended audience. During Google OAuth testing, only listed test users may be able to sign in; configure production audience access when the site is ready for broader use.
