# Quarry Truck Monitoring

React + Vite frontend backed by Supabase for authentication and shared application data.

## Configure Supabase

Create a `.env` file in this folder (next to `package.json`) with the project URL and the project's public anon/publishable key:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

Use the values from the Supabase project's API settings. Never put a `service_role` key in this frontend. `.env` is ignored by Git; restart Vite after changing it.

Before signing in, apply the database schema, create the initial confirmed user, disable public sign-ups, and deploy the `admin-users` Edge Function. See the Supabase dashboard setup checklist in the project handoff.

## Run locally

Install Node.js 18+, then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Add users through the admin interface after the initial administrator account has been created in Supabase.

## Build

Run `npm run build`, then serve the generated `dist/` directory with a static host configured to route application URLs to `index.html`.
