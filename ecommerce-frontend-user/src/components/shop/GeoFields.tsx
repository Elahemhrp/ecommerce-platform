import { FieldLabel, invalidCls, selectCls } from "./bits";
import { PROVINCE_NAMES, citiesOf, findProvince, withCurrent } from "@/lib/iran-geo";
import { cn } from "@/lib/utils";

/**
 * Province → city pair. Pick a province first, then the city list of that province appears.
 * Renders two grid cells, so put it inside a two-column grid. Everything is frontend-only data.
 */
export function ProvinceCitySelects({
  province, city, onChange, errors, required = true, idPrefix = "geo", className,
}: {
  province: string; city: string;
  onChange: (next: { province: string; city: string }) => void;
  errors?: { province?: string; city?: string };
  required?: boolean; idPrefix?: string; className?: string;
}) {
  const star = required ? " *" : "";
  const officialProvince = findProvince(province)?.name ?? province;
  const provinces = withCurrent(PROVINCE_NAMES, province);
  const cities = withCurrent(citiesOf(province), city);
  const field = cn(selectCls, "w-full", className);

  return (
    <>
      <FieldLabel label={`استان${star}`} error={errors?.province}>
        <select
          id={`${idPrefix}-province`} autoComplete="off" value={officialProvince} aria-invalid={!!errors?.province}
          className={cn(field, invalidCls(errors?.province))}
          onChange={(e) => onChange({ province: e.target.value, city: "" })}
        >
          <option value="">انتخاب استان</option>
          {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </FieldLabel>
      <FieldLabel label={`شهر${star}`} error={errors?.city}>
        <select
          id={`${idPrefix}-city`} autoComplete="off" value={city} disabled={!province} aria-invalid={!!errors?.city}
          className={cn(field, invalidCls(errors?.city), "disabled:cursor-not-allowed disabled:opacity-60")}
          onChange={(e) => onChange({ province, city: e.target.value })}
        >
          <option value="">{province ? "انتخاب شهر" : "ابتدا استان را انتخاب کنید"}</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </FieldLabel>
    </>
  );
}
