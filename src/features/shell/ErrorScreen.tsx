import { Card, PillAction, PillButton, PageTitle, WordmarkLink } from "@/components/ds";

/**
 * The page-failure screen, on the design system (app/error.tsx and app/global-error.tsx). Most often in production
 * this is "server not configured", so it says the service is unavailable, never why: production hides error details,
 * which stay in the server log. One black button: "Qayta urinish".
 */
export function ErrorScreen({ digest, onRetry }: { digest?: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh items-start justify-center bg-page px-4 pt-16 font-ui text-fg sm:items-center sm:pt-0">
      <main id="main" className="w-full max-w-md">
        <WordmarkLink href="/dashboard" className="mb-6 flex h-11 w-fit" />
        <PageTitle id="error-title" className="mb-6">CEFRO hozir ishlamayapti</PageTitle>
        <Card aria-labelledby="error-title">
          <p className="text-body text-fg">
            Bizda nimadir ishlamayapti, shuning uchun bu sahifa ochilmayapti. Bir necha daqiqadan keyin qayta urinib ko’ring.
          </p>
          {digest && <p className="mt-3 text-caption text-fg-muted">Murojaat raqami: {digest}</p>}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <PillAction size="lg" icon="retry" onClick={onRetry} className="w-full sm:w-auto">
              Qayta urinish
            </PillAction>
            <PillButton href="/dashboard" variant="quiet" size="lg" className="w-full sm:w-auto">
              Bosh sahifaga o’tish
            </PillButton>
          </div>
        </Card>
      </main>
    </div>
  );
}
