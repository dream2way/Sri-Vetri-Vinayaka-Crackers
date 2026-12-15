"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  IndianRupee,
  ShoppingCart,
  Clock,
  AlertTriangle,
  Box,
  Inbox,
  MessageCircle,
  Users,
  Plus,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { formatINR } from "@/lib/utils";

const BAR_COLORS = ["bg-[#C8430A]", "bg-[#D97706]", "bg-[#DC2626]", "bg-[#15803D]"];

export default function AdminDashboardPage() {
  const {
    products,
    categories,
    orders,
    enquiries,
    customers,
    whatsappClicks,
    adminActivity,
  } = useStore();
  const [range, setRange] = useState("Recent Activity");
  const [showAllActivity, setShowAllActivity] = useState(false);

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== "Cancelled" &&
          (o.paymentStatus === "COD Pending" || o.paymentStatus === "Paid")
      ),
    [orders]
  );
  const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
  const pendingOrders = activeOrders.filter(
    (o) => o.status === "Pending" || o.status === "Confirmed" || o.status === "Packed"
  ).length;
  const lowStockCount = products.filter((p) => p.stock <= 12).length;
  const openEnquiries = enquiries.filter((e) => e.status === "New" || e.status === "Under Review").length;

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ord of activeOrders) {
      for (const item of ord.items) {
        counts.set(item.category, (counts.get(item.category) ?? 0) + item.qty * item.unitPrice);
      }
    }
    const totalVal = Array.from(counts.values()).reduce((s, v) => s + v, 0);
    if (totalVal === 0) return [];
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, val]) => ({
        name,
        pct: Math.max(1, Math.round((val / totalVal) * 100)),
      }));
  }, [activeOrders]);

  const chartData = useMemo(() => {
    const toDayKey = (ts: number) =>
      new Date(ts).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

    const parseLocalDayTs = (dateStr: string, createdAtMs?: number): number => {
      if (createdAtMs && Number.isFinite(createdAtMs)) {
        const d = new Date(createdAtMs);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      }
      const parsed = Date.parse(dateStr);
      if (Number.isNaN(parsed)) return 0;
      const d = new Date(parsed);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    };

    if (range === "Last 7 Days") {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const days: { week: string; orders: number; enquiries: number; ts: number }[] = [];
      const dayMap = new Map<string, { week: string; orders: number; enquiries: number; ts: number }>();

      for (let i = 6; i >= 0; i--) {
        const ts = todayStart - i * 86400_000;
        const label = new Date(ts).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
        });
        const fullKey = toDayKey(ts);
        const row = { week: label, orders: 0, enquiries: 0, ts };
        days.push(row);
        dayMap.set(fullKey, row);
      }

      for (const o of activeOrders) {
        const ts = parseLocalDayTs(o.date, o.createdAtMs);
        const row = dayMap.get(ts ? toDayKey(ts) : o.date);
        if (row) row.orders += 1;
      }
      for (const e of enquiries) {
        const ts = parseLocalDayTs(e.date, e.createdAtMs);
        const row = dayMap.get(ts ? toDayKey(ts) : e.date);
        if (row) row.enquiries += 1;
      }
      return days;
    }

    const byDate = new Map<string, { week: string; orders: number; enquiries: number; ts: number }>();
    for (const o of activeOrders) {
      const key = o.date || "Recent";
      const cur = byDate.get(key) ?? {
        week: key,
        orders: 0,
        enquiries: 0,
        ts: parseLocalDayTs(key, o.createdAtMs),
      };
      cur.orders += 1;
      byDate.set(key, cur);
    }
    for (const e of enquiries) {
      const key = e.date || "Recent";
      const cur = byDate.get(key) ?? {
        week: key,
        orders: 0,
        enquiries: 0,
        ts: parseLocalDayTs(key, e.createdAtMs),
      };
      cur.enquiries += 1;
      byDate.set(key, cur);
    }
    return Array.from(byDate.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-12);
  }, [activeOrders, enquiries, range]);

  const kpis = [
    {
      label: "Total Revenue",
      value: formatINR(totalRevenue),
      sub: `From ${activeOrders.length} active orders`,
      subColor: "text-[#15803D]",
      icon: IndianRupee,
    },
    {
      label: "Total Orders",
      value: String(activeOrders.length),
      sub: "Direct e-commerce orders",
      subColor: "text-[#15803D]",
      icon: ShoppingCart,
    },
    {
      label: "Pending Fulfillment",
      value: String(pendingOrders),
      sub: "Pending / Confirmed / Packed",
      subColor: "text-[#C8430A]",
      icon: Clock,
    },
    {
      label: "Low Stock Alerts",
      value: String(lowStockCount),
      sub: "Items ≤ 12 boxes left",
      subColor: "text-[#B45309]",
      icon: AlertTriangle,
    },
    {
      label: "Total Products",
      value: String(products.length),
      sub: `Across ${categories.length} categories`,
      subColor: "text-[#5C554E]",
      icon: Box,
    },
    {
      label: "Enquiry Submissions",
      value: String(enquiries.length),
      sub: `${openEnquiries} awaiting response`,
      subColor: "text-[#15803D]",
      icon: Inbox,
    },
    {
      label: "WhatsApp Clicks",
      value: whatsappClicks.toLocaleString("en-IN"),
      sub: "Direct & bulk enquiries",
      subColor: "text-[#5C554E]",
      icon: MessageCircle,
    },
    {
      label: "Registered Customers",
      value: String(customers.length),
      sub: "Verified buyer accounts",
      subColor: "text-[#5C554E]",
      icon: Users,
    },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Store &amp; Enquiry Overview
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Live revenue, fulfillment queue, inventory health, and bulk enquiry analytics.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Select analytics time range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="rounded-xl border border-[#EEDCC9] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1F1D1B]"
            >
              <option>Last 7 Days</option>
              <option>Recent Activity</option>
            </select>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2.5 text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Add Product
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
                <span>{kpi.label}</span>
                <kpi.icon className="w-4 h-4 text-[#C8430A]" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">{kpi.value}</p>
              <p className={`text-xs font-semibold ${kpi.subColor}`}>{kpi.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold text-base text-[#1F1D1B]">
                  Orders &amp; Enquiries Trend ({range})
                </h2>
                <p className="text-xs text-[#5C554E]">
                  Active orders vs submitted bulk enquiries
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C8430A]" /> Orders
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Enquiries
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center rounded-2xl bg-[#FFF7EE] border border-[#F3E5D5] text-xs text-[#5C554E]">
                  No live orders or enquiries yet — trend bars will populate automatically as customer activity arrives.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D5" vertical={false} />
                    <XAxis dataKey="week" tick={{ fontSize: 12, fill: "#5C554E" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5C554E" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#EEDCC9",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="orders" name="Orders" fill="#C8430A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="enquiries" name="Enquiries" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-5">
            <div>
              <h2 className="font-extrabold text-base text-[#1F1D1B]">Top Selling Categories</h2>
              <p className="text-xs text-[#5C554E]">
                Live revenue share across placed orders
              </p>
            </div>

            {topCategories.length === 0 ? (
              <p className="text-xs text-[#5C554E] py-6">
                No completed orders yet. Category breakdown will appear once orders are placed.
              </p>
            ) : (
              <div className="space-y-4">
                {topCategories.map((row, idx) => (
                  <div key={row.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold text-[#1F1D1B]">
                      <span>{row.name}</span>
                      <span>{row.pct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F3E5D5] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">Recent Orders</h2>
              <Link href="/admin/orders" className="text-xs font-bold text-[#C8430A] hover:underline">
                Manage Orders
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F3E5D5] text-[#5C554E]">
                    <th className="py-2 font-semibold">Order ID</th>
                    <th className="py-2 font-semibold">Customer</th>
                    <th className="py-2 font-semibold">City</th>
                    <th className="py-2 font-semibold">Amount</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E5D5]">
                  {activeOrders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#5C554E]">
                        No active orders yet.
                      </td>
                    </tr>
                  ) : (
                    activeOrders.slice(0, 5).map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 font-bold text-[#1F1D1B]">
                          <Link
                            href={`/admin/orders?id=${encodeURIComponent(o.id)}`}
                            className="hover:text-[#C8430A] hover:underline"
                          >
                            {o.id}
                          </Link>
                        </td>
                        <td className="py-3">{o.customerName}</td>
                        <td className="py-3 text-[#5C554E]">{o.city}</td>
                        <td className="py-3 font-bold">{formatINR(o.total)}</td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold ${
                              o.status === "Delivered" || o.status === "Confirmed"
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : o.status === "Packed" || o.status === "Dispatched"
                                  ? "bg-[#DBEAFE] text-[#1D4ED8]"
                                  : o.status === "Cancelled"
                                    ? "bg-[#FEE2E2] text-[#991B1B]"
                                    : "bg-[#FEF3C7] text-[#92400E]"
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">Recent Admin Activity</h2>
              <div className="flex items-center gap-3">
                {adminActivity.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllActivity((v) => !v)}
                    className="text-xs font-bold text-[#5C554E] hover:text-[#1F1D1B] cursor-pointer"
                  >
                    {showAllActivity ? "Show Less" : `View All (${adminActivity.length})`}
                  </button>
                )}
                <Link href="/admin/enquiries" className="text-xs font-bold text-[#C8430A] hover:underline">
                  Enquiry Queue
                </Link>
              </div>
            </div>
            {adminActivity.length === 0 ? (
              <p className="text-xs text-[#5C554E]">No recent activity recorded yet.</p>
            ) : (
              <ul className="space-y-4 text-xs max-h-80 overflow-y-auto pr-1">
                {(showAllActivity ? adminActivity : adminActivity.slice(0, 5)).map((act) => (
                  <li key={act.id} className="flex items-start gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${act.dotColor} mt-1 shrink-0`} />
                    <div>
                      <p className="font-bold text-[#1F1D1B]">{act.title}</p>
                      <p className="text-[#5C554E]">
                        By {act.by} • {act.time}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
