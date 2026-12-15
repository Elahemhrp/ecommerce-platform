const { Schema, model } = require("mongoose");

const discountSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
    },
    value: { type: Number, required: true, min: 0 }, // درصد یا مبلغ (تومان)
    maxDiscount: { type: Number, min: 0 }, // سقف مبلغ تخفیف (فقط درصدی)
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxUses: { type: Number, default: null, min: 1 }, // null یعنی نامحدود
    usedCount: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

discountSchema.index({ expiresAt: 1 });
discountSchema.index({ isActive: 1, expiresAt: 1 });
discountSchema.index({ userId: 1 });

// بدون next (در Mongoose 9 لازم نیست)
discountSchema.pre("validate", function () {
  if (this.type === "percentage" && this.value > 100) {
    this.invalidate("value", "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد");
  }
});

module.exports = model("Discount", discountSchema);
