-- Run once on the ICC site's PostgreSQL database. All instants are UTC.
begin;
create table if not exists icc_demo_codes (
  id uuid primary key,
  slot timestamptz not null,
  lead jsonb not null,
  booking_id uuid not null unique,
  digest text not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists icc_demo_limits (
  bucket text primary key,
  hits integer not null,
  expires_at timestamptz not null
);
-- Website enquiries and demos share a ClickUp delivery record.
create table if not exists icc_leads (
  id uuid primary key,
  contact_delivery text unique,
  lead jsonb not null,
  state text not null check (state in ('enquiry','creating','confirmed','moving','cancelling','cancelled')),
  slot timestamptz,
  meeting_id text,
  join_url text,
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  task_id text,
  crm_review boolean not null default false,
  crm_pending boolean not null default true,
  guest_pending boolean not null default false,
  host_pending boolean not null default false,
  remind boolean not null default false,
  check ((state = 'enquiry') = (contact_delivery is not null)),
  check ((state = 'enquiry') = (slot is null)),
  check (state in ('enquiry','creating') or (meeting_id is not null and join_url is not null))
);
-- NULL means a host block. During a move, hold both slots until Zoom confirms.
create table if not exists icc_demo_slots (
  slot timestamptz primary key,
  booking uuid references icc_leads(id)
);
create index if not exists icc_demo_slots_booking on icc_demo_slots(booking);
commit;
