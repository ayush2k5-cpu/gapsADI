import { renderHook, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useServerWaking } from "./server";
import { generateScreenplay } from "./api";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("server wake-up and rate limit", () => {
    it("reports waking only after 5 s without a response, and clears once it answers", async () => {
        vi.useFakeTimers();
        let answer: (value: unknown) => void = () => {};
        vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => (answer = resolve))));

        const { result } = renderHook(() => useServerWaking());
        act(() => vi.advanceTimersByTime(4999));
        expect(result.current).toBe(false);
        act(() => vi.advanceTimersByTime(1));
        expect(result.current).toBe(true);
        await act(async () => answer({}));
        expect(result.current).toBe(false);
    });

    it("turns HTTP 429 into a plain message", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 429, ok: false }));
        await expect(
            generateScreenplay({ story_idea: "A story", genre: "Drama", language: "English", tone: 50 })
        ).rejects.toThrow("Too many requests");
    });
});
