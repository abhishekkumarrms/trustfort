const format = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })

/** "19 December 2026", or nothing for a draft. */
export const longDate = (value: string | null) => (value ? format.format(new Date(value)) : '')
