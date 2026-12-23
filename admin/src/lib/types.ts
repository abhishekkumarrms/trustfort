export type FieldKind =
  | 'text' | 'textarea' | 'lines' | 'email' | 'url' | 'link' | 'slug' | 'number' | 'bool' | 'select' | 'date'
  | 'image' | 'video' | 'document' | 'media' | 'crop' | 'ref' | 'refs' | 'strings' | 'list' | 'richtext'

/** One editable field, as described by the API. */
export interface FieldDef {
  name: string
  label: string
  kind: FieldKind
  default: unknown
  required?: boolean
  min?: number
  max?: number
  step?: number
  help?: string
  group?: string
  item_label?: string
  resource?: string
  half?: boolean
  options?: { value: string; label: string }[]
  fields?: FieldDef[]
}

export type Data = Record<string, unknown>

export interface Media {
  id: string
  kind: 'image' | 'video' | 'document'
  status: 'uploaded' | 'processing' | 'ready' | 'failed'
  filename: string
  alt: string
  mime: string
  size: number
  width: number | null
  height: number | null
  duration: number | null
  error: string | null
  is_public: boolean
  folder: { id: string; name: string } | null
  created_at: string
  updated_at: string
  thumbnail: string | null
  public: {
    url: string
    poster?: string | null
    sources?: { url: string; mime: string; profile: string; width: number }[]
  } | null
  variants: { profile: string; mime: string; width: number | null; height: number | null; size: number }[]
  parent_id: string | null
  usage?: { type: string; name: string }[]
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pages: number
}

export interface SectionSummary {
  key: string
  name: string
  help: string
  editor: string
  movable: boolean
  hideable: boolean
  is_visible: boolean
  is_live: boolean
  has_changes: boolean
  published_at: string | null
  updated_at: string
  version: number
}

export interface SectionDetail extends SectionSummary {
  page: { slug: string; name: string; path: string }
  fields: FieldDef[]
  data: Data
  published: Data | null
}

export type Status = 'draft' | 'published' | 'scheduled' | 'archived'

export interface ItemRow {
  id: string
  title: string
  thumbnail: string | null
  updated_at: string
  can_edit: boolean
  slug?: string
  category?: string
  client_name?: string
  company?: string
  industry?: string
  role?: string
  is_featured?: boolean
  is_approved?: boolean
  status?: Status
  published_at?: string | null
  has_changes?: boolean
}

export interface ItemDetail extends ItemRow {
  data: Data
  fields: FieldDef[]
  version?: number
  live_path?: string | null
  can_publish?: boolean
}

export interface Account {
  user: { id: string; name: string; email: string; role: { key: string; name: string }; must_change_password: boolean }
  permissions: string[]
  csrf_token: string
  site_url: string
}
