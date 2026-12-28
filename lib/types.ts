export type ServiceType =
  | 'robux_username'
  | 'robux_5hari'
  | 'robux_instan'
  | 'item_game';

export type PaymentGateway = 'tripay' | 'qris_direct';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface RobuxPackage {
  id: string;
  robux: number;
  price: number;
  category?: 'standard' | 'bundling';
  enabled: boolean;
}

export interface GameCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  subtitle?: string;
  badge?: string;
  sortOrder: number;
  active: boolean;
  createdAt: string;
}

export interface ItemGameRateConfig {
  ratePerRobux: number;
  regionalRatePerRobux: number;
  pricingMode: 'global' | 'regional';
}

export interface GameItem {
  id: string;
  game: string;
  name: string;
  description: string;
  robuxValue: number;
  price: number;
  deliveryMethod: 'gift_ingame' | 'private_server' | 'trade';
  inStock: boolean;
  imageUrl?: string | null;
  soldCountOffset?: number;
  soldCount?: number;
  rating?: number;
}

export interface UsernameBaseRates {
  rate25: number;
  rate50: number;
  rate100: number;
  rate500: number;
}

export interface InstanBaseRates {
  rate80: number;
  rate500: number;
}

export interface PaymentChannel {
  code: string;
  name: string;
  group: 'QRIS & E-Wallet' | 'Virtual Account' | 'Gerai Retail';
  gateway: PaymentGateway;
  feeFlat: number;
  feePercent: number;
  feeMin: number;
  minAmount: number;
  enabled: boolean;
}

export interface RobloxAccountConfig {
  encryptedCookie: string | null;
  lastCheckedAt: string | null;
  accountUsername: string | null;
  accountUserId: number | null;
  accountBalance: number | null;
  isPremium: boolean;
  autoDispatchOnPaid: boolean;
  maxAutoDispatchRobux: number;
  groupId: string;
}

export interface RobloxStockAccount {
  id: string;
  username: string;
  userId: number | null;
  avatarUrl: string | null;
  balance: number;
  enabled: boolean;
  lastUpdatedAt: string | null;
}

/** @deprecated gunakan RobloxStockAccount */
export interface RobloxPoolAccount {
  id: string;
  label: string;
  encryptedCookie: string;
  groupId: string;
  enabled: boolean;
  accountUsername: string | null;
  accountUserId: number | null;
  accountBalance: number | null;
  isPremium: boolean;
  lastCheckedAt: string | null;
  lastUsedAt: string | null;
  lastError: string | null;
}

export interface GatewaySettings {
  tripayEnabled: boolean;
  tripayProduction: boolean;
  encryptedTripayApiKey: string | null;
  encryptedTripayPrivateKey: string | null;
  tripayMerchantCode: string | null;
}

export type RateDisplayMode =
  | 'auto'
  | 'robux_username_25'
  | 'robux_username_100'
  | 'robux_5hari'
  | 'robux_instan_80'
  | 'robux_instan_500'
  | 'custom';

export interface PromoCode {
  id: string;
  code: string;
  description?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount: number;
  maxUsage?: number | null;
  usedCount: number;
  applicableServices: ServiceType[];
  expiresAt?: string | null;
  active: boolean;
  createdAt: string;
}

export interface ClosedDateRange {
  id: string;
  startAt: string; // ISO string (UTC)
  endAt: string;   // ISO string (UTC)
  reason?: string;
}

export interface OperatingSchedule {
  enabled: boolean;
  dailyEnabled: boolean;
  openTime: string;   // "HH:MM" in Asia/Jakarta (WIB)
  closeTime: string;  // "HH:MM" in Asia/Jakarta (WIB)
  activeDays: number[]; // 0=Min, 1=Sen, 2=Sel, 3=Rab, 4=Kam, 5=Jum, 6=Sab
  closedDateRanges: ClosedDateRange[];
  applyToServices: ServiceType[];
  closedMessage: string;
}

export interface QrisProfile {
  id: string;
  label: string;
  staticQrisString: string;
  merchantName: string;
  merchantCity: string;
  acquirerName: string;
  acquirerCode: string;
  nmid: string;
  recommendedPackages: string[];
  createdAt: string;
}

export interface DirectQrisConfig {
  enabled: boolean;
  staticQrisString: string;
  merchantName: string;
  merchantCity: string;
  acquirerName?: string;
  acquirerCode?: string;
  nmid?: string;
  channelName: string;
  useUniqueCode: boolean;
  profiles?: QrisProfile[];
  activeProfileId?: string | null;
}

export interface AndroidListenerConfig {
  enabled: boolean;
  encryptedApiKey: string | null;
  encryptedWebhookSecret: string | null;
  monitoredPackages: string[];
  lastPingAt: string | null;
  lastWebhookAt: string | null;
  processedEventIds: string[];
}

export interface StoreSettings {
  storeName: string;
  domain: string;
  announcement: string;
  whatsappUrl: string;
  whatsappAdminLogin: string;
  whatsappAdminGamepass: string;
  operatingHours: string;
  serviceAvailability: Record<ServiceType, boolean>;
  usernameRates: UsernameBaseRates;
  gamepassRatePer100: number;
  instanRates: InstanBaseRates;
  rateDisplayMode?: RateDisplayMode;
  rateDisplayCustomText?: string;
  packages: {
    robux_username: RobuxPackage[];
    robux_5hari: RobuxPackage[];
    robux_instan: RobuxPackage[];
  };
  gameItems: GameItem[];
  gameCategories?: GameCategory[];
  itemGameRate?: ItemGameRateConfig;
  operatingSchedule?: OperatingSchedule;
  directQris?: DirectQrisConfig;
  androidListener?: AndroidListenerConfig;
  paymentChannels: PaymentChannel[];
  robloxAccount: RobloxAccountConfig;
  robloxPool: RobloxPoolAccount[];
  robuxStockAccounts: RobloxStockAccount[];
  promoCodes?: PromoCode[];
  gateways: GatewaySettings;
  adminPasswordHash: string | null;
  adminPasswordSalt: string | null;
}

export interface DispatchLogEntry {
  id: string;
  timestamp: string;
  status: 'success' | 'failed' | 'queued' | 'skipped';
  message: string;
  providerResponse?: string;
}

export interface OrderCartItem {
  itemId: string;
  game: string;
  name: string;
  robuxValue: number;
  unitPrice: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  invoiceCode: string;
  createdAt: string;
  updatedAt: string;
  serviceType: ServiceType;
  status: OrderStatus;
  robloxUsername: string;
  robloxUserId: number | null;
  robloxDisplayName: string | null;
  robloxAvatarUrl: string | null;
  robuxAmount: number;
  gamepassPriceRequired?: number;
  gamepassUrl?: string;
  itemId?: string;
  itemName?: string;
  gameName?: string;
  cartItems?: OrderCartItem[];
  encryptedLoginPassword?: string | null;
  backupCodeNote?: string;
  ageConfirmation?: '18_plus' | 'under_18_parents_email';
  twoFactorConfirmed?: boolean;
  customerWhatsapp: string;
  customerEmail?: string;
  subtotal: number;
  uniqueCode?: number;
  promoCode?: string;
  discountAmount?: number;
  paymentFee: number;
  totalAmount: number;
  paymentGateway: PaymentGateway;
  paymentChannelCode: string;
  paymentChannelName: string;
  paymentReference: string;
  paymentUrl: string | null;
  paymentQrUrl: string | null;
  paymentQrString: string | null;
  paymentPayCode: string | null;
  paymentInstruction: string;
  paymentMode: 'live' | 'sandbox';
  paidAt: string | null;
  completedAt: string | null;
  dispatchLogs: DispatchLogEntry[];
}

export interface PublicRecentOrder {
  id: string;
  maskedUsername: string;
  avatarUrl: string | null;
  serviceType: ServiceType;
  robuxAmount: number;
  itemName?: string;
  gameName?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  orderId: string;
  invoiceCode: string;
  robloxUsername: string;
  robloxDisplayName: string | null;
  robloxAvatarUrl: string | null;
  serviceType: ServiceType;
  robuxAmount: number;
  itemName?: string;
  gameName?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface PublicReview {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string | null;
  robloxAvatarUrl: string | null;
  serviceType: ServiceType;
  robuxAmount: number;
  itemName?: string;
  gameName?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReviewSummary {
  totalReviews: number;
  averageRating: number;
}

export interface PublicStorefrontData {
  storeName: string;
  domain: string;
  announcement: string;
  whatsappUrl: string;
  whatsappAdminLogin: string;
  whatsappAdminGamepass: string;
  operatingHours: string;
  serviceAvailability: Record<ServiceType, boolean>;
  usernameRates: UsernameBaseRates;
  gamepassRatePer100: number;
  instanRates: InstanBaseRates;
  rateDisplayMode?: RateDisplayMode;
  rateDisplayCustomText?: string;
  packages: {
    robux_username: RobuxPackage[];
    robux_5hari: RobuxPackage[];
    robux_instan: RobuxPackage[];
  };
  gameItems: GameItem[];
  gameCategories?: GameCategory[];
  itemGameRate?: ItemGameRateConfig;
  operatingSchedule?: OperatingSchedule;
  paymentChannels: PaymentChannel[];
  robloxLiveStock: number | null;
  orderSummary: {
    completedOrders: number;
    processingOrders: number;
    totalRobuxDelivered: number;
  };
  recentOrders: PublicRecentOrder[];
  reviews: PublicReview[];
  reviewSummary: ReviewSummary;
}
