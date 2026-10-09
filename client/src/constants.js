export const STATUSES = [
  { id: 'wishlist', label: 'Wishlist', color: '#8b5cf6' },
  { id: 'applied', label: 'Applied', color: '#3b82f6' },
  { id: 'interview', label: 'Interview', color: '#f59e0b' },
  { id: 'offer', label: 'Offer', color: '#10b981' },
  { id: 'rejected', label: 'Rejected', color: '#ef4444' },
]

export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label ?? id
