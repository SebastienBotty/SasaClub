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
