CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS managers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT crypt('Manager@123', gen_salt('bf')),
  phone TEXT NOT NULL,
  department TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zookeepers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT crypt('Zookeeper@123', gen_salt('bf')),
  phone TEXT NOT NULL,
  specialization TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'on-leave')),
  tasks_completed INT NOT NULL DEFAULT 0,
  join_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  zone TEXT NOT NULL,
  capacity INT NOT NULL CHECK (capacity >= 0),
  current_occupancy INT NOT NULL CHECK (current_occupancy >= 0),
  status TEXT NOT NULL CHECK (status IN ('active', 'maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS animals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  species TEXT NOT NULL,
  cage_id TEXT NOT NULL REFERENCES cages(id) ON DELETE CASCADE,
  age INT NOT NULL CHECK (age >= 0),
  health_status TEXT NOT NULL CHECK (health_status IN ('healthy', 'under-observation', 'critical')),
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  assigned_to TEXT NOT NULL REFERENCES zookeepers(id) ON DELETE CASCADE,
  task_date DATE NOT NULL,
  task_time TIME NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'overdue')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  task_type TEXT NOT NULL CHECK (task_type IN ('repetitive', 'non-repetitive')),
  repeat_days TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  cage_id TEXT REFERENCES cages(id) ON DELETE SET NULL,
  animal_id TEXT REFERENCES animals(id) ON DELETE SET NULL,
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  time TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('success', 'warning', 'info', 'neutral')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks (task_date);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_cage_id ON tasks (cage_id);
CREATE INDEX IF NOT EXISTS idx_tasks_animal_id ON tasks (animal_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_role, user_id, is_read, created_at DESC);

CREATE OR REPLACE PROCEDURE sp_upsert_manager(
  p_id TEXT,
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_department TEXT,
  p_status TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_status NOT IN ('active', 'inactive') THEN
    RAISE EXCEPTION 'invalid manager status';
  END IF;

  INSERT INTO managers (
    id, name, email, phone, department, status, updated_at
  ) VALUES (
    p_id, p_name, lower(p_email), p_phone, p_department, p_status, NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    department = EXCLUDED.department,
    status = EXCLUDED.status,
    updated_at = NOW();
END;
$$;

CREATE OR REPLACE PROCEDURE sp_delete_manager(p_id TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM managers WHERE id = p_id;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_upsert_zookeeper(
  p_id TEXT,
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_specialization TEXT,
  p_status TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_status NOT IN ('active', 'on-leave') THEN
    RAISE EXCEPTION 'invalid zookeeper status';
  END IF;

  INSERT INTO zookeepers (
    id, name, email, phone, specialization, status, tasks_completed, join_date, updated_at
  ) VALUES (
    p_id, p_name, lower(p_email), p_phone, p_specialization, p_status, 0, CURRENT_DATE, NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    specialization = EXCLUDED.specialization,
    status = EXCLUDED.status,
    updated_at = NOW();
END;
$$;

CREATE OR REPLACE PROCEDURE sp_delete_zookeeper(p_id TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM zookeepers WHERE id = p_id;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_upsert_cage(
  p_id TEXT,
  p_name TEXT,
  p_zone TEXT,
  p_capacity INT,
  p_current_occupancy INT,
  p_status TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_status NOT IN ('active', 'maintenance') THEN
    RAISE EXCEPTION 'invalid cage status';
  END IF;

  IF p_current_occupancy > p_capacity THEN
    RAISE EXCEPTION 'current occupancy cannot exceed capacity';
  END IF;

  INSERT INTO cages (
    id, name, zone, capacity, current_occupancy, status, updated_at
  ) VALUES (
    p_id, p_name, p_zone, p_capacity, p_current_occupancy, p_status, NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    zone = EXCLUDED.zone,
    capacity = EXCLUDED.capacity,
    current_occupancy = EXCLUDED.current_occupancy,
    status = EXCLUDED.status,
    updated_at = NOW();
END;
$$;

CREATE OR REPLACE PROCEDURE sp_delete_cage(p_id TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM cages WHERE id = p_id;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_upsert_animal(
  p_id TEXT,
  p_name TEXT,
  p_species TEXT,
  p_cage_id TEXT,
  p_age INT,
  p_health_status TEXT,
  p_gender TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_health_status NOT IN ('healthy', 'under-observation', 'critical') THEN
    RAISE EXCEPTION 'invalid health status';
  END IF;

  IF p_gender NOT IN ('male', 'female') THEN
    RAISE EXCEPTION 'invalid gender';
  END IF;

  INSERT INTO animals (
    id, name, species, cage_id, age, health_status, gender, updated_at
  ) VALUES (
    p_id, p_name, p_species, p_cage_id, p_age, p_health_status, p_gender, NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    species = EXCLUDED.species,
    cage_id = EXCLUDED.cage_id,
    age = EXCLUDED.age,
    health_status = EXCLUDED.health_status,
    gender = EXCLUDED.gender,
    updated_at = NOW();
END;
$$;

CREATE OR REPLACE PROCEDURE sp_delete_animal(p_id TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM animals WHERE id = p_id;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_create_task(
  p_id TEXT,
  p_title TEXT,
  p_description TEXT,
  p_assigned_to TEXT,
  p_task_date DATE,
  p_task_time TIME,
  p_priority TEXT,
  p_task_type TEXT,
  p_repeat_days TEXT[],
  p_cage_id TEXT,
  p_animal_id TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_resolved_cage_id TEXT;
  v_assignee_name TEXT;
BEGIN
  IF p_priority NOT IN ('low', 'medium', 'high') THEN
    RAISE EXCEPTION 'invalid task priority';
  END IF;

  IF p_task_type NOT IN ('repetitive', 'non-repetitive') THEN
    RAISE EXCEPTION 'invalid task type';
  END IF;

  IF p_task_type = 'repetitive' AND (p_repeat_days IS NULL OR cardinality(p_repeat_days) = 0) THEN
    RAISE EXCEPTION 'repetitive tasks require at least one repeat day';
  END IF;

  v_resolved_cage_id := p_cage_id;

  IF p_animal_id IS NOT NULL AND v_resolved_cage_id IS NULL THEN
    SELECT cage_id INTO v_resolved_cage_id
    FROM animals
    WHERE id = p_animal_id;
  END IF;

  INSERT INTO tasks (
    id,
    title,
    description,
    assigned_to,
    task_date,
    task_time,
    status,
    priority,
    task_type,
    repeat_days,
    cage_id,
    animal_id,
    created_at,
    updated_at
  ) VALUES (
    p_id,
    p_title,
    p_description,
    p_assigned_to,
    p_task_date,
    p_task_time,
    'pending',
    p_priority,
    p_task_type,
    COALESCE(p_repeat_days, '{}'::TEXT[]),
    v_resolved_cage_id,
    p_animal_id,
    NOW(),
    NOW()
  );

  SELECT name INTO v_assignee_name
  FROM zookeepers
  WHERE id = p_assigned_to;

  INSERT INTO activities (id, action, description, time, type, created_at)
  VALUES (
    'ra' || encode(gen_random_bytes(6), 'hex'),
    'Task Assigned',
    p_title || ' assigned to ' || COALESCE(v_assignee_name, 'Unknown') || '.',
    to_char(p_task_time, 'HH24:MI'),
    'info',
    NOW()
  );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_complete_task(
  p_task_id TEXT,
  p_notes TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_assigned_to TEXT;
  v_task_title TEXT;
  v_assignee_name TEXT;
BEGIN
  UPDATE tasks
  SET
    status = 'completed',
    completed_at = NOW(),
    notes = COALESCE(NULLIF(trim(p_notes), ''), notes),
    updated_at = NOW()
  WHERE id = p_task_id
  RETURNING assigned_to, title INTO v_assigned_to, v_task_title;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'task not found';
  END IF;

  UPDATE zookeepers
  SET
    tasks_completed = tasks_completed + 1,
    updated_at = NOW()
  WHERE id = v_assigned_to;

  SELECT name INTO v_assignee_name
  FROM zookeepers
  WHERE id = v_assigned_to;

  INSERT INTO activities (id, action, description, time, type, created_at)
  VALUES (
    'ra' || encode(gen_random_bytes(6), 'hex'),
    'Task Completed',
    COALESCE(v_assignee_name, 'Unknown') || ' completed ' || COALESCE(v_task_title, 'task') || '.',
    to_char(NOW(), 'HH24:MI'),
    'success',
    NOW()
  );
END;
$$;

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
