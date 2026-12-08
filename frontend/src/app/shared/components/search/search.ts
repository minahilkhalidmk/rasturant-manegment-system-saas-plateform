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
      border: 1px solid rgba(212,175,55,.16);
      background: rgba(255,255,255,.03);
      color: rgba(255,248,238,.55);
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
      color: rgba(255,248,238,.38);
    }
  `,
})
export class SearchComponent {
  readonly query = model('');
}
