import { UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { CartLink } from "@/features/cart/CartLink";

import { MobileMenu } from "./MobileMenu";
import { NavLinks, NavList } from "./NavLinks";
import { SearchDialog } from "./SearchDialog";
import { AnnouncementText, Wordmark } from "./StoreText";

const iconLink = "grid size-11 place-items-center hover:text-brand";

export function Header() {
  return (
    <header className="site-header sticky top-0 z-20 bg-white shadow-xs">
      <div className="bg-ink text-white">
        <p className="shell flex min-h-9 items-center justify-center py-1.5 text-center text-xs sm:justify-start">
          <Suspense fallback={null}>
            <AnnouncementText />
          </Suspense>
        </p>
      </div>
      <div className="shell flex min-h-16 items-center gap-1 lg:min-h-20 lg:justify-between">
        <MobileMenu />
        <Link href="/" className="mr-auto min-w-0 lg:mr-0 lg:max-w-52">
          <Suspense fallback={<Skeleton className="h-8 w-28" />}>
            <Wordmark />
          </Suspense>
        </Link>
        <nav aria-label="Main" className="hidden lg:block">
          <Suspense fallback={<NavList />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="flex">
          <SearchDialog />
          <Link href="/account" aria-label="Account" className={iconLink}>
            <UserRound aria-hidden="true" className="size-5" />
          </Link>
          <CartLink />
        </div>
      </div>
    </header>
  );
}
