-- ============================================================================
-- Migration 011: Digital Products, Gift Cards, Unique Key Inventory & Auto-Delivery
-- ============================================================================
-- Safe & idempotent: can be run in Supabase SQL Editor.
-- Creates the two digital product categories, schema tables, indexes, unique
-- constraints, atomic PostgreSQL fulfillment functions, private storage bucket,
-- and strict Row Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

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
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_status_check' AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders DROP CONSTRAINT orders_status_check;
  END IF;
END $$;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'processing', 'completed', 'cancelled', 'refunded', 'delivery_failed'));

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'order_items_status_check' AND conrelid = 'public.order_items'::regclass
  ) THEN
    ALTER TABLE public.order_items DROP CONSTRAINT order_items_status_check;
  END IF;
END $$;

ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_status_check
  CHECK (status IN ('pending', 'delivered', 'completed', 'refunded', 'failed'));

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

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

-- 8. UPDATED_AT TRIGGERS
CREATE TRIGGER update_digital_products_updated_at
  BEFORE UPDATE ON public.digital_products
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_digital_keys_updated_at
  BEFORE UPDATE ON public.digital_keys
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_digital_download_assets_updated_at
  BEFORE UPDATE ON public.digital_download_assets
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_digital_deliveries_updated_at
  BEFORE UPDATE ON public.digital_deliveries
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_email_delivery_logs_updated_at
  BEFORE UPDATE ON public.email_delivery_logs
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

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

  -- First lock matching rows (variant-specific if present, otherwise product-wide keys where variant_id IS NULL)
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

-- 10. PRIVATE STORAGE BUCKET FOR DIGITAL DOWNLOADS
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('digital-downloads', 'digital-downloads', false, 104857600)
ON CONFLICT (id) DO UPDATE SET public = false;

-- 11. ROW LEVEL SECURITY POLICIES
ALTER TABLE public.digital_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_download_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fulfillment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;

-- digital_products: public read config metadata (non-sensitive), admin full access
CREATE POLICY "Public read digital products config" ON public.digital_products
  FOR SELECT USING (true);
CREATE POLICY "Admin full access digital products" ON public.digital_products
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- digital_keys: admin only (customers never directly query digital_keys)
CREATE POLICY "Admin full access digital keys" ON public.digital_keys
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- digital_download_assets: admin only (raw storage paths never exposed directly to customers)
CREATE POLICY "Admin full access digital download assets" ON public.digital_download_assets
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- digital_deliveries: customer sees ONLY own delivered rows for paid & completed orders; admin sees all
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
CREATE POLICY "Admin full access digital deliveries" ON public.digital_deliveries
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- fulfillment_logs & email_delivery_logs: admin only
CREATE POLICY "Admin full access fulfillment logs" ON public.fulfillment_logs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

CREATE POLICY "Admin full access email delivery logs" ON public.email_delivery_logs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
