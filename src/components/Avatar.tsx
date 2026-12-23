type Props = {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  ring?: boolean;
};

const palette = ['#F0257C', '#8B3FE8', '#FF8A3D', '#C9A465', '#38BDF8', '#34D399'];

function initials(name?: string | null) {
  if (!name) return 'N';
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '');
}

export default function Avatar({ src, name, size = 40, className = '', ring = false }: Props) {
  const text = initials(name).toUpperCase();
  const color = palette[(name || '').length % palette.length];
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${
        ring ? 'ring-2 ring-brand-pink/70' : 'ring-1 ring-white/10'
      } ${className}`}
      style={{ width: size, height: size, backgroundColor: color }}
    >
      {src ? (
        <img
          src={src}
          alt={name || ''}
          className="size-full object-cover"
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : (
        <span className="font-semibold text-white" style={{ fontSize: Math.max(11, size * 0.36) }}>
          {text || 'N'}
        </span>
      )}
    </span>
  );
}
