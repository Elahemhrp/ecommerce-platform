const { normalizeFa } = require("./search.normalize");

// فیلدهای قابل جست‌وجو؛ ترتیب = اهمیت (عنوان مهم‌تر از توضیحات).
const SEARCHABLE = ["searchTitle", "searchTags", "searchCategory", "searchOptions", "searchDescription"];
const FILTERABLE = ["categoryIds", "categoryTitle", "inStock", "price"];
const SORTABLE = ["price", "createdAt", "popularity"];

// کلمات بی‌اثر: «کیف و کوله‌پشتی» با «و» محصول بی‌ربط پیدا نکند.
const STOP_WORDS = ["و", "در", "به", "از", "که", "را", "با", "برای", "این", "آن", "یک", "یا", "هم", "تا", "بر"];

// گروه‌های هم‌معنی. کاربر هر کدام را بنویسد، بقیه هم پیدا می‌شوند.
const SYNONYM_GROUPS = [
  ["گوشی", "موبایل", "تلفن همراه", "گوشی هوشمند", "smartphone"],
  ["لپ تاپ", "لپتاپ", "نوت بوک", "نوتبوک", "laptop"],
  ["هدفون", "هندزفری", "هدست", "ایربادز", "headphone"],
  ["ساعت هوشمند", "اسمارت واچ", "مچ بند", "smartwatch"],
  ["کتانی", "کفش ورزشی", "اسنیکر", "کفش اسپرت"],
  ["کوله", "کوله پشتی", "کولهپشتی"],
  ["ادکلن", "عطر", "ادوپرفیوم", "ادو پرفیوم"],
  ["لیوان", "ماگ", "فنجان"],
  ["اباژور", "چراغ مطالعه", "چراغ رومیزی"],
  ["تیشرت", "تی شرت"],
  ["هودی", "سویشرت", "سوییشرت"],
  ["رژ", "رژلب", "رژ لب"],
  ["شلوار", "پانتالون"],
  ["پیراهن", "لباس"],
];

function buildSynonyms(groups = SYNONYM_GROUPS) {
  const map = {};
  for (const group of groups) {
    const terms = [...new Set(group.map(normalizeFa).filter(Boolean))];
    for (const t of terms) {
      map[t] = [...new Set([...(map[t] ?? []), ...terms.filter((x) => x !== t)])];
    }
  }
  return map;
}

const buildSettings = () => ({
  searchableAttributes: SEARCHABLE,
  filterableAttributes: FILTERABLE,
  sortableAttributes: SORTABLE,
  rankingRules: ["words", "typo", "proximity", "attribute", "sort", "exactness", "popularity:desc"],
  stopWords: STOP_WORDS.map(normalizeFa),
  synonyms: buildSynonyms(),
  typoTolerance: { enabled: true, minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 } },
  pagination: { maxTotalHits: 1000 },
});

module.exports = { SEARCHABLE, FILTERABLE, SORTABLE, STOP_WORDS, SYNONYM_GROUPS, buildSynonyms, buildSettings };
