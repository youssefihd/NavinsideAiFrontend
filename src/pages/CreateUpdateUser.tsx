// src/pages/CreateUpdateUser.tsx
// Backend-aligned version:
// - roles are sent ONLY as query param (?roles=User), NOT in body
// - only one role exists: User (fixed, no MultiSelect)
// - POST requires companyId (query param) + password in body
// - PUT can omit password (keeps existing)
// - field names aligned with backend columns: address, region, zip, dob, avatarBase64

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Upload, Check, X, ArrowLeft } from "lucide-react";
import { format, isAfter } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* -----------------------------
   Types
------------------------------ */
type CountryCode = "CANADA" | "USA" | "";
type RoleName = "User"; // backend only has User

interface UserProfileForm {
  username: string;
  email: string;

  firstName?: string;
  lastName?: string;

  // store as base64 string if you want to send it (avatar_base64)
  profilePicture?: string;

  direct?: string; // phone
  dateOfBirth?: string;

  address1?: string;
  city?: string;
  province?: string; // region
  postalCode?: string; // zip
  country?: CountryCode;

  password?: string;

  // UI only; not sent in body
  role: RoleName;
}

/* -----------------------------
   Dependent lists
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
function initialsFor(firstName?: string, lastName?: string, username?: string) {
  const base = `${firstName || ""} ${lastName || ""}`.trim() || username || "U";
  return base
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

function safeIsoOrEmpty(value?: string) {
  if (!value) return "";
  return value;
}

/* -----------------------------
   Main Page
------------------------------ */
export default function CreateUpdateUser() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<UserProfileForm>({
    username: "",
    email: "",
    firstName: "",
    lastName: "",
    profilePicture: "",
    direct: "",
    dateOfBirth: "",
    address1: "",
    city: "",
    province: "",
    postalCode: "",
    country: "",
    password: "",
    role: "User",
  });

  const avatarInitials = useMemo(
    () => initialsFor(form.firstName, form.lastName, form.username),
    [form.firstName, form.lastName, form.username]
  );

  const regionOptions = useMemo(() => {
    if (form.country === "CANADA") return CANADA_PROVINCES;
    if (form.country === "USA") return USA_STATES;
    return [];
  }, [form.country]);

  /* -----------------------------
     Fetch user if edit
  ------------------------------ */
  useEffect(() => {
    let mounted = true;

    const loadUserIfEdit = async () => {
      if (!isEdit || !id) return;

      const res = await api.get(`/api/users/${id}`);
      const u = res.data;

      if (!mounted) return;

      const country: CountryCode =
        u?.country === "CANADA" || u?.country === "USA" ? u.country : "";

      setForm((prev) => ({
        ...prev,
        username: u?.username ?? "",
        email: u?.email ?? "",
        firstName: u?.firstName ?? "",
        lastName: u?.lastName ?? "",
        profilePicture: u?.avatarBase64 ?? u?.profilePicture ?? "",
        direct: u?.phone ?? u?.direct ?? "",
        dateOfBirth: safeIsoOrEmpty(u?.dob ?? u?.dateOfBirth ?? ""),
        address1: u?.address ?? u?.address1 ?? "",
        city: u?.city ?? "",
        country,
        province: u?.region ?? u?.province ?? "",
        postalCode: u?.zip ?? u?.postalCode ?? "",
        password: "", // never preload password
        role: "User",
      }));
    };

    (async () => {
      try {
        setLoading(true);
        await loadUserIfEdit();
      } catch (err) {
        console.error(err);
        toast({
          title: "Error",
          description: "Failed to load user.",
          variant: "destructive",
        });
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [id, isEdit]);

  /* -----------------------------
     Handlers
  ------------------------------ */
  const setField =
    <K extends keyof UserProfileForm>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setForm((p) => ({ ...p, [key]: val }));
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

  const onCountryChange = (v: CountryCode) => {
    setForm((prev) => ({
      ...prev,
      country: v,
      province: "",
    }));
  };

  const onProvinceChange = (v: string) => {
    setForm((prev) => ({ ...prev, province: v }));
  };

  /* -----------------------------
     Submit
  ------------------------------ */
  const companyId = localStorage.getItem("companyId") || "";
  const rolesParam = "User"; // only role supported by your backend

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  // ... validation code ...

  // ✅ Build payload WITHOUT roles field
  const payload: any = {
    username: form.username.trim(),
    email: form.email.trim(),
    firstName: form.firstName || "",
    lastName: form.lastName || "",
    phone: form.direct || "",
    address: form.address1 || "",
    city: form.city || "",
    region: form.province || "",
    zip: form.postalCode || "",
    country: form.country || "",
    dob: form.dateOfBirth ? form.dateOfBirth.slice(0, 10) : null,
    avatarBase64: form.profilePicture || "",
  };

  // ✅ Explicitly ensure no roles in payload
  delete payload.roles;

  if (!isEdit || form.password?.trim()) {
    payload.password = form.password.trim();
  }

  try {
    setSaving(true);

    // ✅ Roles ONLY in query string
    const queryParams = new URLSearchParams({
      roles: rolesParam,
      ...(isEdit ? {} : { companyId: companyId }),
    });

    if (isEdit && id) {
      await api.put(`/api/users/${id}?${queryParams.toString()}`, payload);
      toast({ title: "User updated" });
      navigate("/users");
    } else {
      // Add this before your api calls
console.log("Payload being sent:", JSON.stringify(payload, null, 2));
      await api.post(`/api/users?${queryParams.toString()}`, payload);
      toast({ title: "User created" });
      navigate("/users");
    }

    // ... rest of success handling ...
  } catch (err: any) {
    console.error("Full error:", err.response?.data);
    // ... error handling ...
  }
};

  return (
    <div className="w-full px-2 md:px-6 space-y-6">
      {/* Top bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            className="h-9 px-2"
            onClick={() => navigate("/users")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {isEdit ? "Edit user" : "Create user"}
            </h2>
            <div className="mt-1 text-sm text-gray-500">
              {isEdit
                ? "Update user details and access."
                : "Create a user profile and assign access."}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" className="h-9" onClick={() => navigate("/users")}>
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>

          <Button
            type="submit"
            form="user-form"
            disabled={saving || loading}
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
            ) : isEdit ? (
              "Update"
            ) : (
              "Create"
            )}
          </Button>
        </div>
      </div>

      {/* Card wrapper */}
      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="relative rounded-2xl border border-sky-100/60 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40 p-4 md:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
      >
        {loading ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-slate-500">
            Loading…
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="mb-5 flex flex-col sm:flex-row sm:items-start gap-4">
              <div
                className="relative group w-fit cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
                title="Click or drag a photo to upload"
              >
                <Avatar className="h-16 w-16 ring-1 ring-sky-200 bg-white">
                  {form.profilePicture ? (
                    <AvatarImage src={form.profilePicture} alt={form.username || "user"} />
                  ) : (
                    <AvatarFallback className="bg-white text-sky-700">
                      {avatarInitials}
                    </AvatarFallback>
                  )}
                </Avatar>

                <div className="absolute inset-0 rounded-full bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                  <Upload className="h-5 w-5" />
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  e.target.files?.[0] && handleImageUpload(e.target.files[0])
                }
              />

              <div className="min-w-0">
                <div className="text-lg font-semibold truncate">
                  {(form.firstName || "").trim() || (form.lastName || "").trim()
                    ? `${form.firstName || ""} ${form.lastName || ""}`.trim()
                    : "User profile"}
                </div>
                <div className="text-sm text-gray-600 truncate">
                  @{form.username || "username"}
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {form.email || "email"}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Click or drag a photo to upload
                </p>
              </div>
            </div>

            {/* Form */}
            <form id="user-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>First Name</Label>
                  <Input
                    placeholder="Eg: Sam"
                    value={form.firstName || ""}
                    onChange={setField("firstName")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Last Name</Label>
                  <Input
                    placeholder="Eg: Ouhsaine"
                    value={form.lastName || ""}
                    onChange={setField("lastName")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Username</Label>
                  <Input
                    placeholder="Eg: SamOuhsaine"
                    value={form.username}
                    onChange={setField("username")}
                    className="placeholder:text-gray-400"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Direct</Label>
                  <Input
                    placeholder="Eg: +1 (514) 555-0199"
                    value={form.direct || ""}
                    onChange={setField("direct")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    placeholder="Eg: support@navinside.ai"
                    value={form.email}
                    onChange={setField("email")}
                    className="placeholder:text-gray-400"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Date of Birth</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={[
                          "w-full justify-start text-left font-normal bg-white/80",
                          !form.dateOfBirth ? "text-gray-400" : "",
                        ].join(" ")}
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
                        selected={
                          form.dateOfBirth ? new Date(form.dateOfBirth) : undefined
                        }
                        onSelect={(date) => {
                          if (date && !isAfter(date, new Date())) {
                            setForm((prev) => ({
                              ...prev,
                              dateOfBirth: date.toISOString(),
                            }));
                          }
                        }}
                        disabled={(date) => isAfter(date, new Date())}
                        className="[&_.rdp-day:hover]:bg-sky-100 [&_.rdp-day_selected]:bg-sky-500 [&_.rdp-day_selected]:text-white [&_.rdp-day_today]:ring-1 [&_.rdp-day_today]:ring-sky-400"
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label>Address</Label>
                  <Input
                    placeholder="Eg: 123 Ocean Ave"
                    value={form.address1 || ""}
                    onChange={setField("address1")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input
                    placeholder="Eg: Montreal"
                    value={form.city || ""}
                    onChange={setField("city")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Select
                    value={(form.country || "") as CountryCode}
                    onValueChange={onCountryChange}
                  >
                    <SelectTrigger className="bg-white/80">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CANADA">Canada</SelectItem>
                      <SelectItem value="USA">USA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{form.country === "USA" ? "State" : "Province"}</Label>
                  <Select
                    value={form.province || ""}
                    onValueChange={onProvinceChange}
                    disabled={!form.country}
                  >
                    <SelectTrigger className="bg-white/80">
                      <SelectValue
                        placeholder={!form.country ? "Pick country first" : "Select"}
                      />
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
                  <Label>Postal / Zip Code</Label>
                  <Input
                    placeholder="Eg: H3Z 2Y7"
                    value={form.postalCode || ""}
                    onChange={setField("postalCode")}
                    className="placeholder:text-gray-400"
                  />
                </div>

                {/* Role fixed */}
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Role</Label>
                  <Input value="User" disabled className="bg-white/80" />
                  <div className="text-xs text-slate-500">
                    Only one role is available right now.
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={form.password || ""}
                    onChange={setField("password")}
                    placeholder={isEdit ? "Leave blank to keep current password" : ""}
                    required={!isEdit}
                    className="placeholder:text-gray-400"
                  />
                  {isEdit && (
                    <div className="text-xs text-slate-500">
                      Leave blank to keep the current password.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9"
                  onClick={() => navigate("/users")}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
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
                  ) : isEdit ? (
                    "Update"
                  ) : (
                    "Create"
                  )}
                </Button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
