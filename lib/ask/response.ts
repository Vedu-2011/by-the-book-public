// The JSON shape /api/ask answers with (shared by the route and the browser form). Types only.
import type { AskStatus } from "./ask";
import type { Verdict } from "./verdict";

export interface AskLawView {
  id: string;
  cite: string;
  url: string;
  plain: string;
  excerpt: string | null;
  fetchedAt: string;
}

export interface AskResponseAnswer {
  quote: string;
  page: number;
  doc: { title: string; url: string; schoolYear: string | null } | null;
  verdict: Verdict;
  law: AskLawView | null;
}

export interface AskResponse {
  status: AskStatus;
  answers: AskResponseAnswer[];
  dropped: number;
  cached: boolean;
}
