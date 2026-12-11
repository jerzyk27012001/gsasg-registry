-- New case numbers read GSASG-#### instead of MPSR-####.
-- Run once in Supabase -> SQL Editor on a database created from an earlier schema.sql.
-- Existing cases keep their numbers; only new ones change. Safe to run more than once.
create or replace function public.next_case_id() returns text
  language sql volatile security definer set search_path = public as $$
  select case when public.my_role() in ('ini_admin','site_user')
              then 'GSASG-' || nextval('public.case_number_seq')::text end
$$;
