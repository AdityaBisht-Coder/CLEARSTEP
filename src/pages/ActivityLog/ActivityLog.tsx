import { useMemo, useState } from "react";
import { Activity, CheckCircle2, Clock3, FileText, RefreshCw, ShieldAlert, XCircle, Trash2 } from "lucide-react";
import type { TransferLogEntry, TransferStatus } from "../../types";
import "./ActivityLog.css";

const STATUS_LABELS: Record<TransferStatus, string> = {
  pending: "Awaiting response",
  accepted: "Accepted",
  declined: "Declined",
  failed: "Failed",
  timed_out: "Timed out",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function StatusIcon({ status }: { status: TransferStatus }) {
  if (status === "accepted") return <CheckCircle2 size={17} />;
  if (status === "declined" || status === "failed" || status === "timed_out") return <XCircle size={17} />;
  return <Clock3 size={17} />;
}

export default function ActivityLog({ entries, onClear }: { entries: TransferLogEntry[]; onClear: () => void }) {
  const [filter, setFilter] = useState<"all" | "accepted" | "declined" | "pending" | "issues">("all");
  const counts = useMemo(() => ({
    accepted: entries.filter((item) => item.status === "accepted").length,
    declined: entries.filter((item) => item.status === "declined").length,
    pending: entries.filter((item) => item.status === "pending").length,
    issues: entries.filter((item) => item.status === "failed" || item.status === "timed_out").length,
  }), [entries]);
  const visible = entries.filter((item) => {
    if (filter === "issues") return item.status === "failed" || item.status === "timed_out";
    return filter === "all" || item.status === filter;
  });

  function clearHistory() {
    if (window.confirm("Clear all locally stored transfer activity? This cannot be undone.")) onClear();
  }

  return <div className="page-content secondary-page activity-page">
    <div className="eyebrow"><Activity size={14}/> TRANSFER MONITORING</div>
    <div className="document-heading activity-heading"><div><h1>Transfer Activity</h1><p className="subtitle">A local audit trail of memory transfers between CLEARSTEP and Lumi.</p></div><button className="secondary-button" onClick={clearHistory} disabled={!entries.length}><Trash2 size={15}/> Clear history</button></div>
    <div className="activity-stats">
      <div><span>Total transfers</span><strong>{entries.length}</strong><small>Stored on this browser</small></div>
      <div><span>Accepted</span><strong className="activity-green">{counts.accepted}</strong><small>Completed by Lumi</small></div>
      <div><span>Declined</span><strong>{counts.declined}</strong><small>Rejected by Lumi</small></div>
      <div><span>Needs attention</span><strong>{counts.pending + counts.issues}</strong><small>Pending or unsuccessful</small></div>
    </div>
    <section className="activity-list-card">
      <div className="activity-list-heading"><div><h2>Transfer records</h2><p>Newest activity appears first.</p></div><span>{visible.length} records</span></div>
      <div className="activity-filters" aria-label="Filter transfer records">
        {(["all", "accepted", "declined", "pending", "issues"] as const).map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item === "issues" ? "Issues" : item[0].toUpperCase() + item.slice(1)}</button>)}
      </div>
      {!visible.length ? <div className="activity-empty"><div><FileText size={24}/></div><strong>{entries.length ? "No records in this filter" : "No transfer activity yet"}</strong><p>{entries.length ? "Try another filter to see more records." : "When you send memory fragments to Lumi, each transfer and its outcome will appear here."}</p></div> : <div className="activity-records">
        {visible.map((entry) => <article className="activity-record" key={entry.id}>
          <div className={"activity-record-icon status-" + entry.status}><StatusIcon status={entry.status}/></div>
          <div className="activity-record-main">
            <div className="activity-record-top"><strong>{entry.destination} transfer</strong><span className={"activity-status status-" + entry.status}>{STATUS_LABELS[entry.status]}</span></div>
            <p className="activity-document"><FileText size={13}/>{entry.documentName}</p>
            <div className="activity-meta"><span>{entry.fragmentCount} fragments</span><span>{entry.categories.join(" · ") || "Uncategorised"}</span><span>{formatDate(entry.startedAt)}</span></div>
            {entry.status === "accepted" && <div className="activity-outcome activity-outcome-success">Lumi saved {entry.saved ?? 0} memories · {entry.duplicates ?? 0} duplicates skipped</div>}
            {(entry.status === "declined" || entry.status === "failed" || entry.status === "timed_out") && entry.reason && <div className="activity-outcome activity-outcome-error"><ShieldAlert size={14}/><span>{entry.reason}</span></div>}
            {entry.status === "pending" && <div className="activity-outcome activity-outcome-pending"><RefreshCw size={13}/> Waiting for Lumi to respond</div>}
            {entry.completedAt && <small className="activity-completed">Updated {formatDate(entry.completedAt)}</small>}
          </div>
        </article>)}
      </div>}
    </section>
    <p className="activity-privacy"><ShieldAlert size={15}/> This activity log is stored locally in this browser. Clearing browser site data may remove it. It is not a server-side or tamper-proof audit log.</p>
  </div>;
}
