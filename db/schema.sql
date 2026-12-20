CREATE TABLE IF NOT EXISTS clubs (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 48),
  owner_id text NOT NULL REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_members (
  club_id uuid REFERENCES clubs(id) ON DELETE CASCADE,
  user_id text REFERENCES "user"(id) ON DELETE CASCADE,
  PRIMARY KEY (club_id, user_id)
);

CREATE INDEX IF NOT EXISTS club_members_user ON club_members (user_id);

CREATE TABLE IF NOT EXISTS club_invites (
  token_hash text PRIMARY KEY,
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS checkins (
  club_id uuid,
  user_id text,
  day date NOT NULL,
  status text NOT NULL,
  muscles text[] NOT NULL,
  reason text,
  points integer NOT NULL,
  PRIMARY KEY (club_id, user_id, day),
  FOREIGN KEY (club_id, user_id) REFERENCES club_members(club_id, user_id) ON DELETE CASCADE
);

DO $$
BEGIN
  LOCK TABLE checkins IN ACCESS EXCLUSIVE MODE;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'checkins'::regclass AND conname = 'checkins_attendance_check'
  ) THEN
    ALTER TABLE checkins
      DROP CONSTRAINT IF EXISTS checkins_check,
      DROP CONSTRAINT IF EXISTS checkins_status_points_check;

    UPDATE checkins SET points = 0 WHERE status = 'done' AND points = 1;

    ALTER TABLE checkins
      ADD CONSTRAINT checkins_attendance_check CHECK (
        (status = 'done' AND cardinality(muscles) > 0 AND reason IS NULL AND points = 0) OR
        (status = 'rest' AND cardinality(muscles) = 0 AND reason IS NULL AND points = 0) OR
        (status = 'missed' AND cardinality(muscles) = 0 AND reason IS NOT NULL AND points <= 0)
      );
  END IF;
END
$$;

ALTER TABLE club_members ADD COLUMN IF NOT EXISTS joined_on date;
UPDATE club_members AS member
SET joined_on = CASE WHEN club.owner_id = member.user_id THEN (club.created_at AT TIME ZONE 'Europe/Brussels')::date
  ELSE COALESCE((SELECT min(day) FROM checkins WHERE club_id = member.club_id AND user_id = member.user_id),
    (now() AT TIME ZONE 'Europe/Brussels')::date) END
FROM clubs AS club
WHERE club.id = member.club_id AND member.joined_on IS NULL;
ALTER TABLE club_members ALTER COLUMN joined_on SET DEFAULT ((now() AT TIME ZONE 'Europe/Brussels')::date);
ALTER TABLE club_members ALTER COLUMN joined_on SET NOT NULL;

CREATE TABLE IF NOT EXISTS club_exclusions (
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  excluded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_checkins (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  day date NOT NULL,
  status text NOT NULL,
  muscles text[] NOT NULL,
  reason text,
  points integer NOT NULL,
  comment text CHECK (char_length(comment) <= 500),
  PRIMARY KEY (user_id, day),
  CHECK (
    (status = 'done' AND cardinality(muscles) > 0 AND reason IS NULL AND points = 0) OR
    (status = 'rest' AND cardinality(muscles) = 0 AND reason IS NULL AND points = 0) OR
    (status = 'missed' AND cardinality(muscles) = 0 AND reason IS NOT NULL AND points <= 0)
  )
);

INSERT INTO user_checkins (user_id, day, status, muscles, reason, points)
SELECT DISTINCT ON (user_id, day) user_id, day, status, muscles, reason, points
FROM checkins
ORDER BY user_id, day, CASE WHEN status = 'done' THEN 0 WHEN status = 'rest' THEN 1 WHEN points = 0 THEN 2 ELSE 3 END, club_id
ON CONFLICT DO NOTHING;

-- Keep declarations from the previous app release during rollout.
CREATE OR REPLACE FUNCTION sync_legacy_checkin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO user_checkins (user_id, day, status, muscles, reason, points)
  VALUES (NEW.user_id, NEW.day, NEW.status, NEW.muscles, NEW.reason, NEW.points)
  ON CONFLICT (user_id, day) DO UPDATE SET status = EXCLUDED.status, muscles = EXCLUDED.muscles,
    reason = EXCLUDED.reason, points = EXCLUDED.points;
  RETURN NEW;
END
$$;
CREATE OR REPLACE TRIGGER sync_legacy_checkin AFTER INSERT OR UPDATE ON checkins
FOR EACH ROW EXECUTE FUNCTION sync_legacy_checkin();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'checkins'::regclass
      AND conname = 'checkins_club_id_user_id_fkey') THEN
    ALTER TABLE checkins DROP CONSTRAINT checkins_club_id_user_id_fkey,
      ADD FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
      ADD FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;
  END IF;
END
$$;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS last_notification_at timestamptz;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint text PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  last_reminder date
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user ON push_subscriptions (user_id);
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS reminder_claimed_at timestamptz;

ALTER TABLE user_checkins ADD COLUMN IF NOT EXISTS workout jsonb;

CREATE TABLE IF NOT EXISTS personal_exercises (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  muscle text NOT NULL,
  equipment text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS personal_exercises_user_name
  ON personal_exercises (user_id, lower(name));

CREATE TABLE IF NOT EXISTS exercise_favorites (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  exercise_id text NOT NULL,
  PRIMARY KEY (user_id, exercise_id)
);
