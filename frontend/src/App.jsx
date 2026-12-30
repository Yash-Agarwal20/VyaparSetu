import { useEffect, useState } from "react";
import "./App.css";
import Customers from "./Customers.jsx";
import Stock from "./Stock.jsx";
import Staff from "./Staff.jsx";
import Records from "./Records.jsx";

import {
  API_BASE,
  DEMO_OWNER_EMAIL,
  DEMO_IS_CONFIGURED,
  DEMO_PUBLIC_PASSWORD,
  getApiBaseForEmail,
  getDemoApiBase,
  isDemoEmail,
  isDemoApi,
  isDemoSession,
  isKnownApiBase,
  resetActiveApiBase,
  setActiveApiBase,
} from "./api.js";
import LandingPage from "./LandingPage.jsx";
import MoneyFlow from "./MoneyFlow.jsx";

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const getAttentionText = (item) => {
  switch (item.type) {
    case "PENDING_STAFF_GOODS_PRICE":
      return {
        title: item.description || "Staff goods need pricing",
        detail: item.staffId?.name
          ? `Taken by ${item.staffId.name}`
          : "Staff transaction needs attention",
      };

    case "STOCK_DISCREPANCY":
      return {
        title: `Discrepancy: ${item.receipt?.invoiceNumber || "Stock receipt"}`,
        detail:
          item.receipt?.supplierId?.name || "Review the receipt discrepancy",
      };

    case "UNVERIFIED_STOCK_RECEIPT":
      return {
        title: `Verify ${item.receipt?.invoiceNumber || "stock receipt"}`,
        detail: item.receipt?.supplierId?.name || "Receipt is awaiting verification",
      };

    case "OLD_CUSTOMER_CREDIT":
      return {
        title: item.customer?.name || "Customer credit needs review",
        detail: <>{item.daysSinceLastCredit} days since last credit · <MoneyFlow amount={item.customer?.outstanding} format={formatMoney} flow="credit" label="Customer outstanding" /> outstanding</>,
      };

    case "SEASON_STARTING":
    case "SEASON_ENDING":
      return {
        title: item.message || item.season?.name || "Season reminder",
        detail: item.carryOverStock?.length
          ? `${item.carryOverStock.length} carry-over stock item(s) to review`
          : item.remainingStock?.length
            ? `${item.remainingStock.length} remaining stock item(s) to review`
            : "Seasonal reminder",
      };

    default:
      return {
        title: item.message || "An item needs your attention",
        detail: item.season?.name || "Review this item",
      };
  }
};

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("vyaparsetu_token") || ""
  );
  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [activePage, setActivePage] = useState("overview");
  const [quickAction, setQuickAction] = useState("");
  const [showLanding, setShowLanding] = useState(!token);
  const [loginMode, setLoginMode] = useState("owner");

  const isDemoLogin = loginMode === "demo";

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    let active = true;

    const restoreSession = async () => {
      try {
        if (!isKnownApiBase(API_BASE)) {
          throw new Error("Your saved workspace is no longer configured");
        }
        const meResponse = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const meData = await meResponse.json();

        if (!meResponse.ok || !meData.success) {
          throw new Error(meData.message || "Your session has expired");
        }

        if (isDemoEmail(meData.user?.email) !== isDemoApi(API_BASE)) {
          throw new Error("The account does not match the selected workspace");
        }

        const dashboardResponse = await fetch(
          `${API_BASE}/dashboard/attention`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const dashboardData = await dashboardResponse.json();

        if (!dashboardResponse.ok || !dashboardData.success) {
          throw new Error(
            dashboardData.message || "Could not load the Attention Center"
          );
        }

        if (active) {
          setUser(meData.user);
          setDashboard(dashboardData);
          setError("");
        }
      } catch (requestError) {
        if (active) {
          const wasDemo = isDemoApi(API_BASE);
          sessionStorage.removeItem("vyaparsetu_token");
          resetActiveApiBase();
          setLoginMode(wasDemo ? "demo" : "owner");
          setEmail(wasDemo ? DEMO_OWNER_EMAIL : "");
          setPassword("");
          setToken("");
          setUser(null);
          setDashboard(null);
          setError(`${requestError.message}. Please sign in again.`);
        }
      } finally {
        if (active) setBooting(false);
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, [token]);

  const openLogin = (mode) => {
    setLoginMode(mode);
    setEmail(mode === "demo" ? DEMO_OWNER_EMAIL : "");
    setPassword("");
    setError("");
    setShowLanding(false);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const loginEmail = isDemoLogin ? DEMO_OWNER_EMAIL : email;
      const loginApiBase = isDemoLogin
        ? getDemoApiBase()
        : getApiBaseForEmail(loginEmail);
      const response = await fetch(loginApiBase + "/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not sign in");
      }

      if (isDemoEmail(data.user?.email) !== isDemoApi(loginApiBase)) {
        throw new Error("The account does not match the selected workspace");
      }

      setActiveApiBase(loginApiBase);
      sessionStorage.setItem("vyaparsetu_token", data.token);
      setShowLanding(false);
      setUser(data.user);
      setToken(data.token);
      setPassword("");
      setBooting(true);
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the server");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("vyaparsetu_token");
    resetActiveApiBase();
    setShowLanding(true);
    setToken("");
    setUser(null);
    setDashboard(null);
    setLoginMode("owner");
    setEmail("");
    setPassword("");
    setError("");
    setActivePage("overview");
    setQuickAction("");
  };

  if (booting) {
    return (
      <main className="loading-screen">
        <div className="loading-mark">V</div>
        <p>Opening your shop workspace…</p>
      </main>
    );
  }

  if (!token || !dashboard) {
    if (showLanding) {
      return (
        <LandingPage
          onSignIn={() => openLogin("owner")}
          onDemo={() => openLogin("demo")}
        />
      );
    }
    return (
      <main className="login-page">
        <section className="login-story">
          <div className="brand-lockup">
            <div className="brand-mark">V</div>
            <span>VyaparSetu</span>
          </div>

          <div className="story-copy">
            <p className="eyebrow">SEEDS · CROP CARE · SHOP OPERATIONS</p>
            <h1>Your shop,<br />in one place.</h1>
            <p className="story-description">
              Keep customer credit, staff records, stock checks, and seasonal
              reminders connected to the work you do every day.
            </p>
          </div>

          <p className="story-footer">A simpler view of your shop operations.</p>
        </section>

        <section className="login-panel">
          <form className="login-card" onSubmit={handleLogin}>
            <div className="mobile-brand brand-lockup">
              <div className="brand-mark">V</div>
              <span>VyaparSetu</span>
            </div>

            <p className="eyebrow">{isDemoLogin ? "DEMO ACCESS" : "OWNER ACCESS"}</p>
            <h2>{isDemoLogin ? "Explore VyaparSetu" : "Welcome back"}</h2>
            <p className="form-intro">
              {isDemoLogin
                ? "Try the shop workflows with fictional records in a separate demonstration workspace."
                : "Sign in to view your shop workspace."}
            </p>

            {isDemoLogin && (
              <div className="demo-login-note" role="note">
                <strong>Demo account only</strong>
                <p>
                  {DEMO_IS_CONFIGURED
                    ? "The demo email is already filled in. Real shop records are not part of this workspace."
                    : "Demo access is not configured yet. Please return later or contact the project owner."}
                </p>
                {DEMO_IS_CONFIGURED && DEMO_PUBLIC_PASSWORD ? (
                  <button
                    type="button"
                    className="demo-fill-button"
                    disabled={busy}
                    onClick={() => setPassword(DEMO_PUBLIC_PASSWORD)}
                  >
                    Use demo password
                  </button>
                ) : DEMO_IS_CONFIGURED ? (
                  <p>Use the designated demo password provided by the project owner.</p>
                ) : null}
              </div>
            )}

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={isDemoLogin ? DEMO_OWNER_EMAIL : email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={isDemoLogin ? "Demo email" : "you@example.com"}
              readOnly={isDemoLogin}
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />

            {error && <p className="form-error" role="alert">{error}</p>}

            <button
              className="primary-button"
              type="submit"
              disabled={busy || (isDemoLogin && !DEMO_IS_CONFIGURED)}
            >
              {busy ? "Signing in…" : isDemoLogin ? "Open demo workspace" : "Sign in"}
            </button>

            <p className="login-note">
              {isDemoLogin
                ? "Try features using fictional information only."
                : "Access is limited to the shop owner."}
            </p>
            <button
              className="login-back-button"
              type="button"
              disabled={busy}
              onClick={() => openLogin(isDemoLogin ? "owner" : "demo")}
            >
              {isDemoLogin ? "Shop owner? Sign in here" : "Want to explore? Try the interactive demo"}
            </button>
            <button
              className="login-back-button"
              type="button"
              disabled={busy}
              onClick={() => { setPassword(""); setError(""); setShowLanding(true); }}
            >
              Back to VyaparSetu overview
            </button>
          </form>
        </section>
      </main>
    );
  }

  const demoWorkspace = isDemoSession(user?.email);
  const summary = dashboard.summary || {};
  const groups = dashboard.attention || {};
  const attentionItems = [
    ...(groups.high || []),
    ...(groups.medium || []),
    ...(groups.low || []),
  ];

  const metrics = [
    {
      label: "Active staff",
      value: summary.activeStaffCount ?? 0,
      note: "Currently on your team",
      onClick: () => { setQuickAction("view-active-staff"); setActivePage("staff"); },
    },
    {
      label: "Customer udhaar",
      value: <MoneyFlow amount={summary.totalCustomerOutstanding} format={formatMoney} flow="credit" label="Customer outstanding" />,
      note: "Total outstanding balance",
      onClick: () => { setQuickAction("view-customer-udhaar"); setActivePage("customers"); },
    },
    {
      label: "Receipts to verify",
      value: summary.unverifiedStockReceiptCount ?? 0,
      note: "Waiting for physical checks",
      onClick: () => { setQuickAction("view-receipts-pending"); setActivePage("stock"); },
    },
    {
      label: "Need attention",
      value: summary.totalAttentionItems ?? 0,
      note: "Across your shop activity",
      onClick: () => document.getElementById("attention-center")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    },
  ];

  return (
    <main className="workspace">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">V</div>
          <span>VyaparSetu</span>
        </div>

        {demoWorkspace && (
          <div className="demo-workspace-banner" role="status">
            <strong>Demo Mode</strong>
            <span>Fictional records only. Changes affect the shared demo workspace.</span>
          </div>
        )}

        <p className="nav-caption">WORKSPACE</p>
        <nav className="workspace-nav" aria-label="Workspace">
        <button
          className={`nav-item ${activePage === "overview" ? "nav-item-active" : "nav-item-muted"}`}
          type="button"
          onClick={() => { setQuickAction(""); setActivePage("overview"); }}
        >
          <span className="nav-icon">⌂</span>
          <span>Overview</span>
        </button>

        <button
          className={`nav-item ${activePage === "customers" ? "nav-item-active" : "nav-item-muted"}`}
          type="button"
          onClick={() => { setQuickAction(""); setActivePage("customers"); }}
        >
          <span className="nav-icon">◎</span>
          <span>Customers</span>
        </button>

        <button
          className={`nav-item ${activePage === "stock" ? "nav-item-active" : "nav-item-muted"}`}
          type="button"
          onClick={() => { setQuickAction(""); setActivePage("stock"); }}
        >
          <span className="nav-icon">▦</span>
          <span>Stock</span>
        </button>

        <button className={"nav-item " + (activePage === "staff" ? "nav-item-active" : "nav-item-muted")} type="button" onClick={() => { setQuickAction(""); setActivePage("staff"); }}><span className="nav-icon">♧</span><span>Staff</span></button>
                <button className={"nav-item " + (activePage === "records" ? "nav-item-active" : "nav-item-muted")} type="button" onClick={() => { setQuickAction(""); setActivePage("records"); }}><span className="nav-icon">▤</span><span>Records</span></button>
        </nav>
<div className="sidebar-bottom">
          <div className="avatar">{(user?.name || "O").charAt(0).toUpperCase()}</div>
          <div className="user-details">
            <strong>{user?.name || "Shop owner"}</strong>
            <span>{demoWorkspace ? "Demo account" : "Owner"}</span>
          </div>
          <button className="logout-button" onClick={handleLogout} type="button">
            Log out
          </button>
        </div>
      </aside>

      {activePage === "customers" ? (
        <Customers token={token} initialAction={quickAction} />
      ) : activePage === "stock" ? (
        <Stock token={token} initialAction={quickAction} />
      ) : activePage === "staff" ? (
        <Staff token={token} initialAction={quickAction} />
      ) : activePage === "records" ? (
        <Records token={token} initialAction={quickAction} />
      ) : (       <section className="main-content">
          <header className="topbar">
            <div>
              <p className="eyebrow">{demoWorkspace ? "DEMO OVERVIEW" : "SHOP OVERVIEW"}</p>
              <h1>{demoWorkspace ? "Explore the demo workspace" : `Good to see you, ${user?.name?.split(" ")[0] || "Owner"}`}</h1>
            </div>
            <div className="today-chip">
              <span className="status-dot" />
              {demoWorkspace ? "Demo workspace connected" : "Workspace connected"}
            </div>
          </header>

          <section className="metric-grid" aria-label="Shop summary">
            {metrics.map((metric) => (
              <button className="metric-card" key={metric.label} type="button" onClick={metric.onClick} aria-label={`${metric.label}: ${metric.note}`}>
                <p>{metric.label}</p>
                <strong>{metric.value}</strong>
                <span>{metric.note}</span>
              </button>
            ))}
          </section>

          <section className="quick-actions" aria-label="Quick actions">
            <h2>Quick actions</h2>
            <div>
              <button className="quick-action-primary" type="button" onClick={() => { setQuickAction("add-customer"); setActivePage("customers"); }}>Add customer</button><button className="quick-action-primary" type="button" onClick={() => { setQuickAction("select-customer-ledger"); setActivePage("customers"); }}>Record credit / payment</button>
              <button type="button" onClick={() => { setQuickAction("new-stock-check"); setActivePage("stock"); }}>Record stock check</button>
              <button type="button" onClick={() => { setQuickAction("attendance"); setActivePage("staff"); }}>Record attendance</button><button type="button" onClick={() => { setQuickAction("staff-transaction"); setActivePage("staff"); }}>Record staff advance / goods</button>
              <button type="button" onClick={() => { setQuickAction("new-receipt"); setActivePage("stock"); }}>Record supplier receipt</button>
            </div>
          </section>
          <section className="attention-section" id="attention-center">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR ATTENTION CENTER</p>
                <h2>What needs a look?</h2>
              </div>
              <span className="attention-count">
                {attentionItems.length} {attentionItems.length === 1 ? "item" : "items"}
              </span>
            </div>

            {attentionItems.length === 0 ? (
              <div className="empty-state">
                <div className="empty-check">✓</div>
                <h3>You’re all caught up</h3>
                <p>New reminders will show here when something needs your attention.</p>
              </div>
            ) : (
              <div className="attention-list">
                {attentionItems.map((item, index) => {
                  const content = getAttentionText(item);
                  const priority = (item.priority || "LOW").toLowerCase();

                  return (
                    <button type="button" className={`attention-card attention-card-${priority}`} key={`${item.type}-${index}`} title="Open the related workspace" onClick={() => { if (item.type === "OLD_CUSTOMER_CREDIT") { setQuickAction("select-customer-ledger"); setActivePage("customers"); } else if (item.type === "SEASON_STARTING" || item.type === "SEASON_ENDING") { const hasStock = (item.carryOverStock?.length || 0) > 0 || (item.remainingStock?.length || 0) > 0; if (hasStock && item.season?._id) { const purpose = item.type === "SEASON_STARTING" ? "CARRY_OVER" : "CURRENT_SEASON"; setQuickAction(`season-stock-review:${item.season._id}:${purpose}`); setActivePage("stock"); } else { setQuickAction("season-reminders"); setActivePage("records"); } } else if (item.type === "PENDING_STAFF_GOODS_PRICE") { setQuickAction("review-goods-pricing"); setActivePage("staff"); } else if (item.type === "STOCK_DISCREPANCY") { setQuickAction("view-receipts-discrepancy"); setActivePage("stock"); } else if (item.type === "UNVERIFIED_STOCK_RECEIPT") { setQuickAction("view-receipts-pending"); setActivePage("stock"); } else { setQuickAction("view-receipts"); setActivePage("stock"); } }}>
                      <span className={`priority-dot priority-${priority}`} />
                      <div className="attention-copy">
                        <strong>{content.title}</strong>
                        <span>{content.detail}</span>
                      </div>
                      <span className={`priority-label priority-text-${priority}`}>
                        {item.priority || "LOW"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </section>
      )}
    </main>
  );
}

export default App;







