import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "react-router-dom";

/**
 * Login page for the Navinside AI platform.
 *
 * Presents a transport‑themed login interface with company logo,
 * headline and a futuristic logistics background.  Successful login
 * stores the auth token and user details in local storage.
 */
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  // Authenticate the user and persist token / ids
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axios.post("/api/auth/token", {
        username,
        password,
      });

      const token = res.data.access_token;
      if (!token) throw new Error("No token received");

      localStorage.setItem("accessToken", token);
      localStorage.setItem("companyId", res.data.companyId);
      localStorage.setItem("userId", res.data.userId);
console.log("LOGIN RESPONSE", res.data);
console.log("saved token:", token);

      navigate("/");
    } catch (err) {
      toast({
        title: "Login failed",
        description: "Invalid username or password.",
        variant: "destructive",
      });
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center relative"
      style={{ backgroundImage: "url('/logistics-bg.png')" }}
    >
      {/* dark overlay for legibility */}
      <div className="absolute inset-0 bg-black/60"></div> 
      <div className="relative z-10 flex items-center justify-center min-h-screen px-4">
        <Card  className="w-full max-w-md shadow-2xl backdrop-blur-lg bg-white/35 dark:bg-gray-800/40 ring-1 ring-white/10 border-none">
          <CardContent className="p-6 space-y-6">
            <div className="flex flex-col items-center space-y-2">
              <img
                src="/nv1.png"
                alt="Navinside AI Logo"
                className="w-100 h-50 object-contain"
              />
                <h1 className="text-[20px] font text-center italic text-gray-800 dark:text-gray-100">
                  Empowering Logistics with AI
                </h1>
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
                <Button type="submit" className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50">
                Sign In
                </Button>
                <Button
                type="button"
                variant="outline"
                className="w-full transition-transform transform hover:scale-105 hover:bg-blue-900 hover:text-white hover:shadow-lg hover:shadow-blue-500/50 hover:border-blue-900"
                onClick={() => navigate("/signup")}
                >
                Create a Company Account
                </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
