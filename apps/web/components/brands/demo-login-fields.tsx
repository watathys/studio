import type { DemoLogin } from "@lore/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Why we ask, in the same words wherever we ask. */
export const WHY_A_LOGIN =
  "If customers sign in to use your product, we cannot see that part. A demo login shows us what they really do in there, so your brief, video ideas and how-to videos fit the real product.";

/** The three things a demo login is made of, and what happens to them. */
export function DemoLoginFields({ url = "" }: { url?: string }) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="demo-url">Address of your sign-in page</Label>
        <Input id="demo-url" name="demo-url" inputMode="url" required maxLength={500} defaultValue={url} placeholder="https://yoursite.com/login" aria-describedby="demo-url-note" />
        <p id="demo-url-note" className="text-sm text-ink-secondary">
          No page of its own? Give the page with the “Sign in” button.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="demo-user">Username or email</Label>
        <Input id="demo-user" name="demo-user" required maxLength={200} autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="demo-secret">Password</Label>
        <Input id="demo-secret" name="demo-secret" type="password" required maxLength={200} autoComplete="new-password" aria-describedby="demo-note" />
      </div>
      <p id="demo-note" className="text-sm text-ink-secondary">
        Use an account made for this, with made-up examples in it and no real customer data: anything in it can be seen in your videos. We only open pages and menus to read them. The password goes straight to
        Atonom, whose browser signs in for us. Lore Studio does not keep it.
      </p>
    </>
  );
}

export function demoLoginFrom(form: FormData): DemoLogin {
  const text = (name: string) => String(form.get(name) ?? "");
  return { login_url: text("demo-url"), username: text("demo-user"), password: text("demo-secret") };
}
