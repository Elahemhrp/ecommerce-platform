const { redisClient } = require("../../config/redis");
const interactionService = require("../interaction/interaction.service");
const discountService = require("../discount/discount.service");
const createError = require("http-errors");

class CartService {
  constructor() {
    this.redis = redisClient;
    this.interaction = interactionService;
    this.cartTTL = 7 * 24 * 60 * 60;
  }

  _getCartKey(userId) {
    return `cart:${userId}`;
  }

  async _saveCart(userId, cart) {
    await this.redis.set(
      this._getCartKey(userId),
      JSON.stringify(cart),
      "EX",
      this.cartTTL,
    );
  }

  _recalculate(cart) {
    cart.totalAmount = cart.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    cart.finalAmount = cart.discount
      ? Math.max(0, cart.totalAmount - cart.discount.discountAmount)
      : cart.totalAmount;
    return cart;
  }

  async getCart(userId) {
    const data = await this.redis.get(this._getCartKey(userId));
    return data
      ? JSON.parse(data)
      : { items: [], totalAmount: 0, finalAmount: 0, discount: null };
  }

  async addToCart(userId, productId, quantity, price, title) {
    const cart = await this.getCart(userId);

    const itemIndex = cart.items.findIndex(
      (item) => item.productId === productId,
    );
    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity;
    } else {
      cart.items.push({ productId, quantity, price, title });
    }

    this._recalculate(cart);
    await this._saveCart(userId, cart);

    this.interaction
      .recordAction(userId, productId, "add_to_cart")
      .catch(console.error);

    return cart;
  }

  async removeFromCart(userId, productId) {
    const cart = await this.getCart(userId);
    cart.items = cart.items.filter((item) => item.productId !== productId);
    this._recalculate(cart);
    await this._saveCart(userId, cart);
    return cart;
  }

  async updateQuantity(userId, productId, quantity) {
    if (quantity <= 0) return this.removeFromCart(userId, productId);
    const cart = await this.getCart(userId);
    const item = cart.items.find((item) => item.productId === productId);
    if (!item) throw createError.NotFound("محصول در سبد خرید یافت نشد");
    item.quantity = quantity;
    this._recalculate(cart);
    await this._saveCart(userId, cart);
    return cart;
  }

  async applyDiscount(userId, code) {
    const cart = await this.getCart(userId);
    if (!cart.items.length) throw createError.BadRequest("سبد خرید خالی است");

    const result = await discountService.validateDiscount(
      code,
      userId,
      cart.totalAmount,
    );

    cart.discount = {
      code,
      discountAmount: result.discountAmount,
      type: result.discount.type,
      value: result.discount.value,
    };

    this._recalculate(cart);
    await this._saveCart(userId, cart);
    return cart;
  }

  async removeDiscount(userId) {
    const cart = await this.getCart(userId);
    cart.discount = null;
    this._recalculate(cart);
    await this._saveCart(userId, cart);
    return cart;
  }

  async clearCart(userId) {
    await this.redis.del(this._getCartKey(userId));
  }
}

module.exports = new CartService();