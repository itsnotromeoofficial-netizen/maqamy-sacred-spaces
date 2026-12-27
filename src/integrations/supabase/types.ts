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
          approved_by: string | null
          assigned_to: string | null
          created_at: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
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
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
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
        }
        Update: {
          approved_by?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_address?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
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
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "admin_accounts"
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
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
