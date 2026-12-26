import { Controller, Get, Inject } from '@nestjs/common';
import { PAYMENT_SOURCE, type PaymentSource } from '../payments/payment-source.js';
import { ReaderClient } from '../reader/reader.client.js';

@Controller('status')
export class StatusController {
  constructor(
    private readonly reader: ReaderClient,
    @Inject(PAYMENT_SOURCE) private readonly payments: PaymentSource,
  ) {}

  @Get()
  async status() {
    const reader = await this.reader.health();
    return {
      reader: reader ?? {
        provider: null,
        ready: false,
        message: 'The Python reader is not running. Start everything with npm run dev.',
      },
      payments: { provider: this.payments.name, message: this.payments.description },
    };
  }
}
