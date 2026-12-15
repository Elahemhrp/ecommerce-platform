import { toast } from "sonner";

/**
 * Same pill as every other toast, with a "view cart" action at the left end.
 * Used both when an item is added and when it is removed, so the cart is always one tap away.
 */
function showCartToast(message: string, id: string, goToCart: () => void) {
  toast.success(message, {
    id,
    action: { label: "مشاهده سبد خرید", onClick: goToCart },
  });
}

export function showCartAdded(goToCart: () => void) {
  showCartToast("محصول به سبد خرید اضافه شد.", "cart-added", goToCart);
}

export function showCartRemoved(goToCart: () => void) {
  showCartToast("محصول از سبد خرید حذف شد.", "cart-removed", goToCart);
}
