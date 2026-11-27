"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight } from "@/components/animate-ui/icons";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";

export default function TwoFactorPage() {
  const t = useT();
  const router = useRouter();
  const [code, setCode] = React.useState<string[]>(Array(6).fill(""));
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState("");
  const inputs = React.useRef<HTMLInputElement[]>([]);

  const onChange = (idx: number, v: string) => {
    const digit = v.replace(/\D/g, "").slice(-1);
    setCode((c) => {
      const next = [...c];
      next[idx] = digit;
      return next;
    });
    if (digit && idx < 5) inputs.current[idx + 1]?.focus();
  };

  // Allow pasting a whole code into any box (each <input> is maxLength=1, so a
  // raw paste would otherwise only keep one digit).
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    setCode((c) => {
      const next = [...c];
      for (let i = 0; i < 6; i++) next[i] = text[i] ?? next[i];
      return next;
    });
    inputs.current[Math.min(text.length, 5)]?.focus();
  };

  const filled = code.every((c) => c.length === 1);

  // Guard so pressing Enter and clicking Verify can't both fire (double-nav).
  const verifiedRef = React.useRef(false);
  const handleVerify = async () => {
    if (!filled || verifiedRef.current) return;
    verifiedRef.current = true;
    setVerifying(true);
    setError("");

    try {
      const supabase = createClient();
      const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError || !data.totp.length) {
        setError(t("No authenticator is available for this session. Sign in again to continue."));
        return;
      }

      const { error: verificationError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: data.totp[0].id,
        code: code.join("")
      });
      if (verificationError) {
        setError(t("Verification failed. Check your code and try again."));
        return;
      }

      router.replace("/chats");
    } catch {
      setError(t("Verification is unavailable. Try again in a moment."));
    } finally {
      verifiedRef.current = false;
      setVerifying(false);
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center px-6 py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass rounded-3xl p-8"
      >
        <div className="text-center mb-7">
          <motion.div
            className="size-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 grid place-items-center mx-auto shadow-glow-cyan"
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <ShieldCheck className="text-white" />
          </motion.div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">{t("Verify it's you")}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("Enter the 6-digit code from your authenticator app.")}
          </p>
        </div>

        <div className="flex justify-center gap-2">
          {code.map((c, i) => (
            <input
              key={i}
              ref={(el) => {
                if (el) inputs.current[i] = el;
              }}
              value={c}
              onChange={(e) => onChange(i, e.target.value)}
              onPaste={onPaste}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !code[i] && i > 0) inputs.current[i - 1]?.focus();
                if (e.key === "Enter" && filled) handleVerify();
              }}
              maxLength={1}
              inputMode="numeric"
              aria-label={`${t("Code digit")} ${i + 1}`}
              autoComplete={i === 0 ? "one-time-code" : "off"}
              disabled={verifying}
              className="min-w-0 flex-1 h-11 sm:h-14 text-center text-2xl font-semibold rounded-xl glass border border-border/60 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          ))}
        </div>

        <Button
          variant="gradient"
          size="lg"
          className="w-full mt-7 !h-12"
          disabled={!filled || verifying}
          onClick={handleVerify}
        >
          {t("Verify")}
          <ArrowRight />
        </Button>

        {error && <p role="alert" className="mt-4 text-center text-sm text-destructive">{error}</p>}
      </motion.div>
    </div>
  );
}
