import { Button } from "@/components/ui/button";
import { seDeconnecter } from "@/lib/auth/actions";

export function BoutonDeconnexion() {
  return (
    <form action={seDeconnecter}>
      <Button type="submit" variant="outline" size="sm">
        Se déconnecter
      </Button>
    </form>
  );
}
