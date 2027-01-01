import { Link } from 'react-router-dom'

// Round photo, or the initials when there is no photo
export function Avatar({ person, big }) {
  const initials = (person.first_name.slice(0, 1) + person.last_name.slice(0, 1)).toUpperCase()
  const photo = person.photo_url && { backgroundImage: `url("${person.photo_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
  return <span className={`ui-avatar ${big ? 'big' : ''}`} style={photo || undefined}>{!photo && initials}</span>
}

// One small card with an icon, a label and a number
export function Stat({ to, tone, icon, label, value, color, children }) {
  const inside = (
    <>
      <span className={`ui-stat-icon ${tone}`}><i className={icon} /></span>
      <span className="ui-stat-text">
        <span className="ui-stat-label">{label}</span>
        {children ?? <span className="ui-stat-value" style={{ color }}>{value}</span>}
      </span>
    </>
  )
  return to ? <Link className="ui-stat" to={to}>{inside}</Link> : <div className="ui-stat">{inside}</div>
}
