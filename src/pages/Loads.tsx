import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/axios";
import { DataTable } from "@/components/common/DataTable";
import { StatusDistributionChart, Status } from "@/components/common/StatusDistributionChart";
import { toast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export interface LoadSummary {
  id: number;
  price?: number;
  cost?: number;
  totalPrice?: number;
  totalCost?: number;
  profit?: number;
  type?: string;
  status?: string | null;
  pickup?: {
    id: number;
    name?: string;
  } | null;
  delivery?: {
    id: number;
    name?: string;
  } | null;
  carrier?: {
    id: number;
    name?: string;
  } | null;
}

const getStatusEnum = (status: string | null | undefined): Status => {
  if (!status) return Status.Quoting;
  
  const normalized = status.toLowerCase();
  switch (normalized) {
    case "quoting":
      return Status.Quoting;
    case "confirmed":
      return Status.Confirmed;
    case "pickedup":
      return Status.PickedUp;
    case "delivered":
      return Status.Delivered;
    case "lost":
      return Status.Lost;
    case "canceled":
    case "cancelled":
      return Status.Canceled;
    default:
      return Status.Quoting;
  }
};

export default function Loads() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: loads = [], isLoading, refetch, error } = useQuery({
    queryKey: ["loads", statusFilter],
    queryFn: async () => {
      try {
        const companyId = localStorage.getItem("companyId") || undefined;

        const url =
          statusFilter !== "all"
            ? `/api/loads/status/${encodeURIComponent(statusFilter)}`
            : "/api/loads";

        const res = await api.get(url, {
          params: { companyId },
        });

        console.log("📦 Raw response:", res);
        console.log("📦 Response data:", res.data);
        console.log("📦 Data type:", typeof res.data);
        console.log("📦 Is array?:", Array.isArray(res.data));

        let data = res.data;

        // ✅ FIX: If data is a string, parse it
        if (typeof data === 'string') {
          console.warn("⚠️ Data is string, parsing JSON...");
          try {
            data = JSON.parse(data);
          } catch (e) {
            console.error("❌ Failed to parse JSON:", e);
            return [];
          }
        }

        // ✅ Verify it's an array
        if (!Array.isArray(data)) {
          console.error("❌ Data is not an array:", typeof data);
          return [];
        }

        console.log("✅ Valid array with", data.length, "loads");
        return data;
      } catch (error) {
        console.error("❌ Error fetching loads:", error);
        throw error;
      }
    },
  });

  useEffect(() => {
    if (error) {
      console.error("❌ React Query Error:", error);
      toast({
        title: "Error loading loads",
        description: "Please try again",
        variant: "destructive",
      });
    }
  }, [error]);

  useEffect(() => {
    refetch();
  }, [statusFilter, refetch]);

  const calculateStatusDistribution = () => {
    const counts: Record<Status, number> = {
      [Status.Quoting]: 0,
      [Status.Confirmed]: 0,
      [Status.PickedUp]: 0,
      [Status.Delivered]: 0,
      [Status.Lost]: 0,
      [Status.Canceled]: 0,
    };

    if (!Array.isArray(loads)) {
      console.warn("⚠️ loads is not an array in calculateStatusDistribution");
      return [];
    }

    loads.forEach((load: LoadSummary) => {
      const status = getStatusEnum(load.status);
      counts[status]++;
    });

    const colors = {
      [Status.Quoting]: "#facc15",
      [Status.Confirmed]: "#fb923c",
      [Status.PickedUp]: "#60a5fa",
      [Status.Delivered]: "#34d399",
      [Status.Lost]: "#f87171",
      [Status.Canceled]: "#9333ea",
    };

    return Object.entries(counts).map(([status, count]) => ({
      status: status as Status,
      count,
      color: colors[status as Status],
    }));
  };

  const handleAddLoad = () => {
    navigate("/loads/create");
  };

  const loadsColumns = [
    { 
      header: t("load_id"), 
      accessorKey: "id",
      cell: (item: LoadSummary) => item.id || "-"
    },
    { 
      header: t("price"), 
      accessorKey: "totalPrice",
      cell: (item: LoadSummary) => {
        const price = item.totalPrice ?? item.price ?? 0;
        return `$${Number(price).toFixed(2)}`;
      }
    },
    { 
      header: t("cost"), 
      accessorKey: "totalCost",
      cell: (item: LoadSummary) => {
        const cost = item.totalCost ?? item.cost ?? 0;
        return `$${Number(cost).toFixed(2)}`;
      }
    },
    { 
      header: t("type"), 
      accessorKey: "type",
      cell: (item: LoadSummary) => item.type || "-"
    },
    {
      header: t("pickup"),
      accessorKey: "pickup.name",
      cell: (item: LoadSummary) => item.pickup?.name || "-",
    },
    {
      header: t("delivery"),
      accessorKey: "delivery.name",
      cell: (item: LoadSummary) => item.delivery?.name || "-",
    },
    {
      header: t("status"),
      accessorKey: "status",
      cell: (item: LoadSummary) => {
        if (!item.status) {
          return (
            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-800">
              Unknown
            </span>
          );
        }

        const statusColors = {
          Delivered: "bg-green-100 text-green-800",
          Quoting: "bg-yellow-100 text-yellow-800",
          Confirmed: "bg-orange-100 text-orange-800",
          PickedUp: "bg-blue-100 text-blue-800",
          Lost: "bg-red-100 text-red-800",
          Canceled: "bg-purple-100 text-purple-800",
        };

        const statusKey = getStatusEnum(item.status);
        const className =
          statusColors[Status[statusKey] as keyof typeof statusColors] ?? 
          "bg-gray-100 text-gray-800";

        return (
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
            {item.status}
          </span>
        );
      },
    },
    {
      header: t("actions"),
      cell: (item: LoadSummary) => (
        <div className="flex space-x-2">
          <Button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/loads/update/${item.id}`);
            }}
            type="button"
            size="sm"
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            {t("update")}
          </Button>
          <Button
            onClick={async (e) => {
              e.stopPropagation();
              try {
                const companyId = localStorage.getItem("companyId");
                await api.delete(`/api/loads/${item.id}`, {
                  params: { companyId }
                });
                toast({ title: t("delete_success") });
                refetch();
              } catch (err) {
                toast({ 
                  title: t("error"), 
                  description: t("delete_fail"),
                  variant: "destructive"
                });
                console.error(err);
              }
            }}
            type="button"
            size="sm"
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {t("delete")}
          </Button>
        </div>
      ),
    },
  ];

  // Debug logs
  console.log("🔍 Loads state:", loads);
  console.log("🔍 Loads is array?:", Array.isArray(loads));
  console.log("🔍 Loads length:", Array.isArray(loads) ? loads.length : "NOT AN ARRAY");
  console.log("🔍 Is loading:", isLoading);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t("loads")}</h2>
        <Select onValueChange={setStatusFilter} defaultValue="all">
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("filter_by_status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all")}</SelectItem>
            <SelectItem value="Quoting">{t("quoting")}</SelectItem>
            <SelectItem value="Confirmed">{t("confirmed")}</SelectItem>
            <SelectItem value="PickedUp">{t("pickedup")}</SelectItem>
            <SelectItem value="Delivered">{t("delivered")}</SelectItem>
            <SelectItem value="Lost">{t("lost")}</SelectItem>
            <SelectItem value="Canceled">{t("canceled")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="text-sm text-gray-500">
        Total loads: {Array.isArray(loads) ? loads.length : 0}
      </div>

      <DataTable
        data={Array.isArray(loads) ? loads : []}
        columns={loadsColumns}
        title={t("loads_list")}
        onAdd={handleAddLoad}
        isLoading={isLoading}
        onRowClick={(row) => navigate(`/loads/view/${row.id}`)}
      />
    </div>
  );
}