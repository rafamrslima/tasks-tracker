import { Component, Input, Output, EventEmitter, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TaskStatus } from '../../../../core/models/task.model';

@Component({
  selector: 'app-quick-add',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './quick-add.component.html',
  styleUrl: './quick-add.component.scss',
})
export class QuickAddComponent {
  @Input() status!: TaskStatus;
  @Output() add = new EventEmitter<string>();

  @ViewChild('input') inputRef!: ElementRef<HTMLInputElement>;

  title = '';
  active = false;

  activate(): void {
    this.active = true;
    setTimeout(() => this.inputRef?.nativeElement.focus(), 0);
  }

  submit(): void {
    const trimmed = this.title.trim();
    if (!trimmed) {
      this.cancel();
      return;
    }
    // Validate: alphanumeric + spaces only, max 100 chars
    if (!/^[a-zA-Z0-9 ]+$/.test(trimmed)) {
      return;
    }
    this.add.emit(trimmed.slice(0, 100));
    this.title = '';
    this.active = false;
  }

  cancel(): void {
    this.title = '';
    this.active = false;
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.submit();
    } else if (event.key === 'Escape') {
      this.cancel();
    }
  }
}
