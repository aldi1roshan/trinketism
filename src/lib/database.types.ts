
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "business_settings": {
                  Row: {
                    "id": boolean,"instagram_handle": string | null,"qris_image_path": string | null,"qris_merchant_name": string | null,"receipt_footer": string,"staff_can_cancel_own": boolean,"updated_at": string,"whatsapp_number": string | null,"whatsapp_template": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"instagram_handle"?: string | null,"qris_image_path"?: string | null,"qris_merchant_name"?: string | null,"receipt_footer"?: string,"staff_can_cancel_own"?: boolean,"updated_at"?: string,"whatsapp_number"?: string | null,"whatsapp_template"?: string
                  }
                  Update: {
                    "id"?: boolean,"instagram_handle"?: string | null,"qris_image_path"?: string | null,"qris_merchant_name"?: string | null,"receipt_footer"?: string,"staff_can_cancel_own"?: boolean,"updated_at"?: string,"whatsapp_number"?: string | null,"whatsapp_template"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"character_images": {
                  Row: {
                    "alt": string,"character_id": string,"created_at": string,"credit_author": string | null,"credit_license": string | null,"credit_license_url": string | null,"credit_source_url": string | null,"id": string,"path": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"character_id": string,"created_at"?: string,"credit_author"?: string | null,"credit_license"?: string | null,"credit_license_url"?: string | null,"credit_source_url"?: string | null,"id"?: string,"path": string,"sort_order"?: number
                  }
                  Update: {
                    "alt"?: string,"character_id"?: string,"created_at"?: string,"credit_author"?: string | null,"credit_license"?: string | null,"credit_license_url"?: string | null,"credit_source_url"?: string | null,"id"?: string,"path"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_images_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    }
                  ]
                },"characters": {
                  Row: {
                    "created_at": string,"id": string,"image_path": string | null,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"image_path"?: string | null,"name": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"image_path"?: string | null,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"event_expenses": {
                  Row: {
                    "amount": number,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string,"description": string,"event_id": string,"id": string,"spent_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string,"description"?: string,"event_id": string,"id"?: string,"spent_on": string
                  }
                  Update: {
                    "amount"?: number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string,"description"?: string,"event_id"?: string,"id"?: string,"spent_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_expenses_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "booth": string | null,"created_at": string,"ends_on": string,"id": string,"is_public": boolean,"location": string,"name": string,"notes": string,"starts_on": string,"status": Database["public"]['Enums']["event_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booth"?: string | null,"created_at"?: string,"ends_on": string,"id"?: string,"is_public"?: boolean,"location": string,"name": string,"notes"?: string,"starts_on": string,"status"?: Database["public"]['Enums']["event_status"],"updated_at"?: string
                  }
                  Update: {
                    "booth"?: string | null,"created_at"?: string,"ends_on"?: string,"id"?: string,"is_public"?: boolean,"location"?: string,"name"?: string,"notes"?: string,"starts_on"?: string,"status"?: Database["public"]['Enums']["event_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_reads": {
                  Row: {
                    "notification_id": number,"read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "notification_id": number,"read_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "notification_id"?: number,"read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_reads_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": number,"link": string | null,"owner_only": boolean,"title": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: never,"link"?: string | null,"owner_only"?: boolean,"title": string,"type": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: never,"link"?: string | null,"owner_only"?: boolean,"title"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_costs": {
                  Row: {
                    "avg_cost": number,"product_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_cost"?: number,"product_id": string,"updated_at"?: string
                  }
                  Update: {
                    "avg_cost"?: number,"product_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_costs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "alt": string,"created_at": string,"id": string,"path": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"path": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"path"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_stock": {
                  Row: {
                    "is_low": boolean | null,"low_stock_threshold": number,"on_hand": number,"product_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_low"?: never,"low_stock_threshold"?: number,"on_hand"?: number,"product_id": string,"updated_at"?: string
                  }
                  Update: {
                    "is_low"?: never,"low_stock_threshold"?: number,"on_hand"?: number,"product_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_stock_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "availability": Database["public"]['Enums']["product_availability"],"category_id": string,"character_id": string | null,"created_at": string,"description": string,"id": string,"in_stock": boolean,"is_featured": boolean,"name": string,"preorder_note": string | null,"price": number,"published_at": string | null,"sku": string,"slug": string,"status": Database["public"]['Enums']["product_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability"?: Database["public"]['Enums']["product_availability"],"category_id": string,"character_id"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"in_stock"?: boolean,"is_featured"?: boolean,"name": string,"preorder_note"?: string | null,"price": number,"published_at"?: string | null,"sku": string,"slug": string,"status"?: Database["public"]['Enums']["product_status"],"updated_at"?: string
                  }
                  Update: {
                    "availability"?: Database["public"]['Enums']["product_availability"],"category_id"?: string,"character_id"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"in_stock"?: boolean,"is_featured"?: boolean,"name"?: string,"preorder_note"?: string | null,"price"?: number,"published_at"?: string | null,"sku"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["product_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"refund_items": {
                  Row: {
                    "id": string,"quantity": number,"refund_id": string,"restocked": boolean,"transaction_item_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"quantity": number,"refund_id": string,"restocked": boolean,"transaction_item_id": string
                  }
                  Update: {
                    "id"?: string,"quantity"?: number,"refund_id"?: string,"restocked"?: boolean,"transaction_item_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refund_items_refund_id_fkey"
      columns: ["refund_id"]
isOneToOne: false
      referencedRelation: "refunds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refund_items_transaction_item_id_fkey"
      columns: ["transaction_item_id"]
isOneToOne: false
      referencedRelation: "transaction_items"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "amount": number,"created_at": string,"event_id": string,"id": string,"idempotency_key": string,"reason": string,"refunded_by": string,"refunded_by_name": string,"request_hash": string | null,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"event_id": string,"id"?: string,"idempotency_key": string,"reason": string,"refunded_by": string,"refunded_by_name": string,"request_hash"?: string | null,"transaction_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"event_id"?: string,"id"?: string,"idempotency_key"?: string,"reason"?: string,"refunded_by"?: string,"refunded_by_name"?: string,"request_hash"?: string | null,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_refunded_by_fkey"
      columns: ["refunded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "avg_cost_after": number,"balance_after": number,"created_at": string,"created_by": string | null,"id": number,"idempotency_key": string | null,"note": string,"product_id": string,"quantity": number,"transaction_id": string | null,"type": Database["public"]['Enums']["stock_movement_type"],"unit_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_cost_after": number,"balance_after": number,"created_at"?: string,"created_by"?: string | null,"id"?: never,"idempotency_key"?: string | null,"note"?: string,"product_id": string,"quantity": number,"transaction_id"?: string | null,"type": Database["public"]['Enums']["stock_movement_type"],"unit_cost": number
                  }
                  Update: {
                    "avg_cost_after"?: number,"balance_after"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: never,"idempotency_key"?: string | null,"note"?: string,"product_id"?: string,"quantity"?: number,"transaction_id"?: string | null,"type"?: Database["public"]['Enums']["stock_movement_type"],"unit_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_transaction_fk"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_items": {
                  Row: {
                    "id": string,"line_total": number | null,"product_id": string,"product_name": string,"product_sku": string,"quantity": number,"refunded_quantity": number,"transaction_id": string,"unit_cost": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"line_total"?: never,"product_id": string,"product_name": string,"product_sku": string,"quantity": number,"refunded_quantity"?: number,"transaction_id": string,"unit_cost": number,"unit_price": number
                  }
                  Update: {
                    "id"?: string,"line_total"?: never,"product_id"?: string,"product_name"?: string,"product_sku"?: string,"quantity"?: number,"refunded_quantity"?: number,"transaction_id"?: string,"unit_cost"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transaction_items_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"cash_received": number | null,"cashier_id": string,"cashier_name": string,"change_due": number | null,"code": string,"created_at": string,"event_id": string,"id": string,"idempotency_key": string,"payment_method": Database["public"]['Enums']["payment_method"],"qris_reference": string | null,"qris_verified_at": string | null,"qris_verified_by": string | null,"refunded_total": number,"request_hash": string,"status": Database["public"]['Enums']["transaction_status"],"total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cash_received"?: number | null,"cashier_id": string,"cashier_name": string,"change_due"?: number | null,"code": string,"created_at"?: string,"event_id": string,"id"?: string,"idempotency_key": string,"payment_method": Database["public"]['Enums']["payment_method"],"qris_reference"?: string | null,"qris_verified_at"?: string | null,"qris_verified_by"?: string | null,"refunded_total"?: number,"request_hash": string,"status"?: Database["public"]['Enums']["transaction_status"],"total": number
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cash_received"?: number | null,"cashier_id"?: string,"cashier_name"?: string,"change_due"?: number | null,"code"?: string,"created_at"?: string,"event_id"?: string,"id"?: string,"idempotency_key"?: string,"payment_method"?: Database["public"]['Enums']["payment_method"],"qris_reference"?: string | null,"qris_verified_at"?: string | null,"qris_verified_by"?: string | null,"refunded_total"?: number,"request_hash"?: string,"status"?: Database["public"]['Enums']["transaction_status"],"total"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_cashier_id_fkey"
      columns: ["cashier_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_qris_verified_by_fkey"
      columns: ["qris_verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adjust_stock":
{ Args: { "p_idempotency_key": string,"p_note": string,"p_product_id": string,"p_quantity": number }; Returns: undefined
                           },
"cancel_sale":
{ Args: { "p_reason": string,"p_transaction_id": string }; Returns: undefined
                           },
"count_unread_notifications":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"create_sale":
{ Args: { "p_cash_received"?: number,"p_event_id": string,"p_expected_total": number,"p_idempotency_key": string,"p_items": Json,"p_payment_method": Database["public"]['Enums']["payment_method"],"p_qris_reference"?: string,"p_qris_verified"?: boolean }; Returns: {
              "change_amount": number,"replayed": boolean,"transaction_code": string,"transaction_id": string,"transaction_total": number
            }[]
                           },
"get_sale_costs":
{ Args: { "p_transaction_id": string }; Returns: {
              "item_id": string,"unit_cost": number
            }[]
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"receive_stock":
{ Args: { "p_idempotency_key": string,"p_note": string,"p_product_id": string,"p_quantity": number,"p_unit_cost": number }; Returns: undefined
                           },
"refund_sale":
{ Args: { "p_idempotency_key": string,"p_items": Json,"p_reason": string,"p_transaction_id": string }; Returns: undefined
                           },
"report_breakdown":
{ Args: { "p_dimension": string,"p_event_id"?: string,"p_from": string,"p_to": string }; Returns: {
              "cogs": number,"gross_profit": number,"label": string,"revenue": number,"units": number
            }[]
                           },
"report_daily":
{ Args: { "p_event_id"?: string,"p_from": string,"p_to": string }; Returns: {
              "day": string,"gross_profit": number,"revenue": number,"transactions": number
            }[]
                           },
"report_events":
{ Args: Record<PropertyKey, never>; Returns: {
              "cogs": number,"event_id": string,"expenses": number,"net_profit": number,"revenue": number,"transactions": number
            }[]
                           },
"report_inventory_value":
{ Args: Record<PropertyKey, never>; Returns: {
              "cost_value": number,"retail_value": number,"units": number
            }[]
                           },
"report_summary":
{ Args: { "p_event_id"?: string,"p_from": string,"p_to": string }; Returns: {
              "cash_revenue": number,"cogs": number,"expenses": number,"gross_profit": number,"gross_sales": number,"net_profit": number,"qris_revenue": number,"refunds": number,"revenue": number,"transactions": number,"units_sold": number
            }[]
                           },
"set_user_access":
{ Args: { "p_full_name": string,"p_is_active": boolean,"p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "owner"|"staff","event_status": "planned"|"active"|"completed"|"cancelled","expense_category": "booth_rent"|"transport"|"staffing"|"meals"|"packaging"|"marketing"|"other","payment_method": "cash"|"qris","product_availability": "ready_stock"|"pre_order","product_status": "draft"|"published"|"archived","stock_movement_type": "receive"|"sale"|"cancel_return"|"refund_return"|"adjustment","transaction_status": "completed"|"cancelled"|"partially_refunded"|"refunded"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["owner", "staff"],"event_status": ["planned", "active", "completed", "cancelled"],"expense_category": ["booth_rent", "transport", "staffing", "meals", "packaging", "marketing", "other"],"payment_method": ["cash", "qris"],"product_availability": ["ready_stock", "pre_order"],"product_status": ["draft", "published", "archived"],"stock_movement_type": ["receive", "sale", "cancel_return", "refund_return", "adjustment"],"transaction_status": ["completed", "cancelled", "partially_refunded", "refunded"]
          }
        }
} as const
