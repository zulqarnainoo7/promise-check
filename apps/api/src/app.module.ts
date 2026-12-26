import { type DynamicModule, Module } from '@nestjs/common';
import { Stripe } from 'stripe';
import { ChatsController } from './chats/chats.controller.js';
import { ChatsService } from './chats/chats.service.js';
import { ENV, type Env } from './config/env.js';
import { DatabaseService } from './database/database.service.js';
import { ImportedPayments } from './payments/imported-payments.js';
import { PAYMENT_SOURCE } from './payments/payment-source.js';
import { StripePayments } from './payments/stripe-payments.js';
import { QueueService } from './queue/queue.service.js';
import { ReaderClient } from './reader/reader.client.js';
import { StatusController } from './status/status.controller.js';

@Module({})
export class AppModule {
  static with(env: Env): DynamicModule {
    return {
      module: AppModule,
      controllers: [ChatsController, StatusController],
      providers: [
        { provide: ENV, useValue: env },
        DatabaseService,
        QueueService,
        ReaderClient,
        ChatsService,
        {
          provide: PAYMENT_SOURCE,
          inject: [DatabaseService],
          useFactory: (database: DatabaseService) =>
            env.PAYMENT_PROVIDER === 'stripe'
              ? new StripePayments(new Stripe(env.STRIPE_SECRET_KEY))
              : new ImportedPayments(database),
        },
      ],
    };
  }
}
