'use client';

import type { CSSProperties } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { Wordmark } from '@teamup/ui/react';
import { Habillage } from '@/ecran/Habillage';
import { Pictogramme } from '@/ecran/Pictogrammes';
import { ReponseExpliquee } from '@/ecran/ReponseExpliquee';
import { useEchelleScene } from '@/ecran/useEchelleScene';
import { MESSAGES } from '@/i18n/messages';
import { VISUELS, type Visuel } from '@/lib/reponses-expliquees';
import { Ronds } from '@/marque/Ronds';
import './explication-kit.css';

const fr = (texte: string) => [{ langue: 'fr' as const, texte }];

export function KitExplication({
  jeu,
  visuel,
  decor,
  tous,
}: {
  jeu: string;
  visuel: Visuel;
  decor: boolean;
  tous: boolean;
}) {
  const [cadre, echelle] = useEchelleScene('contenir', 1);
  return (
    <div
      ref={cadre}
      className="tu-stage-cadre"
      style={{ '--tu-stage-echelle': echelle } as CSSProperties}
    >
      <NextIntlClientProvider locale="fr" messages={MESSAGES.fr}>
        <div className="tu-stage tu-stage--projete tu-stage--habillage" lang="fr">
          <Habillage ronds={false} decor={decor ? 'plan' : null} />
          {tous ? (
            <ul className="tu-kit-pictos">
              {VISUELS.map((v) => (
                <li key={v}>
                  <span className="tu-reponse-expliquee__picto">
                    <Pictogramme nom={v} />
                  </span>
                  {v}
                </li>
              ))}
            </ul>
          ) : jeu === 'surenchere' ? (
            <ReponseExpliquee
              tete="Un thème d’essai"
              explication={fr(
                'Une explication d’essai, de la longueur d’un vrai texte : deux ou trois phrases qui disent pourquoi ces réponses étaient attendues, et ce qu’il faut en retenir.',
              )}
              visuel={visuel}
              attendues={[
                { libelle: 'Première réponse', trouvee: true },
                { libelle: 'Deuxième réponse', trouvee: false },
                { libelle: 'Une troisième, un peu plus longue', trouvee: true },
                { libelle: 'Quatrième', trouvee: false },
                { libelle: 'Cinquième réponse', trouvee: true },
                { libelle: 'Sixième', trouvee: false },
              ]}
              compter
              cle="surenchere"
            />
          ) : (
            <ReponseExpliquee
              tete="Question 2 / 6"
              reponse={{ lettre: 'B', textes: fr('Une réponse d’essai') }}
              explication={fr(
                'Une explication d’essai, de la longueur d’un vrai texte : la bonne réponse, puis pourquoi, en deux phrases que la salle lit de loin.',
              )}
              visuel={jeu === 'sans-visuel' ? null : visuel}
              cle={`${jeu}:${visuel}`}
            />
          )}
          <span className="tu-stage__insta">@teamup_officiel</span>
          <span className="tu-marque tu-stage__picto">
            <Ronds mode="coin" />
            <Wordmark className="tu-stage__nom" />
          </span>
        </div>
      </NextIntlClientProvider>
    </div>
  );
}
