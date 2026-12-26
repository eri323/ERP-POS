import Link from 'next/link'

export default function NoEncontrado() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-6">
      <h1 className="letra-letrero text-2xl">Ese negocio no está en la demo</h1>
      <p className="text-texto-2">Hay cuatro para probar: celulares, licorería, minimercado y discoteca.</p>
      <Link href="/" className="font-semibold text-acento underline underline-offset-4">Elegir un negocio</Link>
    </main>
  )
}
