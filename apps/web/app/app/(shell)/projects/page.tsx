import { redirect } from "next/navigation";

/** Left over from the creator app. The app is now organised around one business; send old links there. */
export default function Retired() {
  redirect("/app");
}
