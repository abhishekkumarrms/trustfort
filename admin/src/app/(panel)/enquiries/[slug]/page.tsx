'use client'
import { useParams } from 'next/navigation'
import { EnquiryDetail } from '@/components/enquiries/detail'
import { EnquiryList } from '@/components/enquiries/list'

export default function EnquiriesPage() {
  const { slug } = useParams<{ slug: string }>()
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(slug) ? <EnquiryDetail id={slug} /> : <EnquiryList key={slug} kind={slug} />
}
