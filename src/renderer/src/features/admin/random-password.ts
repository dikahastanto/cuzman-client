const CHARACTER_SETS = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '!@#$%&*-_=+?'
]

const ALL_CHARACTERS = CHARACTER_SETS.join('')

const randomIndex = (max: number) => {
  const limit = Math.floor(256 / max) * max
  const buffer = new Uint8Array(1)
  do {
    crypto.getRandomValues(buffer)
  } while (buffer[0] >= limit)
  return buffer[0] % max
}

export const generatePassword = (length = 12) => {
  for (;;) {
    const password = Array.from(
      { length },
      () => ALL_CHARACTERS[randomIndex(ALL_CHARACTERS.length)]
    ).join('')
    if (CHARACTER_SETS.every((set) => [...password].some((char) => set.includes(char)))) {
      return password
    }
  }
}

export const credentialMessage = (email: string, password: string) =>
  `Akun Cuzman Anda: ${email} / ${password}. Ganti password saat login pertama.`
