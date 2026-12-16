-- ============================================================================
-- Migration 012: Safe Product & Variant Deletion Foreign Key Rules
-- ============================================================================
-- Updates legacy foreign keys created in 001_setup.sql so deleting a product
-- cascades cleanly to its variants/codes/options while preserving historical
-- order_items rows (with variant_id / combination_id set to NULL).

DO $$
BEGIN
  -- 1. product_variants.product_id -> products(id) ON DELETE CASCADE
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'product_variants'
      AND constraint_name = 'product_variants_product_id_fkey'
  ) THEN
    ALTER TABLE public.product_variants
      DROP CONSTRAINT product_variants_product_id_fkey;
  END IF;
  ALTER TABLE public.product_variants
    ADD CONSTRAINT product_variants_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

  -- 2. product_codes.variant_id -> product_variants(id) ON DELETE CASCADE
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'product_codes'
      AND constraint_name = 'product_codes_variant_id_fkey'
  ) THEN
    ALTER TABLE public.product_codes
      DROP CONSTRAINT product_codes_variant_id_fkey;
  END IF;
  ALTER TABLE public.product_codes
    ADD CONSTRAINT product_codes_variant_id_fkey
    FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

  -- 3. order_items.variant_id -> product_variants(id) ON DELETE SET NULL
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'order_items'
      AND constraint_name = 'order_items_variant_id_fkey'
  ) THEN
    ALTER TABLE public.order_items
      DROP CONSTRAINT order_items_variant_id_fkey;
  END IF;
  ALTER TABLE public.order_items
    ADD CONSTRAINT order_items_variant_id_fkey
    FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;
END $$;
