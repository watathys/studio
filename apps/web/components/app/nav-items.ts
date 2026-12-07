import { BookOpen, FolderKanban, Megaphone, Palette, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/app/projects", label: "Projects", icon: FolderKanban },
  { href: "/app/brands", label: "Brands", icon: Megaphone },
  { href: "/app/styles", label: "Styles", icon: Palette },
  { href: "/app/playbook", label: "Playbook", icon: BookOpen },
  { href: "/app/settings", label: "Settings", icon: Settings },
];
