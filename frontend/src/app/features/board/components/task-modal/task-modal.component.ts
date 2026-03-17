import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { TaskService } from '../../../../core/services/task.service';
import { Task, TaskStatus, ALL_STATUSES, STATUS_LABELS } from '../../../../core/models/task.model';
import { StatusHistoryComponent } from '../status-history/status-history.component';

function alphanumericValidator(control: AbstractControl) {
  if (!control.value) return null;
  const valid = /^[a-zA-Z0-9 ]+$/.test(control.value);
  return valid ? null : { alphanumeric: true };
}

@Component({
  selector: 'app-task-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, StatusHistoryComponent],
  templateUrl: './task-modal.component.html',
  styleUrl: './task-modal.component.scss',
})
export class TaskModalComponent implements OnInit, OnChanges {
  @Input() task: Task | null = null;
  @Input() initialStatus: TaskStatus = 'open';
  @Output() saved = new EventEmitter<Task>();
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<string>();

  form!: FormGroup;
  allStatuses = ALL_STATUSES;
  statusLabels = STATUS_LABELS;
  saving = false;
  deleting = false;
  serverErrors: Record<string, string> = {};

  get isEditing(): boolean {
    return !!this.task;
  }

  get showBlockedReason(): boolean {
    return this.form?.get('status')?.value === 'blocked';
  }

  constructor(private fb: FormBuilder, private taskService: TaskService) {}

  ngOnInit(): void {
    this.buildForm();
    this.watchStatus();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    if (this.form) {
      this.buildForm();
      this.watchStatus();
    }
  }

  private buildForm(): void {
    const deadlineValue = this.task?.deadline
      ? new Date(this.task.deadline).toISOString().substring(0, 10)
      : '';

    this.form = this.fb.group({
      title: [
        this.task?.title ?? '',
        [Validators.required, Validators.maxLength(100), alphanumericValidator],
      ],
      description: [this.task?.description ?? '', [Validators.maxLength(500)]],
      status: [this.task?.status ?? this.initialStatus, Validators.required],
      blocked_reason: [this.task?.blocked_reason ?? ''],
      deadline: [deadlineValue],
    });
  }

  private watchStatus(): void {
    this.form.get('status')?.valueChanges.subscribe((status: TaskStatus) => {
      const blockedReasonCtrl = this.form.get('blocked_reason')!;
      if (status === 'blocked') {
        blockedReasonCtrl.setValidators(Validators.required);
      } else {
        blockedReasonCtrl.clearValidators();
        blockedReasonCtrl.setValue('');
      }
      blockedReasonCtrl.updateValueAndValidity();
    });
  }

  submit(): void {
    if (this.form.invalid || this.saving) return;

    this.saving = true;
    this.serverErrors = {};

    const v = this.form.value;
    const payload = {
      title: v.title.trim(),
      description: v.description?.trim() || null,
      status: v.status as TaskStatus,
      blocked_reason: v.status === 'blocked' ? (v.blocked_reason?.trim() || null) : null,
      deadline: v.deadline ? new Date(v.deadline).toISOString() : null,
    };

    const request = this.isEditing
      ? this.taskService.updateTask(this.task!.id, payload)
      : this.taskService.createTask(payload);

    request.subscribe({
      next: (task: Task) => {
        this.saving = false;
        this.saved.emit(task);
      },
      error: (err: { status: number; error?: { details?: Record<string, string> } }) => {
        this.saving = false;
        if (err.status === 422 && err.error?.details) {
          this.serverErrors = err.error.details;
        }
      },
    });
  }

  deleteTask(): void {
    if (!this.task || this.deleting) return;
    if (!confirm(`Delete "${this.task.title}"?`)) return;

    this.deleting = true;
    this.taskService.deleteTask(this.task.id).subscribe({
      next: () => {
        this.deleting = false;
        this.deleted.emit(this.task!.id);
      },
      error: () => {
        this.deleting = false;
      },
    });
  }

  close(): void {
    this.closed.emit();
  }

  getFieldError(field: string): string {
    const ctrl = this.form.get(field);
    if (!ctrl?.touched && !ctrl?.dirty) return this.serverErrors[field] ?? '';
    if (ctrl.errors?.['required']) return 'This field is required';
    if (ctrl.errors?.['maxlength']) return `Max ${ctrl.errors['maxlength'].requiredLength} characters`;
    if (ctrl.errors?.['alphanumeric']) return 'Only letters, numbers, and spaces allowed';
    return this.serverErrors[field] ?? '';
  }
}
