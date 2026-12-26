import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ZodPipe } from '../common/zod.pipe.js';
import {
  handledSchema,
  importSchema,
  trySchema,
  type ImportedChat,
  type TryInput,
} from './chats.schema.js';
import { ChatsService } from './chats.service.js';

@Controller()
export class ChatsController {
  constructor(private readonly chats: ChatsService) {}

  @Get('cases')
  list() {
    return this.chats.list();
  }

  @Patch('cases/:id')
  @HttpCode(204)
  setHandled(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(handledSchema)) body: { handled: boolean },
  ) {
    return this.chats.setHandled(id, body.handled);
  }

  @Post('chats/import')
  import(@Body(new ZodPipe(importSchema)) body: { chats: ImportedChat[] }) {
    return this.chats.import(body.chats);
  }

  @Post('chats/samples')
  importSamples() {
    return this.chats.importSamples();
  }

  @Post('chats/recheck')
  recheck() {
    return this.chats.recheckAll();
  }

  @Delete('chats')
  @HttpCode(204)
  clear() {
    return this.chats.clear();
  }

  @Post('try')
  @HttpCode(200)
  tryOne(@Body(new ZodPipe(trySchema)) body: TryInput) {
    return this.chats.tryOne(body);
  }
}
