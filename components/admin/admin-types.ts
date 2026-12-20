import type {
  GameItem,
  InstanBaseRates,
  OrderStatus,
  PaymentChannel,
  ReviewRecord,
  RobuxPackage,
  ServiceType,
  UsernameBaseRates,
} from '@/lib/types';

export type AdminTab =
  | 'orders'
  | 'reviews'
  | 'pricing'
  | 'items'
  | 'roblox'
  | 'gateways'
  | 'stock_accounts';

export interface AdminOrder {
  id: string;
  invoiceCode: string;
  createdAt: string;
  serviceType: ServiceType;
  status: OrderStatus;
  robloxUsername: string;
  robloxUserId: number | null;
  robloxDisplayName?: string | null;
  robloxAvatarUrl?: string | null;
  robuxAmount: number;
  gamepassPriceRequired?: number;
  gamepassUrl?: string;
  itemName?: string;
  gameName?: string;
  hasLoginPassword: boolean;
  backupCodeNote?: string;
  customerWhatsapp: string;
  subtotal: number;
  paymentFee: number;
  totalAmount: number;
  paymentGateway: 'midtrans' | 'tripay';
  paymentChannelName: string;
  paymentMode: 'live' | 'sandbox';
  dispatchLogs: Array<{
    id: string;
    timestamp: string;
    status: string;
    message: string;
  }>;
}

export interface AdminDashboardData {
  summary: {
    totalOrders: number;
    pendingOrders: number;
    processingOrders: number;
    completedOrders: number;
    revenuePaid: number;
  };
  settings: {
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
    packages: {
      robux_username: RobuxPackage[];
      robux_5hari: RobuxPackage[];
      robux_instan: RobuxPackage[];
    };
    gameItems: GameItem[];
    paymentChannels: PaymentChannel[];
    robloxAccount: {
      hasCookie: boolean;
      cookieSource: 'env' | 'panel' | 'none';
      lastCheckedAt: string | null;
      accountUsername: string | null;
      accountUserId: number | null;
      accountBalance: number | null;
      isPremium: boolean;
      autoDispatchOnPaid: boolean;
      maxAutoDispatchRobux: number;
      groupId: string;
    };
    robloxPool: Array<{
      id: string;
      label: string;
      groupId: string;
      enabled: boolean;
      hasCookie: boolean;
      accountUsername: string | null;
      accountUserId: number | null;
      accountBalance: number | null;
      isPremium: boolean;
      lastCheckedAt: string | null;
      lastUsedAt: string | null;
      lastError: string | null;
    }>;
    gateways: {
      midtransEnabled: boolean;
      midtransProduction: boolean;
      hasMidtransServerKey: boolean;
      midtransKeySource: 'panel' | 'env' | 'none';
      midtransClientKey: string;
      tripayEnabled: boolean;
      tripayProduction: boolean;
      hasTripayApiKey: boolean;
      tripayApiKeySource: 'panel' | 'env' | 'none';
      hasTripayPrivateKey: boolean;
      tripayPrivateKeySource: 'panel' | 'env' | 'none';
      tripayMerchantCode: string;
    };
  };
  orders: AdminOrder[];
  reviews: ReviewRecord[];
  manualReviews?: AdminManualReview[];
}

export interface AdminManualReviewAccount {
  id: number | null;
  source?: 'stock_accounts' | 'roblox_pool';
  poolId?: string;
  username: string;
  userId: number | null;
  robuxBalance: number;
  status: string;
  dailyRemaining: number;
  monthlyRemaining: number;
}

export interface AdminManualReview {
  invoiceCode: string;
  targetUsername: string;
  targetUserId: number | null;
  amountRobux: number;
  queuedAt: string | null;
  account: AdminManualReviewAccount | null;
}

export const SERVICE_NAMES: Record<ServiceType, string> = {
  robux_username: 'Via Username',
  robux_5hari: 'Pending 5 Hari',
  robux_instan: 'Via Login',
  item_game: 'Item Game',
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending_payment: {
    label: 'Menunggu Bayar',
    badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  },
  paid: {
    label: 'Dibayar',
    badgeClass: 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]',
  },
  processing: {
    label: 'Diproses',
    badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#003EE0]',
  },
  completed: {
    label: 'Selesai',
    badgeClass: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
  },
  failed: {
    label: 'Gagal',
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
  },
  cancelled: {
    label: 'Dibatalkan',
    badgeClass: 'border-[#DCE4F0] bg-[#F8FAFD] text-[#475569]',
  },
};

export const ADMIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
