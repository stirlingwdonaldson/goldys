import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-globals": ["error", {
        name: "fetch",
        message: "Read and write data through getApi() from @/lib/api/server.",
      }],
      "no-restricted-syntax": ["error", {
        selector: "ExpressionStatement[directive='use server']",
        message: "Server actions are not used here. Mutations go through the Api client from a route handler.",
      }],
      "no-restricted-imports": ["error", {
        paths: [
          { name: "nuqs", importNames: ["useQueryState", "useQueryStates"], message: "Use the typed hooks in @/lib/url-state/hooks." },
          { name: "next/navigation", importNames: ["useSearchParams"], message: "Use the typed hooks in @/lib/url-state/hooks." },
        ],
        patterns: [
          { group: ["lucide-react", "@heroicons/*", "react-icons", "react-icons/*"], message: "Remix Icon (@remixicon/react) is the only icon set." },
          { group: ["@radix-ui/*"], message: "Components are built on Base UI (@base-ui/react)." },
          { group: ["@/lib/api/live", "@/lib/api/demo"], message: "Use getApi() from @/lib/api/server." },
        ],
      }],
    },
  },
  {
    files: ["lib/api/live.ts"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    files: ["components/ask/ask-client.ts", "components/data/opentable-client.ts"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    files: ["components/data/opentable-sync.tsx"],
    rules: { "@next/next/no-img-element": "off" },
  },
  {
    files: ["lib/url-state/hooks.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
