"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle,
  AlertCircle,
  Calendar,
  User,
  Package,
  RefreshCw,
  FileText,
} from "lucide-react";
import NotaModal, { NotaData } from "@/components/NotaModal";
import { PAYMENT_METHODS, PaymentMethodIcon } from "@/components/PaymentMethodInfo";
import { BookingItem } from "@/data/adminData";
import { PaymentMethodType } from "@/data/customerData";
import { getAuthToken } from "@/data/auth";
import {
  ApiBooking,
  ApiBookingsResponse,
  authFetch,
  mapApiBookingToAdminItem,
} from "@/data/bookingApi";

const PAGE_LIMIT = 10;

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageLimit: number;
  onPageChange: (p: number) => void;
  compact?: boolean;
}

function PaginationBar({
  currentPage,
  totalItems,
  pageLimit,
  onPageChange,
  compact = false,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageLimit));
  const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * pageLimit + 1;
  const endIdx = Math.min(totalItems, currentPage * pageLimit);
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div
      className={`flex items-center justify-between gap-3 text-xs text-gray-400 ${
        compact ? "px-0 pt-2" : "px-6 py-4 border-t border-gray-100"
      }`}
    >
      <span>
        Menampilkan {startIdx}-{endIdx} dari {totalItems} booking
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-md text-gray-400 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          aria-label="Sebelumnya"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`w-7 h-7 flex items-center justify-center rounded-md font-semibold transition-colors cursor-pointer ${
              currentPage === p
                ? "bg-[#1b4332] text-white"
                : "border border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-md text-gray-400 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          aria-label="Selanjutnya"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function AdminBookingPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [totalBookings, setTotalBookings] = useState<number>(0);
  const [selectedStatus, setSelectedStatus] = useState<string>("Semua");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [confirmPaymentMethod, setConfirmPaymentMethod] = useState<PaymentMethodType>("Cash");
  const [notaData, setNotaData] = useState<NotaData | null>(null);
  const [rejectingBooking, setRejectingBooking] = useState<BookingItem | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const statusFilters = ["Semua", "Pending", "Approved", "Picked Up", "Completed", "Cancelled"];

  const loadBookings = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setErrorMsg("Sesi admin tidak ditemukan. Silakan login sebagai admin.");
      setIsLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(PAGE_LIMIT),
      });
      if (selectedStatus !== "Semua") {
        params.set("status", selectedStatus);
      }

      const res = await authFetch(`/api/v1/bookings?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message || "Gagal mengambil daftar booking.");
        return;
      }

      const typed = json as ApiBookingsResponse;
      setBookings((typed.data || []).map(mapApiBookingToAdminItem));
      setTotalBookings(typed.total || 0);
      setErrorMsg(null);
    } catch {
      setErrorMsg("Gagal terhubung ke server backend.");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, selectedStatus]);

  const handleManualRefresh = () => {
    setIsLoading(true);
    void loadBookings();
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadBookings();
      }
    };
    void run();

    // Refresh otomatis untuk menampilkan booking baru secara real-time
    const interval = setInterval(() => void loadBookings(), 8000);
    const onFocus = () => void loadBookings();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadBookings]);

  const handleStatusChange = (st: string) => {
    setIsLoading(true);
    setSelectedStatus(st);
    setCurrentPage(1);
  };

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

      const updatedItem = mapApiBookingToAdminItem(json as ApiBooking);
      setBookings((prev) =>
        selectedStatus === "Pending"
          ? prev.filter((b) => b.kode !== updatedItem.kode)
          : prev.map((b) => (b.kode === updatedItem.kode ? updatedItem : b))
      );
      showToast(`Booking ${booking.kode} berhasil disetujui!`);
      void loadBookings();
    } catch {
      showToast("Gagal terhubung ke server backend.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingBooking || !rejectingBooking._id) return;
    setActionLoadingId(rejectingBooking._id);
    try {
      const res = await authFetch(`/api/v1/bookings/${rejectingBooking._id}/reject`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || "Gagal menolak booking.", "error");
        return;
      }

      const updatedItem = mapApiBookingToAdminItem(json as ApiBooking);
      setBookings((prev) =>
        selectedStatus === "Pending"
          ? prev.filter((b) => b.kode !== updatedItem.kode)
          : prev.map((b) => (b.kode === updatedItem.kode ? updatedItem : b))
      );
      showToast(`Booking ${rejectingBooking.kode} telah ditolak.`);
      setRejectingBooking(null);
      void loadBookings();
    } catch {
      showToast("Gagal terhubung ke server backend.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenDetail = (b: BookingItem) => {
    setSelectedBooking(b);
    setConfirmPaymentMethod(b.paymentMethod || "Cash");
  };

  const handleOpenNota = (b: BookingItem) => {
    const fineVal = Number(b.fine || 0);
    setNotaData({
      code: b.kode,
      customerName: b.customer,
      customerEmail: b.customerEmail,
      period: b.periode,
      rentalDays: b.rentalDays || 1,
      location: b.location || "Kantor CampRent, Denpasar",
      paymentMethod: b.paymentMethod || "Cash",
      paidAt: b.paidAt,
      lineItems: b.lineItems || [
        { name: b.alat, qty: 1, pricePerDay: b.total, subtotal: b.total },
      ],
      rentalTotal: b.total,
      fine: fineVal,
      grandTotal: Number(b.grandTotal ?? b.total + fineVal),
      inspectionCondition: b.inspection?.condition,
      inspectionLateHours: b.inspection?.lateHours,
      status: b.status,
    });
  };

  const handleMarkAsPaid = async (booking: BookingItem) => {
    if (!booking._id) return;
    setActionLoadingId(booking._id);
    try {
      const res = await authFetch(`/api/v1/bookings/${booking._id}/pay`, {
        method: "PATCH",
        body: JSON.stringify({ paymentMethod: confirmPaymentMethod }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.message || "Gagal memperbarui pembayaran.", "error");
        return;
      }

      const updatedItem = mapApiBookingToAdminItem(json as ApiBooking);
      setBookings((prev) =>
        prev.map((b) => (b.kode === updatedItem.kode ? updatedItem : b))
      );
      if (selectedBooking && selectedBooking.kode === updatedItem.kode) {
        setSelectedBooking(updatedItem);
      }
      showToast(
        `Pembayaran ${booking.kode} (${updatedItem.paymentMethod || confirmPaymentMethod}) ditandai Lunas!`
      );
    } catch {
      showToast("Gagal terhubung ke server backend.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const getStatusBadge = (status: BookingItem["status"]) => {
    switch (status) {
      case "Pending": return "bg-[#fff1e8] text-[#c2410c]";
      case "Approved": return "bg-[#e0f2fe] text-[#0369a1]";
      case "Picked Up": return "bg-[#d1fae5] text-[#047857]";
      case "Completed": return "bg-[#f1f5f9] text-[#64748b]";
      case "Cancelled": return "bg-[#fee2e2] text-[#b91c1c]";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  const getPaymentBadge = (p: BookingItem["pembayaran"]) =>
    p === "Lunas" ? "bg-[#e6f4ea] text-[#1b7a37]" : "bg-[#fff1e8] text-[#c2410c]";

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-10">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-medium animate-in fade-in slide-in-from-top-2 ${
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

      {/* Title + Filter Pills — same row on desktop, stacked on mobile */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight shrink-0">
            <span className="lg:hidden">Booking</span>
            <span className="hidden lg:inline">Booking &amp; Pembayaran</span>
          </h2>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer lg:hidden"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {statusFilters.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusChange(st)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                selectedStatus === st
                  ? "bg-[#1b4332] text-white shadow-xs"
                  : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={handleManualRefresh}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-full transition-colors cursor-pointer shrink-0"
            title="Muat ulang data booking"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="px-3 py-1.5 bg-[#1b4332] text-white rounded-lg font-semibold cursor-pointer shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* MOBILE / TABLET CARD LIST (< lg) */}
      <div className="space-y-3 lg:hidden">
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-gray-400 text-xs">
            Memuat data booking...
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-gray-400 text-xs">
            Tidak ada booking dengan status ini.
          </div>
        ) : (
          bookings.map((b) => (
            <div key={b.kode} className="bg-white rounded-2xl border border-gray-200/90 p-4 shadow-2xs space-y-2.5">
              {/* Kode + Status */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-gray-900 text-sm">{b.kode}</span>
                <span className={`shrink-0 px-3 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadge(b.status)}`}>
                  {b.status}
                </span>
              </div>
              {/* Alat + Customer */}
              <p className="text-xs text-gray-800 font-medium leading-snug">{b.alat} &middot; {b.customer}</p>
              {/* Periode · Total · Bayar */}
              <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-gray-500">
                <span>{b.periode}</span>
                <span className="text-gray-300">·</span>
                <span>
                  Rp {(b.grandTotal ?? b.total).toLocaleString("id-ID")}
                  {(b.fine || 0) > 0 && (
                    <span className="text-[10px] text-red-600 ml-1">
                      (+denda)
                    </span>
                  )}
                </span>
                <span className="text-gray-300">·</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getPaymentBadge(b.pembayaran)}`}>
                  {b.pembayaran} ({b.paymentMethod || "Cash"})
                </span>
              </div>
              {/* Actions */}
              <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                {b.status === "Pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={actionLoadingId === b._id}
                      onClick={() => handleApprove(b)}
                      className="px-4 py-1.5 bg-[#24583b] hover:bg-[#1a442e] disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer shadow-2xs"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      disabled={actionLoadingId === b._id}
                      onClick={() => setRejectingBooking(b)}
                      className="px-4 py-1.5 bg-[#b83828] hover:bg-[#a53022] disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer shadow-2xs"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(b)}
                      className="px-3 py-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg cursor-pointer shadow-2xs"
                    >
                      Detail
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(b)}
                      className="px-4 py-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg cursor-pointer shadow-2xs"
                    >
                      Detail
                    </button>
                    {b.pembayaran === "Lunas" && (
                      <button
                        type="button"
                        onClick={() => handleOpenNota(b)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1b4332] hover:bg-[#143326] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-2xs"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Nota</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}
        <div className="bg-white rounded-2xl border border-gray-200/90 px-4 py-3 shadow-2xs">
          <PaginationBar
            currentPage={currentPage}
            totalItems={totalBookings}
            pageLimit={PAGE_LIMIT}
            onPageChange={setCurrentPage}
            compact
          />
        </div>
      </div>

      {/* DESKTOP TABLE (>= lg) */}
      <div className="hidden lg:block bg-white rounded-xl border border-gray-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#f8fafc] text-gray-500 font-medium text-xs border-b border-gray-100">
              <tr>
                <th className="py-3.5 px-6 font-medium">Kode</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Alat</th>
                <th className="py-3.5 px-4 font-medium">Periode</th>
                <th className="py-3.5 px-4 font-medium">Total</th>
                <th className="py-3.5 px-4 font-medium">Pembayaran</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-6 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400 text-xs">
                    Memuat data booking dari server...
                  </td>
                </tr>
              ) : bookings.length > 0 ? bookings.map((b) => (
                <tr key={b.kode} className="hover:bg-gray-50/50 transition-colors">
                  <td className="py-4 px-6 font-bold text-gray-900 whitespace-nowrap">{b.kode}</td>
                  <td className="py-4 px-4 text-gray-800 whitespace-nowrap">{b.customer}</td>
                  <td className="py-4 px-4 text-gray-700 whitespace-nowrap">{b.alat}</td>
                  <td className="py-4 px-4 text-gray-700 whitespace-nowrap">{b.periode}</td>
                  <td className="py-4 px-4 text-gray-900 font-medium whitespace-nowrap">
                    <div>Rp {(b.grandTotal ?? b.total).toLocaleString("id-ID")}</div>
                    {(b.fine || 0) > 0 && (
                      <div className="text-[10px] text-red-600 font-normal">
                        Sewa Rp {b.total.toLocaleString("id-ID")} + Denda Rp{" "}
                        {(b.fine || 0).toLocaleString("id-ID")}
                      </div>
                    )}
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getPaymentBadge(b.pembayaran)}`}>
                      {b.pembayaran}
                    </span>
                    <div className="text-[10px] text-gray-500 mt-0.5 pl-1">
                      {b.paymentMethod || "Cash"}
                    </div>
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(b.status)}`}>{b.status}</span>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    {b.status === "Pending" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionLoadingId === b._id}
                          onClick={() => handleApprove(b)}
                          className="bg-[#24583b] hover:bg-[#1a442e] disabled:opacity-60 text-white px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          disabled={actionLoadingId === b._id}
                          onClick={() => setRejectingBooking(b)}
                          className="bg-[#b83828] hover:bg-[#a53022] disabled:opacity-60 text-white px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(b)}
                          className="border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          Detail
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(b)}
                          className="border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                        >
                          Detail
                        </button>
                        {b.pembayaran === "Lunas" && (
                          <button
                            type="button"
                            onClick={() => handleOpenNota(b)}
                            className="inline-flex items-center gap-1 bg-[#1b4332] hover:bg-[#143326] text-white px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Nota</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400 text-xs">Tidak ada booking dengan status ini.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={currentPage}
          totalItems={totalBookings}
          pageLimit={PAGE_LIMIT}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* DETAIL MODAL */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
            <div className="px-5 sm:px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/70 shrink-0">
              <div>
                <h3 className="font-bold text-gray-900 text-sm sm:text-base">Detail Booking {selectedBooking.kode}</h3>
                <p className="text-xs text-gray-500 mt-0.5">Informasi lengkap pemesanan &amp; pembayaran</p>
              </div>
              <button type="button" onClick={() => setSelectedBooking(null)} className="p-1 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-200/60 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                  <span className="text-gray-400 flex items-center gap-1 font-medium"><User className="w-3.5 h-3.5" /> Pelanggan</span>
                  <p className="font-bold text-gray-900 text-sm">{selectedBooking.customer}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                  <span className="text-gray-400 flex items-center gap-1 font-medium"><Calendar className="w-3.5 h-3.5" /> Periode Sewa</span>
                  <p className="font-bold text-gray-900 text-sm">{selectedBooking.periode}</p>
                </div>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                <span className="text-gray-400 flex items-center gap-1 font-medium"><Package className="w-3.5 h-3.5" /> Alat yang Disewa</span>
                <p className="font-semibold text-gray-800">{selectedBooking.alat}</p>
              </div>
              <div className="p-3.5 bg-[#fbfbfa] rounded-xl border border-gray-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-gray-600">
                    <PaymentMethodIcon method={selectedBooking.paymentMethod || "Cash"} />
                    <span>Metode: <strong>{selectedBooking.paymentMethod || "Cash"}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getPaymentBadge(selectedBooking.pembayaran)}`}>
                      {selectedBooking.pembayaran}
                    </span>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadge(selectedBooking.status)}`}>
                      {selectedBooking.status}
                    </span>
                  </div>
                </div>

                <div className="border-t border-gray-200/70 pt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-gray-600">
                    <span>Biaya Sewa Awal</span>
                    <span className="font-semibold text-gray-900">
                      Rp {selectedBooking.total.toLocaleString("id-ID")}
                    </span>
                  </div>
                  {(selectedBooking.fine || 0) > 0 && (
                    <div className="flex items-center justify-between text-red-600">
                      <span>
                        Denda Pengembalian
                        {selectedBooking.inspection?.condition
                          ? ` (${selectedBooking.inspection.condition})`
                          : ""}
                      </span>
                      <span className="font-semibold">
                        + Rp {(selectedBooking.fine || 0).toLocaleString("id-ID")}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1 border-t border-dashed border-gray-200">
                    <span className="font-bold text-[#1b4332]">
                      {(selectedBooking.fine || 0) > 0 ? "Total Akhir (Sewa + Denda)" : "Total Pembayaran"}
                    </span>
                    <span className="text-base font-bold text-[#1b4332]">
                      Rp {(selectedBooking.grandTotal ?? selectedBooking.total).toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
              </div>

              {selectedBooking.pembayaran === "Belum bayar" && selectedBooking.status !== "Cancelled" && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Pilih / konfirmasi metode pembayaran lalu tandai Lunas:</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHODS.map((pm) => {
                      const active = confirmPaymentMethod === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setConfirmPaymentMethod(pm.id)}
                          className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? "bg-[#1b4332] text-white border-[#1b4332]"
                              : "bg-white text-gray-700 border-amber-200 hover:bg-amber-100/50"
                          }`}
                        >
                          <PaymentMethodIcon method={pm.id} />
                          <span>{pm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={actionLoadingId === selectedBooking._id}
                    onClick={() => handleMarkAsPaid(selectedBooking)}
                    className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Tandai Lunas ({confirmPaymentMethod})
                  </button>
                </div>
              )}

              {selectedBooking.pembayaran === "Lunas" && (
                <div className="p-3 bg-[#e6f4ea]/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                  <span className="text-emerald-900 font-medium">
                    Pembayaran Lunas via <strong>{selectedBooking.paymentMethod || "Cash"}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenNota(selectedBooking)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1b4332] hover:bg-[#143326] text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Lihat Nota</span>
                  </button>
                </div>
              )}
            </div>
            <div className="px-5 sm:px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
              <button type="button" onClick={() => setSelectedBooking(null)} className="px-4 py-2 border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 font-semibold rounded-lg text-xs cursor-pointer">Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl w-full max-w-sm p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-bold text-gray-900 text-base">Tolak Booking {rejectingBooking.kode}?</h3>
              <p className="text-xs text-gray-500">Pemesanan oleh <span className="font-semibold text-gray-800">{rejectingBooking.customer}</span> akan dibatalkan. Tindakan ini tidak dapat dibatalkan.</p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button type="button" onClick={() => setRejectingBooking(null)} className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-100 text-gray-700 font-semibold rounded-xl text-xs cursor-pointer">Batal</button>
              <button
                type="button"
                disabled={actionLoadingId === rejectingBooking._id}
                onClick={handleConfirmReject}
                className="flex-1 py-2.5 bg-[#b83828] hover:bg-[#a53022] disabled:opacity-60 text-white font-semibold rounded-xl text-xs cursor-pointer"
              >
                {actionLoadingId === rejectingBooking._id ? "Menolak..." : "Ya, Tolak Booking"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* NOTA MODAL */}
      {notaData && (
        <NotaModal nota={notaData} onClose={() => setNotaData(null)} />
      )}
    </div>
  );
}
