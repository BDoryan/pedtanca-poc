import { describe, expect, it } from 'vitest'
import { isInterfaceText } from '@shared/interface-text'

describe("textes lisibles dans l'enregistrement de l'écran", () => {
  it("laisse lisibles les textes de l'interface, avec ou sans ponctuation autour", () => {
    expect(isInterfaceText('Créer un concours')).toBe(true)
    expect(isInterfaceText('  Comment ça marche ?  ')).toBe(true)
    expect(isInterfaceText('Comment ça marche')).toBe(true)
    expect(isInterfaceText('Afficher le classement :')).toBe(true)
    expect(isInterfaceText('PedTanca')).toBe(true)
  })

  it('laisse lisibles les nombres, les dates et les durées', () => {
    expect(isInterfaceText('Samedi 19 décembre')).toBe(true)
    expect(isInterfaceText('14 h 05')).toBe(true)
    expect(isInterfaceText('12 / 13')).toBe(true)
    // Nom proposé par défaut (« Concours du %date% ») : rien de personnel.
    expect(isInterfaceText('Concours du 14 juillet')).toBe(true)
    expect(isInterfaceText('')).toBe(true)
  })

  it('accepte une variable seulement si sa valeur est elle-même sans risque', () => {
    expect(isInterfaceText('Tour numéro 3')).toBe(true)
    expect(isInterfaceText('Vainqueur : Les Boulistes de Marseille')).toBe(false)
    expect(isInterfaceText('Supprimer « Concours du club »')).toBe(false)
    expect(isInterfaceText('Tour numéro Martin')).toBe(false)
  })

  it('masque les noms des joueurs, des équipes, des clubs et des concours', () => {
    for (const name of ['Jean Dupont', 'DUPONT Jean', 'Challenge Marcel Pagnol', 'Pétanque Club de Lyon', 'Les Boulistes', 'concours-du-club.json']) {
      expect(isInterfaceText(name)).toBe(false)
    }
  })
})
