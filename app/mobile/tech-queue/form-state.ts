export type RecordPartUseFormState = {
  error?: string;
  message?: string;
  ok: boolean;
};

export type PartLookupPreview = {
  category?: string | null;
  description?: string | null;
  error?: string;
  imageUrl?: string | null;
  inCatalog: boolean;
  manufacturer?: string | null;
  ok: boolean;
  partNumber: string;
  quantityOnHand?: number;
  sourceName?: string | null;
  sourceUrl?: string | null;
};

export const initialRecordPartUseState: RecordPartUseFormState = {
  ok: false
};
