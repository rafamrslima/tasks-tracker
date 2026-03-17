CREATE TYPE task_status AS ENUM ('open', 'in_progress', 'blocked', 'done');

CREATE TABLE tasks (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title         VARCHAR(100) NOT NULL CHECK (title ~ '^[a-zA-Z0-9 ]+$'),
    description   VARCHAR(500),
    status        task_status NOT NULL DEFAULT 'open',
    blocked_reason TEXT,
    deadline      TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT blocked_reason_required
        CHECK (
            status != 'blocked' OR
            (blocked_reason IS NOT NULL AND blocked_reason != '')
        )
);

CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_created_at ON tasks(created_at DESC);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
