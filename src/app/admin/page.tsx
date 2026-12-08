"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RefreshCw, CheckCircle, AlertCircle } from "lucide-react";
import { BookingItem } from "@/data/adminData";
import { getAuthToken } from "@/data/auth";
import {
  ApiDashboardSummary,
  authFetch,
  formatCompactRupiah,
  mapApiBookingToAdminItem,
} from "@/data/bookingApi";

const SHORT_DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function getDayLabelFromIso(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return SHORT_DAYS_ID[d.getDay()];
}

function getPaymentBadge(status: BookingItem["pembayaran"]) {
  switch (status) {
    case "Lunas":      return "bg-[#e6f4ea] text-[#1e7e34]";
    case "Belum bayar": return "bg-[#fff3eb] text-[#d97706]";
    default:           return "bg-gray-100 text-gray-600";
  }
}

function getStatusBadge(status: BookingItem["status"]) {
  switch (status) {
    case "Pending":   return "bg-[#fff3eb] text-[#c2410c]";
    case "Approved":  return "bg-[#e0f2fe] text-[#0369a1]";
    case "Picked Up": return "bg-[#d1fae5] text-[#047857]";
    case "Completed": return "bg-[#f1f5f9] text-[#64748b]";
    case "Cancelled": return "bg-red-50 text-red-600";
    default:          return "bg-gray-100 text-gray-600";
  }
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<ApiDashboardSummary | null>(null);
  const [recentBookings, setRecentBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadSummary = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setErrorMsg("Sesi admin belum aktif. Silakan login sebagai admin.");
      setIsLoading(false);
      return;
    }

    try {
      const res = await authFetch("/api/v1/dashboard/summary");
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message || "Gagal mengambil ringkasan dashboard.");
        return;
      }

      const data = json as ApiDashboardSummary;
      setSummary(data);
      const sourceList =
        data.recentBookings && data.recentBookings.length > 0
          ? data.recentBookings
          : data.pendingBookings || [];
      setRecentBookings(sourceList.slice(0, 5).map(mapApiBookingToAdminItem));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Gagal terhubung ke server backend.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRefresh = () => {
    setIsLoading(true);
    void loadSummary();
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadSummary();
      }
    };
    void run();

    const interval = setInterval(() => void loadSummary(), 10000);
    const onFocus = () => void loadSummary();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadSummary]);

  const handleApprove = async (booking: BookingItem) => {
    if (!booking._id) return;
    setActionLoadingId(booking._id);
    try {
      const res = await authFetch(`/api/v1/bookings/${booking._id}/approve`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || "Gagal menyetujui booking.", "error");
        return;
      }
      showToast(`Booking ${booking.kode} berhasil disetujui!`);
      void loadSummary();
    } catch {
      showToast("Gagal terhubung ke server backend.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (booking: BookingItem) => {
    if (!booking._id) return;
    if (!confirm(`Apakah Anda yakin ingin menolak booking ${booking.kode}?`)) return;
    setActionLoadingId(booking._id);
    try {
      const res = await authFetch(`/api/v1/bookings/${booking._id}/reject`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || "Gagal menolak booking.", "error");
        return;
      }
      showToast(`Booking ${booking.kode} telah ditolak.`);
      void loadSummary();
    } catch {
      showToast("Gagal terhubung ke server backend.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const kpiCards = [
    {
      label: "Total Booking",
      value: isLoading ? "..." : String(summary?.totalBookings ?? 0),
      accent: "border-l-[#286043]",
      border: "border-gray-200",
    },
    {
      label: "Alat Sedang Dipinjam",
      value: isLoading ? "..." : String(summary?.activeLoanCount ?? 0),
      accent: "border-l-[#e07a2c]",
      border: "border-[#e07a2c]",
    },
    {
      label: "Total Stok Alat",
      value: isLoading ? "..." : String(summary?.totalStock ?? 0),
      accent: "border-l-[#286043]",
      border: "border-gray-200",
    },
    {
      label: "Total Pendapatan",
      value: isLoading ? "..." : formatCompactRupiah(summary?.totalRevenue ?? 0),
      accent: "border-l-[#e07a2c]",
      border: "border-[#e07a2c]",
    },
  ];

  const chartBars = useMemo(() => {
    const days = summary?.revenueLast7Days || [];
    const maxRev = Math.max(...days.map((d) => d.revenue), 0);
    return days.map((d) => {
      const pct = maxRev > 0 && d.revenue > 0 ? Math.max(12, Math.round((d.revenue / maxRev) * 100)) : 4;
      const isPeak = maxRev > 0 && d.revenue === maxRev;
      return {
        date: d.date,
        day: getDayLabelFromIso(d.date),
        revenue: d.revenue,
        heightPct: pct,
        color: isPeak ? "bg-[#e07a2c]" : d.revenue > 0 ? "bg-[#286043]" : "bg-gray-200",
      };
    });
  }, [summary]);

  const weeklyRevenueTotal = useMemo(
    () => (summary?.revenueLast7Days || []).reduce((sum, d) => sum + d.revenue, 0),
    [summary]
  );

  const popularItems = summary?.popularItems || [];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-medium ${
            toast.type === "error" ? "bg-[#b83828]" : "bg-[#1b4332]"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-red-200" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 bg-[#1b4332] text-white rounded-lg font-semibold cursor-pointer shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* ── KPI CARDS: 2 kolom mobile, 4 kolom desktop ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className={`bg-white rounded-xl p-4 sm:p-5 lg:p-6 border ${card.border} border-l-4 ${card.accent} shadow-xs`}
          >
            <p className="text-[10px] sm:text-xs text-gray-500 font-medium leading-snug">
              {card.label}
            </p>
            <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 mt-2 sm:mt-3">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* ── CHART + ALAT TERPOPULER ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 sm:mb-6 gap-2">
            <h3 className="font-bold text-gray-900 text-sm sm:text-base">
              Pendapatan 7 Hari
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] sm:text-xs text-gray-500 font-medium">
                {formatCompactRupiah(weeklyRevenueTotal)} minggu ini
              </span>
              <button
                type="button"
                onClick={handleRefresh}
                className="p-1.5 border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 cursor-pointer"
                title="Muat ulang statistik"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
          <div className="flex items-end justify-between gap-1.5 sm:gap-4 h-44 sm:h-56 pt-4 px-1 sm:px-4">
            {chartBars.length > 0 ? (
              chartBars.map((item) => (
                <div
                  key={item.date}
                  title={`${item.date}: Rp ${item.revenue.toLocaleString("id-ID")}`}
                  className="flex-1 flex flex-col items-center max-w-[64px] h-full justify-end group"
                >
                  <span className="text-[9px] text-gray-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {formatCompactRupiah(item.revenue)}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{ height: `${item.heightPct}%` }}
                      className={`w-full ${item.color} rounded-md transition-all duration-300 hover:opacity-90`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-xs text-gray-400 font-medium mt-2 sm:mt-3">
                    {item.day}
                  </span>
                </div>
              ))
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                {isLoading ? "Memuat grafik pendapatan..." : "Belum ada data pendapatan."}
              </div>
            )}
          </div>
        </div>

        {/* Alat Terpopuler */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-6 shadow-xs flex flex-col">
          <h3 className="font-bold text-gray-900 text-sm sm:text-base mb-4 sm:mb-6">
            Alat Terpopuler
          </h3>
          {popularItems.length > 0 ? (
            <div className="space-y-3 sm:space-y-5 flex-1 flex flex-col justify-around">
              {popularItems.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs sm:text-sm gap-2">
                  <span className="text-gray-700 font-medium truncate">{item.name}</span>
                  <span className="font-bold text-gray-900 shrink-0">{item.count}&times;</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400 text-center">
              {isLoading ? "Memuat data alat populer..." : "Belum ada data penyewaan alat."}
            </div>
          )}
        </div>
      </div>

      {/* ── BOOKING TERBARU ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight">
            Booking Terbaru
          </h3>
          <Link
            href="/admin/booking"
            className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            Lihat semua
          </Link>
        </div>

        {/* ── MOBILE: Card List (hidden on md+) ── */}
        <div className="md:hidden space-y-3">
          {recentBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-400">
              {isLoading ? "Memuat booking terbaru..." : "Belum ada data booking."}
            </div>
          ) : (
            recentBookings.map((b) => (
              <div
                key={b.kode}
                className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden"
              >
                {/* Card Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <span className="font-bold text-gray-900 text-sm">{b.kode}</span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getStatusBadge(b.status)}`}
                  >
                    {b.status}
                  </span>
                </div>

                {/* Card Body */}
                <div className="px-4 py-3 space-y-1.5">
                  <p className="text-xs font-semibold text-gray-800">
                    {b.alat} &middot; {b.customer}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {b.periode} &middot; Rp {b.total.toLocaleString("id-ID")} &middot;{" "}
                    <span className={`font-semibold ${b.pembayaran === "Lunas" ? "text-[#1e7e34]" : "text-[#d97706]"}`}>
                      {b.pembayaran}
                    </span>
                  </p>
                </div>

                {/* Card Actions */}
                <div className="px-4 py-3 border-t border-gray-100 flex items-center gap-2">
                  {b.status === "Pending" ? (
                    <>
                      <button
                        type="button"
                        disabled={actionLoadingId === b._id}
                        onClick={() => void handleApprove(b)}
                        className="flex-1 py-2 bg-[#23583c] hover:bg-[#1a442e] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        disabled={actionLoadingId === b._id}
                        onClick={() => void handleReject(b)}
                        className="flex-1 py-2 bg-[#b83828] hover:bg-[#a53022] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Tolak
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => router.push("/admin/booking")}
                      className="flex-1 py-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Detail
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* ── DESKTOP: Table (hidden on mobile) ── */}
        <div className="hidden md:block bg-white rounded-2xl border border-gray-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#eff1f3] text-gray-400 font-medium">
                <tr>
                  {["Kode","Customer","Alat","Periode","Total","Pembayaran","Status","Aksi"].map((h) => (
                    <th key={h} scope="col" className="py-4 px-6 font-medium text-gray-400">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-normal">
                {recentBookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-gray-400">
                      {isLoading ? "Memuat booking terbaru..." : "Belum ada data booking."}
                    </td>
                  </tr>
                ) : (
                  recentBookings.map((b) => (
                    <tr key={b.kode} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-4 px-6 font-bold text-gray-900 whitespace-nowrap">{b.kode}</td>
                      <td className="py-4 px-6 text-gray-800 whitespace-nowrap">{b.customer}</td>
                      <td className="py-4 px-6 text-gray-800">{b.alat}</td>
                      <td className="py-4 px-6 text-gray-600 whitespace-nowrap">{b.periode}</td>
                      <td className="py-4 px-6 text-gray-800 whitespace-nowrap">
                        Rp {b.total.toLocaleString("id-ID")}
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getPaymentBadge(b.pembayaran)}`}>
                          {b.pembayaran}
                        </span>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(b.status)}`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        {b.status === "Pending" ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={actionLoadingId === b._id}
                              onClick={() => void handleApprove(b)}
                              className="px-3.5 py-1.5 bg-[#23583c] hover:bg-[#1a442e] disabled:opacity-60 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer shadow-2xs"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={actionLoadingId === b._id}
                              onClick={() => void handleReject(b)}
                              className="px-3.5 py-1.5 bg-[#b83828] hover:bg-[#a53022] disabled:opacity-60 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer shadow-2xs"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => router.push("/admin/booking")}
                            className="px-3.5 py-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-md transition-colors cursor-pointer shadow-2xs"
                          >
                            Detail
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
