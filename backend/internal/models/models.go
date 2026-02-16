package models

type AuthSession struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

type SearchResult struct {
	ID          string `json:"id"`
	Type        string `json:"type"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Route       string `json:"route"`
}

type Notification struct {
	ID        string  `json:"id"`
	Title     string  `json:"title"`
	Message   string  `json:"message"`
	Severity  string  `json:"severity"`
	IsRead    bool    `json:"isRead"`
	Route     *string `json:"route,omitempty"`
	CreatedAt string  `json:"createdAt"`
}

type UserProfile struct {
	ID             string `json:"id"`
	Role           string `json:"role"`
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	Department     string `json:"department,omitempty"`
	Specialization string `json:"specialization,omitempty"`
	Status         string `json:"status"`
}

type Manager struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Email      string `json:"email"`
	Phone      string `json:"phone"`
	Department string `json:"department"`
	Status     string `json:"status"`
}

type Zookeeper struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	Specialization string `json:"specialization"`
	Status         string `json:"status"`
	TasksCompleted int    `json:"tasksCompleted"`
	JoinDate       string `json:"joinDate"`
}

type Cage struct {
	ID               string `json:"id"`
	Name             string `json:"name"`
	Zone             string `json:"zone"`
	Capacity         int    `json:"capacity"`
	CurrentOccupancy int    `json:"currentOccupancy"`
	Status           string `json:"status"`
}

type Animal struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Species      string `json:"species"`
	CageID       string `json:"cageId"`
	Age          int    `json:"age"`
	HealthStatus string `json:"healthStatus"`
	Gender       string `json:"gender"`
}

type Task struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	AssignedTo  string   `json:"assignedTo"`
	Date        string   `json:"date"`
	Time        string   `json:"time"`
	Status      string   `json:"status"`
	Priority    string   `json:"priority"`
	Type        string   `json:"type"`
	RepeatDays  []string `json:"repeatDays"`
	CageID      *string  `json:"cageId,omitempty"`
	AnimalID    *string  `json:"animalId,omitempty"`
	Notes       *string  `json:"notes,omitempty"`
	CompletedAt *string  `json:"completedAt,omitempty"`
}

type ActivityItem struct {
	ID          string `json:"id"`
	Action      string `json:"action"`
	Description string `json:"description"`
	Time        string `json:"time"`
	Type        string `json:"type"`
}

type WeeklyChartPoint struct {
	Day       string `json:"day"`
	Completed int    `json:"completed"`
	Pending   int    `json:"pending"`
}

type DashboardSummary struct {
	ActiveStaff    int `json:"activeStaff"`
	TotalStaff     int `json:"totalStaff"`
	TasksToday     int `json:"tasksToday"`
	CompletedToday int `json:"completedToday"`
	PendingToday   int `json:"pendingToday"`
	OverdueToday   int `json:"overdueToday"`
}

type TaskFilters struct {
	Search     string
	Status     string
	AssignedTo string
	DateFrom   string
	DateTo     string
}

type ReportFilters struct {
	DateFrom    string
	DateTo      string
	ZookeeperID string
}

type UpsertManagerPayload struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Email      string `json:"email"`
	Phone      string `json:"phone"`
	Department string `json:"department"`
	Status     string `json:"status"`
}

type UpsertZookeeperPayload struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	Specialization string `json:"specialization"`
	Status         string `json:"status"`
}

type UpsertCagePayload struct {
	ID               string `json:"id"`
	Name             string `json:"name"`
	Zone             string `json:"zone"`
	Capacity         int    `json:"capacity"`
	CurrentOccupancy int    `json:"currentOccupancy"`
	Status           string `json:"status"`
}

type UpsertAnimalPayload struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Species      string `json:"species"`
	CageID       string `json:"cageId"`
	Age          int    `json:"age"`
	HealthStatus string `json:"healthStatus"`
	Gender       string `json:"gender"`
}

type CreateTaskPayload struct {
	Title       string   `json:"title"`
	Description string   `json:"description"`
	AssignedTo  string   `json:"assignedTo"`
	Date        string   `json:"date"`
	Time        string   `json:"time"`
	Priority    string   `json:"priority"`
	Type        string   `json:"type"`
	RepeatDays  []string `json:"repeatDays"`
	CageID      *string  `json:"cageId"`
	AnimalID    *string  `json:"animalId"`
}

type CompleteTaskPayload struct {
	ID    string `json:"id"`
	Notes string `json:"notes"`
}

type UpdateProfilePayload struct {
	Name           string `json:"name"`
	Phone          string `json:"phone"`
	Department     string `json:"department"`
	Specialization string `json:"specialization"`
}
