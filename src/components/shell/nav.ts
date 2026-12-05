import type { Resource } from "@/lib/rbac";

export interface NavItem {
  key: string; // message key under "nav"
  href: string;
  resource: Resource;
  icon: string; // lucide icon name, resolved in the client sidebar
  /** Roadmap phase that delivers the screen; omitted when built. */
  phase?: number;
}

export interface NavGroup {
  key: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    key: "dashboard",
    items: [
      { key: "dashboard", href: "/dashboard", resource: "dashboard", icon: "LayoutDashboard" },
      { key: "training", href: "/training", resource: "training.course", icon: "GraduationCap" },
      { key: "miniature", href: "/miniature", resource: "dashboard", icon: "Store" },
    ],
  },
  {
    key: "crm",
    items: [
      { key: "customers", href: "/customers", resource: "customer", icon: "Users" },
      { key: "vehicles", href: "/vehicles", resource: "vehicle", icon: "Car" },
    ],
  },
  {
    key: "sales",
    items: [
      { key: "pipeline", href: "/sales/pipeline", resource: "sales.lead", icon: "KanbanSquare" },
      { key: "orders", href: "/sales/orders", resource: "sales.order", icon: "ClipboardCheck" },
      { key: "vnStock", href: "/sales/vn-stock", resource: "sales.vn_stock", icon: "Factory" },
      { key: "oemPortal", href: "/sales/oem-portal", resource: "sales.vn_stock", icon: "Globe" },
      { key: "voStock", href: "/sales/vo-stock", resource: "sales.vo_stock", icon: "CarFront" },
      { key: "policeRegister", href: "/sales/police-register", resource: "sales.vo_stock", icon: "ScrollText" },
      { key: "catalogue", href: "/sales/catalogue", resource: "sales.catalogue", icon: "BookOpen" },
    ],
  },
  {
    key: "workshop",
    items: [
      { key: "planner", href: "/workshop/planner", resource: "workshop.appointment", icon: "CalendarDays" },
      { key: "repairOrders", href: "/workshop/repair-orders", resource: "workshop.repair_order", icon: "Wrench" },
      { key: "clocking", href: "/workshop/clocking", resource: "workshop.clocking", icon: "Timer" },
      { key: "productivity", href: "/workshop/productivity", resource: "workshop.clocking", icon: "Gauge" },
      { key: "warranty", href: "/workshop/warranty", resource: "workshop.warranty", icon: "ShieldCheck" },
      { key: "labourCatalogue", href: "/workshop/labour-operations", resource: "workshop.labour_catalogue", icon: "ListChecks" },
    ],
  },
  {
    key: "parts",
    items: [
      { key: "partsCatalogue", href: "/parts/catalogue", resource: "parts.part", icon: "Package" },
      { key: "stock", href: "/parts/stock", resource: "parts.stock", icon: "Boxes" },
      { key: "purchasing", href: "/parts/purchasing", resource: "parts.purchase_order", icon: "Truck" },
      { key: "counter", href: "/parts/counter", resource: "parts.counter_sale", icon: "ShoppingCart" },
      { key: "inventory", href: "/parts/inventory", resource: "parts.inventory", icon: "ClipboardList" },
    ],
  },
  {
    key: "accounting",
    items: [
      { key: "invoices", href: "/accounting/invoices", resource: "accounting.invoice", icon: "Receipt" },
      { key: "payments", href: "/accounting/payments", resource: "accounting.payment", icon: "Banknote" },
      { key: "entries", href: "/accounting/entries", resource: "accounting.entry", icon: "BookText" },
      { key: "ledgers", href: "/accounting/ledgers", resource: "accounting.report", icon: "BookUser" },
      { key: "trialBalance", href: "/accounting/trial-balance", resource: "accounting.report", icon: "Scale" },
      { key: "chart", href: "/accounting/chart", resource: "accounting.chart", icon: "ListTree" },
      { key: "periods", href: "/accounting/periods", resource: "accounting.period", icon: "Lock" },
      { key: "reports", href: "/accounting/reports", resource: "accounting.report", icon: "BarChart3" },
    ],
  },
  {
    key: "admin",
    items: [
      { key: "users", href: "/admin/users", resource: "admin.user", icon: "UserCog" },
      { key: "roles", href: "/admin/roles", resource: "admin.role", icon: "KeyRound" },
      { key: "settings", href: "/admin/settings", resource: "admin.settings", icon: "Settings" },
      { key: "audit", href: "/admin/audit", resource: "admin.audit", icon: "History" },
      { key: "simulation", href: "/admin/simulation", resource: "admin.simulation", icon: "FlaskConical" },
    ],
  },
];

export function findNavItem(pathname: string): { group: NavGroup; item: NavItem } | null {
  for (const group of NAV) {
    for (const item of group.items) if (item.href === pathname) return { group, item };
  }
  return null;
}
