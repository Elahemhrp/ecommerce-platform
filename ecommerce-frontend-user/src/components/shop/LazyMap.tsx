import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skel } from "./bits";

const MapPicker = lazy(() => import("./MapPicker"));

export function LazyMap(props: { lat: number; lng: number; onChange?: (lat: number, lng: number) => void; readOnly?: boolean; zoom?: number | undefined }) {
  return (
    <ClientOnly fallback={<Skel className="h-80 sm:h-[26rem]" />}>
      <Suspense fallback={<Skel className="h-80 sm:h-[26rem]" />}>
        <MapPicker {...props} />
      </Suspense>
    </ClientOnly>
  );
}
