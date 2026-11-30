import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor } from 'nestjs-zod';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { SuccessEnvelopeInterceptor } from './interceptors/success-envelope.interceptor';
import { ApplicationZodValidationPipe } from './pipes/zod-validation.pipe';
import { USER_MESSAGES, type UserMessages } from './user-messages.port';

@Module({})
export class HttpInfrastructureModule {
  static register(options: { messages: UserMessages }): DynamicModule {
    return {
      module: HttpInfrastructureModule,
      providers: [
        { provide: USER_MESSAGES, useValue: options.messages },
        { provide: APP_PIPE, useClass: ApplicationZodValidationPipe },
        // Response flow is reversed: envelope first, then Zod validates the wire DTO.
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_INTERCEPTOR, useClass: SuccessEnvelopeInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    };
  }
}
