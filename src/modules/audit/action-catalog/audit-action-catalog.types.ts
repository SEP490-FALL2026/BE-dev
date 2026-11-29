export interface AuditActionEntry {
  readonly action: string;
  readonly label: string;
  readonly module: string;
  readonly resourceTypes: readonly [string, ...string[]];
  readonly exemptFromWriterCheck?: true;
}

export interface DynamicActionFamily {
  readonly prefix: string;
  readonly source: string;
}

export interface AuditActionListItem {
  readonly action: string;
  readonly label: string;
  readonly module: string;
  readonly resourceType: string;
}

export interface AuditActionPageQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly module?: string;
}

export interface AuditActionPage {
  readonly items: readonly AuditActionListItem[];
  readonly pagination: {
    readonly page: number;
    readonly pageSize: number;
    readonly totalItems: number;
    readonly totalPages: number;
  };
}
