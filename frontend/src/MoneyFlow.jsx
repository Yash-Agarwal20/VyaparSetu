const FLOW_STYLES = {
  credit: { symbol: "\u2191", sign: "+", label: "Credit" },
  payment: { symbol: "\u2193", sign: "\u2212", label: "Payment" },
  debit: { symbol: "\u2193", sign: "\u2212", label: "Deduction" },
  income: { symbol: "\u2191", sign: "+", label: "Money received" },
  neutral: { symbol: "", sign: "", label: "Amount" },
};

export default function MoneyFlow({ amount, format, flow = "neutral", label, className = "" }) {
  const numericAmount = Number(amount || 0);
  const direction = flow === "auto" ? (numericAmount < 0 ? "debit" : "income") : flow;
  const style = FLOW_STYLES[direction] || FLOW_STYLES.neutral;
  const formattedAmount = format(Math.abs(numericAmount));

  return (
    <span className={`money-flow money-flow--${direction} ${className}`.trim()}>
      {style.symbol && <span className="money-flow__symbol" aria-hidden="true">{style.symbol}</span>}
      <span className="money-flow__value">{style.sign}{formattedAmount}</span>
      <span className="visually-hidden">{label || style.label}: </span>
    </span>
  );
}
