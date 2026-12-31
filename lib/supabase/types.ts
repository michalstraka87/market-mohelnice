export type PriceType = 'free' | 'symbolic' | 'fixed' | 'negotiable'
export type SymbolicPrice = 'cokolada' | 'kava' | 'pivo' | 'lahvac' | 'banany' | 'ovoce' | 'buchta' | 'vlastni'

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          full_name: string
          city: string
          avatar_url: string | null
          bio: string | null
          preferred_transfer_location: string | null
          preferred_transfer_lat: number | null
          preferred_transfer_lng: number | null
          is_verified: boolean
          is_admin: boolean
          is_blocked: boolean
          rating_avg: number
          rating_count: number
          created_at: string
        }
        Insert: {
          id: string
          full_name: string
          city?: string
          avatar_url?: string | null
          bio?: string | null
          preferred_transfer_location?: string | null
          preferred_transfer_lat?: number | null
          preferred_transfer_lng?: number | null
          is_verified?: boolean
          is_admin?: boolean
          is_blocked?: boolean
          rating_avg?: number
          rating_count?: number
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['users']['Insert']>
        Relationships: []
      }
      user_phones: {
        Row: {
          user_id: string
          phone: string | null
        }
        Insert: {
          user_id: string
          phone?: string | null
        }
        Update: Partial<Database['public']['Tables']['user_phones']['Insert']>
        Relationships: []
      }
      listings: {
        Row: {
          id: string
          user_id: string
          title: string
          description: string
          category: string
          price_type: PriceType
          price_amount: number | null
          price_text: string | null
          photos: string[]
          transfer_location: string | null
          location_lat: number | null
          location_lng: number | null
          is_active: boolean
          is_sold: boolean
          expires_at: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          description: string
          category: string
          price_type: PriceType
          price_amount?: number | null
          price_text?: string | null
          photos?: string[]
          transfer_location?: string | null
          location_lat?: number | null
          location_lng?: number | null
          is_active?: boolean
          is_sold?: boolean
          expires_at?: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['listings']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'listings_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      ratings: {
        Row: {
          id: string
          rater_id: string
          rated_id: string
          listing_id: string | null
          score: number
          comment: string | null
          created_at: string
        }
        Insert: {
          id?: string
          rater_id: string
          rated_id: string
          listing_id?: string | null
          score: number
          comment?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['ratings']['Insert']>
        Relationships: []
      }
      posts: {
        Row: {
          id: string
          user_id: string
          title: string
          text: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          text: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['posts']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'posts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      replies: {
        Row: {
          id: string
          post_id: string
          user_id: string
          text: string
          created_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id: string
          text: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['replies']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'replies_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'replies_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          }
        ]
      }
      reports: {
        Row: {
          id: string
          reporter_id: string
          target_type: 'listing' | 'post'
          target_id: string
          reason: string
          details: string | null
          status: 'open' | 'resolved' | 'dismissed'
          created_at: string
        }
        Insert: {
          id?: string
          reporter_id: string
          target_type: 'listing' | 'post'
          target_id: string
          reason: string
          details?: string | null
          status?: 'open' | 'resolved' | 'dismissed'
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['reports']['Insert']>
        Relationships: []
      }
    }
    Views: {}
    Functions: {
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
    }
    Enums: {
      price_type_enum: PriceType
      symbolic_price_enum: SymbolicPrice
    }
    CompositeTypes: {}
  }
}

export type UserRow = Database['public']['Tables']['users']['Row']
export type ListingRow = Database['public']['Tables']['listings']['Row']
export type RatingRow = Database['public']['Tables']['ratings']['Row']

export type PostRow = {
  id: string
  user_id: string
  title: string
  text: string
  created_at: string
}

export type ReplyRow = {
  id: string
  post_id: string
  user_id: string
  text: string
  created_at: string
}

export type PostWithUser = PostRow & {
  users: Pick<UserRow, 'full_name' | 'avatar_url'>
  replies: { count: number }[]
}

export type ReplyWithUser = ReplyRow & {
  users: Pick<UserRow, 'full_name' | 'avatar_url'>
}
export type ReportRow = Database['public']['Tables']['reports']['Row']

// Listing s připojeným profilem uživatele
export type ListingWithUser = ListingRow & {
  users: Pick<UserRow, 'id' | 'full_name' | 'avatar_url' | 'rating_avg' | 'rating_count' | 'city' | 'is_verified' | 'is_blocked'>
}
