import { Pipe, PipeTransform } from '@angular/core';
import { formatUkPhone } from '../../core/utils/phone.utils';

@Pipe({
  name: 'ukPhone',
  standalone: true,
})
export class UkPhonePipe implements PipeTransform {
  transform(value: string | null | undefined, fallback = '—'): string {
    return formatUkPhone(value, fallback);
  }
}
