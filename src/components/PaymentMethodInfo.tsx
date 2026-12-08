"use client";

import React from "react";
import { Banknote, Building2, QrCode } from "lucide-react";
import { PaymentMethodType } from "@/data/customerData";

export const PAYMENT_METHODS: {
  id: PaymentMethodType;
  label: string;
  desc: string;
}[] = [
  { id: "Cash", label: "Cash", desc: "Bayar tunai di basecamp" },
  { id: "Transfer Bank", label: "Transfer Bank", desc: "BCA / Mandiri / BRI" },
  { id: "QRIS", label: "QRIS", desc: "Scan QR semua e-wallet" },
];

export function PaymentMethodIcon({ method }: { method: PaymentMethodType }) {
  if (method === "Transfer Bank") return <Building2 className="w-3.5 h-3.5" />;
  if (method === "QRIS") return <QrCode className="w-3.5 h-3.5" />;
  return <Banknote className="w-3.5 h-3.5" />;
}

export function PaymentInstructionBox({
  method,
  totalAmount,
}: {
  method: PaymentMethodType;
  totalAmount: number;
}) {
  if (method === "Transfer Bank") {
    return (
      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-blue-700" />
          <span>Instruksi Transfer Bank</span>
        </p>
        <p className="text-[11px] text-blue-800">
          Transfer sejumlah{" "}
          <strong>Rp {totalAmount.toLocaleString("id-ID")}</strong> ke rekening:
        </p>
        <div className="bg-white rounded-lg p-2 border border-blue-100 font-mono text-[11px] text-gray-800">
          BCA 1234-5678-90 a.n. CampRent Denpasar
        </div>
        <p className="text-[10px] text-blue-700">
          Setelah transfer, admin akan memverifikasi &amp; menandai Lunas.
        </p>
      </div>
    );
  }

  if (method === "QRIS") {
    return (
      <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-3 text-xs text-purple-950 flex items-center gap-3">
        <div className="bg-white p-2 rounded-lg border border-purple-200 shrink-0">
          <svg
            viewBox="0 0 36 36"
            className="w-14 h-14 text-gray-900"
            fill="currentColor"
            aria-label="QRIS CampRent"
          >
            <rect x="2" y="2" width="10" height="10" rx="1" />
            <rect x="4" y="4" width="6" height="6" fill="white" />
            <rect x="5" y="5" width="4" height="4" />
            <rect x="24" y="2" width="10" height="10" rx="1" />
            <rect x="26" y="4" width="6" height="6" fill="white" />
            <rect x="27" y="5" width="4" height="4" />
            <rect x="2" y="24" width="10" height="10" rx="1" />
            <rect x="4" y="26" width="6" height="6" fill="white" />
            <rect x="5" y="27" width="4" height="4" />
            <rect x="15" y="3" width="3" height="3" />
            <rect x="19" y="7" width="3" height="3" />
            <rect x="14" y="14" width="8" height="8" rx="1" />
            <rect x="16" y="16" width="4" height="4" fill="white" />
            <rect x="4" y="15" width="4" height="4" />
            <rect x="26" y="15" width="6" height="3" />
            <rect x="16" y="26" width="4" height="4" />
            <rect x="24" y="24" width="4" height="4" />
            <rect x="30" y="28" width="4" height="6" />
          </svg>
        </div>
        <div className="space-y-1 min-w-0">
          <p className="font-bold flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-purple-700" />
            <span>QRIS CampRent</span>
          </p>
          <p className="text-[11px] text-purple-900">
            Scan QRIS &amp; bayar{" "}
            <strong>Rp {totalAmount.toLocaleString("id-ID")}</strong> via GoPay,
            OVO, DANA, atau Mobile Banking.
          </p>
          <p className="text-[10px] text-purple-700">
            Admin akan konfirmasi status Lunas setelah pembayaran masuk.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-0.5">
      <p className="font-bold flex items-center gap-1.5">
        <Banknote className="w-3.5 h-3.5 text-[#1e5c36]" />
        <span>Pembayaran Cash di Basecamp</span>
      </p>
      <p className="text-[11px] text-emerald-900">
        Siapkan uang tunai <strong>Rp {totalAmount.toLocaleString("id-ID")}</strong> saat
        pengambilan alat di basecamp.
      </p>
    </div>
  );
}
