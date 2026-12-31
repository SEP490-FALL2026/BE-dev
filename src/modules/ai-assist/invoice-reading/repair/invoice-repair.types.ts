export interface RepairMarks {
  repaired: Map<string, string | null>;
  doubted: Set<string>;
  cleaned: Map<string, string>;
  signed: Set<string>;
}

export type MoneyText = (text: string) => string | null;
