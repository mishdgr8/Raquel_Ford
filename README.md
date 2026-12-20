# Raquel Ford

The Raquel Ford website: a magazine-style blog covering beauty, entertainment, fashion, food and lifestyle, with an admin area for publishing articles, arranging the homepage and releasing the digital magazine.

**Stack:** Next.js (App Router) · React · TypeScript · Supabase (database, auth, PDF storage) · Cloudinary (images) · Vercel (hosting)

## Running it locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` in the project root:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=<cloud name>
   NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=<unsigned upload preset>
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   # Optional
   INSTAGRAM_ACCESS_TOKEN=<token for the Instagram reels strip>
   SUPABASE_SERVICE_ROLE_KEY=<server-only key; never expose it in the browser>
   ```

   The same variables are set in Vercel (Project → Settings → Environment Variables). Set them for both **Production** and **Preview**, otherwise preview deployments can't load content.

3. Start the dev server and open http://localhost:3000:

   ```bash
   npm run dev
   ```

## Project layout

| Path | What's there |
| --- | --- |
| `src/app/(public)` | Public pages: home, articles, categories, search, about, contact |
| `src/app/(admin)/admin` | Admin area: articles, categories, media, comments, newsletter, page builder, settings |
| `src/app/magazine/download/[slug]` | Direct-download link for magazine issues (`latest` = current issue) |
| `src/components/blocks` | Homepage sections (hero, latest articles, magazine promo, banners...) |
| `src/components/admin` | Admin editors, including the page builder and magazine issue editor |
| `src/lib/services` | Data access (Supabase, Cloudinary, WordPress import, Instagram) |
| `src/lib/magazine.ts` | Magazine issues, download links and donation settings |

## Database setup (Supabase)

Run these in the Supabase SQL Editor, in this order:

1. `supabase_setup.sql`: creates the tables.
2. `supabase_magazine_storage.sql`: creates the public `magazines` storage bucket for issue PDFs.
3. `supabase_security_hardening.sql`: **required.** Locks writes down to admin accounts. Edit the admin email in step 1 of the script first. Run it again after re-running either script above.

### Admin accounts

Admin access comes from the `is_admin` flag in a user's **app_metadata**, which users can't change themselves. To make someone an admin, add their email to step 1 of `supabase_security_hardening.sql` and run it. They need to sign out and back in once afterwards.

It's also worth turning off public sign-ups in Supabase (Authentication → Sign In / Providers → "Allow new users to sign up") once the admin accounts exist.

## The magazine section

Configured in **Admin → Page Builder → (home template) → Magazine Promo**:

- **Current issue:** shown first with the NEW RELEASE tag. Upload the PDF here; it's stored in Supabase and downloads directly.
- **Start new issue:** moves the current issue to **Past issues** (still downloadable from the homepage edition buttons) and clears the form for the next one.
- **Donations:** an optional "Support the magazine" strip with online payment links (e.g. Paystack) and/or bank transfer details.

Remember to click **Save Changes**. The homepage refreshes within about a minute.

## Deployment

Pushing to `main` deploys to production on Vercel. Pull requests get a preview deployment.
