import type { CSSProperties, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { metalCardHandlers } from '../../utils/metal-card';
import { planTheme, planThemeStyle } from '../../utils/plan-theme';
import styles from './PlanCard.module.css';

interface PlanCardProps {
  name: string;
  description?: string;
  price: string;
  priceNote?: string;
  features: string[];
  /** Color base elegido por el administrador; sin él se usa el del plan anterior. */
  color?: string | null;
  /** Tarjeta animada con reflejo metálico, o tarjeta normal. */
  metallic?: boolean | null;
  code?: string;
  badge?: string;
  highlighted?: boolean;
  /** Posición en la grilla: escalona la entrada y el reflejo. */
  index?: number;
  children?: ReactNode;
}

export function PlanCard({
  name,
  description,
  price,
  priceNote,
  features,
  color,
  metallic,
  code,
  badge,
  highlighted,
  index = 0,
  children,
}: PlanCardProps) {
  const theme = planTheme(color, metallic, code);
  return (
    <article
      className={styles.planCard}
      data-metal={theme.metallic || undefined}
      data-highlighted={highlighted || undefined}
      style={{ ...planThemeStyle(theme), '--plan-index': index } as CSSProperties}
      {...(theme.metallic ? metalCardHandlers : {})}
    >
      {badge && <span className={styles.badge}>{badge}</span>}
      <h2>{name}</h2>
      {description && <p>{description}</p>}
      <div className={styles.price}>
        {price}
        {priceNote && <small>{priceNote}</small>}
      </div>
      <ul className={styles.features}>
        {features.map((feature) => (
          <li key={feature}>
            <Check aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>
      {children && <div className={styles.actions}>{children}</div>}
    </article>
  );
}
