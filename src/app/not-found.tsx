import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
            <Compass className="size-6" />
          </div>
          <CardTitle className="text-xl tracking-tight">
            Halaman Tidak Ditemukan
          </CardTitle>
          <CardDescription>
            Tautan yang Anda buka tidak tersedia atau telah dipindahkan.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center">
          <Link href="/belajar" className={buttonVariants()}>
            Kembali ke Belajar
          </Link>
        </CardFooter>
      </Card>
    </main>
  );
}
