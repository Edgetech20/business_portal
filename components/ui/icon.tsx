import * as L from "lucide-react";

const ICONS = {
  dashboard: L.LayoutDashboard,
  truck: L.Truck,
  route: L.Route,
  pin: L.MapPin,
  brokerage: L.HandCoins,
  rate: L.Tags,
  bag: L.ShoppingCart,
  trading: L.ArrowLeftRight,
  people: L.Users,
  building: L.Building2,
  driver: L.IdCard,
  rupee: L.Wallet,
  expense: L.ReceiptText,
  ledger: L.BookOpen,
  report: L.ChartNoAxesCombined,
  arrow: L.ChevronLeft,
  menu: L.Menu,
  search: L.Search,
  bell: L.Bell,
  user: L.User,
  logout: L.LogOut,
  key: L.KeyRound,
  zoomIn: L.Plus,
  zoomOut: L.Minus,
  fit: L.Maximize,
  plus: L.Plus,
  edit: L.Pencil,
  close: L.X,
  sort: L.ArrowUpDown,
  download: L.Download,
  columns: L.Columns3,
  undo: L.Undo2,
  flag: L.Flag,
  view: L.Eye,
  delete: L.Trash2,
  product: L.Package,
  invoice: L.ReceiptIndianRupee,
  settings: L.Settings,
  message: L.MessageCircle,
  print: L.Printer,
  cancel: L.Ban,
  up: L.ArrowUp,
  down: L.ArrowDown,
  bold: L.Bold,
  italic: L.Italic,
  underline: L.Underline,
  bullets: L.List,
  numbers: L.ListOrdered,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const Shape = ICONS[name];
  return <Shape className={`size-4.5 shrink-0 ${className}`} strokeWidth={1.75} aria-hidden="true" />;
}
