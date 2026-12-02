"use client";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

// Server actions redirect with ?toast=… (success) or ?error=… (failure): show it once, then clean the URL.
export function ToastFromUrl() {
  const params = useSearchParams();
  useEffect(() => {
    const ok = params.get("toast");
    const err = params.get("error");
    if (!ok && !err) return;
    if (ok) toast.success(ok, { id: ok });
    if (err) toast.error(err, { id: err });
    const rest = new URLSearchParams(params);
    rest.delete("toast");
    rest.delete("error");
    const qs = rest.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
  }, [params]);
  return null;
}
