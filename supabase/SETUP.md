# SubGuard — Supabase Setup Guide

SubGuard runs in **Guest-First Local Mode** without any backend setup. When you are ready to enable Cloud Sync, cross-device receipt backups, Google/Email Magic Link sign-in, and automated email reminders:

## 1. Create a Supabase Project
1. Create a free project in [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor** -> **New Query**.
3. Paste the full contents of `supabase/schema.sql` and click **Run**.
   - This creates `profiles`, `subscriptions`, and `warranties`, enables strict RLS policies, adds `on_auth_user_created` and `updated_at` triggers, and provisions the private `receipts` Storage bucket.

## 2. Configure Authentication Providers
1. Go to **Authentication** -> **URL Configuration**:
   - **Site URL**: `http://localhost:3000` (or your production domain, e.g. `https://subguard.vercel.app`)
   - **Redirect URLs**: Add `http://localhost:3000/auth/callback` and `https://your-domain.com/auth/callback`
2. Go to **Authentication** -> **Providers**:
   - **Email**: Enabled (supports Magic Link OTP).
   - **Google**: Enable and paste your Google Cloud OAuth Client ID & Client Secret.

## 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your project keys from **Project Settings** -> **API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Restart `npm run dev`. The top Guest banner and Settings page will automatically unlock Google OAuth & Email Magic Link login with atomic Guest-to-Cloud migration.
