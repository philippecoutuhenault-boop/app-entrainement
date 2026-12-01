import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const modules = [
  { titre: "Données", texte: "Import .FIT, carnet Excel et synchro Garmin." },
  { titre: "Charge", texte: "Heures, km, D+ et temps en zones, par sport." },
  { titre: "Récupération", texte: "VFC, sommeil, Body Battery et FC au repos." },
];

export default function Accueil() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          App d&apos;entraînement
        </h1>
        <p className="text-base text-muted-foreground">
          L&apos;app mesure et signale. Tu décides.
        </p>
      </header>

      <ul className="flex flex-col gap-3">
        {modules.map((m) => (
          <li key={m.titre}>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{m.titre}</CardTitle>
                <CardDescription className="text-base">
                  {m.texte}
                </CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>

      <Card size="sm">
        <CardContent className="text-sm text-muted-foreground">
          Projet en construction : phase 1, sous-étape 1c (paramètres : seuils et zones).
        </CardContent>
      </Card>
    </main>
  );
}
