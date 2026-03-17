import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Task, TaskStatus } from '../../../../core/models/task.model';
import { TaskCardComponent } from '../task-card/task-card.component';
import { QuickAddComponent } from '../quick-add/quick-add.component';

@Component({
  selector: 'app-board-column',
  standalone: true,
  imports: [CommonModule, DragDropModule, TaskCardComponent, QuickAddComponent],
  templateUrl: './board-column.component.html',
  styleUrl: './board-column.component.scss',
})
export class BoardColumnComponent {
  @Input() status!: TaskStatus;
  @Input() label!: string;
  @Input() tasks: Task[] = [];
  @Input() listId!: string;
  @Input() connectedTo: string[] = [];

  @Output() taskDropped = new EventEmitter<CdkDragDrop<Task[]>>();
  @Output() taskClick = new EventEmitter<Task>();
  @Output() addTask = new EventEmitter<void>();
  @Output() quickAdd = new EventEmitter<string>();

  get otherLists(): string[] {
    return this.connectedTo.filter((id) => id !== this.listId);
  }
}
