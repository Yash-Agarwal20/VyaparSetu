import { useEffect, useState } from "react";

import { API_BASE } from "./api.js";
import ReceiptOcrScanner from "./ReceiptOcrScanner.jsx";

const emptyReceiptItem = () => ({ productId:"", description:"", expectedQuantity:"", unit:"packets", unitPrice:"", lineTotal:"" });

const emptyDraft = () => ({
  supplierId: "",
  invoiceNumber: "",
  invoiceDate: "",
  receivedDate: new Date().toISOString().slice(0, 10),
  items: [emptyReceiptItem()],
  notes: "",
});

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const statusLabel = (status) =>
  ({
    DRAFT: "Draft",
    PENDING: "Pending verification",
    VERIFIED: "Verified",
    DISCREPANCY: "Discrepancy",
  })[status] || status;

const initialReceiptStatus = (action) => action === "view-receipts-pending" ? "PENDING" : action === "view-receipts-discrepancy" ? "DISCREPANCY" : "";

function StockReceipts({ token, onChanged, initialAction = "" }) {
  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supplierDraft, setSupplierDraft] = useState({ name: "", phone: "", address: "", notes: "", supplierCategories: [] });
  const [supplierCategoryFilter, setSupplierCategoryFilter] = useState("");
  const [receiptFilters, setReceiptFilters] = useState({ supplierId: "", status: initialReceiptStatus(initialAction), category: "", from: "", to: "" });
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showDraft, setShowDraft] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [ocrData, setOcrData] = useState({});
  const [draft, setDraft] = useState(emptyDraft);
  const [editingDraftId, setEditingDraftId] = useState("");
  const [itemInputs, setItemInputs] = useState({});
  const [resolutionInputs, setResolutionInputs] = useState({});
  const [correctionInputs, setCorrectionInputs] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = async (path, method = "GET", body) => {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "The request could not be completed");
    }

    return data;
  };

  const loadLists = async () => {
    setLoading(true);
    setError("");

    try {
      const [receiptData, supplierData, productData] = await Promise.all([
        request("/stock-receipts"),
        request("/suppliers?includeInactive=true"),
        request("/products"),
      ]);

      setReceipts(receiptData.receipts || []);
      setSuppliers(supplierData.suppliers || []);
      setProducts(productData.products || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadLists();
    // Reload when the authenticated owner changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const activeSupplierOptions = suppliers.filter((supplier) => supplier.isActive !== false || String(supplier._id) === String(draft.supplierId));
  const suggestedSuppliers = activeSupplierOptions.filter((supplier) => {
    const categories = supplier.supplierCategories || [];
    return !supplierCategoryFilter || categories.includes(supplierCategoryFilter);
  });
  const filteredReceipts = receipts.filter((receipt) => {
    const supplierId = receipt.supplierId?._id || receipt.supplierId || "";
    const receivedDate = receipt.receivedDate ? new Date(receipt.receivedDate).toISOString().slice(0, 10) : "";
    const itemCategoryMatches = !receiptFilters.category || (receipt.items || []).some((item) => {
      const productId = item.productId?._id || item.productId || "";
      const product = products.find((entry) => String(entry._id) === String(productId)) || item.productId;
      return product?.category === receiptFilters.category;
    });
    return (!receiptFilters.supplierId || String(supplierId) === receiptFilters.supplierId)
      && (!receiptFilters.status || receipt.status === receiptFilters.status)
      && (!receiptFilters.from || receivedDate >= receiptFilters.from)
      && (!receiptFilters.to || receivedDate <= receiptFilters.to)
      && itemCategoryMatches;
  });

  const openReceipt = async (receiptId) => {
    setError("");
    setNotice("");
    setWarnings([]);

    try {
      const data = await request(`/stock-receipts/${receiptId}`);
      setSelected(data.receipt);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const createSupplier = async () => {
    setSaving(true);
    setError("");
    try {
      const data = await request("/suppliers", "POST", supplierDraft);
      const supplier = data.supplier || data.data || data;
      setSuppliers((current) => [...current, supplier]);
      setDraft((current) => ({ ...current, supplierId: supplier._id }));
      setSupplierDraft({ name: "", phone: "", address: "", notes: "", supplierCategories: [] });
      setShowSupplierForm(false);
      setNotice("Supplier added and selected for this receipt.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };
  const saveDraft = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        supplierId: draft.supplierId,
        invoiceNumber: draft.invoiceNumber,
        invoiceDate: draft.invoiceDate || null,
        receivedDate: draft.receivedDate,
        notes: draft.notes,
        extractedText: ocrText,
        ocrData,
        invoiceImage: null,
        items: draft.items.map((item) => {
          const product = products.find((entry) => entry._id === item.productId);
          return {
            productId: item.productId || null,
            description: item.description || product?.name || "",
            brand: product?.brand || "",
            crop: product?.crop || "",
            variety: product?.variety || "",
            formulation: product?.formulation || "",
            expectedQuantity: item.expectedQuantity === "" ? null : Number(item.expectedQuantity),
            unit: item.unit,
            unitPrice: item.unitPrice === "" ? null : Number(item.unitPrice),
            lineTotal: item.lineTotal === "" ? null : Number(item.lineTotal),
          };
        }),
      };
      const receiptData = editingDraftId
        ? await request(`/stock-receipts/${editingDraftId}`, "PUT", payload)
        : await request("/stock-receipts", "POST", payload);
      setShowDraft(false);
      setDraft(emptyDraft());
      setOcrText("");
      setOcrData({});
      setEditingDraftId("");
      setSelected(receiptData.receipt);
      setNotice("Draft saved. Review it, then finalize when ready.");
      await loadLists();
      onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const receiptReadyToFinalize = !!selected?.supplierId && !!selected?.receivedDate && !!selected?.items?.length && selected.items.every((item) =>
    item.description?.trim() &&
    item.expectedQuantity !== null && item.expectedQuantity !== undefined &&
    Number.isFinite(Number(item.expectedQuantity)) && Number(item.expectedQuantity) >= 0 &&
    item.unit?.trim()
  );

  const finalizeReceipt = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    setNotice("");
    setWarnings([]);

    try {
      const data = await request(
        `/stock-receipts/${selected._id}/finalize`,
        "POST",
        {}
      );

      setSelected(data.receipt);
      setWarnings(data.duplicateWarnings || []);
      setNotice("Receipt finalized and is ready for physical verification.");
      await loadLists();
      onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const verifyItem = async (item) => {
    const values = itemInputs[item._id] || {};
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const data = await request(
        `/stock-receipts/${selected._id}/items/${item._id}/verify`,
        "PATCH",
        {
          ...(item.expectedQuantity === null || item.expectedQuantity === undefined
            ? { expectedQuantity: Number(values.expectedQuantity) }
            : {}),
          receivedQuantity: Number(values.receivedQuantity),
          unit: values.unit || item.unit,
          verificationNote: values.note || "",
        }
      );

      setSelected(data.receipt);
      setNotice(data.message);
      await loadLists();
      onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const resolveItem = async (item) => {
    const values = resolutionInputs[item._id] || {};
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const data = await request(
        `/stock-receipts/${selected._id}/items/${item._id}/resolve`,
        "PATCH",
        {
          resolutionNote: values.note || "",
          receivedQuantity: Number(values.receivedQuantity),
        }
      );

      setSelected(data.receipt);
      setNotice("Resolution recorded. Verify the item again to complete review.");
      await loadLists();
      onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const reopenItem = async (item) => {
    const values = correctionInputs[item._id] || {};
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = { correctionNote: values.note || "" };

      if (values.receivedQuantity !== "") {
        payload.receivedQuantity = Number(values.receivedQuantity);
      }

      const data = await request(
        `/stock-receipts/${selected._id}/items/${item._id}/reopen`,
        "PATCH",
        payload
      );

      setSelected(data.receipt);
      setNotice("Item reopened for review.");
      await loadLists();
      onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const updateDraftItem = (index, field, value) => setDraft((current) => ({
    ...current,
    items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item),
  }));

  const chooseDraftProduct = (index, productId) => {
    const product = products.find((item) => item._id === productId);
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index
        ? { ...item, productId, description: product?.name || item.description }
        : item),
    }));
  };

  const beginEditDraft = async (receiptId) => {
    try {
      const { receipt } = await request(`/stock-receipts/${receiptId}`);
      setEditingDraftId(receipt._id);
      setDraft({
        supplierId: receipt.supplierId?._id || receipt.supplierId || "",
        invoiceNumber: receipt.invoiceNumber || "",
        invoiceDate: receipt.invoiceDate ? new Date(receipt.invoiceDate).toISOString().slice(0, 10) : "",
        receivedDate: receipt.receivedDate ? new Date(receipt.receivedDate).toISOString().slice(0, 10) : "",
        notes: receipt.notes || "",
        extractedText: receipt.extractedText || "",
        ocrData: receipt.ocrData || {},
        items: (receipt.items || []).map((item) => ({
          productId: item.productId?._id || item.productId || "",
          description: item.description || "",
          expectedQuantity: item.expectedQuantity ?? "",
          unit: item.unit || "packets",
          unitPrice: item.unitPrice ?? "",
          lineTotal: item.lineTotal ?? "",
        })).length ? (receipt.items || []).map((item) => ({
          productId: item.productId?._id || item.productId || "",
          description: item.description || "",
          expectedQuantity: item.expectedQuantity ?? "",
          unit: item.unit || "packets",
          unitPrice: item.unitPrice ?? "",
          lineTotal: item.lineTotal ?? "",
        })) : [emptyReceiptItem()],
      });
      setSelected(null);
      setShowDraft(true);
      setError("");
    } catch (requestError) { setError(requestError.message); }
  };
  return (
    <div className="receipt-workflow">
      <div className="receipt-workflow-heading">
        <div>
          <h2>Supplier receipts</h2>
          <p>
            Invoice quantities remain unchanged; physical counts are recorded
            during verification.
          </p>
        </div>
        <button
          className="stock-primary-button"
          type="button"
          onClick={() => {
            setDraft(emptyDraft());
            setOcrText("");
            setOcrData({});
            setEditingDraftId("");
            setError("");
            setNotice("");
            setShowDraft(true);
          }}
        >
          ＋ New receipt
        </button>
      </div>

      {notice && <p className="stock-notice" role="status">{notice}</p>}
      {error && <p className="stock-error" role="alert">{error}</p>}

      {loading ? (
        <div className="stock-empty">Loading receipts…</div>
      ) : receipts.length === 0 ? (
        <div className="stock-empty">
          <div className="stock-empty-mark">↙</div>
          <h3>No supplier receipts yet</h3>
          <p>Create a draft to record a supplier invoice.</p>
        </div>
      ) : (
        <>
        <div className="list-filters receipt-list-filters">
          <label>Supplier<select value={receiptFilters.supplierId} onChange={(event) => setReceiptFilters((value) => ({ ...value, supplierId: event.target.value }))}><option value="">All suppliers</option>{suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}{supplier.isActive === false ? " (inactive)" : ""}</option>)}</select></label>
          <label>Status<select value={receiptFilters.status} onChange={(event) => setReceiptFilters((value) => ({ ...value, status: event.target.value }))}><option value="">All statuses</option><option value="DRAFT">Draft</option><option value="PENDING">Pending verification</option><option value="VERIFIED">Verified</option><option value="DISCREPANCY">Discrepancy</option></select></label>
          <label>Product category<select value={receiptFilters.category} onChange={(event) => setReceiptFilters((value) => ({ ...value, category: event.target.value }))}><option value="">All categories</option><option value="SEED">Seeds</option><option value="PESTICIDE">Pesticides</option><option value="OTHER">Other</option></select></label>
          <label>Received from<input type="date" value={receiptFilters.from} onChange={(event) => setReceiptFilters((value) => ({ ...value, from: event.target.value }))}/></label>
          <label>Received to<input type="date" value={receiptFilters.to} onChange={(event) => setReceiptFilters((value) => ({ ...value, to: event.target.value }))}/></label>
        </div>
        {filteredReceipts.length === 0 ? <div className="stock-empty">No receipts match these filters.</div> : <div className="stock-table-wrap">
          <table className="stock-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Supplier</th>
                <th>Items</th>
                <th>Status</th>
                <th>Received</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredReceipts.map((receipt) => (
                <tr key={receipt._id}>
                  <td>
                    <strong>{receipt.invoiceNumber || "No invoice number"}</strong>
                  </td>
                  <td>{receipt.supplierId?.name || "—"}</td>
                  <td>{receipt.items?.length || 0}</td>
                  <td>
                    <span
                      className={`receipt-status receipt-status-${(
                        receipt.status || "DRAFT"
                      ).toLowerCase()}`}
                    >
                      {statusLabel(receipt.status)}
                    </span>
                  </td>
                  <td>{formatDate(receipt.receivedDate)}</td>
                  <td className="receipt-open-cell">
                    {receipt.status === "DRAFT" && <button className="receipt-open-button" type="button" onClick={() => beginEditDraft(receipt._id)}>Edit draft</button>}
                    <button className="receipt-open-button" type="button" onClick={() => openReceipt(receipt._id)}>Open</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
        </>
      )}

      {showDraft && (
        <div
          className="stock-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowDraft(false);
          }}
        >
          <section className="stock-modal" role="dialog" aria-modal="true">
            <div className="stock-modal-heading">
              <div>
                <p className="eyebrow">SUPPLIER INVOICE</p>
                <h2>{editingDraftId ? "Edit receipt draft" : "New receipt draft"}</h2>
              </div>
              <button
                className="stock-close-button"
                type="button"
                onClick={() => setShowDraft(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveDraft}>
              <ReceiptOcrScanner suppliers={suppliers} products={products} initialText={ocrText} onApply={({text,suggestions})=>{
                setOcrText(text); setOcrData(suggestions);
                setDraft(current=>({...current,invoiceNumber:suggestions.invoiceNumber||current.invoiceNumber,invoiceDate:suggestions.invoiceDate||current.invoiceDate,supplierId:suggestions.supplierId||current.supplierId,items:suggestions.itemLines.length?suggestions.itemLines.map(item=>({...emptyReceiptItem(),description:item.description,productId:item.productId})):current.items}));
                setNotice("OCR suggestions added to the draft. Check every field before saving.");
              }}/>
              <label htmlFor="receipt-supplier">Supplier</label>
              <div className="receipt-supplier-picker">
                <select aria-label="Filter supplier suggestions by category" value={supplierCategoryFilter} onChange={(event) => setSupplierCategoryFilter(event.target.value)}><option value="">All supplier categories</option><option value="SEED">Seeds</option><option value="CROP_CARE">Pesticides & fertilizers</option></select>
                <select id="receipt-supplier" value={draft.supplierId} onChange={(event) => setDraft((current) => ({ ...current, supplierId: event.target.value }))} required>
                  <option value="">Select supplier</option>
                  {suggestedSuppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}{(supplier.supplierCategories||[]).length ? ` · ${(supplier.supplierCategories||[]).map((category) => category === "SEED" ? "Seeds" : "Pesticides & fertilizers").join(", ")}` : " · Unclassified"}{supplier.isActive === false ? " (inactive)" : ""}</option>)}
                </select>
                <button className="receipt-add-supplier" type="button" onClick={() => setShowSupplierForm((open) => !open)}>{showSupplierForm ? "Cancel" : "+ Add supplier"}</button>
              </div>
              {showSupplierForm && (
                <div className="receipt-new-supplier">
                  <label htmlFor="new-supplier-name">Supplier name</label>
                  <input id="new-supplier-name" value={supplierDraft.name} onChange={(event) => setSupplierDraft((current) => ({ ...current, name: event.target.value }))} required />
                  <fieldset className="supplier-category-options"><legend>Supplier categories (optional)</legend>{[["SEED","Seeds"],["CROP_CARE","Pesticides & fertilizers"]].map(([value,label])=><label key={value}><input type="checkbox" checked={(supplierDraft.supplierCategories||[]).includes(value)} onChange={(event)=>setSupplierDraft((current)=>({...current,supplierCategories:event.target.checked?[...(current.supplierCategories||[]),value]:(current.supplierCategories||[]).filter((category)=>category!==value)}))}/>{label}</label>)}<small>Leave both unchecked for an unclassified or other supplier.</small></fieldset>
                  <div className="stock-form-row">
                    <div><label htmlFor="new-supplier-phone">Phone (optional)</label><input id="new-supplier-phone" value={supplierDraft.phone} onChange={(event) => setSupplierDraft((current) => ({ ...current, phone: event.target.value }))} /></div>
                    <div><label htmlFor="new-supplier-address">Address (optional)</label><input id="new-supplier-address" value={supplierDraft.address} onChange={(event) => setSupplierDraft((current) => ({ ...current, address: event.target.value }))} /></div>
                  </div>
                  <button className="receipt-add-supplier" type="button" disabled={saving || !supplierDraft.name.trim()} onClick={createSupplier}>{saving ? "Adding…" : "Save supplier"}</button>
                </div>
              )}

              <div className="stock-form-row">
                <div>
                  <label htmlFor="receipt-invoice">Invoice number</label>
                  <input
                    id="receipt-invoice"
                    value={draft.invoiceNumber}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        invoiceNumber: event.target.value,
                      }))
                    }
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label htmlFor="receipt-invoice-date">Invoice date</label>
                  <input id="receipt-invoice-date" type="date" value={draft.invoiceDate} onChange={(event) => setDraft((current) => ({ ...current, invoiceDate: event.target.value }))} />
                </div>
                <div>
                  <label htmlFor="receipt-date">Received date</label>
                  <input
                    id="receipt-date"
                    type="date"
                    value={draft.receivedDate}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        receivedDate: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="receipt-items-editor-heading"><strong>Invoice items</strong><button type="button" className="receipt-add-supplier" onClick={() => setDraft((current) => ({ ...current, items: [...current.items, emptyReceiptItem()] }))}>+ Add item</button></div>
              {draft.items.map((item, index) => (
                <fieldset className="receipt-draft-item" key={index}>
                  <legend>Item {index + 1}</legend>
                  <label>Product link<select value={item.productId} onChange={(event) => chooseDraftProduct(index, event.target.value)}><option value="">Unlinked / uncertain product</option>{products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}</select></label>
                  <label>Invoice item description<input value={item.description} onChange={(event) => updateDraftItem(index, "description", event.target.value)} placeholder="Description from invoice" required /></label>
                  <div className="stock-form-row">
                    <div><label>Invoice quantity<input type="number" min="0" step="any" value={item.expectedQuantity} onChange={(event) => updateDraftItem(index, "expectedQuantity", event.target.value)} placeholder="Required before finalizing" /></label></div>
                    <div><label>Unit<input value={item.unit} onChange={(event) => updateDraftItem(index, "unit", event.target.value)} required /></label></div>
                  </div>
                  <div className="stock-form-row">
                    <div><label>Unit price<input type="number" min="0" step="any" value={item.unitPrice} onChange={(event) => updateDraftItem(index, "unitPrice", event.target.value)} placeholder="Optional" /></label></div>
                    <div><label>Line total<input type="number" min="0" step="any" value={item.lineTotal} onChange={(event) => updateDraftItem(index, "lineTotal", event.target.value)} placeholder="Optional" /></label></div>
                  </div>
                  {draft.items.length > 1 && <button type="button" className="receipt-remove-item" onClick={() => setDraft((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))}>Remove item</button>}
                </fieldset>
              ))}
              <label htmlFor="receipt-notes">Notes</label>
              <textarea
                id="receipt-notes"
                rows="2"
                value={draft.notes}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Optional"
              />

              {error && <p className="stock-error" role="alert">{error}</p>}

              <div className="stock-modal-actions">
                <button
                  className="stock-cancel-button"
                  type="button"
                  onClick={() => setShowDraft(false)}
                >
                  Cancel
                </button>
                <button className="stock-primary-button" disabled={saving}>
                  {saving ? "Saving…" : editingDraftId ? "Update draft" : "Save draft"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selected && (
        <div
          className="stock-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            className="stock-modal receipt-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-detail-title"
          >
            <div className="stock-modal-heading">
              <div>
                <p className="eyebrow">SUPPLIER RECEIPT</p>
                <h2 id="receipt-detail-title">
                  {selected.invoiceNumber || "Receipt without invoice number"}
                </h2>
                <p className="receipt-detail-subtitle">
                  {selected.supplierId?.name ||
                    suppliers.find((item) => item._id === selected.supplierId)
                      ?.name ||
                    "Supplier"}{" "}
                  · Received {formatDate(selected.receivedDate)}
                </p>
              </div>
              <button
                className="stock-close-button"
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close receipt"
              >
                ×
              </button>
            </div>

            <div className="receipt-detail-status">
              <span
                className={`receipt-status receipt-status-${(
                  selected.status || "DRAFT"
                ).toLowerCase()}`}
              >
                {statusLabel(selected.status)}
              </span>
              {selected.status === "DRAFT" && (
                <button
                  className="stock-primary-button"
                  type="button"
                  onClick={finalizeReceipt}
                  disabled={saving || !receiptReadyToFinalize}
                >
                  {saving ? "Finalizing…" : "Finalize receipt"}
                </button>
              )}
              {selected.status === "DRAFT" && (
                <button className="receipt-open-button" type="button" onClick={() => beginEditDraft(selected._id)} disabled={saving}>
                  Edit draft
                </button>
              )}
            </div>
            {selected.status === "DRAFT" && !receiptReadyToFinalize && (
              <p className="receipt-validation-hint" role="status">
                To finalize, each item needs a description, invoice quantity, and unit. You can save this as a draft and fill in missing details later.
              </p>
            )}

            {warnings.map((warning) => (
              <div className="receipt-warning" key={warning.type}>
                <strong>Possible duplicate invoice</strong>
                <p>{warning.message}</p>
              </div>
            ))}

            {error && <p className="stock-error" role="alert">{error}</p>}
            {notice && <p className="stock-notice" role="status">{notice}</p>}

            <div className="receipt-items">
              {(selected.items || []).map((item) => {
                const linkedProduct =
                  item.productId?.name ||
                  products.find((product) => product._id === item.productId)
                    ?.name;
                const itemState = itemInputs[item._id] || {};
                const resolutionState = resolutionInputs[item._id] || {};
                const correctionState = correctionInputs[item._id] || {};

                return (
                  <article className="receipt-item-card" key={item._id}>
                    <div className="receipt-item-heading">
                      <div>
                        <strong>{item.description || linkedProduct || "Item"}</strong>
                        {linkedProduct && item.description !== linkedProduct && (
                          <small>Product: {linkedProduct}</small>
                        )}
                      </div>
                      <span
                        className={`receipt-item-status receipt-item-${(
                          item.verificationStatus || "PENDING"
                        ).toLowerCase()}`}
                      >
                        {item.verificationStatus || "PENDING"}
                      </span>
                    </div>

                    <div className="receipt-quantity-row">
                      <span>
                        Invoice expected:{" "}
                        <strong>
                          {item.expectedQuantity ?? "Not entered"} {item.unit}
                        </strong>
                      </span>
                      <span>
                        Physically received:{" "}
                        <strong>
                          {item.receivedQuantity ?? "Not checked"} {item.unit}
                        </strong>
                      </span>
                    </div>

                    {item.verificationNote && (
                      <pre className="receipt-history">{item.verificationNote}</pre>
                    )}

                    {["PENDING", "DISCREPANCY"].includes(selected.status) &&
                      item.verificationStatus === "PENDING" &&
                      (item.expectedQuantity === null || item.expectedQuantity === undefined) && (
                        <p className="receipt-missing-expected" role="status">
                          Invoice quantity is missing. Enter it from the supplier invoice below before verifying the physical count.
                        </p>
                    )}

                    {["PENDING", "DISCREPANCY"].includes(selected.status) &&
                      item.verificationStatus === "PENDING" && (
                        <div className="receipt-action-form">
                          {(item.expectedQuantity === null || item.expectedQuantity === undefined) && (
                            <>
                              <label htmlFor={`expected-${item._id}`}>Invoice quantity</label>
                              <input
                                id={`expected-${item._id}`}
                                type="number"
                                min="0"
                                step="any"
                                value={itemState.expectedQuantity ?? ""}
                                onChange={(event) => setItemInputs((current) => ({
                                  ...current,
                                  [item._id]: { ...current[item._id], expectedQuantity: event.target.value },
                                }))}
                                placeholder="Quantity shown on supplier invoice"
                                required
                              />
                              <label htmlFor={`expected-unit-${item._id}`}>Invoice unit</label>
                              <input
                                id={`expected-unit-${item._id}`}
                                value={itemState.unit ?? item.unit ?? ""}
                                onChange={(event) => setItemInputs((current) => ({
                                  ...current,
                                  [item._id]: { ...current[item._id], unit: event.target.value },
                                }))}
                                placeholder="e.g. packets, kg, L"
                                required
                              />
                            </>
                          )}
                          <label htmlFor={`received-${item._id}`}>
                            Enter physical count
                          </label>
                          <div className="receipt-inline-row">
                            <input
                              id={`received-${item._id}`}
                              type="number"
                              min="0"
                              step="any"
                              value={itemState.receivedQuantity ?? ""}
                              onChange={(event) =>
                                setItemInputs((current) => ({
                                  ...current,
                                  [item._id]: {
                                    ...current[item._id],
                                    receivedQuantity: event.target.value,
                                  },
                                }))
                              }
                              placeholder="Counted quantity"
                            />
                            <button
                              className="stock-primary-button"
                              type="button"
                              disabled={saving || itemState.receivedQuantity === undefined || itemState.receivedQuantity === "" || ((item.expectedQuantity === null || item.expectedQuantity === undefined) && (itemState.expectedQuantity === undefined || itemState.expectedQuantity === "" || !(itemState.unit ?? item.unit ?? "").trim()))}
                              onClick={() => verifyItem(item)}
                            >
                              {item.expectedQuantity === null || item.expectedQuantity === undefined ? "Save quantity & verify" : "Verify item"}
                            </button>
                          </div>
                          <label htmlFor={`verify-note-${item._id}`}>
                            Verification note
                          </label>
                          <input
                            id={`verify-note-${item._id}`}
                            value={itemState.note || ""}
                            onChange={(event) =>
                              setItemInputs((current) => ({
                                ...current,
                                [item._id]: {
                                  ...current[item._id],
                                  note: event.target.value,
                                },
                              }))
                            }
                            placeholder="Optional"
                          />
                        </div>
                      )}

                    {selected.status === "DISCREPANCY" &&
                      item.verificationStatus === "DISCREPANCY" && (
                        <div className="receipt-action-form">
                          <label htmlFor={`resolution-count-${item._id}`}>
                            Rechecked physical count
                          </label>
                          <input
                            id={`resolution-count-${item._id}`}
                            type="number"
                            min="0"
                            step="any"
                            value={resolutionState.receivedQuantity ?? ""}
                            onChange={(event) =>
                              setResolutionInputs((current) => ({
                                ...current,
                                [item._id]: {
                                  ...current[item._id],
                                  receivedQuantity: event.target.value,
                                },
                              }))
                            }
                            placeholder="Enter the latest count"
                          />
                          <label htmlFor={`resolution-note-${item._id}`}>
                            Resolution note
                          </label>
                          <input
                            id={`resolution-note-${item._id}`}
                            value={resolutionState.note || ""}
                            onChange={(event) =>
                              setResolutionInputs((current) => ({
                                ...current,
                                [item._id]: {
                                  ...current[item._id],
                                  note: event.target.value,
                                },
                              }))
                            }
                            placeholder="Describe what was checked or corrected"
                          />
                          <button
                            className="stock-primary-button"
                            type="button"
                            disabled={
                              saving ||
                              resolutionState.receivedQuantity === "" ||
                              !resolutionState.note?.trim()
                            }
                            onClick={() => resolveItem(item)}
                          >
                            Record resolution
                          </button>
                        </div>
                      )}

                    {selected.status === "VERIFIED" &&
                      item.verificationStatus === "VERIFIED" && (
                        <div className="receipt-action-form">
                          <label htmlFor={`correction-note-${item._id}`}>
                            Reopen note
                          </label>
                          <div className="receipt-inline-row">
                            <input
                              id={`correction-note-${item._id}`}
                              value={correctionState.note || ""}
                              onChange={(event) =>
                                setCorrectionInputs((current) => ({
                                  ...current,
                                  [item._id]: {
                                    ...current[item._id],
                                    note: event.target.value,
                                  },
                                }))
                              }
                              placeholder="Why does this item need review?"
                            />
                            <button
                              className="receipt-reopen-button"
                              type="button"
                              disabled={saving || !correctionState.note?.trim()}
                              onClick={() => reopenItem(item)}
                            >
                              Reopen
                            </button>
                          </div>
                        </div>
                      )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default StockReceipts;






