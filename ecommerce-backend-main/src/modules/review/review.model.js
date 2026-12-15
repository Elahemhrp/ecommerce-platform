const { Schema, model, Types } = require("mongoose");

const reviewSchema = new Schema(
  {
    productId: {
      type: Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, minlength: 2 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    likes: { type: Number, default: 0 }, // تعداد لایک‌های نظر
    isVerifiedPurchase: { type: Boolean, default: false }, // آیا کاربر این محصول رو خریده
  },
  { timestamps: true },
);

// هر کاربر فقط یه نظر برای هر محصول می‌تونه بذاره
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true });

module.exports = model("Review", reviewSchema);
