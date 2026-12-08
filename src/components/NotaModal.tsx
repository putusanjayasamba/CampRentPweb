"use client";

import React from "react";
import { X, Printer, CheckCircle2 } from "lucide-react";
import { BookingLineItem, PaymentMethodType } from "@/data/customerData";

export interface NotaData {
  code: string;
  customerName: string;
  customerEmail?: string;
  period: string;
  rentalDays: number;
  location: string;
  paymentMethod: PaymentMethodType;
  paidAt?: string;
  lineItems: BookingLineItem[];
  rentalTotal: number;
  fine: number;
  grandTotal: number;
  inspectionCondition?: string;
  inspectionLateHours?: number;
  status: string;
}

interface NotaModalProps {
  nota: NotaData;
  onClose: () => void;
}

function formatDateTimeId(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotaModal({ nota, onClose }: NotaModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 print:bg-white print:p-0">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh] print:shadow-none print:border-0 print:max-h-none">
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-5 py-3.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1b7a37]" />
            <span className="font-bold text-sm text-gray-900">Nota Penyewaan Resmi</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-200/60 transition-colors cursor-pointer"
            aria-label="Tutup nota"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs text-gray-700">
          {/* Brand Header */}
          <div className="flex items-start justify-between border-b border-dashed border-gray-200 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#1b4332] tracking-tight">
                Camp<span className="text-[#e07a2c]">Rent</span>
              </h2>
              <p className="text-[11px] text-gray-500 mt-0.5">{nota.location}</p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded-full bg-[#e6f4ea] text-[#1b7a37] font-bold text-[11px]">
                LUNAS
              </span>
              <p className="font-mono font-bold text-gray-900 mt-1.5 text-sm">{nota.code}</p>
            </div>
          </div>

          {/* Customer & Rental Info */}
          <div className="grid grid-cols-2 gap-3 bg-[#fbfbfa] rounded-xl p-4 border border-gray-100">
            <div>
              <span className="text-[10px] text-gray-400 block">Penyewa</span>
              <span className="font-bold text-gray-900">{nota.customerName}</span>
              {nota.customerEmail && (
                <span className="block text-[11px] text-gray-500 truncate">
                  {nota.customerEmail}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block">Metode Pembayaran</span>
              <span className="font-bold text-gray-900">{nota.paymentMethod}</span>
              {nota.paidAt && (
                <span className="block text-[11px] text-gray-500">
                  {formatDateTimeId(nota.paidAt)}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block">Periode Sewa</span>
              <span className="font-semibold text-gray-800">
                {nota.period} ({nota.rentalDays} hari)
              </span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block">Status Transaksi</span>
              <span className="font-semibold text-gray-800">{nota.status}</span>
            </div>
          </div>

          {/* Itemized Table */}
          <div>
            <p className="font-bold text-gray-900 mb-2">Rincian Alat Disewa</p>
            <div className="border border-gray-100 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 border-b border-gray-100">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Alat</th>
                    <th className="py-2.5 px-2 font-medium text-center">Qty</th>
                    <th className="py-2.5 px-2 font-medium text-right">Harga/Hari</th>
                    <th className="py-2.5 px-3 font-medium text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {nota.lineItems.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-medium text-gray-900">{it.name}</td>
                      <td className="py-2.5 px-2 text-center text-gray-700">{it.qty}</td>
                      <td className="py-2.5 px-2 text-right text-gray-600">
                        Rp {it.pricePerDay.toLocaleString("id-ID")}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-gray-900">
                        Rp {it.subtotal.toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="border-t border-dashed border-gray-200 pt-4 space-y-2">
            <div className="flex items-center justify-between text-gray-600">
              <span>Biaya Sewa ({nota.rentalDays} hari)</span>
              <span className="font-semibold text-gray-900">
                Rp {nota.rentalTotal.toLocaleString("id-ID")}
              </span>
            </div>
            {nota.fine > 0 && (
              <div className="flex items-center justify-between text-red-600">
                <span>
                  Denda Pengembalian
                  {nota.inspectionCondition ? ` (${nota.inspectionCondition}` : ""}
                  {nota.inspectionLateHours && nota.inspectionLateHours > 0
                    ? `, terlambat ${nota.inspectionLateHours} jam`
                    : ""}
                  {nota.inspectionCondition ? ")" : ""}
                </span>
                <span className="font-semibold">
                  + Rp {nota.fine.toLocaleString("id-ID")}
                </span>
              </div>
            )}
            <div className="border-t border-gray-200 pt-2.5 flex items-center justify-between text-sm">
              <span className="font-bold text-[#1b4332]">Total Akhir</span>
              <span className="font-extrabold text-base text-[#1b4332]">
                Rp {nota.grandTotal.toLocaleString("id-ID")}
              </span>
            </div>
          </div>

          <p className="text-[10px] text-center text-gray-400 pt-2">
            Terima kasih telah menyewa peralatan camping di CampRent. Simpan nota ini sebagai bukti pembayaran yang sah.
          </p>
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1b4332] hover:bg-[#143326] text-white font-semibold rounded-lg text-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Nota</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 font-semibold rounded-lg text-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
