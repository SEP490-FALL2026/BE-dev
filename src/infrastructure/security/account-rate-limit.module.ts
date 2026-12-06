import { Module } from '@nestjs/common';
import { AccountRateLimiter } from './account-rate-limit';

@Module({ providers: [AccountRateLimiter], exports: [AccountRateLimiter] })
export class AccountRateLimitModule {}
