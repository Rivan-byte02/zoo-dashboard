package postgres

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"

	"github.com/lib/pq"
	"zoo-management-dashboard/backend/internal/models"
)

type Store struct {
	db             *sql.DB
	defaultRefDate string
}

func New(db *sql.DB, defaultRefDate string) *Store {
	return &Store{
		db:             db,
		defaultRefDate: defaultRefDate,
	}
}

func (s *Store) SignIn(ctx context.Context, email, password string) (models.AuthSession, error) {
	normalized := strings.ToLower(strings.TrimSpace(email))
	trimmedPassword := strings.TrimSpace(password)
	if normalized == "" || trimmedPassword == "" {
		return models.AuthSession{}, errors.New("email and password are required")
	}

	session, err := s.findManagerSession(ctx, normalized, trimmedPassword)
	if err == nil {
		session.Role = "manager"
		return session, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return models.AuthSession{}, err
	}

	session, err = s.findZookeeperSession(ctx, normalized, trimmedPassword)
	if err != nil {
		return models.AuthSession{}, err
	}
	session.Role = "zookeeper"
	return session, nil
}

func (s *Store) findZookeeperSession(ctx context.Context, normalizedEmail, password string) (models.AuthSession, error) {
	const query = `
		SELECT id, name, email
		FROM zookeepers
		WHERE lower(email) = $1
			AND password_hash = crypt($2, password_hash)
		LIMIT 1;
	`

	var session models.AuthSession
	if err := s.db.QueryRowContext(ctx, query, normalizedEmail, password).Scan(&session.ID, &session.Name, &session.Email); err != nil {
		return models.AuthSession{}, err
	}
	return session, nil
}

func (s *Store) findManagerSession(ctx context.Context, normalizedEmail, password string) (models.AuthSession, error) {
	const query = `
		SELECT id, name, email
		FROM managers
		WHERE lower(email) = $1
			AND password_hash = crypt($2, password_hash)
		LIMIT 1;
	`

	var session models.AuthSession
	if err := s.db.QueryRowContext(ctx, query, normalizedEmail, password).Scan(&session.ID, &session.Name, &session.Email); err != nil {
		return models.AuthSession{}, err
	}
	return session, nil
}

func (s *Store) GetDashboardSummary(ctx context.Context, date string) (models.DashboardSummary, error) {
	resolvedDate := s.resolveDate(date)
	const query = `
		SELECT
			(SELECT COUNT(*) FROM zookeepers WHERE status = 'active') AS active_staff,
			(SELECT COUNT(*) FROM zookeepers) AS total_staff,
			(SELECT COUNT(*) FROM tasks WHERE task_date = $1::date) AS tasks_today,
			(SELECT COUNT(*) FROM tasks WHERE task_date = $1::date AND status = 'completed') AS completed_today,
			(SELECT COUNT(*) FROM tasks WHERE task_date = $1::date AND status = 'pending') AS pending_today,
			(SELECT COUNT(*) FROM tasks WHERE task_date = $1::date AND status = 'overdue') AS overdue_today;
	`
	var summary models.DashboardSummary
	if err := s.db.QueryRowContext(ctx, query, resolvedDate).Scan(
		&summary.ActiveStaff,
		&summary.TotalStaff,
		&summary.TasksToday,
		&summary.CompletedToday,
		&summary.PendingToday,
		&summary.OverdueToday,
	); err != nil {
		return models.DashboardSummary{}, err
	}
	return summary, nil
}

func (s *Store) GetWeeklyChart(ctx context.Context, referenceDate string) ([]models.WeeklyChartPoint, error) {
	resolvedDate := s.resolveDate(referenceDate)
	const query = `
		WITH anchor AS (
			SELECT COALESCE($1::date, CURRENT_DATE) AS ref_date
		),
		week_start AS (
			SELECT (ref_date - ((EXTRACT(ISODOW FROM ref_date)::int - 1) * INTERVAL '1 day'))::date AS start_date
			FROM anchor
		),
		days AS (
			SELECT (start_date + (gs * INTERVAL '1 day'))::date AS day_date
			FROM week_start, generate_series(0, 6) AS gs
		)
		SELECT
			CASE EXTRACT(ISODOW FROM d.day_date)
				WHEN 1 THEN 'Mon'
				WHEN 2 THEN 'Tue'
				WHEN 3 THEN 'Wed'
				WHEN 4 THEN 'Thu'
				WHEN 5 THEN 'Fri'
				WHEN 6 THEN 'Sat'
				ELSE 'Sun'
			END AS day,
			COUNT(t.id) FILTER (WHERE t.status = 'completed')::int AS completed,
			COUNT(t.id) FILTER (WHERE t.status <> 'completed')::int AS pending
		FROM days d
		LEFT JOIN tasks t ON t.task_date = d.day_date
		GROUP BY d.day_date
		ORDER BY d.day_date;
	`

	rows, err := s.db.QueryContext(ctx, query, resolvedDate)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	points := make([]models.WeeklyChartPoint, 0, 7)
	for rows.Next() {
		var point models.WeeklyChartPoint
		if err := rows.Scan(&point.Day, &point.Completed, &point.Pending); err != nil {
			return nil, err
		}
		points = append(points, point)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return points, nil
}

func (s *Store) GetRecentActivities(ctx context.Context, date string) ([]models.ActivityItem, error) {
	resolvedDate := s.resolveDate(date)
	const taskEventsQuery = `
		SELECT
			'activity-' || t.id AS id,
			CASE WHEN t.status = 'completed' THEN 'Task Completed' ELSE 'Task Updated' END AS action,
			COALESCE(z.name, 'Unknown') || ' - ' || t.title AS description,
			to_char(t.task_time, 'HH24:MI') AS time,
			CASE
				WHEN t.status = 'completed' THEN 'success'
				WHEN t.status = 'overdue' THEN 'warning'
				ELSE 'info'
			END AS type
		FROM tasks t
		LEFT JOIN zookeepers z ON z.id = t.assigned_to
		WHERE t.task_date = $1::date
		ORDER BY t.task_time
		LIMIT 5;
	`

	items, err := queryActivities(ctx, s.db, taskEventsQuery, resolvedDate)
	if err != nil {
		return nil, err
	}
	if len(items) > 0 {
		return items, nil
	}

	const fallbackQuery = `
		SELECT id, action, description, time, type
		FROM activities
		ORDER BY created_at DESC
		LIMIT 5;
	`
	return queryActivities(ctx, s.db, fallbackQuery)
}

func (s *Store) Search(ctx context.Context, role, userID, query string, limit int) ([]models.SearchResult, error) {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)
	keyword := strings.TrimSpace(query)

	if keyword == "" {
		return []models.SearchResult{}, nil
	}
	if limit <= 0 {
		limit = 8
	}
	if limit > 20 {
		limit = 20
	}

	if normalizedRole == "zookeeper" {
		return s.searchForZookeeper(ctx, normalizedUserID, keyword, limit)
	}
	return s.searchForManager(ctx, keyword, limit)
}

func (s *Store) searchForManager(ctx context.Context, keyword string, limit int) ([]models.SearchResult, error) {
	sqlLimit := limit * 2
	if sqlLimit < 12 {
		sqlLimit = 12
	}

	const query = `
		WITH q AS (
			SELECT trim($1) AS keyword
		),
		task_hits AS (
			SELECT
				t.id AS entity_id,
				'task'::text AS entity_type,
				t.title AS title,
				COALESCE(z.name, 'Unassigned') || ' - ' || to_char(t.task_date, 'YYYY-MM-DD') || ' ' || to_char(t.task_time, 'HH24:MI') AS description,
				CASE
					WHEN lower(t.title) = lower((SELECT keyword FROM q)) THEN 1
					WHEN lower(t.title) LIKE lower((SELECT keyword FROM q)) || '%' THEN 2
					ELSE 3
				END AS rank
			FROM tasks t
			LEFT JOIN zookeepers z ON z.id = t.assigned_to
			WHERE
				lower(t.title) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(t.description) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
		),
		manager_hits AS (
			SELECT
				m.id AS entity_id,
				'manager'::text AS entity_type,
				m.name AS title,
				m.email AS description,
				CASE
					WHEN lower(m.name) = lower((SELECT keyword FROM q)) THEN 1
					WHEN lower(m.name) LIKE lower((SELECT keyword FROM q)) || '%' THEN 2
					ELSE 3
				END AS rank
			FROM managers m
			WHERE
				lower(m.name) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(m.email) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
		),
		zookeeper_hits AS (
			SELECT
				z.id AS entity_id,
				'zookeeper'::text AS entity_type,
				z.name AS title,
				z.specialization AS description,
				CASE
					WHEN lower(z.name) = lower((SELECT keyword FROM q)) THEN 1
					WHEN lower(z.name) LIKE lower((SELECT keyword FROM q)) || '%' THEN 2
					ELSE 3
				END AS rank
			FROM zookeepers z
			WHERE
				lower(z.name) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(z.email) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(z.specialization) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
		),
		cage_hits AS (
			SELECT
				c.id AS entity_id,
				'cage'::text AS entity_type,
				c.name AS title,
				c.zone AS description,
				CASE
					WHEN lower(c.name) = lower((SELECT keyword FROM q)) THEN 1
					WHEN lower(c.name) LIKE lower((SELECT keyword FROM q)) || '%' THEN 2
					ELSE 3
				END AS rank
			FROM cages c
			WHERE
				lower(c.name) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(c.zone) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
		),
		animal_hits AS (
			SELECT
				a.id AS entity_id,
				'animal'::text AS entity_type,
				a.name AS title,
				a.species AS description,
				CASE
					WHEN lower(a.name) = lower((SELECT keyword FROM q)) THEN 1
					WHEN lower(a.name) LIKE lower((SELECT keyword FROM q)) || '%' THEN 2
					ELSE 3
				END AS rank
			FROM animals a
			WHERE
				lower(a.name) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
				OR lower(a.species) LIKE '%' || lower((SELECT keyword FROM q)) || '%'
		)
		SELECT entity_id, entity_type, title, description
		FROM (
			SELECT * FROM task_hits
			UNION ALL
			SELECT * FROM manager_hits
			UNION ALL
			SELECT * FROM zookeeper_hits
			UNION ALL
			SELECT * FROM cage_hits
			UNION ALL
			SELECT * FROM animal_hits
		) AS combined
		ORDER BY rank, title
		LIMIT $2;
	`

	rows, err := s.db.QueryContext(ctx, query, keyword, sqlLimit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.SearchResult, 0, limit)
	for rows.Next() {
		var item models.SearchResult
		if err := rows.Scan(&item.ID, &item.Type, &item.Title, &item.Description); err != nil {
			return nil, err
		}
		item.Route = managerSearchRoute(item.Type, keyword, item.Title)
		items = append(items, item)
		if len(items) >= limit {
			break
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) searchForZookeeper(ctx context.Context, userID, keyword string, limit int) ([]models.SearchResult, error) {
	if userID == "" {
		return []models.SearchResult{}, nil
	}
	const query = `
		SELECT
			t.id,
			'task'::text AS entity_type,
			t.title,
			to_char(t.task_date, 'YYYY-MM-DD') || ' ' || to_char(t.task_time, 'HH24:MI') AS description
		FROM tasks t
		WHERE
			t.assigned_to = $1
			AND (
				lower(t.title) LIKE '%' || lower($2) || '%'
				OR lower(t.description) LIKE '%' || lower($2) || '%'
			)
		ORDER BY t.task_date, t.task_time, t.title
		LIMIT $3;
	`

	rows, err := s.db.QueryContext(ctx, query, userID, keyword, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.SearchResult, 0, limit)
	for rows.Next() {
		var item models.SearchResult
		if err := rows.Scan(&item.ID, &item.Type, &item.Title, &item.Description); err != nil {
			return nil, err
		}
		item.Route = "/zookeeper"
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func managerSearchRoute(entityType, keyword, title string) string {
	escapedKeyword := url.QueryEscape(strings.TrimSpace(keyword))
	escapedTitle := url.QueryEscape(strings.TrimSpace(title))
	switch entityType {
	case "manager":
		if escapedTitle != "" {
			return "/manager/managers?search=" + escapedTitle
		}
		return "/manager/managers?search=" + escapedKeyword
	case "zookeeper":
		if escapedTitle != "" {
			return "/manager/zookeepers?search=" + escapedTitle
		}
		return "/manager/zookeepers?search=" + escapedKeyword
	case "animal", "cage":
		if escapedTitle != "" {
			return "/manager/master-data?search=" + escapedTitle
		}
		return "/manager/master-data?search=" + escapedKeyword
	default:
		return "/manager/tasks?search=" + escapedKeyword
	}
}

func (s *Store) ListNotifications(ctx context.Context, role, userID string) ([]models.Notification, error) {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)

	if normalizedRole == "" || normalizedUserID == "" {
		return nil, errors.New("role and userId are required")
	}

	const query = `
		SELECT
			id,
			title,
			message,
			severity,
			is_read,
			link,
			to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
		FROM notifications
		WHERE user_role = $1
			AND user_id = $2
		ORDER BY created_at DESC
		LIMIT 20;
	`
	rows, err := s.db.QueryContext(ctx, query, normalizedRole, normalizedUserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Notification, 0, 20)
	for rows.Next() {
		var item models.Notification
		var route sql.NullString
		if err := rows.Scan(
			&item.ID,
			&item.Title,
			&item.Message,
			&item.Severity,
			&item.IsRead,
			&route,
			&item.CreatedAt,
		); err != nil {
			return nil, err
		}
		if route.Valid {
			item.Route = &route.String
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) MarkNotificationRead(ctx context.Context, role, userID, notificationID string) error {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)
	normalizedNotificationID := strings.TrimSpace(notificationID)

	if normalizedRole == "" || normalizedUserID == "" || normalizedNotificationID == "" {
		return errors.New("role, userId, and notificationId are required")
	}

	_, err := s.db.ExecContext(
		ctx,
		`CALL sp_mark_notification_read($1, $2, $3);`,
		normalizedNotificationID,
		normalizedRole,
		normalizedUserID,
	)
	return err
}

func (s *Store) MarkAllNotificationsRead(ctx context.Context, role, userID string) error {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)

	if normalizedRole == "" || normalizedUserID == "" {
		return errors.New("role and userId are required")
	}

	_, err := s.db.ExecContext(
		ctx,
		`CALL sp_mark_all_notifications_read($1, $2);`,
		normalizedRole,
		normalizedUserID,
	)
	return err
}

func (s *Store) GetProfile(ctx context.Context, role, userID string) (models.UserProfile, error) {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)

	if normalizedRole == "" || normalizedUserID == "" {
		return models.UserProfile{}, errors.New("role and userId are required")
	}

	if normalizedRole == "zookeeper" {
		const query = `
			SELECT id, name, email, phone, specialization, status
			FROM zookeepers
			WHERE id = $1;
		`
		var profile models.UserProfile
		if err := s.db.QueryRowContext(ctx, query, normalizedUserID).Scan(
			&profile.ID,
			&profile.Name,
			&profile.Email,
			&profile.Phone,
			&profile.Specialization,
			&profile.Status,
		); err != nil {
			return models.UserProfile{}, err
		}
		profile.Role = "zookeeper"
		return profile, nil
	}

	const query = `
		SELECT id, name, email, phone, department, status
		FROM managers
		WHERE id = $1;
	`
	var profile models.UserProfile
	if err := s.db.QueryRowContext(ctx, query, normalizedUserID).Scan(
		&profile.ID,
		&profile.Name,
		&profile.Email,
		&profile.Phone,
		&profile.Department,
		&profile.Status,
	); err != nil {
		return models.UserProfile{}, err
	}
	profile.Role = "manager"
	return profile, nil
}

func (s *Store) UpdateProfile(ctx context.Context, role, userID string, payload models.UpdateProfilePayload) (models.UserProfile, error) {
	normalizedRole := strings.ToLower(strings.TrimSpace(role))
	normalizedUserID := strings.TrimSpace(userID)

	if normalizedRole == "" || normalizedUserID == "" {
		return models.UserProfile{}, errors.New("role and userId are required")
	}

	if normalizedRole == "zookeeper" {
		_, err := s.db.ExecContext(
			ctx,
			`CALL sp_update_zookeeper_profile($1, $2, $3, $4);`,
			normalizedUserID,
			strings.TrimSpace(payload.Name),
			strings.TrimSpace(payload.Phone),
			strings.TrimSpace(payload.Specialization),
		)
		if err != nil {
			return models.UserProfile{}, err
		}
		return s.GetProfile(ctx, normalizedRole, normalizedUserID)
	}

	_, err := s.db.ExecContext(
		ctx,
		`CALL sp_update_manager_profile($1, $2, $3, $4);`,
		normalizedUserID,
		strings.TrimSpace(payload.Name),
		strings.TrimSpace(payload.Phone),
		strings.TrimSpace(payload.Department),
	)
	if err != nil {
		return models.UserProfile{}, err
	}
	return s.GetProfile(ctx, normalizedRole, normalizedUserID)
}

func (s *Store) ListManagers(ctx context.Context) ([]models.Manager, error) {
	const query = `
		SELECT id, name, email, phone, department, status
		FROM managers
		ORDER BY name;
	`
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Manager, 0)
	for rows.Next() {
		var item models.Manager
		if err := rows.Scan(&item.ID, &item.Name, &item.Email, &item.Phone, &item.Department, &item.Status); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) UpsertManager(ctx context.Context, payload models.UpsertManagerPayload) (models.Manager, error) {
	if strings.TrimSpace(payload.ID) == "" {
		payload.ID = generateID("m")
	}
	const query = `CALL sp_upsert_manager($1, $2, $3, $4, $5, $6);`
	if _, err := s.db.ExecContext(
		ctx,
		query,
		payload.ID,
		strings.TrimSpace(payload.Name),
		strings.TrimSpace(payload.Email),
		strings.TrimSpace(payload.Phone),
		strings.TrimSpace(payload.Department),
		strings.TrimSpace(payload.Status),
	); err != nil {
		return models.Manager{}, err
	}
	return s.findManagerByID(ctx, payload.ID)
}

func (s *Store) DeleteManager(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `CALL sp_delete_manager($1);`, id)
	return err
}

func (s *Store) findManagerByID(ctx context.Context, id string) (models.Manager, error) {
	const query = `
		SELECT id, name, email, phone, department, status
		FROM managers
		WHERE id = $1;
	`
	var item models.Manager
	if err := s.db.QueryRowContext(ctx, query, id).Scan(
		&item.ID,
		&item.Name,
		&item.Email,
		&item.Phone,
		&item.Department,
		&item.Status,
	); err != nil {
		return models.Manager{}, err
	}
	return item, nil
}

func (s *Store) ListZookeepers(ctx context.Context) ([]models.Zookeeper, error) {
	const query = `
		SELECT id, name, email, phone, specialization, status, tasks_completed, to_char(join_date, 'YYYY-MM-DD')
		FROM zookeepers
		ORDER BY name;
	`
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Zookeeper, 0)
	for rows.Next() {
		var item models.Zookeeper
		if err := rows.Scan(
			&item.ID,
			&item.Name,
			&item.Email,
			&item.Phone,
			&item.Specialization,
			&item.Status,
			&item.TasksCompleted,
			&item.JoinDate,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) UpsertZookeeper(ctx context.Context, payload models.UpsertZookeeperPayload) (models.Zookeeper, error) {
	if strings.TrimSpace(payload.ID) == "" {
		payload.ID = generateID("zk")
	}
	const query = `CALL sp_upsert_zookeeper($1, $2, $3, $4, $5, $6);`
	if _, err := s.db.ExecContext(
		ctx,
		query,
		payload.ID,
		strings.TrimSpace(payload.Name),
		strings.TrimSpace(payload.Email),
		strings.TrimSpace(payload.Phone),
		strings.TrimSpace(payload.Specialization),
		strings.TrimSpace(payload.Status),
	); err != nil {
		return models.Zookeeper{}, err
	}
	return s.findZookeeperByID(ctx, payload.ID)
}

func (s *Store) DeleteZookeeper(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `CALL sp_delete_zookeeper($1);`, id)
	return err
}

func (s *Store) findZookeeperByID(ctx context.Context, id string) (models.Zookeeper, error) {
	const query = `
		SELECT id, name, email, phone, specialization, status, tasks_completed, to_char(join_date, 'YYYY-MM-DD')
		FROM zookeepers
		WHERE id = $1;
	`
	var item models.Zookeeper
	if err := s.db.QueryRowContext(ctx, query, id).Scan(
		&item.ID,
		&item.Name,
		&item.Email,
		&item.Phone,
		&item.Specialization,
		&item.Status,
		&item.TasksCompleted,
		&item.JoinDate,
	); err != nil {
		return models.Zookeeper{}, err
	}
	return item, nil
}

func (s *Store) ListCages(ctx context.Context) ([]models.Cage, error) {
	const query = `
		SELECT id, name, zone, capacity, current_occupancy, status
		FROM cages
		ORDER BY name;
	`
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Cage, 0)
	for rows.Next() {
		var item models.Cage
		if err := rows.Scan(&item.ID, &item.Name, &item.Zone, &item.Capacity, &item.CurrentOccupancy, &item.Status); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) UpsertCage(ctx context.Context, payload models.UpsertCagePayload) (models.Cage, error) {
	if strings.TrimSpace(payload.ID) == "" {
		payload.ID = generateID("c")
	}
	const query = `CALL sp_upsert_cage($1, $2, $3, $4, $5, $6);`
	if _, err := s.db.ExecContext(
		ctx,
		query,
		payload.ID,
		strings.TrimSpace(payload.Name),
		strings.TrimSpace(payload.Zone),
		payload.Capacity,
		payload.CurrentOccupancy,
		strings.TrimSpace(payload.Status),
	); err != nil {
		return models.Cage{}, err
	}
	return s.findCageByID(ctx, payload.ID)
}

func (s *Store) DeleteCage(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `CALL sp_delete_cage($1);`, id)
	return err
}

func (s *Store) findCageByID(ctx context.Context, id string) (models.Cage, error) {
	const query = `
		SELECT id, name, zone, capacity, current_occupancy, status
		FROM cages
		WHERE id = $1;
	`
	var item models.Cage
	if err := s.db.QueryRowContext(ctx, query, id).Scan(
		&item.ID,
		&item.Name,
		&item.Zone,
		&item.Capacity,
		&item.CurrentOccupancy,
		&item.Status,
	); err != nil {
		return models.Cage{}, err
	}
	return item, nil
}

func (s *Store) ListAnimals(ctx context.Context) ([]models.Animal, error) {
	const query = `
		SELECT id, name, species, cage_id, age, health_status, gender
		FROM animals
		ORDER BY name;
	`
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Animal, 0)
	for rows.Next() {
		var item models.Animal
		if err := rows.Scan(&item.ID, &item.Name, &item.Species, &item.CageID, &item.Age, &item.HealthStatus, &item.Gender); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) UpsertAnimal(ctx context.Context, payload models.UpsertAnimalPayload) (models.Animal, error) {
	if strings.TrimSpace(payload.ID) == "" {
		payload.ID = generateID("a")
	}
	const query = `CALL sp_upsert_animal($1, $2, $3, $4, $5, $6, $7);`
	if _, err := s.db.ExecContext(
		ctx,
		query,
		payload.ID,
		strings.TrimSpace(payload.Name),
		strings.TrimSpace(payload.Species),
		strings.TrimSpace(payload.CageID),
		payload.Age,
		strings.TrimSpace(payload.HealthStatus),
		strings.TrimSpace(payload.Gender),
	); err != nil {
		return models.Animal{}, err
	}
	return s.findAnimalByID(ctx, payload.ID)
}

func (s *Store) DeleteAnimal(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `CALL sp_delete_animal($1);`, id)
	return err
}

func (s *Store) findAnimalByID(ctx context.Context, id string) (models.Animal, error) {
	const query = `
		SELECT id, name, species, cage_id, age, health_status, gender
		FROM animals
		WHERE id = $1;
	`
	var item models.Animal
	if err := s.db.QueryRowContext(ctx, query, id).Scan(
		&item.ID,
		&item.Name,
		&item.Species,
		&item.CageID,
		&item.Age,
		&item.HealthStatus,
		&item.Gender,
	); err != nil {
		return models.Animal{}, err
	}
	return item, nil
}

func (s *Store) ListTasks(ctx context.Context, filters models.TaskFilters) ([]models.Task, error) {
	const query = `
		SELECT
			t.id,
			t.title,
			t.description,
			t.assigned_to,
			to_char(t.task_date, 'YYYY-MM-DD') AS task_date,
			to_char(t.task_time, 'HH24:MI') AS task_time,
			t.status,
			t.priority,
			t.task_type,
			COALESCE(t.repeat_days, '{}'::text[]) AS repeat_days,
			t.cage_id,
			t.animal_id,
			t.notes,
			CASE
				WHEN t.completed_at IS NULL THEN NULL
				ELSE to_char(t.completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
			END AS completed_at
		FROM tasks t
		LEFT JOIN zookeepers z ON z.id = t.assigned_to
		LEFT JOIN cages c ON c.id = t.cage_id
		LEFT JOIN animals a ON a.id = t.animal_id
		WHERE
			($1 = '' OR
				LOWER(t.title) LIKE '%' || LOWER($1) || '%' OR
				LOWER(t.description) LIKE '%' || LOWER($1) || '%' OR
				LOWER(COALESCE(z.name, '')) LIKE '%' || LOWER($1) || '%' OR
				LOWER(COALESCE(c.name, '')) LIKE '%' || LOWER($1) || '%' OR
				LOWER(COALESCE(a.name, '')) LIKE '%' || LOWER($1) || '%')
			AND ($2 = '' OR $2 = 'all' OR t.status = $2)
			AND ($3 = '' OR $3 = 'all' OR t.assigned_to = $3)
			AND ($4 = '' OR t.task_date >= $4::date)
			AND ($5 = '' OR t.task_date <= $5::date)
		ORDER BY t.task_date, t.task_time, t.title;
	`
	rows, err := s.db.QueryContext(
		ctx,
		query,
		strings.TrimSpace(filters.Search),
		strings.TrimSpace(filters.Status),
		strings.TrimSpace(filters.AssignedTo),
		strings.TrimSpace(filters.DateFrom),
		strings.TrimSpace(filters.DateTo),
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTasks(rows)
}

func (s *Store) ListReports(ctx context.Context, filters models.ReportFilters) ([]models.Task, error) {
	const query = `
		SELECT
			t.id,
			t.title,
			t.description,
			t.assigned_to,
			to_char(t.task_date, 'YYYY-MM-DD') AS task_date,
			to_char(t.task_time, 'HH24:MI') AS task_time,
			t.status,
			t.priority,
			t.task_type,
			COALESCE(t.repeat_days, '{}'::text[]) AS repeat_days,
			t.cage_id,
			t.animal_id,
			t.notes,
			CASE
				WHEN t.completed_at IS NULL THEN NULL
				ELSE to_char(t.completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
			END AS completed_at
		FROM tasks t
		WHERE
			($1 = '' OR $1 = 'all' OR t.assigned_to = $1)
			AND ($2 = '' OR t.task_date >= $2::date)
			AND ($3 = '' OR t.task_date <= $3::date)
		ORDER BY t.task_date, t.task_time, t.title;
	`
	rows, err := s.db.QueryContext(
		ctx,
		query,
		strings.TrimSpace(filters.ZookeeperID),
		strings.TrimSpace(filters.DateFrom),
		strings.TrimSpace(filters.DateTo),
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTasks(rows)
}

func (s *Store) ListScheduleForZookeeper(ctx context.Context, zookeeperID string) ([]models.Task, error) {
	const query = `
		SELECT
			t.id,
			t.title,
			t.description,
			t.assigned_to,
			to_char(t.task_date, 'YYYY-MM-DD') AS task_date,
			to_char(t.task_time, 'HH24:MI') AS task_time,
			t.status,
			t.priority,
			t.task_type,
			COALESCE(t.repeat_days, '{}'::text[]) AS repeat_days,
			t.cage_id,
			t.animal_id,
			t.notes,
			CASE
				WHEN t.completed_at IS NULL THEN NULL
				ELSE to_char(t.completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
			END AS completed_at
		FROM tasks t
		WHERE t.assigned_to = $1
		ORDER BY t.task_date, t.task_time, t.title;
	`
	rows, err := s.db.QueryContext(ctx, query, strings.TrimSpace(zookeeperID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTasks(rows)
}

func (s *Store) CreateTask(ctx context.Context, payload models.CreateTaskPayload) (models.Task, error) {
	id := generateID("t")
	repeatDays := payload.RepeatDays
	if repeatDays == nil {
		repeatDays = []string{}
	}

	var cageID any
	if payload.CageID != nil && strings.TrimSpace(*payload.CageID) != "" && strings.TrimSpace(*payload.CageID) != "none" {
		cageID = strings.TrimSpace(*payload.CageID)
	}

	var animalID any
	if payload.AnimalID != nil && strings.TrimSpace(*payload.AnimalID) != "" && strings.TrimSpace(*payload.AnimalID) != "none" {
		animalID = strings.TrimSpace(*payload.AnimalID)
	}

	const query = `
		CALL sp_create_task($1, $2, $3, $4, $5::date, $6::time, $7, $8, $9::text[], $10, $11);
	`
	if _, err := s.db.ExecContext(
		ctx,
		query,
		id,
		strings.TrimSpace(payload.Title),
		strings.TrimSpace(payload.Description),
		strings.TrimSpace(payload.AssignedTo),
		strings.TrimSpace(payload.Date),
		strings.TrimSpace(payload.Time),
		strings.TrimSpace(payload.Priority),
		strings.TrimSpace(payload.Type),
		pq.Array(repeatDays),
		cageID,
		animalID,
	); err != nil {
		return models.Task{}, err
	}
	return s.findTaskByID(ctx, id)
}

func (s *Store) CompleteTask(ctx context.Context, payload models.CompleteTaskPayload) (models.Task, error) {
	const query = `CALL sp_complete_task($1, $2);`
	var notes any
	if strings.TrimSpace(payload.Notes) != "" {
		notes = strings.TrimSpace(payload.Notes)
	}
	if _, err := s.db.ExecContext(ctx, query, strings.TrimSpace(payload.ID), notes); err != nil {
		return models.Task{}, err
	}
	return s.findTaskByID(ctx, strings.TrimSpace(payload.ID))
}

func (s *Store) findTaskByID(ctx context.Context, id string) (models.Task, error) {
	const query = `
		SELECT
			t.id,
			t.title,
			t.description,
			t.assigned_to,
			to_char(t.task_date, 'YYYY-MM-DD') AS task_date,
			to_char(t.task_time, 'HH24:MI') AS task_time,
			t.status,
			t.priority,
			t.task_type,
			COALESCE(t.repeat_days, '{}'::text[]) AS repeat_days,
			t.cage_id,
			t.animal_id,
			t.notes,
			CASE
				WHEN t.completed_at IS NULL THEN NULL
				ELSE to_char(t.completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
			END AS completed_at
		FROM tasks t
		WHERE t.id = $1;
	`

	row := s.db.QueryRowContext(ctx, query, id)
	task, err := scanTask(row)
	if err != nil {
		return models.Task{}, err
	}
	return task, nil
}

func scanTasks(rows *sql.Rows) ([]models.Task, error) {
	items := make([]models.Task, 0)
	for rows.Next() {
		item, err := scanTask(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanTask(s scanner) (models.Task, error) {
	var repeatDays pq.StringArray
	var cageID sql.NullString
	var animalID sql.NullString
	var notes sql.NullString
	var completedAt sql.NullString

	var item models.Task
	if err := s.Scan(
		&item.ID,
		&item.Title,
		&item.Description,
		&item.AssignedTo,
		&item.Date,
		&item.Time,
		&item.Status,
		&item.Priority,
		&item.Type,
		&repeatDays,
		&cageID,
		&animalID,
		&notes,
		&completedAt,
	); err != nil {
		return models.Task{}, err
	}

	item.RepeatDays = []string(repeatDays)
	if cageID.Valid {
		item.CageID = &cageID.String
	}
	if animalID.Valid {
		item.AnimalID = &animalID.String
	}
	if notes.Valid {
		item.Notes = &notes.String
	}
	if completedAt.Valid {
		item.CompletedAt = &completedAt.String
	}

	return item, nil
}

func queryActivities(ctx context.Context, db *sql.DB, query string, args ...any) ([]models.ActivityItem, error) {
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.ActivityItem, 0)
	for rows.Next() {
		var item models.ActivityItem
		if err := rows.Scan(&item.ID, &item.Action, &item.Description, &item.Time, &item.Type); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) resolveDate(input string) string {
	candidate := strings.TrimSpace(input)
	if candidate == "" {
		return s.defaultRefDate
	}
	return candidate
}

func generateID(prefix string) string {
	randomPart := make([]byte, 4)
	if _, err := rand.Read(randomPart); err != nil {
		return fmt.Sprintf("%s%x", prefix, time.Now().UnixNano())
	}
	return fmt.Sprintf("%s%x%s", prefix, time.Now().UnixNano(), hex.EncodeToString(randomPart))
}
