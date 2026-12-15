const optionService = require("./option.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const { handleBulkDelete } = require("../../shared/utils/bulkDelete.util");

class OptionController {
  constructor() {
    this.service = optionService;
    autoBind(this);
  }

  async createOption(req, res, next) {
    try {
      const option = await this.service.createOption(req.body);
      return ApiResponse.created(res, "ویژگی جدید با موفقیت ایجاد شد", option);
    } catch (error) {
      next(error);
    }
  }
  async createBulkOptions(req, res, next) {
    try {
      const options = await this.service.createBulk(req.body);
      return ApiResponse.created(
        res,
        `${options.length} ویژگی با موفقیت ایجاد شد`,
        options,
      );
    } catch (error) {
      next(error);
    }
  }
  async getCategoryOptions(req, res, next) {
    try {
      const options = await this.service.getCategoryOptions(
        req.params.categoryId,
        req.query,
      );
      return ApiResponse.success(
        res,
        200,
        "لیست ویژگی‌های دسته‌بندی",
        options,
        null,
        { count: options.length },
      );
    } catch (error) {
      next(error);
    }
  }

  async getAllOptions(req, res, next) {
    try {
      const result = await this.service.getAllOptions(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست ویژگی‌ها",
        result.options,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getOptionById(req, res, next) {
    try {
      const option = await this.service.getOptionById(req.params.id);
      return ApiResponse.success(res, 200, "اطلاعات ویژگی", option);
    } catch (error) {
      next(error);
    }
  }

  async updateOption(req, res, next) {
    try {
      const option = await this.service.updateOption(req.params.id, req.body);
      return ApiResponse.success(
        res,
        200,
        "ویژگی با موفقیت بروزرسانی شد",
        option,
      );
    } catch (error) {
      next(error);
    }
  }

  async deleteOption(req, res, next) {
    try {
      await this.service.deleteOption(req.params.id);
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
        scope: category ? `option:${category}` : "option",
        noun: "ویژگی",
        resolve: (target) =>
          this.service.resolveBulkDeleteTargets({ ...target, category }),
        execute: (targets) => this.service.bulkDelete(targets),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new OptionController();
