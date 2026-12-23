/** "+91 96169 15555" as links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`
export const whatsappHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`
