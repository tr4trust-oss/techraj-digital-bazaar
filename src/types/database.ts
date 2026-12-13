// Auto-generated from Supabase schema — do not edit manually.
// Regenerate with: npx supabase gen types typescript --project-id <id> > src/types/database.ts
// Or via the Supabase MCP: mcp__supabase__generate_typescript_types

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: { category_kind: string | null; created_at: string; description: string | null; icon: string | null; id: string; is_active: boolean | null; name: string; parent_id: string | null; slug: string; sort_order: number | null }
        Insert: { category_kind?: string | null; created_at?: string; description?: string | null; icon?: string | null; id?: string; is_active?: boolean | null; name: string; parent_id?: string | null; slug: string; sort_order?: number | null }
        Update: { category_kind?: string | null; created_at?: string; description?: string | null; icon?: string | null; id?: string; is_active?: boolean | null; name?: string; parent_id?: string | null; slug?: string; sort_order?: number | null }
      }
      digital_deliveries: {
        Row: { created_at: string; customer_id: string; delivered_at: string; delivered_file_name_snapshot: string | null; delivered_file_path_snapshot: string | null; delivered_file_size_snapshot: number | null; delivered_key_snapshot: string | null; delivered_mime_type_snapshot: string | null; delivered_url_snapshot: string | null; delivered_version: number | null; delivery_type: string; digital_key_id: string | null; download_asset_id: string | null; id: string; instructions_snapshot: string | null; order_id: string; order_item_id: string; product_id: string; status: string; updated_at: string; variant_id: string | null }
        Insert: { created_at?: string; customer_id: string; delivered_at?: string; delivered_file_name_snapshot?: string | null; delivered_file_path_snapshot?: string | null; delivered_file_size_snapshot?: number | null; delivered_key_snapshot?: string | null; delivered_mime_type_snapshot?: string | null; delivered_url_snapshot?: string | null; delivered_version?: number | null; delivery_type: string; digital_key_id?: string | null; download_asset_id?: string | null; id?: string; instructions_snapshot?: string | null; order_id: string; order_item_id: string; product_id: string; status?: string; updated_at?: string; variant_id?: string | null }
        Update: { created_at?: string; customer_id?: string; delivered_at?: string; delivered_file_name_snapshot?: string | null; delivered_file_path_snapshot?: string | null; delivered_file_size_snapshot?: number | null; delivered_key_snapshot?: string | null; delivered_mime_type_snapshot?: string | null; delivered_url_snapshot?: string | null; delivered_version?: number | null; delivery_type?: string; digital_key_id?: string | null; download_asset_id?: string | null; id?: string; instructions_snapshot?: string | null; order_id?: string; order_item_id?: string; product_id?: string; status?: string; updated_at?: string; variant_id?: string | null }
      }
      digital_download_assets: {
        Row: { asset_type: string; created_at: string; digital_product_id: string; external_url: string | null; file_name: string | null; file_size: number | null; id: string; is_active: boolean; mime_type: string | null; product_id: string; storage_bucket: string | null; storage_path: string | null; title: string; updated_at: string; variant_id: string | null; version: number }
        Insert: { asset_type: string; created_at?: string; digital_product_id: string; external_url?: string | null; file_name?: string | null; file_size?: number | null; id?: string; is_active?: boolean; mime_type?: string | null; product_id: string; storage_bucket?: string | null; storage_path?: string | null; title: string; updated_at?: string; variant_id?: string | null; version?: number }
        Update: { asset_type?: string; created_at?: string; digital_product_id?: string; external_url?: string | null; file_name?: string | null; file_size?: number | null; id?: string; is_active?: boolean; mime_type?: string | null; product_id?: string; storage_bucket?: string | null; storage_path?: string | null; title?: string; updated_at?: string; variant_id?: string | null; version?: number }
      }
      digital_keys: {
        Row: { created_at: string; customer_id: string | null; digital_product_id: string; id: string; key_value: string; notes: string | null; order_id: string | null; order_item_id: string | null; product_id: string; reserved_at: string | null; sold_at: string | null; status: string; updated_at: string; variant_id: string | null }
        Insert: { created_at?: string; customer_id?: string | null; digital_product_id: string; id?: string; key_value: string; notes?: string | null; order_id?: string | null; order_item_id?: string | null; product_id: string; reserved_at?: string | null; sold_at?: string | null; status?: string; updated_at?: string; variant_id?: string | null }
        Update: { created_at?: string; customer_id?: string | null; digital_product_id?: string; id?: string; key_value?: string; notes?: string | null; order_id?: string | null; order_item_id?: string | null; product_id?: string; reserved_at?: string | null; sold_at?: string | null; status?: string; updated_at?: string; variant_id?: string | null }
      }
      digital_products: {
        Row: { allow_partial_fulfillment: boolean; auto_delivery_enabled: boolean; category_type: string; created_at: string; delivery_mode: string; id: string; instructions: string | null; low_stock_threshold: number; product_id: string; updated_at: string }
        Insert: { allow_partial_fulfillment?: boolean; auto_delivery_enabled?: boolean; category_type: string; created_at?: string; delivery_mode?: string; id?: string; instructions?: string | null; low_stock_threshold?: number; product_id: string; updated_at?: string }
        Update: { allow_partial_fulfillment?: boolean; auto_delivery_enabled?: boolean; category_type?: string; created_at?: string; delivery_mode?: string; id?: string; instructions?: string | null; low_stock_threshold?: number; product_id?: string; updated_at?: string }
      }
      email_delivery_logs: {
        Row: { attempts: number; created_at: string; customer_id: string | null; email_type: string; id: string; last_error: string | null; order_id: string; provider_message_id: string | null; recipient_email: string; sent_at: string | null; status: string; updated_at: string }
        Insert: { attempts?: number; created_at?: string; customer_id?: string | null; email_type: string; id?: string; last_error?: string | null; order_id: string; provider_message_id?: string | null; recipient_email: string; sent_at?: string | null; status?: string; updated_at?: string }
        Update: { attempts?: number; created_at?: string; customer_id?: string | null; email_type?: string; id?: string; last_error?: string | null; order_id?: string; provider_message_id?: string | null; recipient_email?: string; sent_at?: string | null; status?: string; updated_at?: string }
      }
      fulfillment_logs: {
        Row: { created_at: string; created_by: string | null; id: string; message: string; metadata: Json | null; order_id: string; order_item_id: string | null; status: string; trigger_source: string }
        Insert: { created_at?: string; created_by?: string | null; id?: string; message: string; metadata?: Json | null; order_id: string; order_item_id?: string | null; status: string; trigger_source: string }
        Update: { created_at?: string; created_by?: string | null; id?: string; message: string; metadata?: Json | null; order_id?: string; order_item_id?: string | null; status?: string; trigger_source?: string }
      }
      orders: {
        Row: { admin_notes: string | null; created_at: string; delivery_details: Json | null; delivery_type: string | null; discount_amount: number | null; email_sent_at: string | null; final_amount: number; fulfilled_at: string | null; fulfillment_status: string | null; id: string; order_number: string; payment_method: string | null; payment_screenshot_url: string | null; payment_status: string | null; promo_code: string | null; status: string | null; total_amount: number; updated_at: string; user_id: string | null }
        Insert: { admin_notes?: string | null; created_at?: string; delivery_details?: Json | null; delivery_type?: string | null; discount_amount?: number | null; email_sent_at?: string | null; final_amount: number; fulfilled_at?: string | null; fulfillment_status?: string | null; id?: string; order_number: string; payment_method?: string | null; payment_screenshot_url?: string | null; payment_status?: string | null; promo_code?: string | null; status?: string | null; total_amount: number; updated_at?: string; user_id?: string | null }
        Update: { admin_notes?: string | null; created_at?: string; delivery_details?: Json | null; delivery_type?: string | null; discount_amount?: number | null; email_sent_at?: string | null; final_amount?: number; fulfilled_at?: string | null; fulfillment_status?: string | null; id?: string; order_number?: string; payment_method?: string | null; payment_screenshot_url?: string | null; payment_status?: string | null; promo_code?: string | null; status?: string | null; total_amount?: number; updated_at?: string; user_id?: string | null }
      }
      order_items: {
        Row: { combination_id: string | null; created_at: string; delivered_code: string | null; id: string; option_selections: string | null; order_id: string | null; quantity: number; status: string | null; total_price: number; unit_price: number; updated_at: string | null; variant_id: string | null }
        Insert: { combination_id?: string | null; created_at?: string; delivered_code?: string | null; id?: string; option_selections?: string | null; order_id?: string | null; quantity: number; status?: string | null; total_price: number; unit_price: number; updated_at?: string | null; variant_id?: string | null }
        Update: { combination_id?: string | null; created_at?: string; delivered_code?: string | null; id?: string; option_selections?: string | null; order_id?: string | null; quantity?: number; status?: string | null; total_price?: number; unit_price?: number; updated_at?: string | null; variant_id?: string | null }
      }
      products: {
        Row: { auto_generate_combinations: boolean | null; category_id: string | null; created_at: string; delivery_instructions: string | null; description: string | null; featured_image: string | null; gallery_images: string[] | null; has_variants: boolean | null; id: string; is_active: boolean | null; is_featured: boolean | null; legacy_variants_enabled: boolean | null; max_price: number | null; min_price: number | null; name: string; ppom_enabled: boolean | null; requires_manual_delivery: boolean | null; slug: string; updated_at: string }
        Insert: { auto_generate_combinations?: boolean | null; category_id?: string | null; created_at?: string; delivery_instructions?: string | null; description?: string | null; featured_image?: string | null; gallery_images?: string[] | null; has_variants?: boolean | null; id?: string; is_active?: boolean | null; is_featured?: boolean | null; legacy_variants_enabled?: boolean | null; max_price?: number | null; min_price?: number | null; name: string; ppom_enabled?: boolean | null; requires_manual_delivery?: boolean | null; slug: string; updated_at?: string }
        Update: { auto_generate_combinations?: boolean | null; category_id?: string | null; created_at?: string; delivery_instructions?: string | null; description?: string | null; featured_image?: string | null; gallery_images?: string[] | null; has_variants?: boolean | null; id?: string; is_active?: boolean | null; is_featured?: boolean | null; legacy_variants_enabled?: boolean | null; max_price?: number | null; min_price?: number | null; name?: string; ppom_enabled?: boolean | null; requires_manual_delivery?: boolean | null; slug?: string; updated_at?: string }
      }
      product_codes: {
        Row: { code: string; combination_id: string | null; created_at: string; discount_amount: number | null; id: string; is_used: boolean | null; order_id: string | null; used_at: string | null; variant_id: string | null }
        Insert: { code: string; combination_id?: string | null; created_at?: string; discount_amount?: number | null; id?: string; is_used?: boolean | null; order_id?: string | null; used_at?: string | null; variant_id?: string | null }
        Update: { code?: string; combination_id?: string | null; created_at?: string; discount_amount?: number | null; id?: string; is_used?: boolean | null; order_id?: string | null; used_at?: string | null; variant_id?: string | null }
      }
      product_variants: {
        Row: { created_at: string; id: string; is_active: boolean | null; original_price: number | null; price: number; product_id: string | null; sku: string | null; sort_order: number | null; stock_quantity: number | null; stock_type: string | null; variant_name: string }
        Insert: { created_at?: string; id?: string; is_active?: boolean | null; original_price?: number | null; price: number; product_id?: string | null; sku?: string | null; sort_order?: number | null; stock_quantity?: number | null; stock_type?: string | null; variant_name: string }
        Update: { created_at?: string; id?: string; is_active?: boolean | null; original_price?: number | null; price?: number; product_id?: string | null; sku?: string | null; sort_order?: number | null; stock_quantity?: number | null; stock_type?: string | null; variant_name?: string }
      }
      promo_codes: {
        Row: { code: string; created_at: string | null; discount_type: string; discount_value: number; expires_at: string | null; id: string; is_active: boolean | null; max_discount_amount: number | null; min_order_amount: number | null; updated_at: string | null; usage_count: number | null; usage_limit: number | null }
        Insert: { code: string; created_at?: string | null; discount_type: string; discount_value: number; expires_at?: string | null; id?: string; is_active?: boolean | null; max_discount_amount?: number | null; min_order_amount?: number | null; updated_at?: string | null; usage_count?: number | null; usage_limit?: number | null }
        Update: { code?: string; created_at?: string | null; discount_type: string; discount_value: number; expires_at?: string | null; id?: string; is_active?: boolean | null; max_discount_amount?: number | null; min_order_amount?: number | null; updated_at?: string | null; usage_count?: number | null; usage_limit?: number | null }
      }
      site_settings: {
        Row: { description: string | null; key: string; updated_at: string | null; value: Json }
        Insert: { description?: string | null; key: string; updated_at?: string | null; value: Json }
        Update: { description?: string | null; key?: string; updated_at?: string | null; value: Json }
      }
      topup_requests: {
        Row: { admin_notes: string | null; amount: number; created_at: string; id: string; payment_method: string | null; screenshot_url: string | null; status: string | null; transaction_id: string | null; updated_at: string; user_id: string | null }
        Insert: { admin_notes?: string | null; amount: number; created_at?: string; id?: string; payment_method?: string | null; screenshot_url?: string | null; status?: string | null; transaction_id?: string | null; updated_at?: string; user_id?: string | null }
        Update: { admin_notes?: string | null; amount?: number; created_at?: string; id?: string; payment_method?: string | null; screenshot_url?: string | null; status?: string | null; transaction_id?: string | null; updated_at?: string; user_id?: string | null }
      }
      users: {
        Row: { avatar_url: string | null; created_at: string; email: string; email_verified: boolean | null; full_name: string | null; id: string; phone: string | null; referral_code: string | null; referred_by: string | null; role: string | null; updated_at: string; username: string | null; wallet_balance: number | null }
        Insert: { avatar_url?: string | null; created_at?: string; email: string; email_verified?: boolean | null; full_name?: string | null; id: string; phone?: string | null; referral_code?: string | null; referred_by?: string | null; role?: string | null; updated_at?: string; username?: string | null; wallet_balance?: number | null }
        Update: { avatar_url?: string | null; created_at?: string; email?: string; email_verified?: boolean | null; full_name?: string | null; id?: string; phone?: string | null; referral_code?: string | null; referred_by?: string | null; role?: string | null; updated_at?: string; username?: string | null; wallet_balance?: number | null }
      }
      wallet_transactions: {
        Row: { amount: number; balance_after: number; created_at: string; description: string | null; id: string; reference_id: string | null; status: string | null; transaction_type: string | null; type: string | null; user_id: string | null }
        Insert: { amount: number; balance_after: number; created_at?: string; description?: string | null; id?: string; reference_id?: string | null; status?: string | null; transaction_type?: string | null; type?: string | null; user_id?: string | null }
        Update: { amount?: number; balance_after?: number; created_at?: string; description?: string | null; id?: string; reference_id?: string | null; status?: string | null; transaction_type?: string | null; type?: string | null; user_id?: string | null }
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      claim_digital_keys_atomic: { Args: { p_customer_id: string; p_order_id: string; p_order_item_id: string; p_product_id: string; p_quantity: number; p_variant_id: string | null }; Returns: { id: string; key_value: string }[] }
      claim_order_fulfillment_lock: { Args: { p_order_id: string }; Returns: boolean }
      claim_product_codes_atomic: { Args: { p_order_id: string; p_quantity: number; p_variant_id: string }; Returns: string[] }
      deduct_wallet_balance: { Args: { amount: number; user_id: string }; Returns: undefined }
      decrement_promo_usage: { Args: { promo_id: string }; Returns: undefined }
      increment_promo_usage: { Args: { promo_id: string }; Returns: undefined }
      increment_wallet: { Args: { p_amount: number; p_user_id: string }; Returns: undefined }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

// Convenience shorthand types used throughout the app
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type DbUser = Tables<"users">;
export type DbOrder = Tables<"orders">;
export type DbOrderItem = Tables<"order_items">;
export type DbProduct = Tables<"products">;
export type DbProductVariant = Tables<"product_variants">;
export type DbProductCode = Tables<"product_codes">;
export type DbPromoCode = Tables<"promo_codes">;
export type DbTopupRequest = Tables<"topup_requests">;
export type DbWalletTransaction = Tables<"wallet_transactions">;
export type DbCategory = Tables<"categories">;
export type DbSiteSetting = Tables<"site_settings">;
export type DbDigitalProduct = Tables<"digital_products">;
export type DbDigitalKey = Tables<"digital_keys">;
export type DbDigitalDownloadAsset = Tables<"digital_download_assets">;
export type DbDigitalDelivery = Tables<"digital_deliveries">;
export type DbFulfillmentLog = Tables<"fulfillment_logs">;
export type DbEmailDeliveryLog = Tables<"email_delivery_logs">;
