import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ''

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Photo = {
  id: string
  slug: string
  title: string
  description: string | null
  photographer: string
  image_url: string
  thumb_url: string | null
  medium_url: string | null
  width: number | null
  height: number | null
  orientation: 'landscape' | 'portrait' | 'square' | null
  dominant_color: string | null
  camera: string | null
  lens: string | null
  iso: number | null
  shutter_speed: string | null
  aperture: string | null
  focal_length: string | null
  location: string | null
  country: string | null
  price_digital: number
  price_print: number
  is_featured: boolean
  is_bestseller: boolean
  is_limited: boolean
  edition_size: number | null
  edition_sold: number | null
  print_available: boolean
  download_available: boolean
  tags: string[]
  alt_text: string | null
  view_count: number
  like_count: number
  created_at: string
}

export type Collection = {
  id: string
  slug: string
  name: string
  description: string | null
  cover_url: string | null
  sort_order: number
  photo_count: number
  created_at: string
}

export type Category = {
  id: string
  slug: string
  name: string
  type: string
  description: string | null
  cover_url: string | null
  photo_count: number
  sort_order: number
}

export type Frame = {
  id: string
  slug: string
  name: string
  description: string | null
  price_modifier: number
  sort_order: number
}

export type PrintSize = {
  id: string
  label: string
  width_cm: number | null
  height_cm: number | null
  width_in: number | null
  height_in: number | null
  price_modifier: number
  sort_order: number
}

export type JournalPost = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  body: string | null
  cover_url: string | null
  category: string
  author: string
  published: boolean
  published_at: string | null
  created_at: string
}
