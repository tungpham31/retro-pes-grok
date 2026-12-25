create table if not exists playtime (
  username_key text primary key,
  username text not null,
  total_seconds integer not null default 0,
  last_heartbeat_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists playtime_total_seconds_idx
  on playtime (total_seconds desc, username_key asc);
