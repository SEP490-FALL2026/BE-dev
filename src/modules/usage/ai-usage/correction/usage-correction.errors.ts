/** Caller attempted to delete collector usage rows from a period they themselves held on the device. */
export class UsageCorrectionSelfChangeError extends Error {
  constructor() {
    super('You cannot delete collector usage data covering a period when you held this device.');
    this.name = 'UsageCorrectionSelfChangeError';
  }
}

/** Caller has no acting IT Admin authority over any holder of the device. */
export class UsageCorrectionForbiddenError extends Error {
  constructor() {
    super('You do not have permission to correct collector usage data for this device.');
    this.name = 'UsageCorrectionForbiddenError';
  }
}
