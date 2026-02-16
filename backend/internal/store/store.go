package store

import (
	"context"

	"zoo-management-dashboard/backend/internal/models"
)

type Store interface {
	SignIn(ctx context.Context, email, password string) (models.AuthSession, error)
	GetDashboardSummary(ctx context.Context, date string) (models.DashboardSummary, error)
	GetWeeklyChart(ctx context.Context, referenceDate string) ([]models.WeeklyChartPoint, error)
	GetRecentActivities(ctx context.Context, date string) ([]models.ActivityItem, error)
	Search(ctx context.Context, role, userID, query string, limit int) ([]models.SearchResult, error)
	ListNotifications(ctx context.Context, role, userID string) ([]models.Notification, error)
	MarkNotificationRead(ctx context.Context, role, userID, notificationID string) error
	MarkAllNotificationsRead(ctx context.Context, role, userID string) error
	GetProfile(ctx context.Context, role, userID string) (models.UserProfile, error)
	UpdateProfile(ctx context.Context, role, userID string, payload models.UpdateProfilePayload) (models.UserProfile, error)

	ListManagers(ctx context.Context) ([]models.Manager, error)
	UpsertManager(ctx context.Context, payload models.UpsertManagerPayload) (models.Manager, error)
	DeleteManager(ctx context.Context, id string) error

	ListZookeepers(ctx context.Context) ([]models.Zookeeper, error)
	UpsertZookeeper(ctx context.Context, payload models.UpsertZookeeperPayload) (models.Zookeeper, error)
	DeleteZookeeper(ctx context.Context, id string) error

	ListCages(ctx context.Context) ([]models.Cage, error)
	UpsertCage(ctx context.Context, payload models.UpsertCagePayload) (models.Cage, error)
	DeleteCage(ctx context.Context, id string) error

	ListAnimals(ctx context.Context) ([]models.Animal, error)
	UpsertAnimal(ctx context.Context, payload models.UpsertAnimalPayload) (models.Animal, error)
	DeleteAnimal(ctx context.Context, id string) error

	ListTasks(ctx context.Context, filters models.TaskFilters) ([]models.Task, error)
	ListReports(ctx context.Context, filters models.ReportFilters) ([]models.Task, error)
	ListScheduleForZookeeper(ctx context.Context, zookeeperID string) ([]models.Task, error)
	CreateTask(ctx context.Context, payload models.CreateTaskPayload) (models.Task, error)
	CompleteTask(ctx context.Context, payload models.CompleteTaskPayload) (models.Task, error)
}
