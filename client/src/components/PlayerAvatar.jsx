const COLORS = [
  'bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500',
  'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500',
  'bg-orange-500', 'bg-cyan-500'
]

export default function PlayerAvatar({ name, size = 'md', className = '' }) {
  const initial = (name || '?')[0].toUpperCase()
  const colorIdx = (name || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % COLORS.length
  const sizeClass = size === 'lg' ? 'w-14 h-14 text-xl' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm'

  return (
    <div className={`${sizeClass} ${COLORS[colorIdx]} rounded-full flex items-center justify-center font-bold text-white shrink-0 ${className}`}>
      {initial}
    </div>
  )
}
