import { Prisma } from '../../../../generated/prisma/client';
import { readSqlState } from '../../../../infrastructure/database/transaction-runner';

import { EmergencyLineFullError } from '../workspace.errors';

function prismaConstraintIs(error: Prisma.PrismaClientKnownRequestError, code: string, name: string): boolean {
  if (readSqlState(error) !== code) return false;
  const meta = error.meta as { driverAdapterError?: { cause?: { originalMessage?: string } } } | undefined;
  return meta?.driverAdapterError?.cause?.originalMessage?.includes(`"${name}"`) ?? false;
}

function constraintIs(error: unknown, code: string, name: string): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return prismaConstraintIs(error, code, name);
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === code &&
    'constraint' in error &&
    error.constraint === name
  );
}

export function emergencySeatWriteError(error: unknown): unknown {
  if (
    constraintIs(error, '23514', 'workspace_emergency_seats_capacity') ||
    constraintIs(error, '23P01', 'workspace_emergency_seats_no_overlap')
  )
    return new EmergencyLineFullError();
  return error;
}
