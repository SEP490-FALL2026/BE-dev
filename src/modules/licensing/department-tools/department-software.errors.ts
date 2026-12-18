import type { DepartmentSoftwareItem } from './department-software.policy';

/** A place to add is already in the list of the department (the unique index said so): nothing of the request was written. */
export class DepartmentSoftwareAlreadyListedError extends Error {
  constructor(readonly places: readonly DepartmentSoftwareItem[]) {
    super('The software is already in the list of the department.');
    this.name = 'DepartmentSoftwareAlreadyListedError';
  }
}

/** A place to take out is not in the list of the department (it never was, was taken out already, or is in another department). */
export class DepartmentSoftwareEntryNotFoundError extends Error {
  constructor(readonly entryIds: readonly string[]) {
    super('A place to take out is not in the list of the department.');
    this.name = 'DepartmentSoftwareEntryNotFoundError';
  }
}

/** The proposal does not exist, or its department is outside the IT Admin's read scope: they cannot tell it from one that is not there. */
export class DepartmentSoftwareProposalNotFoundError extends Error {
  constructor() {
    super('The proposal does not exist.');
    this.name = 'DepartmentSoftwareProposalNotFoundError';
  }
}

/** The proposal is in the IT Admin's read scope, but they are not an acting IT Admin (in charge or appointed substitute) of its department. */
export class DepartmentSoftwareNotInChargeError extends Error {
  constructor() {
    super('Only an acting IT Admin of the department may decide its software proposals.');
    this.name = 'DepartmentSoftwareNotInChargeError';
  }
}

/** The IT Admin who accepts or rejects is the person who made the proposal (`SoD-4`): another IT Admin in charge decides it. */
export class DepartmentSoftwareOwnProposalError extends Error {
  constructor() {
    super('A proposal is not decided by the person who made it.');
    this.name = 'DepartmentSoftwareOwnProposalError';
  }
}

/** The department already has an open proposal for the place (the partial unique index said so). */
export class DepartmentSoftwareProposalOpenError extends Error {
  constructor() {
    super('The department already has an open proposal for this software.');
    this.name = 'DepartmentSoftwareProposalOpenError';
  }
}

/** The proposal was decided already, by this IT Admin or another: it is decided once. */
export class DepartmentSoftwareProposalDecidedError extends Error {
  constructor() {
    super('The proposal was decided already.');
    this.name = 'DepartmentSoftwareProposalDecidedError';
  }
}

/** The software proposed as NEW_APPLICATION already exists in the catalog (VD-6). */
export class DepartmentSoftwareAlreadyInCatalogError extends Error {
  constructor(readonly applicationId: string) {
    super('The proposed software already exists in the catalog.');
    this.name = 'DepartmentSoftwareAlreadyInCatalogError';
  }
}

/** Accepting a SENSITIVE NEW_APPLICATION proposal requires a security opinion (VD-9). */
export class DepartmentSoftwareSecurityOpinionRequiredError extends Error {
  constructor() {
    super('A security opinion is required when dataClass is SENSITIVE.');
    this.name = 'DepartmentSoftwareSecurityOpinionRequiredError';
  }
}

/** Accepting a NEW_APPLICATION proposal named an application that does not match the proposed software (SPEC §11.2.1). */
export class DepartmentSoftwareApplicationMismatchError extends Error {
  constructor(
    readonly expectedName: string,
    readonly expectedHost: string,
  ) {
    super('The selected application does not match the proposed software.');
    this.name = 'DepartmentSoftwareApplicationMismatchError';
  }
}

/** Accepting a NEW_APPLICATION proposal failed body schema validation (mapped to 422 VALIDATION_ERROR). */
export class DepartmentSoftwareAcceptanceInvalidError extends Error {
  constructor(readonly issues: readonly { code: string; path: string }[]) {
    super('Request validation failed.');
    this.name = 'DepartmentSoftwareAcceptanceInvalidError';
  }
}

/** Accepting a NEW_APPLICATION proposal mismatched internalSoftware and plan provisioningType K5 (VD-12). */
export class DepartmentSoftwareKindMismatchError extends Error {
  constructor() {
    super('Internal software proposals must use a K5 plan, and external software must use a non-K5 plan.');
    this.name = 'DepartmentSoftwareKindMismatchError';
  }
}
