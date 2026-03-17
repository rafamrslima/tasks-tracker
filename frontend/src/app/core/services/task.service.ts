import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Task,
  StatusHistory,
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateStatusRequest,
  TaskStatus,
} from '../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly base = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getTasks(status?: TaskStatus): Observable<Task[]> {
    const params: Record<string, string> = {};
    if (status) params['status'] = status;
    return this.http
      .get<{ data: Task[] }>(`${this.base}/tasks`, { params })
      .pipe(map((r) => r.data));
  }

  getTask(id: string): Observable<Task> {
    return this.http
      .get<{ data: Task }>(`${this.base}/tasks/${id}`)
      .pipe(map((r) => r.data));
  }

  createTask(req: CreateTaskRequest): Observable<Task> {
    return this.http
      .post<{ data: Task }>(`${this.base}/tasks`, req)
      .pipe(map((r) => r.data));
  }

  updateTask(id: string, req: UpdateTaskRequest): Observable<Task> {
    return this.http
      .put<{ data: Task }>(`${this.base}/tasks/${id}`, req)
      .pipe(map((r) => r.data));
  }

  updateStatus(id: string, req: UpdateStatusRequest): Observable<Task> {
    return this.http
      .patch<{ data: Task }>(`${this.base}/tasks/${id}/status`, req)
      .pipe(map((r) => r.data));
  }

  deleteTask(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/tasks/${id}`);
  }

  getHistory(taskId: string): Observable<StatusHistory[]> {
    return this.http
      .get<{ data: StatusHistory[] }>(`${this.base}/tasks/${taskId}/history`)
      .pipe(map((r) => r.data));
  }
}
