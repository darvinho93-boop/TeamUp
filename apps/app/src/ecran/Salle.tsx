'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { cx, Wordmark } from '@teamup/ui/react';
import { MESSAGES } from '@/i18n/messages';
import { fondDeLaScene, fondsDuProgramme } from '@/lib/fonds';
import { urlLogo } from '@/lib/logo';
import { FINALE, raccordFinale } from '@/lib/ouverture';
import type { EtatSalle, Scene as NomDeScene } from '@/lib/salle';
import { INTERLUDE_MS, sonsDeLaFinale } from '@/lib/sons';
import { IconeInstagram } from '@/marque/IconeInstagram';
import { INSTAGRAM } from '@/marque/instagram';
import { Pictogramme } from '@/marque/Pictogramme';
import { Ronds } from '@/marque/Ronds';
import { SalleContexte } from './SalleContexte';
import { Habillage } from './Habillage';
import { fondDeRonds } from '@/lib/habillage';
import { Bulles } from './Bulles';
import { FondDeScene } from './FondDeScene';
import { Finale } from './Finale';
import { Scene } from './Scenes';
import { PositionExtraitContexte, SonsContexte, useSons } from './sons/useSons';
import { useFondsDeLaSoiree } from './useFondsDeLaSoiree';
import { useFichiersLocaux } from './useFichiersLocaux';
import { ExtraitsContexte } from './VideoDeScene';
import { extraitsDuProgramme } from '@/lib/extraits';
import { DEPART_MUSIQUE_MS, entreeFairePart } from '@/lib/faire-part';
import { EntreeContexte, ThemeContexte, useThemeSoiree } from './faire-part/useThemeSoiree';
import { useUniversSoiree } from './univers/useUniversSoiree';
import { DecorFairePart, MarquesFairePart, variablesDuTheme } from './faire-part/DecorFairePart';

/** Après l'entrée à thème, le temps que ses dernières animations se posent. */
const MARGE_ENTREE_MS = 500;

/** Au plus ce temps-là, l'ouverture attend les fichiers du thème encore en chemin (2026-11-30). */
const ATTENTE_DU_THEME_MAX_MS = 30_000;
const SONDE_DU_THEME_MS = 100;

/** Les scènes qui portent déjà le logo en grand, ou l'invitation Instagram en entier. */
const LOGO_EN_GRAND = new Set<NomDeScene>(['ouverture', 'accueil', 'cloture']);
const PAGES_INSTAGRAM = new Set<NomDeScene>(['instagram', 'cloture']);

/**
 * L'écran de la salle, dans la première langue de la soirée quelle que soit celle du navigateur
 * qui l'affiche : c'est la langue de la salle, pas celle de l'animateur. Les contenus, eux, sont
 * dans toutes les langues de la soirée.
 */
export function Salle({
  etat,
  decalageMs,
  qrSvg,
  adresse,
  apercu = false,
  projete = false,
}: {
  etat: EtatSalle;
  decalageMs: number;
  qrSvg: string;
  adresse: string;
  /** Rendu réduit dans la régie : même composant, même contenu que l'écran projeté. */
  apercu?: boolean;
  /** L'écran commun : la scène à sa taille de référence, mise à l'échelle du projecteur. */
  projete?: boolean;
}) {
  const langue = etat.evenement.langues[0] ?? 'fr';
  const { scene, manche_id: mancheId } = etat.pilotage;
  // Le logo du partenaire de la soirée, s'il y en a un : en haut à gauche de toutes les scènes.
  const logoPartenaire = urlLogo(etat.evenement.logo_partenaire);
  // Les photos de fond des jeux, téléchargées d'avance ; celle du jeu en cours, pendant le jeu.
  const fonds = useFondsDeLaSoiree(fondsDuProgramme(etat));
  // Ciné-mime (2026-11-20) : les scènes à jouer, téléchargées dès l'ouverture de l'écran. Pas dans
  // l'aperçu de la régie, qui les lit en flux : une tablette n'a pas à garder cent Mo de vidéos.
  const extraits = useFichiersLocaux('extraits', apercu ? [] : extraitsDuProgramme(etat));
  const fondActuel = fondDeLaScene(etat);
  const urlFond = fondActuel ? (fonds.get(fondActuel) ?? null) : null;
  // Le thème de la soirée (2026-11-27), s'il y en a un : prêt quand tous ses fichiers sont là.
  // L'aperçu de la régie le montre, sans ses musiques.
  const { charge: theme, enChemin } = useThemeSoiree(etat.evenement.id, { sons: !apercu });
  // L'univers de la soirée (2026-12-04) : un décor et des sons, sans toucher à l'ouverture.
  const univers = useUniversSoiree(etat.evenement.id, { sons: !apercu });
  const themeRef = useRef(theme);
  const enCheminRef = useRef(enChemin);
  useEffect(() => {
    themeRef.current = theme;
    enCheminRef.current = enChemin;
  }, [theme, enChemin]);
  // L'habillage du plateau (2026-11-19) : actif sauf si la régie l'a retiré, jamais sous une
  // photo de fond, ni sur une soirée à thème (son papier et ses rinceaux habillent les scènes),
  // sauf à l'ouverture, qui reste celle de Team Up!.
  const habille = etat.habillage !== false && !urlFond && !(theme && scene !== 'ouverture');

  // Entre deux jeux, le logo passe en plein écran, par-dessus une scène déjà à jour. Seulement
  // si cet écran a vu le jeu arriver : ni au chargement, ni dans l'aperçu de la régie.
  const presente = scene === 'intro' ? mancheId : null;
  const [vue, setVue] = useState(presente);
  const [interlude, setInterlude] = useState<string | null>(null);
  if (presente !== vue) {
    setVue(presente);
    if (presente && !apercu) setInterlude(presente);
  }
  useEffect(() => {
    if (!interlude) return;
    const fin = setTimeout(() => setInterlude(null), INTERLUDE_MS);
    return () => clearTimeout(fin);
  }, [interlude]);

  // De l'ouverture à l'accueil, une passe finale forme le logo Team Up! par-dessus la page du QR
  // code, sans couper la cinématique : elle prend la boucle au vol tant qu'elle la suit à
  // l'identique, sinon la boucle va d'abord au bout de son cycle (`raccordFinale`). Seulement si cet écran a vu le passage : ni au chargement, ni dans l'aperçu, ni sans
  // mouvement (on arrive alors directement sur la page). La boucle est en CSS : elle a démarré
  // quand la scène d'ouverture a été montée.
  const debutBoucle = useRef(0);
  useEffect(() => {
    if (scene === 'ouverture') debutBoucle.current = performance.now();
  }, [scene]);
  const [sceneVue, setSceneVue] = useState(scene);
  const [passage, setPassage] = useState(0);
  const [finaleDe, setFinaleDe] = useState(0);
  const [depuisMs, setDepuisMs] = useState(0);
  const [debutMs, setDebutMs] = useState(0);
  const [termine, setTermine] = useState(0);
  // L'entrée à thème remplace la passe finale quand le thème est prêt au passage.
  const [entreeThemee, setEntreeThemee] = useState(false);
  // La scène du chargement : vue telle quelle, sans sa cinématique d'arrivée (la clôture).
  const [premiere, setPremiere] = useState(true);
  if (scene !== sceneVue) {
    setSceneVue(scene);
    setPremiere(false);
    const sansMouvement = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (sceneVue === 'ouverture' && scene === 'accueil' && !apercu && !sansMouvement)
      setPassage((n) => n + 1);
  }
  const enCours = scene === 'accueil' && passage > termine;
  const finDeBoucle = enCours && finaleDe < passage;
  const enFinale = enCours && finaleDe === passage;
  const sceneAffichee = finDeBoucle ? 'ouverture' : scene;
  // Le thème des scènes (T2, 2026-11-28) ne commence qu'après l'accueil : jusqu'à la bascule de
  // l'entrée, rien ne doit trahir la surprise. L'ouverture reste celle de Team Up!, et l'accueil à
  // thème a ses propres styles, dont le beige et le nom d'avant la bascule (vu le 2026-11-29 : les
  // rinceaux des hôtes paraissaient dès l'ouverture).
  const sceneAuTheme =
    theme !== null && sceneAffichee !== 'ouverture' && sceneAffichee !== 'accueil';

  // Les sons partent avec la passe finale, pas au clic : le lecteur du moment, pris au vol. Ils
  // visent, sur l'horloge audio, l'instant où la passe doit commencer (`departMs`), sur lequel ses
  // animations se calent aussi (2026-11-28) : un minuteur en retard ou un premier rendu lourd ne
  // décale plus l'un de l'autre.
  const jouerARef = useRef<ReturnType<typeof useSons>['jouerA']>(null);
  const jouerFairePartRef = useRef<ReturnType<typeof useSons>['jouerFairePart']>(null);
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);
  useEffect(() => {
    if (!passage) return;
    const minuteurs = new Set<ReturnType<typeof setTimeout>>();
    const lancer = () => {
      const maintenant = performance.now();
      const { attenteMs, depuisMs: depuis } = raccordFinale(maintenant - debutBoucle.current);
      const departMs = maintenant + attenteMs;
      // Soirée à thème : l'accueil se forme lui-même, sur la musique de ses hôtes, qui part là où
      // le QR code paraissait. Décidé une fois pour toutes au passage.
      const aTheme = themeRef.current;
      const minutage = aTheme ? entreeFairePart(aTheme.theme.reglages) : null;
      const duree = minutage ? minutage.fin + MARGE_ENTREE_MS : FINALE.fin;
      const debut = setTimeout(() => {
        setDepuisMs(depuis);
        setDebutMs(departMs);
        setEntreeThemee(minutage !== null);
        setFinaleDe(passage);
        // La régie a déjà quitté l'accueil : rien ne sonne sur la scène suivante (2026-11-29).
        if (sceneRef.current !== 'accueil') return;
        for (const pas of sonsDeLaFinale(depuis))
          jouerARef.current?.(pas.son, departMs + pas.apresMs - (pas.dansLeSonMs ?? 0));
        if (minutage) {
          // Avec une annonce (2026-11-29), le fond se tait quand le reel s'éteint, là où la musique
          // des hôtes partait, et la plume se cale sur son premier geste.
          const a = (instant: number) => departMs + instant - depuis;
          jouerFairePartRef.current?.(
            a(minutage.notes),
            minutage.annonce
              ? {
                  silenceAMs: a(DEPART_MUSIQUE_MS),
                  plumeAMs: a(minutage.annonce.cote[0]?.debut ?? minutage.annonce.debut),
                }
              : undefined,
          );
        }
      }, attenteMs);
      minuteurs.add(debut);
      minuteurs.add(setTimeout(() => setTermine(passage), attenteMs + duree - depuis));
    };
    // « Accueil » touché avant que tout soit téléchargé (2026-11-30) : la boucle de l'ouverture
    // continue, et l'entrée part dès que le thème est entier. Sinon, l'ouverture habituelle la
    // remplaçait, sans retour possible. Déjà prêt, ou sans thème : elle part aussitôt, comme avant.
    const limite = performance.now() + ATTENTE_DU_THEME_MAX_MS;
    const attendre = () => {
      if (!enCheminRef.current || performance.now() >= limite) lancer();
      // La régie a déjà quitté l'accueil : il n'y a plus d'entrée à jouer.
      else if (sceneRef.current !== 'accueil') setTermine(passage);
      else minuteurs.add(setTimeout(attendre, SONDE_DU_THEME_MS));
    };
    attendre();
    return () => minuteurs.forEach(clearTimeout);
  }, [passage]);

  // Le son ne sort que de l'écran commun : l'aperçu de la régie reste muet.
  const sons = useSons(etat, apercu, decalageMs, {
    sons: theme?.sons ?? univers.sons,
    entreeEnCours: enCours,
    bonus: theme?.theme.reglages.bonus?.musique ?? null,
  });
  useEffect(() => {
    jouerARef.current = sons.jouerA;
    jouerFairePartRef.current = sons.jouerFairePart;
  }, [sons.jouerA, sons.jouerFairePart]);
  const entree = useMemo(
    () => (enFinale && entreeThemee ? { depuisMs, debutMs } : null),
    [enFinale, entreeThemee, depuisMs, debutMs],
  );

  return (
    <NextIntlClientProvider locale={langue} messages={MESSAGES[langue]}>
      <SonsContexte value={sons.jouer}>
        <PositionExtraitContexte value={sons.positionExtrait}>
          <SalleContexte value={{ apercu, premiere }}>
            <ThemeContexte value={theme}>
              <EntreeContexte value={entree}>
                <ExtraitsContexte value={extraits}>
                  <div
                    className={cx(
                      'tu-stage',
                      apercu && 'tu-stage--apercu',
                      projete && 'tu-stage--projete',
                      logoPartenaire && 'tu-stage--partenaire',
                      fonds.size > 0 && 'tu-stage--fond',
                      habille && 'tu-stage--habillage',
                    )}
                    lang={langue}
                    aria-hidden={apercu || undefined}
                    data-fin-de-boucle={finDeBoucle || undefined}
                    data-d-emblee={premiere || undefined}
                    data-theme-soiree={theme?.theme.theme}
                    data-theme-scenes={sceneAuTheme ? theme.theme.theme : undefined}
                    style={theme ? variablesDuTheme(theme) : undefined}
                  >
                    {sceneAuTheme && <DecorFairePart />}
                    {fonds.size > 0 && <FondDeScene url={urlFond} />}
                    {habille && <Habillage ronds={fondDeRonds(etat)} decor={univers.decor} />}
                    {/* La clé remonte la scène quand elle change, ou le jeu : c'est ce qui la fait fondre. */}
                    <Scene
                      key={`${sceneAffichee}:${mancheId ?? ''}`}
                      etat={
                        finDeBoucle
                          ? { ...etat, pilotage: { ...etat.pilotage, scene: sceneAffichee } }
                          : etat
                      }
                      decalageMs={decalageMs}
                      qrSvg={qrSvg}
                      adresse={adresse}
                    />
                    {/* Le logo du partenaire en haut à gauche, dans la boîte de la marque Team Up! ; le compte
              Instagram descend alors en bas à gauche (2026-11-11). */}
                    {logoPartenaire && (
                      // Fichier du bucket public, déjà à la bonne taille : rien à optimiser côté Next.
                      <img
                        className="tu-logo-partenaire tu-stage__partenaire"
                        src={logoPartenaire}
                        alt={MESSAGES[langue].ecran.partenaire}
                        data-testid="logo-partenaire"
                      />
                    )}
                    {sceneAuTheme ? (
                      // Soirée à thème : les marques de l'accueil, à leurs places et dans leurs couleurs.
                      <MarquesFairePart
                        insta={!PAGES_INSTAGRAM.has(sceneAffichee)}
                        logo={!LOGO_EN_GRAND.has(sceneAffichee)}
                      />
                    ) : (
                      <>
                        {/* Le compte Instagram en haut à gauche, sur toutes les scènes ; le logo animé en haut à
                droite, sauf là où il est déjà en grand (2026-10-22). */}
                        {!PAGES_INSTAGRAM.has(sceneAffichee) &&
                          !(theme && sceneAffichee === 'accueil') && (
                            <span className="tu-stage__insta" data-testid="insta-coin">
                              <IconeInstagram />
                              {INSTAGRAM.pseudo}
                            </span>
                          )}
                        {!LOGO_EN_GRAND.has(sceneAffichee) && (
                          <span className="tu-marque tu-stage__picto">
                            <Ronds mode="coin" />
                            <Wordmark className="tu-stage__nom" />
                          </span>
                        )}
                      </>
                    )}
                    {interlude && (
                      <div key={interlude} className="tu-interlude" data-testid="interlude">
                        <Pictogramme taille="lg" anime teinte={theme !== null} />
                      </div>
                    )}
                    {enFinale && !entreeThemee && (
                      <Finale key={passage} depuisMs={depuisMs} debutMs={debutMs} />
                    )}
                    {/* Les messages des joueurs et de la régie, par-dessus toutes les scènes (2026-11-15) ;
              dans l'aperçu aussi : l'animateur voit ce que voit la salle. */}
                    {etat.messages && (
                      <Bulles
                        messages={etat.messages}
                        decalageMs={decalageMs}
                        // Pendant le quiz, ses cases remplissent la scène : un bandeau en bas, une bulle à
                        // la fois (2026-11-15, vu à 8 équipes).
                        bandeau={
                          (scene === 'jeu' &&
                            etat.programme.find((m) => m.id === mancheId)?.jeu === 'qcm2') ||
                          // Au podium, une bulle cachait « Bravo et merci » (audit du 2026-11-19).
                          scene === 'podium'
                        }
                      />
                    )}
                    {sons.aActiver && (
                      <button
                        type="button"
                        className="tu-btn tu-btn--ghost tu-stage__son"
                        onClick={() => void sons.activer()}
                      >
                        {MESSAGES[langue].ecran.activerSon}
                      </button>
                    )}
                  </div>
                </ExtraitsContexte>
              </EntreeContexte>
            </ThemeContexte>
          </SalleContexte>
        </PositionExtraitContexte>
      </SonsContexte>
    </NextIntlClientProvider>
  );
}
