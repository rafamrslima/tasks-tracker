import { Component, Output, EventEmitter, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-blocked-reason-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './blocked-reason-modal.component.html',
  styleUrl: './blocked-reason-modal.component.scss',
})
export class BlockedReasonModalComponent implements AfterViewInit {
  @Output() confirmed = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('input') inputRef!: ElementRef<HTMLTextAreaElement>;

  reason = '';

  ngAfterViewInit(): void {
    setTimeout(() => this.inputRef?.nativeElement.focus(), 50);
  }

  confirm(): void {
    const trimmed = this.reason.trim();
    if (!trimmed) return;
    this.confirmed.emit(trimmed);
  }

  cancel(): void {
    this.cancelled.emit();
  }
}
