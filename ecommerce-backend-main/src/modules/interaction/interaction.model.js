const { Schema, model, Types } = require("mongoose");

const INTERACTION_WEIGHTS = {
  view: 1,
  click: 2,
  add_to_cart: 3,
  wishlist: 4,
  purchase: 5,
};

const interactionSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    action: {
      type: String,
      enum: Object.keys(INTERACTION_WEIGHTS),
      required: true,
    },
    weight: { type: Number, required: true },
    metadata: {
      timeSpent: { type: Number }, // مدت زمان روی صفحه (ثانیه)
      deviceType: { type: String }, // mobile, desktop, tablet
      sessionId: { type: String }, // برای گروه‌بندی رفتارها
    },
  },
  { timestamps: true },
);

// userId به‌تنهایی ایندکس نمی‌خواد، چون در ایندکس‌های ترکیبی اولین فیلده
interactionSchema.index({ userId: 1, productId: 1 });
interactionSchema.index({ userId: 1, action: 1 });
interactionSchema.index({ productId: 1, action: 1 });
interactionSchema.index({ createdAt: -1 }); // برای گرفتن رفتارهای اخیر

// وزن قبل از validation ست می‌شه (بدون next؛ در Mongoose 9 لازم نیست)
interactionSchema.pre("validate", function () {
  if (INTERACTION_WEIGHTS[this.action] !== undefined) {
    this.weight = INTERACTION_WEIGHTS[this.action];
  }
});

module.exports = model("Interaction", interactionSchema);
module.exports.INTERACTION_WEIGHTS = INTERACTION_WEIGHTS;
