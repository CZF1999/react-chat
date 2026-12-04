import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ChatApiError,
  chatFetch,
  setChatAuthHandlers,
} from "./chatFetch";

const memoryStore = new Map<string, string>();

describe("chatFetch", () => {
  beforeEach(() => {
    memoryStore.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => memoryStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memoryStore.set(k, v);
      },
      removeItem: (k: string) => {
        memoryStore.delete(k);
      },
      clear: () => memoryStore.clear(),
    });
    memoryStore.set("token", "user-a-token");
    setChatAuthHandlers({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    memoryStore.clear();
  });

  it("自动带 Authorization", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("{}", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await chatFetch("/sessions");

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("user-a-token");
  });

  it("401 触发 onUnauthorized 并抛 ChatApiError", async () => {
    const onUnauthorized = vi.fn();
    setChatAuthHandlers({ onUnauthorized });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 401 })),
    );

    await expect(chatFetch("/sessions")).rejects.toBeInstanceOf(ChatApiError);
    expect(onUnauthorized).toHaveBeenCalled();
    expect(memoryStore.get("token")).toBeUndefined();
  });

  it("429 带 retryAfter", async () => {
    const onRateLimited = vi.fn();
    setChatAuthHandlers({ onRateLimited });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "太快了", retryAfter: 12 }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "12" },
        }),
      ),
    );

    try {
      await chatFetch("/chat", { method: "POST", body: "{}" });
      expect.fail("should throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ChatApiError);
      expect((err as ChatApiError).status).toBe(429);
      expect((err as ChatApiError).retryAfter).toBe(12);
      expect(onRateLimited).toHaveBeenCalledWith(12, "太快了");
    }
  });
});
