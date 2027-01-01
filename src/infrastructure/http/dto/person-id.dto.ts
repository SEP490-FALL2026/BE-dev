import { z } from 'zod';

/** Person identifier UUID (`employeeId`, `appUserId`, …): normalized to lowercase at request validation (`N3`). */
export const personId = () => z.uuid().toLowerCase();
