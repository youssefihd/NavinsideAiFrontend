// FILE: src/App.tsx
import "./i18n.ts";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { PrimeReactProvider } from "primereact/api";
import { useMsal } from "@azure/msal-react";
import { useEffect, useState } from "react";
import Partners from "./pages/Partners";
import Signup from "./pages/Signup.tsx";
import Signup2 from "./pages/signup2.tsx";
import Invoice from "./pages/Invoice.tsx";
// Layout
import { MainLayout } from "./components/layout/MainLayout";

// Auth
import { PrivateRoute } from "./components/auth/PrivateRoute";

// Pages
import Index from "./pages/Index";
import Loads from "./pages/Loads";
import Clients from "./pages/Clients";
import Carriers from "./pages/Carriers";
import Consignees from "./pages/Consignees";
import Equipments from "./pages/Equipments";
import Shippers from "./pages/Shippers";
import Users from "./pages/Users";
import CreateLoad from "./pages/CreateLoad";
import ConsigneeForm from "./pages/ConsigneeForm";
import CreateUpdateCarriers from "./pages/CreateUpdateCarriers";
import CreateUpdateShipper from "./pages/CreateUpdateShipper";
import CreateUpdateEquipment from "./pages/CreateUpdateEquipment";
import CreateUpdateUser from "./pages/CreateUpdateUser";
import Emails from "./pages/Emails";
import Login from "./pages/Login";
import Accounting from "./pages/Accounting";
import ClientAccount from "./pages/ClientAccount";
import CarrierInvoice from "./pages/CarrierInvoice";
import ChecklistViewPage from "./pages/ChecklistViewPage";
import LoadConfirmation from "./pages/print/LoadConfirmationPage.tsx";

// ✅ Make sure this file exists and default-exports the component
import CreateUpdateClient from "./pages/CreateUpdateClient";
import SignupConfirmation from "@/pages/SignupConfirmation.tsx";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";
import BillofLading from "./pages/BillofLading.tsx";


function AuthHandler({ onReady }: { onReady: () => void }) {
  const { instance } = useMsal();

  useEffect(() => {
    const init = async () => {
      try {
        // Depending on your msal-browser version, initialize() may be a no-op or required.
        // If you see errors here, you can remove initialize().
        // @ts-ignore
        if (typeof instance.initialize === "function") {
          // @ts-ignore
          await instance.initialize();
        }
        await instance.handleRedirectPromise();
        onReady();
      } catch (e) {
        console.error("MSAL redirect error:", e);
      }
    };
    init();
  }, [instance, onReady]);

  return null;
}

const queryClient = new QueryClient();

// Map :type -> page component
function PartnerTypeRoute() {
  const { type } = useParams<{ type: "clients" | "carriers" | "consignees" | "shippers" }>();
  switch (type) {
    case "clients":
      return <Clients />;
    case "carriers":
      return <Carriers />;
    case "consignees":
      return <Consignees />;
    case "shippers":
      return <Shippers />;
    default:
      return <Navigate to="../clients" replace />;
  }
}

const App = () => {
  const [ready, setReady] = useState(false);

  // --- NEW: derive basename from Vite BASE_URL and strip trailing slash ---
  const rawBase = (import.meta as any)?.env?.BASE_URL ?? "/";
  const basename = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;

  return (
    <QueryClientProvider client={queryClient}>
      <PrimeReactProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AuthHandler onReady={() => setReady(true)} />
          {ready && (
            <BrowserRouter basename={basename}>
              <Routes>
              <Route path="/invoice/:id" element={<Invoice />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/signup2" element={<Signup2 />} />
              <Route path="/SignupConfirmation" element={<SignupConfirmation />} />
                {/* Dashboard & Main Pages */}
                
                <Route path="/" element={<MainLayout><Index /></MainLayout>} />
                <Route path="/emails" element={<MainLayout><Emails /></MainLayout>} />

                {/* Loads */}
                <Route path="/loads" element={<MainLayout><Loads /></MainLayout>} />
                <Route path="/loads/create" element={<MainLayout><CreateLoad /></MainLayout>} />
                <Route path="/loads/update/:id" element={<MainLayout><CreateLoad /></MainLayout>} />
                <Route path="/print/load-confirmation/:id" element={<LoadConfirmation />} />
                <Route path="/billoflading/:id" element={<BillofLading />} />

                {/* Clients */}
                <Route path="/clients" element={<MainLayout><Clients /></MainLayout>} />
                <Route path="/clients/create" element={<MainLayout><CreateUpdateClient /></MainLayout>} />
                <Route path="/clients/edit/:id" element={<MainLayout><CreateUpdateClient /></MainLayout>} />

                {/* Carriers */}
                <Route path="/carriers" element={<MainLayout><Carriers /></MainLayout>} />
                <Route path="/carriers/create" element={<MainLayout><CreateUpdateCarriers /></MainLayout>} />
                <Route path="/carriers/edit/:id" element={<MainLayout><CreateUpdateCarriers /></MainLayout>} />

                {/* Consignees */}
                <Route path="/consignees" element={<MainLayout><Consignees /></MainLayout>} />
                <Route path="/consignees/create" element={<MainLayout><ConsigneeForm /></MainLayout>} />
                <Route path="/consignees/edit/:id" element={<MainLayout><ConsigneeForm /></MainLayout>} />

                {/* Equipments */}
                <Route path="/equipments" element={<MainLayout><Equipments /></MainLayout>} />
                <Route path="/equipments/create" element={<MainLayout><CreateUpdateEquipment /></MainLayout>} />
                <Route path="/equipments/edit/:id" element={<MainLayout><CreateUpdateEquipment /></MainLayout>} />

                {/* Shippers */}
                <Route path="/shippers" element={<MainLayout><Shippers /></MainLayout>} />
                <Route path="/shippers/create" element={<MainLayout><CreateUpdateShipper /></MainLayout>} />
                <Route path="/shippers/edit/:id" element={<MainLayout><CreateUpdateShipper /></MainLayout>} />

                {/* Users */}
                <Route path="/users" element={<MainLayout><Users /></MainLayout>} />
                <Route path="/users/create" element={<MainLayout><CreateUpdateUser /></MainLayout>} />
                <Route path="/users/edit/:id" element={<MainLayout><CreateUpdateUser /></MainLayout>} />

                {/* Partners (layout + nested child) */}
                <Route
                  path="/partners"
                  element={
                    <MainLayout>
                      <Partners />
                    </MainLayout>
                  }
                >
                  {/* /partners -> /partners/clients */}
                  <Route index element={<Navigate to="clients" replace />} />
                  {/* /partners/:type -> Clients | Carriers | Consignees | Shippers */}
                  <Route path=":type" element={<PartnerTypeRoute />} />
                </Route>

                {/* Accounting */}
                <Route
                  path="/accounting"
                  element={
                    <div className="h-full min-h-[280px] flex-1">
                      <MainLayout><Accounting /></MainLayout>
                    </div>
                  }
                />
                <Route path="/accounting/clients" element={<MainLayout><ClientAccount /></MainLayout>} />
                <Route path="/accounting/carriers" element={<MainLayout><CarrierInvoice /></MainLayout>} />

                {/* Checklist */}
                <Route path="/check" element={<MainLayout><ChecklistViewPage /></MainLayout>} />
              </Routes>
            </BrowserRouter>
          )}
        </TooltipProvider>
      </PrimeReactProvider>
    </QueryClientProvider>
  );
};

export default App;
