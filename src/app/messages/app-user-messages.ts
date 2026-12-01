import { createUserMessages, mergeMessageCatalog } from '../../infrastructure/http/user-messages';
import type { UserMessageEntry, UserMessages } from '../../infrastructure/http/user-messages.port';
import { AI_ASSIST_ERROR_MESSAGES, AI_ASSIST_SUCCESS_MESSAGES } from './ai-assist.messages';
import { AUTH_ERROR_MESSAGES, AUTH_SUCCESS_MESSAGES } from './auth.messages';
import { POLICIES_ERROR_MESSAGES, POLICIES_SUCCESS_MESSAGES } from './policies.messages';
import { COMMON_ERROR_MESSAGES } from './common-errors.messages';
import { REQUESTS_NEED_ERROR_MESSAGES } from './requests-need.messages';
import { REQUESTS_SPEND_ERROR_MESSAGES } from './requests-spend.messages';
import { REQUESTS_SUCCESS_MESSAGES } from './requests-success.messages';
import { W6_ERROR_MESSAGES, W6_SUCCESS_MESSAGES } from './w6-core.messages';

export const ERROR_MESSAGE_PARTS: readonly Readonly<Record<string, UserMessageEntry>>[] = [
  COMMON_ERROR_MESSAGES,
  AI_ASSIST_ERROR_MESSAGES,
  AUTH_ERROR_MESSAGES,
  POLICIES_ERROR_MESSAGES,
  W6_ERROR_MESSAGES,
  REQUESTS_NEED_ERROR_MESSAGES,
  REQUESTS_SPEND_ERROR_MESSAGES,
];

export const SUCCESS_MESSAGE_PARTS: readonly Readonly<Record<string, UserMessageEntry>>[] = [
  W6_SUCCESS_MESSAGES,
  AI_ASSIST_SUCCESS_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
  POLICIES_SUCCESS_MESSAGES,
  REQUESTS_SUCCESS_MESSAGES,
];

export const APP_ERROR_MESSAGES = mergeMessageCatalog(ERROR_MESSAGE_PARTS);
export const APP_SUCCESS_MESSAGES = mergeMessageCatalog(SUCCESS_MESSAGE_PARTS);

export const APP_USER_MESSAGES: UserMessages = createUserMessages(APP_ERROR_MESSAGES, APP_SUCCESS_MESSAGES);
