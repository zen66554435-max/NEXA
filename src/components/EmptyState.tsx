import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type Props = {
  icon?: LucideIcon;
  title: string;
  desc?: string;
  action?: ReactNode;
  className?: string;
};

export default function EmptyState({ icon: Icon, title, desc, action, className = '' }: Props) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 px-6 py-14 text-center ${className}`}>
      {Icon && (
        <div className="gold-hairline flex size-14 items-center justify-center rounded-2xl bg-white/[0.03]">
          <Icon className="size-6 text-gold-300" />
        </div>
      )}
      <h3 className="text-base font-semibold text-zinc-100">{title}</h3>
      {desc && <p className="max-w-sm text-sm leading-relaxed text-zinc-400">{desc}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
