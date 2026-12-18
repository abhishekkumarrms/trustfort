import { Navbar } from '@/components/layout/Navbar'
import { Preloader } from '@/components/preloader/Preloader'
import { PageTransition } from '@/components/transitions/PageTransition'
// Previous footer: import { Footer } from '@/components/footer'
import { SiteFooter } from '@/components/site_footer/SiteFooter'

export function RootLayout() {
  return (
    <>
      <Preloader />
      <Navbar />
      <PageTransition />
      <SiteFooter />
    </>
  )
}
