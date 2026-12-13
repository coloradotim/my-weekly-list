import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithoutStore } from "@/lib/supabase/server";

describe("Supabase server fetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("disables caching for authenticated reads after same-render writes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchMock);

    await fetchWithoutStore("https://example.supabase.co/rest/v1/weeks", {
      headers: { authorization: "Bearer token" },
      cache: "force-cache",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.supabase.co/rest/v1/weeks",
      expect.objectContaining({
        headers: { authorization: "Bearer token" },
        cache: "no-store",
      }),
    );
  });

  it("reads a newly created week instead of reusing the same-render missing result", async () => {
    let week: { id: string } | null = null;
    const memoizedReads = new Map<string, string>();
    // React memoizes GETs during a render even with cache: no-store.
    // An explicit signal opts out of that separate cache.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === "POST") {
          week = { id: "created-week" };
          return Response.json(week);
        }

        const body = (!init?.signal && memoizedReads.get(url)) || JSON.stringify(week);
        memoizedReads.set(url, body);
        return new Response(body);
      }),
    );
    const url = "https://example.supabase.co/rest/v1/weeks";

    expect(await (await fetchWithoutStore(url)).json()).toBeNull();
    await fetchWithoutStore(url, { method: "POST" });
    expect(await (await fetchWithoutStore(url)).json()).toEqual({
      id: "created-week",
    });
  });

  it("preserves caller cancellation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchMock);
    const { signal } = new AbortController();

    await fetchWithoutStore("https://example.supabase.co/rest/v1/weeks", { signal });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal }),
    );
  });
});
