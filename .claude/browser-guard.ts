// Loaded by the browser server for every page, see docs/browser.md.
const isGameBanana = (url: URL) => /(^|\.)gamebanana\.com$/.test(url.hostname);
const guarded = new WeakSet();

export default async ({ page }) => {
  const context = page.context();
  if (!guarded.has(context)) {
    guarded.add(context);
    // Cloudflare's own checks under /cdn-cgi/ have to keep working.
    await context.route(isGameBanana, (route) => {
      const request = route.request();
      const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(request.method());
      const isCloudflare = new URL(request.url()).pathname.startsWith('/cdn-cgi/');
      return isRead || isCloudflare ? route.fallback() : route.abort();
    });
  }
  // Account deletion and logout stay blocked, because page routes survive context.unrouteAll().
  await page.route(
    (url) => isGameBanana(url) && /scrubaccount|\/settings\/scrubber|\/account\/logout/i.test(url.pathname),
    (route) => route.abort(),
  );
};
