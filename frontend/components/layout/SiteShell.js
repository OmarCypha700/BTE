import { Footer } from "./Footer";
import { Header } from "./Header";

export function SiteShell({ children }) {
  return (
    <>
      <a href="#main" className="sr-only rounded bg-white px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
