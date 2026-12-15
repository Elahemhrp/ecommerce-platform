const productService = require("./product.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const { handleBulkDelete } = require("../../shared/utils/bulkDelete.util");

class ProductController {
  constructor() {
    this.service = productService;
    autoBind(this);
  }

  async create(req, res, next) {
    try {
      const product = await this.service.createProduct(req.body);
      return ApiResponse.created(res, "محصول با موفقیت ثبت شد", product);
    } catch (error) {
      next(error);
    }
  }

  async createBulkProducts(req, res, next) {
    try {
      const products = await this.service.createBulk(req.body);
      return ApiResponse.created(
        res,
        `${products.length} محصول با موفقیت ایجاد شد`,
        products,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const result = await this.service.getProducts(req.query);
      return ApiResponse.success(res, 200, "لیست محصولات", result.products, {
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  }

  async getFilters(req, res, next) {
    try {
      const filters = await this.service.getFilters(req.query);
      return ApiResponse.success(res, 200, "فیلترهای محصولات", filters);
    } catch (error) {
      next(error);
    }
  }

  async getOne(req, res, next) {
    try {
      const product = await this.service.getProductById(req.params.id);
      return ApiResponse.success(res, 200, "محصول", product);
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req, res, next) {
    try {
      const product = await this.service.getProductBySlug(req.params.slug);
      return ApiResponse.success(res, 200, "محصول", product);
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const product = await this.service.updateProduct(req.params.id, req.body);
      return ApiResponse.success(res, 200, "محصول با موفقیت آپدیت شد", product);
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      await this.service.deleteProduct(req.params.id);
      return ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }

  async bulkRemove(req, res, next) {
    try {
      const { category } = req.query;
      return await handleBulkDelete({
        req,
        res,
        scope: category ? `product:${category}` : "product",
        noun: "محصول",
        resolve: (target) =>
          this.service.resolveBulkDeleteTargets({ ...target, category }),
        execute: (targets) => this.service.bulkDelete(targets),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ProductController();
