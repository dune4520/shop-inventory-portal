import type { Invoice, InvoiceLine, RepairOrder } from "@prisma/client";

type InvoiceWithLines = Invoice & {
  lines: InvoiceLine[];
  repairOrder: RepairOrder;
};

type QuickBooksCustomer = {
  DisplayName?: string;
  Id: string;
};

type QuickBooksItem = {
  Id: string;
  Name?: string;
};

type QuickBooksInvoice = {
  Id: string;
  SyncToken?: string;
};

type QuickBooksQueryResponse<T> = {
  QueryResponse?: {
    Customer?: T[];
    Invoice?: T[];
    Item?: T[];
  };
};

type QuickBooksEntityResponse<T> = {
  Customer?: T;
  Invoice?: T;
  Item?: T;
};

function requiredEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for QuickBooks sync.`);
  }

  return value;
}

function baseUrl() {
  return process.env.QUICKBOOKS_ENVIRONMENT === "production"
    ? "https://quickbooks.api.intuit.com"
    : "https://sandbox-quickbooks.api.intuit.com";
}

function realmId() {
  return requiredEnv("QUICKBOOKS_REALM_ID");
}

function accessToken() {
  return requiredEnv("QUICKBOOKS_ACCESS_TOKEN");
}

function qbMinorVersion() {
  return process.env.QUICKBOOKS_MINOR_VERSION ?? "75";
}

function escapeQueryValue(value: string) {
  return value.replace(/'/g, "\\'");
}

async function qbRequest<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {})
    }
  });
  const text = await response.text();
  const data = text ? (JSON.parse(text) as T) : ({} as T);

  if (!response.ok) {
    throw new Error(`QuickBooks API error ${response.status}: ${text}`);
  }

  return data;
}

async function qbQuery<T>(query: string) {
  const encodedQuery = encodeURIComponent(query);
  return qbRequest<QuickBooksQueryResponse<T>>(
    `/v3/company/${realmId()}/query?query=${encodedQuery}&minorversion=${qbMinorVersion()}`
  );
}

function customerDisplayName(invoice: InvoiceWithLines) {
  return (
    invoice.customerName ??
    invoice.repairOrder.customerName ??
    `RO ${invoice.repairOrder.roNumber} Customer`
  );
}

export async function findOrCreateQuickBooksCustomer(invoice: InvoiceWithLines) {
  const displayName = customerDisplayName(invoice);
  const existing = await qbQuery<QuickBooksCustomer>(
    `select * from Customer where DisplayName = '${escapeQueryValue(displayName)}' maxresults 1`
  );
  const existingCustomer = existing.QueryResponse?.Customer?.[0];

  if (existingCustomer) {
    return existingCustomer;
  }

  const created = await qbRequest<QuickBooksEntityResponse<QuickBooksCustomer>>(
    `/v3/company/${realmId()}/customer?minorversion=${qbMinorVersion()}`,
    {
      body: JSON.stringify({
        DisplayName: displayName,
        FullyQualifiedName: displayName
      }),
      method: "POST"
    }
  );

  if (!created.Customer) {
    throw new Error("QuickBooks did not return a created customer.");
  }

  return created.Customer;
}

export async function findOrCreateQuickBooksPartsItem() {
  const configuredItemId = process.env.QUICKBOOKS_ITEM_ID;

  if (configuredItemId) {
    return { Id: configuredItemId };
  }

  const itemName = process.env.QUICKBOOKS_ITEM_NAME || "Body Shop Parts";
  const existing = await qbQuery<QuickBooksItem>(
    `select * from Item where Name = '${escapeQueryValue(itemName)}' maxresults 1`
  );
  const existingItem = existing.QueryResponse?.Item?.[0];

  if (existingItem) {
    return existingItem;
  }

  const incomeAccountId = requiredEnv("QUICKBOOKS_INCOME_ACCOUNT_ID");
  const created = await qbRequest<QuickBooksEntityResponse<QuickBooksItem>>(
    `/v3/company/${realmId()}/item?minorversion=${qbMinorVersion()}`,
    {
      body: JSON.stringify({
        IncomeAccountRef: {
          value: incomeAccountId
        },
        Name: itemName,
        Type: "Service"
      }),
      method: "POST"
    }
  );

  if (!created.Item) {
    throw new Error("QuickBooks did not return a created item.");
  }

  return created.Item;
}

async function findQuickBooksInvoiceByDocNumber(docNumber: string) {
  const existing = await qbQuery<QuickBooksInvoice>(
    `select * from Invoice where DocNumber = '${escapeQueryValue(docNumber)}' maxresults 1`
  );

  return existing.QueryResponse?.Invoice?.[0] ?? null;
}

function buildQuickBooksInvoicePayload(
  invoice: InvoiceWithLines,
  customer: QuickBooksCustomer,
  item: QuickBooksItem,
  existingInvoice?: QuickBooksInvoice | null
) {
  return {
    ...(existingInvoice
      ? {
          Id: existingInvoice.Id,
          SyncToken: existingInvoice.SyncToken ?? "0",
          sparse: false
        }
      : {}),
    CustomerRef: {
      value: customer.Id
    },
    DocNumber: invoice.invoiceNumber,
    Line: invoice.lines.map((line) => ({
      Amount: Number(line.amount),
      Description: `${line.partNumber} - ${line.description ?? "Part"}`,
      DetailType: "SalesItemLineDetail",
      SalesItemLineDetail: {
        ItemRef: {
          value: item.Id
        },
        Qty: line.quantity,
        TaxCodeRef: {
          value: process.env.QUICKBOOKS_TAX_CODE_ID || "TAX"
        },
        UnitPrice: Number(line.unitPrice)
      }
    })),
    PrivateNote: `Inventory system invoice for RO ${invoice.repairOrder.roNumber}, VIN ${invoice.repairOrder.vin}`
  };
}

export async function syncInvoiceToQuickBooks(invoice: InvoiceWithLines) {
  const customer = await findOrCreateQuickBooksCustomer(invoice);
  const item = await findOrCreateQuickBooksPartsItem();
  const existingInvoice =
    invoice.qbInvoiceId && invoice.qbSyncToken
      ? { Id: invoice.qbInvoiceId, SyncToken: invoice.qbSyncToken }
      : await findQuickBooksInvoiceByDocNumber(invoice.invoiceNumber);
  const payload = buildQuickBooksInvoicePayload(invoice, customer, item, existingInvoice);
  const synced = await qbRequest<QuickBooksEntityResponse<QuickBooksInvoice>>(
    `/v3/company/${realmId()}/invoice${
      existingInvoice ? "?operation=update&" : "?"
    }minorversion=${qbMinorVersion()}`,
    {
      body: JSON.stringify(payload),
      method: "POST"
    }
  );

  if (!synced.Invoice) {
    throw new Error("QuickBooks did not return a synced invoice.");
  }

  return {
    customer,
    invoice: synced.Invoice
  };
}
