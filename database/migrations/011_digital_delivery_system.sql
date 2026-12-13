-- ============================================================================
-- Migration 011: Digital Products, Gift Cards, Unique Key Inventory & Auto-Delivery
-- ============================================================================
-- Safe, standalone & idempotent: can be run directly in Supabase SQL Editor on
-- BOTH an existing TechRaj database (with migrations 001..010 already applied)
-- AND a brand-new empty Supabase project.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 0. BOOTSTRAP CORE TABLES & HELPERS IF NOT YET CREATED
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  icon text,
  parent_id uuid,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT categories_pkey PRIMARY KEY (id),
  CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id)
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  category_id uuid,
  featured_image text,
  gallery_images text[] DEFAULT '{}'::text[],
  is_featured boolean DEFAULT false,
  is_active boolean DEFAULT true,
  has_variants boolean DEFAULT false,
  requires_manual_delivery boolean DEFAULT false,
  delivery_instructions text,
  ppom_enabled boolean DEFAULT false,
  legacy_variants_enabled boolean DEFAULT true,
  auto_generate_combinations boolean DEFAULT false,
  min_price numeric,
  max_price numeric,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS ppom_enabled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS legacy_variants_enabled boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_generate_combinations boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS min_price numeric,
  ADD COLUMN IF NOT EXISTS max_price numeric;

CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  product_id uuid,
  variant_name text NOT NULL,
  price numeric NOT NULL,
  original_price numeric,
  sku text,
  stock_type text DEFAULT 'unlimited'::text CHECK (stock_type = ANY (ARRAY['limited'::text, 'unlimited'::text, 'codes'::text])),
  stock_quantity integer DEFAULT 0,
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT product_variants_pkey PRIMARY KEY (id),
  CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.users (
  id uuid NOT NULL,
  email text NOT NULL UNIQUE,
  username text UNIQUE,
  full_name text,
  avatar_url text,
  phone text,
  wallet_balance numeric DEFAULT 0.00,
  role text DEFAULT 'user'::text CHECK (role = ANY (ARRAY['user'::text, 'admin'::text])),
  referral_code text UNIQUE,
  referred_by uuid,
  email_verified boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT users_referred_by_fkey FOREIGN KEY (referred_by) REFERENCES public.users(id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_number text NOT NULL UNIQUE,
  user_id uuid,
  total_amount numeric NOT NULL,
  discount_amount numeric DEFAULT 0.00,
  final_amount numeric NOT NULL,
  promo_code text,
  status text DEFAULT 'pending'::text,
  payment_method text CHECK (payment_method = ANY (ARRAY['wallet'::text, 'esewa'::text, 'khalti'::text, 'bank_transfer'::text])),
  payment_status text DEFAULT 'pending'::text CHECK (payment_status = ANY (ARRAY['pending'::text, 'paid'::text, 'failed'::text])),
  payment_screenshot_url text,
  delivery_type text DEFAULT 'auto'::text CHECK (delivery_type = ANY (ARRAY['auto'::text, 'manual'::text])),
  delivery_details jsonb DEFAULT '{}'::jsonb,
  admin_notes text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS promo_code text;

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid,
  variant_id uuid,
  quantity integer NOT NULL,
  unit_price numeric NOT NULL,
  total_price numeric NOT NULL,
  delivered_code text,
  combination_id uuid,
  option_selections jsonb,
  status text DEFAULT 'pending'::text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE,
  CONSTRAINT order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id)
);

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS combination_id uuid,
  ADD COLUMN IF NOT EXISTS option_selections jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

CREATE TABLE IF NOT EXISTS public.product_codes (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  variant_id uuid,
  combination_id uuid,
  code text NOT NULL,
  discount_amount numeric DEFAULT 0,
  is_used boolean DEFAULT false,
  order_id uuid,
  used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT product_codes_pkey PRIMARY KEY (id),
  CONSTRAINT product_codes_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.promo_codes (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  code text NOT NULL UNIQUE,
  description text,
  discount_type text NOT NULL CHECK (discount_type = ANY (ARRAY['percentage'::text, 'fixed'::text])),
  discount_value numeric NOT NULL,
  max_discount_amount numeric,
  min_order_amount numeric DEFAULT 0,
  usage_limit integer,
  usage_count integer DEFAULT 0,
  is_active boolean DEFAULT true,
  expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT promo_codes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key text NOT NULL,
  value jsonb NOT NULL,
  description text,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  CONSTRAINT site_settings_pkey PRIMARY KEY (key)
);

CREATE TABLE IF NOT EXISTS public.topup_requests (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  amount numeric NOT NULL,
  payment_method text CHECK (payment_method = ANY (ARRAY['esewa'::text, 'khalti'::text, 'bank_transfer'::text])),
  transaction_id text,
  screenshot_url text,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  admin_notes text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT topup_requests_pkey PRIMARY KEY (id),
  CONSTRAINT topup_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  amount numeric NOT NULL,
  type text CHECK (type = ANY (ARRAY['credit'::text, 'debit'::text])),
  transaction_type text CHECK (transaction_type = ANY (ARRAY['topup'::text, 'purchase'::text, 'refund'::text, 'commission'::text, 'admin_adjustment'::text])),
  reference_id uuid,
  description text,
  balance_after numeric NOT NULL,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'completed'::text, 'failed'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT wallet_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT wallet_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);

-- Ensure base RPCs exist on fresh projects (locked to service_role)
CREATE OR REPLACE FUNCTION public.deduct_wallet_balance(
  user_id uuid,
  amount numeric
) RETURNS numeric AS $$
DECLARE
  current_bal numeric;
  new_bal numeric;
BEGIN
  SELECT wallet_balance INTO current_bal
  FROM public.users
  WHERE id = user_id
  FOR UPDATE;

  IF current_bal IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  IF current_bal < amount THEN
    RAISE EXCEPTION 'Insufficient wallet balance';
  END IF;

  new_bal := current_bal - amount;
  UPDATE public.users SET wallet_balance = new_bal, updated_at = timezone('utc'::text, now()) WHERE id = user_id;
  RETURN new_bal;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.increment_wallet(
  p_user_id uuid,
  p_amount numeric
) RETURNS void AS $$
BEGIN
  UPDATE public.users
  SET wallet_balance = COALESCE(wallet_balance, 0) + p_amount,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.claim_product_codes_atomic(
  p_variant_id uuid,
  p_quantity integer,
  p_order_id uuid
) RETURNS text[] AS $$
DECLARE
  claimed_codes text[];
  code_record RECORD;
BEGIN
  claimed_codes := ARRAY[]::text[];
  FOR code_record IN
    SELECT id, code
    FROM public.product_codes
    WHERE variant_id = p_variant_id
      AND is_used = false
    ORDER BY created_at ASC
    LIMIT p_quantity
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.product_codes
    SET is_used = true, order_id = p_order_id, used_at = timezone('utc'::text, now())
    WHERE id = code_record.id;
    claimed_codes := array_append(claimed_codes, code_record.code);
  END LOOP;
  RETURN claimed_codes;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.increment_promo_usage(promo_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE public.promo_codes
  SET usage_count = COALESCE(usage_count, 0) + 1
  WHERE id = promo_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.decrement_promo_usage(promo_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE public.promo_codes
  SET usage_count = GREATEST(COALESCE(usage_count, 0) - 1, 0)
  WHERE id = promo_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

REVOKE ALL ON FUNCTION public.deduct_wallet_balance(uuid, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_wallet(uuid, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_product_codes_atomic(uuid, integer, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_promo_usage(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decrement_promo_usage(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.deduct_wallet_balance(uuid, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_wallet(uuid, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_product_codes_atomic(uuid, integer, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_promo_usage(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_promo_usage(uuid) TO service_role;

-- 1. CATEGORY METADATA & TWO DEDICATED DIGITAL CATEGORIES
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS category_kind text DEFAULT 'general'
    CHECK (category_kind IN ('general', 'gift_card_key', 'software_download'));

INSERT INTO public.categories (id, name, slug, description, icon, sort_order, is_active, category_kind)
VALUES
  (
    '11111111-1111-4111-8111-111111111106',
    'Digital Gift Cards & Keys',
    'digital-gift-cards-keys',
    'Google Play, Apple, Steam, PlayStation, Xbox, game redeem codes & license keys',
    '🎫',
    6,
    true,
    'gift_card_key'
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Digital Software, Courses & Downloads',
    'digital-software-courses-downloads',
    'Software, online courses, e-books, PDFs, ZIP resources & downloadable templates',
    '📥',
    7,
    true,
    'software_download'
  )
ON CONFLICT (slug) DO UPDATE
SET
  category_kind = EXCLUDED.category_kind,
  is_active = true;

-- 2. EXPAND ORDERS & ORDER_ITEMS STATUS / FULFILLMENT TRACKING
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_status text DEFAULT 'pending'
    CHECK (fulfillment_status IN ('pending', 'processing', 'fulfilled', 'partial', 'failed')),
  ADD COLUMN IF NOT EXISTS fulfilled_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS email_sent_at timestamp with time zone;

DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conrelid = 'public.orders'::regclass
      AND c.contype = 'c'
      AND array_length(c.conkey, 1) = 1
      AND a.attname = 'status'
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS %I', v_conname);
  END LOOP;
END $$;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'processing', 'completed', 'cancelled', 'refunded', 'delivery_failed'));

DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conrelid = 'public.order_items'::regclass
      AND c.contype = 'c'
      AND array_length(c.conkey, 1) = 1
      AND a.attname = 'status'
  LOOP
    EXECUTE format('ALTER TABLE public.order_items DROP CONSTRAINT IF EXISTS %I', v_conname);
  END LOOP;
END $$;

ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_status_check
  CHECK (status IN ('pending', 'delivered', 'completed', 'refunded', 'failed'));

-- 3. DIGITAL PRODUCTS CONFIGURATION TABLE
CREATE TABLE IF NOT EXISTS public.digital_products (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  product_id uuid NOT NULL UNIQUE,
  category_type text NOT NULL CHECK (category_type IN ('gift_card_key', 'software_download')),
  delivery_mode text NOT NULL DEFAULT 'key_inventory'
    CHECK (delivery_mode IN ('key_inventory', 'file_download', 'external_link', 'hybrid')),
  auto_delivery_enabled boolean NOT NULL DEFAULT true,
  allow_partial_fulfillment boolean NOT NULL DEFAULT false,
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  instructions text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT digital_products_pkey PRIMARY KEY (id),
  CONSTRAINT digital_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_digital_products_category_type ON public.digital_products(category_type);

-- 4. UNIQUE DIGITAL KEY INVENTORY TABLE
CREATE TABLE IF NOT EXISTS public.digital_keys (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  digital_product_id uuid NOT NULL,
  product_id uuid NOT NULL,
  variant_id uuid,
  key_value text NOT NULL,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
  reserved_at timestamp with time zone,
  sold_at timestamp with time zone,
  order_id uuid,
  order_item_id uuid,
  customer_id uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT digital_keys_pkey PRIMARY KEY (id),
  CONSTRAINT digital_keys_digital_product_id_fkey FOREIGN KEY (digital_product_id) REFERENCES public.digital_products(id) ON DELETE CASCADE,
  CONSTRAINT digital_keys_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE,
  CONSTRAINT digital_keys_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL,
  CONSTRAINT digital_keys_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL,
  CONSTRAINT digital_keys_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE SET NULL,
  CONSTRAINT digital_keys_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE SET NULL
);

-- Prevent duplicate key values per product (case-insensitive trimmed check)
CREATE UNIQUE INDEX IF NOT EXISTS uq_digital_keys_product_value
  ON public.digital_keys (product_id, lower(btrim(key_value)));

CREATE INDEX IF NOT EXISTS idx_digital_keys_lookup
  ON public.digital_keys (product_id, variant_id, status, created_at);

CREATE INDEX IF NOT EXISTS idx_digital_keys_order_id
  ON public.digital_keys (order_id);

-- 5. DIGITAL DOWNLOAD ASSETS (PRIVATE FILES + EXTERNAL LINKS)
CREATE TABLE IF NOT EXISTS public.digital_download_assets (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  digital_product_id uuid NOT NULL,
  product_id uuid NOT NULL,
  variant_id uuid,
  asset_type text NOT NULL CHECK (asset_type IN ('file', 'external_url')),
  title text NOT NULL,
  storage_bucket text DEFAULT 'digital-downloads',
  storage_path text,
  file_name text,
  file_size bigint,
  mime_type text,
  external_url text,
  version integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT digital_download_assets_pkey PRIMARY KEY (id),
  CONSTRAINT digital_download_assets_dp_fkey FOREIGN KEY (digital_product_id) REFERENCES public.digital_products(id) ON DELETE CASCADE,
  CONSTRAINT digital_download_assets_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE,
  CONSTRAINT digital_download_assets_variant_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_digital_download_assets_product
  ON public.digital_download_assets (product_id, variant_id, is_active);

-- 6. DIGITAL DELIVERIES (CUSTOMER ENTITLEMENTS & AUDIT SNAPSHOTS)
CREATE TABLE IF NOT EXISTS public.digital_deliveries (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL,
  order_item_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  product_id uuid NOT NULL,
  variant_id uuid,
  delivery_type text NOT NULL CHECK (delivery_type IN ('digital_key', 'digital_download')),
  digital_key_id uuid UNIQUE,
  download_asset_id uuid,
  delivered_key_snapshot text,
  delivered_url_snapshot text,
  delivered_file_path_snapshot text,
  delivered_file_name_snapshot text,
  delivered_mime_type_snapshot text,
  delivered_file_size_snapshot bigint,
  delivered_version integer DEFAULT 1,
  instructions_snapshot text,
  status text NOT NULL DEFAULT 'delivered' CHECK (status IN ('delivered', 'failed', 'revoked')),
  delivered_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT digital_deliveries_pkey PRIMARY KEY (id),
  CONSTRAINT digital_deliveries_order_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE,
  CONSTRAINT digital_deliveries_order_item_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE CASCADE,
  CONSTRAINT digital_deliveries_customer_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT digital_deliveries_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE,
  CONSTRAINT digital_deliveries_variant_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL,
  CONSTRAINT digital_deliveries_key_fkey FOREIGN KEY (digital_key_id) REFERENCES public.digital_keys(id) ON DELETE SET NULL,
  CONSTRAINT digital_deliveries_asset_fkey FOREIGN KEY (download_asset_id) REFERENCES public.digital_download_assets(id) ON DELETE SET NULL
);

-- Idempotent download asset delivery per order item
CREATE UNIQUE INDEX IF NOT EXISTS uq_digital_deliveries_item_asset
  ON public.digital_deliveries (order_item_id, download_asset_id)
  WHERE download_asset_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_digital_deliveries_customer
  ON public.digital_deliveries (customer_id, delivery_type, status, delivered_at DESC);

CREATE INDEX IF NOT EXISTS idx_digital_deliveries_order
  ON public.digital_deliveries (order_id);

-- 7. FULFILLMENT & EMAIL DELIVERY LOGS
CREATE TABLE IF NOT EXISTS public.fulfillment_logs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL,
  order_item_id uuid,
  trigger_source text NOT NULL CHECK (trigger_source IN ('wallet_checkout', 'manual_approval', 'admin_retry')),
  status text NOT NULL CHECK (status IN ('started', 'succeeded', 'failed', 'skipped')),
  message text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT fulfillment_logs_pkey PRIMARY KEY (id),
  CONSTRAINT fulfillment_logs_order_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_fulfillment_logs_order
  ON public.fulfillment_logs (order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL,
  customer_id uuid,
  recipient_email text NOT NULL,
  email_type text NOT NULL CHECK (email_type IN ('digital_key', 'digital_download', 'mixed')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  provider_message_id text,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  sent_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT email_delivery_logs_pkey PRIMARY KEY (id),
  CONSTRAINT email_delivery_logs_order_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_email_delivery_logs_order_type
  ON public.email_delivery_logs (order_id, email_type);

-- 8. UPDATED_AT TRIGGERS (IDEMPOTENT)
DROP TRIGGER IF EXISTS update_digital_products_updated_at ON public.digital_products;
CREATE TRIGGER update_digital_products_updated_at
  BEFORE UPDATE ON public.digital_products
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_digital_keys_updated_at ON public.digital_keys;
CREATE TRIGGER update_digital_keys_updated_at
  BEFORE UPDATE ON public.digital_keys
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_digital_download_assets_updated_at ON public.digital_download_assets;
CREATE TRIGGER update_digital_download_assets_updated_at
  BEFORE UPDATE ON public.digital_download_assets
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_digital_deliveries_updated_at ON public.digital_deliveries;
CREATE TRIGGER update_digital_deliveries_updated_at
  BEFORE UPDATE ON public.digital_deliveries
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_email_delivery_logs_updated_at ON public.email_delivery_logs;
CREATE TRIGGER update_email_delivery_logs_updated_at
  BEFORE UPDATE ON public.email_delivery_logs
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

-- 9. ATOMIC POSTGRES FULFILLMENT FUNCTIONS (SERVICE ROLE ONLY)
-- Atomically claim an exact quantity of available digital keys using FOR UPDATE SKIP LOCKED.
-- Fails cleanly (raises exception) if insufficient keys remain, preventing partial oversell.
CREATE OR REPLACE FUNCTION public.claim_digital_keys_atomic(
  p_product_id uuid,
  p_variant_id uuid,
  p_quantity integer,
  p_order_id uuid,
  p_order_item_id uuid,
  p_customer_id uuid
)
RETURNS TABLE(id uuid, key_value text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_claimed_ids uuid[];
  v_now timestamp with time zone := timezone('utc'::text, now());
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'INVALID_QUANTITY';
  END IF;

  -- Lock matching rows (variant-specific first, otherwise product-wide keys where variant_id IS NULL)
  SELECT ARRAY(
    SELECT dk.id
    FROM public.digital_keys dk
    WHERE dk.product_id = p_product_id
      AND dk.status = 'available'
      AND (
        (p_variant_id IS NOT NULL AND dk.variant_id = p_variant_id)
        OR dk.variant_id IS NULL
      )
    ORDER BY
      CASE WHEN dk.variant_id = p_variant_id THEN 0 ELSE 1 END,
      dk.created_at ASC
    LIMIT p_quantity
    FOR UPDATE SKIP LOCKED
  ) INTO v_claimed_ids;

  IF v_claimed_ids IS NULL OR COALESCE(array_length(v_claimed_ids, 1), 0) < p_quantity THEN
    RAISE EXCEPTION 'INSUFFICIENT_DIGITAL_KEYS';
  END IF;

  RETURN QUERY
  UPDATE public.digital_keys dk
  SET
    status = 'sold',
    sold_at = v_now,
    reserved_at = COALESCE(dk.reserved_at, v_now),
    order_id = p_order_id,
    order_item_id = p_order_item_id,
    customer_id = p_customer_id,
    updated_at = v_now
  WHERE dk.id = ANY(v_claimed_ids)
  RETURNING dk.id, dk.key_value;
END;
$$;

-- Atomically acquire an order fulfillment lock so concurrent approvals/checkouts never double-deliver.
CREATE OR REPLACE FUNCTION public.claim_order_fulfillment_lock(
  p_order_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_claimed_id uuid;
BEGIN
  UPDATE public.orders
  SET fulfillment_status = 'processing',
      updated_at = timezone('utc'::text, now())
  WHERE id = p_order_id
    AND fulfillment_status IN ('pending', 'failed', 'partial')
  RETURNING id INTO v_claimed_id;

  RETURN v_claimed_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_digital_keys_atomic(uuid, uuid, integer, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_digital_keys_atomic(uuid, uuid, integer, uuid, uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.claim_order_fulfillment_lock(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_order_fulfillment_lock(uuid) TO service_role;

-- 10. STORAGE BUCKETS FOR PRODUCT IMAGES & PRIVATE DIGITAL DOWNLOADS
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('digital-downloads', 'digital-downloads', false, 104857600),
  ('products', 'products', true, 10485760)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- 11. ROW LEVEL SECURITY POLICIES
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_download_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fulfillment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;

-- Non-recursive SECURITY DEFINER admin check for RLS policies
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Add baseline policies on core tables only if none exist yet (safe for existing DBs)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'categories') THEN
    CREATE POLICY "Public read active categories" ON public.categories FOR SELECT USING (is_active = true);
    CREATE POLICY "Admin full access categories" ON public.categories FOR ALL USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products') THEN
    CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (is_active = true);
    CREATE POLICY "Admin full access products" ON public.products FOR ALL USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_variants') THEN
    CREATE POLICY "Public read active variants" ON public.product_variants FOR SELECT USING (is_active = true);
    CREATE POLICY "Admin full access variants" ON public.product_variants FOR ALL USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users') THEN
    CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
    CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);
    CREATE POLICY "Admins can view all users" ON public.users FOR SELECT USING (public.is_admin());
    CREATE POLICY "Allow insert for auth users" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders') THEN
    CREATE POLICY "Users can view own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users can create own orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Admins can view all orders" ON public.orders FOR SELECT USING (public.is_admin());
    CREATE POLICY "Admins can update orders" ON public.orders FOR UPDATE USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items') THEN
    CREATE POLICY "Users can view own order items" ON public.order_items FOR SELECT USING (
      EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid())
    );
    CREATE POLICY "Users can insert own order items" ON public.order_items FOR INSERT WITH CHECK (
      EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid())
    );
    CREATE POLICY "Admins can view all order items" ON public.order_items FOR SELECT USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_codes') THEN
    CREATE POLICY "Admin full access product codes" ON public.product_codes FOR ALL USING (public.is_admin());
    CREATE POLICY "Users view delivered codes" ON public.product_codes FOR SELECT USING (
      is_used = true AND EXISTS (
        SELECT 1 FROM public.order_items oi
        JOIN public.orders o ON o.id = oi.order_id
        WHERE oi.delivered_code LIKE '%' || product_codes.code || '%'
          AND o.user_id = auth.uid()
      )
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'promo_codes') THEN
    CREATE POLICY "Public read active promo codes" ON public.promo_codes FOR SELECT USING (is_active = true);
    CREATE POLICY "Admin full access promo codes" ON public.promo_codes FOR ALL USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_settings') THEN
    CREATE POLICY "Public read settings" ON public.site_settings FOR SELECT USING (true);
    CREATE POLICY "Admins all settings" ON public.site_settings FOR ALL USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'topup_requests') THEN
    CREATE POLICY "Users view own topups" ON public.topup_requests FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users create own topups" ON public.topup_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Admins view all topups" ON public.topup_requests FOR SELECT USING (public.is_admin());
    CREATE POLICY "Admins update topups" ON public.topup_requests FOR UPDATE USING (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wallet_transactions') THEN
    CREATE POLICY "Users view own transactions" ON public.wallet_transactions FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users insert own transactions" ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Admins view all transactions" ON public.wallet_transactions FOR SELECT USING (public.is_admin());
  END IF;
END $$;

-- digital_products: public read config metadata (non-sensitive), admin full access
DROP POLICY IF EXISTS "Public read digital products config" ON public.digital_products;
CREATE POLICY "Public read digital products config" ON public.digital_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin full access digital products" ON public.digital_products;
CREATE POLICY "Admin full access digital products" ON public.digital_products
  FOR ALL USING (public.is_admin());

-- digital_keys: admin only (customers never directly query digital_keys)
DROP POLICY IF EXISTS "Admin full access digital keys" ON public.digital_keys;
CREATE POLICY "Admin full access digital keys" ON public.digital_keys
  FOR ALL USING (public.is_admin());

-- digital_download_assets: admin only (raw storage paths never exposed directly to customers)
DROP POLICY IF EXISTS "Admin full access digital download assets" ON public.digital_download_assets;
CREATE POLICY "Admin full access digital download assets" ON public.digital_download_assets
  FOR ALL USING (public.is_admin());

-- digital_deliveries: customer sees ONLY own delivered rows for paid & completed orders; admin sees all
DROP POLICY IF EXISTS "Customers read own completed digital deliveries" ON public.digital_deliveries;
CREATE POLICY "Customers read own completed digital deliveries" ON public.digital_deliveries
  FOR SELECT USING (
    customer_id = auth.uid()
    AND status = 'delivered'
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = digital_deliveries.order_id
        AND o.user_id = auth.uid()
        AND o.payment_status = 'paid'
        AND o.status = 'completed'
    )
  );

DROP POLICY IF EXISTS "Admin full access digital deliveries" ON public.digital_deliveries;
CREATE POLICY "Admin full access digital deliveries" ON public.digital_deliveries
  FOR ALL USING (public.is_admin());

-- fulfillment_logs & email_delivery_logs: admin only
DROP POLICY IF EXISTS "Admin full access fulfillment logs" ON public.fulfillment_logs;
CREATE POLICY "Admin full access fulfillment logs" ON public.fulfillment_logs
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Admin full access email delivery logs" ON public.email_delivery_logs;
CREATE POLICY "Admin full access email delivery logs" ON public.email_delivery_logs
  FOR ALL USING (public.is_admin());

-- Reload PostgREST schema cache so API clients immediately see new tables & columns
NOTIFY pgrst, 'reload schema';
