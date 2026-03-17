import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TaskService } from '../../../../core/services/task.service';
import { StatusHistory, STATUS_LABELS } from '../../../../core/models/task.model';

@Component({
  selector: 'app-status-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './status-history.component.html',
  styleUrl: './status-history.component.scss',
})
export class StatusHistoryComponent implements OnInit {
  @Input() taskId!: string;

  history: StatusHistory[] = [];
  loading = true;
  statusLabels = STATUS_LABELS;

  constructor(private taskService: TaskService) {}

  ngOnInit(): void {
    this.taskService.getHistory(this.taskId).subscribe({
      next: (h) => {
        this.history = h;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
