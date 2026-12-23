import { Loader2 } from 'lucide-react';

type Props = {
  label?: string;
  className?: string;
  size?: number;
};

export default function Spinner({ label, className = '', size = 20 }: Props) {
  return (
    <div className={`flex items-center justify-center gap-2.5 text-sm text-zinc-400 ${className}`} role="status">
      <Loader2 className="animate-spin text-brand-pink" size={size} />
      {label && <span>{label}</span>}
    </div>
  );
}
