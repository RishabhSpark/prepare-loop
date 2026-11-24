import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFound() {
  return (
    <Card className="mx-auto mt-8 max-w-lg">
      <CardHeader>
        <CardTitle>Not found</CardTitle>
        <CardDescription>
          That page doesn&apos;t exist, or the item was deleted or belongs to another account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline">
          <Link href="/today">Go to Today</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
