import { ApiStateSchema } from "./contracts";
import type { OpenAPIObject } from "./openapi-types";

const STATE_CODES = ApiStateSchema.options;

export const OPENAPI_DOCUMENT: OpenAPIObject = {
  openapi: "3.1.0",
  info: {
    title: "By the Book API",
    version: "1.0.0",
    description: "Read-only access to published school, law, and handbook finding data. A finding is not a legal conclusion.",
  },
  servers: [{ url: "/" }],
  paths: {
    "/api/v1/stats": { get: { summary: "Get published counts", parameters: [{ $ref: "#/components/parameters/state" }], responses: { "200": { $ref: "#/components/responses/stats" }, "400": { $ref: "#/components/responses/error" } } } },
    "/api/v1/states": { get: { summary: "List states with published data", responses: { "200": { $ref: "#/components/responses/states" } } } },
    "/api/v1/laws": { get: { summary: "List active law cards", parameters: [{ $ref: "#/components/parameters/state" }], responses: { "200": { $ref: "#/components/responses/laws" }, "400": { $ref: "#/components/responses/error" } } } },
    "/api/v1/schools": {
      get: {
        summary: "Search published schools",
        parameters: [
          { $ref: "#/components/parameters/state" },
          { name: "q", in: "query", schema: { type: "string", maxLength: 100 }, description: "Search school, district, county, or city names." },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
        ],
        responses: { "200": { $ref: "#/components/responses/schoolSearch" }, "400": { $ref: "#/components/responses/error" } },
      },
    },
    "/api/v1/schools/{id}": {
      get: { summary: "Get one school and its published findings", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { $ref: "#/components/parameters/state" }], responses: { "200": { $ref: "#/components/responses/schoolDetail" }, "400": { $ref: "#/components/responses/error" }, "404": { $ref: "#/components/responses/error" } } },
    },
    "/api/v1/openapi.json": { get: { summary: "Get this OpenAPI document", responses: { "200": { description: "OpenAPI 3.1 document", content: { "application/json": { schema: { type: "object" } } } } } } },
  },
  components: {
    parameters: {
      state: { name: "state", in: "query", required: false, schema: { type: "string", enum: [...STATE_CODES] }, description: "Omit for all states where the route supports it; school search defaults to CA." },
    },
    schemas: {
      Error: { type: "object", required: ["error"], properties: { error: { type: "object", required: ["code", "message"], properties: { code: { type: "string" }, message: { type: "string" } } } } },
      StateStats: { type: "object", required: ["code", "name", "dataDate", "schools", "handbooksRead", "handbooksWithFindings", "handbooksFixed", "activeLaws", "clearFindings", "possibleFindings"], properties: { code: { type: "string", enum: [...STATE_CODES] }, name: { type: "string" }, dataDate: { type: "string", format: "date" }, schools: { type: "integer", minimum: 0 }, handbooksRead: { type: "integer", minimum: 0 }, handbooksWithFindings: { type: "integer", minimum: 0 }, handbooksFixed: { type: "integer", minimum: 0 }, activeLaws: { type: "integer", minimum: 0 }, clearFindings: { type: "integer", minimum: 0 }, possibleFindings: { type: "integer", minimum: 0 } } },
      SchoolSummary: { type: "object", required: ["cds", "state", "name", "district", "county", "city", "gradeLow", "gradeHigh", "charter", "website", "clearFindings", "possibleFindings"], properties: { cds: { type: "string" }, state: { type: "string", enum: [...STATE_CODES] }, name: { type: "string" }, district: { type: "string" }, county: { type: "string" }, city: { type: "string" }, gradeLow: { type: "string" }, gradeHigh: { type: "string" }, charter: { type: "boolean" }, website: { type: ["string", "null"] }, clearFindings: { type: "integer", minimum: 0 }, possibleFindings: { type: "integer", minimum: 0 } } },
      Finding: { type: "object", required: ["quote", "page", "handbookLink", "dateRead", "lawCitation", "lawLink", "level", "status", "line"], properties: { quote: { type: "string" }, page: { type: "integer", minimum: 1 }, handbookLink: { type: "string", format: "uri" }, dateRead: { type: "string", format: "date" }, lawCitation: { type: "string" }, lawLink: { type: "string", format: "uri" }, level: { type: "string", enum: ["clear", "possible"] }, status: { type: "string", enum: ["open", "fixed"] }, line: { type: "string", const: "Appears to conflict with the law quoted. Not legal advice." } } },
      SchoolDetail: { type: "object", required: ["school", "handbookStatus", "checkedAt", "findings"], properties: { school: { $ref: "#/components/schemas/SchoolSummary" }, handbookStatus: { type: "string", enum: ["findings", "none_found", "other_document", "unconfirmed", "no_handbook", "unreadable", "not_checked"], description: "none_found: a handbook was read and nothing found. other_document: a document from the school's or district's website was read, not a handbook. unconfirmed: a file was found, but not confirmed to be a handbook." }, checkedAt: { type: ["string", "null"], format: "date-time" }, findings: { type: "array", items: { $ref: "#/components/schemas/Finding" } } } },
      SchoolSearch: { type: "object", required: ["items", "total", "page", "pageSize", "pages"], properties: { items: { type: "array", items: { $ref: "#/components/schemas/SchoolSummary" } }, total: { type: "integer", minimum: 0 }, page: { type: "integer", minimum: 1 }, pageSize: { type: "integer", minimum: 1, maximum: 100 }, pages: { type: "integer", minimum: 0 } } },
      Law: { type: "object", required: ["id", "state", "title", "citation", "url", "summary", "text"], properties: { id: { type: "string" }, state: { type: "string", enum: [...STATE_CODES] }, title: { type: "string" }, citation: { type: "string" }, url: { type: "string", format: "uri" }, summary: { type: "string" }, text: { type: ["string", "null"] } } },
      StatsResponse: { type: "object", required: ["states"], properties: { states: { type: "array", items: { $ref: "#/components/schemas/StateStats" } } } },
      StatesResponse: { type: "object", required: ["states"], properties: { states: { type: "array", items: { $ref: "#/components/schemas/StateStats" } } } },
      LawsResponse: { type: "object", required: ["laws"], properties: { laws: { type: "array", items: { $ref: "#/components/schemas/Law" } } } },
    },
    responses: {
      error: { description: "Error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      stats: { description: "Published counts by state", content: { "application/json": { schema: { $ref: "#/components/schemas/StatsResponse" } } } },
      states: { description: "States with published data", content: { "application/json": { schema: { $ref: "#/components/schemas/StatesResponse" } } } },
      laws: { description: "Active law cards", content: { "application/json": { schema: { $ref: "#/components/schemas/LawsResponse" } } } },
      schoolSearch: { description: "Paged schools", content: { "application/json": { schema: { $ref: "#/components/schemas/SchoolSearch" } } } },
      schoolDetail: { description: "School and its public findings", content: { "application/json": { schema: { $ref: "#/components/schemas/SchoolDetail" } } } },
    },
  },
};
