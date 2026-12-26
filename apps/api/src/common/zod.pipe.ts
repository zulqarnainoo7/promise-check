import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const first = result.error.issues[0];
    const where = first?.path.join('.');
    throw new BadRequestException(where ? `${where}: ${first?.message}` : first?.message);
  }
}
