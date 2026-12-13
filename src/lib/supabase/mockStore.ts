// In-memory Supabase-compatible store and query engine for environments
// where external Supabase credentials are not provisioned.
// All IDs are valid v4-formatted UUIDs to satisfy route UUID regex validators.

export const MOCK_SESSION_COOKIE = "mock-sb-session";
export const MOCK_MAINTENANCE_COOKIE = "mock-maintenance";

export interface MockAuthSessionPayload {
  user: {
    id: string;
    email: string;
    user_metadata: {
      full_name: string;
      phone?: string;
      avatar_url?: string;
    };
    app_metadata: {
      role: "user" | "admin";
    };
  };
  access_token: string;
}

type TableName =
  | "categories"
  | "products"
  | "product_variants"
  | "product_codes"
  | "promo_codes"
  | "option_groups"
  | "options"
  | "product_option_groups"
  | "option_combinations"
  | "users"
  | "orders"
  | "order_items"
  | "topup_requests"
  | "wallet_transactions"
  | "site_settings"
  | "digital_products"
  | "digital_keys"
  | "digital_download_assets"
  | "digital_deliveries"
  | "fulfillment_logs"
  | "email_delivery_logs";

interface MockDatabase {
  categories: any[];
  products: any[];
  product_variants: any[];
  product_codes: any[];
  promo_codes: any[];
  option_groups: any[];
  options: any[];
  product_option_groups: any[];
  option_combinations: any[];
  users: any[];
  orders: any[];
  order_items: any[];
  topup_requests: any[];
  wallet_transactions: any[];
  site_settings: any[];
  digital_products: any[];
  digital_keys: any[];
  digital_download_assets: any[];
  digital_deliveries: any[];
  fulfillment_logs: any[];
  email_delivery_logs: any[];
  passwords: Record<string, string>;
  storage: Record<string, Record<string, { dataUrl: string; contentType: string }>>;
}

const CAT_GAME_ID = "11111111-1111-4111-8111-111111111101";
const CAT_GIFT_ID = "11111111-1111-4111-8111-111111111102";
const CAT_OTT_ID = "11111111-1111-4111-8111-111111111103";
const CAT_VPN_ID = "11111111-1111-4111-8111-111111111104";
const CAT_SOFT_ID = "11111111-1111-4111-8111-111111111105";
const CAT_DIGI_GIFT_ID = "11111111-1111-4111-8111-111111111106";
const CAT_DIGI_DOWN_ID = "11111111-1111-4111-8111-111111111107";

const PROD_FF_ID = "22222222-2222-4222-8222-222222222201";
const PROD_PUBG_ID = "22222222-2222-4222-8222-222222222202";
const PROD_STEAM_ID = "22222222-2222-4222-8222-222222222203";
const PROD_NETFLIX_ID = "22222222-2222-4222-8222-222222222204";
const PROD_NORD_ID = "22222222-2222-4222-8222-222222222205";
const PROD_ML_ID = "22222222-2222-4222-8222-222222222206";
const PROD_CANVA_ID = "22222222-2222-4222-8222-222222222207";
const PROD_GP_ID = "22222222-2222-4222-8222-222222222208";
const PROD_PLAYSTATION_ID = "22222222-2222-4222-8222-222222222209";
const PROD_COURSE_ID = "22222222-2222-4222-8222-222222222210";
const PROD_EBOOK_ID = "22222222-2222-4222-8222-222222222211";

const VAR_FF_100 = "33333333-3333-4333-8333-333333333301";
const VAR_FF_520 = "33333333-3333-4333-8333-333333333302";
const VAR_PUBG_60 = "33333333-3333-4333-8333-333333333303";
const VAR_PUBG_660 = "33333333-3333-4333-8333-333333333304";
const VAR_STEAM_10 = "33333333-3333-4333-8333-333333333305";
const VAR_STEAM_25 = "33333333-3333-4333-8333-333333333306";
const VAR_NETFLIX_1M = "33333333-3333-4333-8333-333333333307";
const VAR_NORD_1Y = "33333333-3333-4333-8333-333333333308";
const VAR_ML_86 = "33333333-3333-4333-8333-333333333309";
const VAR_CANVA_1Y = "33333333-3333-4333-8333-333333333310";
const VAR_GP_10 = "33333333-3333-4333-8333-333333333311";
const VAR_PSN_10 = "33333333-3333-4333-8333-333333333312";
const VAR_COURSE_PRO = "33333333-3333-4333-8333-333333333313";
const VAR_EBOOK_STD = "33333333-3333-4333-8333-333333333314";

const USER_DEMO_ID = "44444444-4444-4444-8444-444444444401";
const USER_ADMIN_ID = "44444444-4444-4444-8444-444444444402";
const USER_DEMO2_ID = "44444444-4444-4444-8444-444444444403";

const ORDER_1_ID = "55555555-5555-4555-8555-555555555501";
const ORDER_2_ID = "55555555-5555-4555-8555-555555555502";

const OPT_GROUP_UID_ID = "66666666-6666-4666-8666-666666666601";
const OPT_GROUP_REGION_ID = "66666666-6666-4666-8666-666666666602";

const DP_STEAM_ID = "d1111111-1111-4111-8111-111111111101";
const DP_GP_ID = "d1111111-1111-4111-8111-111111111102";
const DP_PSN_ID = "d1111111-1111-4111-8111-111111111103";
const DP_COURSE_ID = "d1111111-1111-4111-8111-111111111104";
const DP_EBOOK_ID = "d1111111-1111-4111-8111-111111111105";

function createInitialDb(): MockDatabase {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 86400_000 * 3).toISOString();
  const yesterday = new Date(Date.now() - 86400_000).toISOString();

  return {
    categories: [
      {
        id: CAT_GAME_ID,
        name: "Game Top-ups",
        slug: "game-top-ups",
        description: "In-game currency and items for popular games",
        icon: "🎮",
        parent_id: null,
        sort_order: 1,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_GIFT_ID,
        name: "Gift Cards",
        slug: "gift-cards",
        description: "Digital gift cards for international platforms",
        icon: "🎁",
        parent_id: null,
        sort_order: 2,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_OTT_ID,
        name: "OTT Subscriptions",
        slug: "ott-subscriptions",
        description: "Streaming & entertainment subscriptions",
        icon: "🎬",
        parent_id: null,
        sort_order: 3,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_VPN_ID,
        name: "VPN Services",
        slug: "vpn-services",
        description: "Secure and fast VPN subscriptions",
        icon: "🛡️",
        parent_id: null,
        sort_order: 4,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_SOFT_ID,
        name: "Software & Tools",
        slug: "software-tools",
        description: "Premium software licenses and productivity tools",
        icon: "💻",
        parent_id: null,
        category_kind: "general",
        sort_order: 5,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_DIGI_GIFT_ID,
        name: "Digital Gift Cards & Keys",
        slug: "digital-gift-cards-keys",
        description: "PlayStation, Xbox, Google Play, Apple, Steam & software activation keys",
        icon: "🎫",
        parent_id: null,
        category_kind: "gift_card_key",
        sort_order: 6,
        is_active: true,
        created_at: earlier,
      },
      {
        id: CAT_DIGI_DOWN_ID,
        name: "Digital Software, Courses & Downloads",
        slug: "digital-software-courses-downloads",
        description: "Online courses, e-books, PDF guides, ZIP packs & digital software",
        icon: "📥",
        parent_id: null,
        category_kind: "software_download",
        sort_order: 7,
        is_active: true,
        created_at: earlier,
      },
    ],
    products: [
      {
        id: PROD_PUBG_ID,
        name: "PUBG Mobile UC",
        slug: "pubg-mobile-uc",
        description:
          "Get PUBG Mobile Unknown Cash (UC) instantly. Official redeemable codes & direct UID top-up available with 24/7 instant delivery.",
        category_id: CAT_GAME_ID,
        featured_image:
          "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Redeem directly at Midasbuy with your Player ID.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 145,
        max_price: 1390,
        created_at: now,
        updated_at: now,
      },
      {
        id: PROD_FF_ID,
        name: "Free Fire Diamonds",
        slug: "free-fire-diamonds",
        description:
          "Official Free Fire Diamonds for in-game bundles, Elite Pass, and weapon skins. Instant code delivery right to your dashboard and email.",
        category_id: CAT_GAME_ID,
        featured_image:
          "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Redeem at shop2game using your Free Fire UID.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 115,
        max_price: 550,
        created_at: yesterday,
        updated_at: yesterday,
      },
      {
        id: PROD_STEAM_ID,
        name: "Steam Wallet Gift Card (USD)",
        slug: "steam-wallet-gift-card",
        description:
          "Instant Steam Wallet USD code to fund your Steam account for PC games, DLCs, and community market items.",
        category_id: CAT_GIFT_ID,
        featured_image:
          "https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Open Steam -> Games -> Redeem a Steam Wallet Code.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 1420,
        max_price: 3500,
        created_at: yesterday,
        updated_at: yesterday,
      },
      {
        id: PROD_NETFLIX_ID,
        name: "Netflix 4K Ultra HD",
        slug: "netflix-4k-ultra-hd",
        description:
          "Private 4K UHD Netflix profile or full account subscription with Nepal support and instant credentials delivery.",
        category_id: CAT_OTT_ID,
        featured_image:
          "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Login details will be delivered instantly.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 450,
        max_price: 450,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: PROD_NORD_ID,
        name: "NordVPN Premium Subscription",
        slug: "nordvpn-premium",
        description:
          "High-speed encrypted VPN access across 60+ countries. Works on Windows, macOS, Android, iOS, and routers.",
        category_id: CAT_VPN_ID,
        featured_image:
          "https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: false,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Redeem activation key inside the NordVPN app.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 1200,
        max_price: 1200,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: PROD_ML_ID,
        name: "Mobile Legends Diamonds",
        slug: "mobile-legends-diamonds",
        description:
          "Instant Mobile Legends Bang Bang (MLBB) Diamonds for Starlight Pass, skins, and events.",
        category_id: CAT_GAME_ID,
        featured_image:
          "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Enter your User ID & Zone ID at checkout.",
        ppom_enabled: true,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 220,
        max_price: 220,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: PROD_CANVA_ID,
        name: "Canva Pro Education / Team",
        slug: "canva-pro",
        description:
          "Unlock all premium templates, Magic Studio AI tools, brand kits, and background remover on your personal email.",
        category_id: CAT_SOFT_ID,
        featured_image:
          "https://images.unsplash.com/photo-1626785774573-4b799315345d?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: false,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Invite link sent to your email.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 599,
        max_price: 599,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: PROD_GP_ID,
        name: "Google Play Gift Card (US)",
        slug: "google-play-gift-card-us",
        description:
          "Official US Google Play digital voucher code for Android apps, games, books, and in-app purchases.",
        category_id: CAT_DIGI_GIFT_ID,
        featured_image:
          "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Redeem in US Google Play Store account.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 1450,
        max_price: 1450,
        created_at: now,
        updated_at: now,
      },
      {
        id: PROD_PLAYSTATION_ID,
        name: "PlayStation Network Gift Card ($10 US)",
        slug: "playstation-gift-card-us-10",
        description:
          "Official PlayStation Store USD voucher code. Instant automated key delivery to your dashboard and email.",
        category_id: CAT_DIGI_GIFT_ID,
        featured_image:
          "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Open PlayStation Store -> Redeem Codes -> Enter your 12-digit voucher.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 1480,
        max_price: 1480,
        created_at: now,
        updated_at: now,
      },
      {
        id: PROD_COURSE_ID,
        name: "Full-Stack Next.js & Supabase Masterclass",
        slug: "fullstack-nextjs-supabase-course",
        description:
          "Complete video course + private Notion syllabus and project starter templates with lifetime access.",
        category_id: CAT_DIGI_DOWN_ID,
        featured_image:
          "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: true,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Click the course portal link in your order dashboard to enroll immediately.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 799,
        max_price: 799,
        created_at: now,
        updated_at: now,
      },
      {
        id: PROD_EBOOK_ID,
        name: "Creator UI Kit & Digital Launch Guide (PDF + Assets)",
        slug: "creator-ui-kit-pdf-guide",
        description:
          "Downloadable digital handbook PDF with templates and design checklists. Instant secure download after checkout.",
        category_id: CAT_DIGI_DOWN_ID,
        featured_image:
          "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&h=600&fit=crop",
        gallery_images: [],
        is_featured: false,
        is_active: true,
        has_variants: true,
        requires_manual_delivery: false,
        delivery_instructions: "Use the secure Download button in My Downloads or your Order Details page.",
        ppom_enabled: false,
        legacy_variants_enabled: true,
        auto_generate_combinations: false,
        min_price: 399,
        max_price: 399,
        created_at: now,
        updated_at: now,
      },
    ],
    product_variants: [
      {
        id: VAR_PUBG_60,
        product_id: PROD_PUBG_ID,
        variant_name: "60 UC",
        price: 145,
        original_price: 165,
        sku: "PUBG-60UC",
        stock_type: "codes",
        stock_quantity: 25,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_PUBG_660,
        product_id: PROD_PUBG_ID,
        variant_name: "660 UC",
        price: 1390,
        original_price: 1550,
        sku: "PUBG-660UC",
        stock_type: "codes",
        stock_quantity: 15,
        is_active: true,
        sort_order: 2,
        created_at: earlier,
      },
      {
        id: VAR_FF_100,
        product_id: PROD_FF_ID,
        variant_name: "100 Diamonds",
        price: 115,
        original_price: 130,
        sku: "FF-100D",
        stock_type: "codes",
        stock_quantity: 40,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_FF_520,
        product_id: PROD_FF_ID,
        variant_name: "520 Diamonds",
        price: 550,
        original_price: 620,
        sku: "FF-520D",
        stock_type: "codes",
        stock_quantity: 20,
        is_active: true,
        sort_order: 2,
        created_at: earlier,
      },
      {
        id: VAR_STEAM_10,
        product_id: PROD_STEAM_ID,
        variant_name: "$10 USD Gift Card",
        price: 1420,
        original_price: 1500,
        sku: "STEAM-10",
        stock_type: "codes",
        stock_quantity: 12,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_STEAM_25,
        product_id: PROD_STEAM_ID,
        variant_name: "$25 USD Gift Card",
        price: 3500,
        original_price: 3750,
        sku: "STEAM-25",
        stock_type: "codes",
        stock_quantity: 8,
        is_active: true,
        sort_order: 2,
        created_at: earlier,
      },
      {
        id: VAR_NETFLIX_1M,
        product_id: PROD_NETFLIX_ID,
        variant_name: "1 Month Private 4K Screen",
        price: 450,
        original_price: 550,
        sku: "NFLX-1M",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_NORD_1Y,
        product_id: PROD_NORD_ID,
        variant_name: "1 Year License (6 Devices)",
        price: 1200,
        original_price: 1800,
        sku: "NORD-1Y",
        stock_type: "codes",
        stock_quantity: 10,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_ML_86,
        product_id: PROD_ML_ID,
        variant_name: "86 Diamonds",
        price: 220,
        original_price: 250,
        sku: "ML-86D",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_CANVA_1Y,
        product_id: PROD_CANVA_ID,
        variant_name: "1 Year Pro Access",
        price: 599,
        original_price: 999,
        sku: "CANVA-1Y",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_GP_10,
        product_id: PROD_GP_ID,
        variant_name: "$10 US Play Code",
        price: 1450,
        original_price: 1550,
        sku: "GP-US-10",
        stock_type: "codes",
        stock_quantity: 14,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_PSN_10,
        product_id: PROD_PLAYSTATION_ID,
        variant_name: "$10 PSN Code",
        price: 1480,
        original_price: 1600,
        sku: "PSN-US-10",
        stock_type: "codes",
        stock_quantity: 5,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_COURSE_PRO,
        product_id: PROD_COURSE_ID,
        variant_name: "Lifetime Course Access",
        price: 799,
        original_price: 1499,
        sku: "COURSE-NEXT-PRO",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
      {
        id: VAR_EBOOK_STD,
        product_id: PROD_EBOOK_ID,
        variant_name: "PDF Handbook + Bundle",
        price: 399,
        original_price: 699,
        sku: "EBOOK-UI-PDF",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
      },
    ],
    product_codes: [
      {
        id: "77777777-7777-4777-8777-777777777701",
        variant_id: VAR_PUBG_60,
        combination_id: null,
        code: "PUBG-60UC-DEMO-9482",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777702",
        variant_id: VAR_PUBG_60,
        combination_id: null,
        code: "PUBG-60UC-DEMO-3175",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777703",
        variant_id: VAR_FF_100,
        combination_id: null,
        code: "FF100-DEMO-8812-ABCD",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777704",
        variant_id: VAR_STEAM_10,
        combination_id: null,
        code: "STEAM-X9J2K-L4M8P-Q7R1",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777705",
        variant_id: VAR_GP_10,
        combination_id: null,
        code: "GPLAY-US10-7741-Z9K2",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777706",
        variant_id: VAR_NORD_1Y,
        combination_id: null,
        code: "NORD-1YR-ACTV-5529",
        discount_amount: 0,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777707",
        variant_id: VAR_STEAM_10,
        combination_id: null,
        code: "GIFT100",
        discount_amount: 100,
        is_used: false,
        order_id: null,
        used_at: null,
        created_at: earlier,
      },
    ],
    promo_codes: [
      {
        id: "88888888-8888-4888-8888-888888888801",
        code: "WELCOME10",
        description: "10% off your order (min Rs. 100)",
        discount_type: "percentage",
        discount_value: 10,
        max_discount_amount: 300,
        min_order_amount: 100,
        usage_limit: 500,
        usage_count: 14,
        is_active: true,
        expires_at: null,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "88888888-8888-4888-8888-888888888802",
        code: "SAVE50",
        description: "Flat Rs. 50 off on orders above Rs. 200",
        discount_type: "fixed",
        discount_value: 50,
        max_discount_amount: null,
        min_order_amount: 200,
        usage_limit: 200,
        usage_count: 6,
        is_active: true,
        expires_at: null,
        created_at: earlier,
        updated_at: earlier,
      },
    ],
    option_groups: [
      {
        id: OPT_GROUP_UID_ID,
        name: "Player ID",
        description: "Enter your in-game Player ID",
        display_type: "text_input",
        is_required: true,
        is_global: true,
        is_active: true,
        sort_order: 1,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: OPT_GROUP_REGION_ID,
        name: "Server Region",
        description: "Select your game server region",
        display_type: "radio",
        is_required: true,
        is_global: true,
        is_active: true,
        sort_order: 2,
        created_at: earlier,
        updated_at: earlier,
      },
    ],
    options: [
      {
        id: "99999999-9999-4999-8999-999999999901",
        group_id: OPT_GROUP_REGION_ID,
        name: "Global / Asia",
        display_value: "Global",
        description: "Standard Asia/Global server",
        color_code: null,
        image_url: null,
        icon: null,
        price_modifier: 0,
        price_modifier_type: "fixed",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_default: true,
        is_active: true,
        validation_regex: null,
        sort_order: 1,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "99999999-9999-4999-8999-999999999902",
        group_id: OPT_GROUP_REGION_ID,
        name: "Indonesia / SG",
        display_value: "ID/SG",
        description: "Southeast Asia server",
        color_code: null,
        image_url: null,
        icon: null,
        price_modifier: 20,
        price_modifier_type: "fixed",
        stock_type: "unlimited",
        stock_quantity: 99,
        is_default: false,
        is_active: true,
        validation_regex: null,
        sort_order: 2,
        created_at: earlier,
        updated_at: earlier,
      },
    ],
    product_option_groups: [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01",
        product_id: PROD_ML_ID,
        group_id: OPT_GROUP_UID_ID,
        sort_order: 1,
        is_required: true,
        created_at: earlier,
      },
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
        product_id: PROD_ML_ID,
        group_id: OPT_GROUP_REGION_ID,
        sort_order: 2,
        is_required: true,
        created_at: earlier,
      },
    ],
    option_combinations: [],
    users: [
      {
        id: USER_DEMO_ID,
        email: "demo@techrajshop.com",
        username: "demo_buyer",
        full_name: "Demo Customer",
        avatar_url: null,
        phone: "+977 9800000001",
        wallet_balance: 5000,
        role: "user",
        referral_code: "TECHDEMO",
        referred_by: null,
        email_verified: true,
        created_at: earlier,
        updated_at: now,
      },
      {
        id: USER_ADMIN_ID,
        email: "admin@techrajshop.com",
        username: "techraj_admin",
        full_name: "TechRaj Admin",
        avatar_url: null,
        phone: "+977 9846908072",
        wallet_balance: 15000,
        role: "admin",
        referral_code: "TECHADMIN",
        referred_by: null,
        email_verified: true,
        created_at: earlier,
        updated_at: now,
      },
      {
        id: USER_DEMO2_ID,
        email: "buyer2@techrajshop.com",
        username: "second_buyer",
        full_name: "Second Customer",
        avatar_url: null,
        phone: "+977 9800000002",
        wallet_balance: 10000,
        role: "user",
        referral_code: "TECHDEMO2",
        referred_by: null,
        email_verified: true,
        created_at: earlier,
        updated_at: now,
      },
    ],
    orders: [
      {
        id: ORDER_1_ID,
        order_number: "TR-DEMO1001",
        user_id: USER_DEMO_ID,
        total_amount: 145,
        discount_amount: 0,
        final_amount: 145,
        promo_code: null,
        status: "completed",
        fulfillment_status: "fulfilled",
        fulfilled_at: yesterday,
        email_sent_at: yesterday,
        payment_method: "wallet",
        payment_status: "paid",
        payment_screenshot_url: null,
        delivery_type: "auto",
        delivery_details: {
          contactEmail: "demo@techrajshop.com",
          contactPhone: "+977 9800000001",
        },
        admin_notes: null,
        created_at: yesterday,
        updated_at: yesterday,
      },
      {
        id: ORDER_2_ID,
        order_number: "TR-DEMO1002",
        user_id: USER_DEMO_ID,
        total_amount: 450,
        discount_amount: 50,
        final_amount: 400,
        promo_code: "SAVE50",
        status: "pending",
        fulfillment_status: "pending",
        fulfilled_at: null,
        email_sent_at: null,
        payment_method: "esewa",
        payment_status: "pending",
        payment_screenshot_url: null,
        delivery_type: "manual",
        delivery_details: {
          contactEmail: "demo@techrajshop.com",
          contactPhone: "+977 9800000001",
          transaction_id: "ESW-992104",
        },
        admin_notes: null,
        created_at: now,
        updated_at: now,
      },
    ],
    order_items: [
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
        order_id: ORDER_1_ID,
        variant_id: VAR_PUBG_60,
        combination_id: null,
        quantity: 1,
        unit_price: 145,
        total_price: 145,
        delivered_code: "PUBG-60UC-DELV-4490",
        option_selections: null,
        status: "completed",
        created_at: yesterday,
        updated_at: yesterday,
      },
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02",
        order_id: ORDER_2_ID,
        variant_id: VAR_NETFLIX_1M,
        combination_id: null,
        quantity: 1,
        unit_price: 450,
        total_price: 450,
        delivered_code: null,
        option_selections: null,
        status: "pending",
        created_at: now,
        updated_at: now,
      },
    ],
    topup_requests: [
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        user_id: USER_DEMO_ID,
        amount: 1000,
        payment_method: "esewa",
        transaction_id: "ESW-551029",
        screenshot_url: null,
        status: "pending",
        admin_notes: null,
        created_at: yesterday,
        updated_at: yesterday,
      },
    ],
    wallet_transactions: [
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01",
        user_id: USER_DEMO_ID,
        amount: 5145,
        type: "credit",
        transaction_type: "topup",
        reference_id: null,
        description: "Initial Demo Wallet Credit",
        balance_after: 5145,
        status: "completed",
        created_at: earlier,
      },
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddd02",
        user_id: USER_DEMO_ID,
        amount: 145,
        type: "debit",
        transaction_type: "purchase",
        reference_id: ORDER_1_ID,
        description: "Order #TR-DEMO1001",
        balance_after: 5000,
        status: "completed",
        created_at: yesterday,
      },
    ],
    site_settings: [
      {
        key: "announcement",
        value: {
          active: false,
          text: "Welcome to TechRaj Digital Shop — Instant delivery 24/7!",
        },
        description: "Top announcement banner",
        updated_at: now,
      },
      {
        key: "maintenance",
        value: { active: false },
        description: "Site maintenance mode",
        updated_at: now,
      },
      {
        key: "payment_methods",
        value: {
          esewa: {
            enabled: true,
            account_id: "9846908072",
            account_name: "TechRaj Digital",
            qr_image_url: "",
          },
          khalti: {
            enabled: true,
            account_id: "9846908072",
            account_name: "TechRaj Digital",
            qr_image_url: "",
          },
          bank_transfer: {
            enabled: true,
            bank_name: "NIC Asia Bank",
            account_number: "0123456789012345",
            account_name: "TechRaj Digital Pvt. Ltd.",
            branch: "Kathmandu",
            qr_image_url: "",
          },
        },
        description: "Configured payment gateways",
        updated_at: now,
      },
      {
        key: "site_info",
        value: {
          site_name: "Techraj Digital Shop",
          support_email: "techraj687yt@gmail.com",
          whatsapp: "+9779846908072",
        },
        description: "General site info",
        updated_at: now,
      },
    ],
    digital_products: [
      {
        id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        category_type: "gift_card_key",
        delivery_mode: "key_inventory",
        auto_delivery_enabled: true,
        allow_partial_fulfillment: false,
        low_stock_threshold: 3,
        instructions: "Open Steam -> Games -> Redeem a Steam Wallet Code and enter your key.",
        created_at: earlier,
        updated_at: now,
      },
      {
        id: DP_GP_ID,
        product_id: PROD_GP_ID,
        category_type: "gift_card_key",
        delivery_mode: "key_inventory",
        auto_delivery_enabled: true,
        allow_partial_fulfillment: false,
        low_stock_threshold: 3,
        instructions: "Open Google Play Store -> Payments & subscriptions -> Redeem code.",
        created_at: earlier,
        updated_at: now,
      },
      {
        id: DP_PSN_ID,
        product_id: PROD_PLAYSTATION_ID,
        category_type: "gift_card_key",
        delivery_mode: "key_inventory",
        auto_delivery_enabled: true,
        allow_partial_fulfillment: false,
        low_stock_threshold: 3,
        instructions: "Open PlayStation Store -> Redeem Codes -> Enter your 12-digit voucher.",
        created_at: earlier,
        updated_at: now,
      },
      {
        id: DP_COURSE_ID,
        product_id: PROD_COURSE_ID,
        category_type: "software_download",
        delivery_mode: "external_link",
        auto_delivery_enabled: true,
        allow_partial_fulfillment: false,
        low_stock_threshold: 0,
        instructions: "Use the course access portal link below and sign in with your purchase email.",
        created_at: earlier,
        updated_at: now,
      },
      {
        id: DP_EBOOK_ID,
        product_id: PROD_EBOOK_ID,
        category_type: "software_download",
        delivery_mode: "file_download",
        auto_delivery_enabled: true,
        allow_partial_fulfillment: false,
        low_stock_threshold: 0,
        instructions: "Click Download File to save your PDF handbook & assets.",
        created_at: earlier,
        updated_at: now,
      },
    ],
    digital_keys: [
      {
        id: "e1111111-1111-4111-8111-111111111101",
        digital_product_id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        variant_id: VAR_STEAM_10,
        key_value: "STEAM10-ALPHA-1001-XK92",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111102",
        digital_product_id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        variant_id: VAR_STEAM_10,
        key_value: "STEAM10-BETA-1002-ZM47",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111103",
        digital_product_id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        variant_id: VAR_STEAM_10,
        key_value: "STEAM10-GAMMA-1003-QP18",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111104",
        digital_product_id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        variant_id: VAR_STEAM_10,
        key_value: "STEAM10-DELTA-1004-WN55",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111105",
        digital_product_id: DP_STEAM_ID,
        product_id: PROD_STEAM_ID,
        variant_id: VAR_STEAM_10,
        key_value: "STEAM10-EPSILON-1005-RT83",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111106",
        digital_product_id: DP_GP_ID,
        product_id: PROD_GP_ID,
        variant_id: VAR_GP_10,
        key_value: "GPLAY10-US-9921-ABCD",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111107",
        digital_product_id: DP_PSN_ID,
        product_id: PROD_PLAYSTATION_ID,
        variant_id: VAR_PSN_10,
        key_value: "PSN10-US-4412-9087",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "e1111111-1111-4111-8111-111111111108",
        digital_product_id: DP_PSN_ID,
        product_id: PROD_PLAYSTATION_ID,
        variant_id: VAR_PSN_10,
        key_value: "PSN10-US-5590-1234",
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
        notes: "Initial stock",
        created_at: earlier,
        updated_at: earlier,
      },
    ],
    digital_download_assets: [
      {
        id: "f1111111-1111-4111-8111-111111111101",
        digital_product_id: DP_COURSE_ID,
        product_id: PROD_COURSE_ID,
        variant_id: VAR_COURSE_PRO,
        asset_type: "external_url",
        title: "Course Portal & Video Modules",
        storage_bucket: null,
        storage_path: null,
        file_name: null,
        file_size: null,
        mime_type: null,
        external_url: "https://learn.techrajshop.com/courses/fullstack-nextjs-supabase",
        version: 1,
        is_active: true,
        created_at: earlier,
        updated_at: earlier,
      },
      {
        id: "f1111111-1111-4111-8111-111111111102",
        digital_product_id: DP_EBOOK_ID,
        product_id: PROD_EBOOK_ID,
        variant_id: VAR_EBOOK_STD,
        asset_type: "file",
        title: "Creator UI Kit & Digital Launch Guide.pdf",
        storage_bucket: "digital-downloads",
        storage_path: "downloads/creator-ui-kit-guide.pdf",
        file_name: "creator-ui-kit-guide.pdf",
        file_size: 462,
        mime_type: "application/pdf",
        external_url: null,
        version: 1,
        is_active: true,
        created_at: earlier,
        updated_at: earlier,
      },
    ],
    digital_deliveries: [],
    fulfillment_logs: [],
    email_delivery_logs: [],
    passwords: {
      "demo@techrajshop.com": "demo1234",
      "admin@techrajshop.com": "admin1234",
      "buyer2@techrajshop.com": "demo1234",
    },
    storage: {
      "digital-downloads": {
        "downloads/creator-ui-kit-guide.pdf": {
          dataUrl: `data:application/pdf;base64,${Buffer.from(
            "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer << /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF\n",
            "utf-8",
          ).toString("base64")}`,
          contentType: "application/pdf",
        },
      },
    },
  };
}

const g = globalThis as unknown as { __techrajMockDb?: MockDatabase };

export function getMockDb(): MockDatabase {
  if (!g.__techrajMockDb) {
    g.__techrajMockDb = createInitialDb();
  }
  return g.__techrajMockDb;
}

export function encodeMockSession(payload: MockAuthSessionPayload): string {
  const json = JSON.stringify(payload);
  if (typeof Buffer !== "undefined") {
    return Buffer.from(json, "utf-8").toString("base64url");
  }
  return btoa(unescape(encodeURIComponent(json)));
}

export function decodeMockSession(token?: string | null): MockAuthSessionPayload | null {
  if (!token) return null;
  try {
    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(token, "base64url").toString("utf-8")
        : decodeURIComponent(escape(atob(token)));
    const parsed = JSON.parse(json);
    if (parsed?.user?.id) return parsed as MockAuthSessionPayload;
    return null;
  } catch {
    return null;
  }
}

// ── Simple PostgREST select-parser & relation hydrator ──────────────────────

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of str) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function hydrateRow(
  table: TableName,
  row: Record<string, any>,
  selectExpr: string,
  db: MockDatabase,
): Record<string, any> {
  const clone: Record<string, any> = { ...row };
  const parts = splitTopLevelCommas(selectExpr || "*");

  for (const part of parts) {
    const parenIdx = part.indexOf("(");
    if (parenIdx === -1) continue;
    const closeIdx = part.lastIndexOf(")");
    if (closeIdx <= parenIdx) continue;

    const head = part.slice(0, parenIdx).trim();
    const inner = part.slice(parenIdx + 1, closeIdx).trim();
    const [aliasAndRel] = head.split("!");
    const colonParts = aliasAndRel.split(":");
    const alias = colonParts[0].trim();
    const targetName = (colonParts[1] || colonParts[0]).trim();

    if (table === "products") {
      if (targetName === "categories" || alias === "category") {
        const cat = db.categories.find((c) => c.id === row.category_id) ?? null;
        clone[alias] = cat ? hydrateRow("categories", cat, inner, db) : null;
      } else if (targetName === "product_variants" || alias === "variants") {
        if (inner === "count") {
          const count = db.product_variants.filter((v) => v.product_id === row.id).length;
          clone[alias] = [{ count }];
        } else {
          const vars = db.product_variants
            .filter((v) => v.product_id === row.id)
            .map((v) => hydrateRow("product_variants", v, inner, db));
          clone[alias] = vars;
        }
      } else if (targetName === "digital_products" || alias === "digital_product") {
        const dp = db.digital_products.find((d) => d.product_id === row.id) ?? null;
        clone[alias] = dp ? hydrateRow("digital_products", dp, inner, db) : null;
      }
    } else if (table === "categories") {
      if (targetName === "products" || alias === "products") {
        if (inner === "count") {
          const count = db.products.filter((p) => p.category_id === row.id).length;
          clone[alias] = [{ count }];
        } else {
          clone[alias] = db.products
            .filter((p) => p.category_id === row.id)
            .map((p) => hydrateRow("products", p, inner, db));
        }
      }
    } else if (table === "product_variants") {
      if (targetName === "products" || alias === "product") {
        const prod = db.products.find((p) => p.id === row.product_id) ?? null;
        clone[alias] = prod ? hydrateRow("products", prod, inner, db) : null;
      }
    } else if (table === "orders") {
      if (targetName === "users" || alias === "user") {
        const usr = db.users.find((u) => u.id === row.user_id) ?? null;
        clone[alias] = usr ? hydrateRow("users", usr, inner, db) : null;
      } else if (targetName === "order_items" || alias === "order_items") {
        clone[alias] = db.order_items
          .filter((oi) => oi.order_id === row.id)
          .map((oi) => hydrateRow("order_items", oi, inner, db));
      } else if (targetName === "digital_deliveries" || alias === "digital_deliveries") {
        clone[alias] = db.digital_deliveries
          .filter((dd) => dd.order_id === row.id)
          .map((dd) => hydrateRow("digital_deliveries", dd, inner, db));
      }
    } else if (table === "order_items") {
      if (targetName === "product_variants" || alias === "variant") {
        const v = db.product_variants.find((pv) => pv.id === row.variant_id) ?? null;
        clone[alias] = v ? hydrateRow("product_variants", v, inner, db) : null;
      } else if (targetName === "digital_deliveries" || alias === "digital_deliveries") {
        clone[alias] = db.digital_deliveries
          .filter((dd) => dd.order_item_id === row.id)
          .map((dd) => hydrateRow("digital_deliveries", dd, inner, db));
      }
    } else if (table === "topup_requests") {
      if (targetName === "users" || alias === "user") {
        const usr = db.users.find((u) => u.id === row.user_id) ?? null;
        clone[alias] = usr ? hydrateRow("users", usr, inner, db) : null;
      }
    } else if (table === "option_groups") {
      if (targetName === "options" || alias === "options") {
        clone[alias] = db.options
          .filter((o) => o.group_id === row.id)
          .map((o) => hydrateRow("options", o, inner, db));
      }
    } else if (table === "product_option_groups") {
      if (targetName === "option_groups" || alias === "option_group") {
        const og = db.option_groups.find((g) => g.id === row.group_id) ?? null;
        clone[alias] = og ? hydrateRow("option_groups", og, inner, db) : null;
      }
    } else if (table === "digital_products") {
      if (targetName === "products" || alias === "product") {
        const prod = db.products.find((p) => p.id === row.product_id) ?? null;
        clone[alias] = prod ? hydrateRow("products", prod, inner, db) : null;
      }
    } else if (table === "digital_keys") {
      if (targetName === "products" || alias === "product") {
        const prod = db.products.find((p) => p.id === row.product_id) ?? null;
        clone[alias] = prod ? hydrateRow("products", prod, inner, db) : null;
      } else if (targetName === "product_variants" || alias === "variant") {
        const v = db.product_variants.find((pv) => pv.id === row.variant_id) ?? null;
        clone[alias] = v ? hydrateRow("product_variants", v, inner, db) : null;
      } else if (targetName === "users" || alias === "customer") {
        const usr = db.users.find((u) => u.id === row.customer_id) ?? null;
        clone[alias] = usr ? hydrateRow("users", usr, inner, db) : null;
      } else if (targetName === "orders" || alias === "order") {
        const ord = db.orders.find((o) => o.id === row.order_id) ?? null;
        clone[alias] = ord ? hydrateRow("orders", ord, inner, db) : null;
      }
    } else if (table === "digital_download_assets") {
      if (targetName === "products" || alias === "product") {
        const prod = db.products.find((p) => p.id === row.product_id) ?? null;
        clone[alias] = prod ? hydrateRow("products", prod, inner, db) : null;
      } else if (targetName === "product_variants" || alias === "variant") {
        const v = db.product_variants.find((pv) => pv.id === row.variant_id) ?? null;
        clone[alias] = v ? hydrateRow("product_variants", v, inner, db) : null;
      }
    } else if (table === "digital_deliveries") {
      if (targetName === "products" || alias === "product") {
        const prod = db.products.find((p) => p.id === row.product_id) ?? null;
        clone[alias] = prod ? hydrateRow("products", prod, inner, db) : null;
      } else if (targetName === "product_variants" || alias === "variant") {
        const v = db.product_variants.find((pv) => pv.id === row.variant_id) ?? null;
        clone[alias] = v ? hydrateRow("product_variants", v, inner, db) : null;
      } else if (targetName === "orders" || alias === "order") {
        const ord = db.orders.find((o) => o.id === row.order_id) ?? null;
        clone[alias] = ord ? hydrateRow("orders", ord, inner, db) : null;
      } else if (targetName === "users" || alias === "customer") {
        const usr = db.users.find((u) => u.id === row.customer_id) ?? null;
        clone[alias] = usr ? hydrateRow("users", usr, inner, db) : null;
      }
    } else if (table === "fulfillment_logs" || table === "email_delivery_logs") {
      if (targetName === "orders" || alias === "order") {
        const ord = db.orders.find((o) => o.id === row.order_id) ?? null;
        clone[alias] = ord ? hydrateRow("orders", ord, inner, db) : null;
      } else if (targetName === "users" || alias === "customer") {
        const usr = db.users.find((u) => u.id === row.customer_id) ?? null;
        clone[alias] = usr ? hydrateRow("users", usr, inner, db) : null;
      }
    }
  }

  return clone;
}

type FilterFn = (row: Record<string, any>) => boolean;

function matchIlike(val: any, pattern: string): boolean {
  if (val == null) return false;
  const hay = String(val).toLowerCase();
  const escaped = pattern
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/%/g, ".*")
    .replace(/_/g, ".");
  return new RegExp(`^${escaped}$`).test(hay);
}

function resolveField(row: Record<string, any>, col: string, db: MockDatabase, table: TableName): any {
  if (!col.includes(".")) return row[col];
  const [rel, field] = col.split(".");
  if (table === "products" && (rel === "variants" || rel === "product_variants")) {
    return db.product_variants
      .filter((v) => v.product_id === row.id)
      .map((v) => v[field]);
  }
  return row[col];
}

class MockQueryBuilder {
  private db: MockDatabase;
  private table: TableName;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectExpr = "*";
  private countExact = false;
  private headOnly = false;
  private filters: FilterFn[] = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private limitVal: number | null = null;
  private rangeVal: [number, number] | null = null;
  private expectSingle: "single" | "maybeSingle" | null = null;
  private payload: any = null;
  private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private returnSelect = false;

  constructor(db: MockDatabase, table: TableName) {
    this.db = db;
    this.table = table;
  }

  select(expr = "*", opts?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    this.selectExpr = expr;
    if (opts?.count === "exact") this.countExact = true;
    if (opts?.head) this.headOnly = true;
    if (this.mode !== "select") {
      this.returnSelect = true;
    }
    return this;
  }

  insert(rows: any) {
    this.mode = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(patch: Record<string, any>) {
    this.mode = "update";
    this.payload = patch;
    return this;
  }

  upsert(rows: any, opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.mode = "upsert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.upsertOpts = opts ?? {};
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push((r) => {
      const v = resolveField(r, col, this.db, this.table);
      return Array.isArray(v) ? v.includes(val) : v === val;
    });
    return this;
  }

  neq(col: string, val: any) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }

  in(col: string, vals: any[]) {
    const set = new Set(vals);
    this.filters.push((r) => set.has(r[col]));
    return this;
  }

  ilike(col: string, pattern: string) {
    this.filters.push((r) => matchIlike(r[col], pattern));
    return this;
  }

  gte(col: string, val: any) {
    this.filters.push((r) => {
      const v = resolveField(r, col, this.db, this.table);
      if (Array.isArray(v)) return v.some((item) => item >= val);
      return v != null && v >= val;
    });
    return this;
  }

  lte(col: string, val: any) {
    this.filters.push((r) => {
      const v = resolveField(r, col, this.db, this.table);
      if (Array.isArray(v)) return v.some((item) => item <= val);
      return v != null && v <= val;
    });
    return this;
  }

  gt(col: string, val: any) {
    this.filters.push((r) => r[col] != null && r[col] > val);
    return this;
  }

  lt(col: string, val: any) {
    this.filters.push((r) => r[col] != null && r[col] < val);
    return this;
  }

  is(col: string, val: any) {
    this.filters.push((r) => r[col] === val);
    return this;
  }

  or(expr: string) {
    const clauses = expr.split(",").map((c) => c.trim()).filter(Boolean);
    this.filters.push((r) =>
      clauses.some((clause) => {
        const firstDot = clause.indexOf(".");
        if (firstDot === -1) return false;
        const col = clause.slice(0, firstDot);
        const rest = clause.slice(firstDot + 1);
        const secondDot = rest.indexOf(".");
        if (secondDot === -1) return false;
        const op = rest.slice(0, secondDot);
        const val = rest.slice(secondDot + 1);
        if (op === "ilike") return matchIlike(r[col], val);
        if (op === "eq") return String(r[col]) === val;
        return false;
      }),
    );
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  range(from: number, to: number) {
    this.rangeVal = [from, to];
    return this;
  }

  single() {
    this.expectSingle = "single";
    return this;
  }

  maybeSingle() {
    this.expectSingle = "maybeSingle";
    return this;
  }

  private getRows(): any[] {
    return (this.db[this.table] as any[]) ?? [];
  }

  private applyFilters(rows: any[]): any[] {
    if (this.filters.length === 0) return rows;
    return rows.filter((r) => this.filters.every((fn) => fn(r)));
  }

  private finalize(rows: any[], totalCount?: number): { data: any; error: any; count?: number | null } {
    const hydrated = this.headOnly
      ? []
      : rows.map((r) => hydrateRow(this.table, r, this.selectExpr, this.db));

    if (this.expectSingle === "single") {
      if (hydrated.length === 0) {
        return {
          data: null,
          error: { code: "PGRST116", message: "The result contains 0 rows" },
          count: totalCount ?? 0,
        };
      }
      return { data: hydrated[0], error: null, count: totalCount ?? hydrated.length };
    }

    if (this.expectSingle === "maybeSingle") {
      return {
        data: hydrated[0] ?? null,
        error: null,
        count: totalCount ?? hydrated.length,
      };
    }

    return {
      data: this.headOnly ? null : hydrated,
      error: null,
      count: this.countExact ? (totalCount ?? hydrated.length) : null,
    };
  }

  async execute(): Promise<{ data: any; error: any; count?: number | null }> {
    const tableRows = this.getRows();
    const now = new Date().toISOString();

    if (this.mode === "select") {
      let matched = this.applyFilters(tableRows);
      const total = matched.length;

      if (this.orders.length > 0) {
        matched = [...matched].sort((a, b) => {
          for (const { col, ascending } of this.orders) {
            const av = a[col];
            const bv = b[col];
            if (av === bv) continue;
            if (av == null) return ascending ? 1 : -1;
            if (bv == null) return ascending ? -1 : 1;
            const cmp = av < bv ? -1 : 1;
            return ascending ? cmp : -cmp;
          }
          return 0;
        });
      }

      if (this.rangeVal) {
        const [from, to] = this.rangeVal;
        matched = matched.slice(from, to + 1);
      } else if (this.limitVal != null) {
        matched = matched.slice(0, this.limitVal);
      }

      return this.finalize(matched, total);
    }

    if (this.mode === "insert") {
      const inserted: any[] = [];
      for (const raw of this.payload) {
        const row = {
          ...(this.table !== "site_settings" && !raw.id ? { id: crypto.randomUUID() } : {}),
          created_at: raw.created_at ?? now,
          updated_at: raw.updated_at ?? now,
          is_active: raw.is_active ?? true,
          ...(this.table === "product_codes" ? { is_used: raw.is_used ?? false } : {}),
          ...(this.table === "promo_codes" ? { usage_count: raw.usage_count ?? 0 } : {}),
          ...raw,
        };
        tableRows.push(row);
        inserted.push(row);
      }
      if (!this.returnSelect) return { data: null, error: null };
      return this.finalize(inserted, inserted.length);
    }

    if (this.mode === "upsert") {
      const conflictKey =
        this.upsertOpts.onConflict ?? (this.table === "site_settings" ? "key" : "id");
      const out: any[] = [];
      for (const raw of this.payload) {
        const idx = tableRows.findIndex((r) => r[conflictKey] === raw[conflictKey]);
        if (idx >= 0) {
          if (!this.upsertOpts.ignoreDuplicates) {
            tableRows[idx] = { ...tableRows[idx], ...raw, updated_at: now };
          }
          out.push(tableRows[idx]);
        } else {
          const row = {
            ...(this.table !== "site_settings" && !raw.id ? { id: crypto.randomUUID() } : {}),
            created_at: raw.created_at ?? now,
            updated_at: raw.updated_at ?? now,
            ...raw,
          };
          tableRows.push(row);
          out.push(row);
        }
      }
      if (!this.returnSelect) return { data: null, error: null };
      return this.finalize(out, out.length);
    }

    if (this.mode === "update") {
      const updated: any[] = [];
      for (let i = 0; i < tableRows.length; i++) {
        if (this.filters.every((fn) => fn(tableRows[i]))) {
          tableRows[i] = { ...tableRows[i], ...this.payload, updated_at: now };
          updated.push(tableRows[i]);
        }
      }
      if (!this.returnSelect) return { data: null, error: null };
      return this.finalize(updated, updated.length);
    }

    if (this.mode === "delete") {
      const kept: any[] = [];
      const removed: any[] = [];
      for (const row of tableRows) {
        if (this.filters.every((fn) => fn(row))) {
          removed.push(row);
        } else {
          kept.push(row);
        }
      }
      (this.db[this.table] as any[]) = kept;
      if (!this.returnSelect) return { data: null, error: null };
      return this.finalize(removed, removed.length);
    }

    return { data: null, error: null };
  }

  then<TResult1 = { data: any; error: any; count?: number | null }, TResult2 = never>(
    onfulfilled?:
      | ((value: { data: any; error: any; count?: number | null }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export function executeMockRpc(fnName: string, args: Record<string, any> = {}) {
  const db = getMockDb();

  if (fnName === "claim_product_codes_atomic") {
    const { p_variant_id, p_quantity, p_order_id } = args;
    const available = db.product_codes.filter(
      (c) => c.variant_id === p_variant_id && !c.is_used,
    );
    if (available.length < (p_quantity || 1)) {
      return { data: [], error: null };
    }
    const claimed: string[] = [];
    const now = new Date().toISOString();
    for (let i = 0; i < p_quantity; i++) {
      available[i].is_used = true;
      available[i].order_id = p_order_id;
      available[i].used_at = now;
      claimed.push(available[i].code);
    }
    return { data: claimed, error: null };
  }

  if (fnName === "claim_digital_keys_atomic") {
    const {
      p_product_id,
      p_variant_id,
      p_quantity,
      p_order_id,
      p_order_item_id,
      p_customer_id,
    } = args;
    const qty = Number(p_quantity || 0);
    if (!Number.isInteger(qty) || qty < 1) {
      return { data: null, error: { message: "INVALID_QUANTITY" } };
    }
    const variantMatches = db.digital_keys.filter(
      (dk) =>
        dk.product_id === p_product_id &&
        dk.status === "available" &&
        p_variant_id &&
        dk.variant_id === p_variant_id,
    );
    const productWideMatches = db.digital_keys.filter(
      (dk) =>
        dk.product_id === p_product_id &&
        dk.status === "available" &&
        !dk.variant_id,
    );
    const available = [...variantMatches, ...productWideMatches];
    if (available.length < qty) {
      return { data: null, error: { message: "INSUFFICIENT_DIGITAL_KEYS" } };
    }
    const now = new Date().toISOString();
    const claimed: { id: string; key_value: string }[] = [];
    for (let i = 0; i < qty; i++) {
      const k = available[i];
      k.status = "sold";
      k.sold_at = now;
      k.reserved_at = k.reserved_at || now;
      k.order_id = p_order_id;
      k.order_item_id = p_order_item_id;
      k.customer_id = p_customer_id;
      k.updated_at = now;
      claimed.push({ id: k.id, key_value: k.key_value });
    }
    return { data: claimed, error: null };
  }

  if (fnName === "claim_order_fulfillment_lock") {
    const { p_order_id } = args;
    const order = db.orders.find((o) => o.id === p_order_id);
    if (!order) return { data: false, error: null };
    const currentStatus = order.fulfillment_status || "pending";
    if (!["pending", "failed", "partial"].includes(currentStatus)) {
      return { data: false, error: null };
    }
    order.fulfillment_status = "processing";
    order.updated_at = new Date().toISOString();
    return { data: true, error: null };
  }

  if (fnName === "deduct_wallet_balance") {
    const { user_id, amount } = args;
    const user = db.users.find((u) => u.id === user_id);
    if (!user) return { data: null, error: { message: "User not found" } };
    const current = Number(user.wallet_balance || 0);
    if (current < Number(amount)) {
      return { data: null, error: { message: "Insufficient wallet balance" } };
    }
    user.wallet_balance = current - Number(amount);
    user.updated_at = new Date().toISOString();
    return { data: user.wallet_balance, error: null };
  }

  if (fnName === "increment_wallet") {
    const { p_user_id, p_amount } = args;
    const user = db.users.find((u) => u.id === p_user_id);
    if (!user) return { data: null, error: { message: "User not found" } };
    user.wallet_balance = Number(user.wallet_balance || 0) + Number(p_amount);
    user.updated_at = new Date().toISOString();
    return { data: user.wallet_balance, error: null };
  }

  if (fnName === "increment_promo_usage") {
    const { promo_id } = args;
    const promo = db.promo_codes.find((p) => p.id === promo_id);
    if (promo) promo.usage_count = (promo.usage_count || 0) + 1;
    return { data: null, error: null };
  }

  if (fnName === "decrement_promo_usage") {
    const { promo_id } = args;
    const promo = db.promo_codes.find((p) => p.id === promo_id);
    if (promo) promo.usage_count = Math.max(0, (promo.usage_count || 0) - 1);
    return { data: null, error: null };
  }

  return { data: null, error: { message: `Unknown mock RPC: ${fnName}` } };
}

export function createMockServerSupabase(session: MockAuthSessionPayload | null) {
  const db = getMockDb();

  return {
    from(table: TableName) {
      return new MockQueryBuilder(db, table);
    },
    async rpc(fnName: string, args: Record<string, any> = {}) {
      return executeMockRpc(fnName, args);
    },
    auth: {
      async getUser(jwt?: string) {
        let resolvedUser = session?.user ?? null;
        if (!resolvedUser && jwt && jwt.startsWith("mock-token-")) {
          const tokenUserId = jwt.slice("mock-token-".length);
          const tokenUser = db.users.find((u) => u.id === tokenUserId);
          if (tokenUser) {
            resolvedUser = {
              id: tokenUser.id,
              email: tokenUser.email,
              user_metadata: {
                full_name: tokenUser.full_name,
                phone: tokenUser.phone,
              },
              app_metadata: { role: tokenUser.role || "user" },
            };
          }
        }
        if (!resolvedUser) {
          return { data: { user: null }, error: null };
        }
        const liveUser = db.users.find((u) => u.id === resolvedUser.id);
        return {
          data: {
            user: liveUser
              ? {
                  ...resolvedUser,
                  email: liveUser.email,
                  user_metadata: {
                    ...resolvedUser.user_metadata,
                    full_name: liveUser.full_name,
                    phone: liveUser.phone,
                  },
                  app_metadata: { role: liveUser.role || "user" },
                }
              : resolvedUser,
          },
          error: null,
        };
      },
      async getSession() {
        return {
          data: {
            session: session
              ? {
                  access_token: session.access_token,
                  user: session.user,
                }
              : null,
          },
          error: null,
        };
      },
      async exchangeCodeForSession(_code: string) {
        const demo = db.users[0];
        const newSession: MockAuthSessionPayload = {
          user: {
            id: demo.id,
            email: demo.email,
            user_metadata: { full_name: demo.full_name, phone: demo.phone },
            app_metadata: { role: demo.role || "user" },
          },
          access_token: "mock-access-token",
        };
        return { data: { session: newSession, user: newSession.user }, error: null };
      },
      admin: {
        async updateUserById(id: string, attrs: { app_metadata?: { role?: string } }) {
          const user = db.users.find((u) => u.id === id);
          if (!user) return { data: null, error: { message: "User not found" } };
          if (attrs?.app_metadata?.role) {
            user.role = attrs.app_metadata.role;
          }
          return { data: { user }, error: null };
        },
      },
    },
    storage: {
      from(bucket: string) {
        return {
          async upload(path: string, fileBuffer: ArrayBuffer, opts?: { contentType?: string }) {
            if (!db.storage[bucket]) db.storage[bucket] = {};
            const base64 = Buffer.from(fileBuffer).toString("base64");
            const contentType = opts?.contentType || "application/octet-stream";
            db.storage[bucket][path] = {
              dataUrl: `data:${contentType};base64,${base64}`,
              contentType,
            };
            return { data: { path }, error: null };
          },
          getPublicUrl(path: string) {
            const stored = db.storage[bucket]?.[path];
            return {
              data: {
                publicUrl:
                  stored?.dataUrl ||
                  `https://mock.supabase.local/storage/v1/object/public/${bucket}/${path}`,
              },
            };
          },
          async download(path: string) {
            const stored = db.storage[bucket]?.[path];
            if (!stored) {
              return { data: null, error: { message: "File not found in mock storage" } };
            }
            const commaIdx = stored.dataUrl.indexOf(",");
            const base64 = commaIdx >= 0 ? stored.dataUrl.slice(commaIdx + 1) : "";
            const buffer = Buffer.from(base64, "base64");
            return {
              data: new Blob([buffer], { type: stored.contentType }),
              error: null,
            };
          },
          async createSignedUrl(path: string, expiresInSeconds: number) {
            const stored = db.storage[bucket]?.[path];
            if (!stored) {
              return { data: null, error: { message: "File not found in mock storage" } };
            }
            return {
              data: {
                signedUrl: `https://mock.supabase.local/storage/v1/object/sign/${bucket}/${path}?expires=${expiresInSeconds}`,
              },
              error: null,
            };
          },
        };
      },
    },
    channel(_name: string) {
      const ch = {
        on: () => ch,
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel(_ch: any) {},
  };
}

export interface SerializedFilter {
  op: "eq" | "neq" | "in" | "ilike" | "gte" | "lte" | "gt" | "lt" | "is" | "or";
  col?: string;
  val?: any;
  expr?: string;
}

export interface SerializedQuerySpec {
  table: TableName;
  mode: "select" | "insert" | "update" | "upsert" | "delete";
  selectExpr?: string;
  selectOpts?: { count?: "exact" | "planned" | "estimated"; head?: boolean };
  payload?: any;
  upsertOpts?: { onConflict?: string; ignoreDuplicates?: boolean };
  filters?: SerializedFilter[];
  orders?: Array<{ col: string; ascending: boolean }>;
  limitVal?: number | null;
  rangeVal?: [number, number] | null;
  expectSingle?: "single" | "maybeSingle" | null;
  returnSelect?: boolean;
}

export async function executeSerializedMockQuery(spec: SerializedQuerySpec) {
  const db = getMockDb();
  const qb = new MockQueryBuilder(db, spec.table);

  if (spec.mode === "insert") qb.insert(spec.payload);
  else if (spec.mode === "update") qb.update(spec.payload);
  else if (spec.mode === "upsert") qb.upsert(spec.payload, spec.upsertOpts);
  else if (spec.mode === "delete") qb.delete();

  if (spec.mode === "select" || spec.returnSelect) {
    qb.select(spec.selectExpr || "*", spec.selectOpts);
  }

  for (const f of spec.filters ?? []) {
    if (f.op === "eq" && f.col) qb.eq(f.col, f.val);
    else if (f.op === "neq" && f.col) qb.neq(f.col, f.val);
    else if (f.op === "in" && f.col) qb.in(f.col, f.val);
    else if (f.op === "ilike" && f.col) qb.ilike(f.col, f.val);
    else if (f.op === "gte" && f.col) qb.gte(f.col, f.val);
    else if (f.op === "lte" && f.col) qb.lte(f.col, f.val);
    else if (f.op === "gt" && f.col) qb.gt(f.col, f.val);
    else if (f.op === "lt" && f.col) qb.lt(f.col, f.val);
    else if (f.op === "is" && f.col) qb.is(f.col, f.val);
    else if (f.op === "or" && f.expr) qb.or(f.expr);
  }

  for (const o of spec.orders ?? []) {
    qb.order(o.col, { ascending: o.ascending });
  }

  if (spec.rangeVal) qb.range(spec.rangeVal[0], spec.rangeVal[1]);
  else if (spec.limitVal != null) qb.limit(spec.limitVal);

  if (spec.expectSingle === "single") qb.single();
  else if (spec.expectSingle === "maybeSingle") qb.maybeSingle();

  return qb.execute();
}

