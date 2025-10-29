import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Errors } from '../../../core/models/errors.model';

// NOT: takeUntilDestroyed yapilan her bir subscription'i component yok oldugunda
// otomatik unsubscribe edererek memory leak'i onler.
// takeUntilDestroyed gerekmez cunku burada yapilan bir subscription yok
// dolayisiyla memory leak olmamasi icin unsubscribe islemi de gerekmiyor

@Component({
  selector: 'app-list-errors',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './list-errors.component.html',
  styleUrls: ['./list-errors.component.css']
})
export class ListErrorsComponent {
  errorList: string[] = [];

  // trackBy for ngFor to avoid re-rendering identical items
  trackByError(index: number, item: string) {
    return item;
  }

  // Accept either a BaseResponse-like object or our Errors shape
  @Input() set errors(value: Errors | null | undefined) {
    if (!value) {
      this.errorList = [];
      return;
    }

    const list: string[] = [];

    // General errors array
    if (Array.isArray(value.errors) && value.errors.length) {
      list.push(...value.errors);
    }

    // validationErrors object: field -> messages[]
    if (value.validationErrors) {
      Object.entries(value.validationErrors).forEach(([field, messages]) => {
        if (Array.isArray(messages)) {
          messages.forEach(msg => list.push(`${field}: ${msg}`));
        } else if (messages) {
          list.push(`${field}: ${String(messages)}`);
        }
      });
    }

    this.errorList = list;
  }
}
