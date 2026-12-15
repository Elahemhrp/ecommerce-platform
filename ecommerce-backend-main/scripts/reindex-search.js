/** بازسازی کامل ایندکس Meilisearch از MongoDB:  npm run search:reindex */
const mongoose = require("mongoose");
const db = require("../src/config/db");
const searchService = require("../src/modules/search/search.service");

(async () => {
  if (!searchService.isEnabled()) {
    console.error("MEILI_URL در .env تنظیم نشده است.");
    process.exit(1);
  }
  await db.connect();
  const ok = await searchService.init();
  if (!ok) {
    console.error("Could not connect to Meilisearch:", searchService.status().lastError);
    process.exit(1);
  }
  console.log(await searchService.reindexAll());
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
