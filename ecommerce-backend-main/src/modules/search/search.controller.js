const ApiResponse = require("../../shared/utils/apiResponse");
const searchService = require("./search.service");

class SearchController {
  // GET /api/search/suggest?q=
  async suggest(req, res, next) {
    try {
      const q = String(req.query.q ?? "").slice(0, 100);
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 10);
      const data = await searchService.suggest(q, { limit });
      res.set("Cache-Control", "public, max-age=30");
      return ApiResponse.success(res, 200, "پیشنهادهای جستجو", data);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new SearchController();
