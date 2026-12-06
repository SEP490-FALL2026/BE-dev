import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { OrganizationModule } from '../organization/organization.module';
import { CurrencyRepo } from './currency/currency.repo';
import { CurrencyService } from './currency/currency.service';
import { ExchangeRateRepo } from './exchange-rate/exchange-rate.repo';
import { ExchangeRateSyncService } from './exchange-rate/exchange-rate-sync.service';
import { FinanceApi } from './public/finance.api';
import { TaxProfileRepo } from './tax-profile/tax-profile.repo';
import { TaxProfileService } from './tax-profile/tax-profile.service';

@Module({
  imports: [DatabaseModule, AuditModule, OrganizationModule],
  providers: [
    FinanceApi,
    CurrencyService,
    CurrencyRepo,
    TaxProfileRepo,
    TaxProfileService,
    ExchangeRateRepo,
    ExchangeRateSyncService,
  ],
  exports: [FinanceApi, CurrencyService, ExchangeRateRepo, ExchangeRateSyncService],
})
export class FinanceModule {}
