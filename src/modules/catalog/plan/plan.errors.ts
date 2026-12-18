export class PlanNameInvalidError extends Error {
  constructor() {
    super('A plan name must be 1 to 200 characters.');
    this.name = 'PlanNameInvalidError';
  }
}

export class PlanNoteInvalidError extends Error {
  constructor() {
    super('The revocation note is at most 2000 characters.');
    this.name = 'PlanNoteInvalidError';
  }
}

export class PlanNotFoundError extends Error {
  constructor() {
    super('The plan does not exist.');
    this.name = 'PlanNotFoundError';
  }
}

export class PlanNameTakenError extends Error {
  /** `existing` is the plan of the application that has the name, when it could be read (`QĐ-111b`). */
  constructor(readonly existing: { id: string; name: string; provisioningType: string } | null = null) {
    super('The application already has a plan with this name.');
    this.name = 'PlanNameTakenError';
  }
}

export class PlanApplicationNotFoundError extends Error {
  constructor() {
    super('The application does not exist.');
    this.name = 'PlanApplicationNotFoundError';
  }
}

export class PlanApplicationRetiredError extends Error {
  constructor() {
    super('The application is retired: no plan is declared for it.');
    this.name = 'PlanApplicationRetiredError';
  }
}

export class PlanProvisioningTypeNotSupportedError extends Error {
  constructor() {
    super('The kind K3 (SSO/SCIM) is specified only and cannot be declared yet.');
    this.name = 'PlanProvisioningTypeNotSupportedError';
  }
}

export class PlanProvisioningTypeMismatchError extends Error {
  constructor() {
    super('An internal application has only K5 plans, and K5 belongs to internal applications only.');
    this.name = 'PlanProvisioningTypeMismatchError';
  }
}

export class PlanPricingModelRequiredError extends Error {
  constructor() {
    super('A plan of kind K1, K2 or K4 names its pricing model.');
    this.name = 'PlanPricingModelRequiredError';
  }
}

/** A pricing model that is sent is the one the kind of provisioning implies (`B-5`): the system works it out, the IT Admin is not asked. */
export class PlanPricingModelNotDerivedError extends Error {
  constructor(readonly expected: 'PER_SEAT' | null) {
    super('The pricing model follows the kind of provisioning: leave it out, or send the one the kind implies.');
    this.name = 'PlanPricingModelNotDerivedError';
  }
}

export class PlanPricingModelNotApplicableError extends Error {
  constructor() {
    super('A K5 plan has no pricing model.');
    this.name = 'PlanPricingModelNotApplicableError';
  }
}

export class PlanControlLevelRequiredError extends Error {
  constructor() {
    super('A plan of kind K1, K2 or K4 names its default control level.');
    this.name = 'PlanControlLevelRequiredError';
  }
}

export class PlanUpdateEmptyError extends Error {
  constructor() {
    super('The update names no field to change.');
    this.name = 'PlanUpdateEmptyError';
  }
}

/** The flag "has an admin console" is given for a plan that is not a `K4` plan (`R-53`). */
export class PlanAdminConsoleNotApplicableError extends Error {
  constructor() {
    super('Only a K4 plan says whether it has an admin console.');
    this.name = 'PlanAdminConsoleNotApplicableError';
  }
}

/** The people who administer the plan at the vendor are fewer than two (`QĐ-110k`). */
export class PlanVendorAdminsInvalidError extends Error {
  constructor(
    readonly given: number,
    readonly required: number,
  ) {
    super(`At least ${required} different IT Admins must administer the plan at the vendor.`);
    this.name = 'PlanVendorAdminsInvalidError';
  }
}

export class PlanWorkspaceProfileNotApplicableError extends Error {
  constructor() {
    super('Only a plan that needs admins at the vendor (K2, or K4 with an admin console) has a workspace profile.');
    this.name = 'PlanWorkspaceProfileNotApplicableError';
  }
}

export class PlanWorkspacePersonInvalidError extends Error {
  constructor(readonly employeeId: string) {
    super('The person must be an employee still working with a usable IT Admin account.');
    this.name = 'PlanWorkspacePersonInvalidError';
  }
}

export class PlanPrimaryOwnerNotListedError extends Error {
  constructor() {
    super('The primary owner must be one of the members, with the role OWNER.');
    this.name = 'PlanPrimaryOwnerNotListedError';
  }
}

export class PlanWorkspaceMemberDuplicateError extends Error {
  constructor(readonly employeeId: string) {
    super('A person appears once among the members.');
    this.name = 'PlanWorkspaceMemberDuplicateError';
  }
}

export class PlanWorkspaceLimitExceededError extends Error {
  constructor(readonly role: string) {
    super('The members exceed the limit the vendor sets.');
    this.name = 'PlanWorkspaceLimitExceededError';
  }
}

/** The vendor of the plan holds several workspaces: the route of the old profile does not know which one to write. */
export class PlanWorkspaceAmbiguousError extends Error {
  constructor(readonly workspaceIds: readonly string[]) {
    super('The vendor of the plan holds several workspaces: record the administrators on the workspace itself.');
    this.name = 'PlanWorkspaceAmbiguousError';
  }
}

/** The application of the plan names no vendor, so there is no workspace to keep its administrators in. */
export class PlanWorkspaceVendorRequiredError extends Error {
  constructor() {
    super('The application of the plan has no vendor: name the vendor of the application first.');
    this.name = 'PlanWorkspaceVendorRequiredError';
  }
}

export class PlanWorkspaceTextInvalidError extends Error {
  constructor() {
    super('A workspace text field is too long.');
    this.name = 'PlanWorkspaceTextInvalidError';
  }
}

export class PlanWorkspaceProfileBlocksTypeChangeError extends Error {
  constructor() {
    super('The plan has a workspace profile, so it cannot change to a kind that has none.');
    this.name = 'PlanWorkspaceProfileBlocksTypeChangeError';
  }
}

export class PlanTermsBlockTypeChangeError extends Error {
  constructor() {
    super('The plan keeps a numeric install limit in its terms, which only a K4 plan has.');
    this.name = 'PlanTermsBlockTypeChangeError';
  }
}

/** What the database found on the plan that the change would leave invalid (`plans_keep_children_valid`). */
export type PlanChangeBlock =
  | 'ACTIVE_SUBSCRIPTION_WITHOUT_QUANTITY'
  | 'LICENSE_KEYS'
  | 'LICENSE_LOTS'
  | 'PERPETUAL_SUBSCRIPTIONS'
  | 'TERM_SUBSCRIPTIONS'
  | 'CONTRACT_LINKS'
  | 'KEY_BINDING_PURCHASES'
  | 'KEY_BINDING_ASSIGNMENTS'
  | 'DEVICE_ACTIVATIONS'
  | 'SUBSCRIPTIONS';

export class PlanInUseBlocksChangeError extends Error {
  constructor(readonly reason: PlanChangeBlock) {
    super('A subscription or license key of the plan would no longer fit the pricing model or kind.');
    this.name = 'PlanInUseBlocksChangeError';
  }
}

/** The reference price of a plan is in dong only, as every price (`QĐ-111an`, `QĐ-113a`). */
export class PlanReferencePriceNotVndError extends Error {
  constructor(readonly currency: string) {
    super('The reference price of a plan is entered in dong (VND).');
    this.name = 'PlanReferencePriceNotVndError';
  }
}

/** Only a plan that is paid for (K1, K2, K4) has a reference price (`QĐ-113a`): a K5 plan costs nothing and K3 cannot be declared yet. */
export class PlanReferencePriceNotApplicableError extends Error {
  constructor() {
    super('Only a K1, K2 or K4 plan has a reference price.');
    this.name = 'PlanReferencePriceNotApplicableError';
  }
}

/** A reference price of 0 is no price: a request counts a price of 0 as missing (`QĐ-113a`), so the plan must give one above zero or none. */
export class PlanReferencePriceNotPositiveError extends Error {
  constructor() {
    super('The reference price of a plan must be above zero.');
    this.name = 'PlanReferencePriceNotPositiveError';
  }
}

/** Only a K4 plan has a key binding (`plans_key_binding_k4`): a plan of another kind that names one is refused. */
export class PlanKeyBindingNotApplicableError extends Error {
  constructor() {
    super('Only a K4 plan, bought once, is bound to an account or to a machine.');
    this.name = 'PlanKeyBindingNotApplicableError';
  }
}

/** Only a K1 or K2 plan has a reference commitment term (1 or 12 months). */
export class PlanReferenceCommitmentNotApplicableError extends Error {
  constructor() {
    super('Only a K1 or K2 plan has a reference commitment term.');
    this.name = 'PlanReferenceCommitmentNotApplicableError';
  }
}

export class PlanK1AnnualNotOfferedError extends Error {
  constructor() {
    super('K1 plans offer monthly commitments only.');
    this.name = 'PlanK1AnnualNotOfferedError';
  }
}

/** A legacy annual K1 plan cannot switch to monthly (or unset) while assignments are still running (D-7). */
export class PlanK1AnnualHasRunningGrantsError extends Error {
  constructor() {
    super('This annual K1 plan still has running grants and cannot change its commitment term.');
    this.name = 'PlanK1AnnualHasRunningGrantsError';
  }
}

export class PlanTierInvalidError extends Error {
  constructor() {
    super('A K2 plan requires a tier of 1 to 100 characters. Other plans have no tier.');
    this.name = 'PlanTierInvalidError';
  }
}

export class PlanTierInUseError extends Error {
  constructor() {
    super('The tier conflicts with another open line of a subscription period.');
    this.name = 'PlanTierInUseError';
  }
}

/** The set of open lines changed before acquiring the plan locks. Retry outside the transaction. */
export class TierSetChanged extends Error {}
