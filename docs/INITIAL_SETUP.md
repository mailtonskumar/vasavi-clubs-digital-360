# Initial Supabase setup

## 1. Create the project

Create a Supabase project and keep its database password in a password manager.

## 2. Run the migration

Open SQL Editor and run:

`supabase/migrations/0001_initial_schema.sql`

## 3. Create the first Auth user

In Supabase Dashboard:
- Authentication > Users
- Add user
- Enter the Governor's approved email
- Set a temporary strong password
- Confirm the user according to your Auth settings

Copy the user's UUID.

## 4. Create the organization and district

Run this SQL in SQL Editor, replacing values as required:

```sql
insert into public.organizations (name, organization_code)
values ('Vasavi Clubs International', 'VASAVI')
on conflict (organization_code) do nothing;

insert into public.districts (organization_id, name, district_code)
select id, 'District V205A', 'V205A'
from public.organizations
where organization_code = 'VASAVI'
on conflict (organization_id, district_code) do nothing;
```

## 5. Assign the Governor role

Replace `PASTE_AUTH_USER_UUID_HERE` with the Auth user's UUID:

```sql
insert into public.user_role_assignments
  (user_id, role, district_id)
select
  'PASTE_AUTH_USER_UUID_HERE'::uuid,
  'GOVERNOR',
  d.id
from public.districts d
where d.district_code = 'V205A'
  and d.organization_id = (
    select id from public.organizations where organization_code = 'VASAVI'
  );
```

Only perform this privileged operation after the appointment is authorized.

## 6. Add initial regions and clubs

Example only. Replace the sample region and club with officially approved records.

```sql
insert into public.regions (district_id, name, region_code)
select id, 'Region VII', 'R7'
from public.districts
where district_code = 'V205A'
on conflict (district_id, region_code) do nothing;

insert into public.clubs (region_id, name, club_code)
select id, 'Vasavi Club Unity Atmakur', '3994'
from public.regions
where region_code = 'R7'
on conflict (region_id, club_code) do nothing;
```

Verify that the region and club are official and correctly assigned before using these records.

## 7. Configure frontend environment

Copy `.env.example` to `.env.local` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Use the publishable key, never the secret key.

## 8. Run the app

```bash
npm install
npm run dev
```

Sign in with the Governor Auth account.

## Important limitation

The first release provides read-only Governor dashboards. Add authorized, tested write policies and administrative screens in later migrations before allowing users to create or modify organization data.
