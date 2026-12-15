# -*- coding: utf-8 -*-
"""Builds scripts/seed/catalog.json + images/ for the shop seed (deterministic)."""
import json, os, random, shutil, sys
sys.path.insert(0, os.path.dirname(__file__))
from draw import compose, shade

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"
IMG = os.path.join(OUT, "images")
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(IMG)
rng = random.Random(2026)

FA = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
def fa(n): return str(n).translate(FA)

COLORS = {
    "مشکی": (35, 36, 42), "سفید": (238, 238, 243), "نقره‌ای": (184, 190, 202), "آبی": (52, 96, 200), "قرمز": (200, 50, 60),
    "سبز": (50, 140, 95), "طلایی": (212, 175, 90), "بنفش": (120, 80, 170), "صورتی": (230, 140, 170), "خاکستری": (128, 132, 140),
    "کرم": (226, 206, 172), "قهوه‌ای": (122, 82, 56), "سرمه‌ای": (30, 45, 95), "زرد": (235, 200, 60), "نارنجی": (235, 130, 50),
}

def price_m(m): return int(round(m * 1_000_000 / 1000.0) * 1000)
def price_k(k): return int(k * 1000)

# ------------------------------------------------------------------ categories & options
CATS = [
    dict(key="digital", title="کالای دیجیتال", parent=None, order=1, description="موبایل، لپ‌تاپ، هدفون و ساعت هوشمند با گارانتی معتبر و ضمانت اصالت کالا."),
    dict(key="phone", title="موبایل", parent="digital", order=1, description="گوشی‌های هوشمند با ظرفیت‌ها و رنگ‌های مختلف."),
    dict(key="laptop", title="لپ‌تاپ", parent="digital", order=2, description="لپ‌تاپ‌های اداری، دانشجویی و گیمینگ."),
    dict(key="audio", title="هدفون و هندزفری", parent="digital", order=3, description="هدفون، هندزفری و ایربادز بی‌سیم و سیمی."),
    dict(key="watch", title="ساعت هوشمند", parent="digital", order=4, description="ساعت و مچ‌بند هوشمند برای ورزش و روزمره."),
    dict(key="fashion", title="مد و پوشاک", parent=None, order=2, description="پوشاک، کفش و کیف مردانه و زنانه."),
    dict(key="mens", title="پوشاک مردانه", parent="fashion", order=1, description="تی‌شرت، هودی و شلوار مردانه."),
    dict(key="womens", title="پوشاک زنانه", parent="fashion", order=2, description="پیراهن، بلوز، هودی و شلوار زنانه."),
    dict(key="shoes", title="کفش", parent="fashion", order=3, description="کفش ورزشی و روزمره مردانه، زنانه و بچگانه."),
    dict(key="bags", title="کیف و کوله‌پشتی", parent="fashion", order=4, description="کوله‌پشتی، کیف دوشی و کیف دستی."),
    dict(key="home", title="خانه و آشپزخانه", parent=None, order=3, description="لوازم کاربردی و دکوری برای خانه و آشپزخانه."),
    dict(key="mugs", title="لیوان و فلاسک", parent="home", order=1, description="لیوان، ماگ، فلاسک و قمقمه."),
    dict(key="lighting", title="آباژور و روشنایی", parent="home", order=2, description="آباژور، چراغ مطالعه و چراغ خواب."),
    dict(key="beauty", title="زیبایی و سلامت", parent=None, order=4, description="عطر، آرایشی و مراقبت پوست."),
    dict(key="perfume", title="عطر و ادکلن", parent="beauty", order=1, description="عطر و ادکلن مردانه، زنانه و یونیسکس."),
    dict(key="makeup", title="آرایشی و مراقبتی", parent="beauty", order=2, description="رژ لب، کرم مرطوب‌کننده و ضدآفتاب."),
]

def sel(cat, key, title, values, required=False, filt=True, order=0, guide=None):
    return dict(category=cat, key=key, title=title, type="select", values=values, required=required, isFilterable=filt, order=order, guide=guide)
def msel(cat, key, title, values, required=False, filt=True, order=0):
    return dict(category=cat, key=key, title=title, type="multiselect", values=values, required=required, isFilterable=filt, order=order)
def num(cat, key, title, unit, mn, mx, required=False, filt=True, order=0):
    return dict(category=cat, key=key, title=title, type="number", unit=unit, min=mn, max=mx, required=required, isFilterable=filt, order=order)
def boo(cat, key, title, order=0):
    return dict(category=cat, key=key, title=title, type="boolean", required=False, isFilterable=True, order=order)

GB = lambda xs: [f"{fa(x)} گیگابایت" for x in xs]
SIZES = ["S", "M", "L", "XL", "XXL"]
OPTIONS = [
    sel("digital", "brand", "برند", ["Nova", "Aura", "Zigma", "Tera", "Pardis"], True, True, 1),
    sel("digital", "color", "رنگ", ["مشکی", "سفید", "نقره‌ای", "خاکستری", "آبی", "طلایی", "بنفش", "سبز", "قرمز", "صورتی", "قهوه‌ای", "سرمه‌ای"], False, True, 2),
    sel("phone", "ram", "رم", GB([4, 6, 8, 12]), True, True, 3),
    sel("phone", "storage", "حافظه داخلی", GB([64, 128, 256, 512]), True, True, 4),
    num("phone", "screen_size", "اندازه صفحه‌نمایش", "اینچ", 4, 8, False, True, 5),
    sel("laptop", "cpu", "پردازنده", ["Core i5", "Core i7", "Ryzen 5", "Ryzen 7"], True, True, 3),
    sel("laptop", "ram", "رم", GB([8, 16, 32]), True, True, 4),
    sel("laptop", "storage", "حافظه داخلی", GB([256, 512, 1024]), True, True, 5),
    num("laptop", "screen_size", "اندازه صفحه‌نمایش", "اینچ", 11, 18, False, True, 6),
    sel("audio", "connection", "نوع اتصال", ["بی‌سیم", "سیمی"], False, True, 3),
    boo("audio", "noise_cancelling", "حذف نویز فعال", 4),
    sel("watch", "strap_material", "جنس بند", ["سیلیکون", "چرم", "استیل"], False, True, 3),
    boo("watch", "waterproof", "ضدآب", 4),
    sel("fashion", "brand", "برند", ["آریاپوش", "نخ‌ریس", "مدآرا", "پارس‌مد", "رادین"], True, True, 1),
    sel("fashion", "color", "رنگ", ["مشکی", "سفید", "خاکستری", "آبی", "سرمه‌ای", "قرمز", "سبز", "صورتی", "بنفش", "کرم", "قهوه‌ای"], False, True, 2),
    msel("mens", "size", "سایز", SIZES, True, True, 3),
    sel("mens", "fabric", "جنس پارچه", ["نخی", "پلی‌استر", "کتان", "پشمی"], False, True, 4),
    msel("womens", "size", "سایز", SIZES, True, True, 3),
    sel("womens", "fabric", "جنس پارچه", ["نخی", "پلی‌استر", "کتان", "پشمی"], False, True, 4),
    msel("shoes", "size", "سایز", [fa(x) for x in range(38, 46)], True, True, 3),
    sel("shoes", "material", "جنس", ["چرم طبیعی", "چرم مصنوعی", "پارچه‌ای"], False, True, 4),
    sel("bags", "material", "جنس", ["چرم طبیعی", "چرم مصنوعی", "پارچه‌ای", "پلی‌استر ضدآب"], False, True, 3),
    num("bags", "capacity", "ظرفیت", "لیتر", 1, 60, False, True, 4),
    sel("home", "brand", "برند", ["خانه‌آرا", "پارس‌دکور", "نوین‌خانه"], True, True, 1),
    sel("home", "color", "رنگ", ["مشکی", "سفید", "نقره‌ای", "آبی", "سبز", "کرم", "زرد", "قهوه‌ای"], False, True, 2),
    sel("mugs", "material", "جنس", ["سرامیک", "استیل", "شیشه", "پلاستیک"], False, True, 3),
    num("mugs", "capacity_ml", "حجم", "میلی‌لیتر", 100, 2000, False, True, 4),
    sel("lighting", "bulb_type", "نوع لامپ", ["LED", "رشته‌ای", "کم‌مصرف"], False, True, 3),
    num("lighting", "power", "توان مصرفی", "وات", 1, 100, False, True, 4),
    sel("beauty", "brand", "برند", ["رز", "عطرسا", "نیلوفر", "آرنوا", "ماهور"], True, True, 1),
    sel("perfume", "gender", "مناسب برای", ["مردانه", "زنانه", "یونیسکس"], True, True, 2),
    num("perfume", "volume", "حجم", "میلی‌لیتر", 10, 500, False, True, 3),
    sel("perfume", "fragrance_family", "خانواده بویایی", ["چوبی", "گلی", "شرقی", "مرکباتی", "شیرین"], False, True, 4),
    sel("makeup", "product_type", "نوع محصول", ["رژ لب", "کرم مرطوب‌کننده", "ضدآفتاب"], False, True, 2),
]

# ------------------------------------------------------------------ product builders
PRODUCTS = []

def add(cat, kind, color, title, description, price, options, tags, extra_meta=""):
    PRODUCTS.append(dict(cat=cat, kind=kind, color=color, title=title, description=description, price=price,
                         options=options, tags=tags, extra=extra_meta))

# --- phones
for brand, model, ram, st, scr, col, pm in [
    ("Nova", "X1 Pro", 8, 256, 6.7, "مشکی", 32.5), ("Nova", "X1", 8, 128, 6.5, "آبی", 24.9),
    ("Aura", "A55", 6, 128, 6.4, "سبز", 15.8), ("Aura", "A55 Ultra", 12, 512, 6.9, "بنفش", 48.9),
    ("Zigma", "Z9", 4, 64, 6.1, "سفید", 8.9), ("Tera", "T20 Lite", 6, 128, 6.6, "طلایی", 12.7)]:
    title = f"گوشی موبایل {brand} مدل {model} دو سیم‌کارت ظرفیت {fa(st)} گیگابایت و رم {fa(ram)} گیگابایت"
    desc = (f"گوشی {brand} {model} با صفحه‌نمایش {fa(scr)} اینچی، رم {fa(ram)} گیگابایت و حافظه داخلی {fa(st)} گیگابایت برای کار، بازی و عکاسی طراحی شده است. "
            f"دوربین سه‌گانه با پایدارساز تصویر، باتری پرظرفیت با شارژ سریع و پردازنده قدرتمند، تجربه‌ای روان و بدون تأخیر می‌دهد. رنگ {col}؛ ضمانت اصالت و ۱۸ ماه گارانتی.")
    add("phone", "phone", col, title, desc, price_m(pm),
        dict(brand=brand, color=col, ram=f"{fa(ram)} گیگابایت", storage=f"{fa(st)} گیگابایت", screen_size=scr),
        ["گوشی", "موبایل", "گوشی هوشمند", brand, col])

# --- laptops
for brand, model, cpu, ram, st, scr, col, pm in [
    ("Nova", "Book 15", "Core i5", 16, 512, 15.6, "نقره‌ای", 38.9), ("Nova", "Book Pro 14", "Core i7", 32, 1024, 14, "خاکستری", 72.5),
    ("Aura", "Slim 13", "Core i5", 8, 256, 13.3, "نقره‌ای", 29.9), ("Zigma", "Gamer X", "Ryzen 7", 16, 1024, 15.6, "مشکی", 64.0),
    ("Tera", "Air 14", "Ryzen 5", 16, 512, 14, "آبی", 34.5)]:
    stt = "۱ ترابایت" if st == 1024 else f"{fa(st)} گیگابایت"
    title = f"لپ‌تاپ {fa(scr)} اینچی {brand} مدل {model} - {cpu}، رم {fa(ram)}، حافظه {stt}"
    desc = (f"لپ‌تاپ {brand} {model} با پردازنده {cpu}، رم {fa(ram)} گیگابایت و حافظه {stt} پاسخگوی کارهای اداری، برنامه‌نویسی و طراحی است. "
            f"صفحه‌نمایش {fa(scr)} اینچی با رنگ‌های زنده، کیبورد با نورپردازی و باتری مناسب برای کار روزانه. رنگ {col}؛ گارانتی ۱۸ ماهه.")
    add("laptop", "laptop", col, title, desc, price_m(pm),
        dict(brand=brand, color=col, cpu=cpu, ram=f"{fa(ram)} گیگابایت", storage=f"{fa(st)} گیگابایت", screen_size=scr),
        ["لپ‌تاپ", "لپ تاپ", "نوت‌بوک", brand, cpu])

# --- audio
for brand, model, kind, conn, anc, col, pm in [
    ("Aura", "Studio 700", "headphone", "بی‌سیم", True, "مشکی", 6.9), ("Zigma", "BassX", "headphone", "بی‌سیم", False, "قرمز", 2.4),
    ("Pardis", "Wired Pro", "headphone", "سیمی", False, "سرمه‌ای", 1.3), ("Nova", "Buds 3", "earbuds", "بی‌سیم", True, "سفید", 3.9),
    ("Tera", "Pods Lite", "earbuds", "بی‌سیم", False, "صورتی", 1.7), ("Pardis", "Sport Fit", "earbuds", "بی‌سیم", False, "سبز", 1.1)]:
    nm = "هدفون" if kind == "headphone" else "هندزفری"
    link = "بلوتوثی" if conn == "بی‌سیم" else "سیمی"
    title = f"{nm} {link} {brand} مدل {model}" + (" با حذف نویز فعال" if anc else "")
    desc = (f"{nm} {brand} {model} با کیفیت صدای شفاف و باس قدرتمند، اتصال {conn} پایدار و طراحی راحت برای استفاده طولانی‌مدت. "
            + ("قابلیت حذف نویز فعال محیط‌های شلوغ را ساکت می‌کند. " if anc else "")
            + f"رنگ {col}؛ ۱۲ ماه گارانتی.")
    add("audio", kind, col, title, desc, price_m(pm),
        dict(brand=brand, color=col, connection=conn, noise_cancelling=anc),
        ["هدفون", "هندزفری", "ایربادز", brand, link])

# --- watches
for brand, model, strap, wp, col, pm in [
    ("Nova", "Watch S2", "سیلیکون", True, "مشکی", 7.9), ("Aura", "Fit Band 8", "سیلیکون", True, "آبی", 2.2),
    ("Zigma", "Classic", "چرم", False, "قهوه‌ای", 5.4), ("Tera", "Ultra 49", "استیل", True, "نقره‌ای", 12.8),
    ("Pardis", "Kids Watch", "سیلیکون", True, "صورتی", 1.9)]:
    title = f"ساعت هوشمند {brand} مدل {model} بند {strap}"
    desc = (f"ساعت هوشمند {brand} {model} با نمایشگر روشن و واضح، پایش ضربان قلب و خواب، و بیش از ۶۰ حالت ورزشی. "
            f"بند {strap}ی {col}" + (" و بدنهٔ ضدآب مناسب شنا است. " if wp else " برای استفادهٔ روزمره مناسب است. ") + "باتری تا ۷ روز شارژدهی دارد؛ ۱۲ ماه گارانتی.")
    add("watch", "watch", col, title, desc, price_m(pm),
        dict(brand=brand, color=col, strap_material=strap, waterproof=wp),
        ["ساعت هوشمند", "ساعت", "مچ‌بند", brand, "اسمارت واچ"])

# --- men
def clothes(cat, kind, name, brand, col, fabric, pk, sizes):
    title = f"{name} {col} برند {brand}"
    desc = (f"{name} از جنس {fabric} با دوخت مقاوم و برش استاندارد. پارچهٔ نرم و قابل‌شستشو، مناسب استفادهٔ روزانه در تمام فصل‌ها. "
            f"رنگ {col}؛ موجود در سایزهای {'، '.join(sizes)}.")
    add(cat, kind, col, title, desc, price_k(pk), dict(brand=brand, color=col, size=sizes, fabric=fabric),
        [name.split()[0], brand, col, fabric, "پوشاک"])
for kind, name, brand, col, fab, pk in [
    ("tshirt", "تی‌شرت مردانه آستین کوتاه", "آریاپوش", "سفید", "نخی", 249), ("tshirt", "تی‌شرت مردانه یقه گرد", "نخ‌ریس", "سرمه‌ای", "نخی", 289),
    ("tshirt", "پولوشرت مردانه", "مدآرا", "آبی", "پلی‌استر", 420), ("hoodie", "هودی مردانه پشمی", "پارس‌مد", "خاکستری", "پشمی", 980),
    ("hoodie", "سویشرت مردانه ساده", "رادین", "مشکی", "نخی", 760), ("pants", "شلوار جین مردانه", "آریاپوش", "سرمه‌ای", "نخی", 890),
    ("pants", "شلوار کتان مردانه", "مدآرا", "کرم", "کتان", 640)]:
    clothes("mens", kind, name, brand, col, fab, pk, ["M", "L", "XL"] if kind != "pants" else ["L", "XL", "XXL"])
# --- women
for kind, name, brand, col, fab, pk in [
    ("dress", "پیراهن مجلسی زنانه ماکسی", "مدآرا", "سبز", "پلی‌استر", 1450), ("dress", "پیراهن کوتاه گلدار زنانه", "نخ‌ریس", "صورتی", "نخی", 690),
    ("tshirt", "تاپ زنانه نخی", "آریاپوش", "سفید", "نخی", 210), ("tshirt", "بلوز زنانه آستین کوتاه", "رادین", "بنفش", "پلی‌استر", 330),
    ("hoodie", "هودی زنانه کرپ", "پارس‌مد", "صورتی", "نخی", 840), ("pants", "شلوار زنانه راسته", "مدآرا", "مشکی", "پلی‌استر", 720),
    ("pants", "شلوار جین زنانه مام‌فیت", "آریاپوش", "آبی", "نخی", 930)]:
    clothes("womens", kind, name, brand, col, fab, pk, ["S", "M", "L"])
# --- shoes
for name, brand, col, mat, pk, sizes in [
    ("کفش کتانی مردانه مخصوص پیاده‌روی", "آریاپوش", "سرمه‌ای", "پارچه‌ای", 1290, [41, 42, 43, 44]),
    ("کفش اسپرت زنانه سبک", "نخ‌ریس", "صورتی", "پارچه‌ای", 1090, [38, 39, 40]),
    ("کفش رانینگ مردانه", "رادین", "مشکی", "پارچه‌ای", 1890, [41, 42, 43, 44, 45]),
    ("کفش راحتی زنانه", "پارس‌مد", "سفید", "چرم مصنوعی", 980, [37 + 1, 39, 40]),
    ("کفش روزمره مردانه چرم", "مدآرا", "قهوه‌ای", "چرم طبیعی", 2450, [41, 42, 43]),
    ("کفش ورزشی بچگانه", "آریاپوش", "قرمز", "پارچه‌ای", 690, [38, 39]),
    ("کفش اسنیکر ساقدار", "رادین", "آبی", "چرم مصنوعی", 1590, [40, 41, 42, 43])]:
    title = f"{name} {col} برند {brand}"
    desc = (f"{name} با زیره طبی و ضدلغزش، رویهٔ {mat} و طراحی سبک برای راحتی در پیاده‌روی و استفادهٔ روزمره. "
            f"رنگ {col}؛ موجود در سایزهای {'، '.join(fa(s) for s in sizes)}.")
    add("shoes", "sneaker", col, title, desc, price_k(pk), dict(brand=brand, color=col, size=[fa(s) for s in sizes], material=mat),
        ["کفش", "کتانی", "کفش ورزشی", brand, col])
# --- bags
for kind, name, brand, col, mat, cap, pk in [
    ("backpack", "کوله‌پشتی لپ‌تاپ ضدآب", "رادین", "سرمه‌ای", "پلی‌استر ضدآب", 25, 890), ("backpack", "کوله‌پشتی کوهنوردی", "پارس‌مد", "سبز", "پلی‌استر ضدآب", 40, 1750),
    ("backpack", "کوله‌پشتی مدرسه", "آریاپوش", "قرمز", "پارچه‌ای", 18, 520), ("handbag", "کیف دوشی زنانه چرم", "مدآرا", "قهوه‌ای", "چرم طبیعی", 6, 2150),
    ("handbag", "کیف دستی مجلسی زنانه", "نخ‌ریس", "صورتی", "چرم مصنوعی", 4, 960), ("handbag", "کیف کراس‌بادی", "مدآرا", "مشکی", "چرم مصنوعی", 3, 780),
    ("handbag", "کیف رودوشی زنانه", "رادین", "بنفش", "چرم مصنوعی", 8, 1190)]:
    title = f"{name} {col} برند {brand}"
    desc = (f"{name} با ظرفیت {fa(cap)} لیتر و جنس {mat}. جیب‌های جداگانه برای نظم بیشتر، زیپ‌های مقاوم و دوخت محکم. "
            f"رنگ {col}؛ مناسب استفادهٔ روزانه، دانشگاه و سفر.")
    add("bags", kind, col, title, desc, price_k(pk), dict(brand=brand, color=col, material=mat, capacity=cap),
        ["کیف", "کوله‌پشتی" if kind == "backpack" else "کیف زنانه", brand, col, mat])
# --- mugs & bottles
for kind, name, brand, col, mat, ml, pk in [
    ("mug", "لیوان سرامیکی طرح‌دار", "خانه‌آرا", "سفید", "سرامیک", 350, 185), ("mug", "ماگ استیل دوجداره", "نوین‌خانه", "نقره‌ای", "استیل", 400, 390),
    ("mug", "لیوان شیشه‌ای دوجداره", "پارس‌دکور", "سبز", "شیشه", 300, 260), ("bottle", "فلاسک چای ۵۰۰ میلی‌لیتری", "نوین‌خانه", "مشکی", "استیل", 500, 560),
    ("bottle", "بطری آب ورزشی", "خانه‌آرا", "آبی", "پلاستیک", 750, 160), ("bottle", "قمقمه سفری یک‌لیتری", "پارس‌دکور", "سبز", "استیل", 1000, 740)]:
    title = f"{name} {col} برند {brand}"
    desc = (f"{name} با حجم {fa(ml)} میلی‌لیتر و جنس {mat} باکیفیت. مناسب استفادهٔ روزانه در خانه، محل کار و سفر؛ "
            + ("حفظ دمای نوشیدنی تا ۸ ساعت. " if mat == "استیل" else "قابل‌شستشو و بدون بو. ") + f"رنگ {col}.")
    add("mugs", kind, col, title, desc, price_k(pk), dict(brand=brand, color=col, material=mat, capacity_ml=ml),
        ["لیوان", "ماگ", "فلاسک", brand, mat])
# --- lamps
for name, brand, col, bulb, w, pk in [
    ("آباژور رومیزی مدرن", "خانه‌آرا", "کرم", "LED", 9, 690), ("چراغ مطالعه رومیزی", "پارس‌دکور", "مشکی", "LED", 7, 420),
    ("آباژور کنار تخت پارچه‌ای", "نوین‌خانه", "سفید", "LED", 12, 580), ("چراغ خواب کودک", "خانه‌آرا", "زرد", "LED", 3, 240),
    ("آباژور چوبی کلاسیک", "پارس‌دکور", "قهوه‌ای", "رشته‌ای", 40, 890)]:
    title = f"{name} {col} برند {brand}"
    desc = (f"{name} با لامپ {bulb} و توان {fa(w)} وات؛ نور ملایم و بدون چشمک برای مطالعه و فضای خواب. "
            f"بدنهٔ مقاوم، پایهٔ پایدار و کلید روشن/خاموش روی کابل. رنگ {col}.")
    add("lighting", "lamp", col, title, desc, price_k(pk), dict(brand=brand, color=col, bulb_type=bulb, power=w),
        ["آباژور", "چراغ مطالعه", "چراغ خواب", brand, "روشنایی"])
# --- perfumes
for name, brand, gender, ml, fam, col, pk in [
    ("ادکلن مردانه مدل نایت‌اسکای", "عطرسا", "مردانه", 100, "چوبی", "سرمه‌ای", 1850), ("عطر زنانه مدل گل‌های بهاری", "رز", "زنانه", 75, "گلی", "صورتی", 1650),
    ("ادوپرفیوم یونیسکس مدل کهربا", "آرنوا", "یونیسکس", 50, "شرقی", "طلایی", 2250), ("اسپری خوشبوکننده بدن", "ماهور", "زنانه", 200, "مرکباتی", "نارنجی", 280),
    ("ادکلن اسپورت مدل آکوا", "نیلوفر", "مردانه", 100, "مرکباتی", "آبی", 1250), ("عطر جیبی زنانه", "رز", "زنانه", 30, "شیرین", "بنفش", 420)]:
    title = f"{name} حجم {fa(ml)} میلی‌لیتر"
    desc = (f"{name} با رایحهٔ {fam}، مناسب {gender}. ماندگاری بالا و پخش بوی ملایم در طول روز؛ حجم {fa(ml)} میلی‌لیتر. "
            f"محصول اورجینال برند {brand} با ضمانت اصالت.")
    add("perfume", "perfume", col, title, desc, price_k(pk), dict(brand=brand, gender=gender, volume=ml, fragrance_family=fam),
        ["عطر", "ادکلن", "ادوپرفیوم", brand, gender])
# --- makeup
for kind, name, brand, col, ptype, pk in [
    ("lipstick", "رژ لب جامد مات", "آرنوا", "قرمز", "رژ لب", 340), ("lipstick", "رژ لب مایع ماندگار", "ماهور", "صورتی", "رژ لب", 295),
    ("lipstick", "رژ لب مرطوب‌کننده براق", "نیلوفر", "نارنجی", "رژ لب", 270), ("jar", "کرم مرطوب‌کننده صورت", "رز", "سفید", "کرم مرطوب‌کننده", 380),
    ("jar", "کرم ضدآفتاب SPF50", "نیلوفر", "کرم", "ضدآفتاب", 450)]:
    title = f"{name} برند {brand}"
    desc = (f"{name} با فرمولی ملایم و مناسب انواع پوست؛ ماندگاری بالا و بدون خشکی. "
            f"بسته‌بندی بهداشتی و اصل از برند {brand}. رنگ {col}.")
    add("makeup", kind, col, title, desc, price_k(pk), dict(brand=brand, product_type=ptype),
        [ptype, "آرایشی", "مراقبت پوست", brand])

# ------------------------------------------------------------------ finishing: meta, stock, counters, images, reviews
def trim(s, n):
    if len(s) <= n: return s
    cut = s[: n - 1]
    return cut[: cut.rfind(" ")].rstrip(" ،.-") + "…" if " " in cut else cut + "…"

COMMENTS = {
    5: ["کیفیت عالی بود، دقیقاً مثل توضیحات و تصاویر.", "بسته‌بندی تمیز و ارسال سریع؛ از خرید راضی‌ام.", "برای قیمتش واقعاً ارزش خرید دارد.", "عالی! حتماً دوباره از همین فروشگاه خرید می‌کنم."],
    4: ["خوب و کاربردی است، فقط کمی ارسال طول کشید.", "کیفیت مناسب و قیمت منصفانه.", "راضی هستم؛ انتظار کمی بیشتر از رنگ داشتم."],
    3: ["معمولی است؛ در حد قیمتش.", "نه عالی نه بد، قابل‌قبول."],
    2: ["انتظار بیشتری داشتم، کیفیت متوسط بود."],
    1: ["مطابق انتظارم نبود."],
}
bg_neutral = [(245, 243, 238), (236, 240, 246), (243, 238, 244), (238, 244, 240)]
catkeys = {c["key"]: c for c in CATS}
out_products, reviews_out = [], []
for i, p in enumerate(PRODUCTS, start=1):
    pid = f"p{i:03d}"
    col = COLORS[p["color"]]
    bg1 = shade(col, 0.84) if sum(col) < 600 else (232, 234, 240)
    bg2 = shade(col, 0.58) if sum(col) < 600 else (210, 214, 224)
    r2 = random.Random(i)
    compose(p["kind"], col, bg1, bg2, r2, 0).save(os.path.join(IMG, f"{pid}-1.jpg"), quality=80, optimize=True)
    compose(p["kind"], col, bg_neutral[i % 4], shade(col, 0.72) if sum(col) < 600 else (222, 226, 234), r2, 1).save(os.path.join(IMG, f"{pid}-2.jpg"), quality=80, optimize=True)
    zero = rng.random() < 0.09
    stock = 0 if zero else rng.choice([3, 5, 8, 12, 20, 35, 48, 60, 90, 120])
    buys = int(rng.random() ** 2 * 260)
    views = buys * rng.randint(6, 18) + rng.randint(40, 900)
    meta_t = trim(f"خرید {p['title']}", 60 - len(" | زرین‌شاپ")) + " | زرین‌شاپ"
    meta_d = trim(f"{p['title']} با ضمانت اصالت کالا و ارسال سریع. قیمت و مشخصات کامل را در زرین‌شاپ ببینید.", 160)
    n_rev = rng.choice([0, 0, 1, 2, 3, 4, 5])
    for k in range(n_rev):
        rating = rng.choices([5, 4, 3, 2, 1], weights=[45, 32, 13, 6, 4])[0]
        reviews_out.append(dict(product=pid, reviewer=rng.randint(0, 9), rating=rating, comment=rng.choice(COMMENTS[rating]), verified=rng.random() < .4))
    out_products.append(dict(id=pid, category=p["cat"], title=p["title"], description=p["description"], price=p["price"], stock=stock,
                             tags=p["tags"], options=p["options"], metaTitle=meta_t, metaDescription=meta_d,
                             images=[f"{pid}-1.jpg", f"{pid}-2.jpg"], viewCount=views, purchaseCount=buys))

DISCOUNTS = [
    dict(code="WELCOME10", type="percentage", value=10, maxDiscount=300000, minOrderAmount=0, maxUses=1000, days=120),
    dict(code="SHOP50", type="fixed", value=50000, minOrderAmount=500000, maxUses=500, days=90),
    dict(code="BIG20", type="percentage", value=20, maxDiscount=1000000, minOrderAmount=2000000, maxUses=100, days=60),
]
catalog = dict(categories=CATS, options=OPTIONS, products=out_products, reviews=reviews_out, discounts=DISCOUNTS)
json.dump(catalog, open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- self-checks against the backend rules
keys = {c["key"] for c in CATS}
opts_by_cat = {}
for o in OPTIONS: opts_by_cat.setdefault(o["category"], {})[o["key"]] = o
def chain(k):
    r = []
    while k: r.append(k); k = catkeys_parent.get(k)
    return r
catkeys_parent = {c["key"]: c["parent"] for c in CATS}
seen_keys = {}
for o in OPTIONS:
    for anc in chain(o["category"])[1:]:
        assert o["key"] not in opts_by_cat.get(anc, {}), ("option key clashes with ancestor", o["key"], o["category"], anc)
bad = []
for p in out_products:
    assert 3 <= len(p["title"]) <= 100, (p["id"], len(p["title"]), p["title"])
    assert len(p["description"]) >= 10
    assert len(p["metaTitle"]) <= 60 and len(p["metaDescription"]) <= 160, (p["id"], len(p["metaTitle"]), len(p["metaDescription"]))
    defs = {}
    for c in chain(p["category"]): defs.update(opts_by_cat.get(c, {}))
    for k, v in p["options"].items():
        d = defs[k]
        if d["type"] == "select": assert v in d["values"], (p["id"], k, v)
        if d["type"] == "multiselect": assert all(x in d["values"] for x in v), (p["id"], k, v)
        if d["type"] == "number": assert d["min"] <= v <= d["max"], (p["id"], k, v)
    for k, d in defs.items():
        if d["required"]: assert k in p["options"], (p["id"], "missing required", k)
print("products", len(out_products), "reviews", len(reviews_out), "titles max", max(len(p["title"]) for p in out_products))
