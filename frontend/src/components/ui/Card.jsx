export default function Card({
  children,
  className = '',
  hoverable = false,
  ...props
}) {
  return (
    <div
      className={`
        bg-[var(--color-surface-alt)] border border-slate-700 rounded-xl p-6
        ${hoverable ? 'transition-colors duration-200 hover:bg-[var(--color-surface-hover)]' : ''}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
