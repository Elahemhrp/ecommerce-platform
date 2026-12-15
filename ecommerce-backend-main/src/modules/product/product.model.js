const { Schema, model, Types } = require("mongoose");

const productSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    categoryId: { type: Types.ObjectId, ref: "Category", required: true },
    images: [{ type: String }],
    options: { type: Schema.Types.Mixed, default: () => ({}) },

    // SEO
    metaTitle: { type: String, maxlength: 60 },
    metaDescription: { type: String, maxlength: 160 },
    canonicalUrl: { type: String },
    previousSlugs: [{ type: String }],

    // Recommendation
    tags: [{ type: String }],
    viewCount: { type: Number, default: 0 },
    purchaseCount: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false },
);

productSchema.index(
  { title: "text", metaTitle: "text", description: "text", tags: "text" },
  {
    weights: { title: 10, metaTitle: 5, tags: 3, description: 1 },
    name: "ProductTextIndex",
  },
);

productSchema.index({ price: 1 });
productSchema.index({ categoryId: 1, createdAt: -1 });
productSchema.index({ "options.$**": 1 });

module.exports = model("Product", productSchema);
