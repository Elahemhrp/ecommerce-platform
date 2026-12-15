const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const {
  errorHandler,
  notFoundHandler,
} = require("./shared/middlewares/error.middleware");
const {
  globalLimiter,
} = require("./shared/middlewares/ratelimiter.middleware");
const setupSwagger = require("./config/swagger");

const authRoutes = require("./modules/auth/auth.routes");
const userRoutes = require("./modules/user/user.routes");
const productRoutes = require("./modules/product/product.routes");
const categoryRoutes = require("./modules/category/category.routes");
const optionRoutes = require("./modules/option/option.routes");
const cartRoutes = require("./modules/cart/cart.routes");
const orderRoutes = require("./modules/order/order.routes");
const paymentRoutes = require("./modules/payment/payment.routes");
const interactionRoutes = require("./modules/interaction/interaction.routes");
const recommendationRoutes = require("./modules/recommendation/recommendation.routes");
const supportRoutes = require("./modules/support/support.routes");
const reviewRoutes = require("./modules/review/review.routes");
const seoRoutes = require("./modules/seo/seo.routes");
const discountRoutes = require("./modules/discount/discount.routes");
const uploadRoutes = require("./modules/upload/upload.routes");
const searchRoutes = require("./modules/search/search.routes");

class Application {
  constructor() {
    this.app = express();
    this.configMiddleware();
    this.setupRoutes();
    this.configErrorHandlers();
  }

  configMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(cookieParser());
    this.app.use(cors({ origin: true, credentials: true }));
    this.app.use(helmet());
    this.app.use(morgan("dev"));
    this.app.use("/api", globalLimiter);
  }

  setupRoutes() {
    this.app.get("/api/health", (req, res) => {
      res
        .status(200)
        .json({ status: "success", message: "Server is healthy 🚀" });
    });

    // فایل‌های آپلودشده (تصاویر محصول). سرآیند CORP لازم است تا فرانت‌ها (پورت/دامنهٔ دیگر) بتوانند تصویر را نمایش دهند.
    this.app.use(
      "/uploads",
      express.static(path.join(process.cwd(), "uploads"), {
        index: false,
        maxAge: "7d",
        setHeaders: (res) => res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
      }),
    );

    this.app.use("/", seoRoutes);
    this.app.use("/api/auth", authRoutes);
    this.app.use("/api/users", userRoutes);
    this.app.use("/api/products", productRoutes);
    this.app.use("/api/categories", categoryRoutes);
    this.app.use("/api/options", optionRoutes);
    this.app.use("/api/cart", cartRoutes);
    this.app.use("/api/orders", orderRoutes);
    this.app.use("/api/payment", paymentRoutes);
    this.app.use("/api/interactions", interactionRoutes);
    this.app.use("/api/recommendations", recommendationRoutes);
    this.app.use("/api/support", supportRoutes);
    this.app.use("/api/reviews", reviewRoutes);
    this.app.use("/api/discounts", discountRoutes);
    this.app.use("/api/uploads", uploadRoutes);
    this.app.use("/api/search", searchRoutes);

    setupSwagger(this.app);
  }

  configErrorHandlers() {
    this.app.use(notFoundHandler);
    this.app.use(errorHandler);
  }
}

module.exports = new Application().app;
