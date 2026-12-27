import {
  Coins,
  Hammer,
  LayoutDashboard,
  Settings,
  Sparkles,
  Flame,
  PawPrint,
  Target,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

/** The working sections, in the order they appear in the sidebar. */
export const appNavigation: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Crafting", href: "/crafting-calculator", icon: Hammer },
  { title: "Refining", href: "/refining-calculator", icon: Flame },
  { title: "Animals", href: "/animal-production", icon: PawPrint },
  { title: "Focus Optimizer", href: "/focus-optimizer", icon: Target },
  { title: "Specializations", href: "/specializations", icon: Sparkles },
  { title: "Market Prices", href: "/market-prices", icon: Coins },
];

/** Shown below the working sections, apart from them. */
export const accountNavigation: NavItem[] = [{ title: "Settings", href: "/settings", icon: Settings }];

export const allNavigation: NavItem[] = [...appNavigation, ...accountNavigation];

export const isActivePath = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
