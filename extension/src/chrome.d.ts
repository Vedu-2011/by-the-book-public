// The few Chrome extension calls the popup uses (instead of adding @types/chrome as a new dependency).
declare namespace chrome.tabs {
  interface Tab {
    id?: number;
    url?: string;
    title?: string;
  }
  function query(queryInfo: { active?: boolean; currentWindow?: boolean }): Promise<Tab[]>;
}
