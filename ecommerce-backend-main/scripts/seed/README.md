# دادهٔ تستی و جستجو

## دادهٔ تستی (۷۲ محصول با تصویر)
```
npm run seed                 # افزودن؛ آنچه از قبل هست دست نمی‌خورد
npm run seed:reset           # اول کاتالوگ قبلی پاک شود (محصول، دسته‌بندی، ویژگی، نظر، کد تخفیف) بعد ساخته شود
npm run seed -- --no-reviews # بدون نظرات و کاربران تستی
```
- از سرویس‌های خود پروژه استفاده می‌کند؛ پس slug، اعتبارسنجی ویژگی‌ها و قوانین دیتابیس رعایت می‌شوند.
- فایل‌های تصویر از `scripts/seed/images` به `uploads/products` کپی می‌شوند و از `/uploads/products/...` نمایش داده می‌شوند.
- سفارش‌ها و کاربران واقعی پاک نمی‌شوند.
- ساخت دوبارهٔ تصاویر/کاتالوگ: `python3 scripts/seed/tools/catalog.py خروجی` (نیاز به Pillow و numpy).

## جستجو (Meilisearch، اختیاری)
```
docker run -d --name meili -p 7700:7700 -e MEILI_MASTER_KEY=dev-master-key-change-me -v meili_data:/meili_data getmeili/meilisearch:latest
```
در `.env`:
```
MEILI_URL=http://127.0.0.1:7700
MEILI_MASTER_KEY=dev-master-key-change-me
```
بعد از روشن شدن بک‌اند، ایندکس خودکار ساخته می‌شود. بازسازی دستی: `npm run search:reindex`.
اگر `MEILI_URL` خالی باشد یا Meilisearch در دسترس نباشد، جستجو با MongoDB (همهٔ کلمه‌ها لازم‌اند) انجام می‌شود.
