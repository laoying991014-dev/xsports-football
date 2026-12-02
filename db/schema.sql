-- 休闲体育 · 数据表结构（独立数据库）
create table if not exists teams (
  id text primary key,
  cn text not null,
  en text not null,
  ab text not null,
  c1 text,
  c2 text,
  logo text
);

create table if not exists matches (
  id text primary key,
  lg text not null,
  h text not null references teams(id),
  a text not null references teams(id),
  st text not null default 'up',
  min integer default 0,
  sc_h integer,
  sc_a integer,
  day text,
  time text,
  venue text,
  ref text,
  odds jsonb not null default '{}'::jsonb,
  created_at timestamptz default now()
);

create table if not exists news (
  id serial primary key,
  tag text,
  cn text,
  en text,
  time text,
  views text,
  created_at timestamptz default now()
);

create table if not exists bets (
  id bigserial primary key,
  ticket text unique not null,
  client text,
  items jsonb not null,
  stake numeric not null,
  ret numeric default 0,
  status text not null default 'pending',
  created_at timestamptz default now()
);

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

-- 用户表（虚拟积分账户）
create table if not exists users (
  uid text primary key,
  name text,
  phone text,
  balance numeric not null default 0,
  status text not null default 'active',
  note text,
  created_at timestamptz default now(),
  last_seen timestamptz default now()
);

-- 真实账号体系：登录账号 + 密码哈希
alter table users add column if not exists username text;
alter table users add column if not exists pass_hash text;
create unique index if not exists users_username_key on users (lower(username)) where username is not null;

-- 账单 / 流水表
create table if not exists ledger (
  id bigserial primary key,
  uid text,
  kind text not null,            -- recharge 充值 / adjust 调整 / withdraw 提现 / bet 投注 / payout 派奖 / refund 退单
  amount numeric not null,       -- 正数入账，负数出账
  balance numeric,               -- 记账后余额
  ref text,                      -- 关联投注编号
  remark text,
  created_at timestamptz default now()
);

create index if not exists ledger_created_idx on ledger (created_at desc);
create index if not exists ledger_uid_idx on ledger (uid, created_at desc);

-- 关注/收藏比赛
create table if not exists follows (
  uid text not null,
  mid text not null,
  created_at timestamptz default now(),
  primary key (uid, mid)
);

create index if not exists bets_created_idx on bets (created_at desc);
create index if not exists matches_lg_idx on matches (lg);
