import React, { useMemo, useState } from "react";
import api from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { HelpCircle } from "lucide-react";

type SupportPayload = {
  message: string;
  username: string;
  firstName: string;
  lastName: string;
  companyName: string;
  userEmail: string;
};

export default function SupportPopup({
  sidebarCollapsed,
}: {
  sidebarCollapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  type MeDTO = {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  companyId?: string | null;
  companyName?: string | null;
};

async function fetchMe(): Promise<MeDTO> {
  const res = await api.get("/api/support/api/me");
  return res.data;
}

  // Pull from localStorage (adjust if you store differently)
  const user = useMemo(() => {
    return {
      username: localStorage.getItem("username") ?? "",
      firstName: localStorage.getItem("firstName") ?? "",
      lastName: localStorage.getItem("lastName") ?? "",
      companyName: localStorage.getItem("companyName") ?? "",
      userEmail: localStorage.getItem("userEmail") ?? "",
    };
  }, []);

  const canSubmit = text.trim().length >= 5;
const submit = async () => {
  if (!canSubmit) {
    toast({
      title: "Message too short",
      description: "Please write at least a few words.",
      variant: "destructive",
    });
    return;
  }

  try {
    setSending(true);

    await api.post("/api/support", {
      message: text.trim(),   // ✅ only this
    });

    toast({ title: "Sent", description: "Your message was sent to support." });
    setText("");
    setOpen(false);
  } catch (e: any) {
    toast({
      title: "Failed to send",
      description:
        e?.response?.data?.message ?? e?.message ?? "Error",
      variant: "destructive",
    });
  } finally {
    setSending(false);
  }
};
  return (
    <>
      {/* Bottom sidebar button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
        title="Support"
      >
        <HelpCircle className="h-5 w-5" />
        {!sidebarCollapsed && <span>Support</span>}
      </button>

      {/* Popup */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Contact Support</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="text-xs text-slate-500">
              This will email <span className="font-semibold">support@navinside.ai</span>
            </div>

            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Describe your issue or request..."
              className="min-h-[140px]"
            />

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setText("");
                  setOpen(false);
                }}
                disabled={sending}
              >
                Cancel
              </Button>

              <Button type="button" onClick={submit} disabled={!canSubmit || sending}>
                {sending ? "Sending..." : "Submit"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}