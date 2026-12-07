const apiUrl = import.meta.env.VITE_API_URL
if (!apiUrl) throw new Error('VITE_API_URL ausente: suba a cópia com npm run up')

export const API_URL: string = apiUrl
