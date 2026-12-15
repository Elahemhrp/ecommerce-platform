import type { ReactNode } from "react";

export function InfoPage({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="hero-surface mb-6 rounded-3xl px-6 py-10">
        <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
        {sub && <p className="mt-2 text-sm opacity-80">{sub}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
