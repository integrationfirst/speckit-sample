import { SiteFooter } from "./components/SiteFooter";
import { SiteHeader } from "./components/SiteHeader";
import { CatalogPage } from "./features/catalog/CatalogPage";

export function App() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-slate-900">
      <SiteHeader />
      <main className="flex-1">
        <CatalogPage />
      </main>
      <SiteFooter />
    </div>
  );
}
