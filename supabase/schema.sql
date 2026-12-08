-- Table unique : séances, pesées et cardio, chacune liée à son utilisateur.
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('seance', 'poids', 'cardio')),
  date date not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists entries_user_date_idx on public.entries (user_id, date);

-- Accès de l'API pour les utilisateurs connectés (les règles ci-dessous
-- limitent ensuite chacun à ses propres lignes).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.entries to authenticated;

-- Chaque utilisateur ne voit et ne modifie que ses propres données.
alter table public.entries enable row level security;

create policy "lecture de ses entrées" on public.entries
  for select using (auth.uid() = user_id);
create policy "ajout de ses entrées" on public.entries
  for insert with check (auth.uid() = user_id);
create policy "modification de ses entrées" on public.entries
  for update using (auth.uid() = user_id);
create policy "suppression de ses entrées" on public.entries
  for delete using (auth.uid() = user_id);
