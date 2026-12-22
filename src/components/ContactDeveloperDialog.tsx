"use client";

import { useState } from "react";
import { Coffee, ExternalLink, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/lib/i18n";

const FORMSPREE_ENDPOINT = "https://formspree.io/f/myejeopz";
const TRAKTEER_URL = "https://trakteer.id/pertamaks/tip";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ContactDeveloperDialog({ open, onOpenChange }: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus("idle");

    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, email, message }),
      });

      if (!res.ok) throw new Error("Failed");
      setStatus("success");
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      setStatus("error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-lg border border-border bg-card p-0 overflow-hidden">
        <DialogHeader className="p-5 px-6 pb-2">
          <DialogTitle className="text-lg font-semibold text-foreground">
            Contact Developer
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {isEn
              ? "Have suggestions, bug reports, or questions? Send a message directly to the developer."
              : "Punya saran, laporan bug, atau pertanyaan? Kirim pesan langsung ke developer."}
          </DialogDescription>
        </DialogHeader>

        <form id="contact-dev-form" onSubmit={handleSubmit} className="px-6 py-3 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="contact-name" className="text-xs font-medium">
              {isEn ? "Name" : "Nama"}
            </Label>
            <Input
              id="contact-name"
              required
              placeholder={isEn ? "Your name" : "Nama kamu"}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-email" className="text-xs font-medium">
              Email
            </Label>
            <Input
              id="contact-email"
              type="email"
              required
              placeholder="email@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-message" className="text-xs font-medium">
              {isEn ? "Message" : "Pesan"}
            </Label>
            <Textarea
              id="contact-message"
              required
              rows={3}
              placeholder={isEn ? "Write your message, suggestion, or issue..." : "Tulis pesan, saran, atau kendala kamu..."}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          {status === "success" && (
            <p className="text-xs font-medium text-primary">
              {isEn ? "Message sent! Thank you for reaching out." : "Pesan berhasil dikirim! Terima kasih sudah menghubungi."}
            </p>
          )}
          {status === "error" && (
            <p className="text-xs font-medium text-destructive">
              {isEn ? "Failed to send message. Please try again later." : "Gagal mengirim pesan. Coba lagi beberapa saat lagi."}
            </p>
          )}
        </form>

        <DialogFooter className="m-0 px-6 py-4 border-t border-border bg-muted/40">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {isEn ? "Cancel" : "Batal"}
          </Button>
          <Button type="submit" form="contact-dev-form" size="sm" disabled={submitting}>
            <Send className="size-3.5" />
            {submitting ? (isEn ? "Sending..." : "Mengirim...") : (isEn ? "Send Message" : "Kirim Pesan")}
          </Button>
        </DialogFooter>

        <div className="px-6 py-2.5 border-t border-border bg-secondary/20 flex items-center justify-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            Brought to you by
          </span>
          <img
            src="/pertamaks-studio-light.png"
            alt="Pertamaks Studio"
            className="h-4.5 w-auto object-contain dark:hidden"
          />
          <img
            src="/pertamaks-studio-dark.png"
            alt="Pertamaks Studio"
            className="h-4.5 w-auto object-contain hidden dark:block"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
