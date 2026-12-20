import Link from 'next/link'

export default function NoEncontrado() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Esa página no existe</h1>
      <p className="text-texto-2">Puede que el negocio esté mal escrito.</p>
      <Link href="/" className="font-semibold text-acento underline underline-offset-4">Elegir un negocio</Link>
    </main>
  )
}
