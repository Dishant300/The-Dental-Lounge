import Link from "next/link";
import Image from "next/image";

export default function OfflinePage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4 text-center dark:bg-slate-950">
      <section className="card max-w-md p-8">
        <Image unoptimized src="/logo.png" alt="Clinic" width={76} height={76} className="mx-auto h-19 w-19 rounded-full" />
        <h1 className="mt-5 text-2xl font-black">You’re offline</h1>
        <p className="mt-2 text-sm text-slate-500">Reconnect to the internet to see the latest appointments, clinic information and patient education videos.</p>
        <Link href="/" className="btn-primary mt-5">Try again</Link>
      </section>
    </main>
  );
}
