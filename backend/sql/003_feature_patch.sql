CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE managers
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

ALTER TABLE managers
  ALTER COLUMN password_hash SET DEFAULT crypt('Manager@123', gen_salt('bf'));

UPDATE managers
SET password_hash = crypt('Manager@123', gen_salt('bf'))
WHERE password_hash IS NULL OR trim(password_hash) = '';

ALTER TABLE managers
  ALTER COLUMN password_hash SET NOT NULL;

ALTER TABLE zookeepers
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

ALTER TABLE zookeepers
  ALTER COLUMN password_hash SET DEFAULT crypt('Zookeeper@123', gen_salt('bf'));

UPDATE zookeepers
SET password_hash = crypt('Zookeeper@123', gen_salt('bf'))
WHERE password_hash IS NULL OR trim(password_hash) = '';

ALTER TABLE zookeepers
  ALTER COLUMN password_hash SET NOT NULL;

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_role TEXT NOT NULL CHECK (user_role IN ('manager', 'zookeeper')),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'success', 'warning', 'critical')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_role, user_id, is_read, created_at DESC);

CREATE OR REPLACE PROCEDURE sp_mark_notification_read(
  p_notification_id TEXT,
  p_user_role TEXT,
  p_user_id TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE notifications
  SET
    is_read = TRUE
  WHERE id = p_notification_id
    AND user_role = p_user_role
    AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'notification not found';
  END IF;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_mark_all_notifications_read(
  p_user_role TEXT,
  p_user_id TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE notifications
  SET
    is_read = TRUE
  WHERE user_role = p_user_role
    AND user_id = p_user_id;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_update_manager_profile(
  p_id TEXT,
  p_name TEXT,
  p_phone TEXT,
  p_department TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE managers
  SET
    name = p_name,
    phone = p_phone,
    department = p_department,
    updated_at = NOW()
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'manager profile not found';
  END IF;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_update_zookeeper_profile(
  p_id TEXT,
  p_name TEXT,
  p_phone TEXT,
  p_specialization TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE zookeepers
  SET
    name = p_name,
    phone = p_phone,
    specialization = p_specialization,
    updated_at = NOW()
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'zookeeper profile not found';
  END IF;
END;
$$;
