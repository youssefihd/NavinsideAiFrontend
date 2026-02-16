// FILE: src/components/layout/Navbar.tsx
// FULL, fixed Navbar for your CURRENT backend controller
// ✅ Uses region (not province)
// ✅ Uses fileToBase64 -> avatarBase64
// ✅ Fixes country normalization (clean)
// ✅ Fixes DOB key (uses dob)
// ✅ Fixes PUT URL to match your controller: PUT /api/users/{id}
// ✅ Sends only safe fields (no roles/companyId/etc.)
// ✅ Country Select (CANADA/USA) + Region dependent Select
// ✅ Resets region when country changes
// ✅ Keeps your popup UX + click-outside behavior

import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fileToBase64 } from "@/lib/fileToBase64";

interface NavbarProps {
  username?: string;
  email?: string;
}

type CountryCode = "CANADA" | "USA" | "";

interface UserProfile {
  companyName?: string;
  userId?: string; // backend uses userId
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarBase64?: string;
  phone?: string;
  dob?: string; // LocalDate string "YYYY-MM-DD" (best)
  address?: string;
  city?: string;
  region?: string; // "ON"/"QC"/"NY"...
  zip?: string;
  country?: CountryCode | string; // backend might return "Canada"
}

/* -----------------------------
   Dependent options
------------------------------ */
const CANADA_PROVINCES: Array<{ value: string; label: string }> = [
  { value: "AB", label: "Alberta" },
  { value: "BC", label: "British Columbia" },
  { value: "MB", label: "Manitoba" },
  { value: "NB", label: "New Brunswick" },
  { value: "NL", label: "Newfoundland and Labrador" },
  { value: "NS", label: "Nova Scotia" },
  { value: "NT", label: "Northwest Territories" },
  { value: "NU", label: "Nunavut" },
  { value: "ON", label: "Ontario" },
  { value: "PE", label: "Prince Edward Island" },
  { value: "QC", label: "Quebec" },
  { value: "SK", label: "Saskatchewan" },
  { value: "YT", label: "Yukon" },
];

const USA_STATES: Array<{ value: string; label: string }> = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "DC", label: "District of Columbia" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
];

/* -----------------------------
   Helpers
------------------------------ */
const normalizeCountryFromApi = (c?: string): CountryCode => {
  const v = (c ?? "").trim().toLowerCase();
  if (["canada", "ca"].includes(v)) return "CANADA";
  if (["usa", "us", "united states", "united states of america"].includes(v)) return "USA";
  return "";
};

// Backend stores "Canada" or "USA"
const toApiCountry = (c: CountryCode): string => {
  if (c === "CANADA") return "Canada";
  if (c === "USA") return "USA";
  return "";
};

const labelToCode = (labelOrCode: string, country: CountryCode): string => {
  const v = (labelOrCode || "").trim();
  if (!v) return "";
  const list = country === "CANADA" ? CANADA_PROVINCES : country === "USA" ? USA_STATES : [];
  if (list.some((x) => x.value === v)) return v;
  const hit = list.find((x) => x.label.toLowerCase() === v.toLowerCase());
  return hit?.value ?? "";
};

const safeCalendarDate = (dob?: string): Date | undefined => {
  if (!dob) return undefined;
  const d = new Date(dob.length === 10 ? `${dob}T00:00:00` : dob);
  return isNaN(d.getTime()) ? undefined : d;
};

export function Navbar({ username = "", email = "" }: NavbarProps) {
  const [user, setUser] = useState<UserProfile>({ username, email });
  const [form, setForm] = useState<UserProfile>({ username, email });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Load current user
  useEffect(() => {
    api
      .get("/api/users/me")
      .then((res) => {
        const raw = res.data as UserProfile;

        const uiCountry = normalizeCountryFromApi(raw.country as string);
        const uiRegion = labelToCode(raw.region || "", uiCountry);

        const mapped: UserProfile = {
          ...raw,
          country: uiCountry,
          region: uiRegion,
          dob: raw.dob ? String(raw.dob).slice(0, 10) : undefined,
        };

        setUser(mapped);
        setForm((f) => ({ ...f, ...mapped }));
      })
      .catch(() => {
        setUser({ username, email });
        setForm({ username, email });
      });
  }, [username, email]);

  const initials = (user.firstName || user.username || "U")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  // Click-outside to close
  useEffect(() => {
    if (!open) return;

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!panelRef.current) return;

      const clickedInsidePanel = panelRef.current.contains(target);
      const clickedCalendar = target.closest(".rdp");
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

  const regionOptions = useMemo(() => {
    if (form.country === "CANADA") return CANADA_PROVINCES;
    if (form.country === "USA") return USA_STATES;
    return [];
  }, [form.country]);

  const onCountryChange = (v: CountryCode) => {
    setForm((prev) => ({
      ...prev,
      country: v,
      region: "", // ✅ reset dependent field
    }));
  };

  const onRegionChange = (v: string) => {
    setForm((prev) => ({ ...prev, region: v }));
  };

  const handleImageUpload = async (file: File) => {
    try {
      const b64 = await fileToBase64(file);
      setForm((prev) => ({ ...prev, avatarBase64: b64 }));
    } catch (e) {
      console.error("Failed to read image:", e);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void handleImageUpload(file);
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      // Your backend only supports PUT /api/users/{id}
      const id = user.userId;
      if (!id) {
        console.error("Missing userId from /api/users/me response");
        return;
      }

      // Send only editable fields (do NOT send roles/companyId/userId)
      const payload: Partial<UserProfile> = {
         companyName: form.companyName || "",
        firstName: form.firstName || "",
        lastName: form.lastName || "",
        username: form.username || "",
        email: form.email || "",
        phone: form.phone || "",
        address: form.address || "",
        city: form.city || "",
        zip: form.zip || "",
        region: form.region || "",
        country: toApiCountry((form.country || "") as CountryCode) || "",
        dob: form.dob ? form.dob.slice(0, 10) : undefined,
        avatarBase64: form.avatarBase64,
      };

      await api.put(`/api/users/${id}`, payload);

      setUser((prev) => ({ ...prev, ...form }));
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1100);
    } catch (e) {
      console.error("Saving failed:", e);
    } finally {
      setSaving(false);
    }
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
            {user.avatarBase64 ? (
              <AvatarImage src={user.avatarBase64} alt={user.username} />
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
          <div className="absolute inset-0" />

          <div
            ref={panelRef}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className={[
              "relative pointer-events-auto transition-all duration-300 ease-out",
              "w-[min(880px,92vw)] max-h-[62vh] overflow-auto",
              "rounded-2xl border border-sky-100 bg-gradient-to-br from-white via-sky-50 to-violet-50",
              "bg-opacity-[var(--popup-opacity,100)]",
              "p-5 sm:p-6 hover:shadow-lg hover:-translate-y-0.5",
              "opacity-100 scale-100",
              "shadow-sm",
            ].join(" ")}
            style={{ ["--popup-opacity" as any]: "100" }}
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
              >
                <Avatar className="h-16 w-16 ring-1 ring-sky-200">
                  {form.avatarBase64 ? (
                    <AvatarImage src={form.avatarBase64} alt={form.username} />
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
<div className="text-base font-semibold text-slate-900 truncate">
      {form.companyName || user.companyName || "—"}
    </div>
              <input
                id="fileInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && void handleImageUpload(e.target.files[0])}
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

            {/* Form */}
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
                  value={form.phone || ""}
                  onChange={handleChange("phone")}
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
  <Input
    type="date"
    name="dob"
    value={form.dob || ""}
    max={new Date().toISOString().slice(0, 10)} // prevent future dates
    onChange={(e) =>
      setForm((prev) => ({
        ...prev,
        dob: e.target.value || null, // yyyy-mm-dd → LocalDate ✅
      }))
    }
  />
</div>
<div className="space-y-1.5 md:col-span-2">
  <Label>Company Name</Label>
  <Input
    placeholder="Eg: Clenc Logistics"
    value={form.companyName || ""}
    onChange={handleChange("companyName")}
    className="placeholder:text-gray-400"
  />
</div>
              <div className="space-y-1.5 md:col-span-2">
                <Label>Address 1</Label>
                <Input
                  placeholder="Eg: 123 Ocean Ave"
                  value={form.address || ""}
                  onChange={handleChange("address")}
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

              {/* Country */}
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Select value={(form.country || "") as CountryCode} onValueChange={onCountryChange}>
                  <SelectTrigger className="bg-white/80">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CANADA">Canada</SelectItem>
                    <SelectItem value="USA">USA</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Region */}
              <div className="space-y-1.5">
                <Label>{form.country === "USA" ? "State" : "Province"}</Label>
                <Select value={form.region || ""} onValueChange={onRegionChange} disabled={!form.country}>
                  <SelectTrigger className="bg-white/80">
                    <SelectValue placeholder={!form.country ? "Pick country first" : "Select"} />
                  </SelectTrigger>
                  <SelectContent>
                    {regionOptions.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Postal Code</Label>
                <Input
                  placeholder="Eg: H3Z 2Y7"
                  value={form.zip || ""}
                  onChange={handleChange("zip")}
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
