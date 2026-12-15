'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '@teamup/ui/react';

const CLE = 'tu-regie-repli:';

/**
 * Un outil secondaire de la régie, replié par défaut (lot B, 2026-12-15) : la colonne du pilotage
 * garde l'aperçu, le volume et le programme sous les yeux. Le navigateur retient l'ouverture de
 * chaque repli (`localStorage`) : un animateur qui garde les scènes ouvertes les retrouve
 * ouvertes au rechargement, à la page suivante et à la soirée suivante. `data-pret` dit que
 * l'ouverture retenue est posée (avant, une touche sur le titre pourrait la défaire).
 */
export function Repli({
  nom,
  titre,
  className,
  children,
}: {
  nom: string;
  titre: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const repli = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const element = repli.current;
    if (!element) return;
    try {
      if (localStorage.getItem(CLE + nom) === '1') element.open = true;
    } catch {
      // Stockage refusé (navigation privée stricte) : le repli reste fermé.
    }
    element.dataset['pret'] = '';
  }, [nom]);

  return (
    <details
      ref={repli}
      className={cx('tu-regie-repli', className)}
      data-testid={`repli-${nom}`}
      onToggle={(e) => {
        try {
          localStorage.setItem(CLE + nom, e.currentTarget.open ? '1' : '0');
        } catch {
          // Rien à retenir sans stockage.
        }
      }}
    >
      <summary className="tu-regie__section-title tu-regie-repli__titre">{titre}</summary>
      <div className="tu-regie-repli__corps">{children}</div>
    </details>
  );
}
