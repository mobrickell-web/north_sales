import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDebouncedValue } from "./use-debounced-value";

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // U-FN-02
  it("returns the initial value immediately and emits only the final rapid change", () => {
    const { result, rerender } = renderHook(
      ({ value, delay }: { value: string; delay: number }) =>
        useDebouncedValue(value, delay),
      { initialProps: { value: "first", delay: 350 } },
    );

    expect(result.current).toBe("first");

    rerender({ value: "second", delay: 350 });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: "third", delay: 350 });
    act(() => vi.advanceTimersByTime(200));

    expect(result.current).toBe("first");

    act(() => vi.advanceTimersByTime(150));

    expect(result.current).toBe("third");
  });

  // U-FN-02
  it("cancels the pending timer on unmount", () => {
    const { result, rerender, unmount } = renderHook(
      ({ value, delay }: { value: string; delay: number }) =>
        useDebouncedValue(value, delay),
      { initialProps: { value: "initial", delay: 350 } },
    );

    rerender({ value: "pending", delay: 350 });
    unmount();
    act(() => vi.advanceTimersByTime(1_000));

    expect(result.current).toBe("initial");
  });
});
