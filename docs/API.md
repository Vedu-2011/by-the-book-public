# Read-only API and MCP server

By the Book exposes its published California, Illinois, Minnesota and Oklahoma data as JSON and as four read-only MCP tools. It reads the same validated files as the site. It does not run AI, make database writes, or fetch a handbook on request.

## JSON API

OpenAPI 3.1: [`/api/v1/openapi.json`](https://getbythebook.vercel.app/api/v1/openapi.json)

| Route | What it returns |
| --- | --- |
| `GET /api/v1/stats?state=CA` | Published counts for one state (`CA`, `IL`, `MN` or `OK`); omit `state` for every published state. Each state's numbers come from its own `index.json` (`public-data/live/index.json`, `public-data/live/states/<il|mn|ok>/index.json`). |
| `GET /api/v1/states` | States with published data and their counts. |
| `GET /api/v1/laws?state=IL` | Active law cards, citations, links, summaries, and saved law text; omit `state` for all. |
| `GET /api/v1/schools?state=CA&q=Oakland&page=1&pageSize=25` | Schools matching a school, district, county, or city name. `state` defaults to CA, `page` to 1, and `pageSize` to 25 (maximum 100). |
| `GET /api/v1/schools/{id}` | One school record, its handbook status, and visible findings. IDs: California CDS (14 digits), Illinois RCDTS, Minnesota (14 digits, the same shape as California's), Oklahoma OSDE (`01-C019:105`, URL-encode the colon). Without `state`, the API looks the ID up in every published state whose ID shape fits; an ID found in two states answers 400 `ambiguous_school_id`, so add `?state=`. With `state`, the ID must have that state's shape (400 otherwise) and is looked up only there (404 if not found). |

Every finding includes the quote, page, handbook link, date read, law citation and link, clear/possible level, open/fixed status, and the line `Appears to conflict with the law quoted. Not legal advice.` Findings marked hidden in the source are not returned. Results are checked against Zod schemas before they are sent.

The JSON routes support `GET` and CORS preflight `OPTIONS`; they advertise only those methods. Responses use public cache headers (`s-maxage=300`, stale while revalidating for 600 seconds). Invalid input gets a short JSON error. Search text is limited to 100 characters and pages to 100 schools each.

### Copy-paste examples

These read the current published snapshot. The public API allows 120 requests per client address per UTC day. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the Vercel KV equivalents) before deploying the API; production requests fail closed with a shared error object if the counter or trusted client IP is unavailable. On Vercel the limiter uses the platform-overwritten `x-forwarded-for` client address; a proxy in front of Vercel must use Vercel's trusted-proxy configuration.

1. California counts:

   ```sh
   curl -sS 'https://getbythebook.vercel.app/api/v1/stats?state=CA'
   ```

2. Search for a school:

   ```sh
   curl -sS 'https://getbythebook.vercel.app/api/v1/schools?state=CA&q=Oakland&page=1&pageSize=5'
   ```

3. Call the MCP `get_stats` tool over Streamable HTTP:

   ```sh
   curl -sS 'https://getbythebook.vercel.app/api/mcp' \
     -H 'Content-Type: application/json' \
     -H 'Accept: application/json, text/event-stream' \
     --data '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_stats","arguments":{"state":"CA"}}}'
   ```

All endpoint errors use `{ "error": { "code": "...", "message": "..." } }`; MCP tool errors return the same object inside the tool's text content. A transport-level JSON-RPC protocol error keeps the MCP protocol's required JSON-RPC envelope.

## MCP server

Endpoint: `https://getbythebook.vercel.app/api/mcp`

Transport: stateless Streamable HTTP using the official MCP TypeScript server package 2.4.0.

The server offers four read-only tools: `search_schools`, `get_school_findings`, `get_law`, and `get_stats`. Rate limits use a shared Upstash/Vercel KV counter in production, so all serverless instances enforce the same 120-request daily limit per client address. Configure the REST URL and token environment variables above. Local development and tests use an in-memory counter. The JSON API remains GET-only; MCP supports its protocol's GET, POST, and DELETE methods.

## Limits

- Only the states and law cards in the current published data are available. Draft cards and hidden findings stay out of the responses.
- Minnesota and Oklahoma have their own hidden test in `states/<mn|ok>/bench.json` (Dec 23): Minnesota passed, Oklahoma did not (too few clear calls). Both `index.json` files still say `"benchmarked": false`, so the site keeps treating their findings as maybes. Their clear findings are only the ones both blind census readers confirmed.
- The data reflects the latest deployment, not a live search of school websites. Handbook links open the source file.
- School and district names come from public state data. A finding is a short, cited passage that appears to match an active rule; it is not a legal decision.
- Suspension counts and handbook text come from different sources. A count does not show that the handbook caused a suspension.
- No personal or student records are exposed. The API has no write operations, login, paid AI call, or database dependency.
- Responses may be up to five minutes behind a deployment because of the cache headers.
