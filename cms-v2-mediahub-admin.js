import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc,
  updateDoc, deleteDoc, serverTimestamp, onSnapshot, writeBatch, runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// The CMS's original Firebase project remains untouched. This named app is
// dedicated to the separate Media Hub project and its fixed administrator.
const HUB_CONFIG = {
  apiKey: "AIzaSyCU1BX4MAuB4FHV8NIXj8fwmLAWi3NC5Zo",
  authDomain: "mediahub-d01e8.firebaseapp.com",
  projectId: "mediahub-d01e8",
  storageBucket: "mediahub-d01e8.firebasestorage.app",
  messagingSenderId: "876183009566",
  appId: "1:876183009566:web:6b2f67040ce19c8f42710f",
  measurementId: "G-7GMCX5B1WF"
};
const ADMIN_UID = "3xQYchNcQEVx8USffLaVAzcn8N72";
const DEFAULT_SECTIONS = [
  { id: "hero", label: "Hero introduction", enabled: true, order: 0 },
  { id: "featured", label: "Featured resources", enabled: true, order: 1 },
  { id: "library", label: "Media Library", enabled: true, order: 2 },
  { id: "topics", label: "Explore Topics", enabled: true, order: 3 },
  { id: "about", label: "Community / About", enabled: true, order: 4 },
  { id: "userConversation", label: "User Conversation", enabled: true, order: 5 }
];

const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const safeHttps = value => {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" ? url.href : ""; }
  catch { return ""; }
};
function parseYoutube(value) {
  try {
    const url = new URL(value);
    let id = "";
    if (url.hostname === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] || "";
    else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v") || "";
      else if (/^\/(embed|shorts)\//.test(url.pathname)) id = url.pathname.split("/")[2] || "";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
  } catch { return ""; }
}
function dateLabel(value) {
  if (value?.toDate) return value.toDate().toLocaleDateString();
  if (value instanceof Date) return value.toLocaleDateString();
  return "—";
}
function normalizeMemberUsername(value) { return String(value || "").trim().toLowerCase(); }
function validMemberUsername(value) {
  const key = normalizeMemberUsername(value);
  return /^[a-z0-9_]{3,24}$/.test(key)
    && !["admin", "administrator", "cyberalfa", "cyberalfa_admin", "support", "moderator"].includes(key);
}
function createdAtMillis(value) {
  if (value?.toMillis) return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  return 0;
}
function message(id, value, kind = "") {
  const target = $(id); if (!target) return;
  target.textContent = String(value ?? "").replace(/firebase/gi, "CyberALFA").replace(/mediahub-d01e8/gi, "Media Hub");
  target.className = `status ${kind}`.trim();
}

export async function initMediaHubAdmin() {
  const existing = getApps().find(app => app.name === "cyberalfaMediaHubAdmin");
  const app = existing || initializeApp(HUB_CONFIG, "cyberalfaMediaHubAdmin");
  const auth = getAuth(app);
  const db = getFirestore(app);
  let hubUser = null;
  let media = [], categories = [], comments = [], members = [], conversations = [], publicProfiles = [];
  const publicProfileUnsubs = new Map();
  let conversationReadError = "";
  let activeConversationId = null;
  let activeConversationMessages = [];
  let activeConversationUnsubscribe = null;
  let conversationListUnsubscribe = null;
  let sections = DEFAULT_SECTIONS.map(section => ({ ...section }));
  let settings = {
    siteTitle: "CyberAlfa Media Hub",
    siteDescription: "Research demonstrations, educational lectures, tutorials and technical media.",
    accentColor: "#5be3df"
  };
  let loaded = false;
  let authEpoch = 0;
  let dragSection = null;

  function setStatus(value, kind = "") { message("mhStatus", value, kind); }
  function showGate(text = "", kind = "") {
    $("mhConnectGate").hidden = false;
    $("mhWorkspace").hidden = true;
    $("mhHubLoginForm").hidden = false;
    // If the Hub account is still signed in after a data/rules error, keep a
    // visible sign-out option so the owner can clear that session and retry.
    $("mhDisconnectButton").hidden = !auth.currentUser;
    $("mhVerifyActions").hidden = true;
    message("mhGateMessage", text, kind);
  }
  function showVerify(user) {
    $("mhConnectGate").hidden = false;
    $("mhWorkspace").hidden = true;
    $("mhDisconnectButton").hidden = false;
    $("mhVerifyActions").hidden = false;
    $("mhHubLoginForm").hidden = true;
    message("mhGateMessage", `The fixed administrator account (${user.email || "Admin email"}) must verify its email before Hub data can be opened.`, "error");
  }
  function showWorkspace() {
    $("mhConnectGate").hidden = true;
    $("mhWorkspace").hidden = false;
    $("mhDisconnectButton").hidden = false;
    $("mhHubLoginForm").hidden = false;
  }
  async function verifyHubUser(user) {
    if (!user || user.uid !== ADMIN_UID) throw new Error("This account is not the single approved Media Hub administrator.");
    await user.reload();
    const fresh = auth.currentUser || user;
    if (fresh.uid !== ADMIN_UID) throw new Error("The signed-in UID does not match the fixed Media Hub Admin UID.");
    if (!fresh.emailVerified) { showVerify(fresh); return null; }
    await fresh.getIdToken(true);
    const token = await fresh.getIdTokenResult();
    if (token.claims.email_verified !== true) throw new Error("The refreshed token does not contain email_verified=true. Verify the email, then sign in again.");
    hubUser = fresh;
    return fresh;
  }

  async function readCollection(name) {
    try { return await getDocs(collection(db, name)); }
    catch (error) {
      error.message = `Could not read Hub collection "${name}" in the Media Hub backend: ${error.message || "permission denied"}`;
      throw error;
    }
  }
  async function loadAll() {
    setStatus("Loading Media Hub data…");
    // Sequential reads make permission failures point to the exact path.
    const mediaSnap = await readCollection("media");
    const categorySnap = await readCollection("categories");
    const commentSnap = await readCollection("comments");
    const memberSnap = await readCollection("users");
    let publicProfileSnap = null;
    try { publicProfileSnap = await readCollection("publicProfiles"); }
    catch (profileError) { console.warn("Public username projection is not yet readable by this CMS; falling back to member profiles.", profileError); }
    let conversationSnap = null;
    conversationReadError = "";
    try {
      conversationSnap = await readCollection("userConversations");
    } catch (error) {
      // Keep the existing Media Hub controls operational until the owner
      // deploys the accompanying User Conversation Firestore rules.
      conversationReadError = String(error.message || "Conversation data is not available. Publish the updated backend rules.").replace(/firebase/gi, "CyberALFA").replace(/mediahub-d01e8/gi, "Media Hub");
      console.warn("User Conversation inbox is not available yet:", error);
    }
    let settingsSnap;
    try { settingsSnap = await getDoc(doc(db, "settings", "homepage")); }
    catch (error) { error.message = `Could not read settings/homepage in the Media Hub backend: ${error.message}`; throw error; }

    // One-time compatibility migration: resources created before audience
    // controls existed keep their previous public visibility by default.
    // Explicit values are never overwritten.
    const validVisibility = new Set(["public", "members", "admin"]);
    const legacyVisibilityDocs = mediaSnap.docs.filter(d => !validVisibility.has(d.data().visibility));
    for (let offset = 0; offset < legacyVisibilityDocs.length; offset += 400) {
      const batch = writeBatch(db);
      legacyVisibilityDocs.slice(offset, offset + 400).forEach(d => {
        batch.update(d.ref, { visibility: "public" });
      });
      await batch.commit();
    }
    media = mediaSnap.docs.map(d => ({
      id: d.id,
      ...d.data(),
      visibility: validVisibility.has(d.data().visibility) ? d.data().visibility : "public"
    })).sort((a,b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    categories = categorySnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    comments = commentSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    members = memberSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => String(a.username || a.displayName || "").localeCompare(String(b.username || b.displayName || "")));
    publicProfiles = (publicProfileSnap?.docs || []).map(d => ({ id: d.id, ...d.data() }));
    conversations = (conversationSnap?.docs || []).map(d => ({ id: d.id, ...d.data() }))
      .sort((a,b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
    if (settingsSnap.exists()) {
      const saved = settingsSnap.data();
      settings = { ...settings, ...saved };
      if (Array.isArray(saved.sections)) {
        sections = DEFAULT_SECTIONS.map(def => ({ ...def, ...(saved.sections.find(item => item.id === def.id) || {}) }))
          .sort((a,b) => (a.order ?? 99) - (b.order ?? 99));
      }
    } else sections = DEFAULT_SECTIONS.map(section => ({ ...section }));

    fillForms(); renderAll(); watchPublicAuthorProfiles(); loaded = true;
    try {
      const registryState = await getDoc(doc(db, "settings", "usernameRegistry"));
      if (registryState.exists() && registryState.data().status === "ready" && registryState.data().version === 2) {
        const meta = registryState.data();
        message("mhUsernameRegistryNotice", `Unique username registry is READY · ${Number(meta.processedUsers) || 0} existing profiles processed · ${Number(meta.duplicateAccounts) || 0} legacy duplicate account(s) need a new username. New registrations are protected.`, "good");
      } else {
        message("mhUsernameRegistryNotice", "Setup required: publish the updated Firestore Rules, then click Initialize / repair unique usernames. New registrations and username changes remain blocked until this completes.", "warn");
      }
    } catch (registryError) {
      message("mhUsernameRegistryNotice", `Cannot read username registry status. Publish the updated Firestore Rules first. ${registryError.message || ""}`, "warn");
    }
    setStatus(`Connected · ${media.length} media · ${categories.length} categories · ${comments.length} comments · ${conversations.length} conversations${legacyVisibilityDocs.length ? ` · ${legacyVisibilityDocs.length} older resources set to Public (previous behavior preserved)` : ""}${conversationReadError ? " · Conversation rules needed" : ""}`, conversationReadError ? "warn" : "good");
  }
  function fillForms() {
    $("mhSiteTitle").value = settings.siteTitle || "CyberAlfa Media Hub";
    $("mhSiteDescription").value = settings.siteDescription || "";
    $("mhAccentColor").value = /^#[0-9a-f]{6}$/i.test(settings.accentColor || "") ? settings.accentColor : "#5be3df";
  }
  function renderStats() {
    $("mhCountMedia").textContent = media.length;
    $("mhCountPublished").textContent = media.filter(item => item.status === "published").length;
    $("mhCountComments").textContent = comments.filter(item => item.status === "visible").length;
    $("mhCountMembers").textContent = members.length;
  }
  function renderMedia() {
    const search = ($("mhSearch").value || "").trim().toLowerCase();
    const statusFilter = $("mhFilterStatus").value;
    const kindFilter = $("mhFilterKind").value;
    const filtered = media.filter(item => {
      const haystack = `${item.title || ""} ${item.description || ""} ${item.categoryId || ""} ${item.kind || ""}`.toLowerCase();
      return (!search || haystack.includes(search)) && (statusFilter === "all" || item.status === statusFilter) && (kindFilter === "all" || item.kind === kindFilter);
    });
    $("mhMediaTable").innerHTML = filtered.map(item => {
      const category = categories.find(c => c.id === item.categoryId)?.name || "General";
      const statusClass = item.status === "published" ? "" : item.status === "hidden" ? "bad" : "warn";
      const visibility = item.visibility || "public";
      const audienceLabel = visibility === "admin" ? "Admin only" : visibility === "members" ? "Members" : "Public";
      return `<tr><td><strong>${escapeHTML(item.title || "Untitled")}</strong><br><small>${escapeHTML((item.description || "").slice(0,90))}</small></td><td>${escapeHTML(item.kind || "resource")}</td><td>${escapeHTML(category)}</td><td>${escapeHTML(audienceLabel)}</td><td><span class="mh-status-pill ${statusClass}">${escapeHTML(item.status || "draft")}</span></td><td>${item.featured ? "Yes" : "No"}</td><td>${Number(item.viewCount) || 0}</td><td>${Number(item.likeCount) || 0}</td><td>${Number(item.dislikeCount) || 0}</td><td><div class="mh-row-actions"><button class="btn" data-mh-edit="${escapeHTML(item.id)}" type="button">Edit</button><button class="btn" data-mh-toggle-publish="${escapeHTML(item.id)}" type="button">${item.status === "published" ? "Unpublish" : "Publish"}</button><button class="btn danger" data-mh-delete-media="${escapeHTML(item.id)}" type="button">Delete</button></div></td></tr>`;
    }).join("") || `<tr><td colspan="10">No media records match this filter.</td></tr>`;
  }
  function renderCategories() {
    const options = categories.map(c => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`).join("");
    $("mhMediaCategory").innerHTML = options || `<option value="general">General</option>`;
    $("mhCategoryTable").innerHTML = categories.map(c => `<tr><td><strong>${escapeHTML(c.name)}</strong><br><small>${escapeHTML(c.id)}</small></td><td><span class="mh-status-pill ${c.active === false ? "warn" : ""}">${c.active === false ? "Inactive" : "Active"}</span></td><td><div class="mh-row-actions"><button class="btn" data-mh-toggle-category="${escapeHTML(c.id)}" type="button">${c.active === false ? "Enable" : "Disable"}</button><button class="btn danger" data-mh-delete-category="${escapeHTML(c.id)}" type="button">Delete</button></div></td></tr>`).join("") || `<tr><td colspan="3">No categories yet.</td></tr>`;
  }
  function memberUsername(uid, fallback = "Member") {
    const publicProfile = publicProfiles.find(item => item.id === uid);
    const member = members.find(item => item.id === uid);
    return publicProfile?.username || member?.username || member?.usernameKey || fallback || "Member";
  }
  function watchPublicAuthorProfiles() {
    const uids = new Set([
      ...comments.map(item => item.uid),
      ...conversations.map(item => item.uid)
    ].filter(uid => uid && uid !== ADMIN_UID));
    for (const uid of uids) {
      if (publicProfileUnsubs.has(uid)) continue;
      const unsubscribe = onSnapshot(doc(db, "publicProfiles", uid), snapshot => {
        const currentIndex = publicProfiles.findIndex(item => item.id === uid);
        const next = snapshot.exists() ? { id: uid, ...snapshot.data() } : null;
        if (currentIndex >= 0) publicProfiles.splice(currentIndex, 1);
        if (next) publicProfiles.push(next);
        renderComments();
        renderConversations();
        renderConversationDetail();
      }, error => console.warn("A member username could not be refreshed in AdminMedia:", error));
      publicProfileUnsubs.set(uid, unsubscribe);
    }
  }
  function renderComments() {
    $("mhCommentsTable").innerHTML = comments.map(c => {
      const resource = media.find(m => m.id === c.mediaId)?.title || c.mediaId || "Deleted resource";
      const statusClass = c.status === "visible" ? "" : "warn";
      return `<tr><td>${escapeHTML((c.text || "").slice(0,250))}</td><td>@${escapeHTML(memberUsername(c.uid, c.displayName))}<br><small>${escapeHTML(c.uid || "").slice(0,15)}</small></td><td>${escapeHTML(resource)}</td><td><span class="mh-status-pill ${statusClass}">${escapeHTML(c.status || "unknown")}</span></td><td><div class="mh-row-actions"><button class="btn" data-mh-toggle-comment="${escapeHTML(c.id)}" type="button">${c.status === "visible" ? "Hide" : "Restore"}</button><button class="btn danger" data-mh-delete-comment="${escapeHTML(c.id)}" type="button">Delete</button></div></td></tr>`;
    }).join("") || `<tr><td colspan="5">No comments have been submitted.</td></tr>`;
  }
  function formatConversationText(value) {
    return escapeHTML(value).replace(/https:\/\/[^\s<]+/g, raw => {
      const clean = raw.replace(/[),.!?]+$/g, "");
      const trailing = raw.slice(clean.length);
      return `<a href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${trailing}`;
    });
  }
  function stopActiveConversationListener() {
    activeConversationUnsubscribe?.();
    activeConversationUnsubscribe = null;
    activeConversationId = null;
    activeConversationMessages = [];
  }
  function stopConversationListListener() {
    conversationListUnsubscribe?.();
    conversationListUnsubscribe = null;
  }
  function startConversationListListener() {
    if (!hubUser || conversationListUnsubscribe || conversationReadError) return;
    conversationListUnsubscribe = onSnapshot(
      collection(db, "userConversations"),
      snapshot => {
        conversations = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a,b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
        conversationReadError = "";
        watchPublicAuthorProfiles();
        renderConversations();
        setStatus(`Connected · ${media.length} media · ${categories.length} categories · ${comments.length} comments · ${conversations.length} conversations`, "good");
      },
      error => {
        conversationReadError = String(error.message || "Conversation inbox is unavailable.").replace(/firebase/gi, "CyberALFA").replace(/mediahub-d01e8/gi, "Media Hub");
        conversationListUnsubscribe = null;
        console.warn("User Conversation live updates are unavailable:", error);
        renderConversations();
      }
    );
  }
  function conversationDateLabel(value) {
    if (value?.toDate) return value.toDate().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    return "—";
  }
  function renderConversations() {
    const notice = $("mhConversationsNotice");
    if (conversationReadError) {
      notice.textContent = "User Conversation is waiting for the updated backend rules. Publish the Media Hub Firestore rules from the CyberALFA package, then press Refresh Hub data.";
      notice.className = "status warn";
      $("mhConversationsTable").innerHTML = `<tr><td colspan="7">Conversation inbox is locked until the new rules are deployed.</td></tr>`;
      $("mhConversationCount").textContent = "Unavailable";
      return;
    }
    notice.textContent = "All verified members can read and react to requests. Only the fixed Admin can add official replies from this CMS.";
    notice.className = "status good";
    const search = ($("mhConversationSearch").value || "").trim().toLowerCase();
    const statusFilter = $("mhConversationStatusFilter").value;
    const filtered = conversations.filter(item => {
      const searchable = `${item.subject || ""} ${memberUsername(item.uid, item.displayName)} ${item.initialMessage || ""} ${item.uid || ""}`.toLowerCase();
      return (!search || searchable.includes(search)) && (statusFilter === "all" || item.status === statusFilter);
    });
    $("mhConversationCount").textContent = `${conversations.length} total · ${conversations.filter(item => item.status === "open").length} open`;
    $("mhConversationsTable").innerHTML = filtered.map(item => {
      const status = ["open", "answered", "closed", "deleting"].includes(item.status) ? item.status : "open";
      const statusClass = status === "answered" ? "" : status === "closed" ? "bad" : "warn";
      return `<tr>
        <td><strong>${escapeHTML(item.subject || "Learning resource request")}</strong><br><small>${escapeHTML((item.initialMessage || "").slice(0,120))}${(item.initialMessage || "").length > 120 ? "…" : ""}</small></td>
        <td>@${escapeHTML(memberUsername(item.uid, item.displayName))}<br><small>${escapeHTML((item.uid || "").slice(0,14))}</small></td>
        <td><span class="mh-status-pill ${statusClass}">${escapeHTML(status)}</span></td>
        <td>${Number(item.likeCount) || 0}</td><td>${Number(item.dislikeCount) || 0}</td>
        <td><small>${escapeHTML(conversationDateLabel(item.updatedAt || item.createdAt))}</small></td>
        <td><div class="mh-row-actions"><button class="btn primary" data-mh-open-conversation="${escapeHTML(item.id)}" type="button">Open / Reply</button><button class="btn danger" data-mh-delete-conversation="${escapeHTML(item.id)}" type="button">Delete</button></div></td>
       </tr>`;
    }).join("") || `<tr><td colspan="7">No member conversations match this filter.</td></tr>`;
    renderConversationDetail();
  }
  function renderConversationDetail() {
    const panel = $("mhConversationDetail");
    const item = conversations.find(conversation => conversation.id === activeConversationId);
    if (!panel || !item) {
      if (panel) panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const status = ["open", "answered", "closed", "deleting"].includes(item.status) ? item.status : "open";
    const isDeleting = status === "deleting";
    $("mhConversationDetailTitle").textContent = item.subject || "Learning resource request";
    $("mhConversationDetailMeta").textContent = `@${memberUsername(item.uid, item.displayName)} · ${item.uid || ""} · ${status.toUpperCase()} · ${conversationDateLabel(item.createdAt)}`;
    const initial = `<article class="mh-conversation-message member"><div class="mh-conversation-message-meta"><strong>@${escapeHTML(memberUsername(item.uid, item.displayName))}</strong><span>Original request · ${escapeHTML(conversationDateLabel(item.createdAt))}</span></div><p>${formatConversationText(item.initialMessage || "")}</p></article>`;
    const replies = activeConversationMessages.map(msg => `<article class="mh-conversation-message ${msg.role === "admin" ? "admin" : "member"}"><div class="mh-conversation-message-meta"><strong>${escapeHTML(msg.role === "admin" ? "CyberAlfa Admin" : (msg.uid ? `@${memberUsername(msg.uid, msg.displayName || item.displayName)}` : `@${memberUsername(item.uid, msg.displayName || item.displayName)}`))}</strong><span>${escapeHTML(conversationDateLabel(msg.createdAt))}</span></div><p>${formatConversationText(msg.text || "")}</p></article>`).join("");
    $("mhConversationMessages").innerHTML = initial + replies || initial;
    $("mhConversationClose").textContent = status === "closed" ? "Reopen request" : "Close request";
    $("mhConversationClose").dataset.mhConversationStatus = status === "closed" ? "open" : "closed";
    $("mhConversationReply").disabled = isDeleting;
    $("mhConversationSendReply").disabled = isDeleting;
    $("mhConversationClose").disabled = isDeleting;
    $("mhConversationDelete").disabled = false;
    if (isDeleting) {
      $("mhConversationReplyHint").textContent = "This member has started deleting the request. Use Delete conversation to finish removing its replies and reactions.";
    } else if (status === "closed") {
      $("mhConversationReplyHint").textContent = "This request is closed. Sending a reply will mark it as answered again.";
    } else {
      $("mhConversationReplyHint").textContent = "Your reply appears in the shared member conversation thread.";
    }
  }
  function openConversation(id) {
    stopActiveConversationListener();
    activeConversationId = id;
    activeConversationMessages = [];
    renderConversationDetail();
    activeConversationUnsubscribe = onSnapshot(
      collection(db, "userConversations", id, "messages"),
      snapshot => {
        activeConversationMessages = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
        renderConversationDetail();
      },
      error => {
        console.error("Could not stream conversation messages:", error);
        message("mhConversationReplyMessage", `Could not load conversation messages: ${error.message}`, "bad");
      }
    );
    renderConversationTableAndScroll();
  }
  function renderConversationTableAndScroll() {
    renderConversations();
    $("mhConversationDetail")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  async function sendAdminConversationReply(event) {
    event.preventDefault();
    const item = conversations.find(conversation => conversation.id === activeConversationId);
    const text = $("mhConversationReply").value.trim();
    if (!item || !text) return;
    const button = $("mhConversationSendReply");
    button.disabled = true;
    message("mhConversationReplyMessage", "Sending reply…");
    try {
      const batch = writeBatch(db);
      const messageRef = doc(collection(db, "userConversations", item.id, "messages"));
      batch.set(messageRef, {
        uid: hubUser.uid,
        displayName: "CyberAlfa Admin",
        role: "admin",
        text,
        createdAt: serverTimestamp()
      });
      batch.update(doc(db, "userConversations", item.id), { status: "answered", updatedAt: serverTimestamp() });
      await batch.commit();
      item.status = "answered";
      item.updatedAt = new Date();
      $("mhConversationReply").value = "";
      message("mhConversationReplyMessage", "Reply sent to the member.", "good");
      renderConversations();
    } catch (error) {
      console.error("Admin reply failed:", error);
      message("mhConversationReplyMessage", `Reply failed: ${error.message}`, "bad");
    } finally { button.disabled = false; }
  }
  async function changeConversationStatus() {
    const item = conversations.find(conversation => conversation.id === activeConversationId);
    if (!item) return;
    const next = $("mhConversationClose").dataset.mhConversationStatus;
    try {
      await updateDoc(doc(db, "userConversations", item.id), { status: next, updatedAt: serverTimestamp() });
      item.status = next;
      item.updatedAt = new Date();
      message("mhConversationReplyMessage", next === "closed" ? "Request closed." : "Request reopened.", "good");
      renderConversations();
    } catch (error) {
      message("mhConversationReplyMessage", `Status update failed: ${error.message}`, "bad");
    }
  }

  // Admin permanently removes a conversation and every nested reply/reaction.
  // The parent is deleted last so a partial failure can be safely retried.
  async function deleteConversationTree(conversationId) {
    const parentRef = doc(db, "userConversations", conversationId);
    const [messagesSnapshot, reactionsSnapshot] = await Promise.all([
      getDocs(collection(db, "userConversations", conversationId, "messages")),
      getDocs(collection(db, "userConversations", conversationId, "reactions"))
    ]);
    const refs = [
      ...messagesSnapshot.docs.map(item => item.ref),
      ...reactionsSnapshot.docs.map(item => item.ref),
      parentRef
    ];
    for (let offset = 0; offset < refs.length; offset += 400) {
      const batch = writeBatch(db);
      refs.slice(offset, offset + 400).forEach(reference => batch.delete(reference));
      await batch.commit();
    }
  }

  async function deleteAdminConversation(conversationId) {
    const item = conversations.find(conversation => conversation.id === conversationId);
    if (!item) return;
    const confirmed = window.confirm(`Permanently delete “${item.subject || "this conversation"}” by ${item.displayName || "this member"}, including every reply and reaction? This cannot be undone.`);
    if (!confirmed) return;
    const rowButton = document.querySelector(`[data-mh-delete-conversation="${CSS.escape(conversationId)}"]`);
    if (rowButton) { rowButton.disabled = true; rowButton.textContent = "Deleting…"; }
    message("mhConversationsNotice", "Deleting the conversation, replies and reactions…");
    try {
      await deleteConversationTree(conversationId);
      conversations = conversations.filter(conversation => conversation.id !== conversationId);
      if (activeConversationId === conversationId) stopActiveConversationListener();
      renderConversations();
      message("mhConversationsNotice", "Conversation and all nested replies/reactions deleted.", "good");
      if ($("mhConversationReplyMessage")) message("mhConversationReplyMessage", "Conversation deleted.", "good");
    } catch (error) {
      console.error("Admin conversation deletion failed:", error);
      message("mhConversationsNotice", `Deletion failed. The conversation remains available so you can retry. ${error.message || ""}`, "bad");
      if ($("mhConversationReplyMessage")) message("mhConversationReplyMessage", `Deletion failed: ${error.message || "Please retry."}`, "bad");
      renderConversations();
    }
  }

  async function initializeUsernameRegistry() {
    const button = $("mhSyncUsernameRegistry");
    if (!button || !hubUser || hubUser.uid !== ADMIN_UID) {
      message("mhUsernameRegistryNotice", "Only the fixed verified Media Hub Admin can initialize username protection.", "bad");
      return;
    }
    if (!confirm("Initialize the unique username registry from existing Media Hub member profiles? This is a one-time migration. For duplicate legacy names, an existing claim owner is retained; otherwise the oldest account keeps the name and the other account(s) must choose a new username. No comments, messages, or media will be deleted.")) return;

    button.disabled = true;
    button.textContent = "Building unique username registry…";
    message("mhUsernameRegistryNotice", "Reading existing member profiles and username claims…", "warn");
    try {
      const [memberSnap, claimSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "usernames"))
      ]);
      const allMembers = memberSnap.docs
        .filter(docSnap => docSnap.id !== ADMIN_UID)
        .map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
      const claimMap = new Map(claimSnap.docs.map(docSnap => [docSnap.id, docSnap.data()]));
      const grouped = new Map();
      let invalidProfiles = 0;
      for (const member of allMembers) {
        const raw = member.usernameKey || member.username || member.displayName || "";
        const key = normalizeMemberUsername(raw);
        if (!validMemberUsername(key)) { invalidProfiles++; continue; }
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(member);
      }

      let duplicateGroups = 0, duplicateAccounts = 0, externalClaimConflicts = 0;
      const candidates = [];
      for (const [key, group] of grouped.entries()) {
        const existingClaim = claimMap.get(key);
        let winner = null;
        if (existingClaim) {
          winner = group.find(member => member.id === existingClaim.uid) || null;
          if (!winner) { externalClaimConflicts += group.length; continue; }
        } else {
          group.sort((a, b) => createdAtMillis(a.createdAt) - createdAtMillis(b.createdAt) || a.id.localeCompare(b.id));
          winner = group[0];
        }
        if (group.length > 1) {
          duplicateGroups++;
          duplicateAccounts += group.length - 1;
        }
        if (winner) candidates.push({ key, member: winner });
      }

      let processed = 0, createdClaims = 0, changedDuringMigration = 0, occupiedDuringMigration = 0;
      for (const candidate of candidates) {
        const { key, member } = candidate;
        const profileRef = doc(db, "users", member.id);
        const claimRef = doc(db, "usernames", key);
        const publicProfileRef = doc(db, "publicProfiles", member.id);
        const result = await runTransaction(db, async transaction => {
          const [profileSnapshot, claimSnapshot] = await Promise.all([
            transaction.get(profileRef),
            transaction.get(claimRef)
          ]);
          if (!profileSnapshot.exists()) return "missing";
          const current = profileSnapshot.data();
          const currentKey = normalizeMemberUsername(current.usernameKey || current.username || current.displayName || "");
          if (currentKey !== key) return "changed";
          if (claimSnapshot.exists() && claimSnapshot.data().uid !== member.id) return "occupied";
          const stamp = serverTimestamp();
          if (!claimSnapshot.exists()) {
            transaction.set(claimRef, { uid: member.id, usernameKey: key, createdAt: stamp });
          }
          if (current.uid !== member.id || !current.status || current.username !== key || current.usernameKey !== key || current.displayName !== key) {
            transaction.update(profileRef, { uid: member.id, status: current.status || "active", username: key, usernameKey: key, displayName: key, updatedAt: stamp });
          }
          transaction.set(publicProfileRef, { uid: member.id, username: key, usernameKey: key, updatedAt: stamp });
          return claimSnapshot.exists() ? "refreshed" : "created";
        });
        if (result === "created") { processed++; createdClaims++; }
        else if (result === "refreshed") processed++;
        else if (result === "changed" || result === "missing") changedDuringMigration++;
        else if (result === "occupied") occupiedDuringMigration++;
      }

      const markerRef = doc(db, "settings", "usernameRegistry");
      const unresolved = externalClaimConflicts + changedDuringMigration + occupiedDuringMigration;
      await setDoc(markerRef, {
        status: unresolved ? "needs_attention" : "ready",
        version: 2,
        processedUsers: processed,
        duplicateGroups,
        duplicateAccounts,
        invalidProfiles,
        externalClaimConflicts,
        changedDuringMigration,
        occupiedDuringMigration,
        completedBy: hubUser.uid,
        completedAt: serverTimestamp()
      });
      const readinessMessage = unresolved
        ? `NOT READY · ${processed} profile(s) indexed, but ${unresolved} profile/claim conflict(s) need review. Registration and username changes remain locked. Correct the listed conflict and run the repair again.`
        : `READY · ${processed} existing profile(s) indexed · ${createdClaims} new claims created · ${duplicateGroups} duplicate legacy username group(s), ${duplicateAccounts} other account(s) must choose a new name · ${invalidProfiles} profile(s) need a username selected in Account Settings. New registration and renaming are now enabled.`;
      message("mhUsernameRegistryNotice", readinessMessage, unresolved ? "bad" : "good");
      await loadAll();
      setStatus(unresolved
        ? `Username registry needs attention · ${unresolved} unresolved conflict(s).`
        : `Unique usernames initialized · ${processed} profiles indexed · ${duplicateAccounts} duplicate legacy account(s) need a new username.`, unresolved ? "bad" : (duplicateAccounts || invalidProfiles ? "warn" : "good"));
    } catch (error) {
      console.error("Unique username registry initialization failed:", error);
      message("mhUsernameRegistryNotice", `Initialization failed. Check that the updated Firestore Rules are published, then retry. ${error.message || ""}`, "bad");
    } finally {
      button.disabled = false;
      button.textContent = "Initialize / repair unique usernames";
    }
  }

  function renderMembers() {
    $("mhMembersTable").innerHTML = members.map(m => {
      const status = m.status || "active";
      const statusClass = status === "active" ? "" : "warn";
      return `<tr><td><strong>@${escapeHTML(m.username || m.usernameKey || m.displayName || "Member")}</strong><br><small>${escapeHTML(dateLabel(m.createdAt))}</small></td><td>${escapeHTML(m.email || "")}</td><td><small>${escapeHTML(m.id)}</small></td><td><span class="mh-status-pill ${statusClass}">${escapeHTML(status)}</span></td><td><button class="btn" data-mh-toggle-member="${escapeHTML(m.id)}" type="button" ${m.id === ADMIN_UID ? "disabled" : ""}>${m.id === ADMIN_UID ? "Admin account" : status === "suspended" ? "Restore comments" : "Suspend comments"}</button></td></tr>`;
    }).join("") || `<tr><td colspan="5">No member profiles yet.</td></tr>`;
  }
  function renderSections() {
    sections.sort((a,b) => (a.order ?? 99) - (b.order ?? 99));
    $("mhSectionsEditor").innerHTML = sections.map((section,index) => {
      return `<div class="mh-section-row" draggable="true" data-section-row="${escapeHTML(section.id)}"><input type="checkbox" data-section-enabled="${escapeHTML(section.id)}" ${section.enabled !== false ? "checked" : ""}><strong>${escapeHTML(section.label)}</strong><small>${escapeHTML(section.id)}</small><button type="button" data-section-up="${index}" ${index===0 ? "disabled" : ""} aria-label="Move ${escapeHTML(section.label)} up">↑</button><button type="button" data-section-down="${index}" ${index===sections.length-1 ? "disabled" : ""} aria-label="Move ${escapeHTML(section.label)} down">↓</button></div>`;
    }).join("");
  }
  function renderAll() { renderStats(); renderMedia(); renderCategories(); renderComments(); renderConversations(); renderMembers(); renderSections(); }
  function resetMediaForm() {
    $("mhMediaForm").reset(); $("mhMediaId").value = ""; $("mhMediaOrder").value = "100";
    $("mhMediaStatus").value = "draft"; $("mhMediaVisibility").value = "public";
    $("mhMediaFormTitle").textContent = "Add a media resource"; $("mhSaveMedia").textContent = "Save resource";
    message("mhMediaMessage", "");
  }
  function editMedia(id) {
    const item = media.find(x => x.id === id); if (!item) return;
    $("mhMediaId").value = item.id; $("mhMediaTitle").value = item.title || ""; $("mhMediaKind").value = item.kind || "video";
    $("mhMediaCategory").value = item.categoryId || categories[0]?.id || "general"; $("mhMediaStatus").value = item.status || "draft";
    $("mhMediaVisibility").value = ["public", "members", "admin"].includes(item.visibility) ? item.visibility : "public";
    $("mhYoutubeUrl").value = item.videoUrl || (item.youtubeId ? `https://www.youtube.com/watch?v=${item.youtubeId}` : (["video", "poc"].includes(item.kind) ? item.resourceUrl || "" : ""));
    $("mhResourceUrl").value = item.resourceUrl || ""; $("mhThumbnailUrl").value = item.thumbnailUrl || "";
    $("mhMediaOrder").value = item.order ?? 100; $("mhMediaFeatured").checked = Boolean(item.featured); $("mhMediaDescription").value = item.description || "";
    $("mhMediaFormTitle").textContent = "Edit media resource"; $("mhSaveMedia").textContent = "Update resource";
    $("mhMediaForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  async function saveMedia(event) {
    event.preventDefault();
    const id = $("mhMediaId").value;
    const title = $("mhMediaTitle").value.trim();
    const kind = $("mhMediaKind").value;
    const categoryId = $("mhMediaCategory").value || "general";
    const description = $("mhMediaDescription").value.trim();
    const videoUrlInput = $("mhYoutubeUrl").value.trim();
    const videoUrl = videoUrlInput ? safeHttps(videoUrlInput) : "";
    const resourceUrlInput = $("mhResourceUrl").value.trim();
    const resourceUrl = resourceUrlInput ? safeHttps(resourceUrlInput) : "";
    const thumbnailUrlInput = $("mhThumbnailUrl").value.trim();
    const thumbnailUrl = thumbnailUrlInput ? safeHttps(thumbnailUrlInput) : "";
    const youtubeId = videoUrl ? parseYoutube(videoUrl) : "";

    if (!title) return message("mhMediaMessage", "A title is required.", "bad");
    if (videoUrlInput && !videoUrl) return message("mhMediaMessage", "Video URL must be a valid HTTPS link.", "bad");
    if (resourceUrlInput && !resourceUrl) return message("mhMediaMessage", "Resource URL must be a valid HTTPS link.", "bad");
    if (thumbnailUrlInput && !thumbnailUrl) return message("mhMediaMessage", "Thumbnail URL must be a valid HTTPS link.", "bad");
    if (kind === "video" && !videoUrl) return message("mhMediaMessage", "A video URL is required for video content.", "bad");
    if (kind === "poc" && !videoUrl && !resourceUrl) return message("mhMediaMessage", "Add a video or external resource URL for this POC.", "bad");
    if (kind === "image" && !resourceUrl && !thumbnailUrl) return message("mhMediaMessage", "An HTTPS image URL is required.", "bad");
    if (["pdf", "article", "resource"].includes(kind) && !resourceUrl) return message("mhMediaMessage", "An external resource URL is required for this type.", "bad");

    const payload = {
      title, kind, categoryId, description, status: $("mhMediaStatus").value,
      visibility: $("mhMediaVisibility").value,
      featured: $("mhMediaFeatured").checked, order: Number($("mhMediaOrder").value) || 100,
      youtubeId, videoUrl, resourceUrl, thumbnailUrl,
      updatedAt: serverTimestamp()
    };
    const button = $("mhSaveMedia"); button.disabled = true;
    try {
      const mediaRef = id ? doc(db, "media", id) : doc(collection(db, "media"));
      if (id) {
        await updateDoc(mediaRef, payload);
      } else {
        await setDoc(mediaRef, {
          ...payload, viewCount: 0, likeCount: 0, dislikeCount: 0,
          createdBy: hubUser.uid, createdAt: serverTimestamp()
        });
      }
      message("mhMediaMessage", "Resource saved.", "good");
      resetMediaForm(); await loadAll();
    } catch (error) {
      console.error(error);
      message("mhMediaMessage", `Save failed: ${error.message}`, "bad");
    } finally {
      button.disabled = false;
    }
  }
  async function saveSettings(event) {
    event.preventDefault();
    const title = $("mhSiteTitle").value.trim(); const description = $("mhSiteDescription").value.trim(); const accentColor = $("mhAccentColor").value;
    if (!title) return message("mhSettingsMessage", "Website title is required.", "bad");
    try {
      settings = { ...settings, siteTitle: title, siteDescription: description, accentColor };
      await setDoc(doc(db, "settings", "homepage"), { ...settings, sections: sections.map((s,i) => ({ id:s.id,label:s.label,enabled:s.enabled!==false,order:i })), updatedAt: serverTimestamp(), updatedBy: hubUser.uid }, { merge: true });
      message("mhSettingsMessage", "Website settings saved.", "good");
    } catch (error) { message("mhSettingsMessage", `Settings failed: ${error.message}`, "bad"); }
  }
  async function saveLayout() {
    try {
      sections.forEach((section,index) => section.order = index);
      await setDoc(doc(db, "settings", "homepage"), { ...settings, sections: sections.map(s => ({ id:s.id,label:s.label,enabled:s.enabled!==false,order:s.order })), updatedAt: serverTimestamp(), updatedBy: hubUser.uid }, { merge: true });
      message("mhLayoutMessage", "Homepage layout saved and ready for the public site.", "good");
    } catch (error) { message("mhLayoutMessage", `Layout save failed: ${error.message}`, "bad"); }
  }
  async function publishDrafts() {
    const drafts = media.filter(item => item.status === "draft");
    if (!drafts.length) return setStatus("There are no draft media items to publish.", "good");
    if (!confirm(`Publish ${drafts.length} draft resource(s) to the public Media Hub?`)) return;
    try {
      for (const item of drafts) await updateDoc(doc(db, "media", item.id), { status: "published", updatedAt: serverTimestamp(), publishedAt: serverTimestamp(), publishedBy: hubUser.uid });
      await loadAll();
    } catch (error) { setStatus(`Publishing failed: ${error.message}`, "bad"); }
  }
  async function handleTableAction(event) {
    const target = event.target.closest("[data-mh-edit],[data-mh-delete-media],[data-mh-toggle-publish],[data-mh-toggle-category],[data-mh-delete-category],[data-mh-toggle-comment],[data-mh-delete-comment],[data-mh-toggle-member]");
    if (!target) return;
    try {
      if (target.dataset.mhEdit) editMedia(target.dataset.mhEdit);
      else if (target.dataset.mhDeleteMedia && confirm("Permanently delete this media record?")) {
        await deleteDoc(doc(db, "media", target.dataset.mhDeleteMedia));
      }
      else if (target.dataset.mhTogglePublish) {
        const item = media.find(x => x.id === target.dataset.mhTogglePublish); if (!item) return;
        const next = item.status === "published" ? "draft" : "published";
        await updateDoc(doc(db,"media",item.id), { status: next, updatedAt: serverTimestamp(), ...(next === "published" ? {publishedAt:serverTimestamp(),publishedBy:hubUser.uid} : {}) });
      }
      else if (target.dataset.mhToggleCategory) {
        const item = categories.find(x => x.id === target.dataset.mhToggleCategory); if (!item) return;
        await updateDoc(doc(db,"categories",item.id), { active: item.active === false, updatedAt: serverTimestamp() });
      }
      else if (target.dataset.mhDeleteCategory && confirm("Delete this category? Existing media records will remain.")) await deleteDoc(doc(db,"categories",target.dataset.mhDeleteCategory));
      else if (target.dataset.mhToggleComment) {
        const item = comments.find(x => x.id === target.dataset.mhToggleComment); if (!item) return;
        await updateDoc(doc(db,"comments",item.id), { status: item.status === "visible" ? "hidden" : "visible", moderatedAt: serverTimestamp(), moderatedBy: hubUser.uid });
      }
      else if (target.dataset.mhDeleteComment && confirm("Permanently delete this comment?")) await deleteDoc(doc(db,"comments",target.dataset.mhDeleteComment));
      else if (target.dataset.mhToggleMember) {
        const item = members.find(x => x.id === target.dataset.mhToggleMember); if (!item || item.id === ADMIN_UID) return;
        const next = item.status === "suspended" ? "active" : "suspended";
        if (!confirm(`${next === "suspended" ? "Suspend" : "Restore commenting for"} ${item.email || item.id}?`)) return;
        await updateDoc(doc(db,"users",item.id), { status: next, updatedAt: serverTimestamp() });
      }
      await loadAll();
    } catch (error) { console.error(error); setStatus(`Action failed: ${error.message}`, "bad"); }
  }
  function moveSection(index, direction) {
    const next = index + direction; if (next < 0 || next >= sections.length) return;
    [sections[index],sections[next]] = [sections[next],sections[index]]; sections.forEach((s,i) => s.order=i); renderSections();
  }
  function bindEvents() {
    $("mhHubLoginForm").addEventListener("submit", async event => {
      event.preventDefault(); const button = $("mhHubLoginButton"); button.disabled = true; message("mhGateMessage","Verifying CyberALFA Media Hub admin access…");
      try { await signInWithEmailAndPassword(auth, $("mhHubEmail").value.trim(), $("mhHubPassword").value); $("mhHubPassword").value = ""; }
      catch (error) { message("mhGateMessage", error.code === "auth/invalid-credential" ? "Email or password is incorrect." : `Sign-in failed: ${error.message}`, "error"); }
      finally { button.disabled = false; }
    });
    $("mhHubForgot").addEventListener("click", async () => {
      const email = $("mhHubEmail").value.trim(); if (!email) return message("mhGateMessage","Enter your Media Hub Admin email first.","error");
      try { await sendPasswordResetEmail(auth,email); message("mhGateMessage","If this account exists, a reset email has been sent.","good"); }
      catch (error) { message("mhGateMessage",`Password reset failed: ${error.message}`,"error"); }
    });
    $("mhResendVerification").addEventListener("click",async()=>{try{if(!auth.currentUser||auth.currentUser.uid!==ADMIN_UID)throw new Error("Sign in with the fixed Admin account first.");await sendEmailVerification(auth.currentUser);message("mhGateMessage","Verification email sent.","good");}catch(error){message("mhGateMessage",error.message,"error");}});
    $("mhCheckVerification").addEventListener("click",async()=>{try{if(!auth.currentUser)throw new Error("Sign in again first.");await checkAuthUser(auth.currentUser);}catch(error){message("mhGateMessage",error.message,"error");}});
    $("mhHubSignOut").addEventListener("click",async()=>{await signOut(auth);});
    $("mhDisconnectButton").addEventListener("click",async()=>{await signOut(auth);});
    $("mhRefreshButton").addEventListener("click",()=>loadAll().then(startConversationListListener).catch(error=>setStatus(error.message,"bad")));
    $("mhSyncUsernameRegistry").addEventListener("click", initializeUsernameRegistry);
    $("mhMediaForm").addEventListener("submit",saveMedia);
    $("mhResetMedia").addEventListener("click",resetMediaForm);
    $("mhSettingsForm").addEventListener("submit",saveSettings);
    $("mhCategoryForm").addEventListener("submit",async event=>{
      event.preventDefault();const name=$("mhCategoryName").value.trim();if(!name)return;const id=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)||`category-${Date.now()}`;
      try{await setDoc(doc(db,"categories",id),{name,active:true,order:Number($("mhCategoryOrder").value)||100,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});$("mhCategoryForm").reset();message("mhCategoryMessage","Category created.","good");await loadAll();}catch(error){message("mhCategoryMessage",`Category failed: ${error.message}`,"bad");}
    });
    ["mhSearch","mhFilterStatus","mhFilterKind"].forEach(id=>$(id).addEventListener(id==="mhSearch"?"input":"change",renderMedia));
    ["mhMediaTable","mhCategoryTable","mhCommentsTable","mhMembersTable"].forEach(id=>$(id).addEventListener("click",handleTableAction));
    $("mhPublishDrafts").addEventListener("click",publishDrafts);$("mhSaveLayout").addEventListener("click",saveLayout);
    $("mhConversationSearch").addEventListener("input", renderConversations);
    $("mhConversationStatusFilter").addEventListener("change", renderConversations);
    $("mhConversationsTable").addEventListener("click", event => {
      const deleteButton = event.target.closest("[data-mh-delete-conversation]");
      if (deleteButton) { deleteAdminConversation(deleteButton.dataset.mhDeleteConversation); return; }
      const openButton = event.target.closest("[data-mh-open-conversation]");
      if (openButton) openConversation(openButton.dataset.mhOpenConversation);
    });
    $("mhConversationReplyForm").addEventListener("submit", sendAdminConversationReply);
    $("mhConversationClose").addEventListener("click", changeConversationStatus);
    $("mhConversationDelete").addEventListener("click", () => {
      if (activeConversationId) deleteAdminConversation(activeConversationId);
    });
    $("mhSectionsEditor").addEventListener("change",event=>{const input=event.target.closest("[data-section-enabled]");if(!input)return;const section=sections.find(s=>s.id===input.dataset.sectionEnabled);if(section)section.enabled=input.checked;});
    $("mhSectionsEditor").addEventListener("click",event=>{const up=event.target.closest("[data-section-up]"),down=event.target.closest("[data-section-down]");if(up)moveSection(Number(up.dataset.sectionUp),-1);if(down)moveSection(Number(down.dataset.sectionDown),1);});
    $("mhSectionsEditor").addEventListener("dragstart",event=>{const row=event.target.closest("[data-section-row]");if(!row||event.target.matches("input,button"))return;dragSection=row.dataset.sectionRow;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",dragSection);});
    $("mhSectionsEditor").addEventListener("dragover",event=>{if(event.target.closest("[data-section-row]"))event.preventDefault();});
    $("mhSectionsEditor").addEventListener("drop",event=>{const row=event.target.closest("[data-section-row]");if(!row||!dragSection)return;event.preventDefault();const from=sections.findIndex(s=>s.id===dragSection),to=sections.findIndex(s=>s.id===row.dataset.sectionRow);if(from<0||to<0)return;const [item]=sections.splice(from,1);sections.splice(to,0,item);sections.forEach((s,i)=>s.order=i);dragSection=null;renderSections();});
    $("mhSectionsEditor").addEventListener("dragend",()=>{dragSection=null;});
  }
  async function checkAuthUser(user) {
    const epoch = ++authEpoch;
    const verified = await verifyHubUser(user);
    if (!verified) return;
    if (epoch !== authEpoch) return;
    showWorkspace();
    try { await loadAll(); startConversationListListener(); }
    catch (error) { console.error(error); showGate(error.message,"error"); }
  }
  onAuthStateChanged(auth, user => {
    const epoch = ++authEpoch;
    if (!user) { stopConversationListListener(); stopActiveConversationListener(); hubUser = null; loaded = false; showGate("Sign in with the single approved Media Hub Admin account."); return; }
    if (user.uid !== ADMIN_UID) {
      stopConversationListListener();
      stopActiveConversationListener();
      hubUser = null;
      signOut(auth).catch(console.error);
      showGate("Access denied. This UID is not the one fixed Media Hub administrator.","error");
      return;
    }
    user.reload().then(() => {
      if (epoch !== authEpoch) return;
      const fresh = auth.currentUser || user;
      if (!fresh.emailVerified) { showVerify(fresh); return; }
      checkAuthUser(fresh).catch(error => { console.error(error); showGate(error.message,"error"); });
    }).catch(error => showGate(`Could not refresh Admin account: ${error.message}`,"error"));
  });
  bindEvents();
  return {
    open() { if (hubUser && loaded) { renderAll(); startConversationListListener(); } else if (hubUser) loadAll().then(startConversationListListener).catch(error=>setStatus(error.message,"bad")); },
    async signOut() { if (auth.currentUser) await signOut(auth); },
    async saveDraft() { setStatus("Media Hub changes are saved directly when you submit each form.","good"); },
    async publishDrafts() { await publishDrafts(); },
    hasUnsavedChanges() { return false; }
  };
}
