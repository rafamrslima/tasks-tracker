package repository

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kanban/backend/internal/db"
	"github.com/kanban/backend/internal/models"
)

type HistoryRepository struct {
	pool *pgxpool.Pool
}

func NewHistoryRepository(pool *pgxpool.Pool) *HistoryRepository {
	return &HistoryRepository{pool: pool}
}

func (r *HistoryRepository) Create(ctx context.Context, q db.Querier, taskID uuid.UUID, from *models.TaskStatus, to models.TaskStatus) error {
	_, err := q.Exec(ctx, `
		INSERT INTO status_history (task_id, from_status, to_status)
		VALUES ($1, $2, $3)
	`, taskID, from, to)
	if err != nil {
		return fmt.Errorf("insert status history: %w", err)
	}
	return nil
}

func (r *HistoryRepository) GetByTaskID(ctx context.Context, taskID uuid.UUID) ([]models.StatusHistory, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, task_id, from_status, to_status, changed_at
		FROM status_history
		WHERE task_id = $1
		ORDER BY changed_at ASC
	`, taskID)
	if err != nil {
		return nil, fmt.Errorf("query history: %w", err)
	}
	defer rows.Close()

	var history []models.StatusHistory
	for rows.Next() {
		var h models.StatusHistory
		if err := rows.Scan(&h.ID, &h.TaskID, &h.FromStatus, &h.ToStatus, &h.ChangedAt); err != nil {
			return nil, err
		}
		history = append(history, h)
	}
	if history == nil {
		history = []models.StatusHistory{}
	}
	return history, rows.Err()
}
