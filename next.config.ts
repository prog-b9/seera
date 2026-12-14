import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  typedRoutes: true,
  output: "standalone",
  // Chromium binaries must stay on disk next to the function, not be bundled.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "puppeteer"],
  turbopack: {
    root: import.meta.dirname,
  },
};

export default withNextIntl(nextConfig);
