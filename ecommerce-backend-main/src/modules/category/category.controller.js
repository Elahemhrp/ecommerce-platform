const categoryService = require("./category.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const { handleBulkDelete } = require("../../shared/utils/bulkDelete.util");

class CategoryController {
  constructor() {
    this.service = categoryService;
    autoBind(this);
  }

  async create(req, res, next) {
    try {
      const category = await this.service.createCategory(req.body);
      return ApiResponse.created(res, "دسته‌بندی ایجاد شد", category);
    } catch (error) {
      next(error);
    }
  }

  async createBulkCategories(req, res, next) {
    try {
      const categories = await this.service.createBulk(req.body);
      return ApiResponse.created(
        res,
        `${categories.length} دسته‌بندی با موفقیت ایجاد شد`,
        categories,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const categories = await this.service.getAllCategories(req.query);
      return ApiResponse.success(res, 200, "لیست دسته‌بندی‌ها", categories);
    } catch (error) {
      next(error);
    }
  }

  async getAdminList(req, res, next) {
    try {
      const result = await this.service.getAdminCategories(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست دسته‌بندی‌ها",
        result.categories,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getOne(req, res, next) {
    try {
      const category = await this.service.getCategoryById(req.params.id);
      return ApiResponse.success(res, 200, "دسته‌بندی", category);
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req, res, next) {
    try {
      const category = await this.service.getCategoryBySlug(req.params.slug);
      return ApiResponse.success(res, 200, "دسته‌بندی", category);
    } catch (error) {
      next(error);
    }
  }

  async getChildren(req, res, next) {
    try {
      const children = await this.service.getChildren(req.params.id);
      return ApiResponse.success(res, 200, "زیردسته‌ها", children);
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const category = await this.service.updateCategory(
        req.params.id,
        req.body,
      );
      return ApiResponse.success(res, 200, "دسته‌بندی آپدیت شد", category);
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      await this.service.deleteCategory(req.params.id);
      return ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }

  async bulkRemove(req, res, next) {
    try {
      return await handleBulkDelete({
        req,
        res,
        scope: "category",
        noun: "دسته‌بندی",
        resolve: (target) => this.service.resolveBulkDeleteTargets(target),
        execute: (targets) => this.service.bulkDelete(targets),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CategoryController();
