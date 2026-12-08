import { Pipe, PipeTransform } from '@angular/core';
import { formatPkr } from '../../core/config/restaurant.config';

@Pipe({ name: 'pkr' })
export class PkrPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatPkr(value ?? 0);
  }
}
