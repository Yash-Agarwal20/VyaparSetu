import { useEffect, useState } from "react";
import StockReceipts from "./StockReceipts.jsx";
import "./Stock.css";

import { API_BASE } from "./api.js";

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        })
        : "—";

function Stock({ token, initialAction = "" }) {
    const seasonReviewParts = initialAction.startsWith("season-stock-review:") ? initialAction.split(":") : [];
    const isSeasonStockReview = seasonReviewParts.length === 3;
    const [tab, setTab] = useState(initialAction.startsWith("view-receipts") || initialAction === "new-receipt" ? "receipts" : "checks");
    const [products, setProducts] = useState([]);
    const [seasons, setSeasons] = useState([]);
    const [checks, setChecks] = useState([]);
    const [receipts, setReceipts] = useState([]);
    const [checkFilters, setCheckFilters] = useState({ category: "", productId: "", seasonId: isSeasonStockReview ? seasonReviewParts[1] : "", purpose: isSeasonStockReview ? seasonReviewParts[2] : "", linkage: "" });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [showForm, setShowForm] = useState(initialAction === "new-stock-check");
    const [editingCheckId, setEditingCheckId] = useState("");
    const [showProductForm, setShowProductForm] = useState(false);
    const [productDraft, setProductDraft] = useState({name:"",category:"SEED",brand:"",crop:"",variety:"",formulation:""});
    const [reload, setReload] = useState(0);
    const [form, setForm] = useState({
        productId: "",
        description: "",
        variety: "",
        quantity: "",
        unit: "packets",
        seasonId: "",
        stockPurpose: "CURRENT_SEASON",
        checkedAt: new Date().toISOString().slice(0, 16),
        note: "",
    });
    useEffect(() => {
        let active = true;

        const loadStock = async () => {
            setLoading(true);
            setError("");

            try {
                const headers = { Authorization: `Bearer ${token}` };
                const [productResponse, seasonResponse, checkResponse, receiptResponse] =
                    await Promise.all([
                        fetch(`${API_BASE}/products`, { headers }),
                        fetch(`${API_BASE}/seasons`, { headers }),
                        fetch(`${API_BASE}/stock-checks`, { headers }),
                        fetch(`${API_BASE}/stock-receipts`, { headers }),
                    ]);

                const [productData, seasonData, checkData, receiptData] =
                    await Promise.all([
                        productResponse.json(),
                        seasonResponse.json(),
                        checkResponse.json(),
                        receiptResponse.json(),
                    ]);

                const failed = [
                    [productResponse, productData],
                    [seasonResponse, seasonData],
                    [checkResponse, checkData],
                    [receiptResponse, receiptData],
                ].find(([response, data]) => !response.ok || !data.success);

                if (failed) {
                    throw new Error(failed[1].message || "Could not load stock data");
                }

                if (!active) return;
                setProducts(productData.products || []);
                setSeasons(seasonData.seasons || []);
                setChecks(checkData.stockChecks || []);
                setReceipts(receiptData.receipts || []);
            } catch (requestError) {
                if (active) setError(requestError.message);
            } finally {
                if (active) setLoading(false);
            }
        };

        loadStock();

        return () => {
            active = false;
        };
    }, [token, reload]);

    const visibleChecks = checks.filter((check) => {
        const productId = check.productId?._id || check.productId || "";
        const product = products.find((entry) => entry._id === productId) || check.productId;
        const matches = (!checkFilters.category || product?.category === checkFilters.category)
            && (!checkFilters.productId || productId === checkFilters.productId)
            && (!checkFilters.seasonId || (checkFilters.seasonId === "__none" ? !(check.seasonId?._id || check.seasonId) : (check.seasonId?._id || check.seasonId || "") === checkFilters.seasonId))
            && (!checkFilters.purpose || check.stockPurpose === checkFilters.purpose)
            && (!checkFilters.linkage || (checkFilters.linkage === "LINKED" ? !!productId : !productId));
        return matches;
    });

    const setField = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const chooseProduct = (event) => {
        const productId = event.target.value;
        const product = products.find((item) => item._id === productId);

        setForm((current) => ({
            ...current,
            productId,
            description: product?.name || current.description,
            variety: product?.variety || "",
            unit: current.unit || "packets",
        }));
    };

    const editStockCheck = (check) => {
        setEditingCheckId(check._id);
        setForm({productId:check.productId?._id||"",description:check.description||check.productId?.name||"",variety:check.variety||"",quantity:String(check.quantity??""),unit:check.unit||"packets",seasonId:check.seasonId?._id||"",stockPurpose:check.stockPurpose||"CURRENT_SEASON",checkedAt:check.checkedAt?new Date(check.checkedAt).toISOString().slice(0,16):"",note:check.note||""});
        setError(""); setNotice(""); setShowProductForm(false); setShowForm(true);
    };

    const addProduct = async (event) => {
        event.preventDefault(); setSaving(true); setError("");
        try {
            const response=await fetch(`${API_BASE}/products`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(productDraft)});
            const data=await response.json(); if(!response.ok||!data.success)throw new Error(data.message||"Could not create product");
            const product=data.product; setProducts(current=>[...current,product]);
            setForm(current=>({...current,productId:product._id,description:product.name,variety:product.variety||current.variety}));
            setProductDraft({name:"",category:"SEED",brand:"",crop:"",variety:"",formulation:""}); setShowProductForm(false); setNotice("Product added and linked to this stock check.");
        } catch(requestError){setError(requestError.message)} finally{setSaving(false)}
    };
    const createStockCheck = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setNotice("");

        try {
            const payload = {
                productId: form.productId || null,
                description: form.description,
                variety: form.variety,
                quantity: Number(form.quantity),
                unit: form.unit,
                seasonId: form.seasonId || null,
                stockPurpose: form.stockPurpose,
                checkedAt: form.checkedAt
                    ? new Date(form.checkedAt).toISOString()
                    : undefined,
                note: form.note,
            };

            const response = await fetch(editingCheckId ? `${API_BASE}/stock-checks/${editingCheckId}` : `${API_BASE}/stock-checks`, {
                method: editingCheckId ? "PATCH" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not save stock check");
            }

            setForm({
                productId: "",
                description: "",
                variety: "",
                quantity: "",
                unit: "packets",
                seasonId: "",
                stockPurpose: "CURRENT_SEASON",
                checkedAt: new Date().toISOString().slice(0, 16),
                note: "",
            });
            setShowForm(false);
            setEditingCheckId("");
            setNotice(editingCheckId ? "Manual stock observation updated." : "Manual stock check recorded.");
            setReload((value) => value + 1);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="stock-page">
            <header className="stock-heading">
                <div>
                    <p className="eyebrow">INVENTORY & OBSERVATIONS</p>
                    <h1>Stock</h1>
                    <p className="stock-subtitle">
                        Review supplier arrivals separately from manual stock observations.
                    </p>
                </div>

                {tab === "checks" && (
                    <button
                        className="stock-primary-button"
                        type="button"
                        onClick={() => {
                            setError("");
                            setNotice("");
                            setShowForm(true);
                        }}
                    >
                        <span aria-hidden="true">＋</span> Record stock check
                    </button>
                )}
            </header>

            <div className="stock-summary">
                <article>
                    <span>Active products</span>
                    <strong>{products.length}</strong>
                </article>
                <article>
                    <span>Manual observations</span>
                    <strong>{checks.length}</strong>
                </article>
                <article>
                    <span>Supplier receipts</span>
                    <strong>{receipts.length}</strong>
                </article>
            </div>

            <div className="stock-tabs" role="tablist" aria-label="Stock views">
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "checks"}
                    className={tab === "checks" ? "stock-tab stock-tab-active" : "stock-tab"}
                    onClick={() => setTab("checks")}
                >
                    Manual checks
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "receipts"}
                    className={
                        tab === "receipts" ? "stock-tab stock-tab-active" : "stock-tab"
                    }
                    onClick={() => setTab("receipts")}
                >
                    Supplier receipts
                </button>
            </div>

            {notice && <p className="stock-notice" role="status">{notice}</p>}
            {error && <p className="stock-error" role="alert">{error}</p>}

            <section className="stock-panel">
                {tab === "checks" ? (
                    <>
                        <div className="stock-panel-heading">
                            <div>
                                <h2>Manual stock checks</h2>
                                <p>
                                    Each entry is a dated observation; older checks remain in the
                                    history.
                                </p>
                            </div>
                        </div>

                        {checks.length > 0 && <div className="list-filters" aria-label="Filter stock checks"><label>Category<select value={checkFilters.category} onChange={e=>setCheckFilters(v=>({...v,category:e.target.value}))}><option value="">All categories</option><option value="SEED">Seeds</option><option value="PESTICIDE">Pesticides</option><option value="OTHER">Other</option></select></label><label>Product<select value={checkFilters.productId} onChange={e=>setCheckFilters(v=>({...v,productId:e.target.value}))}><option value="">All products</option>{products.map(p=><option value={p._id} key={p._id}>{p.name}</option>)}</select></label><label>Season<select value={checkFilters.seasonId} onChange={e=>setCheckFilters(v=>({...v,seasonId:e.target.value}))}><option value="">All seasons</option><option value="__none">No season</option>{seasons.map(x=><option value={x._id} key={x._id}>{x.name}</option>)}</select></label><label>Purpose<select value={checkFilters.purpose} onChange={e=>setCheckFilters(v=>({...v,purpose:e.target.value}))}><option value="">All purposes</option><option value="CURRENT_SEASON">Current season</option><option value="CARRY_OVER">Carry-over</option></select></label><label>Product link<select value={checkFilters.linkage} onChange={e=>setCheckFilters(v=>({...v,linkage:e.target.value}))}><option value="">Linked and unlinked</option><option value="LINKED">Linked</option><option value="UNLINKED">Unlinked</option></select></label></div>}
                        {loading ? (
                            <div className="stock-empty">Loading stock checks…</div>
                        ) : checks.length === 0 ? (
                            <div className="stock-empty">
                                <div className="stock-empty-mark">▦</div>
                                <h3>No stock checks yet</h3>
                                <p>Record an observation when you physically check stock.</p>
                            </div>
                        ) : visibleChecks.length === 0 ? (
                            <div className="stock-empty">No stock checks match these filters.</div>
                        ) : (
                            <div className="stock-table-wrap">
                                <table className="stock-table">
                                    <thead>
                                        <tr>
                                            <th>Product / description</th>
                                            <th>Season</th>
                                            <th>Purpose</th>
                                            <th>Quantity</th>
                                            <th>Notes</th><th>Checked</th><th></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleChecks.map((check) => (
                                            <tr key={check._id}>
                                                <td>
                                                    <strong>
                                                        {check.productId?.name || check.description}
                                                    </strong>
                                                    {check.variety && <small>{check.variety}</small>}
                                                </td>
                                                <td>{check.seasonId?.name || "—"}</td>
                                                <td>
                                                    <span
                                                        className={`stock-purpose ${check.stockPurpose === "CARRY_OVER"
                                                                ? "stock-purpose-carry"
                                                                : "stock-purpose-current"
                                                            }`}
                                                    >
                                                        {check.stockPurpose === "CARRY_OVER"
                                                            ? "Carry-over"
                                                            : "Current season"}
                                                    </span>
                                                </td>
                                                <td className="stock-quantity">
                                                    {check.quantity} {check.unit}
                                                </td>
                                                <td>{check.note||"—"}</td><td>{formatDate(check.checkedAt)}</td><td><button className="receipt-open-button" type="button" onClick={() => editStockCheck(check)}>Edit</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </>
                ) : (
                    <StockReceipts
                        token={token}
                        initialAction={initialAction}
                        onChanged={() => setReload((value) => value + 1)}
                    />
                )}
            </section>

            {showForm && (
                <div
                    className="stock-modal-backdrop"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setShowForm(false);
                    }}
                >
                    <section
                        className="stock-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="stock-form-title"
                    >
                        <div className="stock-modal-heading">
                            <div>
                                <p className="eyebrow">PHYSICAL OBSERVATION</p>
                                <h2 id="stock-form-title">{editingCheckId ? "Edit stock observation" : "Record stock check"}</h2>
                            </div>
                            <button
                                className="stock-close-button"
                                type="button"
                                onClick={() => setShowForm(false)}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={createStockCheck}>
                            <label htmlFor="stock-product">Product link</label>
                            <select
                                id="stock-product"
                                value={form.productId}
                                onChange={chooseProduct}
                            >
                                <option value="">Unlinked / product uncertain</option>
                                {products.map((product) => (
                                    <option key={product._id} value={product._id}>
                                        {product.name}
                                    </option>
                                ))}
                            </select>

                            <div className="stock-product-add-row"><span>Product missing from records?</span><button className="receipt-add-supplier" type="button" onClick={() => setShowProductForm((shown) => !shown)}>{showProductForm ? "Cancel" : "+ Add product"}</button></div>
{showProductForm && <div className="stock-inline-product-form"><strong>Add product and link it</strong><label>Product name<input required value={productDraft.name} onChange={(event)=>setProductDraft(v=>({...v,name:event.target.value}))}/></label><label>Category<select value={productDraft.category} onChange={(event)=>setProductDraft(v=>({...v,category:event.target.value}))}><option>SEED</option><option>PESTICIDE</option><option>OTHER</option></select></label><div className="stock-form-row"><div><label>Brand<input value={productDraft.brand} onChange={(event)=>setProductDraft(v=>({...v,brand:event.target.value}))}/></label></div><div><label>Crop<input value={productDraft.crop} onChange={(event)=>setProductDraft(v=>({...v,crop:event.target.value}))}/></label></div></div><div className="stock-form-row"><div><label>Variety<input value={productDraft.variety} onChange={(event)=>setProductDraft(v=>({...v,variety:event.target.value}))}/></label></div><div><label>Formulation<input value={productDraft.formulation} onChange={(event)=>setProductDraft(v=>({...v,formulation:event.target.value}))}/></label></div></div><button type="button" className="stock-primary-button" disabled={saving||!productDraft.name.trim()} onClick={addProduct}>{saving?"Saving…":"Add and select product"}</button></div>}{!form.productId && <label htmlFor="stock-description">Description for this unlinked observation</label>}{form.productId && <p className="stock-linked-product-note">Linked product: <strong>{products.find((item)=>item._id===form.productId)?.name||form.description}</strong></p>}
                            {!form.productId && <input id="stock-description" name="description" value={form.description} onChange={setField} placeholder="Describe the item so you can identify it later" required />}

                            <div className="stock-form-row">
                                <div>
                                    <label htmlFor="stock-variety">Variety</label>
                                    <input
                                        id="stock-variety"
                                        name="variety"
                                        value={form.variety}
                                        onChange={setField}
                                        placeholder="Optional"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="stock-quantity">Quantity</label>
                                    <input
                                        id="stock-quantity"
                                        name="quantity"
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={form.quantity}
                                        onChange={setField}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="stock-form-row">
                                <div>
                                    <label htmlFor="stock-unit">Unit</label>
                                    <input
                                        id="stock-unit"
                                        name="unit"
                                        value={form.unit}
                                        onChange={setField}
                                        placeholder="packets, bottles, kg…"
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="stock-purpose">Stock purpose</label>
                                    <select
                                        id="stock-purpose"
                                        name="stockPurpose"
                                        value={form.stockPurpose}
                                        onChange={setField}
                                    >
                                        <option value="CURRENT_SEASON">Current season</option>
                                        <option value="CARRY_OVER">Carry-over</option>
                                    </select>
                                </div>
                            </div>

                            <label htmlFor="stock-season">Season</label>
                            <select
                                id="stock-season"
                                name="seasonId"
                                value={form.seasonId}
                                onChange={setField}
                            >
                                <option value="">No season selected</option>
                                {seasons.map((season) => (
                                    <option key={season._id} value={season._id}>
                                        {season.name}
                                    </option>
                                ))}
                            </select>

                            <label htmlFor="stock-checked-at">Check date and time</label>
                            <input
                                id="stock-checked-at"
                                name="checkedAt"
                                type="datetime-local"
                                value={form.checkedAt}
                                onChange={setField}
                            />

                            <label htmlFor="stock-note">Note</label>
                            <textarea
                                id="stock-note"
                                name="note"
                                rows="2"
                                value={form.note}
                                onChange={setField}
                                placeholder="Optional observation"
                            />

                            {error && <p className="stock-error" role="alert">{error}</p>}

                            <div className="stock-modal-actions">
                                <button
                                    className="stock-cancel-button"
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                >
                                    Cancel
                                </button>
                                <button className="stock-primary-button" disabled={saving}>
                                    {saving ? "Saving…" : editingCheckId ? "Update observation" : "Save observation"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </section>
    );
}

export default Stock;







