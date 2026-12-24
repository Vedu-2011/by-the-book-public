import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep next dev from writing into AGENTS.md (that file belongs to the planner).
  agentRules: false,
  // Pages read public-data/ with fs at request time for paths not prerendered (e.g. an unknown school).
  // Also the engine lane's rule cards + law text, and the credits file shown on /method.
  outputFileTracingIncludes: {
    "/**": ["./public-data/**/*", "./engine/cards/**/*", "./engine/laws/**/*", "./docs/CREDITS.md", "./notebooks/starter.ipynb", "./scripts/starter.R"],
    // /api/check runs the logic check: its rules, the law texts they quote, the official files their dates come from,
    // and Z3's WebAssembly build (loaded at run time, so tracing can't see it).
    "/api/check": ["./engine/logic/rules/**/*", "./engine/logic/laws/**/*", "./docs/states/*.md", "./docs/law-audit/official/**/*", "./node_modules/z3-solver/build/**/*"],
  },
  // The engine builds file paths at run time, so tracing would pull in the pipeline's local downloads (data/, 15,000+
  // files) and the engine's test recordings. /api/check needs neither (it runs live, writing only to /tmp).
  outputFileTracingExcludes: {
    "/**": ["./data/**/*", "./tests/**/*"],
  },
  // z3-solver loads its WebAssembly file from its own folder at run time. Bundled, that folder becomes "/ROOT/..." and
  // the file is not found (seen on the next preview, Nov 29), so it is loaded by plain Node from node_modules.
  serverExternalPackages: ["z3-solver"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
