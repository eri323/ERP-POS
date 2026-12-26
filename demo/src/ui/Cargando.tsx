export function Cargando() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-[1440px] p-4 sm:p-6">
      <p role="status" className="sr-only">Cargando</p>
      <div className="h-14 rounded-control bg-panel" />
      <div className="mt-5 h-64 rounded-panel bg-panel" />
    </main>
  )
}
