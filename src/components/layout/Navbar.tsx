import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogOut, Check, X, Upload } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format, isAfter } from "date-fns";
import api from "@/lib/axios";

interface NavbarProps {
  username?: string;
  email?: string;
}

interface UserProfile {
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  profilePicture?: string;
  direct?: string;
  dateOfBirth?: string;
  address1?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  country?: string;
}

export function Navbar({
  username = "",
  email = "",
}: NavbarProps) {
  const [user, setUser] = useState<UserProfile>({ username, email });
  const [form, setForm] = useState<UserProfile>({ username, email });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .get("/api/users/me")
      .then((res) => {
        setUser(res.data);
        setForm((f) => ({ ...f, ...res.data }));
      })
      .catch(() => setForm((f) => ({ ...f, username, email })));
  }, [username, email]);

  const initials = (user.firstName || user.username || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  // Click-outside to close
useEffect(() => {
  if (!open) return;
  const onDocClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!panelRef.current) return;

    // if the click is inside the main popup OR inside any floating UI (calendar, popover), do nothing
    const clickedInsidePanel = panelRef.current.contains(target);
    const clickedCalendar = target.closest(".rdp"); // DayPicker calendar root
    const clickedPopover = target.closest("[role='dialog'],[data-radix-popper-content-wrapper]");

    if (!clickedInsidePanel && !clickedCalendar && !clickedPopover) {
      setOpen(false);
    }
  };
  document.addEventListener("mousedown", onDocClick);
  return () => document.removeEventListener("mousedown", onDocClick);
}, [open]);

  const handleChange =
    (key: keyof UserProfile) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.put("/users/me", form);
      setUser(form);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1100);
    } catch (e) {
      console.error("Saving failed:", e);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const imageUrl = e.target?.result as string;
      setForm((prev) => ({ ...prev, profilePicture: imageUrl }));
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleImageUpload(file);
  };

  const logout = () => {
    localStorage.removeItem("accessToken");
    window.location.href = "/login";
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b bg-white px-4 sm:px-6">
      <div className="ml-auto flex items-center gap-2">
        <Button variant="ghost" className="h-8 px-2" title="Log out" onClick={logout}>
          <LogOut className="h-4 w-4" />
        </Button>

        {/* Avatar trigger */}
        <Button
          variant="ghost"
          className="relative h-9 w-9 rounded-full p-0"
          onClick={() => setOpen(true)}
          title="Open profile"
        >
          <Avatar className="h-9 w-9">
            {user.profilePicture ? (
              <AvatarImage src={user.profilePicture} alt={user.username} />
            ) : (
              <AvatarFallback className="bg-logistics-100 text-logistics-700">
                {initials}
              </AvatarFallback>
            )}
          </Avatar>
        </Button>
      </div>

      {/* Centered card popup (no dim overlay) */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          {/* stacking context, click-outside handled via document listener */}
          <div className="absolute inset-0" />

<div
  ref={panelRef}
  onDragOver={(e) => e.preventDefault()}
  onDrop={handleDrop}
  className={[
    "relative pointer-events-auto transition-all duration-300 ease-out",
    // Wider & shorter card
    "w-[min(880px,92vw)] max-h-[62vh] overflow-auto",
    // Solid Overview-style card with adjustable opacity
    "rounded-2xl border border-sky-100 bg-gradient-to-br from-white via-sky-50 to-violet-50",
    // Use this variable to control overall transparency (0–100)
    "bg-opacity-[var(--popup-opacity,100)]",
    // Spacing & hover-lift
    "p-5 sm:p-6 hover:shadow-lg hover:-translate-y-0.5",
    // Appear animation
    "opacity-100 scale-100",
    "shadow-sm",
  ].join(" ")}
  style={{ "--popup-opacity": "100" }} // 👈 control transparency here (e.g., 100 = solid, 80 = 20% transparent)
          >
            {/* Close */}
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3.5 top-3.5 rounded-full p-1.5 hover:bg-white/60 active:scale-95 transition"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header */}
            <div className="mb-4 flex items-center gap-4">
              <div
                className="relative group cursor-pointer"
                onClick={() => document.getElementById("fileInput")?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                title="Click or drag a photo to upload"
              >
                <Avatar className="h-16 w-16 ring-1 ring-sky-200">
                  {form.profilePicture ? (
                    <AvatarImage src={form.profilePicture} alt={form.username} />
                  ) : (
                    <AvatarFallback className="bg-logistics-100 text-logistics-700 text-lg">
                      {initials}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="absolute inset-0 rounded-full bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                  <Upload className="h-5 w-5" />
                </div>
              </div>
              <input
                id="fileInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
              />
              <div className="min-w-0">
                <div className="text-lg font-semibold truncate">
                  {(form.firstName || "") + " " + (form.lastName || "")}
                </div>
                <div className="text-sm text-gray-600 truncate">@{form.username}</div>
                <div className="text-xs text-gray-500 truncate">{form.email}</div>
                <p className="mt-1 text-xs text-gray-500">Click or drag a photo to upload</p>
              </div>
            </div>

            {/* Form: wider/shorter uses 2 columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>First Name</Label>
                <Input
                  placeholder="Eg: Sam"
                  value={form.firstName || ""}
                  onChange={handleChange("firstName")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Last Name</Label>
                <Input
                  placeholder="Eg: Ouhsaine"
                  value={form.lastName || ""}
                  onChange={handleChange("lastName")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Username</Label>
                <Input
                  placeholder="Eg: SamOuhsaine"
                  value={form.username || ""}
                  onChange={handleChange("username")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Direct</Label>
                <Input
                  placeholder="Eg: +1 (514) 555-0199"
                  value={form.direct || ""}
                  onChange={handleChange("direct")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="Eg: support@navinside.ai"
                  value={form.email || ""}
                  onChange={handleChange("email")}
                  className="placeholder:text-gray-400"
                />
              </div>

<div className="space-y-1.5">
  <Label>Date of Birth</Label>
  <Popover>
    <PopoverTrigger asChild>
      <Button
        variant="outline"
        className={`
          w-full justify-start text-left font-normal
          ${!form.dateOfBirth ? "text-gray-400" : ""}
        `}
      >
        <CalendarIcon className="mr-2 h-4 w-4 opacity-70" />
        {form.dateOfBirth
          ? format(new Date(form.dateOfBirth), "PPP")
          : "Select date"}
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="start">
      <Calendar
        mode="single"
        selected={form.dateOfBirth ? new Date(form.dateOfBirth) : undefined}
        onSelect={(date) => {
          if (date && !isAfter(date, new Date())) {
            setForm((prev) => ({
              ...prev,
              dateOfBirth: date.toISOString(),
            }));
          }
        }}
        disabled={(date) => isAfter(date, new Date())} // ❌ disables future dates
        className="[&_.rdp-day:hover]:bg-sky-100 [&_.rdp-day_selected]:bg-sky-500 [&_.rdp-day_selected]:text-white [&_.rdp-day_today]:ring-1 [&_.rdp-day_today]:ring-sky-400"
        initialFocus
      />
    </PopoverContent>
  </Popover>
</div>

              <div className="space-y-1.5 md:col-span-2">
                <Label>Address 1</Label>
                <Input
                  placeholder="Eg: 123 Ocean Ave"
                  value={form.address1 || ""}
                  onChange={handleChange("address1")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  placeholder="Eg: Montreal"
                  value={form.city || ""}
                  onChange={handleChange("city")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Province</Label>
                <Input
                  placeholder="Eg: Quebec"
                  value={form.province || ""}
                  onChange={handleChange("province")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Postal Code</Label>
                <Input
                  placeholder="Eg: H3Z 2Y7"
                  value={form.postalCode || ""}
                  onChange={handleChange("postalCode")}
                  className="placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input
                  placeholder="Eg: Canada"
                  value={form.country || ""}
                  onChange={handleChange("country")}
                  className="placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="mt-5 flex items-center justify-end gap-2">
              <Button variant="ghost" className="h-9" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className={[
                  "h-9 px-4 transition-all duration-500",
                  savedFlash
                    ? "bg-emerald-500/15 text-emerald-700 border border-emerald-500/40 hover:bg-emerald-500/20"
                    : "bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110",
                ].join(" ")}
              >
                {savedFlash ? (
                  <span className="flex items-center gap-2">
                    <Check className="h-4 w-4" />
                    Saved
                  </span>
                ) : saving ? (
                  "Saving..."
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
