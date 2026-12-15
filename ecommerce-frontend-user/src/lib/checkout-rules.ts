import { toEnDigits } from "@/lib/format";

export type ShippingForm = {
  firstName: string; lastName: string; province: string; city: string; address: string; postalCode: string;
  /** شماره تماس گیرنده سفارش (موبایل ایرانی) */
  recipientPhone: string;
  /** توضیحات اختیاری برای فروشنده / پیک */
  note?: string;
};
export type ShippingField = keyof ShippingForm;
export type ShippingErrors = Partial<Record<ShippingField, string>>;

/** Order in which the fields appear on the page (used to focus the first invalid one). */
export const SHIPPING_FIELD_ORDER: ShippingField[] = ["firstName", "lastName", "province", "city", "address", "postalCode", "recipientPhone"];

/** Keeps only digits, after converting Persian/Arabic digits to English. */
export const digitsOnly = (v: string, max: number) => toEnDigits(v).replace(/\D/g, "").slice(0, max);

/** Every shipping field except the optional note is required. Returns one message per invalid field (empty object = valid). */
export function validateShipping(f: ShippingForm): ShippingErrors {
  const e: ShippingErrors = {};
  if (!f.firstName.trim()) e.firstName = "نام را وارد کنید.";
  if (!f.lastName.trim()) e.lastName = "نام خانوادگی را وارد کنید.";

  if (!f.province.trim()) e.province = "استان را انتخاب کنید.";
  if (!f.city.trim()) e.city = f.province.trim() ? "شهر را انتخاب کنید." : "ابتدا استان را انتخاب کنید.";

  const addr = f.address.trim();
  if (!addr) e.address = "آدرس کامل را وارد کنید.";
  else if (addr.length < 10) e.address = "آدرس کامل را دقیق‌تر بنویسید (حداقل ۱۰ کاراکتر).";

  if (!f.postalCode.trim()) e.postalCode = "کد پستی را وارد کنید.";
  else if (!/^\d{10}$/.test(f.postalCode.trim())) e.postalCode = "کد پستی باید ۱۰ رقم باشد.";

  const phone = toEnDigits(f.recipientPhone).trim();
  if (!phone) e.recipientPhone = "شماره تماس گیرنده را وارد کنید.";
  else if (!/^09\d{9}$/.test(phone)) e.recipientPhone = "شماره موبایل معتبر نیست؛ مثال: ۰۹۱۲۳۴۵۶۷۸۹";
  return e;
}
