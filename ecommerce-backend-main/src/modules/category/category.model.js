const { Schema, model, Types } = require("mongoose");

const categorySchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true }, // index: true حذف شد
    // اسلاگ‌های قبلی: با تغییر عنوان، لینک‌های قدیمی به اسلاگ جدید هدایت می‌شوند
    previousSlugs: { type: [String], default: [], index: true },
    description: { type: String },
    parent: { type: Types.ObjectId, ref: "Category", default: null },
    image: { type: String },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },

    // SEO
    metaTitle: { type: String, maxlength: 60 },
    metaDescription: { type: String, maxlength: 160 },
  },
  { timestamps: true },
);

categorySchema.index({ parent: 1 });
categorySchema.index({ title: "text" });

module.exports = model("Category", categorySchema);
