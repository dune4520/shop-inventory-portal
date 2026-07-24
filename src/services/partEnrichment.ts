import type { Inventory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizePartNumber } from "@/lib/normalizePartNumber";
import { persistPartImageLocally } from "@/services/partImageStore";

export type PartEnrichment = {
  category?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  manufacturer?: string | null;
  sourceName: string;
  sourceUrl?: string | null;
  vinPrefix?: string | null;
};

type PartEnrichmentProvider = {
  lookup(partNumber: string): Promise<PartEnrichment | null>;
  name: string;
};

type CatalogApiResponse = {
  category?: unknown;
  description?: unknown;
  imageUrl?: unknown;
  manufacturer?: unknown;
  sourceName?: unknown;
  sourceUrl?: unknown;
  vinPrefix?: unknown;
};

type DuckDuckGoRelatedTopic = {
  FirstURL?: unknown;
  Text?: unknown;
  Topics?: DuckDuckGoRelatedTopic[];
};

type DuckDuckGoResponse = {
  AbstractText?: unknown;
  AbstractURL?: unknown;
  Heading?: unknown;
  Image?: unknown;
  RelatedTopics?: DuckDuckGoRelatedTopic[];
};

type SearchResult = {
  snippet: string | null;
  title: string;
  url: string | null;
};

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36";

function cleanPartNumber(partNumber: string) {
  return normalizePartNumber(partNumber);
}

function cleanOptionalString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function decodeHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function hasUsefulEnrichment(enrichment: PartEnrichment | null) {
  return Boolean(
    enrichment?.category ||
      enrichment?.description ||
      enrichment?.imageUrl ||
      enrichment?.manufacturer ||
      enrichment?.vinPrefix
  );
}

function absolutizeDuckDuckGoImage(imageUrl: string | null) {
  if (!imageUrl) {
    return null;
  }

  if (imageUrl.startsWith("//")) {
    return `https:${imageUrl}`;
  }

  if (imageUrl.startsWith("/")) {
    return `https://duckduckgo.com${imageUrl}`;
  }

  return imageUrl;
}

function firstRelatedTopic(
  topics: DuckDuckGoRelatedTopic[] | undefined
): DuckDuckGoRelatedTopic | null {
  for (const topic of topics ?? []) {
    const text = cleanOptionalString(topic.Text);

    if (text) {
      return topic;
    }

    const nested = firstRelatedTopic(topic.Topics);

    if (nested) {
      return nested;
    }
  }

  return null;
}

function inferManufacturer(text: string) {
  const knownManufacturers = [
    "Acura",
    "Audi",
    "BMW",
    "Chevrolet",
    "Ford",
    "GM",
    "Honda",
    "Hyundai",
    "Kia",
    "Lexus",
    "Lucid",
    "Mazda",
    "Mercedes",
    "Nissan",
    "Rivian",
    "Subaru",
    "Tesla",
    "Toyota",
    "Volkswagen",
    "Volvo"
  ];

  const match = knownManufacturers.find((manufacturer) =>
    new RegExp(`\\b${manufacturer}\\b`, "i").test(text)
  );

  return match ?? null;
}

function inferManufacturerFromPartNumber(partNumber: string) {
  // Common Tesla body-part format examples: 1081401-E0-D, 1098793-00-D.
  if (/^\d{7}-[A-Z0-9]{2}-[A-Z]{1,2}$/i.test(partNumber)) {
    return "Tesla";
  }

  return null;
}

function inferCategory(text: string) {
  const categoryRules: Array<[string, RegExp]> = [
    ["Fasteners", /\b(clip|retainer|bolt|screw|nut|rivet|fastener)\b/i],
    ["Adhesives & Sealers", /\b(adhesive|sealer|sealant|urethane|epoxy)\b/i],
    ["Bumper", /\b(bumper|fascia|valance)\b/i],
    ["Body Panels", /\b(fender|quarter panel|door shell|hood|trunk|liftgate|decklid)\b/i],
    ["Lighting", /\b(headlamp|headlight|tail lamp|taillight|fog lamp|light)\b/i],
    ["Glass", /\b(glass|windshield|quarter glass|backlite)\b/i],
    ["Cooling", /\b(radiator|cooling|condenser|fan)\b/i],
    ["Structural", /\b(rail|reinforcement|apron|pillar|frame|bracket|support)\b/i],
    ["Electrical", /\b(harness|sensor|module|connector|wiring)\b/i],
    ["EV Battery & HV", /\b(battery|high voltage|hv|inverter|charger|disconnect)\b/i]
  ];

  return categoryRules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

function resolveDuckDuckGoRedirect(url: string | null) {
  if (!url) {
    return null;
  }

  const absoluteUrl = url.startsWith("//") ? `https:${url}` : url;

  try {
    const parsedUrl = new URL(absoluteUrl);
    const redirectUrl = parsedUrl.searchParams.get("uddg");
    return redirectUrl ? decodeURIComponent(redirectUrl) : absoluteUrl;
  } catch {
    return absoluteUrl;
  }
}

function absoluteUrl(candidate: string | null, baseUrl: string | null) {
  if (!candidate) {
    return null;
  }

  try {
    return new URL(candidate, baseUrl ?? undefined).toString();
  } catch {
    return candidate;
  }
}

function extractMetaContent(html: string, property: string) {
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escapedProperty}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escapedProperty}["'][^>]*>`,
      "i"
    )
  ];

  for (const pattern of patterns) {
    const value = cleanOptionalString(decodeHtml(pattern.exec(html)?.[1] ?? ""));
    if (value) {
      return value;
    }
  }

  return null;
}

function extractJsonLdProductImage(html: string, baseUrl: string | null) {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];

  for (const match of scripts) {
    try {
      const parsed = JSON.parse(match[1] ?? "") as unknown;
      const nodes = Array.isArray(parsed) ? parsed : [parsed];

      for (const node of nodes) {
        if (!node || typeof node !== "object") {
          continue;
        }

        const record = node as Record<string, unknown>;
        const image = record.image;

        if (typeof image === "string") {
          return absoluteUrl(image, baseUrl);
        }

        if (Array.isArray(image) && typeof image[0] === "string") {
          return absoluteUrl(image[0], baseUrl);
        }

        if (image && typeof image === "object" && typeof (image as { url?: string }).url === "string") {
          return absoluteUrl((image as { url: string }).url, baseUrl);
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks.
    }
  }

  return null;
}

function extractInlineImagesFromHtml(html: string, baseUrl: string | null) {
  const candidates = [
    ...html.matchAll(/<img[^>]+(?:data-src|data-lazy-src|src)=["']([^"']+)["'][^>]*>/gi)
  ]
    .map((match) => absoluteUrl(decodeHtml(match[1] ?? ""), baseUrl))
    .filter((value): value is string => Boolean(value));

  return candidates.filter(
    (url) =>
      !url.includes("logo") &&
      !url.includes("icon") &&
      !url.endsWith(".svg") &&
      !url.includes("pixel") &&
      !url.includes("spacer")
  );
}

function mergeEnrichmentResults(results: Array<PartEnrichment | null>): PartEnrichment | null {
  const merged: PartEnrichment = {
    sourceName: "merged-providers",
    sourceUrl: null
  };

  for (const result of results) {
    if (!result) {
      continue;
    }

    if (!merged.description && result.description) {
      merged.description = result.description;
    }

    if (!merged.imageUrl && result.imageUrl) {
      merged.imageUrl = result.imageUrl;
    }

    if (!merged.manufacturer && result.manufacturer) {
      merged.manufacturer = result.manufacturer;
    }

    if (!merged.category && result.category) {
      merged.category = result.category;
    }

    if (!merged.vinPrefix && result.vinPrefix) {
      merged.vinPrefix = result.vinPrefix;
    }

    if (!merged.sourceUrl && result.sourceUrl) {
      merged.sourceUrl = result.sourceUrl;
      merged.sourceName = result.sourceName;
    }
  }

  return hasUsefulEnrichment(merged) ? merged : null;
}

async function fetchPageImages(url: string | null) {
  if (!url) {
    return null;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "text/html",
        "User-Agent": browserUserAgent
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const html = await response.text();
    return (
      extractMetaContent(html, "og:image") ??
      extractMetaContent(html, "twitter:image") ??
      extractJsonLdProductImage(html, url) ??
      extractInlineImagesFromHtml(html, url)[0] ??
      null
    );
  } catch {
    return null;
  }
}

async function fetchFirstAvailableOpenGraphImage(results: SearchResult[]) {
  for (const result of results) {
    const imageUrl = await fetchPageImages(result.url);

    if (imageUrl) {
      return imageUrl;
    }
  }

  return null;
}

async function searchDedicatedPartImages(partNumber: string) {
  const inferredManufacturer = inferManufacturerFromPartNumber(partNumber);
  const url = new URL("https://html.duckduckgo.com/html/");
  url.searchParams.set(
    "q",
    [partNumber, inferredManufacturer, "OEM auto part product photo"].filter(Boolean).join(" ")
  );

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "text/html",
        "User-Agent": browserUserAgent
      }
    });

    if (!response.ok) {
      return null;
    }

    const html = await response.text();
    const results = parseDuckDuckGoHtmlResults(html);
    return fetchFirstAvailableOpenGraphImage(results.slice(0, 8));
  } catch {
    return null;
  }
}

function parseDuckDuckGoHtmlResults(html: string) {
  const matches = [
    ...html.matchAll(
      /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a class="result__snippet"[\s\S]*?>([\s\S]*?)<\/a>/g
    )
  ];

  return matches.slice(0, 5).map<SearchResult>((match) => ({
    snippet: cleanOptionalString(decodeHtml(match[3] ?? "")),
    title: decodeHtml(match[2] ?? ""),
    url: resolveDuckDuckGoRedirect(decodeHtml(match[1] ?? ""))
  }));
}

class ConfiguredCatalogApiProvider implements PartEnrichmentProvider {
  name = "configured-catalog-api";

  async lookup(partNumber: string): Promise<PartEnrichment | null> {
    const endpoint = process.env.PART_ENRICHMENT_CATALOG_URL;

    if (!endpoint) {
      return null;
    }

    const url = new URL(endpoint);
    url.searchParams.set("partNumber", partNumber);

    try {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          Accept: "application/json"
        }
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as CatalogApiResponse;
      const enrichment = {
        category: cleanOptionalString(data.category),
        description: cleanOptionalString(data.description),
        imageUrl: cleanOptionalString(data.imageUrl),
        manufacturer: cleanOptionalString(data.manufacturer),
        sourceName: cleanOptionalString(data.sourceName) ?? this.name,
        sourceUrl: cleanOptionalString(data.sourceUrl),
        vinPrefix: cleanOptionalString(data.vinPrefix)
      };

      return hasUsefulEnrichment(enrichment) ? enrichment : null;
    } catch (error) {
      console.warn(`Part enrichment provider ${this.name} failed for ${partNumber}:`, error);
      return null;
    }
  }
}

class PublicDuckDuckGoProvider implements PartEnrichmentProvider {
  name = "duckduckgo-instant-answer";

  async lookup(partNumber: string): Promise<PartEnrichment | null> {
    if (process.env.PART_ENRICHMENT_PUBLIC_WEB === "false") {
      return null;
    }

    const url = new URL("https://api.duckduckgo.com/");
    url.searchParams.set("q", `${partNumber} automotive collision repair part`);
    url.searchParams.set("format", "json");
    url.searchParams.set("no_html", "1");
    url.searchParams.set("skip_disambig", "1");

    try {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          Accept: "application/json"
        }
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as DuckDuckGoResponse;
      const related = firstRelatedTopic(data.RelatedTopics);
      const heading = cleanOptionalString(data.Heading);
      const abstractText = cleanOptionalString(data.AbstractText);
      const relatedText = cleanOptionalString(related?.Text);
      const description = abstractText ?? relatedText ?? heading;
      const textForInference = [heading, abstractText, relatedText, partNumber]
        .filter(Boolean)
        .join(" ");
      const enrichment = {
        category: inferCategory(textForInference),
        description,
        imageUrl: absolutizeDuckDuckGoImage(cleanOptionalString(data.Image)),
        manufacturer: inferManufacturer(textForInference),
        sourceName: this.name,
        sourceUrl: cleanOptionalString(data.AbstractURL) ?? cleanOptionalString(related?.FirstURL),
        vinPrefix: null
      };

      return hasUsefulEnrichment(enrichment) ? enrichment : null;
    } catch (error) {
      console.warn(`Part enrichment provider ${this.name} failed for ${partNumber}:`, error);
      return null;
    }
  }
}

class DuckDuckGoHtmlSearchProvider implements PartEnrichmentProvider {
  name = "duckduckgo-html-search";

  async lookup(partNumber: string): Promise<PartEnrichment | null> {
    if (process.env.PART_ENRICHMENT_PUBLIC_WEB === "false") {
      return null;
    }

    const url = new URL("https://html.duckduckgo.com/html/");
    const inferredManufacturer = inferManufacturerFromPartNumber(partNumber);
    url.searchParams.set(
      "q",
      [partNumber, inferredManufacturer, "OEM automotive part"].filter(Boolean).join(" ")
    );

    try {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          Accept: "text/html",
          "User-Agent": browserUserAgent
        }
      });

      if (!response.ok) {
        return this.fallback(partNumber, inferredManufacturer);
      }

      const html = await response.text();
      const results = parseDuckDuckGoHtmlResults(html);
      const [bestResult] = results;

      if (!bestResult) {
        return this.fallback(partNumber, inferredManufacturer);
      }

      const textForInference = [bestResult.title, bestResult.snippet, partNumber]
        .filter(Boolean)
        .join(" ");
      const imageUrl = await fetchFirstAvailableOpenGraphImage(results.slice(0, 8));
      const description = [bestResult.title, bestResult.snippet].filter(Boolean).join(" — ");
      const enrichment = {
        category: inferCategory(textForInference),
        description,
        imageUrl,
        manufacturer:
          inferManufacturer(textForInference) ?? inferredManufacturer,
        sourceName: this.name,
        sourceUrl: bestResult.url,
        vinPrefix: null
      };

      return hasUsefulEnrichment(enrichment) ? enrichment : null;
    } catch (error) {
      console.warn(`Part enrichment provider ${this.name} failed for ${partNumber}:`, error);
      return this.fallback(partNumber, inferManufacturerFromPartNumber(partNumber));
    }
  }

  private fallback(partNumber: string, inferredManufacturer: string | null): PartEnrichment | null {
    if (!inferredManufacturer) {
      return null;
    }

    return {
      category: null,
      description: `${inferredManufacturer} OEM automotive part ${partNumber}`,
      imageUrl: null,
      manufacturer: inferredManufacturer,
      sourceName: `${this.name}-pattern-fallback`,
      sourceUrl: null,
      vinPrefix: null
    };
  }
}

class AiWebEnrichmentProvider implements PartEnrichmentProvider {
  name = "openai-web-enrichment";

  async lookup(partNumber: string): Promise<PartEnrichment | null> {
    const { lookupPartWithAi } = await import("@/services/aiPartEnrichment");
    return lookupPartWithAi(partNumber);
  }
}

const providers: PartEnrichmentProvider[] = [
  new ConfiguredCatalogApiProvider(),
  new AiWebEnrichmentProvider(),
  new DuckDuckGoHtmlSearchProvider(),
  new PublicDuckDuckGoProvider()
];

export async function lookupPartEnrichment(partNumber: string) {
  const cleanNumber = cleanPartNumber(partNumber);

  if (!cleanNumber) {
    return null;
  }

  const providerResults = await Promise.all(
    providers.map((provider) => provider.lookup(cleanNumber))
  );
  let merged = mergeEnrichmentResults(providerResults);

  if (!merged?.imageUrl) {
    const dedicatedImage = await searchDedicatedPartImages(cleanNumber);

    if (dedicatedImage) {
      merged = merged ?? {
        sourceName: "image-search",
        sourceUrl: null
      };
      merged.imageUrl = dedicatedImage;
    }
  }

  if (!merged || !hasUsefulEnrichment(merged)) {
    return null;
  }

  if (merged.imageUrl) {
    const localImage = await persistPartImageLocally(cleanNumber, merged.imageUrl);

    if (localImage) {
      merged.imageUrl = localImage;
    }
  }

  return merged;
}

export async function enrichInventoryFields(
  partNumber: string,
  currentFields?: Pick<
    Inventory,
    "category" | "description" | "imageUrl" | "manufacturer" | "vinPrefix"
  > | null
) {
  const cleanNumber = cleanPartNumber(partNumber);

  if (!cleanNumber) {
    return null;
  }

  const inventoryItem =
    currentFields ??
    (await prisma.inventory.findUnique({
      select: {
        category: true,
        description: true,
        imageUrl: true,
        manufacturer: true,
        vinPrefix: true
      },
      where: { partNumber: cleanNumber }
    }));

  const needsCategory = !inventoryItem?.category;
  const needsDescription = !inventoryItem?.description;
  const needsImage = !inventoryItem?.imageUrl;
  const needsManufacturer = !inventoryItem?.manufacturer;
  const needsVinPrefix = !inventoryItem?.vinPrefix;

  if (!needsCategory && !needsDescription && !needsImage && !needsManufacturer && !needsVinPrefix) {
    return null;
  }

  const enrichment = await lookupPartEnrichment(cleanNumber);

  if (!hasUsefulEnrichment(enrichment)) {
    return null;
  }

  return {
    category: needsCategory ? enrichment?.category : undefined,
    description: needsDescription ? enrichment?.description : undefined,
    imageUrl: needsImage ? enrichment?.imageUrl : undefined,
    manufacturer: needsManufacturer ? enrichment?.manufacturer : undefined,
    vinPrefix: needsVinPrefix ? enrichment?.vinPrefix : undefined
  };
}

export async function applyInventoryEnrichment(partNumber: string) {
  const cleanNumber = cleanPartNumber(partNumber);
  const enrichmentData = await enrichInventoryFields(cleanNumber);

  if (!enrichmentData) {
    return null;
  }

  const data = Object.fromEntries(
    Object.entries(enrichmentData).filter(([, value]) => value !== undefined && value !== null)
  );

  if (Object.keys(data).length === 0) {
    return null;
  }

  return prisma.inventory.update({
    data,
    where: { partNumber: cleanNumber }
  });
}

export async function ensureInventoryItemForPartNumber({
  cccListPrice = "0",
  costPrice = "0",
  description,
  partNumber
}: {
  cccListPrice?: string;
  costPrice?: string;
  description?: string | null;
  partNumber: string;
}) {
  const cleanNumber = cleanPartNumber(partNumber);

  if (!cleanNumber) {
    return null;
  }

  const existing = await prisma.inventory.findUnique({
    where: { partNumber: cleanNumber }
  });

  if (existing) {
    return (await applyInventoryEnrichment(cleanNumber)) ?? existing;
  }

  const enrichment = await lookupPartEnrichment(cleanNumber);

  return prisma.inventory.create({
    data: {
      cccListPrice,
      costPrice,
      category: enrichment?.category ?? null,
      description: description ?? enrichment?.description ?? null,
      imageUrl: enrichment?.imageUrl ?? null,
      manufacturer: enrichment?.manufacturer ?? null,
      partNumber: cleanNumber,
      quantityOnHand: 0,
      reorderPoint: 0,
      vinPrefix: enrichment?.vinPrefix ?? null
    }
  });
}
