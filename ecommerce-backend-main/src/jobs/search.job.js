const searchService = require("../modules/search/search.service");

const INTERVAL_MS = 10 * 60 * 1000;

/**
 * راه‌اندازی موتور جستجو و همگام‌سازی دوره‌ای.
 * ایندکس هر ۱۰ دقیقه از MongoDB بازسازی می‌شود تا موجودی، قیمت و محبوبیت (که از مسیرهای دیگر مثل سفارش‌ها تغییر می‌کنند) به‌روز بمانند.
 */
(async () => {
  const ok = await searchService.init();
  if (!ok) return;
  const run = () =>
    searchService
      .reindexAll()
      .then((r) => r?.indexed !== undefined && console.log(`🔎 Search: ${r.indexed} products indexed.`))
      .catch((err) => console.warn(`⚠️ Search reindex: ${err.message}`));
  run();
  setInterval(run, INTERVAL_MS).unref();
})();
