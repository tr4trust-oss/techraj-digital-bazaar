export type DigitalCategoryType = "gift_card_key" | "software_download";

export type DigitalDeliveryMode =
  | "key_inventory"
  | "file_download"
  | "external_link"
  | "hybrid";

export type DigitalKeyStatus = "available" | "reserved" | "sold";

export type DigitalAssetType = "file" | "external_url";

export type FulfillmentStatus =
  | "pending"
  | "processing"
  | "fulfilled"
  | "partial"
  | "failed";

export interface DigitalProductConfig {
  id: string;
  product_id: string;
  category_type: DigitalCategoryType;
  delivery_mode: DigitalDeliveryMode;
  auto_delivery_enabled: boolean;
  allow_partial_fulfillment: boolean;
  low_stock_threshold: number;
  instructions: string | null;
  created_at: string;
  updated_at: string;
}

export interface DigitalKeyRecord {
  id: string;
  digital_product_id: string;
  product_id: string;
  variant_id: string | null;
  key_value: string;
  status: DigitalKeyStatus;
  reserved_at: string | null;
  sold_at: string | null;
  order_id: string | null;
  order_item_id: string | null;
  customer_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DigitalDownloadAssetRecord {
  id: string;
  digital_product_id: string;
  product_id: string;
  variant_id: string | null;
  asset_type: DigitalAssetType;
  title: string;
  storage_bucket: string | null;
  storage_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  external_url: string | null;
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DigitalDeliveryRecord {
  id: string;
  order_id: string;
  order_item_id: string;
  customer_id: string;
  product_id: string;
  variant_id: string | null;
  delivery_type: "digital_key" | "digital_download";
  digital_key_id: string | null;
  download_asset_id: string | null;
  delivered_key_snapshot: string | null;
  delivered_url_snapshot: string | null;
  delivered_file_path_snapshot: string | null;
  delivered_file_name_snapshot: string | null;
  delivered_mime_type_snapshot: string | null;
  delivered_file_size_snapshot: number | null;
  delivered_version: number | null;
  instructions_snapshot: string | null;
  status: "delivered" | "failed" | "revoked";
  delivered_at: string;
  created_at: string;
  updated_at: string;
}
