import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, reload } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, orderBy, limit, startAfter, addDoc, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const PLATFORM_CONFIG = {
  apiKey: "AIzaSyC3PQcBKkHOPFuNcHN4o1HLATtlx33ahzc",
  authDomain: "cybertool-154c1.firebaseapp.com",
  projectId: "cybertool-154c1",
  storageBucket: "cybertool-154c1.firebasestorage.app",
  messagingSenderId: "913542980832",
  appId: "1:913542980832:web:f56deb33331ae9c39fdc85",
  measurementId: "G-RNBSB5DRDL"
};
const OWNER_UID = "ErVhApBJAWTULZODwakK9NiT6h73";
const TOOLS = [{"id": "passwordAnalyzer", "label": "Password Strength Analyzer"}, {"id": "passwordGenerator", "label": "Secure Password Generator"}, {"id": "hashLab", "label": "Hash Laboratory"}, {"id": "sha256Text", "label": "Text SHA-256 Utility"}, {"id": "rsaLab", "label": "RSA-OAEP Lab"}, {"id": "webEditor", "label": "Web Live Editor"}, {"id": "pythonLab", "label": "Python Laboratory"}, {"id": "jsonUtility", "label": "JSON Formatter"}, {"id": "urlUtility", "label": "URL Encoder / Decoder"}, {"id": "timestampUtility", "label": "Timestamp Utility"}, {"id": "base64Codec", "label": "Base64 Encoder / Decoder"}, {"id": "jwtInspector", "label": "JWT Inspector"}, {"id": "httpHeaderReview", "label": "HTTP Security Header Review"}, {"id": "ipv4Calculator", "label": "IPv4 / CIDR Calculator"}, {"id": "fileHash", "label": "Local File SHA-256"}, {"id": "webSecurityChecklist", "label": "Web Security Checklist"}, {"id": "cookieAnalyzer", "label": "Cookie Attribute Reviewer"}, {"id": "scopePlanner", "label": "Authorization & Scope Record"}, {"id": "vulnerabilityReport", "label": "Vulnerability Report Builder"}, {"id": "cspBuilder", "label": "CSP Builder"}, {"id": "dependencyReview", "label": "Dependency Manifest Reviewer"}, {"id": "sbomViewer", "label": "SBOM Viewer"}, {"id": "binaryInspector", "label": "Local Binary Inspector"}, {"id": "socLogAnalyzer", "label": "SOC Log Analyzer"}, {"id": "eventTimeline", "label": "Event Timeline"}, {"id": "iocNormalizer", "label": "IOC Extractor"}, {"id": "sigmaExplorer", "label": "Sigma Rule Reviewer"}, {"id": "mitreMapper", "label": "MITRE ATT&CK Reference"}, {"id": "incidentManager", "label": "Incident Notebook"}, {"id": "dependencyVulnScanner", "label": "Dependency Vulnerability Review"}, {"id": "httpApiAnalyzer", "label": "HTTP & API Security Reviewer"}, {"id": "passiveIntel", "label": "Passive Domain / IP Intelligence"}, {"id": "advancedSocAnalyzer", "label": "Advanced SOC Event Correlator"}, {"id": "apkAnalyzer", "label": "Android APK Manifest Reviewer"}, {"id": "cvssV4Builder", "label": "CVSS v4.0 Vector Builder"}];
const appName = "cyberalfa-platform-admin";
const app = getApps().find((x) => x.name === appName) || initializeApp(PLATFORM_CONFIG, appName);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
let currentOwner = null;
let savedConfig = null;
let configNeedsInitialization = false;
let membersCache = [];
let memberPageCursors = [null];
let memberPageIndex = 0;
let memberHasNext = false;
const defaults = Object.fromEntries(TOOLS.map((t) => [t.id, true]));
const defaultConfig = () => ({ maintenanceMode:false, registrationEnabled:true, maintenanceMessage:"CyberALFA is temporarily unavailable while scheduled maintenance is in progress. Please try again shortly.", tools:{...defaults} });
function status(message, good=false) { const el=$("cpaStatus"); if(el){el.textContent=message;el.className=good?"status good":"status";} }
function message(value, good=false) { const el=$("cpaGateMessage"); if(el){el.textContent=value;el.style.color=good?"#168967":"#ba354c";} }
function ownerReady(user) { return Boolean(user && user.emailVerified && user.uid === OWNER_UID); }
function errorText(error) {
  const code=String(error?.code||"");
  if(code==="auth/invalid-credential"||code==="auth/user-not-found"||code==="auth/wrong-password") return "The Owner email or password is incorrect.";
  if(code==="auth/too-many-requests") return "Too many attempts. Try again later.";
  if(code==="auth/network-request-failed") return "Network unavailable. Check your connection.";
  if(code.includes("permission-denied")) return "Firestore denied this action. Confirm the Owner UID in the deployed rules and that this account is email-verified.";
  return "The request could not be completed. Check the Owner configuration and try again.";
}
function toggleWorkspace(open) { $("cpaGate").hidden=open; $("cpaWorkspace").hidden=!open; }
function toolGroup(id) {
  if (["passwordAnalyzer","passwordGenerator","hashLab","sha256Text","rsaLab","webEditor","pythonLab","jsonUtility","urlUtility","timestampUtility","base64Codec","jwtInspector","ipv4Calculator","fileHash"].includes(id)) return "Core & Utilities";
  if (["socLogAnalyzer","eventTimeline","iocNormalizer","sigmaExplorer","mitreMapper","incidentManager","advancedSocAnalyzer"].includes(id)) return "SOC & Incident Response";
  if (["binaryInspector","apkAnalyzer"].includes(id)) return "Reverse & Mobile Review";
  if (["dependencyReview","sbomViewer","dependencyVulnScanner"].includes(id)) return "Supply Chain";
  return "Web & Application Security";
}
function filterToolToggles() {
  const term=String($("cpaToolSearch")?.value||"").trim().toLowerCase();
  const group=$("cpaToolCategory")?.value||"all";
  document.querySelectorAll("#cpaToolToggles [data-tool-row]").forEach(row=>{
    const matchesText=row.dataset.search.includes(term);
    const matchesGroup=group==="all"||row.dataset.group===group;
    row.hidden=!(matchesText&&matchesGroup);
  });
}
function renderToolToggles(toolMap={}) {
  const root=$("cpaToolToggles"); root.replaceChildren();
  TOOLS.forEach((tool) => {
    const label=document.createElement("label"); label.className="field"; label.dataset.toolRow="true"; label.dataset.group=toolGroup(tool.id); label.dataset.search=`${tool.label} ${tool.id} ${toolGroup(tool.id)}`.toLowerCase();
    const text=document.createElement("span"); text.textContent=`${toolGroup(tool.id)} · ${tool.label}`;
    const input=document.createElement("input"); input.type="checkbox"; input.checked=toolMap[tool.id]!==false; input.dataset.toolId=tool.id; input.setAttribute("aria-label",`Enable ${tool.label}`);
    label.append(text,input); root.append(label);
  });
  $("cpaToolCount").textContent=String(TOOLS.filter(t=>toolMap[t.id]!==false).length);
  filterToolToggles();
}
async function audit(action,target,details) {
  if(!currentOwner) return;
  await addDoc(collection(db,"adminAudit"),{action:String(action).slice(0,80),target:String(target||"platform").slice(0,160),details:String(details||"").slice(0,300),actorUid:currentOwner.uid,createdAt:serverTimestamp()});
}
async function loadConfig() {
  if(!currentOwner) return;
  const [configSnap, gateSnap] = await Promise.all([
    getDoc(doc(db,"platform","config")),
    getDoc(doc(db,"platform","gate"))
  ]);
  const hasConfig=configSnap.exists();
  const hasGate=gateSnap.exists();
  const configData=hasConfig?configSnap.data():{};
  const gateData=hasGate?gateSnap.data():{};

  // The Admin can repair either missing document without resetting existing
  // tool switches or platform settings. Both documents are written atomically.
  const merged={
    ...defaultConfig(),
    ...configData,
    registrationEnabled: hasConfig ? configData.registrationEnabled!==false : (hasGate ? gateData.registrationEnabled===true : true),
    maintenanceMode: hasConfig ? configData.maintenanceMode===true : (hasGate ? gateData.maintenanceMode===true : false),
    maintenanceMessage: String(configData.maintenanceMessage || gateData.maintenanceMessage || defaultConfig().maintenanceMessage).slice(0,300),
    tools:{...defaults,...(configData.tools||{})}
  };
  savedConfig=merged;

  const configReady=hasConfig && hasGate
    && gateData.registrationEnabled===configData.registrationEnabled
    && gateData.maintenanceMode===configData.maintenanceMode
    && String(gateData.maintenanceMessage||"")===String(configData.maintenanceMessage||"");
  configNeedsInitialization=!configReady;

  $("cpaMaintenanceMode").checked=savedConfig.maintenanceMode===true;
  $("cpaRegistrationEnabled").checked=savedConfig.registrationEnabled!==false;
  $("cpaMaintenanceMessage").value=savedConfig.maintenanceMessage||"";
  renderToolToggles(savedConfig.tools||{});

  if(!configReady) {
    const repair=$("cpaInitialize");
    repair.hidden=false;
    repair.textContent=(hasConfig||hasGate)?"Repair platform initialization":"Initialize platform configuration";
    $("cpaSaveSettings").disabled=true;
    $("cpaSaveTools").disabled=true;
    status((hasConfig||hasGate)?"Platform setup incomplete · repair required":"Awaiting initial setup");
    return;
  }

  $("cpaInitialize").hidden=true;
  $("cpaSaveSettings").disabled=false;
  $("cpaSaveTools").disabled=false;
  status("Owner verified · controls loaded",true);
}
async function loadMembers(reset=true) {
  if(!currentOwner) return;
  if(reset){memberPageIndex=0;memberPageCursors=[null];}
  const root=$("cpaMembers"); root.textContent="Loading member profiles…";
  try {
    const constraints=[orderBy("createdAt","desc")];
    const cursor=memberPageCursors[memberPageIndex];
    if(cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(26));
    const snap=await getDocs(query(collection(db,"profiles"),...constraints));
    memberHasNext=snap.docs.length>25;
    const pageDocs=snap.docs.slice(0,25);
    if(pageDocs.length) memberPageCursors[memberPageIndex+1]=pageDocs[pageDocs.length-1];
    membersCache=await Promise.all(pageDocs.map(async item=>{
      const p=item.data(); const a=await getDoc(doc(db,"accountStatus",item.id));
      return {uid:item.id,...p,blocked:a.exists()&&a.data()?.state==="blocked",reason:a.exists()?a.data()?.reason||"":""};
    }));
    $("cpaMemberCount").textContent=String(membersCache.length);
    $("cpaBlockedCount").textContent=String(membersCache.filter(m=>m.blocked).length);
    const pageLabel=$("cpaMemberPage"); if(pageLabel) pageLabel.textContent=`Page ${memberPageIndex+1} · ${membersCache.length} profiles on this page`;
    const prev=$("cpaMemberPrev"),next=$("cpaMemberNext"); if(prev)prev.disabled=memberPageIndex===0;if(next)next.disabled=!memberHasNext;
    renderMembers();
  } catch(error){ root.textContent=errorText(error); }
}
function renderMembers() {
  const root=$("cpaMembers"); const q=$("cpaMemberSearch").value.trim().toLowerCase(); const state=$("cpaMemberState")?.value||"all"; root.replaceChildren();
  const rows=membersCache.filter(m=>(!q||`${m.displayName||""} ${m.email||""} ${m.uid}`.toLowerCase().includes(q))&&(state==="all"||(state==="blocked"?m.blocked:!m.blocked)));
  if(!rows.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="No member profiles match this search.";root.append(empty);return;}
  rows.forEach((m)=>{
    const card=document.createElement("article");card.className="item-card";
    const head=document.createElement("div");head.className="item-head";
    const strong=document.createElement("strong");strong.textContent=m.displayName||"Member";
    const badge=document.createElement("span");badge.className=m.blocked?"badge danger":"badge success";badge.textContent=m.blocked?"BLOCKED":"ACTIVE";
    head.append(strong,badge);
    const meta=document.createElement("p");meta.className="hint";meta.textContent=`${m.email||"No email"} · UID ${m.uid}`;
    const actions=document.createElement("div");actions.className="actions";
    const button=document.createElement("button");button.type="button";button.className=m.blocked?"btn":"btn danger";button.textContent=m.blocked?"Restore account":"Block account";button.disabled=m.uid===currentOwner.uid;
    button.addEventListener("click",()=>changeMemberStatus(m));actions.append(button);
    card.append(head,meta,actions);root.append(card);
  });
}
async function changeMemberStatus(member) {
  const next=member.blocked?"active":"blocked";
  const promptText=next==="blocked"?`Block ${member.displayName||member.email}? Firebase sign-in remains active, but protected platform-data access will be denied by Firestore rules.`:`Restore access for ${member.displayName||member.email}?`;
  if(!confirm(promptText)) return;
  let reason="";
  if(next==="blocked") { reason=(window.prompt("Reason for restriction (avoid sensitive details):", "Policy or access review")||"").trim().slice(0,300); }
  try {
    await setDoc(doc(db,"accountStatus",member.uid),{state:next,reason,updatedAt:serverTimestamp(),updatedBy:currentOwner.uid});
    await audit(next==="blocked"?"Blocked member account":"Restored member account",member.uid,reason||"Account status updated.");
    await loadMembers(false);
    status(next==="blocked"?"Member blocked":"Member restored",true);
  } catch(error){ status(errorText(error)); }
}
async function saveConfig(config, actionLabel) {
  const payload={maintenanceMode:Boolean(config.maintenanceMode),registrationEnabled:Boolean(config.registrationEnabled),maintenanceMessage:String(config.maintenanceMessage||"").slice(0,300),tools:{...defaults,...config.tools},updatedAt:serverTimestamp(),updatedBy:currentOwner.uid};
  const gatePayload={registrationEnabled:payload.registrationEnabled,maintenanceMode:payload.maintenanceMode,maintenanceMessage:payload.maintenanceMessage,updatedAt:serverTimestamp(),updatedBy:currentOwner.uid};
  const batch=writeBatch(db);
  batch.set(doc(db,"platform","config"),payload);
  batch.set(doc(db,"platform","gate"),gatePayload);
  await batch.commit();
  await audit(actionLabel,"platform/config",`Global maintenance=${payload.maintenanceMode}; registration=${payload.registrationEnabled}; enabled tools=${Object.values(payload.tools).filter(Boolean).length}/${TOOLS.length}`);
  savedConfig=payload;
}
$("cpaLoginForm")?.addEventListener("submit",async(event)=>{
  event.preventDefault(); const button=event.currentTarget.querySelector("button[type=submit]");button.disabled=true;message("Verifying platform Owner account…",true);
  try {
    const result=await signInWithEmailAndPassword(auth,$("cpaEmail").value.trim(),$("cpaPassword").value);await reload(result.user);
    if(!result.user.emailVerified) throw new Error("Verify this email address in the CyberALFA Security Platform before accessing administration.");
    if(result.user.uid!==OWNER_UID){await signOut(auth);throw new Error("This verified account is not the fixed platform Owner.");}
    currentOwner=result.user;toggleWorkspace(true);await loadConfig();await loadMembers();await loadAudit();message("Owner identity verified.",true);
  }catch(error){message(error.message?.startsWith("Setup required")||error.message?.startsWith("Verify")||error.message?.startsWith("This verified")?error.message:errorText(error));}
  finally{button.disabled=false;}
});
$("cpaResetPassword")?.addEventListener("click",async()=>{const email=$("cpaEmail").value.trim();if(!email){message("Enter the Owner email first.");return;}try{await sendPasswordResetEmail(auth,email);message("If the account exists, a password reset email has been sent.",true);}catch(error){message(errorText(error));}});
$("cpaInitialize")?.addEventListener("click",async()=>{
  if(!currentOwner)return;
  const isRepair=configNeedsInitialization;
  try{
    await saveConfig(savedConfig || defaultConfig(),isRepair?"Repaired platform initialization":"Initialized platform configuration");
    await loadConfig();
    status(isRepair?"Platform initialization repaired":"Platform initialized",true);
  } catch(error){status(errorText(error));}
});
$("cpaSaveSettings")?.addEventListener("click",async()=>{
  if(!currentOwner||!savedConfig)return;
  try{await saveConfig({...savedConfig,maintenanceMode:$("cpaMaintenanceMode").checked,registrationEnabled:$("cpaRegistrationEnabled").checked,maintenanceMessage:$("cpaMaintenanceMessage").value},"Updated platform-wide controls");status("Platform controls saved",true);}
  catch(error){status(errorText(error));}
});
$("cpaSaveTools")?.addEventListener("click",async()=>{
  if(!currentOwner||!savedConfig)return;
  const tools={};document.querySelectorAll("#cpaToolToggles input[data-tool-id]").forEach((node)=>{tools[node.dataset.toolId]=node.checked;});
  try{await saveConfig({...savedConfig,tools},"Updated individual tool availability");renderToolToggles(tools);status("Tool availability saved",true);}
  catch(error){status(errorText(error));}
});
$("cpaLoadMembers")?.addEventListener("click",()=>loadMembers(true));
$("cpaMemberSearch")?.addEventListener("input",renderMembers);
$("cpaMemberState")?.addEventListener("change",renderMembers);
$("cpaMemberPrev")?.addEventListener("click",()=>{if(memberPageIndex>0){memberPageIndex--;loadMembers(false);}});
$("cpaMemberNext")?.addEventListener("click",()=>{if(memberHasNext&&memberPageCursors[memberPageIndex+1]){memberPageIndex++;loadMembers(false);}});
$("cpaToolSearch")?.addEventListener("input",filterToolToggles);
$("cpaToolCategory")?.addEventListener("change",filterToolToggles);
$("cpaRefresh")?.addEventListener("click",async()=>{try{await loadConfig();await loadMembers();await loadAudit();}catch(error){status(errorText(error));}});
$("cpaSignOut")?.addEventListener("click",async()=>{await signOut(auth);currentOwner=null;savedConfig=null;configNeedsInitialization=false;membersCache=[];toggleWorkspace(false);status("Disconnected");message("Sign in with the verified Owner account to manage the platform.",true);});
async function loadAudit(){
  if(!currentOwner)return;const root=$("cpaAudit");root.replaceChildren();
  try{const snap=await getDocs(query(collection(db,"adminAudit"),orderBy("createdAt","desc"),limit(40)));
    if(snap.empty){const e=document.createElement("div");e.className="empty";e.textContent="No admin actions recorded yet.";root.append(e);return;}
    snap.docs.forEach((item)=>{const d=item.data();const card=document.createElement("article");card.className="item-card";const title=document.createElement("strong");title.textContent=d.action||"Admin action";const meta=document.createElement("p");meta.className="hint";meta.textContent=`${d.target||"platform"} · ${d.details||""}`;card.append(title,meta);root.append(card);});
  }catch(error){root.textContent=errorText(error);}
}
$("cpaLoadAudit")?.addEventListener("click",loadAudit);

// Read-only health diagnostics: verifies project documents and small owner-only collections.
async function runPlatformHealth() {
  if(!currentOwner)return;
  const root=$("cpaHealthOutput"); if(root)root.textContent="Checking platform services…";
  const checks=[];
  const check=async(label,operation)=>{const started=performance.now();try{const result=await operation();checks.push({label,ok:true,ms:Math.round(performance.now()-started),detail:result||"Read successful"});}catch(error){checks.push({label,ok:false,ms:Math.round(performance.now()-started),detail:errorText(error)});}};
  await Promise.all([
    check("Platform config",async()=>{const snap=await getDoc(doc(db,"platform","config"));if(!snap.exists())throw new Error("Document missing");const d=snap.data();if(!d.tools||typeof d.tools!=="object")throw new Error("Tool map missing");return `Present · ${Object.keys(d.tools).length} tool flags`; }),
    check("Registration gate",async()=>{const snap=await getDoc(doc(db,"platform","gate"));if(!snap.exists())throw new Error("Document missing");const d=snap.data();return `Present · registration ${d.registrationEnabled===false?"closed":"open"} · maintenance ${d.maintenanceMode===true?"on":"off"}`;}),
    check("Member directory",async()=>{const snap=await getDocs(query(collection(db,"profiles"),limit(1)));return `Read permission OK · sample ${snap.size}`;}),
    check("Admin audit",async()=>{const snap=await getDocs(query(collection(db,"adminAudit"),orderBy("createdAt","desc"),limit(1)));return `Read permission OK · latest ${snap.size?"available":"none"}`;})
  ]);
  const ok=checks.filter(x=>x.ok).length;
  if(root)root.textContent=[`CYBERALFA PLATFORM HEALTH · ${ok}/${checks.length} checks passed`,`Project: ${PLATFORM_CONFIG.projectId}`,`Owner identity: verified · ${currentOwner.uid}`,"",...checks.map(x=>`${x.ok?"PASS":"FAIL"} · ${x.label} · ${x.ms} ms
${x.detail}`),"","Health checks verify Firestore reads and basic document shape only. They do not prove Auth, Rules, billing, hosting or every user workflow is fully healthy."].join("\n");
  status(`Health check complete · ${ok}/${checks.length} passed`,ok===checks.length);
}
$("cpaRunHealth")?.addEventListener("click",()=>runPlatformHealth().catch(error=>{const root=$("cpaHealthOutput");if(root)root.textContent=errorText(error);}));

// Portable owner configuration backup. It excludes member profiles, cases and audit records.
function downloadJson(filename,data){const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);}
$("cpaExportBackup")?.addEventListener("click",async()=>{
  if(!currentOwner||!savedConfig)return;
  try{const gate=await getDoc(doc(db,"platform","gate"));if(!gate.exists())throw new Error("Registration gate is missing; repair platform initialization first.");
    const backup={schemaVersion:1,projectId:PLATFORM_CONFIG.projectId,exportedAt:new Date().toISOString(),config:{maintenanceMode:savedConfig.maintenanceMode,registrationEnabled:savedConfig.registrationEnabled,maintenanceMessage:savedConfig.maintenanceMessage,tools:{...defaults,...savedConfig.tools}},gate:{registrationEnabled:gate.data().registrationEnabled,maintenanceMode:gate.data().maintenanceMode,maintenanceMessage:gate.data().maintenanceMessage}};
    downloadJson(`cyberalfa-platform-config-${new Date().toISOString().slice(0,10)}.json`,backup);await audit("Exported platform configuration backup","platform/config","Config and gate only; no member personal data.");status("Platform configuration backup exported",true);
  }catch(error){status(errorText(error));}
});
$("cpaRestoreBackup")?.addEventListener("click",async()=>{
  if(!currentOwner||!savedConfig)return;
  const file=$("cpaBackupFile")?.files?.[0];if(!file){status("Choose a platform configuration backup JSON first.");return;}
  try{const backup=JSON.parse(await file.text());
    if(backup.schemaVersion!==1||backup.projectId!==PLATFORM_CONFIG.projectId||!backup.config||!backup.gate)throw new Error("Backup schema or Firebase project does not match this platform.");
    if(typeof backup.config.maintenanceMode!=="boolean"||typeof backup.config.registrationEnabled!=="boolean"||typeof backup.config.maintenanceMessage!=="string"||backup.config.maintenanceMessage.length>300||!backup.config.tools||typeof backup.config.tools!=="object")throw new Error("Backup config contains invalid fields.");
    const tools={...defaults};for(const tool of TOOLS){if(typeof backup.config.tools[tool.id]!=="boolean")throw new Error(`Missing or invalid tool flag: ${tool.id}`);tools[tool.id]=backup.config.tools[tool.id];}
    const restored={...backup.config,tools};
    if(!confirm("Restore platform maintenance, registration and tool availability settings from this backup? Member accounts, saved cases and audit records are not changed."))return;
    await saveConfig(restored,"Restored platform settings backup");await loadConfig();await loadAudit();status("Platform settings restored",true);
  }catch(error){status(`Restore failed: ${error.message}`);}
});
message(`Owner access is restricted to the configured verified UID: ${OWNER_UID}. Initialize platform settings after signing in with this account.`);
