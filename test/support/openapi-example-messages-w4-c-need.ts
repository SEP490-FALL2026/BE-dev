import { SUCCESS_MESSAGES_W4_C_SPEND } from './openapi-example-messages-w4-c-spend';

/** Success messages for the ticket need and spend decision operations. */
export const SUCCESS_MESSAGES_W4_C_NEED: Readonly<Record<string, string>> = {
  ...SUCCESS_MESSAGES_W4_C_SPEND,
  requestTicketNeedDecide: 'REQUEST_TICKET.NEED_DECIDED',
};
