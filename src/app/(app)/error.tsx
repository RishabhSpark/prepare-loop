"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto mt-8 max-w-lg" role="alert">
      <CardHeader>
        <CardTitle>Something went wrong</CardTitle>
        <CardDescription>
          This page hit an unexpected error. Your data is safe. Try again, or head back to Today.
          {error.digest && (
            <span className="mt-2 block font-mono text-xs">Reference: {error.digest}</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/today">Go to Today</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
