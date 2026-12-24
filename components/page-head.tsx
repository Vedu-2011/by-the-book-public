import type { ReactNode } from "react";

/** The top of a reading page: the same dark binding band as the home hero, full width, with the page's own title. */
export function PageHead({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <header className={`band page-head mx-[calc(50%-50vw)] -mt-8 sm:-mt-12 ${className}`}>
      <div className="mx-auto max-w-6xl px-5 pt-6 pb-10 sm:px-8 sm:pt-10 sm:pb-14">{children}</div>
    </header>
  );
}
