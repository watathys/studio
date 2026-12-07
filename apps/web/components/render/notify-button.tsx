"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type State = "unsupported" | "off" | "on" | "blocked" | "working";

/** VAPID public keys are base64url; the browser wants bytes. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** "Tell me when the draft is ready": asks the browser for permission and saves a push subscription. */
export function NotifyButton({ publicKey }: { publicKey: string | undefined }) {
  const [state, setState] = useState<State>("off");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    void navigator.serviceWorker.getRegistration("/sw.js").then(async (reg) => setState((await reg?.pushManager.getSubscription()) ? "on" : "off"));
  }, [publicKey]);

  if (!publicKey || state === "unsupported") return null;

  const turnOn = async () => {
    setError(null);
    setState("working");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error("save failed");
      setState("on");
    } catch {
      setError("Could not turn notifications on.");
      setState("off");
    }
  };

  const turnOff = async () => {
    setState("working");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
    } finally {
      setState("off");
    }
  };

  return (
    <div className="flex items-center gap-3">
      {state === "on" ? (
        <Button variant="ghost" size="sm" onClick={turnOff}>
          <BellOff aria-hidden /> Stop notifying this browser
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={turnOn} disabled={state === "working" || state === "blocked"}>
          <Bell aria-hidden /> {state === "blocked" ? "Notifications are blocked in this browser" : "Tell me when it is ready"}
        </Button>
      )}
      {error && (
        <span role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
