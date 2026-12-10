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

## Loyalty development preview

Run npm run dev and open /?demo. The customer card, cashier and rule settings are linked from /loyalty/?demo. This dev-only mode stores test cards and receipts in the same browser. The production build excludes the demo adapter.

The loyalty SQL migration has isolated tables and a versioned rule. The initial eligible products and rewards are examples. Apply it in a Supabase test project after the menu migration. Enable VITE_MEDRAK_LOYALTY=1 only in an environment where the migration is active. Existing menu editors can configure loyalty and act as cashiers. Grant dedicated staff by inserting their existing Supabase Auth user IDs into medrak_loyalty.staff from the project administration environment.

Apple Wallet, Google Wallet and phone recovery are pending. For live launch, configure an application-side enrollment rate limit, wallet issuer credentials, and authenticated cashier access. Customers' Wallet provider QR payloads should use the medrak:<card UUID> format without the private view key.
