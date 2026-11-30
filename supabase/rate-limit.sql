-- Had kadar untuk tindakan pentadbiran pengguna dalam Edge Function user-admin.
-- Selamat dijalankan berulang kali (idempotent).
--
-- Jalankan di Supabase SQL Editor atau `supabase db push` sebelum
-- mendploy semula fungsi user-admin.

create table if not exists public.ar_rahnu_action_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  hits integer not null default 1
);

alter table public.ar_rahnu_action_rate_limits enable row level security;

-- Tiada dasar untuk anon/authenticated: hanya service_role yang mengaksesnya.
revoke all on table public.ar_rahnu_action_rate_limits from public, anon, authenticated;
grant all on table public.ar_rahnu_action_rate_limits to service_role;

create or replace function public.ar_rahnu_check_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_now timestamptz := now();
  v_start timestamptz;
  v_hits integer;
begin
  if p_bucket is null or length(p_bucket) > 200
     or p_limit is null or p_limit < 1 or p_limit > 1000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Parameter had kadar tidak sah.';
  end if;

  select window_start, hits into v_start, v_hits
  from public.ar_rahnu_action_rate_limits
  where bucket = p_bucket
  for update;

  if v_start is null or v_now >= v_start + make_interval(secs => p_window_seconds) then
    insert into public.ar_rahnu_action_rate_limits (bucket, window_start, hits)
    values (p_bucket, v_now, 1)
    on conflict (bucket) do update
      set window_start = excluded.window_start, hits = 1;
    return true;
  end if;

  if v_hits >= p_limit then
    return false;
  end if;

  update public.ar_rahnu_action_rate_limits
  set hits = hits + 1
  where bucket = p_bucket;
  return true;
end;
$$;

revoke all on function public.ar_rahnu_check_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.ar_rahnu_check_rate_limit(text, integer, integer)
  to service_role;

-- Bersihkan bucket lama secara berkala (boleh dijalankan oleh cron/service_role).
create or replace function public.ar_rahnu_prune_rate_limits()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_deleted integer;
begin
  delete from public.ar_rahnu_action_rate_limits
  where window_start < now() - interval '1 day';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.ar_rahnu_prune_rate_limits() from public, anon, authenticated;
grant execute on function public.ar_rahnu_prune_rate_limits() to service_role;

notify pgrst, 'reload schema';
