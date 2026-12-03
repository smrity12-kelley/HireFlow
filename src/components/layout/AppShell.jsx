import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  BarChart3,
  Bell,
  Bot,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  FileSearch,
  FileText,
  FolderLock,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { api, formatRelativeTime, getInitials } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { RoleBadge } from "../ui/Badge";

export function PageHeader({ kicker, title, description, action }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {kicker && (
          <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
            {kicker}
          </p>
        )}
        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-navy sm:text-[26px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-ink-muted">{description}</p>
        )}
      </div>
      {action && (
        <div className="flex flex-wrap items-center gap-2.5">{action}</div>
      )}
    </div>
  );
}

export function AppShell({ children }) {
  const { user, isStaff, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMenuOpen, setSearchMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const notifRef = useRef(null);
  const userRef = useRef(null);
  const searchRef = useRef(null);

  const navItems = isStaff
    ? [
        { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
        { to: "/jobs", label: "Jobs", icon: BriefcaseBusiness },
        { to: "/candidates", label: "Candidates", icon: UserCheck },
        { to: "/applications", label: "Pipeline", icon: Users },
        { to: "/interviews", label: "Interviews", icon: CalendarDays },
        { to: "/collaboration", label: "Team & Tasks", icon: CheckSquare },
        { to: "/offers", label: "Offers", icon: Award },
        { to: "/documents", label: "Documents", icon: FolderLock },
        { to: "/analytics", label: "Analytics", icon: BarChart3 },
        { to: "/communications", label: "Communications", icon: Mail },
        { to: "/enterprise", label: "Enterprise & RBAC", icon: Shield },
        { to: "/careers", label: "Career Portal", icon: Globe },
        { to: "/settings", label: "Profile & Settings", icon: Settings },
      ]
    : [
        { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
        { to: "/jobs", label: "Find Jobs", icon: BriefcaseBusiness },
        { to: "/applications", label: "My Applications", icon: FileText },
        { to: "/interviews", label: "Interviews", icon: CalendarDays },
        { to: "/offers", label: "My Offers", icon: Award },
        { to: "/documents", label: "Documents", icon: FolderLock },
        { to: "/careers", label: "Career Portal", icon: Globe },
        { to: "/profile", label: "Profile & Settings", icon: UserRound },
      ];

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
    setSearchMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    setNotifLoading(true);
    try {
      const { data } = await api.get("/notifications");
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      setNotifications([]);
    } finally {
      setNotifLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [location.pathname]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = async (n) => {
    if (!n.read && n._id) {
      try {
        await api.put(`/notifications/${n._id}/read`);
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === n.id ? { ...item, read: true } : item
          )
        );
      } catch {
        // Ignore non-fatal
      }
    }
    setNotifOpen(false);
    navigate(n.link || "/dashboard");
  };

  const markAllRead = async () => {
    try {
      await api.put("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore non-fatal
    }
  };

  const handleGlobalSearch = (targetPath) => {
    const q = searchQuery.trim();
    const url = q ? `${targetPath}?search=${encodeURIComponent(q)}` : targetPath;
    setSearchMenuOpen(false);
    navigate(url);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isNavActive = (to) => {
    if (
      to === "/jobs" &&
      (location.pathname.startsWith("/jobs") ||
        location.pathname.startsWith("/job/"))
    ) {
      return true;
    }
    if (to === "/candidates" && location.pathname.startsWith("/candidates")) {
      return true;
    }
    if (
      (to === "/profile" || to === "/settings") &&
      (location.pathname === "/profile" || location.pathname === "/settings")
    ) {
      return true;
    }
    return location.pathname === to;
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-navy font-heading text-base font-extrabold text-white shadow-sm">
              H
            </div>
            <span className="font-heading text-xl font-extrabold tracking-tight text-navy">
              Hire<span className="text-brand">Flow</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-4">
          <div className="flex items-center gap-3 rounded-card border border-line bg-canvas/70 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-ink">
                {isStaff ? "Recruitment HQ" : "Candidate Portal"}
              </p>
              <p className="truncate text-[11px] capitalize text-ink-muted">
                {user?.role === "admin"
                  ? "Administrator"
                  : user?.role === "hr"
                  ? "Talent Team"
                  : "Applicant Workspace"}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-ink-subtle">
            Workspace
          </p>
          <nav className="space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => {
              const active = isNavActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand-soft text-brand font-semibold"
                      : "text-ink-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? "text-brand" : "text-ink-muted"
                    }`}
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {isStaff && (
            <div className="mt-6">
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-ink-subtle">
                AI Intelligence
              </p>
              <nav className="space-y-1">
                {[
                  {
                    to: "/resume-parser",
                    label: "Resume Parser",
                    icon: FileSearch,
                  },
                  {
                    to: "/matching",
                    label: "Talent Matching",
                    icon: Sparkles,
                  },
                  {
                    to: "/question-generator",
                    label: "Question Bank",
                    icon: HelpCircle,
                  },
                  {
                    to: "/assistant",
                    label: "AI Assistant",
                    icon: Bot,
                  },
                ].map(({ to, label, icon: Icon }) => {
                  const active = isNavActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      className={`flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-brand-soft text-brand font-semibold"
                          : "text-ink-muted hover:bg-canvas hover:text-ink"
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          active ? "text-brand" : "text-ink-muted"
                        }`}
                      />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}

          {isStaff && (
            <div className="mt-6 px-1">
              <Link
                to="/job/new"
                className="flex w-full items-center justify-center gap-2 rounded-control bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
              >
                <Plus className="h-4 w-4" />
                Post new job
              </Link>
            </div>
          )}
        </div>

        <div className="border-t border-line p-4">
          <div className="flex items-center gap-2.5 rounded-control border border-line bg-canvas px-3 py-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-status-success" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">Protected session</p>
              <p className="text-[11px] text-ink-muted">Role-verified access</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2.5 flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-status-dangerBg hover:text-status-danger"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-line bg-white p-2 text-ink hover:bg-canvas lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div
              ref={searchRef}
              className="relative hidden w-full max-w-md sm:block"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleGlobalSearch("/jobs");
                }}
              >
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchMenuOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchMenuOpen(true);
                  }}
                  placeholder={
                    isStaff
                      ? "Search jobs, candidates, pipeline..."
                      : "Search open jobs by title or skill..."
                  }
                  className="h-10 w-full rounded-control border border-line bg-canvas/70 pl-9 pr-4 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </form>

              {searchMenuOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-30 rounded-card border border-line bg-surface p-1.5 shadow-elevated">
                  <button
                    type="button"
                    onClick={() => handleGlobalSearch("/jobs")}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-canvas"
                  >
                    <span className="flex items-center gap-2">
                      <BriefcaseBusiness className="h-4 w-4 text-brand" />
                      Search jobs for “{searchQuery.trim()}”
                    </span>
                    <span className="text-xs text-ink-subtle">Jobs</span>
                  </button>
                  {isStaff && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleGlobalSearch("/candidates")}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-canvas"
                      >
                        <span className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4 text-brand" />
                          Search candidates for “{searchQuery.trim()}”
                        </span>
                        <span className="text-xs text-ink-subtle">
                          Directory
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGlobalSearch("/applications")}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-canvas"
                      >
                        <span className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-brand" />
                          Search pipeline for “{searchQuery.trim()}”
                        </span>
                        <span className="text-xs text-ink-subtle">
                          Pipeline
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-control border border-line bg-white text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Notification Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) loadNotifications();
                }}
                className="relative flex h-10 w-10 items-center justify-center rounded-control border border-line bg-white text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-30 w-80 sm:w-96 rounded-card border border-line bg-surface shadow-elevated">
                  <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <div>
                      <h3 className="font-heading text-sm font-bold text-ink">
                        Notifications
                      </h3>
                      <p className="text-[11px] text-ink-muted">
                        {unreadCount} unread · Live workspace alerts
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-brand hover:bg-brand-soft"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-line-subtle">
                    {notifLoading ? (
                      <div className="p-4 text-center text-xs text-ink-muted">
                        Loading activity...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-ink-muted">
                        No recent notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markRead(n)}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas ${
                            !n.read ? "bg-brand-soft/30" : ""
                          }`}
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                            {n.category === "interview" ? (
                              <CalendarDays className="h-4 w-4" />
                            ) : (
                              <FileText className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {!n.read && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                              )}
                              <p className="truncate text-xs font-semibold text-ink">
                                {n.title}
                              </p>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {n.description}
                            </p>
                            <p className="mt-1 text-[10px] text-ink-subtle">
                              {formatRelativeTime(n.timestamp)}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div ref={userRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 rounded-control border border-line bg-white py-1.5 pl-2 pr-2.5 transition-colors hover:bg-canvas"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy text-xs font-bold text-white">
                  {getInitials(user?.name)}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[120px] truncate text-xs font-semibold leading-tight text-ink">
                    {user?.name || "User"}
                  </p>
                  <p className="text-[10px] capitalize text-ink-muted">
                    {user?.role || "candidate"}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-12 z-30 w-60 rounded-card border border-line bg-surface p-1.5 shadow-elevated">
                  <div className="border-b border-line px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-ink">
                      {user?.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {user?.email}
                    </p>
                    <div className="mt-2">
                      <RoleBadge role={user?.role} />
                    </div>
                  </div>
                  <div className="py-1">
                    <Link
                      to={isStaff ? "/settings" : "/profile"}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas"
                    >
                      <UserRound className="h-4 w-4 text-ink-muted" />
                      Profile & Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-status-danger hover:bg-status-dangerBg"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
