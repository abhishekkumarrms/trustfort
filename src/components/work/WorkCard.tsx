import { Link } from 'react-router'
import type { Work } from '@/data/works'
import './WorkCard.css'

interface WorkCardProps {
  work: Work
}

export function WorkCard({ work }: WorkCardProps) {
  return (
    <Link to={`/works/${work.slug}`} className="work-card">
      <span className="work-card__category">{work.category}</span>
      <h3 className="work-card__title">{work.title}</h3>
    </Link>
  )
}
