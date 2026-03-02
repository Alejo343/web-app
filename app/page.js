import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-900 gap-8">
      <h1 className="text-3xl font-bold text-white">Sistema de Monitoreo</h1>
      <p className="text-gray-400">Selecciona tu rol para continuar</p>

      <div className="flex gap-6">
        <Link
          href="/camera"
          className="px-8 py-4 bg-green-600 hover:bg-green-500 text-white text-xl font-semibold rounded-xl transition"
        >
          📹 Soy la Cámara
        </Link>

        <Link
          href="/monitor"
          className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white text-xl font-semibold rounded-xl transition"
        >
          🖥️ Soy el Monitor
        </Link>
      </div>
    </main>
  );
}
