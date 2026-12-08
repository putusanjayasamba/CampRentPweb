"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, LucideIcon, Menu, X } from "lucide-react";
import { useCurrentUser, logoutUser } from "@/data/auth";

export interface SidebarItem {
  label: string;
  href: string;
  icon?: LucideIcon;
  active: boolean;
}

interface SidebarProps {
  brandHref?: string;
  items: SidebarItem[];
  roleLabel: string;
  theme?: "admin" | "staff";
  pageTitle?: string;
}

interface SidebarNavContentProps {
  brandHref: string;
  items: SidebarItem[];
  isStaff: boolean;
  borderClass: string;
  activeClass: string;
  hoverClass: string;
  roleLabel: string;
  onLogout: () => void;
  onItemClick?: () => void;
}

function SidebarNavContent({
  brandHref,
  items,
  isStaff,
  borderClass,
  activeClass,
  hoverClass,
  roleLabel,
  onLogout,
  onItemClick,
}: SidebarNavContentProps) {
  return (
    <>
      <div>
        {/* Brand Header */}
        <div className={`px-6 py-6 ${isStaff ? `border-b ${borderClass}` : ""}`}>
          <Link href={brandHref} className="text-xl font-bold tracking-tight text-white">
            Camp<span className="text-[#f97316]">Rent</span>
          </Link>
        </div>

        {/* Navigation Items */}
        <nav className="p-3.5 space-y-1.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onItemClick}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                  item.active ? activeClass : hoverClass
                }`}
              >
                {Icon && <Icon className="w-4 h-4 text-emerald-400 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer: Role + Logout */}
      <div
        className={`px-6 py-5 border-t flex items-center justify-between gap-2 ${
          isStaff ? borderClass : "border-white/10"
        }`}
      >
        <span className="text-xs text-[#a0b8aa]/80 truncate">{roleLabel}</span>
        <button
          type="button"
          onClick={onLogout}
          title="Keluar / Log Out"
          aria-label="Keluar / Log Out"
          className="p-1.5 text-[#a0b8aa] hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer flex items-center justify-center shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </>
  );
}

export default function Sidebar({
  brandHref = "/",
  items,
  roleLabel,
  theme = "admin",
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showMobileProfile, setShowMobileProfile] = useState(false);
  const mobileProfileRef = useRef<HTMLDivElement>(null);

  const isStaff = theme === "staff";
  const displayName = user?.name || (isStaff ? "Staff CampRent" : "Admin CampRent");
  const displayEmail = user?.email || (isStaff ? "staff@camprent.id" : "admin@camprent.id");
  const userInitials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || (isStaff ? "ST" : "AD");

  // Close drawer on route change during render
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
  }

  // Lock body scroll when drawer open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    setShowMobileProfile(false);
    logoutUser();
    router.push("/login");
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        mobileProfileRef.current &&
        !mobileProfileRef.current.contains(e.target as Node)
      ) {
        setShowMobileProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const bgClass      = isStaff ? "bg-[#1e3a2f]" : "bg-[#1b4332]";
  const borderClass  = isStaff ? "border-[#2e5040]" : "border-white/10";
  const activeClass  = isStaff
    ? "bg-[#2e5040] text-white font-semibold"
    : "bg-white/15 text-white font-semibold shadow-xs";
  const hoverClass   = isStaff
    ? "text-[#a0b8aa] hover:bg-[#264335] hover:text-white"
    : "text-gray-300 hover:text-white hover:bg-white/5";

  return (
    <>
      {/* ── MOBILE TOP HEADER BAR ── */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white flex items-center justify-between px-4 py-3 border-b border-gray-200 shadow-2xs"
      >
        {/* Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
          aria-label="Buka menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Brand */}
        <Link href={brandHref} className="text-lg font-bold text-[#1b4332]">
          Camp<span className="text-[#f97316]">Rent</span>
        </Link>

        {/* Avatar Dropdown */}
        <div className="relative" ref={mobileProfileRef}>
          <button
            type="button"
            onClick={() => setShowMobileProfile((prev) => !prev)}
            className="w-8 h-8 rounded-full bg-[#e07a2c] text-white text-xs font-bold flex items-center justify-center shadow-xs cursor-pointer hover:opacity-90 transition-opacity"
            title={displayName}
          >
            {userInitials}
          </button>

          {showMobileProfile && (
            <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-50 text-xs text-gray-700 animate-in fade-in">
              <div className="px-4 py-2.5 border-b border-gray-100 font-semibold text-gray-900">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{displayName}</span>
                  <span className="text-[10px] bg-orange-100 text-[#c2410c] font-bold px-1.5 py-0.5 rounded-full shrink-0">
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
                    onClick={() => setShowMobileProfile(false)}
                    className={`w-full block px-4 py-2 hover:bg-gray-50 ${
                      item.active ? "text-[#e07a2c] font-semibold" : ""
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
      </div>

      {/* ── MOBILE DRAWER ── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
          />

          {/* Drawer content */}
          <aside
            className={`absolute top-0 bottom-0 left-0 w-72 ${bgClass} text-white flex flex-col justify-between shadow-2xl animate-in slide-in-from-left duration-200`}
          >
            <div>
              {/* Header with Close button */}
              <div
                className={`px-6 py-5 border-b ${borderClass} flex items-center justify-between`}
              >
                <Link
                  href={brandHref}
                  onClick={() => setMobileOpen(false)}
                  className="text-xl font-bold tracking-tight text-white"
                >
                  Camp<span className="text-[#f97316]">Rent</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Items */}
              <nav className="p-3.5 space-y-1.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm transition-all cursor-pointer ${
                        item.active ? activeClass : hoverClass
                      }`}
                    >
                      {Icon && <Icon className="w-4 h-4 text-emerald-400 shrink-0" />}
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Footer */}
            <div className={`px-6 py-5 border-t flex items-center justify-between gap-2 ${isStaff ? borderClass : "border-white/10"}`}>
              <span className="text-xs text-[#a0b8aa]/80 truncate">{roleLabel}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 text-[#a0b8aa] hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ── DESKTOP SIDEBAR (hidden on mobile) ── */}
      <aside
        className={`hidden lg:flex w-60 ${bgClass} text-white flex-col justify-between shrink-0 min-h-screen sticky top-0`}
      >
        <SidebarNavContent
          brandHref={brandHref}
          items={items}
          isStaff={isStaff}
          borderClass={borderClass}
          activeClass={activeClass}
          hoverClass={hoverClass}
          roleLabel={roleLabel}
          onLogout={handleLogout}
        />
      </aside>
    </>
  );
}
