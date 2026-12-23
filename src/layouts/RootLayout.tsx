import { Head } from '@/cms/Head'
import { PreviewBar } from '@/cms/PreviewBar'
import { Navbar } from '@/components/layout/Navbar'
import { Preloader } from '@/components/preloader/Preloader'
import { PageTransition } from '@/components/transitions/PageTransition'
import { SiteFooter } from '@/components/site_footer/SiteFooter'

export function RootLayout() {
  return (
    <>
      <Head />
      <Preloader />
      <Navbar />
      <PageTransition />
      <SiteFooter />
      <PreviewBar />
    </>
  )
}
