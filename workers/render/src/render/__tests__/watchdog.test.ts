import { describe, expect, it, vi } from "vitest";
import { Watchdog } from "../watchdog";

describe("Watchdog", () => {
  it("fires when no frame is rendered for the stall time", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const dog = new Watchdog({ stallMs: 1000, onStall });
    dog.start();
    vi.advanceTimersByTime(999);
    expect(onStall).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onStall).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("is kept alive by frames being rendered", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const dog = new Watchdog({ stallMs: 1000, onStall });
    dog.start();
    for (let n = 1; n <= 5; n++) {
      vi.advanceTimersByTime(900);
      dog.rendered(n);
    }
    expect(onStall).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1001);
    expect(onStall).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("only counts frames actually rendered: the same count again is not life", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const dog = new Watchdog({ stallMs: 1000, onStall });
    dog.start();
    dog.rendered(7);
    // The encoder keeps reporting progress with the same rendered count while Chrome is frozen.
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(300);
      dog.rendered(7);
    }
    expect(onStall).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("does not fire after stop", () => {
    vi.useFakeTimers();
    const onStall = vi.fn();
    const dog = new Watchdog({ stallMs: 1000, onStall });
    dog.start();
    dog.stop();
    vi.advanceTimersByTime(5000);
    expect(onStall).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
