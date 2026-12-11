import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../icon/icon';

@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent],
  template: `
    <label class="search">
      <app-icon name="search" />
      <input
        type="search"
        placeholder="Search dishes..."
        [ngModel]="query()"
        (ngModelChange)="query.set($event)"
        aria-label="Search dishes"
      />
    </label>
  `,
  styles: `
    .search {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 11px 16px;
      border-radius: 999px;
      border: 1px solid rgba(24,24,27,.14);
      background: #ffffff;
      color: var(--tw-muted);
    }
    input {
      flex: 1;
      background: none;
      border: 0;
      color: var(--tw-cream);
      outline: none;
      font-size: .92rem;
    }
    input::placeholder {
      color: var(--tw-muted);
    }
    :host-context([data-template='editorial']) .search {
      background: #161111;
      border-color: rgba(229, 184, 57, 0.28);
    }
  `,
})
export class SearchComponent {
  readonly query = model('');
}
