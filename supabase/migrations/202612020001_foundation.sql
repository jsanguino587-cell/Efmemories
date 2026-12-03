create extension if not exists pgcrypto;

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.universes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  map_mode text not null default 'fictional' check (map_mode in ('real', 'fictional')),
  map_config jsonb not null default '{}'::jsonb,
  fictional_time jsonb not null default '{"date":"16-10","hour":21,"minute":42}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  genre text,
  synopsis text,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.world_locations (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  name text not null,
  description text,
  latitude double precision,
  longitude double precision,
  map_x double precision,
  map_y double precision,
  created_at timestamptz not null default now()
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text,
  personality jsonb not null default '{}'::jsonb,
  visual_reference jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'inactive', 'missing', 'deceased')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.character_states (
  character_id uuid primary key references public.characters(id) on delete cascade,
  location_id uuid references public.world_locations(id),
  latitude double precision,
  longitude double precision,
  map_x double precision,
  map_y double precision,
  mood text,
  emotional_state jsonb not null default '{}'::jsonb,
  activity text,
  availability text not null default 'available',
  awake boolean not null default true,
  state_updated_at timestamptz not null default now()
);

create table if not exists public.character_knowledge (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  universe_id uuid not null references public.universes(id) on delete cascade,
  fact_key text not null,
  content text not null,
  knowledge_type text not null check (knowledge_type in ('direct', 'communicated', 'investigated', 'inherited', 'belief', 'suspicion', 'secret')),
  source text,
  certainty double precision not null default 1 check (certainty >= 0 and certainty <= 1),
  confidentiality text not null default 'private',
  acquired_at timestamptz not null default now()
);

create table if not exists public.character_relationships (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  source_character_id uuid not null references public.characters(id) on delete cascade,
  target_character_id uuid not null references public.characters(id) on delete cascade,
  relationship_type text,
  trust_score double precision not null default 0,
  affection_score double precision not null default 0,
  respect_score double precision not null default 0,
  hostility_score double precision not null default 0,
  loyalty_score double precision not null default 0,
  suspicion_score double precision not null default 0,
  updated_at timestamptz not null default now(),
  unique (source_character_id, target_character_id)
);

create table if not exists public.world_events (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  story_id uuid references public.stories(id) on delete set null,
  event_type text not null,
  title text not null,
  description text,
  fictional_timestamp jsonb,
  location_id uuid references public.world_locations(id),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.vortex_posts (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  author_character_id uuid references public.characters(id) on delete set null,
  author_user_id uuid references auth.users(id) on delete set null,
  text text not null,
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'friends', 'private', 'group')),
  fictional_timestamp jsonb,
  location_id uuid references public.world_locations(id),
  is_ai_generated boolean not null default false,
  source_event_id uuid references public.world_events(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  universe_id uuid not null references public.universes(id) on delete cascade,
  story_id uuid references public.stories(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  sender_user_id uuid references auth.users(id) on delete set null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  fictional_timestamp jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.sync_metadata (
  entity_type text not null,
  entity_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  local_revision bigint not null default 0,
  remote_revision bigint not null default 0,
  local_updated_at timestamptz,
  remote_updated_at timestamptz,
  sync_state text not null default 'local' check (sync_state in ('local', 'pending', 'synced', 'conflict')),
  primary key (entity_type, entity_id)
);

alter table public.user_profiles enable row level security;
alter table public.universes enable row level security;
alter table public.stories enable row level security;
alter table public.world_locations enable row level security;
alter table public.characters enable row level security;
alter table public.character_states enable row level security;
alter table public.character_knowledge enable row level security;
alter table public.character_relationships enable row level security;
alter table public.world_events enable row level security;
alter table public.vortex_posts enable row level security;
alter table public.chat_messages enable row level security;
alter table public.sync_metadata enable row level security;

create policy "profiles are self managed" on public.user_profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "universes are owner managed" on public.universes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "stories follow universe ownership" on public.stories for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "locations follow universe ownership" on public.world_locations for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "characters follow universe ownership" on public.characters for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid())) with check (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "character states follow universe ownership" on public.character_states for all using (exists (select 1 from public.characters c join public.universes u on u.id = c.universe_id where c.id = character_id and u.owner_id = auth.uid()));
create policy "character knowledge follows universe ownership" on public.character_knowledge for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "relationships follow universe ownership" on public.character_relationships for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "world events follow universe ownership" on public.world_events for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "vortex follows universe ownership" on public.vortex_posts for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid())) with check (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "chat follows universe ownership" on public.chat_messages for all using (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid())) with check (exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = auth.uid()));
create policy "sync metadata is self managed" on public.sync_metadata for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create or replace function public.create_profile_for_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_user();
