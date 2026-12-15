# اتصال فرانت‌ها به بک‌اند

## راه‌اندازی
1. بک‌اند: `cp .env.example .env` و مقدارها را پر کن (MongoDB، Redis، MySQL لازم‌اند) → `npm install && npm run dev` (پورت 3000)
2. هر فرانت: `cp .env.example .env` → `bun install` → `bun run dev`
   (دومی خودکار روی پورت 5174 بالا می‌آید.)
3. ادمین: در بک‌اند اکانت ادمین seed ندارد. یک کاربر بساز (از فرانت کاربر)، سپس در MongoDB:
   `db.users.updateOne({ phoneNumber: "09xxxxxxxxx" }, { $set: { role: "admin" } })`
   و با رمزی که هنگام ثبت‌نام گذاشتی وارد پنل ادمین شو.

## تغییرات این اتصال
- بک‌اند `auth.middleware.js`: هدر Authorization بر کوکی `token` اولویت دارد (کوکی روی localhost بین پورت‌ها مشترک است و ورود ادمین هویت فرانت کاربر را عوض می‌کرد).
- بک‌اند `cart.controller.js`: پاسخ سبد حالا slug، image، stock، itemTotal و discountAmount هم دارد.
- ادمین: ورود با `{identifier, password}`؛ پروفایل با `PATCH /api/users/profile`؛ رمز با `PATCH /api/users/change-password` (توکن تازه ذخیره می‌شود)؛ آمار ناموجودها در داشبورد از `totalProducts - inStockCount`.
- فرانت کاربر: timeout درخواست‌ها از ۴ به ۱۵ ثانیه تا اتصال کند به‌اشتباه به حالت دمو نرود.
- هر دو فرانت اگر سرور در دسترس نباشد هنوز به حالت دمو برمی‌گردند (نشانگر «دمو» در UI).
