import { useState,useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { fileToBase64 } from "@/lib/fileToBase64";

export default function Signup() {
  const navigate = useNavigate();
const [form, setForm] = useState({
  companyName: "",
  companyAddress: "",
  companyCity: "",
  companyRegion: "",
  companyZip: "",
  companyCountry: "Canada",
  companyPREmail: "",
  companyDispatchEmail: "",
  companyPhone: "",
  companyWebsite: "",
  companyType: "3PL",
  companyPayableTerms: "",
  companyReceivableTerms: "",
  companyLogo: null as File | null,         
  companyLogoBase64: "" as string,  
    employeesRange: "1-5",
  revenueRange: "$250K - $1M",         
});
useEffect(() => {
  const saved = localStorage.getItem("signupCompanyInfo");
  if (!saved) return;

  try {
    const data = JSON.parse(saved);

    setForm((prev) => ({
      ...prev,
      companyName: data.companyName ?? "",
      companyAddress: data.companyAddress ?? "",
      companyCity: data.companyCity ?? "",
      companyRegion: data.companyRegion ?? "",
      companyZip: data.companyZip ?? "",
      companyCountry: data.companyCountry ?? "Canada",
      companyPREmail: data.accountingEmail ?? "",
      companyDispatchEmail: data.dispatchEmail ?? "",
      companyPhone: data.companyPhone ?? "",
      companyWebsite: data.companyWebsite ?? "",
      companyType: data.companyType ?? "3PL",
      companyPayableTerms: data.payableTerms?.toString?.() ?? "",
      companyReceivableTerms: data.receivableTerms?.toString?.() ?? "",
      employeesRange: data.employeesRange ?? "1-5",
      revenueRange: data.revenueRange ?? "$250K - $1M",
      companyLogoBase64: data.companyLogoBase64 ?? "",
      companyLogo: null, // can't restore File object
    }));
  } catch {}
}, []);

  // Provincial/state options keyed by country
  const regionOptions: { [key: string]: string[] } = {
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
  };

 
  // Handle input/select changes
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // Persist company info and advance to step 2
const isBlank = (v: any) => String(v ?? "").trim() === "";

const handleNext = async (e: React.FormEvent) => {
  e.preventDefault();

  // ✅ validate all fields
  const requiredFields = [
    "companyName",
    "companyAddress",
    "companyCity",
    "companyCountry",
    "companyRegion",
    "companyZip",
    "companyPREmail",
    "companyDispatchEmail",
    "companyPhone",
    "companyWebsite",
    "companyType",
    "companyPayableTerms",
    "companyReceivableTerms",
    "employeesRange",
    "revenueRange",
  ] as const;

  for (const key of requiredFields) {
    if (isBlank((form as any)[key])) {
      toast({
        title: "Missing information",
        description: "Please fill in all fields before continuing.",
        variant: "destructive",
      });
      return;
    }
  }

  // ✅ logo required (either selected now OR already saved base64)
  if (!form.companyLogo && !form.companyLogoBase64) {
    toast({
      title: "Logo required",
      description: "Please upload your company logo to continue.",
      variant: "destructive",
    });
    return;
  }

  // ✅ also ensure terms are valid numbers
  const payable = Number(form.companyPayableTerms);
  const receivable = Number(form.companyReceivableTerms);
  if (Number.isNaN(payable) || Number.isNaN(receivable)) {
    toast({
      title: "Invalid terms",
      description: "Payable/Receivable terms must be valid numbers.",
      variant: "destructive",
    });
    return;
  }


  try {
   const logoBase64 =
  form.companyLogo
    ? await fileToBase64(form.companyLogo)
    : form.companyLogoBase64; // keep existing
    // Build the object you actually want to store
    const companyInfo = {
      companyName: form.companyName,
      companyAddress: form.companyAddress,
      companyCity: form.companyCity,
      companyRegion: form.companyRegion,
      companyZip: form.companyZip,
      companyCountry: form.companyCountry,

      accountingEmail: form.companyPREmail,          // ✅ rename to match backend DTO
      dispatchEmail: form.companyDispatchEmail,      // ✅ rename to match backend DTO
      companyPhone: form.companyPhone,
      companyWebsite: form.companyWebsite,
      companyType: form.companyType,
      payableTerms: form.companyPayableTerms ? Number(form.companyPayableTerms) : null,
      receivableTerms: form.companyReceivableTerms ? Number(form.companyReceivableTerms) : null,

      companyLogoBase64: logoBase64,  
        employeesRange: form.employeesRange,
  revenueRange: form.revenueRange,               // ✅ sendable string
    };

    localStorage.setItem("signupCompanyInfo", JSON.stringify(companyInfo));
    console.log("saved", companyInfo.companyLogoBase64?.slice(0,30));
    navigate("/signup2");
  } catch (err) {
    toast({
      title: "Unable to continue",
      description: "An error occurred while saving your company info.",
      variant: "destructive",
    });
  }
};
  return (
    <div
      className="min-h-screen bg-cover bg-center relative"
      style={{ backgroundImage: "url('/logistics-bg.png')" }}
    >
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/60" />
      <div className="relative z-10 flex items-center justify-center min-h-screen px-4">
        <Card className="w-full max-w-3xl shadow-2xl backdrop-blur-lg bg-white/35 dark:bg-gray-800/40 ring-1 ring-white/10 border-none">
          <CardContent className="p-8 space-y-6">
            <h2 className="text-3xl font-bold text-center text-gray-800 dark:text-gray-100">
              Your Company's Information
            </h2>
            
            <form onSubmit={handleNext} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center pt-6">
                {/* Left side - Company Name and Address */}
                <div className="sm:col-span-2 space-y-4">
                <div>
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  name="companyName"
                  placeholder="e.g., Acme Logistics Inc."
                  maxLength={100}
                  value={form.companyName}
                  onChange={handleChange}
                  required
                />
                </div>
                
                <div>
                <Label htmlFor="companyAddress">Address</Label>
                <Input
                  id="companyAddress"
                  name="companyAddress"
                  placeholder="e.g., 123 Main St."
                  maxLength={120}
                  value={form.companyAddress}
                  onChange={handleChange}
                  required
                />
                </div>
                </div>

                {/* Right side - Company Logo */}
                <div className="flex flex-col items-center justify-center space-y-3 sm:col-span-1 sm:pt-0">
                    <label
                    htmlFor="companyLogo"
                    className="h-40 w-40 rounded-full flex items-center justify-center cursor-pointer overflow-hidden bg-gray-200 dark:bg-gray-700"
                    >
                   {form.companyLogo ? (
  <img
    src={URL.createObjectURL(form.companyLogo)}
    alt="Logo preview"
    className="h-full w-full object-cover"
  />
) : form.companyLogoBase64 ? (
  <img
    src={form.companyLogoBase64}
    alt="Logo preview"
    className="h-full w-full object-cover"
  />
) : (
  <span className="text-gray-500">Logo</span>
)}

                    </label>
                  <input
                    id="companyLogo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]??null;
                       setForm((prev) => ({ ...prev, companyLogo: file }));
                    }}
                    className="hidden"
                  />
                </div>
                </div>

              

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="companyCity">City</Label>
                    <Input
                      id="companyCity"
                      name="companyCity"
                      placeholder="e.g., Toronto"
                      maxLength={60}
                      value={form.companyCity}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="companyCountry">Country</Label>
                    <select
                      id="companyCountry"
                      required
                      name="companyCountry"
                      value={form.companyCountry}
                      onChange={handleChange}
                      className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                    >
                      {Object.keys(regionOptions).map((country) => (
                        <option key={country} value={country}>
                          {country}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="companyRegion">
                      {form.companyCountry === "USA" ? "State" : "Province"}
                    </Label>
                    <select
                      id="companyRegion"
                      name="companyRegion"
                      required
                      value={form.companyRegion}
                      onChange={handleChange}
                      className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                    >
                      <option value="">Select a state or province</option>
                      {regionOptions[form.companyCountry].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="companyZip">Zip/Postal Code</Label>
                    <Input
                      id="companyZip"
                      name="companyZip"
                      placeholder="e.g., M5H 2N2 or 10001"
                      maxLength={12}
                      value={form.companyZip}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="companyPREmail">Accounts P/R Email</Label>
                    <Input
                      id="companyPREmail"
                      name="companyPREmail"
                      type="email"
                      placeholder="e.g., ap@acme.com"
                      maxLength={120}
                      value={form.companyPREmail}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="companyDispatchEmail">Dispatch Email</Label>
                    <Input
                      id="companyDispatchEmail"
                      name="companyDispatchEmail"
                      type="email"
                      required
                      placeholder="e.g., dispatch@acme.com"
                      maxLength={120}
                      value={form.companyDispatchEmail}
                      onChange={handleChange}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="companyPhone">Company Phone Number</Label>
                    <Input
                      id="companyPhone"
                      name="companyPhone"
                      type="tel"
                      placeholder="e.g., 555-123-4567"
                      maxLength={20}
                      value={form.companyPhone}
                      required
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <Label htmlFor="companyWebsite">Website</Label>
                    <Input
                      id="companyWebsite"
                      name="companyWebsite"
                      placeholder="e.g., https://acme.com"
                      maxLength={120}
                      value={form.companyWebsite}
                      required
                      onChange={handleChange}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                  <Label htmlFor="companyType">Company Type</Label>
                  <select
                    id="companyType"
                    name="companyType"
                    value={form.companyType}
                    required
                    onChange={handleChange}
                    className="mt-0 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
                  >
                    <option value="3PL">3PL</option>
                    <option value="Freight Broker">Freight Broker</option>
                    <option value="Carrier">Carrier</option>
                  </select>
                  </div>
                  <div>
                  <Label htmlFor="companyPayableTerms">Payable Terms</Label>
                  <Input
                    id="companyPayableTerms"
                    name="companyPayableTerms"
                    type="number"
                    required
                    placeholder="e.g., 45"
                    min={0}
                    max={365}
                    value={form.companyPayableTerms || ""}
                    onChange={handleChange}
                  />
                  </div>
                  <div>
                  <Label htmlFor="companyReceivableTerms">Receivable Terms</Label>
                  <Input
                    id="companyReceivableTerms"
                    name="companyReceivableTerms"
                    type="number"
                    placeholder="e.g., 25"
                    min={0}
                    required
                    max={365}
                    value={form.companyReceivableTerms || ""}
                    onChange={handleChange}
                  />
                  </div>
                   </div>
    <Label htmlFor="employeesRange">Employees</Label>
    <select
      id="employeesRange"
      name="employeesRange"
      value={form.employeesRange}
      required
      onChange={handleChange}
      className="mt-0 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
    >
      <option value="1-5">1-5</option>
      <option value="6-15">6-15</option>
      <option value="16-50">16-50</option>
      <option value="51-150">51-150</option>
      <option value="151-500">151-500</option>
      <option value="500+">500+</option>
    </select>


  {/* ✅ NEW: Revenue Range */}
  <div>
    <Label htmlFor="revenueRange">Revenue</Label>
    <select
      id="revenueRange"
      name="revenueRange"
      value={form.revenueRange}
      required
      onChange={handleChange}
      className="mt-0 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white/70 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-2"
    >
      <option value="&lt; $250K">&lt; $250K</option>
      <option value="$250K - $1M">$250K - $1M</option>
      <option value="$1M - $5M">$1M - $5M</option>
      <option value="$5M - $20M">$5M - $20M</option>
      <option value="$20M - $100M">$20M - $100M</option>
      <option value="$100M+">$100M+</option>
    </select>
  </div>
</div>

              {/* Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button
                  type="submit"
                  className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50"
                >
                  Next
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50 hover:border-blue-900"
                  onClick={() => navigate("/login")}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
