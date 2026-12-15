// Domain types. MongoDB models use `_id` (24-hex); MySQL models use numeric `id`.

export interface GeoLocation {
  type?: "Point";
  coordinates?: [number, number]; // [longitude, latitude]
  city?: string;
  province?: string;
}

export interface User {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  role: "user" | "admin";
  isActive: boolean;
  avatar?: string | null;
  address?: string;
  postalCode?: string;
  location?: GeoLocation;
  createdAt: string;
  lastLogin?: string | null;
  /** Optional job title shown on the admin profile (e.g. "مدیر ارشد فروشگاه"). */
  displayTitle?: string;
}

export type UserRef = Pick<User, "_id" | "firstName" | "lastName" | "phoneNumber" | "email">;

export interface Category {
  _id: string;
  title: string;
  slug?: string;
  parent?: string | { _id: string; title: string } | null;
  description?: string;
  image?: string | null;
  order: number;
  isActive: boolean;
  metaTitle?: string;
  metaDescription?: string;
  childrenCount?: number;
  productCount?: number;
  children?: Category[];
  createdAt: string;
}

export type OptionType = "string" | "number" | "boolean" | "select" | "multiselect";

export interface CategoryOption {
  _id: string;
  title: string;
  key: string;
  type: OptionType;
  category: string | { _id: string; title: string };
  unit?: string;
  min?: number | null;
  max?: number | null;
  values?: string[];
  guide?: string;
  required: boolean;
  isFilterable: boolean;
  order: number;
  inherited?: boolean;
  createdAt: string;
}

export interface Product {
  _id: string;
  title: string;
  slug: string;
  previousSlugs?: string[];
  description: string;
  price: number;
  stock: number;
  categoryId: string | { _id: string; title: string; slug?: string };
  images: string[];
  tags: string[];
  options: Record<string, unknown>;
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  viewCount?: number;
  purchaseCount?: number;
  averageRating?: number;
  reviewCount?: number;
  createdAt: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: string;
  title: string;
  quantity: number;
  price: number;
}

export interface Payment {
  id: number;
  orderId: number;
  userId: string;
  amount: number;
  gateway: "zarinpal" | "idpay" | "nextpay";
  authority?: string | null;
  refId?: string | null;
  status: "pending" | "success" | "failed" | "refunded";
  paidAt?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  Order?: { id: number; status: string; finalAmount: number } | null;
  user?: UserRef | null;
}

export interface Order {
  id: number;
  userId: string;
  user?: (UserRef & { address?: string }) | null;
  totalAmount: number;
  discountCode?: string | null;
  discountAmount: number;
  shippingType: "normal" | "express";
  shippingCost: number;
  finalAmount: number;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  paymentStatus: "pending" | "success" | "failed" | "refunded";
  refId?: string | null;
  authority?: string | null;
  /** Who receives the parcel (can differ from the account owner). */
  recipientName?: string | null;
  recipientPhone?: string | null;
  /** Optional customer note for the courier. */
  deliveryNote?: string | null;
  deliveryProvince?: string;
  deliveryCity?: string;
  deliveryAddress?: string;
  deliveryPostalCode?: string;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  paidAt?: string | null;
  createdAt: string;
  items?: OrderItem[];
  payments?: Payment[];
}

export interface Discount {
  _id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  maxDiscount?: number | null;
  minOrderAmount: number;
  maxUses?: number | null;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
  userId?: UserRef | string | null;
  createdAt: string;
}

export interface Review {
  _id: string;
  productId: { _id: string; title: string; slug: string } | string | null;
  userId: UserRef | string | null;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface TicketMessage {
  id: number;
  ticketId: number;
  senderId: string;
  senderRole: "user" | "admin";
  text: string;
  isRead: boolean;
  createdAt: string;
}

export interface Ticket {
  id: number;
  userId: string;
  user?: UserRef | null;
  subject: string;
  category: "payment" | "order" | "product" | "technical" | "other";
  priority: "low" | "medium" | "high" | "critical";
  status: "open" | "pending" | "answered" | "closed";
  orderId?: number | null;
  closedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: TicketMessage[];
  messageCount?: number;
  unreadCount?: number;
}

export interface Interaction {
  _id: string;
  userId: string;
  productId: { _id: string; title: string; slug: string; price: number } | null;
  action: "view" | "click" | "add_to_cart" | "wishlist" | "purchase";
  weight: number;
  metadata?: { deviceType?: "mobile" | "tablet" | "desktop"; timeSpent?: number };
  createdAt: string;
}

export interface TopProduct {
  productId: string;
  score: number;
  interactionCount: number;
  details?: { title: string; slug?: string; price?: number; images?: string[] };
}

export interface BulkDeleteResult {
  requested: number;
  deleted: number;
  skipped: Array<{ id: string; title: string; reason: string }>;
}
