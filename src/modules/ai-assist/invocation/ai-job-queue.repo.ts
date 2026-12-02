import { Prisma } from '../../../generated/prisma/client';
import { toTransientError, TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import {
  AI_JOB_TIMING,
  CONFIGURATION_DEFERRAL,
  CONFIGURATION_DEFERRAL_EXPIRED,
  type AiJobTable,
} from './ai-job-queue.types';

export function isTransientJobDatabaseError(error: unknown): boolean {
  return error instanceof TransientDatabaseError || toTransientError(error) !== undefined;
}

function tableSql(table: AiJobTable): Prisma.Sql {
  switch (table) {
    case 'request_analyses':
      return Prisma.sql`request_analyses`;
    case 'purchase_invoice_readings':
      return Prisma.sql`purchase_invoice_readings`;
    default:
      throw new Error('Unknown AI job table');
  }
}

export function notBeforeSql(attempt: 1 | 2): Prisma.Sql {
  const delaySeconds = attempt === 2 ? AI_JOB_TIMING.retryDelaySeconds : 0;
  return Prisma.sql`now() + ${delaySeconds}::int * interval '1 second'`;
}

export function claimNextSql(table: AiJobTable, columns: Prisma.Sql, providerMode?: 'MODEL' | 'SIMULATED'): Prisma.Sql {
  const target = tableSql(table);
  const provider =
    providerMode === undefined ? Prisma.empty : Prisma.sql`AND provider_mode=${providerMode}::"AiProviderMode"`;
  return Prisma.sql`UPDATE ${target} SET status='RUNNING', started_at=now()
    WHERE id=(SELECT id FROM ${target} WHERE status='PENDING' AND not_before<=now() ${provider} ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
    AND status='PENDING' RETURNING ${columns}`;
}

export function releaseToPendingSql(
  table: AiJobTable,
  id: string,
  delaySeconds?: number,
  deferredForConfiguration = false,
): Prisma.Sql {
  const defer =
    delaySeconds === undefined
      ? Prisma.empty
      : Prisma.sql`, not_before=now() + ${delaySeconds}::int * interval '1 second'`;
  return Prisma.sql`UPDATE ${tableSql(table)}
    SET status='PENDING', invocation_id=NULL, started_at=NULL, finished_at=NULL,
        error_code=${deferredForConfiguration ? CONFIGURATION_DEFERRAL : null}${defer}
    WHERE id=${id}::uuid AND status='RUNNING'`;
}

export function expireRunningSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`UPDATE ${tableSql(table)} SET status='FAILED', error_code='AI.PROVIDER_TIMEOUT', finished_at=now()
    WHERE status='RUNNING' AND started_at<now()-${AI_JOB_TIMING.runningStuckSeconds}::int * interval '1 second'
    RETURNING ${columns}`;
}

export function expirePendingSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql {
  const recent = Prisma.sql`now()-${AI_JOB_TIMING.runningStuckSeconds}::int * interval '1 second'`;
  return Prisma.sql`UPDATE ${tableSql(table)} SET status='FAILED',
    error_code=CASE WHEN error_code=${CONFIGURATION_DEFERRAL} THEN ${CONFIGURATION_DEFERRAL_EXPIRED} ELSE 'AI.QUEUE_EXPIRED' END,
    finished_at=now()
    WHERE status='PENDING' AND created_at<now()-${AI_JOB_TIMING.pendingExpireMinutes}::int * interval '1 minute'
    AND (error_code=${CONFIGURATION_DEFERRAL} OR (
      NOT EXISTS (SELECT 1 FROM request_analyses WHERE started_at>${recent})
      AND NOT EXISTS (SELECT 1 FROM purchase_invoice_readings WHERE started_at>${recent})
    )) RETURNING ${columns}`;
}
