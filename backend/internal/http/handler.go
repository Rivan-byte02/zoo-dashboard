package httpapi

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/lib/pq"
	"zoo-management-dashboard/backend/internal/models"
	"zoo-management-dashboard/backend/internal/store"
)

var (
	emailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)
	phonePattern = regexp.MustCompile(`^[0-9+()\-\s]{8,20}$`)
)

type Handler struct {
	store store.Store
}

func NewHandler(dataStore store.Store) *Handler {
	return &Handler{store: dataStore}
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	payload.Email = strings.ToLower(strings.TrimSpace(payload.Email))
	payload.Password = strings.TrimSpace(payload.Password)

	validationDetails := make([]errorDetail, 0)
	if payload.Email == "" {
		validationDetails = append(validationDetails, errorDetail{Field: "email", Message: "email is required"})
	} else if !emailPattern.MatchString(payload.Email) {
		validationDetails = append(validationDetails, errorDetail{Field: "email", Message: "must be a valid email address"})
	}
	if payload.Password == "" {
		validationDetails = append(validationDetails, errorDetail{Field: "password", Message: "password is required"})
	}
	if len(validationDetails) > 0 {
		writeValidationError(w, "Login payload validation failed.", validationDetails...)
		return
	}

	session, err := h.store.SignIn(r.Context(), payload.Email, payload.Password)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeErrorWithCode(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid email or password.")
			return
		}
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, session)
}

func (h *Handler) GetDashboardSummary(w http.ResponseWriter, r *http.Request) {
	date := strings.TrimSpace(r.URL.Query().Get("date"))
	if details := validateDateQuery("date", date); len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}
	summary, err := h.store.GetDashboardSummary(r.Context(), date)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, summary)
}

func (h *Handler) GetWeeklyChart(w http.ResponseWriter, r *http.Request) {
	referenceDate := strings.TrimSpace(r.URL.Query().Get("referenceDate"))
	if details := validateDateQuery("referenceDate", referenceDate); len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}
	items, err := h.store.GetWeeklyChart(r.Context(), referenceDate)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) GetRecentActivities(w http.ResponseWriter, r *http.Request) {
	date := strings.TrimSpace(r.URL.Query().Get("date"))
	if details := validateDateQuery("date", date); len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}
	items, err := h.store.GetRecentActivities(r.Context(), date)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) Search(w http.ResponseWriter, r *http.Request) {
	role, userID, contextDetails := parseRoleUserContext(r)
	if len(contextDetails) > 0 {
		writeValidationError(w, "Query parameter validation failed.", contextDetails...)
		return
	}

	queryValue := strings.TrimSpace(r.URL.Query().Get("query"))
	limitValue := strings.TrimSpace(r.URL.Query().Get("limit"))
	limit := 8
	if limitValue != "" {
		parsedLimit, err := strconv.Atoi(limitValue)
		if err != nil || parsedLimit <= 0 || parsedLimit > 20 {
			writeValidationError(w, "Query parameter validation failed.", errorDetail{
				Field:   "limit",
				Message: "must be an integer between 1 and 20",
			})
			return
		}
		limit = parsedLimit
	}

	items, err := h.store.Search(r.Context(), role, userID, queryValue, limit)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) ListNotifications(w http.ResponseWriter, r *http.Request) {
	role, userID, details := parseRoleUserContext(r)
	if len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}

	items, err := h.store.ListNotifications(r.Context(), role, userID)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) MarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	role, userID, details := parseRoleUserContext(r)
	notificationID := strings.TrimSpace(chi.URLParam(r, "id"))
	if notificationID == "" {
		details = append(details, errorDetail{Field: "id", Message: "id is required"})
	}
	if len(details) > 0 {
		writeValidationError(w, "Path and query parameter validation failed.", details...)
		return
	}

	if err := h.store.MarkNotificationRead(r.Context(), role, userID, notificationID); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) MarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	role, userID, details := parseRoleUserContext(r)
	if len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}

	if err := h.store.MarkAllNotificationsRead(r.Context(), role, userID); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) GetProfile(w http.ResponseWriter, r *http.Request) {
	role, userID, details := parseRoleUserContext(r)
	if len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}

	item, err := h.store.GetProfile(r.Context(), role, userID)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	role, userID, details := parseRoleUserContext(r)
	if len(details) > 0 {
		writeValidationError(w, "Query parameter validation failed.", details...)
		return
	}

	var payload models.UpdateProfilePayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if validationDetails := validateProfilePayload(role, &payload); len(validationDetails) > 0 {
		writeValidationError(w, "Profile payload validation failed.", validationDetails...)
		return
	}

	item, err := h.store.UpdateProfile(r.Context(), role, userID, payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ListManagers(w http.ResponseWriter, r *http.Request) {
	items, err := h.store.ListManagers(r.Context())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) CreateManager(w http.ResponseWriter, r *http.Request) {
	var payload models.UpsertManagerPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if details := validateManagerPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Manager payload validation failed.", details...)
		return
	}

	item, err := h.store.UpsertManager(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) UpdateManager(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}

	var payload models.UpsertManagerPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	payload.ID = id
	if details := validateManagerPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Manager payload validation failed.", details...)
		return
	}

	item, err := h.store.UpsertManager(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) DeleteManager(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}
	if err := h.store.DeleteManager(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) ListZookeepers(w http.ResponseWriter, r *http.Request) {
	items, err := h.store.ListZookeepers(r.Context())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) CreateZookeeper(w http.ResponseWriter, r *http.Request) {
	var payload models.UpsertZookeeperPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if details := validateZookeeperPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Zookeeper payload validation failed.", details...)
		return
	}
	item, err := h.store.UpsertZookeeper(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) UpdateZookeeper(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}

	var payload models.UpsertZookeeperPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	payload.ID = id
	if details := validateZookeeperPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Zookeeper payload validation failed.", details...)
		return
	}

	item, err := h.store.UpsertZookeeper(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) DeleteZookeeper(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}
	if err := h.store.DeleteZookeeper(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) ListCages(w http.ResponseWriter, r *http.Request) {
	items, err := h.store.ListCages(r.Context())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) CreateCage(w http.ResponseWriter, r *http.Request) {
	var payload models.UpsertCagePayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if details := validateCagePayload(&payload); len(details) > 0 {
		writeValidationError(w, "Cage payload validation failed.", details...)
		return
	}
	item, err := h.store.UpsertCage(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) UpdateCage(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}

	var payload models.UpsertCagePayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	payload.ID = id
	if details := validateCagePayload(&payload); len(details) > 0 {
		writeValidationError(w, "Cage payload validation failed.", details...)
		return
	}

	item, err := h.store.UpsertCage(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) DeleteCage(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}
	if err := h.store.DeleteCage(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) ListAnimals(w http.ResponseWriter, r *http.Request) {
	items, err := h.store.ListAnimals(r.Context())
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) CreateAnimal(w http.ResponseWriter, r *http.Request) {
	var payload models.UpsertAnimalPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if details := validateAnimalPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Animal payload validation failed.", details...)
		return
	}
	item, err := h.store.UpsertAnimal(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) UpdateAnimal(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}

	var payload models.UpsertAnimalPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	payload.ID = id
	if details := validateAnimalPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Animal payload validation failed.", details...)
		return
	}

	item, err := h.store.UpsertAnimal(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) DeleteAnimal(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}
	if err := h.store.DeleteAnimal(r.Context(), id); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusNoContent, nil)
}

func (h *Handler) ListTasks(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	filters := models.TaskFilters{
		Search:     strings.TrimSpace(query.Get("search")),
		Status:     strings.TrimSpace(query.Get("status")),
		AssignedTo: strings.TrimSpace(firstNonEmpty(query.Get("assignedTo"), query.Get("assigned_to"))),
		DateFrom:   strings.TrimSpace(firstNonEmpty(query.Get("dateFrom"), query.Get("date_from"))),
		DateTo:     strings.TrimSpace(firstNonEmpty(query.Get("dateTo"), query.Get("date_to"))),
	}
	if details := validateTaskFilters(&filters); len(details) > 0 {
		writeValidationError(w, "Task filter validation failed.", details...)
		return
	}
	items, err := h.store.ListTasks(r.Context(), filters)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) CreateTask(w http.ResponseWriter, r *http.Request) {
	var payload models.CreateTaskPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}
	if details := validateCreateTaskPayload(&payload); len(details) > 0 {
		writeValidationError(w, "Task payload validation failed.", details...)
		return
	}
	item, err := h.store.CreateTask(r.Context(), payload)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) CompleteTask(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "id",
			Message: "id is required",
		})
		return
	}

	var payload struct {
		Notes string `json:"notes"`
	}
	if err := decodeJSON(r, &payload); err != nil {
		writeRequestError(w, err)
		return
	}

	item, err := h.store.CompleteTask(r.Context(), models.CompleteTaskPayload{
		ID:    id,
		Notes: payload.Notes,
	})
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ListReports(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	filters := models.ReportFilters{
		DateFrom:    strings.TrimSpace(firstNonEmpty(query.Get("dateFrom"), query.Get("date_from"))),
		DateTo:      strings.TrimSpace(firstNonEmpty(query.Get("dateTo"), query.Get("date_to"))),
		ZookeeperID: strings.TrimSpace(firstNonEmpty(query.Get("zookeeperId"), query.Get("zookeeper_id"))),
	}
	if details := validateReportFilters(&filters); len(details) > 0 {
		writeValidationError(w, "Report filter validation failed.", details...)
		return
	}
	items, err := h.store.ListReports(r.Context(), filters)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) ListScheduleByZookeeper(w http.ResponseWriter, r *http.Request) {
	zookeeperID := strings.TrimSpace(chi.URLParam(r, "zookeeperId"))
	if zookeeperID == "" {
		writeValidationError(w, "Path parameter validation failed.", errorDetail{
			Field:   "zookeeperId",
			Message: "zookeeperId is required",
		})
		return
	}

	items, err := h.store.ListScheduleForZookeeper(r.Context(), zookeeperID)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func validateManagerPayload(payload *models.UpsertManagerPayload) []errorDetail {
	payload.Name = strings.TrimSpace(payload.Name)
	payload.Email = strings.ToLower(strings.TrimSpace(payload.Email))
	payload.Phone = strings.TrimSpace(payload.Phone)
	payload.Department = strings.TrimSpace(payload.Department)
	payload.Status = strings.ToLower(strings.TrimSpace(payload.Status))

	details := make([]errorDetail, 0)
	if payload.Name == "" {
		details = append(details, errorDetail{Field: "name", Message: "name is required"})
	}
	if payload.Email == "" {
		details = append(details, errorDetail{Field: "email", Message: "email is required"})
	} else if !emailPattern.MatchString(payload.Email) {
		details = append(details, errorDetail{Field: "email", Message: "must be a valid email address"})
	}
	if payload.Phone == "" {
		details = append(details, errorDetail{Field: "phone", Message: "phone is required"})
	} else if !phonePattern.MatchString(payload.Phone) {
		details = append(details, errorDetail{Field: "phone", Message: "must be a valid phone number"})
	}
	if payload.Department == "" {
		details = append(details, errorDetail{Field: "department", Message: "department is required"})
	}
	if payload.Status == "" {
		details = append(details, errorDetail{Field: "status", Message: "status is required"})
	} else if payload.Status != "active" && payload.Status != "inactive" {
		details = append(details, errorDetail{Field: "status", Message: "must be one of: active, inactive"})
	}
	return details
}

func validateZookeeperPayload(payload *models.UpsertZookeeperPayload) []errorDetail {
	payload.Name = strings.TrimSpace(payload.Name)
	payload.Email = strings.ToLower(strings.TrimSpace(payload.Email))
	payload.Phone = strings.TrimSpace(payload.Phone)
	payload.Specialization = strings.TrimSpace(payload.Specialization)
	payload.Status = strings.ToLower(strings.TrimSpace(payload.Status))

	details := make([]errorDetail, 0)
	if payload.Name == "" {
		details = append(details, errorDetail{Field: "name", Message: "name is required"})
	}
	if payload.Email == "" {
		details = append(details, errorDetail{Field: "email", Message: "email is required"})
	} else if !emailPattern.MatchString(payload.Email) {
		details = append(details, errorDetail{Field: "email", Message: "must be a valid email address"})
	}
	if payload.Phone == "" {
		details = append(details, errorDetail{Field: "phone", Message: "phone is required"})
	} else if !phonePattern.MatchString(payload.Phone) {
		details = append(details, errorDetail{Field: "phone", Message: "must be a valid phone number"})
	}
	if payload.Specialization == "" {
		details = append(details, errorDetail{Field: "specialization", Message: "specialization is required"})
	}
	if payload.Status == "" {
		details = append(details, errorDetail{Field: "status", Message: "status is required"})
	} else if payload.Status != "active" && payload.Status != "on-leave" {
		details = append(details, errorDetail{Field: "status", Message: "must be one of: active, on-leave"})
	}
	return details
}

func validateCagePayload(payload *models.UpsertCagePayload) []errorDetail {
	payload.Name = strings.TrimSpace(payload.Name)
	payload.Zone = strings.TrimSpace(payload.Zone)
	payload.Status = strings.ToLower(strings.TrimSpace(payload.Status))

	details := make([]errorDetail, 0)
	if payload.Name == "" {
		details = append(details, errorDetail{Field: "name", Message: "name is required"})
	}
	if payload.Zone == "" {
		details = append(details, errorDetail{Field: "zone", Message: "zone is required"})
	}
	if payload.Capacity < 0 {
		details = append(details, errorDetail{Field: "capacity", Message: "must be greater than or equal to 0"})
	}
	if payload.CurrentOccupancy < 0 {
		details = append(details, errorDetail{Field: "currentOccupancy", Message: "must be greater than or equal to 0"})
	}
	if payload.Capacity >= 0 && payload.CurrentOccupancy > payload.Capacity {
		details = append(details, errorDetail{Field: "currentOccupancy", Message: "cannot exceed capacity"})
	}
	if payload.Status == "" {
		details = append(details, errorDetail{Field: "status", Message: "status is required"})
	} else if payload.Status != "active" && payload.Status != "maintenance" {
		details = append(details, errorDetail{Field: "status", Message: "must be one of: active, maintenance"})
	}
	return details
}

func validateAnimalPayload(payload *models.UpsertAnimalPayload) []errorDetail {
	payload.Name = strings.TrimSpace(payload.Name)
	payload.Species = strings.TrimSpace(payload.Species)
	payload.CageID = strings.TrimSpace(payload.CageID)
	payload.HealthStatus = strings.ToLower(strings.TrimSpace(payload.HealthStatus))
	payload.Gender = strings.ToLower(strings.TrimSpace(payload.Gender))

	details := make([]errorDetail, 0)
	if payload.Name == "" {
		details = append(details, errorDetail{Field: "name", Message: "name is required"})
	}
	if payload.Species == "" {
		details = append(details, errorDetail{Field: "species", Message: "species is required"})
	}
	if payload.CageID == "" {
		details = append(details, errorDetail{Field: "cageId", Message: "cageId is required"})
	}
	if payload.Age < 0 {
		details = append(details, errorDetail{Field: "age", Message: "must be greater than or equal to 0"})
	}
	if payload.HealthStatus == "" {
		details = append(details, errorDetail{Field: "healthStatus", Message: "healthStatus is required"})
	} else if payload.HealthStatus != "healthy" && payload.HealthStatus != "under-observation" && payload.HealthStatus != "critical" {
		details = append(details, errorDetail{Field: "healthStatus", Message: "must be one of: healthy, under-observation, critical"})
	}
	if payload.Gender == "" {
		details = append(details, errorDetail{Field: "gender", Message: "gender is required"})
	} else if payload.Gender != "male" && payload.Gender != "female" {
		details = append(details, errorDetail{Field: "gender", Message: "must be one of: male, female"})
	}
	return details
}

func validateCreateTaskPayload(payload *models.CreateTaskPayload) []errorDetail {
	payload.Title = strings.TrimSpace(payload.Title)
	payload.Description = strings.TrimSpace(payload.Description)
	payload.AssignedTo = strings.TrimSpace(payload.AssignedTo)
	payload.Date = strings.TrimSpace(payload.Date)
	payload.Time = strings.TrimSpace(payload.Time)
	payload.Priority = strings.ToLower(strings.TrimSpace(payload.Priority))
	payload.Type = strings.ToLower(strings.TrimSpace(payload.Type))
	normalizeOptionalID(&payload.CageID)
	normalizeOptionalID(&payload.AnimalID)

	normalizedRepeatDays := make([]string, 0, len(payload.RepeatDays))
	seenRepeatDay := make(map[string]struct{}, len(payload.RepeatDays))
	hasInvalidRepeatDay := false
	for _, repeatDay := range payload.RepeatDays {
		normalizedDay, ok := normalizeWeekday(repeatDay)
		if !ok {
			hasInvalidRepeatDay = true
			continue
		}
		if _, exists := seenRepeatDay[normalizedDay]; exists {
			continue
		}
		seenRepeatDay[normalizedDay] = struct{}{}
		normalizedRepeatDays = append(normalizedRepeatDays, normalizedDay)
	}
	payload.RepeatDays = normalizedRepeatDays

	details := make([]errorDetail, 0)
	if payload.Title == "" {
		details = append(details, errorDetail{Field: "title", Message: "title is required"})
	}
	if payload.Description == "" {
		details = append(details, errorDetail{Field: "description", Message: "description is required"})
	}
	if payload.AssignedTo == "" {
		details = append(details, errorDetail{Field: "assignedTo", Message: "assignedTo is required"})
	}
	if payload.Date == "" {
		details = append(details, errorDetail{Field: "date", Message: "date is required"})
	} else if !isValidISODate(payload.Date) {
		details = append(details, errorDetail{Field: "date", Message: "must be in YYYY-MM-DD format"})
	}
	if payload.Time == "" {
		details = append(details, errorDetail{Field: "time", Message: "time is required"})
	} else if !isValidTimeHHMM(payload.Time) {
		details = append(details, errorDetail{Field: "time", Message: "must be in HH:mm format"})
	}
	if payload.Date != "" && payload.Time != "" && isValidISODate(payload.Date) && isValidTimeHHMM(payload.Time) && isDateTimeInPast(payload.Date, payload.Time) {
		details = append(details, errorDetail{Field: "date", Message: "date and time must be now or in the future"})
	}
	if payload.Priority == "" {
		details = append(details, errorDetail{Field: "priority", Message: "priority is required"})
	} else if payload.Priority != "low" && payload.Priority != "medium" && payload.Priority != "high" {
		details = append(details, errorDetail{Field: "priority", Message: "must be one of: low, medium, high"})
	}
	if payload.Type == "" {
		details = append(details, errorDetail{Field: "type", Message: "type is required"})
	} else if payload.Type != "repetitive" && payload.Type != "non-repetitive" {
		details = append(details, errorDetail{Field: "type", Message: "must be one of: repetitive, non-repetitive"})
	}
	if hasInvalidRepeatDay {
		details = append(details, errorDetail{Field: "repeatDays", Message: "contains invalid weekday value"})
	}
	if payload.Type == "repetitive" && len(payload.RepeatDays) == 0 {
		details = append(details, errorDetail{Field: "repeatDays", Message: "at least one repeat day is required for repetitive task"})
	}
	if payload.Type == "non-repetitive" {
		payload.RepeatDays = []string{}
	}
	return details
}

func validateTaskFilters(filters *models.TaskFilters) []errorDetail {
	filters.Search = strings.TrimSpace(filters.Search)
	filters.Status = strings.ToLower(strings.TrimSpace(filters.Status))
	filters.AssignedTo = strings.TrimSpace(filters.AssignedTo)
	filters.DateFrom = strings.TrimSpace(filters.DateFrom)
	filters.DateTo = strings.TrimSpace(filters.DateTo)

	details := make([]errorDetail, 0)
	if filters.Status != "" && filters.Status != "all" && filters.Status != "pending" && filters.Status != "completed" && filters.Status != "overdue" {
		details = append(details, errorDetail{Field: "status", Message: "must be one of: pending, completed, overdue, all"})
	}
	if filters.DateFrom != "" && !isValidISODate(filters.DateFrom) {
		details = append(details, errorDetail{Field: "dateFrom", Message: "must be in YYYY-MM-DD format"})
	}
	if filters.DateTo != "" && !isValidISODate(filters.DateTo) {
		details = append(details, errorDetail{Field: "dateTo", Message: "must be in YYYY-MM-DD format"})
	}
	if filters.DateFrom != "" && filters.DateTo != "" && isValidISODate(filters.DateFrom) && isValidISODate(filters.DateTo) && filters.DateFrom > filters.DateTo {
		details = append(details, errorDetail{Field: "dateFrom", Message: "must be less than or equal to dateTo"})
	}
	return details
}

func validateReportFilters(filters *models.ReportFilters) []errorDetail {
	filters.DateFrom = strings.TrimSpace(filters.DateFrom)
	filters.DateTo = strings.TrimSpace(filters.DateTo)
	filters.ZookeeperID = strings.TrimSpace(filters.ZookeeperID)

	details := make([]errorDetail, 0)
	if filters.DateFrom != "" && !isValidISODate(filters.DateFrom) {
		details = append(details, errorDetail{Field: "dateFrom", Message: "must be in YYYY-MM-DD format"})
	}
	if filters.DateTo != "" && !isValidISODate(filters.DateTo) {
		details = append(details, errorDetail{Field: "dateTo", Message: "must be in YYYY-MM-DD format"})
	}
	if filters.DateFrom != "" && filters.DateTo != "" && isValidISODate(filters.DateFrom) && isValidISODate(filters.DateTo) && filters.DateFrom > filters.DateTo {
		details = append(details, errorDetail{Field: "dateFrom", Message: "must be less than or equal to dateTo"})
	}
	return details
}

func validateDateQuery(field, value string) []errorDetail {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return nil
	}
	if isValidISODate(trimmed) {
		return nil
	}
	return []errorDetail{{
		Field:   field,
		Message: "must be in YYYY-MM-DD format",
	}}
}

func parseRoleUserContext(r *http.Request) (string, string, []errorDetail) {
	role := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("role")))
	userID := strings.TrimSpace(r.URL.Query().Get("userId"))

	details := make([]errorDetail, 0)
	if role == "" {
		details = append(details, errorDetail{Field: "role", Message: "role is required"})
	} else if role != "manager" && role != "zookeeper" {
		details = append(details, errorDetail{Field: "role", Message: "must be one of: manager, zookeeper"})
	}

	if userID == "" {
		details = append(details, errorDetail{Field: "userId", Message: "userId is required"})
	}

	return role, userID, details
}

func validateProfilePayload(role string, payload *models.UpdateProfilePayload) []errorDetail {
	payload.Name = strings.TrimSpace(payload.Name)
	payload.Phone = strings.TrimSpace(payload.Phone)
	payload.Department = strings.TrimSpace(payload.Department)
	payload.Specialization = strings.TrimSpace(payload.Specialization)

	details := make([]errorDetail, 0)
	if payload.Name == "" {
		details = append(details, errorDetail{Field: "name", Message: "name is required"})
	}
	if payload.Phone == "" {
		details = append(details, errorDetail{Field: "phone", Message: "phone is required"})
	} else if !phonePattern.MatchString(payload.Phone) {
		details = append(details, errorDetail{Field: "phone", Message: "must be a valid phone number"})
	}

	if role == "manager" {
		if payload.Department == "" {
			details = append(details, errorDetail{Field: "department", Message: "department is required"})
		}
		return details
	}

	if payload.Specialization == "" {
		details = append(details, errorDetail{Field: "specialization", Message: "specialization is required"})
	}
	return details
}

func normalizeOptionalID(raw **string) {
	if raw == nil || *raw == nil {
		return
	}
	trimmed := strings.TrimSpace(**raw)
	if trimmed == "" || strings.EqualFold(trimmed, "none") {
		*raw = nil
		return
	}
	**raw = trimmed
}

func normalizeWeekday(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "mon":
		return "Mon", true
	case "tue":
		return "Tue", true
	case "wed":
		return "Wed", true
	case "thu":
		return "Thu", true
	case "fri":
		return "Fri", true
	case "sat":
		return "Sat", true
	case "sun":
		return "Sun", true
	default:
		return "", false
	}
}

func isValidISODate(raw string) bool {
	if strings.TrimSpace(raw) == "" {
		return false
	}
	_, err := time.Parse("2006-01-02", raw)
	return err == nil
}

func isValidTimeHHMM(raw string) bool {
	if strings.TrimSpace(raw) == "" {
		return false
	}
	_, err := time.Parse("15:04", raw)
	return err == nil
}

func isDateTimeInPast(dateValue, timeValue string) bool {
	candidate, err := time.ParseInLocation("2006-01-02 15:04", fmt.Sprintf("%s %s", dateValue, timeValue), time.Local)
	if err != nil {
		return false
	}
	now := time.Now().In(time.Local).Truncate(time.Minute)
	return candidate.Before(now)
}

type requestError struct {
	Code    string
	Message string
	Details []errorDetail
}

func (e *requestError) Error() string {
	return e.Message
}

func decodeJSON(r *http.Request, target any) error {
	if r.Body == nil {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body is required.",
			Details: []errorDetail{{Message: "request body is required"}},
		}
	}
	defer r.Body.Close()

	decoder := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return mapDecodeError(err)
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body must contain only one JSON object.",
			Details: []errorDetail{{Message: "multiple JSON objects are not allowed"}},
		}
	}
	return nil
}

func mapDecodeError(err error) error {
	var syntaxErr *json.SyntaxError
	if errors.As(err, &syntaxErr) {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body contains malformed JSON.",
			Details: []errorDetail{{Message: fmt.Sprintf("invalid JSON at character %d", syntaxErr.Offset)}},
		}
	}

	if errors.Is(err, io.ErrUnexpectedEOF) {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body contains malformed JSON.",
			Details: []errorDetail{{Message: "JSON appears to be truncated"}},
		}
	}

	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		field := toJSONField(typeErr.Field)
		detail := errorDetail{
			Field:   field,
			Message: fmt.Sprintf("expected %s", typeErr.Type.String()),
		}
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body contains invalid field types.",
			Details: []errorDetail{detail},
		}
	}

	if errors.Is(err, io.EOF) {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body must not be empty.",
			Details: []errorDetail{{Message: "request body is required"}},
		}
	}

	if strings.HasPrefix(err.Error(), "json: unknown field ") {
		field := strings.TrimPrefix(err.Error(), "json: unknown field ")
		field = strings.Trim(field, `"`)
		field = toJSONField(field)
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body contains unknown fields.",
			Details: []errorDetail{{
				Field:   field,
				Message: "field is not recognized",
			}},
		}
	}

	if strings.Contains(strings.ToLower(err.Error()), "cannot unmarshal") {
		return &requestError{
			Code:    "VALIDATION_ERROR",
			Message: "Request body contains invalid JSON values.",
			Details: []errorDetail{{Message: strings.TrimSpace(err.Error())}},
		}
	}

	return &requestError{
		Code:    "BAD_REQUEST",
		Message: "Invalid request body.",
		Details: []errorDetail{{Message: strings.TrimSpace(err.Error())}},
	}
}

func writeRequestError(w http.ResponseWriter, err error) {
	var reqErr *requestError
	if errors.As(err, &reqErr) {
		writeErrorWithCode(w, http.StatusBadRequest, reqErr.Code, reqErr.Message, reqErr.Details...)
		return
	}
	writeErrorWithCode(w, http.StatusBadRequest, "BAD_REQUEST", "Invalid request body.")
}

func writeStoreError(w http.ResponseWriter, err error) {
	if err == nil {
		return
	}
	if errors.Is(err, sql.ErrNoRows) {
		writeErrorWithCode(w, http.StatusNotFound, "NOT_FOUND", "Requested data was not found.")
		return
	}

	var pqErr *pq.Error
	if errors.As(err, &pqErr) {
		writePostgresError(w, pqErr)
		return
	}

	message := normalizeStoreMessage(err.Error())
	lowerMessage := strings.ToLower(message)
	if strings.Contains(lowerMessage, "not found") {
		writeErrorWithCode(w, http.StatusNotFound, "NOT_FOUND", message)
		return
	}
	if strings.Contains(lowerMessage, "invalid") || strings.Contains(lowerMessage, "required") {
		writeValidationError(w, message, errorDetail{Message: strings.ToLower(strings.TrimSuffix(message, "."))})
		return
	}

	writeErrorWithCode(w, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected server error occurred.")
}

func writePostgresError(w http.ResponseWriter, pqErr *pq.Error) {
	field := toJSONField(firstNonEmpty(pqErr.Column, fieldByConstraint(pqErr.Constraint)))
	message := normalizeStoreMessage(pqErr.Message)
	code := string(pqErr.Code)

	switch code {
	case "23505":
		if field != "" {
			writeErrorWithCode(
				w,
				http.StatusConflict,
				"CONFLICT",
				fmt.Sprintf("Duplicate value for %s.", field),
				errorDetail{Field: field, Message: "already exists"},
			)
			return
		}
		writeErrorWithCode(w, http.StatusConflict, "CONFLICT", "Duplicate value violates a unique constraint.")
		return

	case "23503":
		if field != "" {
			writeValidationError(
				w,
				fmt.Sprintf("Referenced %s does not exist.", field),
				errorDetail{Field: field, Message: "must reference an existing record"},
			)
			return
		}
		writeValidationError(w, "Referenced record does not exist.")
		return

	case "23502":
		if field != "" {
			writeValidationError(
				w,
				"Required field is missing.",
				errorDetail{Field: field, Message: "is required"},
			)
			return
		}
		writeValidationError(w, "Required value is missing.")
		return

	case "23514", "22P02", "22007", "22008", "22023":
		writeValidationError(w, message, errorDetail{
			Field:   field,
			Message: strings.ToLower(strings.TrimSuffix(message, ".")),
		})
		return

	case "P0001":
		if strings.Contains(strings.ToLower(message), "not found") {
			writeErrorWithCode(w, http.StatusNotFound, "NOT_FOUND", message)
			return
		}
		writeValidationError(w, message, errorDetail{
			Field:   field,
			Message: strings.ToLower(strings.TrimSuffix(message, ".")),
		})
		return
	}

	writeErrorWithCode(w, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected server error occurred.")
}

func fieldByConstraint(constraint string) string {
	switch strings.TrimSpace(constraint) {
	case "managers_email_key", "zookeepers_email_key":
		return "email"
	case "animals_cage_id_fkey", "tasks_cage_id_fkey":
		return "cageId"
	case "tasks_assigned_to_fkey":
		return "assignedTo"
	case "tasks_animal_id_fkey":
		return "animalId"
	default:
		return ""
	}
}

func toJSONField(field string) string {
	switch strings.TrimSpace(field) {
	case "assigned_to":
		return "assignedTo"
	case "task_date":
		return "date"
	case "task_time":
		return "time"
	case "task_type":
		return "type"
	case "repeat_days":
		return "repeatDays"
	case "cage_id":
		return "cageId"
	case "animal_id":
		return "animalId"
	case "current_occupancy":
		return "currentOccupancy"
	case "health_status":
		return "healthStatus"
	default:
		return strings.TrimSpace(field)
	}
}

func normalizeStoreMessage(message string) string {
	trimmed := strings.TrimSpace(message)
	if trimmed == "" {
		return "Request validation failed."
	}

	if strings.HasPrefix(strings.ToLower(trimmed), "pq:") {
		trimmed = strings.TrimSpace(trimmed[3:])
	}
	trimmed = strings.TrimSuffix(trimmed, ".")
	if trimmed == "" {
		return "Request validation failed."
	}

	return strings.ToUpper(trimmed[:1]) + trimmed[1:] + "."
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if strings.TrimSpace(value) != "" {
			return value
		}
	}
	return ""
}
