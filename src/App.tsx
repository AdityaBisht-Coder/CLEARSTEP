import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import Dashboard from "./pages/Dashboard/Dashboard";
import Documents from "./pages/Documents/Documents";
import ActionPlanner from "./pages/ActionPlanner/ActionPlanner";
import PreparedDocuments from "./pages/PreparedDocuments/PreparedDocuments";
import ModulePage from "./pages/ModulePage/ModulePage";
import DemoPortal from "./pages/DemoPortal/DemoPortal";
import ActivityLog from "./pages/ActivityLog/ActivityLog";
import { extractPdf } from "./logic/pdfExtractor";
import { buildActionPlan } from "./logic/actionPlanner";
import type { DocumentResult, Evidence, EvidenceReviewStatus, Page, PlannedAction, TransferLogEntry } from "./types";

const TRANSFER_LOG_KEY = "clearstep-transfer-activity-v1";

function readTransferLog(): TransferLogEntry[] {
  try {
    const stored = localStorage.getItem(TRANSFER_LOG_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as TransferLogEntry[] : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<Page>(() => new URLSearchParams(window.location.search).get("demo") === "application" ? "Demo Portal" : "Dashboard");
  const [document, setDocument] = useState<DocumentResult | null>(null);
  const [actions, setActions] = useState<PlannedAction[]>([]);
  const [selectedEvidence, setSelectedEvidence] = useState<Evidence | null>(null);
  const [evidenceReviews, setEvidenceReviews] = useState<Record<string, EvidenceReviewStatus>>({});
  const [transferLog, setTransferLog] = useState<TransferLogEntry[]>(readTransferLog);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { localStorage.setItem(TRANSFER_LOG_KEY, JSON.stringify(transferLog)); }
    catch (storageError) { console.warn("Could not persist CLEARSTEP transfer activity.", storageError); }
  }, [transferLog]);

  function recordTransfer(entry: TransferLogEntry) {
    setTransferLog((current) => {
      const existing = current.some((item) => item.id === entry.id);
      const next = existing
        ? current.map((item) => item.id === entry.id ? { ...item, ...entry } : item)
        : [entry, ...current];
      return next.slice(0, 100);
    });
  }

  async function selectFile(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF document."); return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("This prototype supports PDFs up to 25 MB."); return;
    }
    setError(""); setLoading(true); setActivePage("Documents");
    try {
      const result = await extractPdf(file);
      setDocument(result);
      setSelectedEvidence(null);
      setEvidenceReviews({});
      setActions(buildActionPlan(result));
    } catch (err) {
      console.error(err);
      setError("We couldn't read this PDF. It may be damaged, password-protected, or scanned without selectable text.");
    } finally { setLoading(false); }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault(); setDragging(false); void selectFile(event.dataTransfer.files?.[0]);
  };
  const onUpload = () => fileInput.current?.click();
  const onRemoveDocument = () => { setDocument(null); setActions([]); setSelectedEvidence(null); };

  return <div className="app-shell">
    <Sidebar activePage={activePage} onNavigate={setActivePage} mobileMenu={mobileMenu} onClose={() => setMobileMenu(false)} />
    <main className="main-area">
      <Topbar activePage={activePage} onOpenMenu={() => setMobileMenu(true)} />
      {error && <div className="error-banner"><AlertCircle size={18} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}
      <input ref={fileInput} type="file" accept=".pdf,application/pdf" hidden onChange={(event) => { void selectFile(event.target.files?.[0]); event.target.value = ""; }} />
      {activePage === "Dashboard" && <Dashboard document={document} dragging={dragging} setDragging={setDragging} onDrop={onDrop} onUpload={onUpload} onRemove={onRemoveDocument} />}
      {activePage === "Documents" && <Documents document={document} loading={loading} onUpload={onUpload} onRemove={onRemoveDocument} selectedEvidence={selectedEvidence} onSelectEvidence={setSelectedEvidence} />}
      {activePage === "Action Planner" && <ActionPlanner document={document} actions={actions} setActions={setActions} onUpload={onUpload} />}
      {activePage === "Prepared Documents" && <PreparedDocuments document={document} actions={actions} onUpload={onUpload} />}
      {activePage === "Execution Workspace" && <ModulePage title="Execution Workspace" description="Prepare digital tasks in a controlled workspace." document={document} icon="execution" />}
      {activePage === "Demo Portal" && <DemoPortal document={document} onTransferEvent={recordTransfer} />}
      {activePage === "Activity Log" && <ActivityLog entries={transferLog} onClear={() => setTransferLog([])} />}
      {activePage === "Verification Centre" && <ModulePage title="Verification Centre" description="Review the evidence supporting each proposed action." document={document} icon="verification" evidenceReviews={evidenceReviews} onReview={(id, status) => setEvidenceReviews((current) => { const next = { ...current }; if (status === null) delete next[id]; else next[id] = status; return next; })} />}
    </main>
  </div>;
}
