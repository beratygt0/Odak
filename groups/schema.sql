-- Additive G1 schema. Existing study / odak_* tables are never dropped or rewritten.
CREATE TABLE IF NOT EXISTS groups_schema_meta (
  epoch TEXT PRIMARY KEY,
  applied_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_profiles (
  account_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL DEFAULT '',
  avatar_key TEXT NOT NULL DEFAULT 'default',
  share_live INTEGER NOT NULL DEFAULT 0,
  share_lesson INTEGER NOT NULL DEFAULT 0,
  share_profile INTEGER NOT NULL DEFAULT 0,
  share_subjects INTEGER NOT NULL DEFAULT 0,
  share_rank INTEGER NOT NULL DEFAULT 0,
  share_goal INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'default',
  category TEXT NOT NULL DEFAULT 'genel',
  visibility TEXT NOT NULL,
  join_mode TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  member_count INTEGER NOT NULL,
  founder_account_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  member_id TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  joined INTEGER NOT NULL,
  PRIMARY KEY (group_id, account_id)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS group_members_account ON group_members(account_id);

CREATE TABLE IF NOT EXISTS group_blocks (
  blocker_account_id TEXT NOT NULL,
  blocked_account_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (blocker_account_id, blocked_account_id)
) WITHOUT ROWID;
