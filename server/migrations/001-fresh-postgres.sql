CREATE TABLE users (
  insertion_order bigint GENERATED ALWAYS AS IDENTITY,
  __v integer NOT NULL DEFAULT 0,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password text NOT NULL,
  career text NOT NULL DEFAULT 'Full Stack Dev',
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  streak integer NOT NULL DEFAULT 0,
  "lastActiveDate" timestamptz NOT NULL DEFAULT now(),
  "badges" text[] NOT NULL DEFAULT ARRAY[]::text[],
  "completedTasks" text[] NOT NULL DEFAULT ARRAY[]::text[],
  "quizzesPassed" text[] NOT NULL DEFAULT ARRAY[]::text[],
  "completedLectures" text[] NOT NULL DEFAULT ARRAY[]::text[],
  daily jsonb NOT NULL DEFAULT '{"activities":[],"missions":[]}',
  "roadmapProgress" integer NOT NULL DEFAULT 0,
  "resumeScore" integer NOT NULL DEFAULT 0,
  "dsaSolved" integer NOT NULL DEFAULT 0,
  "aptitudeScore" integer NOT NULL DEFAULT 0,
  "interviewScore" integer NOT NULL DEFAULT 0,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE missions (
  insertion_order bigint GENERATED ALWAYS AS IDENTITY,
  __v integer NOT NULL DEFAULT 0,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  "missionType" text NOT NULL UNIQUE,
  "xpReward" integer NOT NULL
);

CREATE TABLE roadmaps (
  __v integer NOT NULL DEFAULT 0,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  career text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
  insertion_order bigint GENERATED ALWAYS AS IDENTITY,
  __v integer NOT NULL DEFAULT 0,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  career text NOT NULL,
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL DEFAULT 'Remote',
  "applyLink" text NOT NULL,
  salary text NOT NULL DEFAULT 'Not Disclosed',
  UNIQUE (career, company, title)
);

CREATE TABLE internships (
  insertion_order bigint GENERATED ALWAYS AS IDENTITY,
  __v integer NOT NULL DEFAULT 0,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  career text NOT NULL,
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL DEFAULT 'Remote',
  "applyLink" text NOT NULL,
  stipend text NOT NULL DEFAULT 'Not Disclosed',
  duration text NOT NULL DEFAULT '3 Months',
  UNIQUE (career, company, title),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE certificates (
  insertion_order bigint GENERATED ALWAYS AS IDENTITY,
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  user_id text NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  career text NOT NULL,
  "issuedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, career)
);
CREATE TABLE roadmap_topics (
  _id text PRIMARY KEY DEFAULT left(replace(gen_random_uuid()::text, '-', ''), 24),
  roadmap_id text NOT NULL REFERENCES roadmaps(_id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  title text NOT NULL,
  description text DEFAULT '',
  "lectureUrl" text DEFAULT '',
  "xpReward" integer DEFAULT 20,
  UNIQUE (roadmap_id, position)
);

CREATE INDEX users_leaderboard ON users (xp DESC, insertion_order);
