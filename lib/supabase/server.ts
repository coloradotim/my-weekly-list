import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/env";

export async function createSupabaseServerClient() {
  const config = getSupabaseConfig();

  if (config.status === "missing") {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    global: {
      fetch: fetchWithoutStore,
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot set cookies; Route Handlers can.
        }
      },
    },
  });
}

export function fetchWithoutStore(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, {
    ...init,
    cache: "no-store",
    // no-store bypasses the Data Cache, but React can still memoize GETs in
    // one render. A signal ensures reads see writes made during that render.
    signal:
      init?.signal ??
      (input instanceof Request ? input.signal : new AbortController().signal),
  });
}
