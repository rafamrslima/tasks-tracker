package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kanban/backend/internal/db"
	"github.com/kanban/backend/internal/models"
)

var ErrNotFound = errors.New("not found")

type TaskRepository struct {
	pool *pgxpool.Pool
}

func NewTaskRepository(pool *pgxpool.Pool) *TaskRepository {
	return &TaskRepository{pool: pool}
}

func (r *TaskRepository) GetAll(ctx context.Context, status *string) ([]models.Task, error) {
	query := `
		SELECT id, title, description, status, blocked_reason, deadline, created_at, updated_at
		FROM tasks
	`
	args := []any{}

	if status != nil {
		query += " WHERE status = $1"
		args = append(args, *status)
	}
	query += " ORDER BY created_at DESC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query tasks: %w", err)
	}
	defer rows.Close()

	var tasks []models.Task
	for rows.Next() {
		t, err := scanTask(rows)
		if err != nil {
			return nil, err
		}
		tasks = append(tasks, t)
	}
	if tasks == nil {
		tasks = []models.Task{}
	}
	return tasks, rows.Err()
}

func (r *TaskRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.Task, error) {
	return getByID(ctx, r.pool, id)
}

func getByID(ctx context.Context, q db.Querier, id uuid.UUID) (*models.Task, error) {
	row := q.QueryRow(ctx, `
		SELECT id, title, description, status, blocked_reason, deadline, created_at, updated_at
		FROM tasks WHERE id = $1
	`, id)

	t, err := scanTask(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (r *TaskRepository) Create(ctx context.Context, q db.Querier, req models.CreateTaskRequest) (*models.Task, error) {
	status := req.Status
	if status == "" {
		status = models.StatusOpen
	}

	row := q.QueryRow(ctx, `
		INSERT INTO tasks (title, description, status, blocked_reason, deadline)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, title, description, status, blocked_reason, deadline, created_at, updated_at
	`, req.Title, req.Description, status, req.BlockedReason, req.Deadline)

	t, err := scanTask(row)
	if err != nil {
		return nil, fmt.Errorf("create task: %w", err)
	}
	return &t, nil
}

func (r *TaskRepository) Update(ctx context.Context, q db.Querier, id uuid.UUID, req models.UpdateTaskRequest) (*models.Task, error) {
	row := q.QueryRow(ctx, `
		UPDATE tasks
		SET title = $2, description = $3, status = $4, blocked_reason = $5, deadline = $6
		WHERE id = $1
		RETURNING id, title, description, status, blocked_reason, deadline, created_at, updated_at
	`, id, req.Title, req.Description, req.Status, req.BlockedReason, req.Deadline)

	t, err := scanTask(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("update task: %w", err)
	}
	return &t, nil
}

func (r *TaskRepository) UpdateStatus(ctx context.Context, q db.Querier, id uuid.UUID, req models.UpdateStatusRequest) (*models.Task, error) {
	row := q.QueryRow(ctx, `
		UPDATE tasks
		SET status = $2, blocked_reason = $3
		WHERE id = $1
		RETURNING id, title, description, status, blocked_reason, deadline, created_at, updated_at
	`, id, req.Status, req.BlockedReason)

	t, err := scanTask(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("update status: %w", err)
	}
	return &t, nil
}

func (r *TaskRepository) Delete(ctx context.Context, id uuid.UUID) error {
	result, err := r.pool.Exec(ctx, "DELETE FROM tasks WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("delete task: %w", err)
	}
	if result.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanTask(row scanner) (models.Task, error) {
	var t models.Task
	err := row.Scan(
		&t.ID, &t.Title, &t.Description, &t.Status,
		&t.BlockedReason, &t.Deadline, &t.CreatedAt, &t.UpdatedAt,
	)
	return t, err
}
