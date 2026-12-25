import type { Metadata } from "next";
import {
  BookOpenText,
  ChevronDown,
  CircleHelp,
  Compass,
  Landmark,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ABOUT_SECTIONS,
  BENCHMARK_REFERENCES,
  FAQ_ITEMS,
  GLOSSARY_TERMS,
} from "@/content/guide/faq";

export const metadata: Metadata = {
  title: "Panduan & FAQ",
};

export default function PanduanPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
          <CircleHelp className="size-4" />
          <span>Bantuan & Referensi</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Panduan & FAQ
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Cara kerja aplikasi, istilah penting, dan FAQ.
        </p>
      </header>

      <Tabs defaultValue="tentang" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 gap-1 sm:max-w-md">
          <TabsTrigger value="tentang">Tentang</TabsTrigger>
          <TabsTrigger value="faq">FAQ</TabsTrigger>
          <TabsTrigger value="istilah">Istilah</TabsTrigger>
        </TabsList>

        {/* Tab 1: Tentang & Panduan */}
        <TabsContent value="tentang" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {ABOUT_SECTIONS.map((section) => (
              <Card key={section.id} className="gap-3">
                <CardHeader className="gap-1.5">
                  <div className="flex items-center gap-2 text-primary">
                    <Compass className="size-4" />
                    <CardTitle className="text-base text-foreground">
                      {section.title}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-sm leading-relaxed">
                    {section.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-foreground/90">
                    {section.points.map((point, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Landmark className="size-4 text-primary" />
              <h2 className="text-base font-semibold tracking-tight">
                Tolok Ukur & Referensi Materi
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {BENCHMARK_REFERENCES.map((ref) => (
                <Card key={ref.id} className="gap-2 py-4">
                  <CardHeader className="gap-1 px-4 pb-0">
                    <Badge variant="outline" className="w-fit text-[11px]">
                      {ref.role}
                    </Badge>
                    <CardTitle className="text-sm font-semibold">
                      {ref.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pt-0">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {ref.note}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </TabsContent>

        {/* Tab 2: FAQ */}
        <TabsContent value="faq" className="space-y-3">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.id}
              className="group rounded-xl border border-border bg-card px-4 py-3 transition-colors open:border-primary/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="text-[11px]">
                    {item.category}
                  </Badge>
                  <span>{item.question}</span>
                </div>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-3 border-t border-border/70 pt-3 text-sm leading-relaxed text-muted-foreground">
                {item.answer}
              </p>
            </details>
          ))}
        </TabsContent>

        {/* Tab 3: Glosarium Istilah */}
        <TabsContent value="istilah" className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpenText className="size-4 text-primary" />
            <h2 className="text-base font-semibold tracking-tight">
              Glosarium Istilah Belajar
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {GLOSSARY_TERMS.map((item) => (
              <Card key={item.id} className="gap-2 py-4">
                <CardHeader className="gap-1 px-4 pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <CardTitle className="text-sm font-semibold">
                      {item.term}
                    </CardTitle>
                    {item.reading ? (
                      <Badge
                        variant="outline"
                        className="font-jp text-[11px] font-normal"
                      >
                        {item.reading}
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 px-4 pt-0">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.definition}
                  </p>
                  {item.example ? (
                    <p className="font-jp rounded-lg border border-border/70 bg-muted/50 px-3 py-1.5 text-xs text-foreground">
                      Contoh: {item.example}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
