"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Eye, RefreshCw, AlertCircle, FileText } from "lucide-react";
import NotaModal, { NotaData } from "@/components/NotaModal";
import { PaymentInstructionBox, PaymentMethodIcon } from "@/components/PaymentMethodInfo";
import { useCurrentUser, getAuthToken } from "@/data/auth";
import { BookingRecord } from "@/data/customerData";
import {
  ApiBooking,
  ApiBookingsResponse,
  authFetch,
  mapApiBookingToCustomerRecord,
} from "@/data/bookingApi";

function getStatusBadge(status: BookingRecord["status"]) {
  switch (status) {
    case "Pending":
      return "bg-[#fef3e9] text-[#c2410c]";
    case "Approved":
      return "bg-[#e0f2fe] text-[#0369a1]";
    case "Picked Up":
      return "bg-[#d1fae5] text-[#047857]";
    case "Completed":
      return "bg-[#f1f5f9] text-[#64748b]";
    case "Cancelled":
      return "bg-red-50 text-red-600";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

const STEPS = [
  { id: "Pending", number: 1, label: "Pending" },
  { id: "Approved", number: 2, label: "Approved" },
  { id: "Picked Up", number: 3, label: "Picked Up" },
  { id: "Completed", number: 4, label: "Completed" },
];

function getStatusIndex(status: BookingRecord["status"]) {
  switch (status) {
    case "Pending":   return 0;
    case "Approved":  return 1;
    case "Picked Up": return 2;
    case "Completed": return 3;
    default:          return 0;
  }
}

function getStepTimestamp(booking: BookingRecord, stepIndex: number) {
  const item = booking.timeline[stepIndex];
  if (item && item.done) {
    const match = item.detail.match(/^(\d{1,2}\s+[A-Za-z]{3})(?:\s+\d{4})?(?:,\s*(\d{2}:\d{2}))?/);
    if (match) {
      const datePart = match[1];
      const timePart = match[2];
      return timePart ? `${datePart}, ${timePart}` : datePart;
    }
    return item.detail.split("·")[0].trim();
  }
  return "Menunggu";
}

// ── DETAIL PANEL COMPONENT ──
interface DetailPanelProps {
  activeBooking: BookingRecord;
  currentStepIdx: number;
  isCancelling: boolean;
  onContactAdmin: () => void;
  onCancelBooking: (booking: BookingRecord) => void;
  onOpenNota: (booking: BookingRecord) => void;
}

function DetailPanel({
  activeBooking,
  currentStepIdx,
  isCancelling,
  onContactAdmin,
  onCancelBooking,
  onOpenNota,
}: DetailPanelProps) {
  const fineAmount = Number(activeBooking.fine || 0);
  const grandTotal = Number(activeBooking.grandTotal ?? activeBooking.total + fineAmount);
  const payMethod = activeBooking.paymentMethod || "Cash";
  return (
    <div className="flex-1 w-full bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-8 md:p-10 shadow-xs">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            {activeBooking.code}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {activeBooking.detailItems || activeBooking.items}
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ${getStatusBadge(activeBooking.status)}`}
        >
          {activeBooking.status}
        </span>
      </div>

      {/* Stepper */}
      <div className="my-8 relative">
        <div className="absolute top-4 left-[12.5%] right-[12.5%] h-[1.5px] bg-gray-200 z-0" />
        <div className="relative z-10 grid grid-cols-4 text-center">
          {STEPS.map((step, idx) => {
            const isCurrent  = idx === currentStepIdx && activeBooking.status !== "Cancelled";
            const isCompleted= idx < currentStepIdx  && activeBooking.status !== "Cancelled";
            const timestamp  = getStepTimestamp(activeBooking, idx);
            return (
              <div key={step.id} className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isCurrent || isCompleted
                        ? "bg-[#e07a2c] text-white shadow-xs"
                        : "bg-white border border-gray-300 text-gray-400"
                    }`}
                  >
                    {step.number}
                  </div>
                </div>
                <div className="mt-2 text-xs font-semibold text-gray-800">
                  {step.label}
                </div>
                <div className="text-[11px] text-gray-400 mt-0.5">
                  {timestamp}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cancelled Alert */}
      {activeBooking.status === "Cancelled" && (
        <div className="mt-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>Booking ini telah dibatalkan dan tidak lagi aktif.</span>
        </div>
      )}

      {/* Meta Grid */}
      <div className="bg-[#fcfbf9] rounded-xl p-5 border border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-gray-400 block text-[11px] font-normal">Periode Sewa</span>
          <span className="font-semibold text-gray-800 mt-0.5 block">{activeBooking.period}</span>
        </div>
        <div>
          <span className="text-gray-400 block text-[11px] font-normal">Lokasi Pengambilan &amp; Pengembalian</span>
          <span className="font-medium text-gray-800 mt-0.5 block">{activeBooking.location}</span>
        </div>
        <div>
          <span className="text-gray-400 block text-[11px] font-normal">Metode Pembayaran</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-gray-800 mt-1">
            <PaymentMethodIcon method={payMethod} />
            <span>{payMethod}</span>
          </span>
        </div>
        <div>
          <span className="text-gray-400 block text-[11px] font-normal">Status Pembayaran</span>
          <span
            className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
              activeBooking.paymentStatus === "Lunas"
                ? "bg-[#e6f4ea] text-[#1b7a37]"
                : "bg-[#fef3e9] text-[#c2410c]"
            }`}
          >
            {activeBooking.paymentStatus || "Belum bayar"}
          </span>
        </div>

        {/* Rincian Biaya Sewa + Denda = Total Akhir */}
        <div className="sm:col-span-2 border-t border-gray-200/70 pt-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-gray-600">
            <span>Biaya Sewa Awal</span>
            <span className="font-semibold text-gray-900">
              Rp {activeBooking.total.toLocaleString("id-ID")}
            </span>
          </div>
          {fineAmount > 0 && (
            <div className="flex items-center justify-between text-red-600">
              <span>
                Denda Pengembalian
                {activeBooking.inspection?.condition
                  ? ` (${activeBooking.inspection.condition}${
                      activeBooking.inspection.lateHours > 0
                        ? `, terlambat ${activeBooking.inspection.lateHours} jam`
                        : ""
                    })`
                  : ""}
              </span>
              <span className="font-semibold">+ Rp {fineAmount.toLocaleString("id-ID")}</span>
            </div>
          )}
          <div className="flex items-center justify-between pt-1.5 border-t border-dashed border-gray-200">
            <span className="font-bold text-[#1b4332]">
              {fineAmount > 0 ? "Total Akhir (Sewa + Denda)" : "Total Biaya"}
            </span>
            <span className="font-extrabold text-sm text-[#1b4332]">
              Rp {grandTotal.toLocaleString("id-ID")}
            </span>
          </div>
        </div>
      </div>

      {/* Instruksi Pembayaran atau Tombol Lihat Nota */}
      {activeBooking.paymentStatus === "Lunas" ? (
        <div className="mt-4 p-4 bg-[#e6f4ea]/70 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-emerald-950">
            <p className="font-bold">Pembayaran Telah Lunas ({payMethod})</p>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              Nota penyewaan resmi tersedia untuk dilihat atau dicetak.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenNota(activeBooking)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#1b4332] hover:bg-[#143326] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Lihat Nota Pembayaran</span>
          </button>
        </div>
      ) : (
        activeBooking.status !== "Cancelled" && (
          <div className="mt-4">
            <PaymentInstructionBox method={payMethod} totalAmount={grandTotal} />
          </div>
        )
      )}

      {/* Timeline List */}
      <div className="mt-8">
        <h3 className="font-bold text-sm text-gray-900 mb-4">Aktivitas Booking</h3>
        <div className="space-y-4">
          {activeBooking.timeline.map((item, idx) => (
            <div key={idx} className="flex items-start gap-3 text-xs">
              <div
                className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                  item.done ? "bg-[#2d6a4f]" : "bg-gray-300"
                }`}
              />
              <div>
                <p className={`font-semibold ${item.done ? "text-gray-900" : "text-gray-400"}`}>
                  {item.title}
                </p>
                <p className="text-gray-400 text-[11px] mt-0.5">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mt-8 pt-4 border-t border-gray-100">
        <button
          type="button"
          onClick={onContactAdmin}
          className="w-full sm:flex-1 py-3 px-6 rounded-xl border border-[#1b4332] text-[#1b4332] hover:bg-emerald-50/50 font-semibold text-xs sm:text-sm transition-colors cursor-pointer text-center"
        >
          Hubungi Admin
        </button>
        <button
          type="button"
          onClick={() => onCancelBooking(activeBooking)}
          disabled={isCancelling || activeBooking.status !== "Pending"}
          className="w-full sm:flex-1 py-3 px-6 rounded-xl bg-[#b83828] hover:bg-[#a53022] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer text-center shadow-xs"
        >
          {isCancelling ? "Membatalkan..." : "Batalkan"}
        </button>
      </div>
    </div>
  );
}

// ── BOOKING LIST CARDS COMPONENT ──
interface BookingListCardsProps {
  bookingList: BookingRecord[];
  activeCode: string;
  onSelect: (code: string) => void;
}

function BookingListCards({ bookingList, activeCode, onSelect }: BookingListCardsProps) {
  return (
    <div className="space-y-3">
      {bookingList.map((b) => {
        const isSelected = b.code === activeCode;
        return (
          <button
            key={b.code}
            type="button"
            onClick={() => onSelect(b.code)}
            className={`w-full text-left p-4 rounded-xl transition-all cursor-pointer ${
              isSelected
                ? "border-2 border-[#2d6a4f] bg-white shadow-xs"
                : "border border-gray-200 bg-white hover:border-gray-300 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-gray-900 text-sm tracking-tight">{b.code}</span>
              <div className="flex items-center gap-1.5">
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getStatusBadge(b.status)}`}>
                  {b.status}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400 lg:hidden" />
              </div>
            </div>
            <p className="text-xs text-gray-500 truncate">{b.shortItems || b.items}</p>
          </button>
        );
      })}
    </div>
  );
}

function StatusBookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentUser = useCurrentUser();
  const isGuest = currentUser?.role === "guest" || !!currentUser?.isGuest;

  const [bookingList, setBookingList] = useState<BookingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [notaBooking, setNotaBooking] = useState<NotaData | null>(null);

  const handleOpenNota = (b: BookingRecord) => {
    const fineVal = Number(b.fine || 0);
    setNotaBooking({
      code: b.code,
      customerName: b.customerName || currentUser?.name || "Customer",
      customerEmail: b.customerEmail || currentUser?.email,
      period: b.period,
      rentalDays: b.rentalDays || 1,
      location: b.location,
      paymentMethod: b.paymentMethod || "Cash",
      paidAt: b.paidAt,
      lineItems: b.lineItems || [
        { name: b.items, qty: 1, pricePerDay: b.total, subtotal: b.total },
      ],
      rentalTotal: b.total,
      fine: fineVal,
      grandTotal: Number(b.grandTotal ?? b.total + fineVal),
      inspectionCondition: b.inspection?.condition,
      inspectionLateHours: b.inspection?.lateHours,
      status: b.status,
    });
  };

  const urlKode = searchParams.get("kode");
  const [userSelectedCode, setUserSelectedCode] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "detail">(urlKode ? "detail" : "list");

  const loadBookings = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setHasToken(false);
      setIsLoading(false);
      return;
    }
    setHasToken(true);
    try {
      const res = await authFetch("/api/v1/bookings?limit=50");
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message || "Gagal memuat status booking.");
        return;
      }
      const list = (json as ApiBookingsResponse).data || [];
      setBookingList(list.map(mapApiBookingToCustomerRecord));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Gagal terhubung ke server backend.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleManualRefresh = () => {
    setIsLoading(true);
    void loadBookings();
  };

  useEffect(() => {
    if (isGuest) return;

    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadBookings();
      }
    };
    void run();

    // Polling otomatis setiap 6 detik dan saat jendela aktif untuk pelacakan status real-time
    const interval = setInterval(() => void loadBookings(), 6000);
    const onFocus = () => void loadBookings();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [isGuest, loadBookings]);

  const selectedCode = userSelectedCode || urlKode || bookingList[0]?.code || "";
  const activeBooking = useMemo(
    () => bookingList.find((b) => b.code === selectedCode) || bookingList[0],
    [bookingList, selectedCode]
  );

  const handleSelectBooking = (code: string) => {
    setUserSelectedCode(code);
    setMobileView("detail");
    const params = new URLSearchParams(searchParams.toString());
    params.set("kode", code);
    router.replace(`/customer/status-booking?${params.toString()}`, { scroll: false });
  };

  const handleContactAdmin = () => {
    if (!activeBooking) return;
    const text = encodeURIComponent(
      `Halo Admin CampRent, saya ingin bertanya terkait pesanan booking saya (${activeBooking.code} - ${activeBooking.items}).`
    );
    window.open(`https://wa.me/6281234567890?text=${text}`, "_blank");
  };

  const handleCancelBooking = async (booking: BookingRecord) => {
    if (!booking._id) return;
    if (booking.status === "Cancelled") {
      alert(`Booking ${booking.code} sudah dibatalkan sebelumnya.`);
      return;
    }
    if (booking.status !== "Pending") {
      alert(
        `Booking ${booking.code} berstatus "${booking.status}" dan tidak dapat dibatalkan secara langsung melalui web. Silakan hubungi admin CampRent untuk bantuan pembatalan.`
      );
      return;
    }

    if (!confirm(`Apakah Anda yakin ingin membatalkan booking ${booking.code}?`)) {
      return;
    }

    setIsCancelling(true);
    try {
      const res = await authFetch(`/api/v1/bookings/${booking._id}/cancel`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Gagal membatalkan booking.");
        return;
      }

      const updatedRecord = mapApiBookingToCustomerRecord(json as ApiBooking);
      setBookingList((prev) =>
        prev.map((b) => (b.code === updatedRecord.code ? updatedRecord : b))
      );
      alert(`Booking ${booking.code} telah berhasil dibatalkan.`);
    } catch {
      alert("Gagal terhubung ke server backend saat membatalkan booking.");
    } finally {
      setIsCancelling(false);
    }
  };

  const currentStepIdx = activeBooking ? getStatusIndex(activeBooking.status) : 0;

  if (isGuest) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] py-8 sm:py-16 px-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-xs">
          <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <Eye className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            Mode Tamu (Hanya Lihat)
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 leading-relaxed mb-6">
            Status booking real-time hanya dapat dipantau oleh akun yang melakukan pemesanan. Silakan masuk atau daftar akun Anda untuk menyewa alat camping.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => router.push("/login?reason=guest_auth")}
              className="px-5 py-2.5 bg-[#1b4332] hover:bg-[#143326] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Login Akun Sekarang
            </button>
            <button
              type="button"
              onClick={() => router.push("/customer/katalog")}
              className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Lihat Katalog
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!hasToken) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] py-8 sm:py-16 px-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-xs">
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            Login Diperlukan
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 leading-relaxed mb-6">
            Silakan login terlebih dahulu untuk memantau status booking secara real-time.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="px-5 py-2.5 bg-[#1b4332] hover:bg-[#143326] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Login Sekarang
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] p-10 text-center text-gray-500 text-sm">
        Memuat status booking dari server...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] py-10 px-4">
        <div className="max-w-lg mx-auto bg-red-50 border border-red-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-red-700 font-medium">{errorMsg}</p>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="px-4 py-2 bg-[#1b4332] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (!activeBooking) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] py-12 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
          <p className="text-gray-500 text-sm">Belum ada data booking.</p>
          <button
            type="button"
            onClick={() => router.push("/customer/katalog")}
            className="px-5 py-2.5 bg-[#2d6a4f] text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            Jelajahi Katalog Alat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#fbfbfa]">
      {/* ── MOBILE LAYOUT (hidden on lg+) ── */}
      <div className="lg:hidden">
        {mobileView === "list" ? (
          /* Mobile: Booking List */
          <div className="px-4 py-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight">Status Booking</h1>
                <p className="text-xs text-gray-500 mt-0.5">Pilih booking untuk melihat detail</p>
              </div>
              <button
                type="button"
                onClick={() => void loadBookings()}
                className="p-2 bg-white border border-gray-200 rounded-lg text-gray-600"
                aria-label="Refresh status booking"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <BookingListCards
              bookingList={bookingList}
              activeCode={activeBooking.code}
              onSelect={handleSelectBooking}
            />
          </div>
        ) : (
          /* Mobile: Booking Detail */
          <div className="flex flex-col h-full">
            {/* Back button */}
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#2d6a4f] cursor-pointer hover:opacity-80"
              >
                <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                Semua Booking
              </button>
              <button
                type="button"
                onClick={() => void loadBookings()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="px-4 pb-6">
              <DetailPanel
                activeBooking={activeBooking}
                currentStepIdx={currentStepIdx}
                isCancelling={isCancelling}
                onContactAdmin={handleContactAdmin}
                onCancelBooking={handleCancelBooking}
                onOpenNota={handleOpenNota}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── DESKTOP LAYOUT (hidden on mobile, shown on lg+) ── */}
      <div className="hidden lg:block py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Status Booking</h1>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>
          </div>
          <div className="flex flex-row items-start gap-6">
            {/* Left Sidebar */}
            <div className="w-72 xl:w-80 shrink-0">
              <BookingListCards
                bookingList={bookingList}
                activeCode={activeBooking.code}
                onSelect={handleSelectBooking}
              />
            </div>
            {/* Right Detail */}
            <DetailPanel
              activeBooking={activeBooking}
              currentStepIdx={currentStepIdx}
              isCancelling={isCancelling}
              onContactAdmin={handleContactAdmin}
              onCancelBooking={handleCancelBooking}
              onOpenNota={handleOpenNota}
            />
          </div>
        </div>
      </div>

      {/* Nota Modal */}
      {notaBooking && (
        <NotaModal nota={notaBooking} onClose={() => setNotaBooking(null)} />
      )}
    </div>
  );
}

export default function CustomerStatusBookingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-gray-500">
          Memuat status booking...
        </div>
      }
    >
      <StatusBookingContent />
    </Suspense>
  );
}
