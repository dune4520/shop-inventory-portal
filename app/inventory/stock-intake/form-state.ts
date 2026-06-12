export type StockIntakeFormState = {
  error?: string;
  message?: string;
  ok: boolean;
};

export type BulkImportFormState = {
  error?: string;
  message?: string;
  ok: boolean;
};

export const initialStockIntakeState: StockIntakeFormState = { ok: false };
export const initialBulkImportState: BulkImportFormState = { ok: false };
