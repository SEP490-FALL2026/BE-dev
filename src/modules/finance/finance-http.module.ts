import { Module } from '@nestjs/common';
import { OrganizationModule } from '../organization/organization.module';
import { CurrenciesController } from './currency/currencies.controller';
import { ExchangeRatesController } from './exchange-rate/exchange-rates.controller';
import { FinanceModule } from './finance.module';

@Module({
  imports: [FinanceModule, OrganizationModule],
  controllers: [CurrenciesController, ExchangeRatesController],
})
export class FinanceHttpModule {}
