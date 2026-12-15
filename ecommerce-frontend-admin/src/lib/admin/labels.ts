// Persian labels and status → tone mapping for badges.

export type Tone = "success" | "warning" | "info" | "danger" | "neutral" | "gold" | "navy";

export const ORDER_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "در انتظار پرداخت", tone: "warning" },
  processing: { label: "در حال پردازش", tone: "info" },
  shipped: { label: "ارسال‌شده", tone: "info" },
  delivered: { label: "تحویل‌شده", tone: "success" },
  cancelled: { label: "لغوشده", tone: "danger" },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "در انتظار", tone: "warning" },
  success: { label: "موفق", tone: "success" },
  failed: { label: "ناموفق", tone: "danger" },
  refunded: { label: "مسترد شده", tone: "neutral" },
};

export const REVIEW_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "در انتظار بررسی", tone: "warning" },
  approved: { label: "تاییدشده", tone: "success" },
  rejected: { label: "ردشده", tone: "danger" },
};

export const TICKET_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: "باز", tone: "warning" },
  pending: { label: "در انتظار پاسخ", tone: "warning" },
  answered: { label: "پاسخ داده شد", tone: "info" },
  closed: { label: "بسته‌شده", tone: "neutral" },
};

export const TICKET_PRIORITY: Record<string, { label: string; tone: Tone }> = {
  low: { label: "کم", tone: "neutral" },
  medium: { label: "متوسط", tone: "warning" },
  high: { label: "زیاد", tone: "danger" },
  critical: { label: "بحرانی", tone: "danger" },
};

export const TICKET_CATEGORY: Record<string, string> = {
  payment: "پرداخت",
  order: "سفارش",
  product: "محصول",
  technical: "فنی",
  other: "سایر",
};

export const SHIPPING: Record<string, string> = { normal: "عادی", express: "پیشتاز" };

export const GATEWAY: Record<string, string> = {
  zarinpal: "زرین‌پال",
  idpay: "آیدی‌پی",
  nextpay: "نکست‌پی",
};

export const OPTION_TYPE: Record<string, string> = {
  string: "متنی",
  number: "عددی",
  boolean: "بله/خیر",
  select: "تک‌انتخابی",
  multiselect: "چندانتخابی",
};

export const INTERACTION_ACTION: Record<string, { label: string; tone: Tone; weight: number }> = {
  view: { label: "بازدید", tone: "neutral", weight: 1 },
  click: { label: "کلیک", tone: "info", weight: 2 },
  add_to_cart: { label: "افزودن به سبد", tone: "warning", weight: 3 },
  wishlist: { label: "علاقه‌مندی", tone: "gold", weight: 4 },
  purchase: { label: "خرید", tone: "success", weight: 5 },
};

export const DEVICE: Record<string, string> = { mobile: "موبایل", tablet: "تبلت", desktop: "دسکتاپ" };

export const DISCOUNT_TYPE: Record<string, string> = { percentage: "درصدی", fixed: "مبلغ ثابت" };

export const ROLE: Record<string, { label: string; tone: Tone }> = {
  admin: { label: "مدیر", tone: "gold" },
  user: { label: "کاربر", tone: "neutral" },
};

export const BOOL_FILTER = [
  { value: "", label: "همه" },
  { value: "true", label: "بله" },
  { value: "false", label: "خیر" },
];

export const LIMITS = [10, 20, 50, 100];
