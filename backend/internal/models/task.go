package models

import (
	"time"

	"github.com/google/uuid"
)

type TaskStatus string

const (
	StatusOpen       TaskStatus = "open"
	StatusInProgress TaskStatus = "in_progress"
	StatusBlocked    TaskStatus = "blocked"
	StatusDone       TaskStatus = "done"
)

func (s TaskStatus) Valid() bool {
	switch s {
	case StatusOpen, StatusInProgress, StatusBlocked, StatusDone:
		return true
	}
	return false
}

type Task struct {
	ID            uuid.UUID  `json:"id"`
	Title         string     `json:"title"`
	Description   *string    `json:"description"`
	Status        TaskStatus `json:"status"`
	BlockedReason *string    `json:"blocked_reason"`
	Deadline      *time.Time `json:"deadline"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

type StatusHistory struct {
	ID         uuid.UUID  `json:"id"`
	TaskID     uuid.UUID  `json:"task_id"`
	FromStatus *TaskStatus `json:"from_status"`
	ToStatus   TaskStatus `json:"to_status"`
	ChangedAt  time.Time  `json:"changed_at"`
}

type CreateTaskRequest struct {
	Title         string     `json:"title"`
	Description   *string    `json:"description"`
	Status        TaskStatus `json:"status"`
	BlockedReason *string    `json:"blocked_reason"`
	Deadline      *time.Time `json:"deadline"`
}

type UpdateTaskRequest struct {
	Title         string     `json:"title"`
	Description   *string    `json:"description"`
	Status        TaskStatus `json:"status"`
	BlockedReason *string    `json:"blocked_reason"`
	Deadline      *time.Time `json:"deadline"`
}

type UpdateStatusRequest struct {
	Status        TaskStatus `json:"status"`
	BlockedReason *string    `json:"blocked_reason"`
}
