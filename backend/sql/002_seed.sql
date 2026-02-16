INSERT INTO managers (id, name, email, password_hash, phone, department, status)
VALUES
  (
    'm1',
    'Dr. Sarah Mitchell',
    'sarah.mitchell@witleisure.com',
    crypt('Manager@123', gen_salt('bf')),
    '+62 812-2000-0101',
    'Mini Zoo Operations',
    'active'
  ),
  (
    'm2',
    'Andi Pratama',
    'andi.pratama@witleisure.com',
    crypt('Manager@123', gen_salt('bf')),
    '+62 812-2000-0102',
    'Animal Welfare',
    'active'
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  email = EXCLUDED.email,
  password_hash = EXCLUDED.password_hash,
  phone = EXCLUDED.phone,
  department = EXCLUDED.department,
  status = EXCLUDED.status,
  updated_at = NOW();

INSERT INTO zookeepers (id, name, email, password_hash, phone, specialization, status, tasks_completed, join_date)
VALUES
  (
    'zk1',
    'James Wilson',
    'james.w@witleisure.com',
    crypt('Zookeeper@123', gen_salt('bf')),
    '+62 812-2000-1101',
    'Large Mammals',
    'active',
    147,
    '2023-03-15'
  ),
  (
    'zk2',
    'Emma O''Brien',
    'emma.ob@witleisure.com',
    crypt('Zookeeper@123', gen_salt('bf')),
    '+62 812-2000-1102',
    'Reptiles & Amphibians',
    'active',
    132,
    '2023-06-01'
  ),
  (
    'zk3',
    'Liam Murphy',
    'liam.m@witleisure.com',
    crypt('Zookeeper@123', gen_salt('bf')),
    '+62 812-2000-1103',
    'Aviary',
    'active',
    98,
    '2024-01-10'
  ),
  (
    'zk4',
    'Aoife Kelly',
    'aoife.k@witleisure.com',
    crypt('Zookeeper@123', gen_salt('bf')),
    '+62 812-2000-1104',
    'Aquatics',
    'on-leave',
    89,
    '2024-02-20'
  ),
  (
    'zk5',
    'Sean Byrne',
    'sean.b@witleisure.com',
    crypt('Zookeeper@123', gen_salt('bf')),
    '+62 812-2000-1105',
    'Primates',
    'active',
    115,
    '2023-09-05'
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  email = EXCLUDED.email,
  password_hash = EXCLUDED.password_hash,
  phone = EXCLUDED.phone,
  specialization = EXCLUDED.specialization,
  status = EXCLUDED.status,
  tasks_completed = EXCLUDED.tasks_completed,
  join_date = EXCLUDED.join_date,
  updated_at = NOW();

INSERT INTO cages (id, name, zone, capacity, current_occupancy, status)
VALUES
  ('c1', 'Savanna Enclosure', 'Main Park - Africa Zone', 8, 5, 'active'),
  ('c2', 'Reptile House', 'Mini Zoo - Tropical Zone', 20, 15, 'active'),
  ('c3', 'Aviary Dome', 'Botanical Garden', 30, 22, 'active'),
  ('c4', 'Penguin Pool', 'Mini Zoo - Arctic Zone', 12, 10, 'active'),
  ('c5', 'Primate Forest', 'Main Park - Jungle Zone', 10, 7, 'maintenance'),
  ('c6', 'Big Cat Territory', 'Main Park - Africa Zone', 6, 4, 'active')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  zone = EXCLUDED.zone,
  capacity = EXCLUDED.capacity,
  current_occupancy = EXCLUDED.current_occupancy,
  status = EXCLUDED.status,
  updated_at = NOW();

INSERT INTO animals (id, name, species, cage_id, age, health_status, gender)
VALUES
  ('a1', 'Kibo', 'African Elephant', 'c1', 12, 'healthy', 'male'),
  ('a2', 'Zara', 'Giraffe', 'c1', 8, 'healthy', 'female'),
  ('a3', 'Rex', 'Komodo Dragon', 'c2', 6, 'under-observation', 'male'),
  ('a4', 'Slinky', 'Green Python', 'c2', 4, 'healthy', 'female'),
  ('a5', 'Sky', 'Macaw', 'c3', 3, 'healthy', 'male'),
  ('a6', 'Pip', 'Emperor Penguin', 'c4', 5, 'healthy', 'female'),
  ('a7', 'Coco', 'Chimpanzee', 'c5', 10, 'healthy', 'female'),
  ('a8', 'Leo', 'African Lion', 'c6', 7, 'healthy', 'male'),
  ('a9', 'Nala', 'African Lion', 'c6', 6, 'under-observation', 'female')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  species = EXCLUDED.species,
  cage_id = EXCLUDED.cage_id,
  age = EXCLUDED.age,
  health_status = EXCLUDED.health_status,
  gender = EXCLUDED.gender,
  updated_at = NOW();

INSERT INTO tasks (
  id, title, description, assigned_to, task_date, task_time, status, priority, task_type, repeat_days, cage_id, animal_id, notes, completed_at
)
VALUES
  ('t1', 'Morning Feed', 'Feed elephants and giraffes according to diet schedule.', 'zk1', '2026-02-16', '07:00', 'completed', 'high', 'repetitive', ARRAY['Mon','Wed','Fri'], 'c1', 'a1', 'All animals ate well.', '2026-02-16T07:25:00Z'),
  ('t2', 'Health Check', 'Check Komodo dragon body temperature and hydration.', 'zk2', '2026-02-16', '09:00', 'completed', 'high', 'repetitive', ARRAY['Mon','Thu'], 'c2', 'a3', 'Temperature stable.', '2026-02-16T09:20:00Z'),
  ('t3', 'Aviary Deep Clean', 'Sanitize aviary floor, feeding trays, and perch rails.', 'zk3', '2026-02-16', '10:00', 'pending', 'medium', 'repetitive', ARRAY['Mon','Wed','Sat'], 'c3', 'a5', NULL, NULL),
  ('t4', 'Penguin Afternoon Feed', 'Feed penguins and track appetite per individual.', 'zk1', '2026-02-16', '14:00', 'pending', 'high', 'repetitive', ARRAY['Mon','Tue','Wed','Thu','Fri'], 'c4', 'a6', NULL, NULL),
  ('t5', 'Primate Behavioral Observation', 'Observe social behavior and submit welfare notes.', 'zk5', '2026-02-16', '11:00', 'pending', 'low', 'non-repetitive', ARRAY[]::TEXT[], 'c5', 'a7', NULL, NULL),
  ('t6', 'Cage Light Replacement', 'Replace cage lighting in reptile house section B.', 'zk2', '2026-02-16', '15:00', 'overdue', 'medium', 'non-repetitive', ARRAY[]::TEXT[], 'c2', NULL, NULL, NULL),
  ('t7', 'Water Quality Test', 'Test penguin pool pH and chlorine levels.', 'zk2', '2026-02-15', '08:00', 'completed', 'medium', 'repetitive', ARRAY['Sun'], 'c4', 'a6', 'pH normal.', '2026-02-15T08:20:00Z'),
  ('t8', 'Fence Repair', 'Repair damaged fence in primate forest section 2.', 'zk5', '2026-02-15', '13:00', 'completed', 'high', 'non-repetitive', ARRAY[]::TEXT[], 'c5', NULL, 'Fence repaired and reinforced.', '2026-02-15T14:30:00Z'),
  ('t9', 'Weekly Shift Handover Brief', 'Prepare and deliver handover notes for morning shift.', 'zk1', '2026-02-17', '06:30', 'pending', 'medium', 'repetitive', ARRAY['Tue'], NULL, NULL, NULL, NULL),
  ('t10', 'Lion Enrichment Setup', 'Set enrichment items for lion territory.', 'zk1', '2026-02-18', '10:00', 'pending', 'low', 'non-repetitive', ARRAY[]::TEXT[], 'c6', 'a8', NULL, NULL),
  ('t11', 'Sanitation Checklist', 'Complete sanitation checklist for Mini Zoo common area.', 'zk3', '2026-02-17', '16:00', 'pending', 'medium', 'repetitive', ARRAY['Tue','Thu','Sat'], NULL, NULL, NULL, NULL)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  assigned_to = EXCLUDED.assigned_to,
  task_date = EXCLUDED.task_date,
  task_time = EXCLUDED.task_time,
  status = EXCLUDED.status,
  priority = EXCLUDED.priority,
  task_type = EXCLUDED.task_type,
  repeat_days = EXCLUDED.repeat_days,
  cage_id = EXCLUDED.cage_id,
  animal_id = EXCLUDED.animal_id,
  notes = EXCLUDED.notes,
  completed_at = EXCLUDED.completed_at,
  updated_at = NOW();

INSERT INTO activities (id, action, description, time, type)
VALUES
  ('ra1', 'Task Completed', 'James Wilson completed Morning Feed at Savanna Enclosure.', '07:25', 'success'),
  ('ra2', 'Task Updated', 'Emma O''Brien flagged Cage Light Replacement as overdue.', '15:10', 'warning'),
  ('ra3', 'Task Assigned', 'Lion Enrichment Setup assigned to James Wilson.', '17:40', 'info'),
  ('ra4', 'Staff Update', 'Aoife Kelly is marked on leave this week.', '08:00', 'neutral')
ON CONFLICT (id) DO UPDATE SET
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  time = EXCLUDED.time,
  type = EXCLUDED.type,
  created_at = NOW();

INSERT INTO notifications (id, user_role, user_id, title, message, severity, is_read, link, created_at)
VALUES
  (
    'n1',
    'manager',
    'm1',
    'Overdue Task Needs Attention',
    'Cage Light Replacement is marked overdue and should be reassigned or resolved.',
    'warning',
    FALSE,
    '/manager/tasks?status=overdue',
    NOW() - INTERVAL '3 hours'
  ),
  (
    'n2',
    'manager',
    'm1',
    'Task Completed',
    'James Wilson completed Morning Feed on schedule.',
    'success',
    TRUE,
    '/manager/reports',
    NOW() - INTERVAL '1 hour'
  ),
  (
    'n3',
    'manager',
    'm2',
    'New Animal Record Added',
    'Nala has been updated to under-observation and needs review.',
    'info',
    FALSE,
    '/manager/master-data',
    NOW() - INTERVAL '2 hours'
  ),
  (
    'n4',
    'zookeeper',
    'zk1',
    'Upcoming Shift Reminder',
    'You have 2 tasks scheduled before 10:00 today.',
    'info',
    FALSE,
    '/zookeeper',
    NOW() - INTERVAL '30 minutes'
  ),
  (
    'n5',
    'zookeeper',
    'zk2',
    'Task Escalation',
    'Cage Light Replacement was marked overdue. Please update task notes.',
    'critical',
    FALSE,
    '/zookeeper/schedule',
    NOW() - INTERVAL '40 minutes'
  )
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  message = EXCLUDED.message,
  severity = EXCLUDED.severity,
  is_read = EXCLUDED.is_read,
  link = EXCLUDED.link,
  created_at = EXCLUDED.created_at;
