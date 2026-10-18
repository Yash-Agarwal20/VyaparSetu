import { useEffect, useState } from "react";
import CustomerLedger from "./CustomerLedger.jsx";
import "./Customers.css";
import MoneyFlow from "./MoneyFlow.jsx";

import { API_BASE } from "./api.js";

const formatMoney = (value) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const formatDate = (value) => {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function Customers({ token, initialAction = "" }) {
    const [customers, setCustomers] = useState([]);
    const [search, setSearch] = useState("");
    const [customerType, setCustomerType] = useState("");
    const [customerStatus, setCustomerStatus] = useState("true");
    const [balanceFilter, setBalanceFilter] = useState(initialAction === "view-customer-udhaar" ? "HAS_BALANCE" : "ALL");
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(initialAction === "select-customer-ledger" ? "Choose a customer below to open their ledger, then record credit or payment." : "");
    const [showForm, setShowForm] = useState(initialAction === "add-customer");
    const [saving, setSaving] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [reload, setReload] = useState(0);
    const [form, setForm] = useState({
        name: "",
        phone: "",
        address: "",
        customerType: "RETAIL",
        notes: "",
    });

    useEffect(() => {
        let active = true;

        const timer = setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({ isActive: customerStatus });
                if (search.trim()) params.set("search", search.trim());
                if (customerType) params.set("customerType", customerType);

                const response = await fetch(`${API_BASE}/customers?${params}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Could not load customers");
                }

                if (active) setCustomers(data.customers || []);
            } catch (requestError) {
                if (active) setError(requestError.message);
            } finally {
                if (active) setLoading(false);
            }
        }, 250);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [token, search, customerType, customerStatus, reload]);

    const filteredCustomers = customers.filter((customer) => {
        const hasBalance = Number(customer.outstanding || 0) > 0;
        return balanceFilter === "ALL" || (balanceFilter === "HAS_BALANCE" ? hasBalance : !hasBalance);
    });
    const outstandingTotal = filteredCustomers.reduce(
        (total, customer) => total + Number(customer.outstanding || 0),
        0
    );
    const customersWithBalance = filteredCustomers.filter(
        (customer) => Number(customer.outstanding || 0) > 0
    ).length;

    const updateForm = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const openNewCustomer = () => {
        setEditingCustomer(null);
        setForm({ name: "", phone: "", address: "", customerType: "RETAIL", notes: "" });
        setError("");
        setNotice("");
        setShowForm(true);
    };

    const closeCustomerForm = () => {
        setShowForm(false);
        setEditingCustomer(null);
        setForm({ name: "", phone: "", address: "", customerType: "RETAIL", notes: "" });
    };
    const createCustomer = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        try {
            const response = await fetch(editingCustomer ? `${API_BASE}/customers/${editingCustomer._id}` : `${API_BASE}/customers`, {
                method: editingCustomer ? "PATCH" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(form),
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not create customer");
            }

            setForm({
                name: "",
                phone: "",
                address: "",
                customerType: "RETAIL",
                notes: "",
            });
            setShowForm(false);
            setEditingCustomer(null);
            setNotice(editingCustomer ? "Customer details updated." : "Customer added successfully.");
            setReload((value) => value + 1);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const editCustomer = (customer) => {
        setEditingCustomer(customer);
        setForm({ name: customer.name || "", phone: customer.phone || "", address: customer.address || "", customerType: customer.customerType || "RETAIL", notes: customer.notes || "" });
        setError(""); setNotice(""); setShowForm(true);
    };
    const toggleCustomer = async (customer) => {
        setError(""); setNotice("");
        if (customer.isActive && (Number(customer.outstanding || 0) > 0 || Number(customer.surplusAmount || 0) > 0)) {
            setError("This customer still has a balance. Record the payment or resolve the surplus before deactivating them.");
            return;
        }
        setSaving(true);
        try {
            const action = customer.isActive ? "deactivate" : "activate";
            const response = await fetch(`${API_BASE}/customers/${customer._id}/${action}`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } });
            const contentType = response.headers.get("content-type") || "";
            if (!contentType.includes("application/json")) {
                throw new Error(`Customer API returned a webpage (HTTP ${response.status}) instead of JSON. Restart the demo backend on port 5001 so it loads the new customer routes.`);
            }
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || "Could not update customer status");
            setNotice(customer.isActive ? "Customer moved to inactive records." : "Customer reactivated."); setReload(v => v + 1);
        } catch (e) { setError(e.message); } finally { setSaving(false); }
    };
    return (
        <section className="customers-page">
            <header className="customers-heading">
                <div>
                    <p className="eyebrow">CUSTOMER LEDGER</p>
                    <h1>Customers</h1>
                    <p className="customers-subtitle">
                        Find customers and keep track of their outstanding balances.
                    </p>
                </div>

                <button
                    className="customer-add-button"
                    type="button"
                    onClick={openNewCustomer}
                >
                    <span aria-hidden="true">＋</span> Add customer
                </button>
            </header>

            <div className="customer-summary">
                <article className="customer-summary-card">
                    <span>Active customers</span>
                    <strong>{filteredCustomers.length}</strong>
                    <small>Matching your current filters</small>
                </article>
                <article className="customer-summary-card">
                    <span>Total outstanding</span>
                    <strong><MoneyFlow amount={outstandingTotal} format={formatMoney} flow="credit" label="Customer credit outstanding" /></strong>
                    <small>For the customers shown</small>
                </article>
                <article className="customer-summary-card">
                    <span>With a balance</span>
                    <strong>{customersWithBalance}</strong>
                    <small>Customers with udhaar due</small>
                </article>
            </div>

            <section className="customer-list-panel">
                <div className="customer-toolbar">
                    <div>
                        <h2>Customer list</h2>
                        <p>Search by name or phone number.</p>
                    </div>

                    <div className="customer-filters">
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search customers"
                            aria-label="Search customers by name or phone"
                        />
                        <select value={customerStatus} onChange={(event) => setCustomerStatus(event.target.value)} aria-label="Filter customer status"><option value="true">Active</option><option value="false">Inactive</option></select>
                        <select value={balanceFilter} onChange={(event) => setBalanceFilter(event.target.value)} aria-label="Filter customers by balance"><option value="ALL">All balances</option><option value="HAS_BALANCE">Has outstanding</option><option value="NO_BALANCE">No outstanding</option></select>
                        <select
                            value={customerType}
                            onChange={(event) => setCustomerType(event.target.value)}
                            aria-label="Filter by customer type"
                        >
                            <option value="">All types</option>
                            <option value="RETAIL">Retail</option>
                            <option value="WHOLESALE">Wholesale</option>
                        </select>
                    </div>
                </div>

                {notice && <p className="customer-notice" role="status">{notice}</p>}
                {error && <p className="customer-error" role="alert">{error}</p>}

                {loading ? (
                    <div className="customer-empty">Loading customers…</div>
                ) : filteredCustomers.length === 0 ? (
                    <div className="customer-empty">
                        <div className="customer-empty-mark">◎</div>
                        <h3>No customers found</h3>
                        <p>
                            {search
                                ? "Try another name or phone number."
                                : "No customers match these filters. Clear a filter or add a customer."}
                        </p>
                        {!search && (
                            <button
                                className="customer-add-button customer-add-secondary"
                                type="button"
                                onClick={() => setShowForm(true)}
                            >
                                Add your first customer
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="customer-table-wrap">
                        <table className="customer-table">
                            <thead>
                                <tr>
                                    <th>Customer</th>
                                    <th>Type</th>
                                    <th>Last credit</th>
                                    <th>Surplus</th>
                                    <th className="amount-column">Outstanding</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCustomers.map((customer) => (
                                    <tr
                                        key={customer._id}
                                        className="customer-row-clickable"
                                        onClick={() => {
                                            setSelectedCustomer(customer);
                                            setError("");
                                            setNotice("");
                                        }}
                                    >
                                        <td>
                                            <div className="customer-name-cell">
                                                <span className="customer-avatar">
                                                    {(customer.name || "C").charAt(0).toUpperCase()}
                                                </span>
                                                <span>
                                                    <strong>{customer.name}</strong>
                                                    <small>{customer.phone || "No phone added"}</small>
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="customer-type-pill">
                                                {customer.customerType === "WHOLESALE"
                                                    ? "Wholesale"
                                                    : "Retail"}
                                            </span>
                                        </td>
                                        <td>{formatDate(customer.lastCreditDate)}</td>
                                        <td><MoneyFlow amount={customer.surplusAmount} format={formatMoney} flow="income" label="Customer surplus paid" /></td>
                                        <td className="amount-column outstanding-value">
                                            <MoneyFlow amount={customer.outstanding} format={formatMoney} flow="credit" label="Customer outstanding" />
                                        </td>
                                        <td className="customer-actions" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => editCustomer(customer)}>Edit</button><button type="button" disabled={saving} onClick={() => toggleCustomer(customer)}>{customer.isActive ? "Deactivate" : "Reactivate"}</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {showForm && (
                <div
                    className="customer-modal-backdrop"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeCustomerForm();
                    }}
                >
                    <section
                        className="customer-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="customer-form-title"
                    >
                        <div className="customer-modal-heading">
                            <div>
                                <p className="eyebrow">CUSTOMER DETAILS</p>
                                <h2 id="customer-form-title">{editingCustomer ? "Edit customer" : "Add customer"}</h2>
                            </div>
                            <button
                                className="customer-close-button"
                                type="button"
                                onClick={closeCustomerForm}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={createCustomer}>
                            <label htmlFor="customer-name">Name</label>
                            <input
                                id="customer-name"
                                name="name"
                                value={form.name}
                                onChange={updateForm}
                                placeholder="Customer name"
                                required
                                autoFocus
                            />

                            <div className="customer-form-row">
                                <div>
                                    <label htmlFor="customer-phone">Phone</label>
                                    <input
                                        id="customer-phone"
                                        name="phone"
                                        value={form.phone}
                                        onChange={updateForm}
                                        placeholder="Optional"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="customer-type">Customer type</label>
                                    <select
                                        id="customer-type"
                                        name="customerType"
                                        value={form.customerType}
                                        onChange={updateForm}
                                    >
                                        <option value="RETAIL">Retail</option>
                                        <option value="WHOLESALE">Wholesale</option>
                                    </select>
                                </div>
                            </div>

                            <label htmlFor="customer-address">Address</label>
                            <input
                                id="customer-address"
                                name="address"
                                value={form.address}
                                onChange={updateForm}
                                placeholder="Optional"
                            />

                            <label htmlFor="customer-notes">Notes</label>
                            <textarea
                                id="customer-notes"
                                name="notes"
                                value={form.notes}
                                onChange={updateForm}
                                placeholder="Optional notes"
                                rows="3"
                            />

                            {error && <p className="customer-error" role="alert">{error}</p>}

                            <div className="customer-modal-actions">
                                <button
                                    className="customer-cancel-button"
                                    type="button"
                                    onClick={closeCustomerForm}
                                >
                                    Cancel
                                </button>
                                <button
                                    className="customer-add-button"
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving ? "Saving…" : editingCustomer ? "Save changes" : "Save customer"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            {selectedCustomer && (
                <CustomerLedger
                    customer={selectedCustomer}
                    token={token}
                    onClose={() => setSelectedCustomer(null)}
                    onUpdated={(updatedCustomer) => {
                        setSelectedCustomer(updatedCustomer);
                        setReload((value) => value + 1);
                    }}
                />
            )}
        </section>
    );
}

export default Customers;



