import { Logger, type LoggerService, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import type Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { describeForOperator } from '../observability/operator-error';
import { connectQuietly, createFailFastRedisClient } from '../redis/redis-client.factory';
import type { RedisSettings } from '../redis/redis.config';
import { CHECK_LIMITS_LUA, ISSUE_LUA, SETTLE_LUA, VERIFY_LUA, type LuaScriptSpec } from './confirmation-code-store.lua';
import {
  CONFIRMATION_CODE_COOLDOWN_MS,
  CONFIRMATION_CODE_HOURLY_LIMIT,
  CONFIRMATION_CODE_HOURLY_WINDOW_MS,
  CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS,
  CONFIRMATION_CODE_REDIS_TTL_PAD_MS,
  CONFIRMATION_CODE_VERIFYING_TTL_MS,
  ConfirmationStoreUnavailableError,
  type CodeKey,
  type ConfirmationCodeStore,
  type IssueResult,
  type LimitResult,
  type StoredCode,
  type SupersedeScope,
  type VerifyCodeInput,
  type VerifyResult,
} from './confirmation-code-store.port';

export const CONFIRMATION_CODE_REDIS_TIMEOUT_MS = 1_000;

function isNoScriptError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('NOSCRIPT');
}

function parseVerifyReply(challengeId: string, reply: string[]): VerifyResult {
  const kind = reply[0];
  if (
    kind === 'EXPIRED' ||
    kind === 'LOCKED' ||
    kind === 'SUBJECT_MISMATCH' ||
    kind === 'STATEMENT_OUTDATED' ||
    kind === 'IN_PROGRESS'
  ) {
    return { kind };
  }
  if (kind === 'WRONG') {
    return { kind: 'WRONG', attemptsLeft: Number(reply[1]), locked: reply[2] === '1' };
  }
  return {
    kind: 'OK',
    settleToken: reply[1],
    code: {
      challengeId,
      organizationId: reply[2],
      actorEmployeeId: reply[3],
      actorAppUserId: reply[4],
      purpose: reply[5],
      subjectKey: reply[6],
      scope: reply[7] as SupersedeScope,
      sentTo: reply[8],
      codeHash: reply[9],
      statementVersion: reply[10],
      emailOutboxId: reply[11],
      issuedAt: new Date(Number(reply[12])),
      expiresAt: new Date(Number(reply[13])),
    },
  };
}

export class RedisConfirmationCodeStore
  implements ConfirmationCodeStore, OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly client: Redis;
  private readonly keyPrefix: string;
  private readonly logger: LoggerService;

  constructor(settings: RedisSettings, logger: LoggerService = new Logger(RedisConfirmationCodeStore.name)) {
    this.keyPrefix = settings.keyPrefix;
    this.logger = logger;
    // No keyPrefix on the client: Lua scripts construct secondary keys from ARGV prefix.
    this.client = createFailFastRedisClient(settings, 'confirmation-code', {
      lazyConnect: true,
      commandTimeoutMs: CONFIRMATION_CODE_REDIS_TIMEOUT_MS,
    });
  }

  async onApplicationBootstrap(): Promise<void> {
    await connectQuietly(this.client, this.logger, 'confirmation-code');
  }

  async onApplicationShutdown(): Promise<void> {
    try {
      if (this.client.status !== 'wait' && this.client.status !== 'end') {
        await this.client.quit();
      }
    } catch (error) {
      this.logger.warn(`Confirmation code Redis connection could not quit: ${describeForOperator(error)}`);
    } finally {
      this.client.disconnect();
    }
  }

  async checkLimits(key: CodeKey, now: Date): Promise<LimitResult> {
    const reply = (await this.evalScript(
      CHECK_LIMITS_LUA,
      [this.hourlyKey(key)],
      [
        String(now.getTime()),
        String(CONFIRMATION_CODE_COOLDOWN_MS),
        String(CONFIRMATION_CODE_HOURLY_LIMIT),
        String(CONFIRMATION_CODE_HOURLY_WINDOW_MS),
      ],
    )) as string[];

    return reply[0] === 'RATE_LIMITED'
      ? { kind: 'RATE_LIMITED', retryAfterSeconds: Number(reply[1]) }
      : { kind: 'ALLOWED' };
  }

  async issue(code: StoredCode, now: Date): Promise<IssueResult> {
    const reply = (await this.evalScript(
      ISSUE_LUA,
      [this.challengeKey(code.challengeId), this.currentKey(code), this.hourlyKey(code)],
      [
        this.keyPrefix,
        String(now.getTime()),
        code.challengeId,
        code.organizationId,
        code.purpose,
        code.subjectKey,
        code.scope,
        code.actorEmployeeId,
        code.actorAppUserId,
        code.sentTo,
        code.codeHash,
        code.statementVersion,
        code.emailOutboxId,
        String(code.issuedAt.getTime()),
        String(code.expiresAt.getTime()),
        String(CONFIRMATION_CODE_COOLDOWN_MS),
        String(CONFIRMATION_CODE_HOURLY_LIMIT),
        String(CONFIRMATION_CODE_HOURLY_WINDOW_MS),
        String(CONFIRMATION_CODE_REDIS_TTL_PAD_MS),
      ],
    )) as string[];

    return reply[0] === 'RATE_LIMITED'
      ? { kind: 'RATE_LIMITED', retryAfterSeconds: Number(reply[1]) }
      : { kind: 'ISSUED', supersededId: reply[1] || null };
  }

  async verify(input: VerifyCodeInput): Promise<VerifyResult> {
    const reply = (await this.evalScript(
      VERIFY_LUA,
      [this.challengeKey(input.challengeId)],
      [
        String(input.now.getTime()),
        input.organizationId,
        input.actorEmployeeId,
        input.purpose,
        input.subjectKey,
        input.statementVersion,
        input.currentStatementVersion,
        input.candidateHash,
        randomUUID(),
        String(CONFIRMATION_CODE_MAX_WRONG_ATTEMPTS),
        String(CONFIRMATION_CODE_VERIFYING_TTL_MS),
      ],
    )) as string[];

    return parseVerifyReply(input.challengeId, reply);
  }

  async settle(challengeId: string, settleToken: string, committed: boolean): Promise<void> {
    await this.evalScript(
      SETTLE_LUA,
      [this.challengeKey(challengeId)],
      [this.keyPrefix, challengeId, settleToken, committed ? '1' : '0'],
    );
  }

  async findOutboxId(challengeId: string): Promise<string | null> {
    try {
      return await this.client.hget(this.challengeKey(challengeId), 'outboxId');
    } catch (error) {
      throw new ConfirmationStoreUnavailableError('Confirmation code store is unavailable', { cause: error });
    }
  }

  private async evalScript(script: LuaScriptSpec, keys: string[], args: string[]): Promise<unknown> {
    try {
      try {
        return await this.client.evalsha(script.sha1, keys.length, ...keys, ...args);
      } catch (error) {
        if (!isNoScriptError(error)) throw error;
        return await this.client.eval(script.source, keys.length, ...keys, ...args);
      }
    } catch (error) {
      throw new ConfirmationStoreUnavailableError('Confirmation code store is unavailable', { cause: error });
    }
  }

  private challengeKey(challengeId: string): string {
    return `${this.keyPrefix}:otp:ch:${challengeId}`;
  }

  private currentKey(key: CodeKey): string {
    const base = `${this.keyPrefix}:otp:cur:${key.organizationId}:${key.actorEmployeeId}:${key.purpose}`;
    return key.scope === 'SUBJECT' ? `${base}:${key.subjectKey}` : base;
  }

  private hourlyKey(key: CodeKey): string {
    return `${this.keyPrefix}:otp:hr:${key.organizationId}:${key.actorEmployeeId}:${key.purpose}:${key.subjectKey}`;
  }
}
