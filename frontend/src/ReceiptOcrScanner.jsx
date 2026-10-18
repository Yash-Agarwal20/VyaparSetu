import { useEffect, useState } from "react";
import { createWorker } from "tesseract.js";

const getInvoiceDate = (text) => {
  const m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b|\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/);
  if (!m) return "";
  let y=Number(m[1]||m[6]);
  const mo=Number(m[2]||m[5]), d=Number(m[3]||m[4]);
  if(y<100)y+=y>=70?1900:2000;
  if(mo<1||mo>12||d<1||d>31)return "";
  return String(y)+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0");
};
const getInvoiceNumber = (text) => {
  const value=text.match(/\b(?:invoice|inv|bill)\s*(?:number|no\.?|#)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{2,})/i)?.[1]||"";
  return /^date$/i.test(value)?"":value;
};
const getItemLines = (text, products) => {
  const ignored=/\b(invoice|bill\s*no|date|gstin|gst\s*in|tax|subtotal|sub\s*total|grand\s*total|total\s*amount|round\s*off|bank|phone|mobile|address|dispatch|terms|page)\b/i;
  return [...new Set(text.split(/\r?\n/).map(x=>x.trim()).filter(line=>line.length>=4&&/[a-zA-Z]/.test(line)&&!ignored.test(line)&&(/[0-9]/.test(line)||products.some(p=>p.name&&line.toLowerCase().includes(p.name.toLowerCase())))))].slice(0,20).map(line=>({description:line,productId:products.find(p=>p.name&&line.toLowerCase().includes(p.name.toLowerCase()))?._id||""}));
};
export default function ReceiptOcrScanner({suppliers,products,initialText="",onApply}) {
  const [file,setFile]=useState(null),[preview,setPreview]=useState(""),[text,setText]=useState(initialText),[suggestions,setSuggestions]=useState(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[error,setError]=useState("");
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
  const choose=e=>{const f=e.target.files?.[0]||null;setFile(f);setPreview(f?URL.createObjectURL(f):"");setSuggestions(null);setError("")};
  const scan=async()=>{if(!file)return;setBusy(true);setError("");let worker;try{worker=await createWorker("eng",1,{logger:m=>{if(m.status==="recognizing text")setProgress("Reading invoice… "+Math.round((m.progress||0)*100)+"%");else if(m.status)setProgress(m.status)}});const {data}=await worker.recognize(file);const raw=(data.text||"").trim();setText(raw);const low=raw.toLowerCase();const supplier=suppliers.find(s=>s.name&&low.includes(s.name.toLowerCase()));setSuggestions({invoiceNumber:getInvoiceNumber(raw),invoiceDate:getInvoiceDate(raw),supplierId:supplier?._id||"",itemLines:getItemLines(raw,products),confidence:Math.round(data.confidence||0),engine:"Tesseract.js",language:"eng",recognizedAt:new Date().toISOString()});setProgress(raw?"Scan complete. Review suggestions before applying.":"No readable text found.")}catch(e){setError(e.message||"Could not read this image. Try a clear, well-lit photo.");setProgress("")}finally{if(worker)await worker.terminate();setBusy(false)}};
  return <section className="receipt-ocr-panel" aria-label="Invoice OCR"><div className="receipt-ocr-heading"><div><strong>Scan invoice for entry suggestions</strong><small>Runs in this browser. The image is not uploaded or saved.</small></div><label className="receipt-ocr-file-button" htmlFor="receipt-ocr-file">Choose / take photo</label><input id="receipt-ocr-file" className="receipt-ocr-file-input" type="file" accept="image/*" capture="environment" onChange={choose}/></div>{preview&&<img className="receipt-ocr-preview" src={preview} alt="Temporary receipt image preview"/>}{file&&<div className="receipt-ocr-actions"><span>{file.name}</span><button className="receipt-add-supplier" type="button" disabled={busy} onClick={scan}>{busy?"Scanning…":"Scan receipt"}</button></div>}{progress&&<p className="receipt-ocr-progress" role="status">{progress}</p>}{error&&<p className="stock-error" role="alert">{error}</p>}{text&&<details className="receipt-ocr-text" open><summary>Extracted text — review or correct it</summary><textarea rows="6" value={text} onChange={e=>setText(e.target.value)}/></details>}{suggestions&&<div className="receipt-ocr-suggestions"><strong>Image suggestions · confidence {suggestions.confidence}%</strong><span>Invoice number: {suggestions.invoiceNumber||"Not detected"}</span><span>Invoice date: {suggestions.invoiceDate||"Not detected"}</span><span>Supplier: {suggestions.supplierId?(suppliers.find(s=>s._id===suggestions.supplierId)?.name||"Matched"):"Not matched — choose manually"}</span><span>{suggestions.itemLines.length} possible item line(s); quantities and prices need review.</span><button className="receipt-add-supplier" type="button" onClick={()=>onApply({text,suggestions})}>Apply suggestions to draft</button></div>}</section>;
}
