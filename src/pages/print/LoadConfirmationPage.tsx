import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "@/lib/axios";

// ✅ import the actual template component (NOT the page itself)
import LoadConfirmation from "@/pages/LoadConfirmation"; 
// ^ change this path to wherever your template component is located

export default function LoadConfirmationPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const companyId = localStorage.getItem("companyId") || "";

  useEffect(() => {
    if (!id) return;

    (async () => {
      try {
        setLoading(true);

        // ✅ correct endpoint you said: /api/loads/${id}
        const res = await api.get(`/api/loads/${id}`, {
          params: { companyId }, // keep if backend expects it
        });

        // ✅ map/transform if needed (if your template expects a different shape)
        // If your backend already returns exactly what LoadConfirmation expects:
        setData(res.data);

      } finally {
        setLoading(false);
      }
    })();
  }, [id, companyId]);

  // ✅ auto print after data is ready
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, [data]);

  if (loading) return <div className="p-6 text-sm text-slate-600">Loading...</div>;
  if (!data) return <div className="p-6 text-sm text-red-600">No data</div>;

  // ✅ pass fetched data (NOT realDataFromApi)
  return <LoadConfirmation data={data} />;
}
