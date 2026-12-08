"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { SidebarItem } from "@/components/Sidebar";
import { useCurrentUser, logoutUser } from "@/data/auth";

interface PanelAccountMenuProps {
  role: "admin" | "staff";
  items: SidebarItem[];
}

export default function PanelAccountMenu({ role, items }: PanelAccountMenuProps) {
  const router = useRouter();
  const user = useCurrentUser();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const isStaff = role === "staff";
  const displayName = user?.name || (isStaff ? "Staff CampRent" : "Admin CampRent");
  const displayEmail = user?.email || (isStaff ? "staff@camprent.id" : "admin@camprent.id");
  const userInitials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || (isStaff ? "ST" : "AD");

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    setShowProfileMenu(false);
    logoutUser();
    router.push("/login");
  };

  return (
    <div className="relative" ref={profileMenuRef}>
      <button
        type="button"
        onClick={() => setShowProfileMenu((prev) => !prev)}
        className="flex items-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer"
        title={displayName}
      >
        <span className="text-xs sm:text-sm font-medium text-gray-700">
          {displayName}
        </span>
        <div
          className={`w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs shadow-xs ${
            isStaff ? "bg-[#1e5c36]" : "bg-[#e07a2c]"
          }`}
        >
          {userInitials}
        </div>
      </button>

      {showProfileMenu && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-50 text-xs text-gray-700 animate-in fade-in">
          <div className="px-4 py-2.5 border-b border-gray-100 font-semibold text-gray-900">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">{displayName}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                  isStaff
                    ? "bg-emerald-100 text-[#1e5c36]"
                    : "bg-orange-100 text-[#c2410c]"
                }`}
              >
                {isStaff ? "Staff" : "Admin"}
              </span>
            </div>
            <div className="text-[10px] text-gray-400 font-normal mt-0.5 truncate">
              {displayEmail}
            </div>
          </div>

          <div className="py-1">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setShowProfileMenu(false)}
                className={`w-full block px-4 py-2 hover:bg-gray-50 ${
                  item.active
                    ? isStaff
                      ? "text-[#1e5c36] font-semibold"
                      : "text-[#e07a2c] font-semibold"
                    : ""
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="border-t border-gray-100 pt-1">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
