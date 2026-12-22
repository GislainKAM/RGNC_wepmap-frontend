import { redirect } from 'next/navigation'

// La carte est l'accueil : aucun compte n'est nécessaire pour la consulter.
export default function Accueil() {
  redirect('/map')
}
