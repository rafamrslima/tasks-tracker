export type TaskStatus = 'open' | 'in_progress' | 'blocked' | 'done';

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  blocked_reason: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

export interface StatusHistory {
  id: string;
  task_id: string;
  from_status: TaskStatus | null;
  to_status: TaskStatus;
  changed_at: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  blocked_reason?: string | null;
  deadline?: string | null;
}

export interface UpdateTaskRequest {
  title: string;
  description?: string | null;
  status: TaskStatus;
  blocked_reason?: string | null;
  deadline?: string | null;
}

export interface UpdateStatusRequest {
  status: TaskStatus;
  blocked_reason?: string | null;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  done: 'Done',
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  open: '#94A3B8',
  in_progress: '#6366F1',
  blocked: '#F43F5E',
  done: '#22C55E',
};

export const ALL_STATUSES: TaskStatus[] = ['open', 'in_progress', 'blocked', 'done'];
