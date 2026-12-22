import vinext from "vinext";
import { defineConfig } from "vite";
import { sites } from "./scripts/vite/sites-vite-plugin";
import local from "./wrangler.local.json";

export default defineConfig(async ({ command }) => {
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  return {
    server: { host: "127.0.0.1", port: 5173 },
    plugins: [
      vinext(),
      sites({ mockAuth: command === "serve" }),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          main: "./worker/index.ts",
          name: local.name,
          compatibility_date: local.compatibility_date,
          compatibility_flags: ["nodejs_compat"],
          d1_databases: local.d1_databases,
        },
      }),
    ],
  };
});
