-- ที่พักข้อความสลิปของแอปจดจากสลิป: วางทั้งหมดใน Supabase > SQL Editor แล้วกด Run (รันซ้ำได้)
create table if not exists public.slip_inbox (
  id bigint generated always as identity primary key,
  box text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists slip_inbox_box on public.slip_inbox (box, id);
-- ปิดการเข้าถึงตารางตรงๆ ต้องผ่านฟังก์ชันที่รู้รหัสกล่องเท่านั้น
alter table public.slip_inbox enable row level security;
revoke all on public.slip_inbox from anon, authenticated;

create or replace function public.slip_put(k text, t text) returns void
language plpgsql security definer set search_path = '' as $$
declare b text;
begin
  if k is null or length(k) <> 48 or t is null or length(t) > 4000 or length(trim(t)) = 0 then
    raise exception 'bad input';
  end if;
  b := encode(sha256(convert_to(k, 'UTF8')), 'hex');
  -- ลบของค้างเกิน 7 วัน
  delete from public.slip_inbox where created_at < now() - interval '7 days';
  if (select count(*) from public.slip_inbox) >= 1000 then raise exception 'inbox full'; end if;
  if not exists (select 1 from public.slip_inbox where box = b and body = t) then
    insert into public.slip_inbox (box, body) values (b, t);
  end if;
end $$;

create or replace function public.slip_list(k text) returns table (id bigint, body text)
language sql security definer set search_path = '' as $$
  select i.id, i.body from public.slip_inbox i
  where i.box = encode(sha256(convert_to(k, 'UTF8')), 'hex') order by i.id limit 100
$$;

create or replace function public.slip_done(k text, ids bigint[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.slip_inbox i
  where i.box = encode(sha256(convert_to(k, 'UTF8')), 'hex') and i.id = any(ids)
$$;

revoke execute on function public.slip_put(text, text), public.slip_list(text), public.slip_done(text, bigint[]) from public, authenticated;
grant execute on function public.slip_put(text, text), public.slip_list(text), public.slip_done(text, bigint[]) to anon;
