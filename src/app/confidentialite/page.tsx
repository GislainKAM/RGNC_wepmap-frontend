'use client'

import { PageCompte } from '@/components/compte/PageCompte'
import { useLanguage } from '@/hooks/useLanguage'
import { CONTACT } from '@/lib/constants'

const Courriel = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>

const Francais = () => (
  <>
    <h2>Qui publie ce site</h2>
    <p>RGNC WebMap est un site personnel et gratuit, créé par Gislain KAM FOTSO, géomaticien. Il aide les géomètres à retrouver
      les bornes du Réseau Géodésique National du Cameroun et leurs fiches signalétiques.</p>
    <p><b>Ce n'est pas un site officiel.</b> Il n'est ni géré ni approuvé par une administration.</p>

    <h2>Avant d'utiliser une borne</h2>
    <p>Les coordonnées viennent des fiches signalétiques. Elles peuvent contenir des erreurs, et une borne peut avoir bougé ou
      disparu. Contrôlez-la sur le terrain avant de vous appuyer dessus. L'état « Non vérifiée » signifie que personne ne l'a
      encore signalée ici.</p>

    <h2>Ce que nous enregistrons</h2>
    <ul>
      <li>Votre nom, votre adresse e-mail et, si vous l'indiquez, votre cabinet.</li>
      <li>Votre mot de passe, sous une forme qui ne permet pas de le lire.</li>
      <li>Les fiches que vous téléchargez, avec la date, et votre dernière connexion.</li>
      <li>Vos signalements et leurs photos. La position GPS cachée dans les photos est effacée.</li>
    </ul>
    <p>Ces informations servent à savoir qui utilise le site et à vous recontacter au sujet d'un signalement. Elles ne sont
      ni vendues ni utilisées pour de la publicité. Seul l'éditeur du site y a accès.</p>
    <p>« Près de moi » et le guidage utilisent la position de votre téléphone sans jamais l'envoyer à notre serveur. Pour
      calculer un itinéraire, le guidage transmet votre position et celle de la borne au service d'itinéraire d'OpenStreetMap
      (OSRM, hébergé par l'association FOSSGIS), et à lui seul.</p>

    <h2>Services extérieurs</h2>
    <p>Le site passe par Cloudflare. Les fonds de carte viennent d'OpenStreetMap et d'Esri, et les e-mails partent par Resend. Ces
      services reçoivent des données techniques, comme votre adresse IP ou votre adresse e-mail.</p>

    <h2>Vos droits</h2>
    <p>Vos informations sont conservées tant que votre compte existe. Vous pouvez les corriger ou supprimer votre compte
      depuis « Mon compte ». Vos signalements restent alors, sans votre nom. Pour toute question : <Courriel />.</p>
  </>
)

const Anglais = () => (
  <>
    <h2>Who runs this site</h2>
    <p>RGNC WebMap is a free personal site created by Gislain KAM FOTSO, a geomatics engineer. It helps surveyors find the
      markers of Cameroon's National Geodetic Network and their data sheets.</p>
    <p><b>This is not an official site.</b> It is neither run nor endorsed by any public authority.</p>

    <h2>Before you use a marker</h2>
    <p>Coordinates come from the data sheets. They may contain errors, and a marker may have moved or disappeared. Check it in
      the field before relying on it. “Not checked” means nobody has reported on it here yet.</p>

    <h2>What we store</h2>
    <ul>
      <li>Your name, your email address and, if you provide it, your firm.</li>
      <li>Your password, in a form that cannot be read.</li>
      <li>The sheets you download, with the date, and your last login.</li>
      <li>Your reports and their photos. The GPS position hidden in photos is erased.</li>
    </ul>
    <p>We use this to know who uses the site and to contact you about a report. It is never sold or used for advertising. Only
      the site's owner can see it.</p>
    <p>“Near me” and guidance use your phone's position without ever sending it to our server. To compute a route, guidance
      sends your position and the marker's to OpenStreetMap's routing service (OSRM, hosted by the FOSSGIS association), and to
      no one else.</p>

    <h2>Outside services</h2>
    <p>The site runs behind Cloudflare. Maps come from OpenStreetMap and Esri, and emails are sent through Resend. These services
      receive technical data such as your IP address or email address.</p>

    <h2>Your rights</h2>
    <p>Your information is kept as long as your account exists. You can correct it or delete your account from “My account”.
      Your reports then remain, without your name. Any question: <Courriel />.</p>
  </>
)

export default function Page() {
  const { t, lang } = useLanguage()
  return <PageCompte titre={t('pied.confidentialite')} large>{lang === 'fr' ? <Francais /> : <Anglais />}</PageCompte>
}
