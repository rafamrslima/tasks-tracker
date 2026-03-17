import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, transferArrayItem } from '@angular/cdk/drag-drop';
import { TaskService } from '../../core/services/task.service';
import { Task, TaskStatus, ALL_STATUSES, STATUS_LABELS } from '../../core/models/task.model';
import { BoardColumnComponent } from './components/board-column/board-column.component';
import { TaskModalComponent } from './components/task-modal/task-modal.component';
import { BlockedReasonModalComponent } from './components/blocked-reason-modal/blocked-reason-modal.component';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    BoardColumnComponent,
    TaskModalComponent,
    BlockedReasonModalComponent,
  ],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
})
export class BoardComponent implements OnInit {
  columns: Record<TaskStatus, Task[]> = {
    open: [],
    in_progress: [],
    blocked: [],
    done: [],
  };

  statuses = ALL_STATUSES;
  statusLabels = STATUS_LABELS;
  connectedLists = ALL_STATUSES.map((s) => `list-${s}`);

  selectedTask: Task | null = null;
  modalOpen = false;
  isCreating = false;
  initialStatus: TaskStatus = 'open';

  pendingDrop: {
    task: Task;
    fromStatus: TaskStatus;
    fromIndex: number;
    toStatus: TaskStatus;
    toIndex: number;
  } | null = null;
  blockedReasonModalOpen = false;

  constructor(private taskService: TaskService) {}

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    this.taskService.getTasks().subscribe((tasks) => {
      const cols: Record<TaskStatus, Task[]> = {
        open: [],
        in_progress: [],
        blocked: [],
        done: [],
      };
      for (const task of tasks) {
        cols[task.status].push(task);
      }
      this.columns = cols;
    });
  }

  getListId(status: TaskStatus): string {
    return `list-${status}`;
  }

  onDrop(event: CdkDragDrop<Task[]>, toStatus: TaskStatus): void {
    if (event.previousContainer === event.container) {
      return;
    }

    const task = event.item.data as Task;
    const fromStatus = task.status;
    const fromIndex = event.previousIndex;
    const toIndex = event.currentIndex;

    if (toStatus === 'blocked') {
      this.pendingDrop = { task, fromStatus, fromIndex, toStatus, toIndex };
      this.blockedReasonModalOpen = true;
      return;
    }

    this.executeMove(task, fromStatus, fromIndex, toStatus, toIndex, null);
  }

  onBlockedReasonConfirm(reason: string): void {
    if (!this.pendingDrop) return;
    const { task, fromStatus, fromIndex, toStatus, toIndex } = this.pendingDrop;
    this.executeMove(task, fromStatus, fromIndex, toStatus, toIndex, reason);
    this.pendingDrop = null;
    this.blockedReasonModalOpen = false;
  }

  onBlockedReasonCancel(): void {
    this.pendingDrop = null;
    this.blockedReasonModalOpen = false;
  }

  private executeMove(
    task: Task,
    fromStatus: TaskStatus,
    fromIndex: number,
    toStatus: TaskStatus,
    toIndex: number,
    blockedReason: string | null
  ): void {
    const fromList = this.columns[fromStatus];
    const toList = this.columns[toStatus];

    transferArrayItem(fromList, toList, fromIndex, toIndex);
    // Optimistically update the task status in the local array
    toList[toIndex] = { ...toList[toIndex], status: toStatus, blocked_reason: blockedReason };

    this.taskService
      .updateStatus(task.id, {
        status: toStatus,
        blocked_reason: blockedReason,
      })
      .subscribe({
        next: (updated) => {
          const idx = toList.findIndex((t) => t.id === updated.id);
          if (idx !== -1) toList[idx] = updated;
        },
        error: () => {
          // Revert: move the task back
          const revertIdx = toList.findIndex((t) => t.id === task.id);
          if (revertIdx !== -1) {
            transferArrayItem(toList, fromList, revertIdx, fromIndex);
          }
        },
      });
  }

  openCreateModal(status: TaskStatus = 'open'): void {
    this.selectedTask = null;
    this.initialStatus = status;
    this.isCreating = true;
    this.modalOpen = true;
  }

  openEditModal(task: Task): void {
    this.selectedTask = task;
    this.isCreating = false;
    this.modalOpen = true;
  }

  onModalSaved(task: Task): void {
    this.modalOpen = false;
    this.loadTasks();
  }

  onModalClosed(): void {
    this.modalOpen = false;
    this.selectedTask = null;
  }

  onTaskDeleted(taskId: string): void {
    this.modalOpen = false;
    this.selectedTask = null;
    this.loadTasks();
  }

  onQuickAdd(title: string, status: TaskStatus): void {
    this.taskService.createTask({ title, status }).subscribe((task) => {
      this.columns[task.status].push(task);
    });
  }
}
