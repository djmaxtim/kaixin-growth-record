-- 开心成长记录（安卓 APK 多人实时协同）Supabase 建表脚本
-- 在 Supabase 控制台 -> SQL Editor 中粘贴本脚本并点击 Run 即可

create table if not exists public.kaixin_families (
  family_code text primary key,
  payload jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at bigint not null default 0,
  updated_by text not null default ''
);

-- 开启行级安全并允许家庭成员通过共享码读写（免登录模式）
alter table public.kaixin_families enable row level security;

drop policy if exists "Allow family anon read" on public.kaixin_families;
create policy "Allow family anon read"
  on public.kaixin_families
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow family anon insert" on public.kaixin_families;
create policy "Allow family anon insert"
  on public.kaixin_families
  for insert
  to anon, authenticated
  with check (char_length(family_code) >= 4);

drop policy if exists "Allow family anon update" on public.kaixin_families;
create policy "Allow family anon update"
  on public.kaixin_families
  for update
  to anon, authenticated
  using (true)
  with check (char_length(family_code) >= 4);

-- 开启 Realtime 实时推送（确保一人编辑后其他人 1 秒内收到更新）
alter table public.kaixin_families replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'kaixin_families'
  ) then
    alter publication supabase_realtime add table public.kaixin_families;
  end if;
end $$;
