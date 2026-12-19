/** Chemin interne depuis la racine du site, y compris sous GitHub Pages. */
export const url = (path = '') => import.meta.env.BASE_URL + path
export const application = url('app/')
export const repository = 'https://github.com/BDoryan/pedtanca-poc'
export const download = repository + '/releases/latest'
