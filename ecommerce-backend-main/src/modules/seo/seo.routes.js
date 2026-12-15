const { Router } = require("express");
const seoController = require("./seo.controller");

const router = Router();

// Endpoint: GET /sitemap.xml
router.get("/sitemap.xml", seoController.getSitemap);

// Endpoint: GET /robots.txt
router.get("/robots.txt", seoController.getRobots);

module.exports = router;
