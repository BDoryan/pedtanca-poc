/**
 * PedTanca : crée une issue GitHub à chaque réponse au formulaire « Signaler un problème ».
 *
 * À coller dans l'éditeur de script du formulaire Google (⋮ → Éditeur de scripts).
 * Réglage obligatoire (⚙ Paramètres du projet → Propriétés du script) :
 *   GITHUB_TOKEN = jeton GitHub « à accès précis », limité au dépôt BDoryan/pedtanca-poc,
 *                  permission « Issues : Read and write », rien d'autre.
 * Puis exécuter une fois la fonction installer() pour brancher le déclencheur.
 */
const DEPOT = 'BDoryan/pedtanca-poc'
const ETIQUETTES = ['bug']
const TAILLE_MAX = 4000

/** Intitulés des questions, à l'identique du formulaire. */
const QUESTIONS = {
  quoi: "Que s'est-il passé ?",
  attendu: "Qu'attendiez-vous ?",
  etapes: 'Comment refaire le problème ?',
  version: 'Version de PedTanca',
  appareil: 'Appareil'
}

/** À exécuter une seule fois : chaque nouvelle réponse appellera creerIssue. */
function installer() {
  const formulaire = FormApp.getActiveForm()
  for (const declencheur of ScriptApp.getProjectTriggers()) {
    if (declencheur.getHandlerFunction() === 'creerIssue') ScriptApp.deleteTrigger(declencheur)
  }
  ScriptApp.newTrigger('creerIssue').forForm(formulaire).onFormSubmit().create()
}

function creerIssue(evenement) {
  const reponses = {}
  for (const item of evenement.response.getItemResponses()) {
    reponses[item.getItem().getTitle()] = String(item.getResponse() || '').trim()
  }
  const quoi = nettoyer(reponses[QUESTIONS.quoi])
  if (!quoi) return

  const premiereLigne = quoi.split('\n')[0]
  const titre = '[Signalement] ' + (premiereLigne.length > 80 ? premiereLigne.slice(0, 77) + '…' : premiereLigne)
  const corps = [
    '_Signalement envoyé depuis l’application, sans compte GitHub._',
    '',
    '### Que s’est-il passé ?',
    citer(quoi),
    '',
    '### Qu’attendiez-vous ?',
    citer(nettoyer(reponses[QUESTIONS.attendu]) || 'Non précisé'),
    '',
    '### Comment refaire le problème ?',
    citer(nettoyer(reponses[QUESTIONS.etapes]) || 'Non précisé'),
    '',
    '| Version | Appareil |',
    '| --- | --- |',
    '| ' + cellule(reponses[QUESTIONS.version]) + ' | ' + cellule(reponses[QUESTIONS.appareil]) + ' |'
  ].join('\n')

  const jeton = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN')
  if (!jeton) throw new Error('Propriété GITHUB_TOKEN manquante dans les paramètres du projet.')
  const reponse = UrlFetchApp.fetch('https://api.github.com/repos/' + DEPOT + '/issues', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + jeton,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ title: titre, body: corps, labels: ETIQUETTES }),
    muteHttpExceptions: true
  })
  // En cas d'échec, Google envoie un e-mail au propriétaire du formulaire avec ce message.
  if (reponse.getResponseCode() >= 300) {
    throw new Error('GitHub a refusé l’issue (' + reponse.getResponseCode() + ') : ' + reponse.getContentText().slice(0, 300))
  }
}

/** Texte saisi : longueur limitée, mentions @ neutralisées (personne n'est notifié). */
function nettoyer(texte) {
  return String(texte || '')
    .slice(0, TAILLE_MAX)
    .replace(/@/g, '@\u200b')
    .trim()
}

function citer(texte) {
  return texte
    .split('\n')
    .map((ligne) => '> ' + ligne)
    .join('\n')
}

function cellule(texte) {
  return nettoyer(texte).replace(/[|\n]/g, ' ').slice(0, 120) || '?'
}
