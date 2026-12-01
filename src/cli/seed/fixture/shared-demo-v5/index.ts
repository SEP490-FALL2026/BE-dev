import type { DemoFixture } from '../demo-fixture.types';
import { RETIRED_APPLICATIONS_V5, SHARED_DEMO_V5_CATALOG } from './catalog';
import { DOCUMENTS_V5 } from './documents';
import { SHARED_DEMO_V5_FINANCE } from './finance';
import { ORGANIZATION_V5 } from './organization';
import { DEVICES_V5 } from './devices';
import { NOTICES_V5 } from './notices';
import { SERVICE_V5 } from './service';
import { SOFTWARE_LIST_V5 } from './software-list';
import { BEFORE_SPEND, DRAFTS, GROUPS, SPEND_STATES } from './requests';
import {
  AFTER_ABRUPT_DEPARTURE,
  BEFORE_ABRUPT_DEPARTURE,
  FIN_REFUSAL,
  FIN_REFUSAL_SECOND,
  GRANTS_AND_ENDS,
  HOLDINGS,
  TICKET_T02,
} from './requests-extra';
import { SEATS_V5 } from './seats';
import { USAGE_V5 } from './usage';

/*
 * Shared demo v5 (SEED-TABLE, wave 8). It is registered while it grows (D-13): the parts not written yet are empty so that the real seed of
 * each package can be read against SEED-TABLE §6 before the next one starts. `marker: 'W8'` makes the tag of a Request `[W8-Rnn]`.
 */
export const SHARED_DEMO_V5: DemoFixture = {
  id: 'shared-demo-v5',
  marker: 'W8',
  emailDomain: 'saoviet.example',
  currency: 'VND',
  ...ORGANIZATION_V5,
  ...SHARED_DEMO_V5_CATALOG,
  ...SHARED_DEMO_V5_FINANCE,
  ...DOCUMENTS_V5,
  ...USAGE_V5,
  seats: SEATS_V5,
  planTerms: [],
  // The order is the order of sending: the seats the others are compared with first, R41 waits while R19 is judged, then is refused.
  requests: [
    ...HOLDINGS,
    ...TICKET_T02,
    ...GRANTS_AND_ENDS,
    ...GROUPS,
    ...BEFORE_SPEND,
    ...FIN_REFUSAL,
    ...SPEND_STATES,
    ...FIN_REFUSAL_SECOND,
    ...BEFORE_ABRUPT_DEPARTURE,
    ...AFTER_ABRUPT_DEPARTURE,
  ],
  drafts: DRAFTS,
  // Office keys: 8 bought, 30 activations each; the Visio store stays empty on purpose (R26 waits for IT to enter keys).
  keys: [{ lot: 'm365-office-stock', count: 8, maxActivations: 30 }],
  ...DEVICES_V5,
  ...SERVICE_V5,
  // The accounts whose queues carry the cards of the analysis: the heads of the departments that have one and the spending approver (SEED-TABLE §3.5).
  aiSummaries: ['NV-ENGH', 'NV-DESH', 'NV-FINH', 'NV-CEO'],
  retiredApplications: [...RETIRED_APPLICATIONS_V5],
  ...SOFTWARE_LIST_V5,
  ...NOTICES_V5,
};
