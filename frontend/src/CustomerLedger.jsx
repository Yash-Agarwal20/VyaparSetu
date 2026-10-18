import { useEffect, useState } from "react";

import { API_BASE } from "./api.js";
import MoneyFlow from "./MoneyFlow.jsx";

const today = () => new Date().toISOString().slice(0, 10);

const formatMoney = (value) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        })
        : "—";

function CustomerLedger({ customer, token, onClose, onUpdated }) {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [mode, setMode] = useState("");
    const [credit, setCredit] = useState({
        date: today(),
        note: "",
        goods: [{ description: "", amount: "" }],
    });
    const [payment, setPayment] = useState({
        date: today(),
        amount: "",
        note: "",
    });

    const loadTransactions = async () => {
        setLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API_BASE}/customers/${customer._id}/transactions`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not load transaction history");
            }

            setTransactions(data.transactions || []);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadTransactions();
        // Load history when the selected customer changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customer._id, token]);

    const updateGood = (index, field, value) => {
        setCredit((current) => ({
            ...current,
            goods: current.goods.map((good, goodIndex) =>
                goodIndex === index ? { ...good, [field]: value } : good
            ),
        }));
    };

    const saveCredit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        try {
            const payload = {
                date: credit.date,
                note: credit.note,
                goods: credit.goods.map((good) => ({
                    description: good.description.trim(),
                    amount: Number(good.amount),
                })),
            };

            const response = await fetch(
                `${API_BASE}/customers/${customer._id}/credit`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                }
            );
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not record credit");
            }

            onUpdated(data.customer);
            setCredit({ date: today(), note: "", goods: [{ description: "", amount: "" }] });
            setMode("");
            setNotice("Credit recorded.");
            await loadTransactions();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const savePayment = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        const payload = {
            date: payment.date,
            amount: Number(payment.amount),
            note: payment.note,
        };

        try {
            let response = await fetch(
                `${API_BASE}/customers/${customer._id}/payment`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                }
            );
            let data = await response.json();

            if (data.requiresSurplusConfirmation) {
                const confirmed = window.confirm(data.message);

                if (!confirmed) {
                    setSaving(false);
                    return;
                }

                response = await fetch(
                    `${API_BASE}/customers/${customer._id}/payment`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({ ...payload, allowSurplus: true }),
                    }
                );
                data = await response.json();
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not record payment");
            }

            onUpdated(data.customer);
            setPayment({ date: today(), amount: "", note: "" });
            setMode("");
            setNotice("Payment recorded.");
            await loadTransactions();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const closeLedger = (event) => {
        if (event.target === event.currentTarget) onClose();
    };

    return (
        <div
            className="customer-modal-backdrop ledger-backdrop"
            role="presentation"
            onMouseDown={closeLedger}
        >
            <section
                className="customer-modal ledger-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ledger-title"
            >
                <div className="customer-modal-heading">
                    <div>
                        <p className="eyebrow">CUSTOMER LEDGER</p>
                        <h2 id="ledger-title">{customer.name}</h2>
                        <p className="ledger-contact">
                            {customer.phone || "No phone added"} ·{" "}
                            {customer.customerType === "WHOLESALE" ? "Wholesale" : "Retail"}
                        </p>
                    </div>
                    <button
                        className="customer-close-button"
                        type="button"
                        onClick={onClose}
                        aria-label="Close ledger"
                    >
                        ×
                    </button>
                </div>

                <div className="ledger-balances">
                    <div>
                        <span>Outstanding</span>
                        <strong><MoneyFlow amount={customer.outstanding} format={formatMoney} flow="credit" label="Outstanding balance" /></strong>
                    </div>
                    <div>
                        <span>Surplus</span>
                        <strong><MoneyFlow amount={customer.surplusAmount} format={formatMoney} flow="income" label="Customer surplus" /></strong>
                    </div>
                </div>

                <div className="ledger-actions">
                    <button
                        className="customer-add-button"
                        type="button"
                        onClick={() => {
                            setError("");
                            setNotice("");
                            setMode("CREDIT");
                        }}
                    >
                        <span aria-hidden="true">↑</span> Add credit
                    </button>
                    <button
                        className="ledger-payment-button"
                        type="button"
                        onClick={() => {
                            setError("");
                            setNotice("");
                            setMode("PAYMENT");
                        }}
                    >
                        <span aria-hidden="true">↓</span> Record payment
                    </button>
                </div>

                {notice && <p className="customer-notice ledger-message">{notice}</p>}
                {error && <p className="customer-error ledger-message" role="alert">{error}</p>}

                {mode === "CREDIT" && (
                    <form className="ledger-form" onSubmit={saveCredit}>
                        <h3>Record customer credit</h3>

                        <label htmlFor="credit-date">Date</label>
                        <input
                            id="credit-date"
                            type="date"
                            value={credit.date}
                            onChange={(event) =>
                                setCredit((current) => ({ ...current, date: event.target.value }))
                            }
                            required
                        />

                        <div className="ledger-goods-heading">
                            <span>Goods</span>
                            <button
                                className="ledger-text-button"
                                type="button"
                                onClick={() =>
                                    setCredit((current) => ({
                                        ...current,
                                        goods: [...current.goods, { description: "", amount: "" }],
                                    }))
                                }
                            >
                                + Add item
                            </button>
                        </div>

                        {credit.goods.map((good, index) => (
                            <div className="ledger-good-row" key={index}>
                                <input
                                    aria-label={`Good ${index + 1} description`}
                                    value={good.description}
                                    onChange={(event) =>
                                        updateGood(index, "description", event.target.value)
                                    }
                                    placeholder="Product or item"
                                    required
                                />
                                <input
                                    aria-label={`Good ${index + 1} amount`}
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={good.amount}
                                    onChange={(event) =>
                                        updateGood(index, "amount", event.target.value)
                                    }
                                    placeholder="Amount"
                                    required
                                />
                                {credit.goods.length > 1 && (
                                    <button
                                        className="ledger-remove-button"
                                        type="button"
                                        onClick={() =>
                                            setCredit((current) => ({
                                                ...current,
                                                goods: current.goods.filter(
                                                    (_, goodIndex) => goodIndex !== index
                                                ),
                                            }))
                                        }
                                        aria-label={`Remove good ${index + 1}`}
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        ))}

                        <label htmlFor="credit-note">Note</label>
                        <textarea
                            id="credit-note"
                            rows="2"
                            value={credit.note}
                            onChange={(event) =>
                                setCredit((current) => ({ ...current, note: event.target.value }))
                            }
                            placeholder="Optional"
                        />

                        <div className="customer-modal-actions">
                            <button
                                className="customer-cancel-button"
                                type="button"
                                onClick={() => setMode("")}
                            >
                                Cancel
                            </button>
                            <button className="customer-add-button" disabled={saving}>
                                {saving ? "Saving…" : "Save credit"}
                            </button>
                        </div>
                    </form>
                )}

                {mode === "PAYMENT" && (
                    <form className="ledger-form" onSubmit={savePayment}>
                        <h3>Record payment</h3>

                        <label htmlFor="payment-date">Date</label>
                        <input
                            id="payment-date"
                            type="date"
                            value={payment.date}
                            onChange={(event) =>
                                setPayment((current) => ({ ...current, date: event.target.value }))
                            }
                            required
                        />

                        <label htmlFor="payment-amount">Amount received</label>
                        <input
                            id="payment-amount"
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={payment.amount}
                            onChange={(event) =>
                                setPayment((current) => ({
                                    ...current,
                                    amount: event.target.value,
                                }))
                            }
                            placeholder="Enter amount"
                            required
                        />

                        <label htmlFor="payment-note">Note</label>
                        <textarea
                            id="payment-note"
                            rows="2"
                            value={payment.note}
                            onChange={(event) =>
                                setPayment((current) => ({ ...current, note: event.target.value }))
                            }
                            placeholder="Optional"
                        />

                        <div className="customer-modal-actions">
                            <button
                                className="customer-cancel-button"
                                type="button"
                                onClick={() => setMode("")}
                            >
                                Cancel
                            </button>
                            <button className="customer-add-button" disabled={saving}>
                                {saving ? "Saving…" : "Save payment"}
                            </button>
                        </div>
                    </form>
                )}

                <div className="ledger-history-heading">
                    <div>
                        <h3>Transaction history</h3>
                        <p>Credits and payments recorded for this customer.</p>
                    </div>
                </div>

                {loading ? (
                    <div className="ledger-history-empty">Loading history…</div>
                ) : transactions.length === 0 ? (
                    <div className="ledger-history-empty">No transactions recorded yet.</div>
                ) : (
                    <div className="ledger-history">
                        {transactions.map((transaction) => {
                            const isCredit = transaction.type === "CREDIT";
                            const creditValue = (transaction.goods || []).reduce(
                                (total, good) => total + Number(good.amount || 0),
                                0
                            );
                            const appliedPayment = Number(
                                transaction.appliedToOutstanding ?? transaction.amount ?? 0
                            );
                            const surplus = Number(transaction.surplusAmount || 0);

                            return (
                                <article
                                    className={`ledger-transaction ${isCredit ? "ledger-transaction-credit" : "ledger-transaction-payment"
                                        }`}
                                    key={transaction._id}
                                >
                                    <div className="ledger-transaction-mark">
                                        {isCredit ? "↑" : "↓"}
                                    </div>

                                    <div className="ledger-transaction-main">
                                        <span
                                            className={`ledger-kind ${isCredit ? "ledger-kind-credit" : "ledger-kind-payment"
                                                }`}
                                        >
                                            {isCredit ? "CREDIT · UDHAR" : "PAYMENT RECEIVED"}
                                        </span>

                                        <strong>
                                            {isCredit
                                                ? (transaction.goods || [])
                                                    .map((good) => good.description)
                                                    .join(", ")
                                                : transaction.note || "Payment received"}
                                        </strong>

                                        <small>{formatDate(transaction.date)}</small>
                                    </div>

                                    <div className="ledger-money">
                                        <strong
                                            className={
                                                isCredit ? "ledger-credit-amount" : "ledger-payment-amount"
                                            }
                                        >
                                            <MoneyFlow amount={isCredit ? creditValue : appliedPayment} format={formatMoney} flow={isCredit ? "credit" : "payment"} label={isCredit ? "Credit added to balance" : "Payment received"} />
                                        </strong>

                                        {isCredit && <small>Credit value</small>}

                                        {!isCredit && surplus > 0 && (
                                            <small><MoneyFlow amount={surplus} format={formatMoney} flow="income" label="Payment surplus" /> added to surplus</small>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

export default CustomerLedger;
