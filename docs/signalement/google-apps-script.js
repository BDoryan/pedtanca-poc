/**
 * PedTanca : crée une issue GitHub (problème ou idée) à chaque réponse au formulaire.
 *
 * À coller dans l'éditeur de script du formulaire Google (⋮ → Éditeur de scripts).
 * Réglage obligatoire (⚙ Paramètres du projet → Propriétés du script) :
 *   GITHUB_TOKEN = jeton GitHub « à accès précis », limité au dépôt BDoryan/pedtanca-poc,
 *                  permission « Issues : Read and write », rien d'autre.
 * Puis exécuter une fois la fonction installer() pour brancher le déclencheur.
 */
const DEPOT = 'BDoryan/pedtanca-poc'
const TAILLE_MAX = 4000

/** Intitulés des questions, à l'identique du formulaire. */
const QUESTIONS = {
  type: 'Votre message concerne',
  quoi: "Que s'est-il passé ?",
  attendu: "Qu'attendiez-vous ?",
  etapes: 'Comment refaire le problème ?',
  idee: 'Votre idée',
  utilite: 'En quoi vous aiderait-elle ?',
  version: 'Version de PedTanca',
  appareil: 'Appareil'
}
/** Choix de la question « Votre message concerne » qui désigne une idée (tout le reste est un problème). */
const CHOIX_IDEE = 'Une idée ou une suggestion'
const CHOIX_PROBLEME = 'Un problème'

/**
 * À exécuter une fois après avoir créé les questions : remet les intitulés attendus, les questions
 * obligatoires et l'aiguillage (« Un problème » → section « Le problème », « Une idée » → section
 * « Votre idée », envoi du formulaire à la fin de la section « Le problème »).
 */
function configurerFormulaire() {
  const formulaire = FormApp.getActiveForm()
  const items = formulaire.getItems()
  const section = (titre) => {
    const trouve = items.find((item) => item.getType() === FormApp.ItemType.PAGE_BREAK && item.getTitle() === titre)
    if (!trouve) throw new Error('Section introuvable : ' + titre)
    return trouve.asPageBreakItem()
  }
  const probleme = section('Le problème')
  const idee = section('Votre idée')

  const choix = items.find(
    (item) =>
      item.getType() === FormApp.ItemType.MULTIPLE_CHOICE &&
      item.asMultipleChoiceItem().getChoices().some((c) => c.getValue() === CHOIX_IDEE)
  )
  if (!choix) throw new Error('Question à choix « ' + CHOIX_PROBLEME + ' / ' + CHOIX_IDEE + ' » introuvable.')
  const question = choix.asMultipleChoiceItem()
  question
    .setTitle(QUESTIONS.type)
    .setRequired(true)
    .setChoices([question.createChoice(CHOIX_PROBLEME, probleme), question.createChoice(CHOIX_IDEE, idee)])

  // Après la section « Le problème », on envoie au lieu de passer à la section « Votre idée ».
  idee.setGoToPage(FormApp.PageNavigationType.SUBMIT)

  for (const item of items) {
    const titre = item.getTitle().trim()
    if (item.getType() === FormApp.ItemType.PARAGRAPH_TEXT) {
      if (titre === QUESTIONS.quoi || titre === QUESTIONS.idee) item.asParagraphTextItem().setRequired(true)
      if (titre.replace(/\s*\?$/, ' ?') === QUESTIONS.utilite) item.setTitle(QUESTIONS.utilite)
    }
  }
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
  // Réponses rangées par intitulé ; le type de message est reconnu à sa valeur, quel que soit l'intitulé.
  const reponses = {}
  let type = ''
  for (const item of evenement.response.getItemResponses()) {
    const valeur = String(item.getResponse() || '').trim()
    if (valeur === CHOIX_IDEE || valeur === CHOIX_PROBLEME) {
      type = valeur
      continue
    }
    reponses[item.getItem().getTitle().replace(/\s*\?$/, ' ?')] = valeur
  }
  const idee = type === CHOIX_IDEE
  const principal = nettoyer(reponses[idee ? QUESTIONS.idee : QUESTIONS.quoi])
  if (!principal) return

  const premiereLigne = principal.split('\n')[0]
  const resume = premiereLigne.length > 80 ? premiereLigne.slice(0, 77) + '…' : premiereLigne
  const sections = idee
    ? [
        ['Votre idée', principal],
        ['En quoi vous aiderait-elle ?', nettoyer(reponses[QUESTIONS.utilite])]
      ]
    : [
        ['Que s’est-il passé ?', principal],
        ['Qu’attendiez-vous ?', nettoyer(reponses[QUESTIONS.attendu])],
        ['Comment refaire le problème ?', nettoyer(reponses[QUESTIONS.etapes])]
      ]
  const corps = ['_Message envoyé depuis l’application, sans compte GitHub._', '']
  for (const [titre, texte] of sections) {
    corps.push('### ' + titre, citer(texte || 'Non précisé'), '')
  }
  corps.push(
    '| Version | Appareil |',
    '| --- | --- |',
    '| ' + cellule(reponses[QUESTIONS.version]) + ' | ' + cellule(reponses[QUESTIONS.appareil]) + ' |'
  )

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
    payload: JSON.stringify({
      title: (idee ? '[Idée] ' : '[Problème] ') + resume,
      body: corps.join('\n'),
      labels: [idee ? 'enhancement' : 'bug']
    }),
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
