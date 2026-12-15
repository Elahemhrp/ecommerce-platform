const { Schema, model, Types } = require("mongoose");

const OPTION_TYPES = ["string", "number", "boolean", "select", "multiselect"];

const optionSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [
        /^[a-z][a-z0-9_]*$/,
        "کلید فقط شامل حروف کوچک انگلیسی، عدد و _ باشد و با حرف شروع شود",
      ],
      immutable: true,
    },
    type: {
      type: String,
      enum: OPTION_TYPES,
      required: true,
      immutable: true,
    },

    values: {
      type: [String],
      default: [],
      set: (arr) => [
        ...new Set((arr || []).map((v) => String(v).trim()).filter(Boolean)),
      ],
    },

    unit: { type: String, trim: true },
    min: { type: Number },
    max: { type: Number },
    guide: {
      type: String,
      trim: true,
    },
    required: { type: Boolean, default: false },
    isFilterable: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    category: { type: Types.ObjectId, ref: "Category", required: true },
  },
  { timestamps: true },
);

optionSchema.index({ category: 1, key: 1 }, { unique: true });

optionSchema.pre("validate", function () {
  if (
    ["select", "multiselect"].includes(this.type) &&
    (!this.values || this.values.length === 0)
  ) {
    this.invalidate(
      "values",
      "برای نوع select و multiselect باید حداقل یک مقدار مجاز تعریف شود",
    );
  }
  if (this.min != null && this.max != null && this.min > this.max) {
    this.invalidate("min", "حداقل نمی‌تواند از حداکثر بیشتر باشد");
  }
});

module.exports = model("Option", optionSchema);
module.exports.OPTION_TYPES = OPTION_TYPES;
