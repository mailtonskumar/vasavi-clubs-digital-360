-- Vasavi Clubs Digital 360°
-- Initial schema: organization, district, region, club, profiles and role assignments.
-- Run this migration in Supabase SQL Editor.
-- IMPORTANT: Do not disable RLS or expose secret/service_role keys in browser code.

create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organization_code text not null unique,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null,
  district_code text not null,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, district_code)
);

create table if not exists public.regions (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null references public.districts(id),
  name text not null,
  region_code text not null,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (district_id, region_code)
);

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references public.regions(id),
  name text not null,
  club_code text not null,
  charter_date date,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (region_id, club_code)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  mobile_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A user may hold more than one role, each limited to an explicit scope.
create table if not exists public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in (
    'PLATFORM_ADMIN',
    'GOVERNOR',
    'DISTRICT_SECRETARY',
    'DISTRICT_TREASURER',
    'REGIONAL_CHAIRMAN',
    'REGIONAL_SECRETARY',
    'REGIONAL_TREASURER',
    'CLUB_PRESIDENT',
    'CLUB_SECRETARY',
    'CLUB_TREASURER',
    'CLUB_MEMBER'
  )),
  district_id uuid references public.districts(id),
  region_id uuid references public.regions(id),
  club_id uuid references public.clubs(id),
  starts_on date not null default current_date,
  ends_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  check (
    (role = 'PLATFORM_ADMIN' and district_id is null and region_id is null and club_id is null)
    or (role in ('GOVERNOR', 'DISTRICT_SECRETARY', 'DISTRICT_TREASURER')
        and district_id is not null and region_id is null and club_id is null)
    or (role in ('REGIONAL_CHAIRMAN', 'REGIONAL_SECRETARY', 'REGIONAL_TREASURER')
        and district_id is not null and region_id is not null and club_id is null)
    or (role in ('CLUB_PRESIDENT', 'CLUB_SECRETARY', 'CLUB_TREASURER', 'CLUB_MEMBER')
        and district_id is not null and region_id is not null and club_id is not null)
  )
);

create index if not exists idx_districts_org on public.districts(organization_id);
create index if not exists idx_regions_district on public.regions(district_id);
create index if not exists idx_clubs_region on public.clubs(region_id);
create index if not exists idx_role_user_active on public.user_role_assignments(user_id, is_active);
create index if not exists idx_role_district on public.user_role_assignments(district_id);
create index if not exists idx_role_region on public.user_role_assignments(region_id);
create index if not exists idx_role_club on public.user_role_assignments(club_id);

-- Create a profile automatically when an Auth user is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(coalesce(new.email, 'New User'), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Security helper functions. SECURITY DEFINER lets the functions check role
-- assignments without recursive RLS evaluation. They expose only boolean results.
create or replace function public.has_district_access(p_district_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_role_assignments a
    where a.user_id = (select auth.uid())
      and a.is_active = true
      and (a.ends_on is null or a.ends_on >= current_date)
      and a.starts_on <= current_date
      and (
        a.role = 'PLATFORM_ADMIN'
        or (a.role in ('GOVERNOR', 'DISTRICT_SECRETARY', 'DISTRICT_TREASURER')
            and a.district_id = p_district_id)
      )
  );
$$;

create or replace function public.has_region_access(p_region_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.regions r
    join public.user_role_assignments a
      on a.user_id = (select auth.uid())
     and a.is_active = true
     and (a.ends_on is null or a.ends_on >= current_date)
     and a.starts_on <= current_date
    where r.id = p_region_id
      and (
        a.role = 'PLATFORM_ADMIN'
        or (a.role in ('GOVERNOR', 'DISTRICT_SECRETARY', 'DISTRICT_TREASURER')
            and a.district_id = r.district_id)
        or (a.role in ('REGIONAL_CHAIRMAN', 'REGIONAL_SECRETARY', 'REGIONAL_TREASURER')
            and a.region_id = r.id)
      )
  );
$$;

create or replace function public.has_club_access(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.clubs c
    join public.regions r on r.id = c.region_id
    join public.user_role_assignments a
      on a.user_id = (select auth.uid())
     and a.is_active = true
     and (a.ends_on is null or a.ends_on >= current_date)
     and a.starts_on <= current_date
    where c.id = p_club_id
      and (
        a.role = 'PLATFORM_ADMIN'
        or (a.role in ('GOVERNOR', 'DISTRICT_SECRETARY', 'DISTRICT_TREASURER')
            and a.district_id = r.district_id)
        or (a.role in ('REGIONAL_CHAIRMAN', 'REGIONAL_SECRETARY', 'REGIONAL_TREASURER')
            and a.region_id = r.id)
        or (a.role in ('CLUB_PRESIDENT', 'CLUB_SECRETARY', 'CLUB_TREASURER', 'CLUB_MEMBER')
            and a.club_id = c.id)
      )
  );
$$;

-- Enable RLS on every table exposed to the application.
alter table public.organizations enable row level security;
alter table public.districts enable row level security;
alter table public.regions enable row level security;
alter table public.clubs enable row level security;
alter table public.profiles enable row level security;
alter table public.user_role_assignments enable row level security;

-- Minimal grants for authenticated application users.
grant usage on schema public to authenticated;
grant select on public.organizations, public.districts, public.regions,
  public.clubs, public.profiles, public.user_role_assignments to authenticated;

-- Profile: users can read and update only their own profile.
create policy "profile_read_own"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "profile_update_own"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Users can read their own role assignments only.
create policy "role_assignments_read_own"
on public.user_role_assignments for select to authenticated
using (user_id = (select auth.uid()));

-- Organization is visible when the user has a district assignment within it.
create policy "organizations_read_assigned"
on public.organizations for select to authenticated
using (
  exists (
    select 1
    from public.districts d
    where d.organization_id = organizations.id
      and public.has_district_access(d.id)
  )
);

create policy "districts_read_assigned"
on public.districts for select to authenticated
using (public.has_district_access(id));

create policy "regions_read_assigned"
on public.regions for select to authenticated
using (public.has_region_access(id));

create policy "clubs_read_assigned"
on public.clubs for select to authenticated
using (public.has_club_access(id));

-- No browser-side INSERT/DELETE/role assignment policies are provided yet.
-- Initial hierarchy and privileged roles are provisioned by the project owner
-- in the Supabase SQL Editor. Add scoped write policies in later migrations.
