-- Run this once in your Supabase project: Dashboard -> SQL Editor -> New query -> paste -> Run

create table if not exists app_state (
  user_id uuid references auth.users(id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz default now(),
  primary key (user_id, key)
);

-- Row Level Security: each person can only ever read/write their own rows.
alter table app_state enable row level security;

create policy "Users can read their own data"
  on app_state for select
  using (auth.uid() = user_id);

create policy "Users can insert their own data"
  on app_state for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own data"
  on app_state for update
  using (auth.uid() = user_id);
