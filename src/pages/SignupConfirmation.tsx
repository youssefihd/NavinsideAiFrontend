import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SignupConfirmation() {
  const [seconds, setSeconds] = useState(10);

  // ⏸️ Countdown DISABLED for testing
  /*
  useEffect(() => {
    const t = window.setInterval(() => {
      setSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);

    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (seconds === 0) {
      window.location.href = "https://navinside.ai";
    }
  }, [seconds]);
  */

  return (
    <div
      className="min-h-screen bg-cover bg-center relative"
      style={{ backgroundImage: "url('/logistics-bg.png')" }}
    >
      <div className="absolute inset-0 bg-black/60" />

      <div className="relative z-10 flex items-center justify-center min-h-screen px-4">
        <Card className="w-full max-w-2xl shadow-2xl backdrop-blur-lg bg-white/35 dark:bg-gray-800/40 ring-1 ring-white/10 border-none">
          <CardContent className="p-8 sm:p-10 space-y-6 text-center">
        <img
            src="/nv1.png"
            alt="Navinside"
            className="mx-auto h-50 sm:h-100 object-contain"
            />
            <h1 className="text-3xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100">
              Thank you for submitting your application
            </h1>

            <div className="space-y-3 text-gray-800/90 dark:text-gray-200/80">
              <p>
                We will review it and get back to you soon with a response <p>whether
                by email or phone.</p>
              </p>
                <p className="navinside-shimmer">
                Due to high volume of requests it might take longer than expected.
                </p>
            </div>

            <div className="rounded-xl border border-white/20 bg-white/30 dark:bg-gray-900/25 backdrop-blur-md p-5 ring-1 ring-white/10">
              <p className="text-gray-900 dark:text-gray-100 font-semibold">
                Automatic redirect is temporarily disabled for testing.
              </p>

              <div className="mt-4 flex justify-center">
                <Button
                  type="button"
                  className="transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50"
                  onClick={() => (window.location.href = "https://navinside.ai")}
                >
                  Go to navinside.ai
                </Button>
              </div>
            </div>

            <p className="text-xs text-gray-700/70 dark:text-gray-200/60">
              You can safely close this tab.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
