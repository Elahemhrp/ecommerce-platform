const { Schema, model } = require("mongoose");
const bcrypt = require("bcryptjs");

// آدرس‌های ذخیره‌شده‌ی کاربر (دفترچه آدرس). id را کلاینت می‌سازد تا بین دستگاه‌ها ثابت بماند.
const savedAddressSchema = new Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 40 },
    title: { type: String, trim: true, maxlength: 60, default: "" },
    recipient: { type: String, trim: true, maxlength: 101, default: "" },
    phone: { type: String, trim: true, maxlength: 15, default: "" },
    province: { type: String, trim: true, maxlength: 100, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    address: { type: String, trim: true, maxlength: 500, default: "" },
    postalCode: { type: String, trim: true, maxlength: 10, default: "" },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    password: { type: String, select: false },
    phoneNumber: { type: String, required: true, unique: true, trim: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    address: { type: String },
    avatar: { type: String },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date },
    passwordChangedAt: { type: Date, select: false },

    // دفترچه آدرس: حداکثر ۱۰ آدرس، دقیقاً یکی پیش‌فرض
    addresses: { type: [savedAddressSchema], default: [] },

    // فقط وقتی کاربر آدرس ثبت کنه ساخته می‌شه
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: undefined,
      },
      address: { type: String },
      city: { type: String },
      province: { type: String },
      postalCode: { type: String },
    },
  },
  { timestamps: true },
);

// ایمیل اختیاری است؛ فقط وقتی مقدار دارد یکتا بودنش چک می‌شود
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: "string" } } },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  this.password = await bcrypt.hash(this.password, 10);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password || !candidatePassword) return false;
  return await bcrypt.compare(String(candidatePassword), this.password);
};

// hasPassword فقط وقتی ساخته می‌شود که فیلد password واقعاً از دیتابیس خوانده شده باشد
// (select("+password")); وگرنه مقدار نامعلوم است و چیزی برنمی‌گردد. خود رمز هیچ‌وقت در خروجی نیست.
userSchema.methods.toJSON = function () {
  const known = this.isSelected("password");
  const hasPassword = Boolean(this.password);
  const user = this.toObject();
  delete user.password;
  delete user.passwordChangedAt;
  if (known) user.hasPassword = hasPassword;
  return user;
};

module.exports = model("User", userSchema);
