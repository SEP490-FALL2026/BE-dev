import { createHash } from 'node:crypto';

export interface LuaScriptSpec {
  source: string;
  sha1: string;
}

function defineScript(source: string): LuaScriptSpec {
  const trimmed = source.trim();
  return {
    source: trimmed,
    sha1: createHash('sha1').update(trimmed).digest('hex'),
  };
}

/**
 * KEYS[1]: hrKey (ZSET of issuedAt scores)
 * ARGV[1]: nowMs
 * ARGV[2]: cooldownMs (60000)
 * ARGV[3]: hourlyLimit (5)
 * ARGV[4]: hourlyWindowMs (3600000)
 */
export const CHECK_LIMITS_LUA = defineScript(`
local hrKey = KEYS[1]
local now = tonumber(ARGV[1])
local cooldownMs = tonumber(ARGV[2])
local hourlyLimit = tonumber(ARGV[3])
local hourlyWindowMs = tonumber(ARGV[4])

local entries = redis.call('ZREVRANGEBYSCORE', hrKey, '+inf', '(' .. tostring(now - hourlyWindowMs), 'WITHSCORES')
local count = #entries / 2
local cooldownEnds = 0
if count >= 1 then
  cooldownEnds = tonumber(entries[2]) + cooldownMs
end
local windowEnds = 0
if count >= hourlyLimit then
  windowEnds = tonumber(entries[hourlyLimit * 2]) + hourlyWindowMs
end
local waitUntil = math.max(cooldownEnds, windowEnds)
if waitUntil > now then
  return {'RATE_LIMITED', tostring(math.ceil((waitUntil - now) / 1000))}
end
return {'ALLOWED'}
`);

/**
 * KEYS[1]: chKey, KEYS[2]: curKey, KEYS[3]: hrKey
 * ARGV[1]: prefix, ARGV[2]: nowMs, ARGV[3]: challengeId, ARGV[4]: org, ARGV[5]: purpose,
 * ARGV[6]: subject, ARGV[7]: scope, ARGV[8]: actorEmp, ARGV[9]: actorUser, ARGV[10]: sentTo,
 * ARGV[11]: codeHash, ARGV[12]: stmtVer, ARGV[13]: outboxId, ARGV[14]: issuedAtMs, ARGV[15]: expiresAtMs,
 * ARGV[16]: cooldownMs, ARGV[17]: hourlyLimit, ARGV[18]: hourlyWindowMs, ARGV[19]: ttlPadMs
 */
export const ISSUE_LUA = defineScript(`
local chKey = KEYS[1]
local curKey = KEYS[2]
local hrKey = KEYS[3]

local prefix = ARGV[1]
local now = tonumber(ARGV[2])
local challengeId = ARGV[3]
local org = ARGV[4]
local purpose = ARGV[5]
local subject = ARGV[6]
local scope = ARGV[7]
local actorEmp = ARGV[8]
local actorUser = ARGV[9]
local sentTo = ARGV[10]
local codeHash = ARGV[11]
local stmtVer = ARGV[12]
local outboxId = ARGV[13]
local issuedAt = tonumber(ARGV[14])
local expiresAt = tonumber(ARGV[15])
local cooldownMs = tonumber(ARGV[16])
local hourlyLimit = tonumber(ARGV[17])
local hourlyWindowMs = tonumber(ARGV[18])
local ttlPadMs = tonumber(ARGV[19])

redis.call('ZREMRANGEBYSCORE', hrKey, '-inf', now - hourlyWindowMs)
local entries = redis.call('ZREVRANGEBYSCORE', hrKey, '+inf', '(' .. tostring(now - hourlyWindowMs), 'WITHSCORES')
local count = #entries / 2
local cooldownEnds = 0
if count >= 1 then
  cooldownEnds = tonumber(entries[2]) + cooldownMs
end
local windowEnds = 0
if count >= hourlyLimit then
  windowEnds = tonumber(entries[hourlyLimit * 2]) + hourlyWindowMs
end
local waitUntil = math.max(cooldownEnds, windowEnds)
if waitUntil > now then
  return {'RATE_LIMITED', tostring(math.ceil((waitUntil - now) / 1000))}
end

local prevId = redis.call('GET', curKey)
local supersededId = ''
if prevId then
  local prevChKey = prefix .. ':otp:ch:' .. prevId
  local prevState = redis.call('HGET', prevChKey, 'state')
  local prevExpires = tonumber(redis.call('HGET', prevChKey, 'expiresAt') or '0')
  if prevState == 'PENDING' then
    redis.call('DEL', prevChKey)
    if prevExpires > now then
      supersededId = prevId
    end
  end
end

redis.call(
  'HSET', chKey,
  'org', org, 'purpose', purpose, 'subject', subject, 'scope', scope,
  'actorEmp', actorEmp, 'actorUser', actorUser, 'sentTo', sentTo,
  'codeHash', codeHash, 'stmtVer', stmtVer, 'outboxId', outboxId,
  'attempts', '0', 'state', 'PENDING', 'verifyToken', '', 'verifyingUntil', '0',
  'issuedAt', tostring(issuedAt), 'expiresAt', tostring(expiresAt)
)
local ttlMs = math.max(1, (expiresAt - now) + ttlPadMs)
redis.call('PEXPIRE', chKey, ttlMs)
redis.call('SET', curKey, challengeId, 'PX', ttlMs)
redis.call('ZADD', hrKey, issuedAt, challengeId)
redis.call('PEXPIRE', hrKey, hourlyWindowMs + ttlPadMs)
return {'ISSUED', supersededId}
`);

/**
 * KEYS[1]: chKey
 * ARGV[1]: nowMs, ARGV[2]: org, ARGV[3]: actorEmp, ARGV[4]: purpose, ARGV[5]: subject,
 * ARGV[6]: stmtVer, ARGV[7]: currentStmtVer, ARGV[8]: candidateHash, ARGV[9]: newSettleToken,
 * ARGV[10]: maxAttempts, ARGV[11]: verifyingTtlMs
 */
export const VERIFY_LUA = defineScript(`
local chKey = KEYS[1]
if redis.call('EXISTS', chKey) == 0 then
  return {'EXPIRED'}
end

local now = tonumber(ARGV[1])
local org = ARGV[2]
local actorEmp = ARGV[3]
local purpose = ARGV[4]
local subject = ARGV[5]
local stmtVer = ARGV[6]
local currentStmtVer = ARGV[7]
local candidateHash = ARGV[8]
local newSettleToken = ARGV[9]
local maxAttempts = tonumber(ARGV[10])
local verifyingTtlMs = tonumber(ARGV[11])

local v = redis.call(
  'HMGET', chKey,
  'org', 'actorEmp', 'purpose', 'subject', 'stmtVer', 'codeHash',
  'attempts', 'state', 'verifyingUntil', 'expiresAt',
  'actorUser', 'sentTo', 'outboxId', 'issuedAt', 'scope'
)
local sOrg, sActorEmp, sPurpose, sSubject, sStmtVer, sCodeHash = v[1], v[2], v[3], v[4], v[5], v[6]
local sAttempts, sState, sVerifyingUntil, sExpiresAt = tonumber(v[7] or '0'), v[8], tonumber(v[9] or '0'), tonumber(v[10] or '0')
local sActorUser, sSentTo, sOutboxId, sIssuedAt, sScope = v[11], v[12], v[13], v[14], v[15]

if sOrg ~= org or sActorEmp ~= actorEmp or sPurpose ~= purpose or sExpiresAt <= now then
  return {'EXPIRED'}
end
if sState == 'LOCKED' then
  return {'LOCKED'}
end
if sSubject ~= subject then
  return {'SUBJECT_MISMATCH'}
end
if sStmtVer ~= stmtVer or sStmtVer ~= currentStmtVer then
  return {'STATEMENT_OUTDATED'}
end
if sState == 'VERIFYING' and sVerifyingUntil > now then
  return {'IN_PROGRESS'}
end

if sCodeHash ~= candidateHash then
  local attempts = sAttempts + 1
  local locked = 0
  if attempts >= maxAttempts then
    redis.call('HSET', chKey, 'attempts', tostring(attempts), 'state', 'LOCKED')
    locked = 1
  else
    redis.call('HSET', chKey, 'attempts', tostring(attempts))
  end
  local attemptsLeft = math.max(0, maxAttempts - attempts)
  return {'WRONG', tostring(attemptsLeft), tostring(locked)}
end

local verifyingUntil = now + verifyingTtlMs
redis.call('HSET', chKey, 'state', 'VERIFYING', 'verifyToken', newSettleToken, 'verifyingUntil', tostring(verifyingUntil))
return {'OK', newSettleToken, sOrg, sActorEmp, sActorUser, sPurpose, sSubject, sScope, sSentTo, sCodeHash, sStmtVer, sOutboxId, sIssuedAt, tostring(sExpiresAt)}
`);

/**
 * KEYS[1]: chKey
 * ARGV[1]: prefix, ARGV[2]: challengeId, ARGV[3]: settleToken, ARGV[4]: committed ('1' | '0')
 */
export const SETTLE_LUA = defineScript(`
local chKey = KEYS[1]
if redis.call('EXISTS', chKey) == 0 then
  return 0
end

local prefix = ARGV[1]
local challengeId = ARGV[2]
local settleToken = ARGV[3]
local committed = ARGV[4]

if committed == '1' then
  local v = redis.call('HMGET', chKey, 'org', 'actorEmp', 'purpose', 'subject', 'scope')
  local curKey = prefix .. ':otp:cur:' .. v[1] .. ':' .. v[2] .. ':' .. v[3]
  if v[5] == 'SUBJECT' then
    curKey = curKey .. ':' .. v[4]
  end
  redis.call('DEL', chKey)
  if redis.call('GET', curKey) == challengeId then
    redis.call('DEL', curKey)
  end
  return 1
end

local v = redis.call('HMGET', chKey, 'state', 'verifyToken')
if v[1] == 'VERIFYING' and v[2] == settleToken then
  redis.call('HSET', chKey, 'state', 'PENDING', 'verifyToken', '', 'verifyingUntil', '0')
  return 1
end
return 0
`);
