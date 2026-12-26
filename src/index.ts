import { createWeb } from './web.ts'

const PORT = 8787

createWeb().listen(PORT, '127.0.0.1', () => console.log(`알림판: http://localhost:${PORT}/`))
