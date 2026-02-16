package httpapi

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"zoo-management-dashboard/backend/internal/config"
)

func NewRouter(cfg config.Config, handler *Handler) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(30 * time.Second))
	r.Use(corsMiddleware(cfg.AllowedOrigins))

	r.Get("/health", handler.Health)

	r.Route("/api/v1", func(api chi.Router) {
		api.Post("/auth/login", handler.Login)

		api.Get("/dashboard/summary", handler.GetDashboardSummary)
		api.Get("/dashboard/weekly", handler.GetWeeklyChart)
		api.Get("/dashboard/activities", handler.GetRecentActivities)
		api.Get("/search", handler.Search)
		api.Get("/notifications", handler.ListNotifications)
		api.Post("/notifications/read-all", handler.MarkAllNotificationsRead)
		api.Post("/notifications/{id}/read", handler.MarkNotificationRead)
		api.Get("/profile", handler.GetProfile)
		api.Put("/profile", handler.UpdateProfile)

		api.Get("/managers", handler.ListManagers)
		api.Post("/managers", handler.CreateManager)
		api.Put("/managers/{id}", handler.UpdateManager)
		api.Delete("/managers/{id}", handler.DeleteManager)

		api.Get("/zookeepers", handler.ListZookeepers)
		api.Post("/zookeepers", handler.CreateZookeeper)
		api.Put("/zookeepers/{id}", handler.UpdateZookeeper)
		api.Delete("/zookeepers/{id}", handler.DeleteZookeeper)

		api.Get("/cages", handler.ListCages)
		api.Post("/cages", handler.CreateCage)
		api.Put("/cages/{id}", handler.UpdateCage)
		api.Delete("/cages/{id}", handler.DeleteCage)

		api.Get("/animals", handler.ListAnimals)
		api.Post("/animals", handler.CreateAnimal)
		api.Put("/animals/{id}", handler.UpdateAnimal)
		api.Delete("/animals/{id}", handler.DeleteAnimal)

		api.Get("/tasks", handler.ListTasks)
		api.Post("/tasks", handler.CreateTask)
		api.Post("/tasks/{id}/complete", handler.CompleteTask)

		api.Get("/reports", handler.ListReports)
		api.Get("/schedule/{zookeeperId}", handler.ListScheduleByZookeeper)
	})

	return r
}
