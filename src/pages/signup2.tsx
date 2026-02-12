import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/ui/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fileToBase64 } from "@/lib/fileToBase64";
import axios from "@/lib/axios";
/**
 * Signup step 2 – User information (FRONTEND ONLY)
 *
 * - No backend calls
 * - Validates fields
 * - Saves combined payload to localStorage
 * - Redirects to /signupconfirmation
 */
export default function Signup2() {
  const navigate = useNavigate();

  const regionOptions: { [key: string]: string[] } = useMemo(
    () => ({
      Canada: [
        "Alberta",
        "British Columbia",
        "Manitoba",
        "New Brunswick",
        "Newfoundland and Labrador",
        "Nova Scotia",
        "Ontario",
        "Prince Edward Island",
        "Quebec",
        "Saskatchewan",
        "Northwest Territories",
        "Nunavut",
        "Yukon",
      ],
      USA: [
        "Alabama",
        "Alaska",
        "Arizona",
        "Arkansas",
        "California",
        "Colorado",
        "Connecticut",
        "Delaware",
        "Florida",
        "Georgia",
        "Hawaii",
        "Idaho",
        "Illinois",
        "Indiana",
        "Iowa",
        "Kansas",
        "Kentucky",
        "Louisiana",
        "Maine",
        "Maryland",
        "Massachusetts",
        "Michigan",
        "Minnesota",
        "Mississippi",
        "Missouri",
        "Montana",
        "Nebraska",
        "Nevada",
        "New Hampshire",
        "New Jersey",
        "New Mexico",
        "New York",
        "North Carolina",
        "North Dakota",
        "Ohio",
        "Oklahoma",
        "Oregon",
        "Pennsylvania",
        "Rhode Island",
        "South Carolina",
        "South Dakota",
        "Tennessee",
        "Texas",
        "Utah",
        "Vermont",
        "Virginia",
        "Washington",
        "West Virginia",
        "Wisconsin",
        "Wyoming",
      ],
    }),
    [],
  );

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    userEmail: "",
    userPhone: "",
    userDOB: "",
    position: "President",
    userAddress: "",
    userCity: "",
    userRegion: "",
    userZip: "",
    userCountry: "Canada",
    password: "",
    confirmPassword: "",
  });

  const [avatar, setAvatar] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [companyInfo, setCompanyInfo] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem("signupCompanyInfo");
    if (saved) {
      try {
        setCompanyInfo(JSON.parse(saved));
      } catch {
        // ignore parse errors
      }
    } else {
      navigate("/signup");
    }
  }, [navigate]);

const handleChange = (
  e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
) => {
  const { name, value } = e.target;

  if (name === "userCountry") {
    setForm((prev) => ({ ...prev, userCountry: value, userRegion: "" }));
    return;
  }

  // ✅ NO SPACES in username
  if (name === "username") {
    const cleaned = value.replace(/\s+/g, ""); // remove all whitespace
    setForm((prev) => ({ ...prev, username: cleaned }));
    return;
  }

  setForm((prev) => ({ ...prev, [name]: value }));
};


  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.type.startsWith("image/")) {
      setAvatar(file);
    } else if (file) {
      toast({
        title: "Invalid file",
        description: "Avatar must be an image file (PNG/JPG/WEBP).",
        variant: "destructive",
      });
      e.target.value = "";
      setAvatar(null);
    }
  };

  const isBlank = (v: any) => String(v ?? "").trim() === "";

const handleSignup = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!companyInfo) return;

  const requiredFields = [
    "fullName",
    "username",
    "userEmail",
    "userPhone",
    "userDOB",
    "position",
    "userAddress",
    "userCity",
    "userCountry",
    "userRegion",
    "userZip",
    "password",
    "confirmPassword",
  ] as const;

  for (const key of requiredFields) {
    if (isBlank((form as any)[key])) {
      toast({
        title: "Missing information",
        description: "Please fill in all fields before creating your account.",
        variant: "destructive",
      });
      return;
    }
  }

  // ✅ avatar required
  if (!avatar) {
    toast({
      title: "Avatar required",
      description: "Please upload your avatar to continue.",
      variant: "destructive",
    });
    return;
  }

  // ✅ password match
  if (form.password !== form.confirmPassword) {
    toast({
      title: "Password mismatch",
      description: "Passwords do not match. Please try again.",
      variant: "destructive",
    });
    return;
  }

  try {
    let avatarBase64: string | null = null;
    if (avatar) {
      avatarBase64 = await fileToBase64(avatar);
    }

    // split fullName => firstName / lastName (simple version)
    const parts = form.fullName.trim().split(" ");
    const firstName = parts[0] ?? "";
    const lastName = parts.slice(1).join(" ") ?? "";

    const payload = {
      company: companyInfo,
      user: {
        username: form.username,
        email: form.userEmail,
        password: form.password,
        firstName,
        lastName,

        phone: form.userPhone,
        position: form.position,
        address: form.userAddress,
        city: form.userCity,
        region: form.userRegion,
        zip: form.userZip,
        country: form.userCountry,
        dob: form.userDOB || null,

        avatarBase64, // ✅
      },
    };

    // ✅ call backend
    const res = await axios.post("/api/auth/company-signup", payload);

    // assuming backend returns { access_token, token_type, expires_in, companyId, userId }
    const token = res.data?.access_token;
    if (!token) {
      throw new Error("Token missing from response");
    }

    // ✅ clear drafts, keep only token
    localStorage.removeItem("signupCompanyInfo");
    localStorage.removeItem("signupApplicationDraft"); // if you used it before
    localStorage.setItem("token", token);
    localStorage.setItem("companyId", res.data?.companyId ?? "");
    localStorage.setItem("userId", res.data?.userId ?? "");

    toast({
      title: "Account created",
      description: "You are now logged in.",
    });

    navigate("/"); // or wherever your app lands after login
  } catch (err: any) {
    if (err?.response?.status === 409) {
  toast({
    title: "Company already exists",
    description: err.response.data?.message || "This company name is already registered.",
    variant: "destructive",
  });
  return;
}

    toast({
      title: "Signup failed",
      description:
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Something went wrong.",
      variant: "destructive",
    });
  }
};
  return (
    <div
      className="min-h-screen bg-cover bg-center relative"
      style={{ backgroundImage: "url('/logistics-bg.png')" }}
    >
      
      <div className="absolute inset-0 bg-black/60" />
      <div className="relative z-10 flex items-center justify-center min-h-screen px-4">
        <Card className="w-full max-w-3xl shadow-2xl backdrop-blur-lg bg-white/35 dark:bg-gray-800/40 ring-1 ring-white/10 border-none">
          <CardContent className="p-8 space-y-6">
            <h2 className="text-3xl font-bold text-center text-gray-800 dark:text-gray-100">
              User Information
            </h2>
             <form onSubmit={handleSignup} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              <div className="sm:col-span-2 space-y-4">
               
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    placeholder="e.g., Jane Doe"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    name="username"
                    placeholder="e.g., janedoe"
                    value={form.username}
                    onChange={handleChange}
                     onKeyDown={(e) => e.key === " " && e.preventDefault()}
pattern="^\S+$"
title="Username can't contain spaces."
                    required
                  />
                </div>
              </div>

              <div className="flex flex-col items-center justify-center space-y-3 sm:col-span-1 sm:pt-0">
                <label
                  htmlFor="avatarUpload"
                  className="h-40 w-40 rounded-full flex items-center justify-center cursor-pointer overflow-hidden bg-gray-200 dark:bg-gray-700"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {avatar ? (
                    <img
                      src={URL.createObjectURL(avatar)}
                      alt="Avatar preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-gray-500">Avatar</span>
                  )}
                </label>

                <input
                  ref={fileInputRef}
                  id="avatarUpload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                  required
                />
              </div>
            </div>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <Label htmlFor="userAddress">Address</Label>
                    <Input
                      id="userAddress"
                      name="userAddress"
                      placeholder="e.g., 456 Market St."
                      value={form.userAddress}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="userCity">City</Label>
                    <Input
                      id="userCity"
                      name="userCity"
                      placeholder="e.g., Vancouver"
                      value={form.userCity}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <Label htmlFor="userCountry">Country</Label>
                    <select
                      id="userCountry"
                      required
                      name="userCountry"
                      value={form.userCountry}
                      onChange={handleChange}
                      className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                    >
                      {Object.keys(regionOptions).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="userRegion">
                      {form.userCountry === "USA" ? "State" : "Province"}
                    </Label>
                    <select
                      id="userRegion"
                      name="userRegion"
                      required
                      value={form.userRegion}
                      onChange={handleChange}
                      className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                    >
                      <option value="">Select a state or province</option>
                      {regionOptions[form.userCountry].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <Label htmlFor="userZip">Zip/Postal Code</Label>
                    <Input
                      id="userZip"
                      name="userZip"
                      placeholder="e.g., V6B 1A1 or 30301"
                      value={form.userZip}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="userEmail">Email</Label>
                    <Input
                      id="userEmail"
                      name="userEmail"
                      type="email"
                      placeholder="e.g., jane.doe@example.com"
                      value={form.userEmail}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <Label htmlFor="userDOB">Date of Birth</Label>
                    <Input
                      id="userDOB"
                      name="userDOB"
                      type="date"
                      value={form.userDOB}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="userPhone">Direct Phone Number</Label>
                      <Input
                        id="userPhone"
                        name="userPhone"
                        type="tel"
                        placeholder="e.g., 555-987-6543"
                        value={form.userPhone}
                        onChange={handleChange}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="position">Position</Label>
                      <select
                        id="position"
                        name="position"
                        value={form.position}
                        onChange={handleChange}
                        required
                        className="mt-0 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                      >
                        <option value="President">President</option>
                        <option value="Manager">Manager</option>
                        <option value="Dispatcher">Dispatcher</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Create a strong password"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
  <Button
    type="submit"
     className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50"
  >
    Create Account
  </Button>

                <Button
  type="button"
  variant="outline"
  className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50 hover:border-blue-900"
  onClick={() => navigate("/signup")}
>
  Back
</Button>

                
              </div>
                </form>
          </CardContent>
        </Card>
      </div>
    </div>
  
  );
}
