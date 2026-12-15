const cartService = require("./cart.service");
const productService = require("../product/product.service");
const autoBind = require("auto-bind");
const createError = require("http-errors");
const ApiResponse = require("../../shared/utils/apiResponse");
const ProductModel = require("../product/product.model");

// سبد در Redis فقط productId/title/price/quantity دارد؛ فرانت slug، تصویر، موجودی و جمع هر ردیف را هم لازم دارد.
async function presentCart(cart) {
  const items = cart?.items ?? [];
  let byId = new Map();
  if (items.length) {
    const products = await ProductModel.find({
      _id: { $in: items.map((i) => i.productId) },
    })
      .select("slug images stock")
      .lean();
    byId = new Map(products.map((p) => [String(p._id), p]));
  }
  return {
    ...cart,
    items: items.map((i) => {
      const p = byId.get(String(i.productId));
      return {
        ...i,
        slug: p?.slug ?? null,
        image: p?.images?.[0] ?? null,
        stock: p?.stock ?? 0,
        itemTotal: i.price * i.quantity,
      };
    }),
    discountAmount: cart?.discount?.discountAmount ?? 0,
  };
}

class CartController {
  constructor() {
    this.service = cartService;
    autoBind(this);
  }

  async getMyCart(req, res, next) {
    try {
      const cart = await this.service.getCart(req.user._id);
      return ApiResponse.success(res, 200, "سبد خرید", await presentCart(cart));
    } catch (error) {
      next(error);
    }
  }

  async addItem(req, res, next) {
    try {
      const userId = req.user._id;
      const { productId, quantity } = req.body; // بعد از validate عدد است

      const product = await productService.getProductById(productId);
      if (product.stock <= 0) {
        throw createError.BadRequest(`محصول "${product.title}" ناموجود است`);
      }

      const cart = await this.service.addToCart(
        userId,
        productId,
        quantity,
        product.price,
        product.title,
      );

      return ApiResponse.success(
        res,
        200,
        "محصول با موفقیت به سبد خرید اضافه شد",
        await presentCart(cart),
      );
    } catch (error) {
      next(error);
    }
  }

  async removeItem(req, res, next) {
    try {
      const cart = await this.service.removeFromCart(
        req.user._id,
        req.params.productId,
      );
      return ApiResponse.success(res, 200, "محصول از سبد خرید حذف شد", await presentCart(cart));
    } catch (error) {
      next(error);
    }
  }

  async updateItem(req, res, next) {
    try {
      const cart = await this.service.updateQuantity(
        req.user._id,
        req.params.productId,
        req.body.quantity,
      );
      return ApiResponse.success(res, 200, "سبد خرید آپدیت شد", await presentCart(cart));
    } catch (error) {
      next(error);
    }
  }

  async applyDiscount(req, res, next) {
    try {
      const cart = await this.service.applyDiscount(
        req.user._id,
        req.body.code,
      );
      return ApiResponse.success(res, 200, "کد تخفیف با موفقیت اعمال شد", await presentCart(cart));
    } catch (error) {
      next(error);
    }
  }

  async removeDiscount(req, res, next) {
    try {
      const cart = await this.service.removeDiscount(req.user._id);
      return ApiResponse.success(res, 200, "کد تخفیف حذف شد", await presentCart(cart));
    } catch (error) {
      next(error);
    }
  }

  async clearMyCart(req, res, next) {
    try {
      await this.service.clearCart(req.user._id);
      return ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CartController();
