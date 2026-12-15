import type { ReactNode } from 'react';
import { cx, teamModifier } from '@teamup/ui/react';
import { formatChrono, PALIERS, type VisuelExplication } from '@teamup/game';

/**
 * Le décor de chaque carte d'explication (lot 12) : silhouettes, écran, quadrants,
 * téléphone, gobelet… Aucun texte à traduire ici, seulement des lettres de réponse et des
 * nombres ; la phrase de la carte porte le sens. Équipes 1, 3, 4 et 6 : jamais le corail.
 */

const EQUIPES = [1, 3, 4, 6] as const;

function Perso({
  equipe,
  className,
}: {
  equipe?: number | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      className={cx('tu-expl-perso', equipe !== undefined && teamModifier(equipe), className)}
    />
  );
}

/** Une rangée d'invités, de couleurs d'équipes mêlées. */
function Salle({ n, debout = [] }: { n: number; debout?: number[] }) {
  return (
    <div className="tu-expl-groupe">
      {Array.from({ length: n }, (_, i) =>
        debout.includes(i) ? (
          <Perso key={i} equipe={EQUIPES[i % EQUIPES.length]} className="tu-expl-se-leve" />
        ) : (
          <Perso key={i} className="tu-expl-perso--assis tu-expl-perso--eteint" />
        ),
      )}
    </div>
  );
}

/** Une équipe en file : `n` silhouettes de la même couleur. */
function Equipe({ n, equipe = 1, className }: { n: number; equipe?: number; className?: string }) {
  return (
    <div className={cx('tu-expl-groupe', className)}>
      {Array.from({ length: n }, (_, i) => (
        <Perso key={i} equipe={equipe} />
      ))}
    </div>
  );
}

const LETTRES = ['A', 'B', 'C', 'D'] as const;

/** Un jeton du Quiz en mode jetons : un disque ambre (équipe 4), jamais le corail. */
function Jetons({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cx('tu-expl-jetons tu-expl-suite', className)}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={cx('tu-expl-jeton', teamModifier(4))} />
      ))}
    </span>
  );
}

function Quadrants({
  bonne,
  joueurs = false,
  jetons,
}: {
  /** Index de la bonne réponse, une fois révélée. */
  bonne?: number;
  /** Des invités placés dans les zones. */
  joueurs?: boolean;
  /** Mode jetons : les jetons posés sur chaque réponse. */
  jetons?: readonly number[];
}) {
  return (
    <ul className="tu-expl-quadrants">
      {LETTRES.map((lettre, i) => (
        <li
          key={lettre}
          className={cx(
            'tu-expl-quadrants__zone',
            bonne !== undefined &&
              (i === bonne ? 'tu-expl-quadrants__zone--bonne' : 'tu-expl-quadrants__zone--fausse'),
          )}
        >
          {lettre}
          {joueurs && (
            <span className="tu-expl-groupe tu-expl-suite">
              <Perso equipe={EQUIPES[i]} />
              <Perso equipe={EQUIPES[(i + 1) % EQUIPES.length]} />
            </span>
          )}
          {(jetons?.[i] ?? 0) > 0 && <Jetons n={jetons![i]!} />}
        </li>
      ))}
    </ul>
  );
}

function Telephone({ children }: { children: ReactNode }) {
  return <div className="tu-expl-telephone">{children}</div>;
}

/** La grille du Portrait mystère : 25 cartes sans texte, la cible et la carte noire en couleur. */
function Grille({ cible, noire }: { cible?: number; noire?: number }) {
  return (
    <div className="tu-expl-grille">
      {Array.from({ length: 25 }, (_, i) => (
        <span
          key={i}
          className={cx(
            'tu-expl-grille__case',
            i === cible && 'tu-expl-grille__case--cible tu-expl-pulse',
            i === noire && 'tu-expl-grille__case--noire tu-expl-pulse',
          )}
        />
      ))}
    </div>
  );
}

/**
 * Des mots tapés, en traits sans texte (la phrase de la carte porte le sens) : `rayes` donne les
 * rangs des mots rayés par l'animateur.
 */
function Mots({
  n,
  rayes = [],
  className,
}: {
  n: number;
  rayes?: readonly number[];
  className?: string;
}) {
  return (
    <span className={cx('tu-expl-mots', className)}>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={cx('tu-expl-mot', rayes.includes(i) && 'tu-expl-mot--raye')}
          style={{ inlineSize: `${[70, 100, 55, 85, 65, 90][i % 6]}%` }}
        />
      ))}
    </span>
  );
}

/** Les mots de chaque équipe, une carte à sa couleur. */
const LISTES = [
  { equipe: 1, n: 4, rayes: [2] },
  { equipe: 3, n: 6, rayes: [] },
  { equipe: 4, n: 3, rayes: [] },
  { equipe: 6, n: 5, rayes: [1] },
] as const;

function Photo({ equipe, className }: { equipe: number; className?: string }) {
  return <span className={cx('tu-expl-photo', teamModifier(equipe), className)} />;
}

function Duellistes({ milieu }: { milieu: ReactNode }) {
  return (
    <>
      <Perso equipe={1} className="tu-expl-perso--grand" />
      {milieu}
      <Perso equipe={3} className="tu-expl-perso--grand" />
    </>
  );
}

function Table({ elu = false }: { elu?: boolean }) {
  return (
    <div className="tu-expl-table">
      <span className={cx('tu-expl-objet', teamModifier(4))} />
      <span
        className={cx(
          'tu-expl-objet tu-expl-objet--rond',
          teamModifier(6),
          elu && 'tu-expl-objet--elu tu-expl-pulse',
        )}
      />
      <span className={cx('tu-expl-objet', teamModifier(3))} />
    </div>
  );
}

const VISUELS: Record<VisuelExplication, () => ReactNode> = {
  // ---- Points communs
  'equipe-dos': () => (
    <>
      <div className="tu-expl-ecran">?</div>
      <Equipe n={4} className="tu-expl-suite" />
    </>
  ),
  'ecran-cache': () => (
    <>
      <div className="tu-expl-ecran">
        <span className="tu-expl-ecran__rideau" />
      </div>
      <Salle n={6} />
    </>
  ),
  'salle-debout': () => (
    <>
      <Equipe n={3} />
      <Salle n={7} debout={[1, 3, 4]} />
    </>
  ),
  paliers: () => <Paliers />,
  'paliers-durees': () => <Paliers durees />,

  // ---- Quiz
  quadrants: () => <Quadrants />,
  zones: () => <Quadrants joueurs />,
  telephone: () => (
    <Telephone>
      {LETTRES.map((l, i) => (
        <span
          key={l}
          className={cx(
            'tu-expl-telephone__touche',
            i === 2 && 'tu-expl-telephone__touche--choisie tu-expl-pulse',
          )}
        >
          {l}
        </span>
      ))}
    </Telephone>
  ),
  elimine: () => <Quadrants joueurs bonne={2} />,
  survivants: () => (
    <>
      <Equipe n={3} equipe={3} className="tu-expl-suite" />
      <span className="tu-expl-points">×100</span>
    </>
  ),
  // Quatre joueurs dans la plus grande équipe : quatre jetons au téléphone du capitaine.
  'jetons-capitaine': () => (
    <>
      <Equipe n={4} equipe={1} className="tu-expl-suite" />
      <span className="tu-expl-fleche">→</span>
      <Telephone>
        <Jetons n={4} className="tu-expl-jetons--telephone" />
      </Telephone>
    </>
  ),
  repartition: () => <Quadrants jetons={[3, 1, 0, 0]} />,
  'jetons-perdus': () => <Quadrants jetons={[3, 1, 0, 0]} bonne={0} />,
  'jetons-restants': () => (
    <>
      <Jetons n={3} />
      <span className="tu-expl-points">×100</span>
    </>
  ),

  // ---- Surenchère
  champions: () => (
    <div className="tu-expl-groupe tu-expl-suite">
      {EQUIPES.map((e) => (
        <Perso key={e} equipe={e} className="tu-expl-perso--grand" />
      ))}
    </div>
  ),
  encheres: () => (
    <>
      <Perso equipe={1} className="tu-expl-perso--grand" />
      <div className="tu-expl-groupe tu-expl-suite">
        <span className="tu-expl-bulle">5 !</span>
        <span className="tu-expl-bulle">7 !</span>
        <span className="tu-expl-bulle">9 !</span>
      </div>
      <Perso equipe={4} className="tu-expl-perso--grand" />
    </>
  ),
  chrono: () => (
    <>
      <Perso equipe={4} className="tu-expl-perso--grand tu-expl-mime" />
      <span className="tu-expl-anneau" />
    </>
  ),
  verdict: () => (
    <div className="tu-expl-groupe tu-expl-suite">
      <span className="tu-expl-points">+100</span>
      <span className="tu-expl-points tu-expl-points--discret">+20</span>
    </div>
  ),

  // ---- Surenchère en mode téléphones (2026-11-08)
  'sujet-capitaines': () => (
    <>
      <div className="tu-expl-ecran">?</div>
      <span className="tu-expl-fleche">→</span>
      <div className="tu-expl-groupe tu-expl-suite">
        {EQUIPES.slice(0, 3).map((e) => (
          <span key={e} className="tu-expl-repere">
            <Perso equipe={e} className="tu-expl-perso--grand" />
            <span className="tu-expl-telephone tu-expl-telephone--petit" />
          </span>
        ))}
      </div>
    </>
  ),
  'saisie-mots': () => (
    <>
      <Equipe n={3} equipe={3} />
      <span className="tu-expl-bulle tu-expl-pulse">• • •</span>
      <Telephone>
        <Mots n={5} className="tu-expl-suite" />
      </Telephone>
    </>
  ),
  'compteurs-mots': () => (
    <>
      <div className="tu-expl-ecran">
        <span className="tu-expl-ecran__rideau" />
      </div>
      <div className="tu-expl-groupe tu-expl-suite">
        {LISTES.map(({ equipe, n }) => (
          <span key={equipe} className={cx('tu-expl-compteur', teamModifier(equipe))}>
            {n}
          </span>
        ))}
      </div>
    </>
  ),
  'listes-mots': () => (
    <div className="tu-expl-groupe tu-expl-suite">
      {LISTES.map(({ equipe, n, rayes }) => (
        <span key={equipe} className={cx('tu-expl-liste', teamModifier(equipe))}>
          <Mots n={n} rayes={rayes} />
        </span>
      ))}
    </div>
  ),
  'podium-mots': () => (
    <div className="tu-expl-groupe tu-expl-suite">
      <span className="tu-expl-points">+100</span>
      <span className="tu-expl-points tu-expl-points--discret">+60</span>
      <span className="tu-expl-points tu-expl-points--discret">+30</span>
    </div>
  ),

  // ---- Mime
  file: () => <Equipe n={5} equipe={6} className="tu-expl-suite" />,
  mot: () => (
    <>
      <span className="tu-expl-bulle">• • •</span>
      <Perso equipe={6} className="tu-expl-perso--grand tu-expl-mime" />
      <span className="tu-expl-fleche">→</span>
      <Perso equipe={6} className="tu-expl-perso--grand" />
    </>
  ),
  chaine: () => (
    <div className="tu-expl-groupe tu-expl-suite">
      <Perso equipe={6} className="tu-expl-mime" />
      <span className="tu-expl-fleche">→</span>
      <Perso equipe={6} />
      <span className="tu-expl-fleche tu-expl-fleche--pointillee">⇢</span>
      <Perso equipe={6} className="tu-expl-mime" />
      <span className="tu-expl-fleche">→</span>
    </div>
  ),
  annonce: () => (
    <>
      <Equipe n={4} equipe={6} />
      <span className="tu-expl-bulle tu-expl-pulse">!</span>
      <span className="tu-expl-points">+100</span>
    </>
  ),

  // ---- Ciné-mime (2026-11-20) : le groupe 1 face à l'écran, les autres dos tourné (estompés).
  // Depuis le 2026-12-15, chaque groupe porte son numéro, comme à l'écran et sur le téléphone.
  'groupes-cine': () => (
    <>
      <div className="tu-expl-ecran">▶</div>
      <div className="tu-expl-groupe tu-expl-suite">
        {[1, 2, 3].map((numero) => (
          <div key={numero} className="tu-expl-groupe-numero">
            <span className="tu-expl-groupe-numero__chiffre">{numero}</span>
            <div className="tu-expl-groupe">
              <Perso equipe={3} className={numero > 1 ? 'tu-expl-perso--eteint' : undefined} />
              <Perso equipe={3} className={numero > 1 ? 'tu-expl-perso--eteint' : undefined} />
            </div>
          </div>
        ))}
      </div>
    </>
  ),
  'scene-muette': () => (
    <>
      <div className="tu-expl-ecran">
        <span className="tu-expl-pulse">▶</span>
      </div>
      <span className="tu-expl-bulle tu-expl-sans-son">♪</span>
      <Equipe n={2} equipe={3} />
    </>
  ),
  'chaine-cine': () => (
    <div className="tu-expl-groupe tu-expl-suite">
      <Perso equipe={3} className="tu-expl-mime" />
      <Perso equipe={3} className="tu-expl-mime" />
      <span className="tu-expl-fleche">→</span>
      <Perso equipe={3} className="tu-expl-mime" />
      <Perso equipe={3} className="tu-expl-mime" />
      <span className="tu-expl-fleche">→</span>
      <Perso equipe={3} />
      <Perso equipe={3} />
    </div>
  ),
  'film-cine': () => (
    <>
      <Equipe n={2} equipe={3} />
      <span className="tu-expl-bulle tu-expl-pulse">!</span>
      <span className="tu-expl-points">+100</span>
    </>
  ),
  'scene-son': () => (
    <>
      <div className="tu-expl-ecran">
        <span className="tu-expl-notes tu-expl-pulse">♪ ♫ ♪</span>
      </div>
      <Salle n={6} debout={[0, 1, 2, 3, 4, 5]} />
    </>
  ),

  // ---- Photo challenge
  capitaine: () => (
    <>
      <Perso equipe={4} className="tu-expl-perso--grand" />
      <Telephone>
        <span className="tu-expl-telephone__photo tu-expl-pulse" />
      </Telephone>
    </>
  ),
  diaporama: () => (
    <div className="tu-expl-groupe tu-expl-suite">
      {EQUIPES.map((e) => (
        <Photo key={e} equipe={e} />
      ))}
    </div>
  ),
  gagnante: () => (
    <div className="tu-expl-groupe">
      {EQUIPES.map((e) => (
        <Photo
          key={e}
          equipe={e}
          className={e === 3 ? 'tu-expl-photo--gagnante' : 'tu-expl-photo--eteinte'}
        />
      ))}
    </div>
  ),
  'points-photo': () => (
    <>
      <Photo equipe={3} className="tu-expl-photo--gagnante" />
      <span className="tu-expl-points">+100</span>
    </>
  ),

  // ---- Blind test (2026-11-15)
  'ecoute-blind': () => (
    <>
      <div className="tu-expl-ecran">
        <span className="tu-expl-notes tu-expl-pulse">♪ ♫ ♪</span>
      </div>
      <Salle n={6} />
    </>
  ),
  buzzer: () => (
    <>
      <Equipe n={3} equipe={3} />
      <Telephone>
        <span className="tu-expl-telephone__touche tu-expl-telephone__touche--choisie tu-expl-pulse">
          BUZZ
        </span>
      </Telephone>
    </>
  ),
  'reponse-blind': () => (
    <>
      <Equipe n={3} equipe={3} className="tu-expl-suite" />
      <span className="tu-expl-bulle tu-expl-pulse">!</span>
      <span className="tu-expl-anneau" />
    </>
  ),
  bloquee: () => (
    <>
      <div className="tu-expl-groupe">
        {[0, 1, 2].map((i) => (
          <Perso key={i} equipe={1} className="tu-expl-perso--eteint" />
        ))}
      </div>
      <div className="tu-expl-ecran">
        <span className="tu-expl-notes tu-expl-pulse">♪ ♫ ♪</span>
      </div>
      <Equipe n={3} equipe={4} className="tu-expl-suite" />
    </>
  ),
  'points-blind': () => (
    <>
      <Equipe n={3} equipe={3} />
      <span className="tu-expl-points">+100</span>
    </>
  ),

  // ---- Portrait mystère (2026-11-18)
  'grille-portrait': () => (
    <div className="tu-expl-ecran">
      <Grille />
    </div>
  ),
  'indices-portrait': () => (
    <>
      <div className="tu-expl-ecran">
        <Grille />
      </div>
      <span className="tu-expl-bulle tu-expl-pulse">1</span>
      <span className="tu-expl-bulle">2</span>
      <span className="tu-expl-bulle">3</span>
    </>
  ),
  'vote-portrait': () => (
    <>
      <Equipe n={3} equipe={3} />
      <Telephone>
        <Grille cible={7} />
      </Telephone>
    </>
  ),
  'points-portrait': () => (
    <>
      <span className="tu-expl-points">+100</span>
      <span className="tu-expl-points tu-expl-points--petits">+60</span>
      <span className="tu-expl-points tu-expl-points--petits">+30</span>
    </>
  ),
  'carte-noire': () => (
    <>
      <div className="tu-expl-ecran">
        <Grille noire={13} />
      </div>
      <div className="tu-expl-groupe">
        {[0, 1, 2].map((i) => (
          <Perso key={i} equipe={4} className="tu-expl-perso--eteint" />
        ))}
      </div>
    </>
  ),

  // ---- Duels
  'duellistes-table': () => <Duellistes milieu={<Table />} />,
  musique: () => <Duellistes milieu={<span className="tu-expl-notes tu-expl-pulse">♪ ♫ ♪</span>} />,
  attrape: () => <Duellistes milieu={<Table elu />} />,
  'duellistes-gobelet': () => <Duellistes milieu={<span className="tu-expl-gobelet" />} />,
  'tete-epaule': () => (
    <>
      <span className="tu-expl-repere">
        <Perso equipe={1} className="tu-expl-perso--grand" />
        <span className="tu-expl-repere__point tu-expl-repere__point--tete" />
        <span className="tu-expl-repere__point tu-expl-repere__point--epaule" />
      </span>
      <span className="tu-expl-gobelet" />
      <span className="tu-expl-repere">
        <Perso equipe={3} className="tu-expl-perso--grand" />
        <span className="tu-expl-repere__point tu-expl-repere__point--tete" />
        <span className="tu-expl-repere__point tu-expl-repere__point--epaule" />
      </span>
    </>
  ),
  gobelet: () => (
    <Duellistes milieu={<span className="tu-expl-gobelet tu-expl-gobelet--saute" />} />
  ),
  'points-duel': () => (
    <>
      <Perso equipe={1} className="tu-expl-perso--grand" />
      <span className="tu-expl-points">+50</span>
    </>
  ),

  // ---- Tournoi du gobelet (2026-11-21)
  'tableau-tournoi': () => (
    <div className="tu-expl-tableau">
      {[8, 4, 2, 1].map((n) => (
        <div key={n} className="tu-expl-tableau__tour">
          {Array.from({ length: n }, (_, i) => (
            <Perso key={i} equipe={EQUIPES[i % EQUIPES.length]} />
          ))}
        </div>
      ))}
    </div>
  ),
  'postes-tournoi': () => (
    <div className="tu-expl-postes">
      {[1, 2, 3].map((n) => (
        <div key={n} className="tu-expl-poste">
          <span className="tu-expl-points tu-expl-points--petits">{n}</span>
          <div className="tu-expl-groupe">
            <Perso equipe={EQUIPES[n - 1]} />
            <span className="tu-expl-gobelet" />
            <Perso equipe={EQUIPES[n]} />
          </div>
        </div>
      ))}
    </div>
  ),
  'perdant-regie': () => (
    <>
      <Perso equipe={3} className="tu-expl-perso--grand tu-expl-perso--eteint" />
      <span className="tu-expl-fleche">→</span>
      <Perso className="tu-expl-perso--grand" />
    </>
  ),
};

/** Les trois paliers à l'échelle de leur durée, chacun de sa couleur ; avec `durees`, leur durée au format du chrono. */
function Paliers({ durees = false }: { durees?: boolean }) {
  return (
    <div className="tu-expl-paliers tu-expl-suite">
      {PALIERS.map((p, i) => (
        <div
          key={i}
          className={`tu-expl-paliers__palier tu-expl-paliers__palier--${i + 1}`}
          style={{ flexGrow: p.dureeS }}
        >
          {durees && <span className="tu-expl-paliers__duree">{formatChrono(p.dureeS)}</span>}×
          {p.multiplicateur}
          <span className="tu-expl-paliers__barre" />
        </div>
      ))}
    </div>
  );
}

export function VisuelCarte({ visuel }: { visuel: VisuelExplication }) {
  return (
    <div className="tu-expl-visuel" aria-hidden="true" data-visuel={visuel}>
      {VISUELS[visuel]()}
    </div>
  );
}
