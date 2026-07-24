import type { PartEnrichment } from "@/services/partEnrichment";

type AiPartPayload = {
  category?: unknown;
  description?: unknown;
  imageUrl?: unknown;
  manufacturer?: unknown;
  sourceUrl?: unknown;
  vinPrefix?: unknown;
};

type SearchSnippet = {
  snippet: string | null;
  title: string;
  url: string | null;
};

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36";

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

function parseDuckDuckGoHtmlResults(html: string): SearchSnippet[] {
  const matches = [
    ...html.matchAll(
      /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a class="result__snippet"[\s\S]*?>([\s\S]*?)<\/a>/g
    )
  ];

  return matches.slice(0, 8).map((match) => ({
    snippet: cleanOptionalString(decodeHtml(match[3] ?? "")),
    title: decodeHtml(match[2] ?? ""),
    url: resolveDuckDuckGoRedirect(decodeHtml(match[1] ?? ""))
  }));
}

async function fetchSearchSnippets(partNumber: string): Promise<SearchSnippet[]> {
  const url = new URL("https://html.duckduckgo.com/html/");
  url.searchParams.set("q", `${partNumber} OEM automotive collision body part`);

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "text/html",
      "User-Agent": browserUserAgent
    }
  });

  if (!response.ok) {
    return [];
  }

  return parseDuckDuckGoHtmlResults(await response.text());
}

function extractJsonObject(text: string): AiPartPayload | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1];
  const candidate = (fenced ?? text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  try {
    return JSON.parse(candidate.slice(start, end + 1)) as AiPartPayload;
  } catch {
    return null;
  }
}

async function callOpenAiJson(prompt: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const model = process.env.OPENAI_PART_MODEL ?? "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You enrich automotive/collision OEM part catalog records. Return only JSON with keys: description, manufacturer, category, imageUrl, sourceUrl, vinPrefix. Prefer accurate OEM naming. If unknown, use null. Never invent a part photo URL that was not provided in the search context."
        },
        {
          role: "user",
          content: prompt
        }
      ]
    })
  });

  if (!response.ok) {
    console.warn("OpenAI part enrichment failed:", response.status, await response.text());
    return null;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return extractJsonObject(data.choices?.[0]?.message?.content ?? "");
}

export function isAiPartEnrichmentEnabled() {
  return Boolean(process.env.OPENAI_API_KEY) && process.env.PART_ENRICHMENT_AI !== "false";
}

export async function lookupPartWithAi(partNumber: string): Promise<PartEnrichment | null> {
  if (!isAiPartEnrichmentEnabled()) {
    return null;
  }

  try {
    const snippets = await fetchSearchSnippets(partNumber);
    const context = snippets
      .map((item, index) => {
        return [
          `#${index + 1}`,
          `title: ${item.title}`,
          item.snippet ? `snippet: ${item.snippet}` : null,
          item.url ? `url: ${item.url}` : null
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n\n");

    const prompt = [
      `Part number: ${partNumber}`,
      "Shop type: EV/collision body shop inventory.",
      "Use the search results below to produce a clean inventory description and manufacturer.",
      "Choose category from: Fasteners, Adhesives & Sealers, Bumper, Body Panels, Lighting, Glass, Cooling, Structural, Electrical, EV Battery & HV, or a short custom category.",
      "imageUrl must be null unless an explicit image URL appears in the context (usually none).",
      "sourceUrl should be the best product/reference page from the results.",
      "",
      "Search results:",
      context || "(no search results available)"
    ].join("\n");

    const payload = await callOpenAiJson(prompt);
    if (!payload) {
      return null;
    }

    const enrichment: PartEnrichment = {
      category: cleanOptionalString(payload.category),
      description: cleanOptionalString(payload.description),
      imageUrl: cleanOptionalString(payload.imageUrl),
      manufacturer: cleanOptionalString(payload.manufacturer),
      sourceName: "openai-web-enrichment",
      sourceUrl: cleanOptionalString(payload.sourceUrl) ?? snippets[0]?.url ?? null,
      vinPrefix: cleanOptionalString(payload.vinPrefix)
    };

    if (!enrichment.description && !enrichment.manufacturer && !enrichment.category) {
      return null;
    }

    return enrichment;
  } catch (error) {
    console.warn(`AI part enrichment failed for ${partNumber}:`, error);
    return null;
  }
}
