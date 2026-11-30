import { Injectable } from '@nestjs/common';

@Injectable()
export class AnalysisClock {
  now(): Date {
    return new Date();
  }
}
