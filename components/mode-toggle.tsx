"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

export function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      aria-label={isDark ? "切换到浅色模式" : "切换到深色模式"}
      className="h-11 w-11 rounded-full p-0!"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      type="button"
      variant="outline"
    >
      {isDark ? (
        <Sun size={20}  />
      ) : (
        <Moon size={20}  />
      )}
    </Button>
  );
}
