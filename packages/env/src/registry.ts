import { z } from "zod/v4";

export const surfaces = ["nextjs", "expo", "scraper", "database"] as const;
export type EnvSurface = (typeof surfaces)[number];

export type Requirement = "required" | "recommended" | "optional";

export interface ScraperEnvContract {
  id: string;
  name: string;
  source: string;
  environment: Partial<Record<Requirement, readonly string[]>> & {
    /** Every group requires at least one configured key. */
    requiredAny?: readonly (readonly string[])[];
  };
}

export interface EnvDefinition {
  key: string;
  description: string;
  group: string;
  secret: boolean;
  setupUrl?: string;
  example?: string;
  defaultValue?: string;
  requirements: Partial<Record<EnvSurface, Requirement>>;
  schema: z.ZodType<string>;
}

const string = z.string().trim().min(1, "must not be empty");
const url = z.url("must be a valid URL");
const postgresUrl = string
  .refine(
    (value) => /^postgres(?:ql)?:\/\//i.test(value),
    "must start with postgres:// or postgresql://",
  )
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return Boolean(parsed.hostname) && !/%(?![0-9a-f]{2})/i.test(value);
    } catch {
      return false;
    }
  }, "must be a valid connection URL; percent-encode special characters in username/password components");
const emailList = string.refine(
  (value) =>
    value
      .split(",")
      .every((email) => z.email().safeParse(email.trim()).success),
  "must be a comma-separated list of email addresses",
);
const positiveNumber = string.refine(
  (value) => Number.isFinite(Number(value)) && Number(value) >= 0,
  "must be a non-negative number",
);
const wholeNumber = (min: number, max: number) =>
  string.refine(
    (value) =>
      Number.isInteger(Number(value)) &&
      Number(value) >= min &&
      Number(value) <= max,
    `must be a whole number from ${min} to ${max}`,
  );
const positiveInteger = string.refine(
  (value) => Number.isInteger(Number(value)) && Number(value) > 0,
  "must be a positive integer",
);

const define = (definition: EnvDefinition) => definition;
const scraperCostDefinitions = [
  ["LLM_INPUT_PRICE", "Estimated DeepSeek V4 Flash input price.", "0.14"],
  ["LLM_OUTPUT_PRICE", "Estimated DeepSeek V4 Flash output price.", "0.28"],
  [
    "VISION_INPUT_PRICE",
    "Estimated Gemini 2.5 Flash vision input price.",
    "0.30",
  ],
  [
    "VISION_OUTPUT_PRICE",
    "Estimated Gemini 2.5 Flash vision output price.",
    "2.50",
  ],
  [
    "DEEPSEEK_VISION_INPUT_PRICE",
    "Estimated DeepSeek V4 Flash Vision Exp input price.",
    "0.22",
  ],
  [
    "DEEPSEEK_VISION_OUTPUT_PRICE",
    "Estimated DeepSeek V4 Flash Vision Exp output price.",
    "0.66",
  ],
  ["FLUX_IMAGE_PRICE", "Estimated price per generated BFL image.", "0.015"],
] as const;
const scraperSourceLimitDefinitions = [
  [
    "CA_REGIONAL_MEASURES_MAX_ITEMS",
    "California regional measure collections per run (must be 1).",
    "1",
  ],
  [
    "CA_POLLING_MAX_ITEMS",
    "California statewide polling reports per run (1–4).",
    "4",
  ],
  [
    "SANTA_CRUZ_LOCATIONS_MAX_ITEMS",
    "Santa Cruz election location collections per run (must be 1).",
    "1",
  ],
  [
    "CANDIDATE_RESEARCH_MAX_ITEMS",
    "Complete candidate research races per run (only 1 is supported by the CA-17 pilot).",
    "1",
  ],
  [
    "CA_GUIDE_MAX_ITEMS",
    "California official guide detail pages per run (1–100; incomplete collections are not saved).",
    "40",
  ],
  [
    "CA_LOGISTICS_MAX_ITEMS",
    "California election key-dates pages per run (1–4).",
    "1",
  ],
  [
    "WHITEHOUSE_MAX_ITEMS",
    "whitehouse.gov presidential actions per run.",
    "20",
  ],
  ["FEDERALREGISTER_MAX_ITEMS", "Federal Register documents per run.", "20"],
  ["CONGRESS_MAX_ITEMS", "Congress.gov bills per run.", "100"],
  [
    "CONGRESS_FLOOR_MAX_ITEMS",
    "Floor-reported measures checked against Congress.gov per run.",
    "40",
  ],
  [
    "SCOTUS_MAX_ITEMS",
    "Recent Supreme Court published decisions per run.",
    "20",
  ],
  [
    "ECOURT_RECORDS_MAX_ITEMS",
    "Indexed Massachusetts criminal docket pages per run (1–20).",
    "5",
  ],
  [
    "FEDERAL_COURTS_MAX_ITEMS",
    "Federal court RSS feeds read per run, most important courts first (default: every registered court).",
    "86",
  ],
  ["SCC_CVIG_MAX_ITEMS", "Santa Clara voter-guide PDFs per run.", "10"],
  ["CA_SOS_MAX_ITEMS", "California SOS office pages per run.", "9"],
  ["OPEN_STATES_MAX_ITEMS", "Open States bills per state per run.", "100"],
  ["LEGISTAR_MAX_ITEMS", "Legistar meetings per run.", "100"],
] as const;

export const envRegistry = [
  define({
    key: "FEC_API_KEY",
    description:
      "OpenFEC API key for bounded candidate finance collection; DEMO_KEY is used for small local runs when absent.",
    group: "Candidate research",
    secret: true,
    setupUrl: "https://api.open.fec.gov/developers/",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SANTA_CRUZ_ELECTION_DATE",
    description:
      "Exact election date required for the Santa Cruz location collection.",
    group: "Scraper sources",
    secret: false,
    example: "2026-11-03",
    requirements: { scraper: "optional" },
    schema: z.iso.date(),
  }),
  define({
    key: "SANTA_CRUZ_ELECTION_PAGE_URL",
    description:
      "Official Santa Cruz election landing page used to discover the published location list.",
    group: "Scraper sources",
    secret: false,
    example:
      "https://votescount.santacruzcountyca.gov/Home/Elections/November3,2026CaliforniaGeneralElection.aspx",
    requirements: { scraper: "optional" },
    schema: url,
  }),
  define({
    key: "CA_GUIDE_ELECTION_DATE",
    description:
      "Exact election date required by the California official-guide scraper. The source banner must match.",
    group: "Scraper sources",
    secret: false,
    example: "2026-11-03",
    requirements: { scraper: "optional" },
    schema: z.iso.date(),
  }),
  define({
    key: "POSTGRES_URL",
    description:
      "Postgres connection used by the API, auth, DB tools, and DB-writing scrapers. Percent-encode special characters only inside substituted username/password components.",
    group: "Database",
    secret: true,
    setupUrl:
      "https://supabase.com/docs/guides/database/connecting-to-postgres",
    example: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    requirements: { nextjs: "required", database: "required" },
    schema: postgresUrl,
  }),
  define({
    key: "SUPABASE_URL",
    description:
      "Supabase project URL for generated content images. Derived from POSTGRES_URL when omitted.",
    group: "Database",
    secret: false,
    example: "https://your-project-ref.supabase.co",
    requirements: { nextjs: "optional", scraper: "optional" },
    schema: url,
  }),
  define({
    key: "SUPABASE_SECRET_KEY",
    description:
      "Server-only Supabase secret used by the Big Mac image job to upload Storage objects.",
    group: "Database",
    secret: true,
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "BETTER_AUTH_SECRET",
    description:
      "High-entropy secret used to sign and encrypt Better Auth data.",
    group: "Authentication",
    secret: true,
    setupUrl: "https://www.better-auth.com/docs/installation",
    requirements: { nextjs: "required" },
    schema: string.min(32, "must be at least 32 characters"),
  }),
  define({
    key: "AUTH_PASSKEY_RP_ID",
    description:
      "WebAuthn relying party id that passkeys are bound to for life; setting it turns passkey sign-up and sign-in on. Must match the app's webcredentials Associated Domain.",
    group: "Authentication",
    secret: false,
    setupUrl:
      "https://developer.apple.com/documentation/authenticationservices/supporting-passkeys",
    example: "billion-news.app",
    requirements: { nextjs: "recommended" },
    schema: string,
  }),
  define({
    key: "AUTH_PASSKEY_ORIGINS",
    description:
      "Comma-separated origins a passkey ceremony may come from. Defaults to https://<rpID> and https://www.<rpID>; set it for local work, such as http://localhost:3000.",
    group: "Authentication",
    secret: false,
    example: "http://localhost:3000",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "APPLE_TEAM_ID",
    description:
      "Apple Developer Team ID. The site serves /.well-known/apple-app-site-association with it so iOS lets the app use passkeys for the rpID; without it that file is a 404.",
    group: "Authentication",
    secret: false,
    setupUrl: "https://developer.apple.com/account#MembershipDetailsCard",
    example: "ABCDE12345",
    requirements: { nextjs: "recommended" },
    schema: string.regex(/^[A-Z0-9]{10}$/, "must be a 10-character Team ID"),
  }),
  define({
    key: "AUTH_APPLE_BUNDLE_ID",
    description:
      "iOS bundle id that Sign in with Apple ID tokens must name as their audience; setting it turns Apple sign-in on.",
    group: "Authentication",
    secret: false,
    setupUrl:
      "https://developer.apple.com/documentation/sign_in_with_apple/configuring-your-environment-for-sign-in-with-apple",
    example: "app.billion-news.billion",
    requirements: { nextjs: "recommended" },
    schema: string,
  }),
  define({
    key: "AUTH_DEV_PASSWORD_LOGIN",
    description:
      "Set to true to allow email and password sign-in for local testing. Ignored when NODE_ENV is production.",
    group: "Authentication",
    secret: false,
    example: "true",
    requirements: { nextjs: "optional" },
    schema: z.enum(["true", "false"]),
  }),
  define({
    key: "RESEND_API_KEY",
    description:
      "Full-access Resend key for mailing-list contacts, sign-in codes, feedback email and supervisor failure alerts.",
    group: "Email",
    secret: true,
    setupUrl: "https://resend.com/docs/dashboard/api-keys/introduction",
    requirements: { nextjs: "recommended", scraper: "optional" },
    schema: string,
  }),
  define({
    key: "FEEDBACK_TO_EMAIL",
    description: "Comma-separated inboxes that receive in-app feedback.",
    group: "Email",
    secret: false,
    requirements: { nextjs: "recommended" },
    schema: emailList,
  }),
  define({
    key: "FEEDBACK_FROM_EMAIL",
    description:
      "Verified Resend sender, for example Billion <feedback@example.com>.",
    group: "Email",
    secret: false,
    setupUrl: "https://resend.com/docs/dashboard/domains/introduction",
    requirements: { nextjs: "recommended" },
    schema: string,
  }),
  define({
    key: "SUPERVISOR_ALERT_FROM_EMAIL",
    description:
      "Verified Resend sender for supervisor job-failure alerts, for example Billion Alerts <alerts@example.com>.",
    group: "Email",
    secret: false,
    setupUrl: "https://resend.com/docs/dashboard/domains/introduction",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SUPERVISOR_ALERT_TO_EMAIL",
    description:
      "Comma-separated inboxes emailed when a supervisor job starts failing and when it recovers.",
    group: "Email",
    secret: false,
    requirements: { scraper: "optional" },
    schema: emailList,
  }),
  define({
    key: "RESEND_GENERAL_UPDATES_SEGMENT_ID",
    description:
      "Optional Resend segment assigned to general-updates subscribers.",
    group: "Email",
    secret: false,
    setupUrl: "https://resend.com/docs/dashboard/segments/introduction",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "RESEND_GENERAL_UPDATES_TOPIC_ID",
    description: "Optional Resend topic for general-updates consent.",
    group: "Email",
    secret: false,
    setupUrl: "https://resend.com/docs/knowledge-base/why-use-topics",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL",
    description:
      "Verified Resend sender for the mailing-list confirmation email and the six-digit sign-in and add-email codes. Without it, production offers no email codes.",
    group: "Email",
    secret: false,
    setupUrl: "https://resend.com/docs/dashboard/domains/introduction",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "EXPO_ACCESS_TOKEN",
    description:
      "Optional Expo access token for the push API. Lock-screen alerts work without it; the token raises rate limits.",
    group: "Notifications",
    secret: true,
    setupUrl: "https://expo.dev/accounts/[account]/settings/access-tokens",
    requirements: { nextjs: "optional", scraper: "optional" },
    schema: string,
  }),
  define({
    key: "NEXT_PUBLIC_POSTHOG_KEY",
    description: "PostHog project API key used by the Next.js client.",
    group: "Analytics",
    secret: false,
    setupUrl: "https://us.posthog.com/project/settings",
    requirements: { nextjs: "required" },
    schema: string,
  }),
  define({
    key: "NEXT_PUBLIC_POSTHOG_HOST",
    description: "PostHog ingestion host used by the Next.js client.",
    group: "Analytics",
    secret: false,
    example: "https://us.i.posthog.com",
    requirements: { nextjs: "required" },
    schema: url,
  }),
  define({
    key: "POSTHOG_API_KEY",
    description:
      "PostHog personal API key with write access for production source-map uploads.",
    group: "Analytics",
    secret: true,
    setupUrl: "https://us.posthog.com/settings/user-api-keys",
    requirements: { nextjs: "recommended" },
    schema: string,
  }),
  define({
    key: "POSTHOG_PROJECT_ID",
    description: "PostHog project ID used for production source-map uploads.",
    group: "Analytics",
    secret: false,
    example: "489046",
    requirements: { nextjs: "recommended" },
    schema: positiveInteger,
  }),
  define({
    key: "EXPO_PUBLIC_POSTHOG_TOKEN",
    description: "PostHog project token compiled into Expo builds.",
    group: "Analytics",
    secret: false,
    setupUrl: "https://us.posthog.com/project/settings",
    requirements: { expo: "required" },
    schema: string.refine(
      (value) => value.startsWith("phc_"),
      "must be a PostHog project token beginning with phc_",
    ),
  }),
  define({
    key: "POSTHOG_HOST",
    description: "PostHog ingestion host compiled into Expo builds.",
    group: "Analytics",
    secret: false,
    example: "https://us.i.posthog.com",
    requirements: { expo: "required" },
    schema: url,
  }),
  define({
    key: "EXPO_PUBLIC_API_URL",
    description:
      "Public HTTPS origin of the Next.js API; compiled into Expo builds.",
    group: "Expo",
    secret: false,
    setupUrl: "https://docs.expo.dev/eas/environment-variables/",
    example: "http://localhost:3000",
    requirements: { expo: "required" },
    schema: url,
  }),
  define({
    key: "META_APP_ID",
    description:
      "Facebook App ID compiled into Expo builds for Instagram Stories sharing.",
    group: "Expo",
    secret: false,
    setupUrl:
      "https://developers.facebook.com/docs/instagram-platform/sharing-to-stories/",
    requirements: { expo: "recommended" },
    schema: positiveInteger,
  }),
  define({
    key: "DEMOCRACY_WORKS_API_KEY",
    description:
      "Required for ballot lookup only; the host can start without this Democracy Works REST v2 elections and ballot-data key.",
    group: "Civic data",
    secret: true,
    setupUrl: "https://developers.democracy.works/api/v2",
    requirements: { nextjs: "recommended" },
    schema: string,
  }),
  define({
    key: "GOOGLE_CIVIC_API_KEY",
    description:
      "Google Civic divisions key for the separate elected-officials lookup; not used for ballot reads.",
    group: "Civic data",
    secret: true,
    setupUrl: "https://developers.google.com/civic-information/docs/using_api",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "REVADDRESS_API_KEY",
    description:
      "RevAddress districts key, used only as the elected-officials fallback when the Google Civic divisions call fails; leave unset to keep the lookup on Google alone.",
    group: "Civic data",
    secret: true,
    setupUrl: "https://revaddress.com/districts/",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "OPEN_STATES_API_KEY",
    description:
      "Open States key for state bills, legislators, and voting records.",
    group: "Civic data",
    secret: true,
    setupUrl: "https://open.pluralpolicy.com/accounts/profile/",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "OPEN_STATES_STATES",
    description:
      "Comma-separated state codes the Open States scraper ingests (default: ca).",
    group: "Civic data",
    secret: false,
    defaultValue: "ca",
    requirements: {},
    schema: string,
  }),
  define({
    key: "VOTE_SMART_API_KEY",
    description: "Vote Smart key for candidate and state-measure enrichment.",
    group: "Civic data",
    secret: true,
    setupUrl: "https://votesmart.org/share/api",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "OPENROUTER_API_KEY",
    description:
      "OpenRouter key for AI text generation; used when LOCAL_LLM_BASE_URL is unset or unreachable, and preferred for bill briefs and web search.",
    group: "AI",
    secret: true,
    setupUrl: "https://openrouter.ai/settings/keys",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "OPENROUTER_MODEL",
    description: "OpenRouter model slug used for AI text generation.",
    group: "AI",
    secret: false,
    defaultValue: "deepseek/deepseek-v4-flash",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "DEEPSEEK_API_KEY",
    description:
      "Direct DeepSeek key used by the generated-image vision review; also the legacy text-generation fallback when OpenRouter and the local model are unavailable.",
    group: "AI",
    secret: true,
    setupUrl: "https://platform.deepseek.com/api_keys",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "TAVILY_API_KEY",
    description:
      "Tavily search key. Basic search uses one credit; source snippets retain their URLs.",
    group: "AI",
    secret: true,
    setupUrl: "https://app.tavily.com",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SCRAPER_SEARCH_PROVIDER",
    description:
      "Preferred scraper web search: hosted uses existing providers with optional Tavily fallback; tavily uses only Tavily; searxng uses only the self-hosted instance. Neither switches to a paid provider on failure.",
    group: "AI",
    secret: false,
    defaultValue: "hosted",
    requirements: { scraper: "optional" },
    schema: z.enum(["hosted", "tavily", "searxng"]),
  }),
  define({
    key: "SCRAPER_SEARXNG_BASE_URL",
    description:
      "Private self-hosted SearXNG URL with JSON search enabled. Used only when SCRAPER_SEARCH_PROVIDER=searxng.",
    group: "AI",
    secret: false,
    example: "http://host.docker.internal:8888",
    requirements: { scraper: "optional" },
    schema: url,
  }),
  define({
    key: "SCRAPER_TAVILY_MAX_SEARCHES_PER_RUN",
    description:
      "Maximum uncached Tavily search attempts per scraper process, shared across concurrent items. Zero disables Tavily searches.",
    group: "AI",
    secret: false,
    defaultValue: "10",
    requirements: { scraper: "optional" },
    schema: string.refine(
      (value) => Number.isSafeInteger(Number(value)) && Number(value) >= 0,
      "must be a nonnegative integer",
    ),
  }),
  define({
    key: "SCRAPER_TAVILY_MONTHLY_CREDIT_LIMIT",
    description:
      "Stop Tavily searches when account plan usage reaches this monthly credit ceiling or the provider limit, whichever is lower. Defaults to reserving 200 free-tier credits.",
    group: "AI",
    secret: false,
    defaultValue: "800",
    requirements: { scraper: "optional" },
    schema: string.refine(
      (value) => Number.isSafeInteger(Number(value)) && Number(value) >= 0,
      "must be a nonnegative integer",
    ),
  }),
  define({
    key: "SCRAPER_FALLBACK_BASE_URL",
    description:
      "Optional Responses-compatible outage fallback for scraper text, briefs, and web search. Unset disables fallback.",
    group: "AI",
    secret: false,
    example: "http://host.docker.internal:10531/v1",
    requirements: { scraper: "optional" },
    schema: url,
  }),
  define({
    key: "SCRAPER_FALLBACK_PRIORITY",
    description:
      "Use the Responses endpoint first for scraper text and structured briefs, or only after other providers fail. Search and vision ordering are unchanged.",
    group: "AI",
    secret: false,
    defaultValue: "fallback",
    requirements: { scraper: "optional" },
    schema: z.enum(["fallback", "primary"]),
  }),
  define({
    key: "SCRAPER_FALLBACK_MODEL",
    description: "Model served by the scraper fallback endpoint.",
    group: "AI",
    secret: false,
    defaultValue: "gpt-6-luna",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "CANDIDATE_RESEARCH_REVIEW_MODEL",
    description:
      "Optional Responses endpoint model for independent candidate content review. It must be allowed by the active research policy. Unset uses the next configured structured model.",
    group: "AI",
    secret: false,
    example: "gpt-6-astra",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SCRAPER_FALLBACK_REASONING_EFFORT",
    description:
      "Reasoning effort sent to the fallback endpoint; models differ in which values they accept.",
    group: "AI",
    secret: false,
    defaultValue: "none",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SCRAPER_FALLBACK_API_KEY",
    description:
      "Optional bearer token for the fallback proxy; OAuth credentials stay with the proxy.",
    group: "AI",
    secret: true,
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "LOCAL_LLM_BASE_URL",
    description:
      "Preferred OpenAI-compatible local inference base URL for AI text generation, for example Ollama's /v1 endpoint; OpenRouter is the fallback.",
    group: "AI",
    secret: false,
    example: "http://host.docker.internal:11434/v1",
    requirements: { scraper: "optional" },
    schema: url,
  }),
  define({
    key: "LOCAL_LLM_MODEL",
    description: "Model served by the local OpenAI-compatible endpoint.",
    group: "AI",
    secret: false,
    defaultValue: "billion-scraper:latest",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "LOCAL_LLM_API_KEY",
    description:
      "Optional bearer token for the local inference endpoint; Ollama ignores the default placeholder.",
    group: "AI",
    secret: true,
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "DEBATE_LOCAL_LLM_BASE_URL",
    description:
      "OpenAI-compatible endpoint of the owner's local model (Ollama's /v1) for debate composer advice and skills-check grading. Production reaches big-mac through a protected tunnel; when unset, advice is skipped and grading uses the hosted provider.",
    group: "AI",
    secret: false,
    example: "https://ollama.example.com/v1",
    requirements: { nextjs: "optional" },
    schema: url,
  }),
  define({
    key: "DEBATE_LOCAL_LLM_MODEL",
    description: "Model the debate's local endpoint serves.",
    group: "AI",
    secret: false,
    defaultValue: "billion-scraper:latest",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "DEBATE_LOCAL_LLM_API_KEY",
    description:
      "Optional bearer token for the debate's local endpoint; Ollama ignores the default placeholder.",
    group: "AI",
    secret: true,
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "DEBATE_LOCAL_LLM_HEADERS",
    description:
      'Optional JSON object of extra headers the tunnel in front of the local model needs, such as {"CF-Access-Client-Id":"…","CF-Access-Client-Secret":"…"}.',
    group: "AI",
    secret: true,
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "GROQ_API_KEY",
    description: "Groq key for AI text generation.",
    group: "AI",
    secret: true,
    setupUrl: "https://console.groq.com/keys",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "OPENAI_API_KEY",
    description: "Fallback API-side AI key; not used by the scraper.",
    group: "AI",
    secret: true,
    setupUrl: "https://platform.openai.com/api-keys",
    requirements: { nextjs: "optional" },
    schema: string,
  }),
  define({
    key: "CONGRESS_API_KEY",
    description: "Congress.gov API key for federal bill ingestion.",
    group: "Scraper sources",
    secret: true,
    setupUrl: "https://api.congress.gov/sign-up/",
    requirements: {},
    schema: string,
  }),
  define({
    key: "COURTLISTENER_API_KEY",
    description:
      "Legacy CourtListener token; the official SCOTUS source does not use it.",
    group: "Scraper sources",
    secret: true,
    setupUrl: "https://www.courtlistener.com/sign-in/",
    requirements: {},
    schema: string,
  }),
  define({
    key: "SCRAPER_IMAGE_PROVIDER",
    description:
      "Header-art provider: local FLUX, or subscription-backed Codex images and Responses crop review with local outage alternatives.",
    group: "AI",
    secret: false,
    defaultValue: "local",
    requirements: { scraper: "optional" },
    schema: z.enum(["local", "codex"]),
  }),
  define({
    key: "SCRAPER_IMAGE_MODEL",
    description:
      "Image model served by the Codex OAuth endpoint when Codex imagery is selected.",
    group: "AI",
    secret: false,
    defaultValue: "gpt-image-2",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "BFL_API_KEY",
    description: "Black Forest Labs key for generated feed-card images.",
    group: "Scraper images",
    secret: true,
    setupUrl: "https://docs.bfl.ai/quick_start/get_started",
    requirements: { scraper: "recommended" },
    schema: string,
  }),
  define({
    key: "BFL_MODEL",
    description: "BFL image model endpoint.",
    group: "Scraper images",
    secret: false,
    defaultValue: "flux-2-klein-9b",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "LOCAL_FLUX_BASE_URL",
    description:
      "Preferred local FLUX API base URL for generated images; hosted BFL is the fallback.",
    group: "Scraper images",
    secret: false,
    example: "http://host.docker.internal:8080",
    requirements: { scraper: "optional" },
    schema: url,
  }),
  define({
    key: "LOCAL_FLUX_MODEL",
    description: "Model name accepted by the local FLUX API.",
    group: "Scraper images",
    secret: false,
    defaultValue: "klein",
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "GOOGLE_GENERATIVE_AI_API_KEY",
    description: "Gemini vision fallback for PDF-heavy scraper sources.",
    group: "Scraper vision",
    secret: true,
    setupUrl: "https://aistudio.google.com/app/apikey",
    requirements: {},
    schema: string,
  }),
  define({
    key: "SCRAPER_RENDERER_BASE_URL",
    description:
      "Private authenticated network-none campaign browser host URL.",
    group: "Scraper operations",
    secret: false,
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SCRAPER_RENDERER_TOKEN",
    description:
      "Private campaign browser host capability token (at least 32 characters).",
    group: "Scraper operations",
    secret: true,
    requirements: { scraper: "optional" },
    schema: string,
  }),
  define({
    key: "SCRAPER_FORCE_AI_REGEN",
    description: "Set to 1 only for a deliberate AI regeneration backfill.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "0",
    requirements: { scraper: "optional" },
    schema: z.enum(["0", "1"]),
  }),
  define({
    key: "SCRAPER_SKIP_DUAL_LENS",
    description:
      "Set to 1 for bounded backfills that will generate optional dual lenses separately later.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "0",
    requirements: { scraper: "optional" },
    schema: z.enum(["0", "1"]),
  }),
  define({
    key: "SCRAPER_MAX_NEW_ITEMS_PER_RUN",
    description:
      "Max brand-new items (per data source) that get AI enrichment in one run; extras roll over to the next run.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "10",
    requirements: { scraper: "optional" },
    schema: positiveNumber,
  }),
  define({
    key: "COURT_WATCH_SCOUT_MIN_SCORE",
    description:
      "Lowest public-interest score (0-100) at which the court-watch scout starts following a federal case.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "60",
    requirements: { scraper: "optional" },
    schema: wholeNumber(0, 100),
  }),
  define({
    key: "COURT_WATCH_SCOUT_MAX_NEW",
    description:
      "Most federal cases the court-watch scout starts following per UTC day; keeps the watchlist small.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "5",
    requirements: { scraper: "optional" },
    schema: wholeNumber(1, 100),
  }),
  define({
    key: "COURT_NEWS_LEADS_MAX_NEW",
    description:
      "Most federal cases found through news stories that start being followed per UTC day.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "10",
    requirements: { scraper: "optional" },
    schema: wholeNumber(1, 100),
  }),
  define({
    key: "BILL_NEWS_SCOUT_MAX_NEW",
    description:
      "Most bills found through news stories that the weekly scout adds per run.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "10",
    requirements: { scraper: "optional" },
    schema: wholeNumber(1, 100),
  }),
  define({
    key: "LEGISTAR_PAST_DAYS",
    description: "Days of past Legistar meetings refreshed on every run.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "45",
    requirements: {},
    schema: positiveInteger,
  }),
  define({
    key: "LEGISTAR_FUTURE_DAYS",
    description: "Days of upcoming Legistar meetings ingested on every run.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "120",
    requirements: {},
    schema: positiveInteger,
  }),
  define({
    key: "LEGISTAR_MAX_DOCUMENT_BYTES",
    description: "Largest Legistar PDF downloaded for native text extraction.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "15728640",
    requirements: {},
    schema: positiveInteger,
  }),
  define({
    key: "LEGISTAR_SKIP_DOCUMENT_TEXT",
    description:
      "Set to 1 to ingest Legistar document metadata without downloading PDFs.",
    group: "Scraper operations",
    secret: false,
    defaultValue: "0",
    requirements: {},
    schema: z.enum(["0", "1"]),
  }),
  ...scraperSourceLimitDefinitions.map(([key, description, defaultValue]) =>
    define({
      key,
      description,
      group: "Scraper source limits",
      secret: false,
      defaultValue,
      requirements: {},
      schema: positiveInteger,
    }),
  ),
  ...scraperCostDefinitions.map(([key, description, defaultValue]) =>
    define({
      key,
      description,
      group: "Scraper cost reporting",
      secret: false,
      defaultValue,
      requirements: { scraper: "optional" },
      schema: positiveNumber,
    }),
  ),
] satisfies EnvDefinition[];

export const envSchemas = Object.fromEntries(
  envRegistry.map((definition) => [definition.key, definition.schema]),
) as Record<string, z.ZodType<string>>;

const rank: Record<Requirement, number> = {
  optional: 0,
  recommended: 1,
  required: 2,
};

export function requirementFor(
  definition: EnvDefinition,
  surface: EnvSurface,
  selectedScrapers: readonly string[] = [],
  scraperContracts: readonly ScraperEnvContract[] = [],
): Requirement | null {
  const requirements: Requirement[] = [];
  const surfaceRequirement = definition.requirements[surface];
  if (surfaceRequirement) requirements.push(surfaceRequirement);
  if (surface === "scraper") {
    const selected = selectedScrapers.length
      ? scraperContracts.filter((contract) =>
          selectedScrapers.includes(contract.id),
        )
      : scraperContracts;
    for (const contract of selected) {
      for (const requirement of [
        "required",
        "recommended",
        "optional",
      ] as const) {
        if (contract.environment[requirement]?.includes(definition.key)) {
          requirements.push(requirement);
        }
      }
    }
  }
  return (
    requirements.sort((left, right) => rank[right] - rank[left])[0] ?? null
  );
}

export function definitionsFor(
  surface: EnvSurface,
  selectedScrapers: readonly string[] = [],
  scraperContracts: readonly ScraperEnvContract[] = [],
) {
  return envRegistry
    .map((definition) => ({
      definition,
      requirement: requirementFor(
        definition,
        surface,
        selectedScrapers,
        scraperContracts,
      ),
    }))
    .filter(
      (item): item is { definition: EnvDefinition; requirement: Requirement } =>
        item.requirement !== null,
    );
}

export function definitionsForAll(
  scraperContracts: readonly ScraperEnvContract[] = [],
) {
  return envRegistry.map((definition) => {
    const requirements = surfaces
      .map((surface) =>
        requirementFor(definition, surface, [], scraperContracts),
      )
      .filter((value): value is Requirement => value !== null);
    return {
      definition,
      requirement:
        requirements.sort((left, right) => rank[right] - rank[left])[0] ??
        "optional",
    };
  });
}
