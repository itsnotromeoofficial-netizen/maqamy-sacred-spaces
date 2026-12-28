export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      admin_accounts: {
        Row: {
          created_at: string
          id: string
          password_hash: string
          team: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          password_hash: string
          team: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          password_hash?: string
          team?: string
          username?: string
        }
        Relationships: []
      }
      affiliate_clicks: {
        Row: {
          affiliate_id: string
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          id?: never
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_clicks_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          amount: number
          approved_at: string | null
          base_amount: number
          created_at: string
          id: string
          item_summary: string
          order_id: string | null
          order_number: string
          paid_at: string | null
          payout_id: string | null
          rate: number
          status: string
          void_reason: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount: number
          approved_at?: string | null
          base_amount: number
          created_at?: string
          id?: string
          item_summary?: string
          order_id?: string | null
          order_number: string
          paid_at?: string | null
          payout_id?: string | null
          rate: number
          status?: string
          void_reason?: string | null
        }
        Update: {
          affiliate_id?: string
          amount?: number
          approved_at?: string | null
          base_amount?: number
          created_at?: string
          id?: string
          item_summary?: string
          order_id?: string | null
          order_number?: string
          paid_at?: string | null
          payout_id?: string | null
          rate?: number
          status?: string
          void_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "affiliate_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_payouts: {
        Row: {
          affiliate_id: string
          amount: number
          id: string
          paid_at: string
          paid_by: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount: number
          id?: string
          paid_at?: string
          paid_by?: string
          reference?: string
        }
        Update: {
          affiliate_id?: string
          amount?: number
          id?: string
          paid_at?: string
          paid_by?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_payouts_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_code_requests: {
        Row: {
          affiliate_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          new_code: string
          old_code: string
          status: string
        }
        Insert: {
          affiliate_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          new_code: string
          old_code: string
          status?: string
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          new_code?: string
          old_code?: string
          status?: string
        }
        Relationships: []
      }
      affiliate_old_codes: {
        Row: {
          affiliate_id: string
          code: string
          valid_until: string
        }
        Insert: {
          affiliate_id: string
          code: string
          valid_until: string
        }
        Update: {
          affiliate_id?: string
          code?: string
          valid_until?: string
        }
        Relationships: []
      }
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          code_used: string
          created_at: string
          user_id: string
        }
        Insert: {
          affiliate_id: string
          code_used: string
          created_at?: string
          user_id: string
        }
        Update: {
          affiliate_id?: string
          code_used?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      enquiries: {
        Row: {
          company: string
          created_at: string
          email: string
          full_name: string
          handled_by: string | null
          id: string
          message: string
          partner_type: string
          phone: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company?: string
          created_at?: string
          email: string
          full_name: string
          handled_by?: string | null
          id?: string
          message: string
          partner_type: string
          phone?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          full_name?: string
          handled_by?: string | null
          id?: string
          message?: string
          partner_type?: string
          phone?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      affiliates: {
        Row: {
          admin_note: string
          approved_at: string | null
          approved_by: string | null
          bank_account_name: string
          bank_account_number: string
          bank_name: string
          code: string
          code_set_at: string
          fee_environment: string | null
          fee_paid_at: string | null
          fee_session_id: string | null
          membership_until: string | null
          commission_rate: number
          created_at: string
          customer_discount: number
          email: string
          full_name: string
          id: string
          phone: string
          promotion_plan: string
          social_handle: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          approved_at?: string | null
          approved_by?: string | null
          bank_account_name?: string
          bank_account_number?: string
          bank_name?: string
          code: string
          code_set_at?: string
          fee_environment?: string | null
          fee_paid_at?: string | null
          fee_session_id?: string | null
          membership_until?: string | null
          commission_rate?: number
          created_at?: string
          customer_discount?: number
          email: string
          full_name: string
          id?: string
          phone: string
          promotion_plan?: string
          social_handle?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          approved_at?: string | null
          approved_by?: string | null
          bank_account_name?: string
          bank_account_number?: string
          bank_name?: string
          code?: string
          code_set_at?: string
          fee_environment?: string | null
          fee_paid_at?: string | null
          fee_session_id?: string | null
          membership_until?: string | null
          commission_rate?: number
          created_at?: string
          customer_discount?: number
          email?: string
          full_name?: string
          id?: string
          phone?: string
          promotion_plan?: string
          social_handle?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      banners: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          kind: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          kind?: string
          title?: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          kind?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          collection: string
          created_at: string
          id: string
          package: string
          quantity: number
          unit_price: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection: string
          created_at?: string
          id?: string
          package: string
          quantity?: number
          unit_price: number
          updated_at?: string
          user_id: string
        }
        Update: {
          collection?: string
          created_at?: string
          id?: string
          package?: string
          quantity?: number
          unit_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          created_at: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          id: string
          invoice_number: string
          items: NonNullable<Json>
          order_id: string
          order_number: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          id?: string
          invoice_number?: string
          items?: NonNullable<Json>
          order_id: string
          order_number: string
          total?: number
          user_id: string
        }
        Update: {
          created_at?: string
          customer_address?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          invoice_number?: string
          items?: NonNullable<Json>
          order_id?: string
          order_number?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_counters: {
        Row: {
          day: string
          last_value: number
        }
        ComputedFields: never
        Insert: {
          day: string
          last_value?: number
        }
        Update: {
          day?: string
          last_value?: number
        }
        Relationships: []
      }
      orders: {
        Row: {
          affiliate_code: string | null
          affiliate_id: string | null
          approved_by: string | null
          assigned_to: string | null
          created_at: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          delivered_at: string | null
          discount_amount: number
          id: string
          is_preorder: boolean
          items: NonNullable<Json>
          order_number: string
          payment_amount: number | null
          payment_environment: string | null
          payment_session_id: string | null
          payment_status: string
          status: string
          total: number
          updated_at: string
          user_id: string
          voucher_code: string | null
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_code?: string | null
          affiliate_id?: string | null
          approved_by?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          delivered_at?: string | null
          discount_amount?: number
          id?: string
          is_preorder?: boolean
          items?: NonNullable<Json>
          order_number?: string
          payment_amount?: number | null
          payment_environment?: string | null
          payment_session_id?: string | null
          payment_status?: string
          status?: string
          total?: number
          updated_at?: string
          user_id: string
          voucher_code?: string | null
          voucher_id?: string | null
        }
        Update: {
          affiliate_code?: string | null
          affiliate_id?: string | null
          approved_by?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_address?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          discount_amount?: number
          id?: string
          is_preorder?: boolean
          items?: NonNullable<Json>
          order_number?: string
          payment_amount?: number | null
          payment_environment?: string | null
          payment_session_id?: string | null
          payment_status?: string
          status?: string
          total?: number
          updated_at?: string
          user_id?: string
          voucher_code?: string | null
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "admin_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          availability: string
          collection: string
          colours: string[]
          created_at: string
          description: string
          display_order: number
          features: string[]
          id: string
          image_url: string | null
          name: string
          package: string
          price: number
          specifications: string[]
          stock: number
          updated_at: string
          varieties: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          availability?: string
          collection: string
          colours?: string[]
          created_at?: string
          description?: string
          display_order?: number
          features?: string[]
          id?: string
          image_url?: string | null
          name: string
          package: string
          price: number
          specifications?: string[]
          stock?: number
          updated_at?: string
          varieties?: string[]
        }
        Update: {
          active?: boolean
          availability?: string
          collection?: string
          colours?: string[]
          created_at?: string
          description?: string
          display_order?: number
          features?: string[]
          id?: string
          image_url?: string | null
          name?: string
          package?: string
          price?: number
          specifications?: string[]
          stock?: number
          updated_at?: string
          varieties?: string[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      rate_limit_events: {
        Row: {
          bucket: string
          created_at: string
          id: number
          key: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: number
          key: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: number
          key?: string
        }
        Relationships: []
      }
      shopper_ai_state: {
        Row: {
          blocked: boolean
          id: string
          message: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          id: string
          message?: string | null
        }
        Update: {
          blocked?: boolean
          id?: string
          message?: string | null
        }
        Relationships: []
      }
      shopper_challenges: {
        Row: {
          answer: number
          assessed_at: string | null
          binding: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          proof: string | null
          purpose: string
          risk: string | null
          signals: Json | null
        }
        ComputedFields: never
        Insert: {
          answer: number
          assessed_at?: string | null
          binding: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          proof?: string | null
          purpose: string
          risk?: string | null
          signals?: Json | null
        }
        Update: {
          answer?: number
          assessed_at?: string | null
          binding?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          proof?: string | null
          purpose?: string
          risk?: string | null
          signals?: Json | null
        }
        Relationships: []
      }
      site_assets: {
        Row: {
          key: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          url: string
        }
        Update: {
          key?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      typography_settings: {
        Row: {
          id: string
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      voucher_emails: {
        Row: {
          added_by: string
          created_at: string
          email: string
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string
          created_at?: string
          email: string
          voucher_id: string
        }
        Update: {
          added_by?: string
          created_at?: string
          email?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_emails_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      vouchers: {
        Row: {
          active: boolean
          applies_to: string
          code: string
          created_at: string
          created_by: string
          ends_on: string | null
          id: string
          max_uses: number | null
          offer_type: string
          offer_value: number
          restricted: boolean
          starts_on: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to?: string
          code: string
          created_at?: string
          created_by?: string
          ends_on?: string | null
          id?: string
          max_uses?: number | null
          offer_type?: string
          offer_value: number
          restricted?: boolean
          starts_on?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          applies_to?: string
          code?: string
          created_at?: string
          created_by?: string
          ends_on?: string | null
          id?: string
          max_uses?: number | null
          offer_type?: string
          offer_value?: number
          restricted?: boolean
          starts_on?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      affiliate_intro: {
        Args: { _code: string }
        Returns: { code: string; first_name: string }[]
      }
      affiliate_introduced: {
        Args: Record<PropertyKey, never>
        Returns: { commission: number; credited_until: string; joined: string; member: string; orders: number }[]
      }
      affiliate_request_code: {
        Args: { _code: string }
        Returns: Database["public"]["Tables"]["affiliate_code_requests"]["Row"]
      }
      affiliate_bind_fee: {
        Args: { _env: string; _session: string; _user: string }
        Returns: undefined
      }
      affiliate_fee_paid: {
        Args: { _env: string; _session: string; _user: string }
        Returns: string
      }
      affiliate_decide_code: {
        Args: { _approve: boolean; _by: string; _request: string }
        Returns: Database["public"]["Tables"]["affiliate_code_requests"]["Row"]
      }
      claim_introducer: {
        Args: { _code: string }
        Returns: string | null
      }
      my_introducer: {
        Args: Record<PropertyKey, never>
        Returns: { code: string; first_name: string; since: string }[]
      }
      order_credit_introducer: {
        Args: { _order: string }
        Returns: string | null
      }
      submit_enquiry: {
        Args: { _company: string; _email: string; _message: string; _name: string; _phone: string; _type: string }
        Returns: string
      }
      affiliate_monthly: { Args: { _month: string }; Returns: Json }
      affiliate_public: {
        Args: { _code: string }
        Returns: {
          code: string
          customer_discount: number
        }[]
      }
      affiliate_record_payout: {
        Args: { _affiliate: string; _by: string; _reference: string }
        Returns: {
          affiliate_id: string
          amount: number
          id: string
          paid_at: string
          paid_by: string
          reference: string
        }
        SetofOptions: {
          from: "*"
          to: "affiliate_payouts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      affiliate_register: {
        Args: {
          _code: string
          _full_name: string
          _phone: string
          _plan: string
          _social: string
        }
        Returns: {
          admin_note: string
          approved_at: string | null
          approved_by: string | null
          bank_account_name: string
          bank_account_number: string
          bank_name: string
          code: string
          code_set_at: string
          fee_environment: string | null
          fee_paid_at: string | null
          fee_session_id: string | null
          membership_until: string | null
          commission_rate: number
          created_at: string
          customer_discount: number
          email: string
          full_name: string
          id: string
          phone: string
          promotion_plan: string
          social_handle: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "affiliates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      affiliate_release_due: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      affiliate_save_bank: {
        Args: { _account_name: string; _account_number: string; _bank: string }
        Returns: undefined
      }
      affiliate_track_click: { Args: { _code: string }; Returns: undefined }
      attach_affiliate_to_order: {
        Args: { _code: string; _order_number: string }
        Returns: number
      }
      attach_voucher_to_order: {
        Args: { _code: string; _order_number: string }
        Returns: number
      }
      code_is_free: { Args: { _code: string }; Returns: boolean }
      guarded_place_order: { Args: { _proof: string }; Returns: string }
      next_order_number: { Args: Record<PropertyKey, never>; Returns: string }
      place_order: { Args: Record<PropertyKey, never>; Returns: string }
      rate_limit_clear: {
        Args: { _bucket: string; _key: string }
        Returns: undefined
      }
      rate_limit_count: {
        Args: { _bucket: string; _key: string; _window_seconds: number }
        Returns: number
      }
      rate_limit_hit: {
        Args: {
          _bucket: string
          _key: string
          _max: number
          _window_seconds: number
        }
        Returns: boolean
      }
      voucher_check: {
        Args: { _code: string }
        Returns: {
          applies_to: string
          code: string
          discount: number
          offer_type: string
          offer_value: number
        }[]
      }
      voucher_discount_for: {
        Args: {
          _items: Json
          _total: number
          _user: string
          _voucher: Omit<
            Database["public"]["Tables"]["vouchers"]["Row"],
            Database["public"]["Tables"]["vouchers"]["ComputedFields"]
          >
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
