# Moghith B K — Portfolio & Admin Console

A modern React application showcasing Moghith B K's professional portfolio, built with TypeScript, Tailwind CSS, and real-time Supabase cloud synchronization.

## Features

- **Public Portfolio**:
  - **Hero**: Clean typographic header, dynamic typewriter role effect, status badges, stats counter, and profile avatar.
  - **About**: Bio narrative and interactive skill cloud tags.
  - **Experience & Education**: Timeline with role tags, locations, organizations, and degree cards.
  - **Projects**: Project showcase cards with live demo and repository links.
  - **Certificates**: Credential cards with issuer details, credential ID, and verification links.
  - **Contact**: Direct communication channels (email, phone, location) and social link pills.

- **Admin Management Console (`#admin`)**:
  - Secure passkey authentication gate.
  - **Profile Tab**: Edit name, title, bio, location, resume URL, animation switches, and upload avatar photos with instant client-side canvas compression.
  - **Experience Tab**: Add, edit, or delete work history entries.
  - **Education Tab**: Add, edit, or delete degree and university records.
  - **Projects Tab**: Manage featured projects, tech tags, links, and thumbnails.
  - **Certificates Tab**: Manage certifications, credential IDs, and proof links.
  - **Contact & Socials Tab**: Update contact channels and add/remove custom social media links.
  - **Database & Backup Tab**: Configure custom Supabase project credentials and export/import full JSON backups.

## Tech Stack

- **Framework**: React 19 + Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React + custom SVGs
- **Backend / Database**: Supabase (@supabase/supabase-js) with real-time listeners

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server on port 3000:
   ```bash
   npm run dev
   ```

3. Build for production:
   ```bash
   npm run build
   ```

## Production Deployment (Vercel)

The public page (`/`) reads portfolio content directly from Supabase with the
publishable key. The admin console (`/admin`, also reachable via `#admin`)
logs in against serverless functions in `api/admin/` and saves through
`POST /api/admin/content`, which writes to Supabase with the service-role key.
Saved changes appear on the public page on next load (instantly, via Realtime,
in already-open tabs). The local Express server (`server.ts`) exposes the same
auth + content endpoints for `npm run dev`.

One-time setup:

1. **Database lockdown:** in Supabase Dashboard -> SQL Editor, run
   `supabase-lockdown.sql`. This drops the old open "public write" policies
   (any visitor could previously edit content) and keeps public read-only
   access. Fresh projects can run `schema.sql` instead, which now creates the
   same locked-down policies.
2. **Environment variables** (Vercel -> Project -> Settings -> Environment
   Variables; see `.env.example`):
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — public client config
     (a production fallback is already built into `src/services/supabase.ts`).
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — server-only; the
     service-role key must never be committed or prefixed with `VITE_`.
   - `ADMIN_PASSWORD` — the `/admin` password (required on Vercel; the
     first-run setup flow only works with the local dev server).
   - `ADMIN_SESSION_SECRET` — long random string signing admin tokens
     (required on Vercel, otherwise admin login returns 503).
3. **Deploy** by pushing to the branch connected to the Vercel project.
   `vercel.json` rewrites direct visits to `/admin` to the SPA entry point.

Admin flow: open `/admin`, enter the password, edit any tab (Profile,
Experience, Education, Projects, Certificates, Contact & Socials), click
Save — the change is written to Supabase via the token-checked API and the
public page fetches it.
