const ProductModel = require("./product.model");

class ProductRepository {
  async create(data) {
    return await ProductModel.create(data);
  }

  async findAll({
    filter = {},
    page = 1,
    limit = 20,
    sort = { createdAt: -1 },
    populate = null,
  } = {}) {
    const skip = (page - 1) * limit;

    let query = ProductModel.find(filter).sort(sort).skip(skip).limit(limit);
    if (populate) query = query.populate(populate);

    const [products, total] = await Promise.all([
      query.exec(),
      ProductModel.countDocuments(filter),
    ]);

    return { products, total, page, totalPages: Math.ceil(total / limit) };
  }

  async aggregate(pipeline) {
    return await ProductModel.aggregate(pipeline);
  }

  async findById(id) {
    return await ProductModel.findById(id).populate("categoryId", "title slug");
  }

  async findBySlug(slug) {
    const populate = ["categoryId", "title slug"];
    // اسلاگ فعلی، و در غیر این صورت اسلاگ‌های قبلی (محصولی که عنوانش عوض شده)
    return (
      (await ProductModel.findOne({ slug }).populate(...populate)) ||
      (await ProductModel.findOne({ previousSlugs: slug }).populate(
        ...populate,
      ))
    );
  }

  async update(id, data) {
    return await ProductModel.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });
  }

  async delete(id) {
    return await ProductModel.findByIdAndDelete(id);
  }

  async exists(id) {
    return await ProductModel.exists({ _id: id });
  }
}

module.exports = new ProductRepository();
