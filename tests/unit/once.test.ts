import { describe, expect, it, vi } from "vitest";

import { once } from "~/scripts/once";



describe("once", () => {
  it("loads a module the first time it is wanted, and hands the same one over after", async () => {
    const load = vi.fn(async () => ({ name: "drawer" }));
    const get = once(load);

    expect(load).not.toHaveBeenCalled();

    const [first, second] = await Promise.all([get(), get()]);

    expect(await get()).toBe(first);
    expect(second).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads it again after a failure", async () => {
    const load = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("loaded");
    const get = once(load);

    await expect(get()).rejects.toThrow("offline");
    expect(await get()).toBe("loaded");
    expect(await get()).toBe("loaded");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
