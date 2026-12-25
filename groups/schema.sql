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

CREATE TABLE IF NOT EXISTS group_join_requests (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created INTEGER NOT NULL,
  UNIQUE (group_id, account_id)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_idempotency (
  account_id TEXT NOT NULL,
  idem_key TEXT NOT NULL,
  action TEXT NOT NULL,
  response TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (account_id, idem_key)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS groups_capacity_allowed
BEFORE INSERT ON groups
WHEN NEW.capacity NOT IN (8,16,24,32,48,64)
BEGIN
  SELECT RAISE(ABORT,'bad_capacity');
END;

CREATE TRIGGER IF NOT EXISTS groups_capacity_update
BEFORE UPDATE OF capacity ON groups
WHEN NEW.capacity NOT IN (8,16,24,32,48,64) OR NEW.capacity < NEW.member_count
BEGIN
  SELECT RAISE(ABORT,'bad_capacity');
END;

CREATE TRIGGER IF NOT EXISTS group_members_account_limit
BEFORE INSERT ON group_members
WHEN (SELECT COUNT(*) FROM group_members WHERE account_id=NEW.account_id) >= 3
BEGIN
  SELECT RAISE(ABORT,'group_limit');
END;

CREATE TRIGGER IF NOT EXISTS group_members_capacity
BEFORE INSERT ON group_members
WHEN (SELECT member_count FROM groups WHERE id=NEW.group_id) >= (SELECT capacity FROM groups WHERE id=NEW.group_id)
BEGIN
  SELECT RAISE(ABORT,'group_full');
END;

CREATE TRIGGER IF NOT EXISTS group_members_count_insert
AFTER INSERT ON group_members
BEGIN
  UPDATE groups SET member_count=(SELECT COUNT(*) FROM group_members WHERE group_id=NEW.group_id), updated=NEW.joined WHERE id=NEW.group_id;
END;

CREATE TABLE IF NOT EXISTS group_invites (
  group_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_invite_attempts (
  account_id TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS groups_public_created ON groups(visibility, created);

CREATE TABLE IF NOT EXISTS social_timer_sessions (
  session_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  timer_run TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  paused_ms INTEGER NOT NULL DEFAULT 0,
  pause_started INTEGER,
  status TEXT NOT NULL,
  lesson INTEGER,
  verified INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  UNIQUE (account_id, timer_run)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS social_daily (
  account_id TEXT NOT NULL,
  day TEXT NOT NULL,
  ms INTEGER NOT NULL,
  subjects TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (account_id, day)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_goals (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  week_start TEXT NOT NULL,
  target_ms INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  progress_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS group_goals_group_week ON group_goals(group_id, week_start, status);

CREATE TABLE IF NOT EXISTS group_achievements (
  group_id TEXT NOT NULL,
  achievement_key TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  week_start TEXT NOT NULL,
  PRIMARY KEY (group_id, achievement_key)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS group_founder_transfers (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  from_account_id TEXT NOT NULL,
  to_account_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS group_founder_transfers_group ON group_founder_transfers(group_id, status);

CREATE TABLE IF NOT EXISTS group_announcements (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS group_announcements_group ON group_announcements(group_id, created);

CREATE TABLE IF NOT EXISTS group_reports (
  id TEXT PRIMARY KEY,
  reporter_account_id TEXT NOT NULL,
  target_kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS group_reports_status ON group_reports(status, created);

CREATE TABLE IF NOT EXISTS group_report_attempts (
  account_id TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL
) WITHOUT ROWID;

-- groups-v10: kapasite kalkar; üyelik takma adı grup bazlıdır.
DROP TRIGGER IF EXISTS groups_capacity_allowed;
DROP TRIGGER IF EXISTS groups_capacity_update;
DROP TRIGGER IF EXISTS group_members_account_limit;
DROP TRIGGER IF EXISTS group_members_capacity;

-- groups-v11: kişi başı en fazla 3 üyelik. Grup başına üye sınırı yoktur.
CREATE TRIGGER IF NOT EXISTS group_members_account_limit
BEFORE INSERT ON group_members
WHEN (SELECT COUNT(*) FROM group_members WHERE account_id=NEW.account_id) >= 3
BEGIN
  SELECT RAISE(ABORT,'group_limit');
END;
