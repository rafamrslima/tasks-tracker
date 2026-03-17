package service

import (
	"context"
	"errors"
	"fmt"
	"regexp"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kanban/backend/internal/models"
	"github.com/kanban/backend/internal/repository"
)

var ErrNotFound = errors.New("not found")

type ValidationErrors map[string]string

func (e ValidationErrors) Error() string {
	return "validation failed"
}

var alphanumericRe = regexp.MustCompile(`^[a-zA-Z0-9 ]+$`)

type TaskService struct {
	pool    *pgxpool.Pool
	tasks   *repository.TaskRepository
	history *repository.HistoryRepository
}

func NewTaskService(pool *pgxpool.Pool, tasks *repository.TaskRepository, history *repository.HistoryRepository) *TaskService {
	return &TaskService{pool: pool, tasks: tasks, history: history}
}

func (s *TaskService) GetAll(ctx context.Context, status *string) ([]models.Task, error) {
	return s.tasks.GetAll(ctx, status)
}

func (s *TaskService) GetByID(ctx context.Context, id uuid.UUID) (*models.Task, error) {
	t, err := s.tasks.GetByID(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotFound
	}
	return t, err
}

func (s *TaskService) Create(ctx context.Context, req models.CreateTaskRequest) (*models.Task, error) {
	if errs := validateCreate(req); len(errs) > 0 {
		return nil, errs
	}

	if req.Status == "" {
		req.Status = models.StatusOpen
	}
	if req.Status != models.StatusBlocked {
		req.BlockedReason = nil
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	task, err := s.tasks.Create(ctx, tx, req)
	if err != nil {
		return nil, err
	}

	if err := s.history.Create(ctx, tx, task.ID, nil, task.Status); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit tx: %w", err)
	}

	return task, nil
}

func (s *TaskService) Update(ctx context.Context, id uuid.UUID, req models.UpdateTaskRequest) (*models.Task, error) {
	if errs := validateUpdate(req); len(errs) > 0 {
		return nil, errs
	}

	existing, err := s.tasks.GetByID(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	if req.Status != models.StatusBlocked {
		req.BlockedReason = nil
	}

	statusChanged := existing.Status != req.Status

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	task, err := s.tasks.Update(ctx, tx, id, req)
	if err != nil {
		return nil, err
	}

	if statusChanged {
		from := existing.Status
		if err := s.history.Create(ctx, tx, id, &from, req.Status); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit tx: %w", err)
	}

	return task, nil
}

func (s *TaskService) UpdateStatus(ctx context.Context, id uuid.UUID, req models.UpdateStatusRequest) (*models.Task, error) {
	if errs := validateStatusUpdate(req); len(errs) > 0 {
		return nil, errs
	}

	existing, err := s.tasks.GetByID(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	if req.Status != models.StatusBlocked {
		req.BlockedReason = nil
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	task, err := s.tasks.UpdateStatus(ctx, tx, id, req)
	if err != nil {
		return nil, err
	}

	from := existing.Status
	if err := s.history.Create(ctx, tx, id, &from, req.Status); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit tx: %w", err)
	}

	return task, nil
}

func (s *TaskService) Delete(ctx context.Context, id uuid.UUID) error {
	err := s.tasks.Delete(ctx, id)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrNotFound
	}
	return err
}

func (s *TaskService) GetHistory(ctx context.Context, taskID uuid.UUID) ([]models.StatusHistory, error) {
	_, err := s.tasks.GetByID(ctx, taskID)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return s.history.GetByTaskID(ctx, taskID)
}

func validateCreate(req models.CreateTaskRequest) ValidationErrors {
	errs := ValidationErrors{}
	if req.Title == "" {
		errs["title"] = "required"
	} else if len(req.Title) > 100 {
		errs["title"] = "must be at most 100 characters"
	} else if !alphanumericRe.MatchString(req.Title) {
		errs["title"] = "must contain only letters, numbers, and spaces"
	}
	if req.Description != nil && len(*req.Description) > 500 {
		errs["description"] = "must be at most 500 characters"
	}
	if req.Status != "" && !req.Status.Valid() {
		errs["status"] = "must be one of: open, in_progress, blocked, done"
	}
	if req.Status == models.StatusBlocked && (req.BlockedReason == nil || *req.BlockedReason == "") {
		errs["blocked_reason"] = "required when status is blocked"
	}
	return errs
}

func validateUpdate(req models.UpdateTaskRequest) ValidationErrors {
	errs := ValidationErrors{}
	if req.Title == "" {
		errs["title"] = "required"
	} else if len(req.Title) > 100 {
		errs["title"] = "must be at most 100 characters"
	} else if !alphanumericRe.MatchString(req.Title) {
		errs["title"] = "must contain only letters, numbers, and spaces"
	}
	if req.Description != nil && len(*req.Description) > 500 {
		errs["description"] = "must be at most 500 characters"
	}
	if !req.Status.Valid() {
		errs["status"] = "must be one of: open, in_progress, blocked, done"
	}
	if req.Status == models.StatusBlocked && (req.BlockedReason == nil || *req.BlockedReason == "") {
		errs["blocked_reason"] = "required when status is blocked"
	}
	return errs
}

func validateStatusUpdate(req models.UpdateStatusRequest) ValidationErrors {
	errs := ValidationErrors{}
	if !req.Status.Valid() {
		errs["status"] = "must be one of: open, in_progress, blocked, done"
	}
	if req.Status == models.StatusBlocked && (req.BlockedReason == nil || *req.BlockedReason == "") {
		errs["blocked_reason"] = "required when status is blocked"
	}
	return errs
}
