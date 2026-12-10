# Medrak menu

Arabic and English café menu, with a Supabase-backed dashboard for managing the Medrak catalog.

## Run locally

Use Node.js 20.19+ or 22.12+. Copy .env.example to .env and add the Supabase project URL and publishable key. Run npm ci, then npm run dev. Run npm run build to generate the static site in dist/.

- / is a standalone catalog preview.
- /menu/ reads the published menu for the main branch. An explicit ?branch=slug selects another active branch.
- /admin/ uses Supabase passwordless authentication and an editor allowlist.
- The Supabase migration is for a new database. It has already been applied in the current Medrak project.
- The preview catalog includes provisional dessert prices and calories. Review those in the dashboard before publishing.

The original menu images and fonts are stored in UTF-8 asset bundles. The build restores the image and font files locally before running Vite. The bundles contain no credentials.
