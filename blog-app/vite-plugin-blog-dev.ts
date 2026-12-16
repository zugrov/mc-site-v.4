import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin, ViteDevServer } from "vite";

const pluginDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(pluginDir, "..");
const siteAssetsDir = path.join(repoRoot, "assets");

function summariesModuleId(server: ViteDevServer) {
  return path.join(pluginDir, "scripts/blog-summaries.ts");
}

function devApiModuleId(server: ViteDevServer) {
  return path.join(pluginDir, "scripts/blog-dev-api.ts");
}

export function blogDevPlugin(): Plugin {
  return {
    name: "blog-dev-data",
    apply: "serve",
    configureServer(server) {
      void server.ssrLoadModule(summariesModuleId(server)).then((mod) => {
        const { CONTENT_DIR } = mod as { CONTENT_DIR: string };
        server.watcher.add(CONTENT_DIR);
        const reloadBlog = (file: string) => {
          if (file.includes("content/blog/") || file.includes("content\\blog\\")) {
            server.ws.send({ type: "full-reload", path: "*" });
          }
        };
        server.watcher.on("add", reloadBlog);
        server.watcher.on("change", reloadBlog);
        server.watcher.on("unlink", reloadBlog);
      });

      // Локальные шрифты сайта (/assets/fonts.css, /assets/fonts/*.woff2) живут
      // в корне репозитория — в dev отдаём их так же, как nginx на проде.
      const base = server.config.base || "/";
      server.middlewares.use((req, res, next) => {
        const url = (req.url || "").split("?")[0];
        // Middleware работает до base-middleware Vite — снимаем префикс сами.
        const rel = url.startsWith(base) ? `/${url.slice(base.length)}` : url;
        const match = /^\/assets\/(fonts\.css|fonts\/[\w.-]+\.woff2|cookie-consent\.js)$/.exec(
          rel,
        );

        if (!match) {
          next();
          return;
        }
        const file = path.join(siteAssetsDir, match[1]);
        if (!file.startsWith(siteAssetsDir) || !fs.existsSync(file)) {
          next();
          return;
        }
        const contentType = match[1].endsWith(".css")
          ? "text/css; charset=utf-8"
          : match[1].endsWith(".js")
            ? "application/javascript; charset=utf-8"
            : "font/woff2";
        res.setHeader("Content-Type", contentType);
        fs.createReadStream(file).pipe(res);
      });

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0] ?? "";
        if (!url.startsWith("/blog/__dev/post/")) {
          next();
          return;
        }
        try {
          const api = await server.ssrLoadModule(devApiModuleId(server));
          const handled = await (
            api as {
              handleBlogDevPostJson: (
                req: typeof req,
                res: typeof res,
                url: string,
              ) => Promise<boolean>;
            }
          ).handleBlogDevPostJson(req, res, url);
          if (!handled) next();
        } catch (err) {
          next(err);
        }
      });
    },
    transformIndexHtml: {
      order: "post",
      async handler(html, ctx) {
        if (!ctx.server) return html;
        const mod = await ctx.server.ssrLoadModule(summariesModuleId(ctx.server));
        const { loadPostSummaries, serializeForInlineScript, slugFromBlogRequestUrl } =
          mod as {
            loadPostSummaries: () => unknown[];
            serializeForInlineScript: (data: unknown) => string;
            slugFromBlogRequestUrl: (url?: string) => string | null;
          };

        const posts = loadPostSummaries();
        let inline = `window.__BLOG_POSTS__=${serializeForInlineScript(posts)};`;

        const slug = slugFromBlogRequestUrl(ctx.originalUrl);
        if (slug) {
          inline += `window.__BLOG_DEV_SLUG__=${serializeForInlineScript(slug)};`;
        }

        // В dev отдаём React-приложение: правка MDX видна сразу, без пререндера.
        // В production клиент не получает framework JS — блог собирается статикой.
        const base = ctx.server.config.base || "/";
        // В dev dev-сервер отдаёт только свой base (/blog/), поэтому пути к шрифтам
        // сайта (/assets/fonts/...) дополняем префиксом base. На проде эти же
        // абсолютные пути отдаёт nginx из корня сайта.
        const withBase = html.replace(
          /(["'"])\/assets\/fonts/g,
          `$1${base}assets/fonts`,
        );
        const script = `<script>${inline}</script>`;
        const appScript = `<script type="module" src="${base}src/main.tsx"></script>`;
        const tail = `${script}${appScript}`;
        if (withBase.includes("</body>")) {
          return withBase.replace("</body>", `${tail}</body>`);
        }
        return `${withBase}${tail}`;
      },
    },
  };
}
