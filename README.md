# Vasavi Clubs Digital 360°

An open-source community-service project to support the administration of Vasavi Clubs.

## Initial release

- React + TypeScript + Vite
- Supabase Auth and PostgreSQL
- Row Level Security policies for district-scoped read access
- Governor dashboard (initial read-only release)
- Installable PWA foundation

## Prerequisites

- Node.js LTS
- npm
- Git
- Supabase account

## Run locally

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local` with the Supabase Project URL and publishable key.

```bash
npm run dev
```

Open the local URL shown by Vite.

## Database setup

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase/migrations/0001_initial_schema.sql`.
4. Create an Auth user from Authentication > Users.
5. Copy the Auth user's UUID.
6. Use the SQL Editor to provision the initial organization, district, region/club records and Governor assignment.

See `docs/INITIAL_SETUP.md`.

## Security notes

- Only the Supabase publishable key belongs in `.env.local` for this frontend.
- Never put a Supabase secret/service-role key in frontend code or GitHub.
- RLS must remain enabled.
- Do not enable public self-registration for privileged roles.
- The first release intentionally has no browser-side write policies for organizational records.
- Review and test all policies before production use.

## License

MIT. See `LICENSE`. Official Vasavi Clubs names, logos, trademarks and member data remain subject to their owners' permissions and applicable policies.
