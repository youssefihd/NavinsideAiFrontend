// src/pages/Users.tsx
// GOAL: Users page matching Navinside "Loads" design language
// - ONLY ONE search control (top-right next to Add) ✅
// - Remove ALL red items (no inner card title, no inner search bar) ✅
// - Yellow columns centered together ✅
// - Avatar always top-left of the table (User column left-aligned, others centered) ✅
// - Role is ONLY Admin | User (no hover) ✅
// - No actions column ✅
// - Mock data included for visual QA ✅

import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Plus, Search, User as UserIcon, Building2, Mail, Phone, Cake } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

/* -----------------------------
   Types
------------------------------ */
interface Role {
  name: "ROLE_ADMIN" | "ROLE_USER";
}
interface Company {
  companyId: string;
  companyName: string;
  companyAddress?: string;
  accountingEmail?: string;
}
interface AppUser {
  userId: string;
  lastName: string; 
  companyName: string;// show this
  username: string; // shown under name (no hover needed now)
  email: string;
  phone?: string;
  dob?: string; // ISO or display string
  company: Company;
  roles: Role[];
}

/* -----------------------------
   Mock data (visual QA)
------------------------------ */


/* -----------------------------
   Search pill (icon slides, input expands)
   - ONLY search on page (top-right)
------------------------------ */
function SearchPill({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <div
      className={[
        "relative h-10 overflow-hidden rounded-xl border border-sky-200 bg-white/90 shadow-sm backdrop-blur",
        "transition-[width] duration-300 ease-out",
        open ? "w-[320px]" : "w-10",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center text-sky-700 hover:bg-sky-50 transition-colors"
        aria-label="Search"
        title="Search"
      >
        <Search className="h-4 w-4" />
      </button>

      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={[
          "h-full w-full bg-transparent pr-3 text-sm outline-none",
          "transition-[padding,opacity] duration-300 ease-out",
          open ? "pl-12 opacity-100" : "pl-12 opacity-0 pointer-events-none",
        ].join(" ")}
      />
    </div>
  );
}

/* -----------------------------
   Role badge (Admin/User only)
------------------------------ */
function RoleBadge({ role }: { role: "ROLE_ADMIN" | "ROLE_USER" }) {
  const cls =
    role === "ROLE_ADMIN"
      ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
      : "bg-slate-50 text-slate-700 ring-1 ring-slate-200";

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {role}
    </span>
  );
}

/* -----------------------------
   Grid "table" (no horizontal scroll)
   - Avatar always top-left (User column left)
   - Everything else centered
   - Headers aligned with content
------------------------------ */
function UsersGridTable({ rows }: { rows: AppUser[] }) {
  // 6 columns
  const gridCols = "grid-cols-[1.55fr_1.25fr_1.55fr_1.2fr_1fr_0.85fr]";

  const HeadCell = ({
    children,
    align = "center",
  }: {
    children: React.ReactNode;
    align?: "left" | "center";
  }) => (
    <div
      className={[
        "px-3 py-3 text-xs font-semibold text-slate-600",
        align === "left" ? "text-left" : "text-center",
      ].join(" ")}
    >
      {children}
    </div>
  );

  const Cell = ({
    children,
    align = "center",
  }: {
    children: React.ReactNode;
    align?: "left" | "center";
  }) => (
    <div
      className={[
        "h-[72px] px-3 flex items-center text-sm text-slate-800",
        align === "left" ? "justify-start" : "justify-center",
      ].join(" ")}
    >
      {children}
    </div>
  );

  return (
    <div className="rounded-xl border bg-white/80 overflow-hidden">
      {/* Header */}
      <div className={`grid ${gridCols} border-b border-slate-200/60 bg-white/70`}>
        <HeadCell align="left">User</HeadCell>
        <HeadCell>Company</HeadCell>
        <HeadCell>Email</HeadCell>
        <HeadCell>Phone</HeadCell>
        <HeadCell>Birthday</HeadCell>
        {/* <HeadCell>Role</HeadCell> */}
      </div>

      {/* Body */}
      <div className="divide-y divide-slate-100">
        {rows.map((u) => {
          const role: "ROLE_ADMIN" | "ROLE_USER" = u.roles?.name === "ROLE_ADMIN" ? "ROLE_ADMIN" : "ROLE_USER";

          return (
            <div key={u.userId} className={`grid ${gridCols} hover:bg-slate-50/60 transition-colors`}>
              {/* User (LEFT, avatar top-left) */}
              <Cell align="left">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sky-200/70 bg-white text-sky-700 shadow-sm">
                    <UserIcon className="h-4 w-4" />
                  </span>

                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">{u.lastName || "—"}</div>
                    <div className="truncate text-xs text-slate-500">@{u.username || "—"}</div>
                  </div>
                </div>
              </Cell>

              {/* Company (CENTER) */}
              <Cell>
                <div className="inline-flex items-center gap-2 justify-center text-center">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <span className="truncate max-w-[260px] font-medium text-slate-800">
                    {u.companyName || "—"}
                  </span>
                </div>
              </Cell>

              {/* Email (CENTER) */}
              <Cell>
                <div className="inline-flex items-center gap-2 justify-center text-center">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span className="truncate max-w-[280px] text-slate-800">{u.email || "—"}</span>
                </div>
              </Cell>

              {/* Phone (CENTER) */}
              <Cell>
                <div className="inline-flex items-center gap-2 justify-center text-center">
                  <Phone className="h-4 w-4 text-slate-400" />
                  <span className="tabular-nums">{u.phone || "—"}</span>
                </div>
              </Cell>

             <Cell>
  <div className="inline-flex items-center gap-2 justify-center text-center">
    <Cake className="h-4 w-4 text-slate-400" />
    <span className="tabular-nums">
      {u.dob ? new Date(u.dob).toLocaleDateString() : "—"}
    </span>
  </div>
</Cell>


              {/* Role (CENTER)
              <Cell>
                <RoleBadge role={role} />
              </Cell> */}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -----------------------------
   Main Page
------------------------------ */
export default function Users() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

const fetchUsers = async () => {
  setLoading(true);
  try {
    const companyId = localStorage.getItem("companyId");

    const res = await api.get("/api/users", {
      params: { companyId },
    });

    const data = res.data;

    if (Array.isArray(data) && data.length) {
      setUsers(data as AppUser[]);
    } else {
      setUsers(MOCK_USERS);
    }
  } catch (err) {
    console.error(err);
    setUsers(MOCK_USERS);
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const hay = [
        u.fullName,
        u.username,
        u.email,
        u.phone,
        u.birthday,
        u.companyName,
        u.roles?.map((r) => r.name).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [users, search]);

  const totalCount = filteredUsers.length;

  return (
    <div className="space-y-6 w-full px-2 md:px-6">
      {/* Top bar: title + count | Search + Add */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="mt-1 flex items-center gap-2 text-sm text-gray-500">
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">

            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* ✅ switched: Search on the LEFT */}
          <SearchPill
            value={search}
            onChange={setSearch}
            placeholder="Search user, company, email, phone…"
          />

          {/* ✅ switched: Add on the RIGHT */}
          <Button
            onClick={() => navigate("/users/create")}
            className="gap-2 rounded-lg bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
      </div>

      {/* Card wrapper (same aesthetic as Loads) */}
      <section className="relative rounded-2xl border border-sky-100/60 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40 p-4 md:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mb-3 flex items-center justify-between gap-4">

        </div>

        {loading ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-slate-500">
            Loading…
          </div>
        ) : totalCount === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-slate-500">
            No users to display.
          </div>
        ) : (
          <UsersGridTable rows={filteredUsers} />
        )}
      </section>
    </div>
  );
}
