export const PROJECT_STATUSES = ["UPCOMING", "ONGOING", "CLOSED"] as const;
export const EXPENSE_STATUSES = ["BUDGET", "COMMITTED", "EXECUTED"] as const;
export const LEDGER_STATUSES = ["OPEN", "CLOSED"] as const;
export const PO_STATUSES = ["OPEN", "CLOSED"] as const;
export const PAYBACK_UNITS = ["MONTHS", "YEARS"] as const;

export const PROJECT_STATUS_LABEL: Record<string, string> = {
  UPCOMING: "Upcoming",
  ONGOING: "Ongoing",
  CLOSED: "Closed",
};
