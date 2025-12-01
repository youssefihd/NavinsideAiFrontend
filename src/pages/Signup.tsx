import AutocompleteInput from "../components/common/AutoCompleteInput";
import axios from "@/lib/axios";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";

export default function Signup() {
  const navigate = useNavigate();

  const [companies, setCompanies] = useState([]);

  const [selectedCompany, setSelectedCompany] = useState(null);

  const [form, setForm] = useState({
    companyName: "",
    companyAddress: "",
    accountingEmail: "",
    username: "",
    email: "",
    password: "",
    firstName: "",
    lastName: "",
  });

  // Fetch companies for autocomplete
  useEffect(() => {
    axios.get("/api/companies/public-list").then((res) => {
      setCompanies(res.data);
    });
  }, []);

  // When user selects any company field → autofill all company fields
  const applyCompanySelection = (company) => {
    setSelectedCompany(company);

    setForm({
      ...form,
      companyName: company.companyName,
      companyAddress: company.companyAddress,
      accountingEmail: company.accountingEmail,
    });
  };

  const handleChange = (e) =>
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

  const handleSignup = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post("/api/auth/company-signup", form);
      toast({ title: "Company created successfully!" });

      localStorage.setItem("accessToken", res.data.access_token);
      navigate("/");
    } catch (err) {
      toast({
        title: "Signup failed",
        description: err.response?.data?.error || "Something went wrong.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <Card className="w-full max-w-xl shadow-xl">
        <CardContent className="p-6 space-y-6">
          <h2 className="text-2xl font-bold text-center">Create Company Account</h2>

          <form onSubmit={handleSignup} className="grid grid-cols-2 gap-4">

            {/* COMPANY NAME */}
            <div className="col-span-2">
              <AutocompleteInput
                label="Company Name"
                value={{ label: form.companyName }}
                suggestions={companies}
                onChange={applyCompanySelection}
                placeholder="Type to search company name..."
              />
            </div>

            {/* COMPANY ADDRESS */}
            <div className="col-span-2">
              <AutocompleteInput
                label="Company Address"
                value={{ label: form.companyAddress }}
                suggestions={companies.map(c => ({ ...c, label: c.address }))}
                onChange={applyCompanySelection}
                placeholder="Type to search company address..."
              />
            </div>

            {/* ACCOUNTING EMAIL */}
            <div className="col-span-2">
              <AutocompleteInput
                label="Accounting Email"
                value={{ label: form.accountingEmail }}
                suggestions={companies.map(c => ({ ...c, label: c.accountingEmail }))}
                onChange={applyCompanySelection}
                placeholder="Type to search accounting email..."
              />
            </div>

            {/* FIRST NAME */}
            <div>
              <Label>First Name</Label>
              <Input name="firstName" value={form.firstName} onChange={handleChange} />
            </div>

            {/* LAST NAME */}
            <div>
              <Label>Last Name</Label>
              <Input name="lastName" value={form.lastName} onChange={handleChange} />
            </div>

            {/* USERNAME */}
            <div>
              <Label>Username</Label>
              <Input name="username" value={form.username} onChange={handleChange} />
            </div>

            {/* EMAIL */}
            <div>
              <Label>Email</Label>
              <Input name="email" value={form.email} onChange={handleChange} />
            </div>

            {/* PASSWORD */}
            <div className="col-span-2">
              <Label>Password</Label>
              <Input type="password" name="password" value={form.password} onChange={handleChange} />
            </div>

            <Button type="submit" className="col-span-2 w-full">
              Create Account
            </Button>

            <Button
              type="button"
              variant="outline"
              className="col-span-2 w-full"
              onClick={() => navigate("/login")}
            >
              Back to Login
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
