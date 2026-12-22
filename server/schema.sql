-- درع المسلم: الأكاديميات. MySQL 8 / MariaDB 10.6+, and SQLite for the tests.
-- Ids are random strings, moments are unix seconds, days are 'YYYY-MM-DD' in the student's own time.
CREATE TABLE IF NOT EXISTS academies (
  id VARCHAR(32) PRIMARY KEY, name VARCHAR(120) NOT NULL, place VARCHAR(160) NOT NULL DEFAULT '',
  start_day VARCHAR(10) NOT NULL DEFAULT '', tasmee_day VARCHAR(10) NOT NULL DEFAULT '',
  contest_open INTEGER NOT NULL DEFAULT 0, contest_year INTEGER NOT NULL DEFAULT 2026,
  contest_day VARCHAR(10) NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1
);
-- Managers, teachers and the operation account, added by hand: a phone here is what opens their screens.
CREATE TABLE IF NOT EXISTS staff (
  id VARCHAR(32) PRIMARY KEY, academy_id VARCHAR(32) NOT NULL, phone VARCHAR(20) NOT NULL,
  role VARCHAR(8) NOT NULL, name VARCHAR(120) NOT NULL, circle VARCHAR(120) NOT NULL DEFAULT '',
  students VARCHAR(1) NOT NULL DEFAULT '', UNIQUE (academy_id, phone, role)
);
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(32) PRIMARY KEY, phone VARCHAR(20) NOT NULL UNIQUE, created_at BIGINT NOT NULL, seen_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash VARCHAR(64) PRIMARY KEY, user_id VARCHAR(32) NOT NULL, created_at BIGINT NOT NULL, seen_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS logins (
  id VARCHAR(32) PRIMARY KEY, phone VARCHAR(20) NOT NULL, code VARCHAR(8) NOT NULL, secret_hash VARCHAR(64) NOT NULL,
  state VARCHAR(10) NOT NULL, created_at BIGINT NOT NULL
);
CREATE INDEX logins_code ON logins (code, state);
CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32) NOT NULL, academy_id VARCHAR(32) NOT NULL, teacher_id VARCHAR(32) NOT NULL,
  name VARCHAR(120) NOT NULL, birth VARCHAR(10) NOT NULL, gender VARCHAR(1) NOT NULL, grade VARCHAR(8) NOT NULL,
  juz INTEGER NOT NULL DEFAULT 0, mutun VARCHAR(500) NOT NULL DEFAULT '[]', sahabi VARCHAR(80) NOT NULL,
  guardian VARCHAR(120) NOT NULL DEFAULT '', guardian_ok INTEGER NOT NULL DEFAULT 0,
  state VARCHAR(10) NOT NULL, reason VARCHAR(300) NOT NULL DEFAULT '', created_at BIGINT NOT NULL, decided_at BIGINT NOT NULL DEFAULT 0,
  UNIQUE (user_id, academy_id, name)
);
CREATE INDEX students_teacher ON students (teacher_id, state);
CREATE INDEX students_academy ON students (academy_id, state);
CREATE TABLE IF NOT EXISTS wirds (
  id VARCHAR(32) PRIMARY KEY, student_id VARCHAR(32) NOT NULL, staff_id VARCHAR(32) NOT NULL, kind VARCHAR(8) NOT NULL,
  from_sura INTEGER NOT NULL, from_aya INTEGER NOT NULL, to_sura INTEGER NOT NULL, to_aya INTEGER NOT NULL,
  due_day VARCHAR(10) NOT NULL, state VARCHAR(8) NOT NULL, created_at BIGINT NOT NULL, done_at BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX wirds_student ON wirds (student_id, state);
-- morning and evening: 0 not said, 1 said late or in part, 2 complete and in its time.
CREATE TABLE IF NOT EXISTS days (
  student_id VARCHAR(32) NOT NULL, day VARCHAR(10) NOT NULL, morning INTEGER NOT NULL DEFAULT 0, evening INTEGER NOT NULL DEFAULT 0,
  dhikr INTEGER NOT NULL DEFAULT 0, prayers VARCHAR(400) NOT NULL DEFAULT '{}', opens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (student_id, day)
);
CREATE TABLE IF NOT EXISTS submissions (
  id VARCHAR(32) PRIMARY KEY, student_id VARCHAR(32) NOT NULL, teacher_id VARCHAR(32) NOT NULL, kind VARCHAR(10) NOT NULL,
  from_sura INTEGER NOT NULL DEFAULT 0, from_aya INTEGER NOT NULL DEFAULT 0, to_sura INTEGER NOT NULL DEFAULT 0, to_aya INTEGER NOT NULL DEFAULT 0,
  body VARCHAR(2000) NOT NULL DEFAULT '', audio VARCHAR(40) NOT NULL DEFAULT '', secs INTEGER NOT NULL DEFAULT 0,
  state VARCHAR(8) NOT NULL, grade VARCHAR(10) NOT NULL DEFAULT '', reply VARCHAR(2000) NOT NULL DEFAULT '',
  notes TEXT NOT NULL, reply_audio VARCHAR(40) NOT NULL DEFAULT '', reply_secs INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL, replied_at BIGINT NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX submissions_teacher ON submissions (teacher_id, state);
CREATE INDEX submissions_student ON submissions (student_id, created_at);
CREATE TABLE IF NOT EXISTS scores (
  student_id VARCHAR(32) PRIMARY KEY, hifz INTEGER NOT NULL DEFAULT -1, extra INTEGER NOT NULL DEFAULT -1, updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS contest (
  student_id VARCHAR(32) NOT NULL, year INTEGER NOT NULL, number INTEGER NOT NULL, level VARCHAR(8) NOT NULL, created_at BIGINT NOT NULL,
  PRIMARY KEY (student_id, year), UNIQUE (year, number)
);
CREATE TABLE IF NOT EXISTS hits (name VARCHAR(80) NOT NULL, at BIGINT NOT NULL);
CREATE INDEX hits_name ON hits (name, at);
