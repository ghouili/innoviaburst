// Strings that live in JavaScript. Page copy is translated at build time (i18n/build_fr.py).
export const lang = (document.documentElement.lang || 'en').startsWith('fr') ? 'fr' : 'en';
const FR = {
  'Switch to dark theme': 'Passer au thème sombre', 'Switch to light theme': 'Passer au thème clair',
  'Close menu': 'Fermer le menu', 'Open menu': 'Ouvrir le menu',
  'Discovery': 'Découverte', 'Ideas unfolded': 'Les idées dépliées', 'Strategy': 'Stratégie', 'Scope and roadmap': 'Périmètre et feuille de route',
  'Data flow': 'Flux de données', 'Integrations and data': 'Intégrations et données', 'AI workflow': 'Workflow IA', 'Automation and agents': 'Automatisation et agents',
  'Engineering core': "Cœur d'ingénierie", 'Architecture and code': 'Architecture et code', 'Interface': 'Interface', 'Web, mobile, copilot': 'Web, mobile, copilote',
  'Digital product (exploded)': 'Produit numérique (éclaté)', 'Digital Product': 'Produit numérique', 'AI Workflow': 'Workflow IA',
  'selected': 'sélectionné',
  'Request received: "Our invoice INV-1041 shows the wrong address, can you resend it?"': 'Demande reçue : « Notre facture INV-1041 porte la mauvaise adresse, pouvez-vous la renvoyer ? »',
  'Classified as Billing · address correction. Draft reply and corrected invoice prepared.': 'Classée Facturation · correction d’adresse. Réponse et facture corrigée préparées.',
  'Waiting for a person to approve. Nothing is sent until they do.': 'En attente de validation par une personne. Rien ne part avant.',
  '↻ Run again': '↻ Relancer',
  'Done in a simulated run. Nothing was sent.': 'Exécution simulée terminée. Rien n’a été envoyé.',
  'Choose the option closest to your goal.': 'Choisissez l’option la plus proche de votre objectif.', 'Choose a timing.': 'Choisissez un calendrier.',
  'Please add your name.': 'Merci d’indiquer votre nom.', 'Please add a valid email address.': 'Merci d’indiquer une adresse e-mail valide.',
  'Sent': 'Envoyé', 'Review': 'Récapitulatif', 'Review your answers': 'Vérifiez vos réponses', 'Step': 'Étape', 'of': 'sur',
  'Goal': 'Objectif', 'Idea': 'Idée', 'Timing': 'Calendrier', 'Name': 'Nom', 'Email': 'E-mail', 'Company': 'Entreprise',
  'New project: ': 'Nouveau projet : ', 'Sending… ': 'Envoi… ', 'Send brief ': 'Envoyer le brief ',
  'That did not go through. You can send the same answers by email instead.': 'L’envoi n’a pas abouti. Vous pouvez envoyer les mêmes réponses par e-mail.',
  'Sending goes straight to our inbox. Nothing is shared with anyone else.': 'L’envoi arrive directement dans notre boîte. Rien n’est partagé avec qui que ce soit.',
};
export const t = (s) => (lang === 'fr' ? FR[s] ?? s : s);
