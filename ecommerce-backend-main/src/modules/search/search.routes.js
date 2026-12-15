const { Router } = require("express");
const searchController = require("./search.controller");

const router = Router();

// عمومی: پیشنهاد هنگام تایپ در نوار جستجو
router.get("/suggest", searchController.suggest);

module.exports = router;
