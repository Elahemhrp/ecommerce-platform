const { redisClient } = require("../../config/redis");
const seoService = require("./seo.service");
const autoBind = require("auto-bind");

class SeoController {
  constructor() {
    this.service = seoService;
    autoBind(this);
  }

  async getSitemap(req, res, next) {
    try {
      res.header("Content-Type", "application/xml; charset=utf-8");
      res.header("Cache-Control", "public, max-age=3600");

      const cachedSitemap = await redisClient.get("sitemap_xml");
      if (cachedSitemap) return res.status(200).send(cachedSitemap);

      const baseUrl = this.service.resolveBaseUrl(
        `${req.protocol}://${req.get("host")}`,
      );
      const sitemapXml = await this.service.generateSitemap(baseUrl);
      await redisClient.set("sitemap_xml", sitemapXml, "EX", 25 * 60 * 60);

      res.status(200).send(sitemapXml);
    } catch (error) {
      next(error);
    }
  }

  async getRobots(req, res, next) {
    try {
      const baseUrl = this.service.resolveBaseUrl(
        `${req.protocol}://${req.get("host")}`,
      );
      const robotsTxt = this.service.getRobotsTxt(baseUrl);
      res.header("Content-Type", "text/plain; charset=utf-8");
      res.status(200).send(robotsTxt);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new SeoController();
