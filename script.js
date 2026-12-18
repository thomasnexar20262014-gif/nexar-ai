/* =========================================
   NEXAR AI — MAIN SCRIPT
   Fixed horizontal messages + thinking indicator
   ========================================= */

const API_URL = "https://nexar-ai-backend.thomasnexar2026-2014.workers.dev/";

// Support both original kebab-case IDs and camelCase HTML IDs.
const ID_ALIASES = {
  "landing-page": "landingPage",
  "app-page": "appPage",
  "auth-modal": "authModal",
  "auth-form": "authForm",
  "auth-name": "authName",
  "auth-email": "authEmail",
  "auth-password": "authPassword",
  "auth-error": "authError",
  "auth-title": "authTitle",
  "auth-description": "authDescription",
  "auth-submit": "authSubmit",
  "name-label": "authNameLabel",
  "auth-switch": "authSwitchText",
  "chat-form": "chatForm",
  "chat-input": "messageInput",
  "chat-messages": "chatMessages",
  "welcome-screen": "welcomeScreen",
  "history-list": "historyList",
  "user-name": "userName",
  "user-email": "userEmail",
  "user-avatar": "userAvatar",
  "logout-button": "logoutButton",
  "new-chat": "newChatButton",
  "file-input": "fileInput",
  "attach-button": "attachButton",
  "attachment-status": "attachmentStatus",
  "tools-button": "toolsButton",
  "tools-menu": "toolsMenu",
  "web-search-toggle": "webSearchButton",
  "web-search-state": "webSearchState",
  "send-button": "sendButton"
};

const $ = id => {
  const exact = document.getElementById(id);
  if (exact) return exact;

  if (id === "close-auth") {
    return document.querySelector("[data-close-auth]");
  }

  const alias = ID_ALIASES[id];
  return alias ? document.getElementById(alias) : null;
};

// ELEMENTS
const landingPage = $("landing-page");
const appPage = $("app-page");
const authModal = $("auth-modal");
const authForm = $("auth-form");
const authName = $("auth-name");
const authEmail = $("auth-email");
const authPassword = $("auth-password");

const toggleAuthPassword = $("toggleAuthPassword");
toggleAuthPassword?.addEventListener("click", () => {
  if (!authPassword) return;
  const showPassword = authPassword.type === "password";
  authPassword.type = showPassword ? "text" : "password";
  toggleAuthPassword.classList.toggle("is-visible", showPassword);
  toggleAuthPassword.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
  toggleAuthPassword.setAttribute("title", showPassword ? "Hide password" : "Show password");
  toggleAuthPassword.setAttribute("aria-pressed", String(showPassword));
  authPassword.focus();
});

const authError = $("auth-error");

const chatForm = $("chat-form");
const chatInput = $("chat-input");
const chatMessages = $("chat-messages");
const welcomeScreen = $("welcome-screen");
const historyList = $("history-list");

// STATE
let chats = loadChats();
let conversationHistory = [];
let currentChatId = null;
let authMode = "login";
let isSending = false;
let selectedFiles = [];
let webSearchEnabled = false;

// STORAGE
function loadChats() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("nexar_chats") || "[]"
    );
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveChats() {
  localStorage.setItem("nexar_chats", JSON.stringify(chats));
}

// LOCAL GUEST ACCESS — SUPABASE DISCONNECTED
// This is a local demo profile only. It does not create a secure online account.
const GUEST_SESSION_KEY = "nexar_guest_session";

function setAuthMode() {
  authMode = "guest";
  if ($("auth-title")) $("auth-title").textContent = "Welcome to NEXAR AI";
  if ($("auth-description")) $("auth-description").textContent =
    "Enter a display name to continue. Guest access is stored only in this browser.";
  if ($("auth-submit")) $("auth-submit").textContent = "Continue →";

  document.querySelector('label[for="authEmail"]')?.classList.add("hidden");
  if (authEmail) {
    authEmail.classList.add("hidden");
    authEmail.required = false;
  }

  document.querySelector('label[for="authPassword"]')?.classList.add("hidden");
  authPassword?.closest(".password-field")?.classList.add("hidden");
  if (authPassword) {
    authPassword.required = false;
    authPassword.value = "";
  }

  $("authNameLabel")?.classList.remove("hidden");
  if (authName) {
    authName.classList.remove("hidden");
    authName.required = true;
    authName.placeholder = "What should NEXAR call you?";
    authName.autocomplete = "name";
  }

  document.querySelector(".auth-switch-row")?.classList.add("hidden");
  if (authError) authError.textContent = "";
}

function openAuth() {
  if (!authModal) return;
  setAuthMode();
  authModal.classList.remove("hidden");
}

function closeAuth() {
  if (!authModal) return;
  authModal.classList.add("hidden");
  if (authError) authError.textContent = "";
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-open-auth]");
  if (!button) return;
  event.preventDefault();
  openAuth();
});

$("close-auth")?.addEventListener("click", closeAuth);
document.querySelectorAll("[data-close-auth]").forEach(button => button.addEventListener("click", closeAuth));
authModal?.addEventListener("click", event => {
  if (event.target === authModal) closeAuth();
});

if (authForm) authForm.noValidate = true;

function continueAsGuest() {
  const name = authName?.value.trim().slice(0, 40) || "";
  if (!name) {
    if (authError) authError.textContent = "Please enter a display name to continue.";
    authName?.focus();
    return;
  }

  const guest = { name, email: "Guest session" };
  try {
    localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(guest));
  } catch {
    // The workspace can still open for this tab if storage is unavailable.
  }

  try {
    showDashboard(guest);
  } catch (error) {
    console.error("NEXAR guest access failed:", error);
    if (authError) authError.textContent =
      "The workspace could not open. Please refresh and try again.";
  }
}

// Support both clicking Continue and submitting the form with Enter.
$("auth-submit")?.addEventListener("click", event => {
  event.preventDefault();
  continueAsGuest();
});

authForm?.addEventListener("submit", event => {
  event.preventDefault();
  event.stopPropagation();
  continueAsGuest();
});

function showDashboard(user) {
  if (landingPage) {
    landingPage.style.display = "none";
    landingPage.classList.add("hidden");
  }
  closeAuth();
  if (appPage) {
    appPage.removeAttribute("hidden");
    appPage.classList.remove("hidden");
    appPage.classList.add("active");
    appPage.style.display = "flex";
    document.body.classList.add("app-open");
  }
  if ($("user-name")) $("user-name").textContent = user.name || "NEXAR Guest";
  if ($("user-email")) $("user-email").textContent = user.email || "Guest session";
  const initial = (user.name || "N").charAt(0).toUpperCase();
  if ($("user-avatar")) $("user-avatar").textContent = initial;
  if ($("topbar-avatar")) $("topbar-avatar").textContent = initial;
  createNewChat();
  renderHistory();
}

function logout() {
  try { localStorage.removeItem(GUEST_SESSION_KEY); } catch {}
  conversationHistory = [];
  currentChatId = null;
  if (appPage) {
    appPage.classList.add("hidden");
    appPage.classList.remove("active");
    appPage.style.display = "none";
    document.body.classList.remove("app-open");
  }
  if (landingPage) landingPage.style.display = "";
  closeAuth();
}

$("logout-button")?.addEventListener("click", logout);

// Restore this browser's local guest session. No Supabase requests are made.
try {
  const savedGuest = JSON.parse(localStorage.getItem(GUEST_SESSION_KEY) || "null");
  if (savedGuest && typeof savedGuest.name === "string" && savedGuest.name.trim()) {
    showDashboard({ name: savedGuest.name, email: "Guest session" });
  }
} catch {
  try { localStorage.removeItem(GUEST_SESSION_KEY); } catch {}
}

// MARKDOWN FORMATTING
function renderAssistantContent(element, content, isStreaming = false) {
  if (!element) return;

  const text = isStreaming
    ? String(content || "")
    : String(content || "").trim();

  if (
    typeof marked !== "undefined" &&
    typeof DOMPurify !== "undefined"
  ) {
    const html = marked.parse(text, {
      gfm: true,
      breaks: false
    });

    element.innerHTML = DOMPurify.sanitize(html);
    enhanceCodeBlocks(element);
  } else {
    element.textContent = text;
  }
}

function enhanceCodeBlocks(container) {
  if (!container) return;

  container.querySelectorAll("pre code").forEach(code => {
    if (window.hljs && !code.dataset.highlighted) {
      window.hljs.highlightElement(code);
    }

    const pre = code.closest("pre");
    if (!pre || pre.querySelector(".code-copy")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = "Copy";

    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.innerText);
        button.textContent = "Copied!";

        setTimeout(() => {
          button.textContent = "Copy";
        }, 1500);
      } catch {
        button.textContent = "Copy failed";
      }
    });

    pre.appendChild(button);
  });
}

// =========================================
// FIXED MESSAGE STRUCTURE
// Avatar + flexible body + message content
// =========================================

function createMessageElement(sender, extraClass = "") {
  const element = document.createElement("div");
  element.className = `message ${sender} ${extraClass}`.trim();

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = sender === "assistant" ? "∞" : "U";
  avatar.setAttribute(
    "aria-label",
    sender === "assistant" ? "NEXAR AI" : "You"
  );

  const body = document.createElement("div");
  body.className = "message-body";

  const name = document.createElement("div");
  name.className = "message-name";
  name.textContent = sender === "assistant" ? "NEXAR AI" : "You";

  const content = document.createElement("div");
  content.className = "message-content";

  body.append(name, content);
  element.append(avatar, body);

  return { element, content };
}

function addMessageActions(messageElement, answerText) {
  if (!messageElement || messageElement.querySelector(".message-actions")) return;

  const toolbar = document.createElement("div");
  toolbar.className = "message-actions";
  toolbar.setAttribute("aria-label", "Response actions");

  const makeAction = (label, symbol, title, handler) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "message-action";
    button.textContent = symbol;
    button.title = title;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", handler);
    return button;
  };

  const copyButton = makeAction("Copy response", "▢", "Copy response", async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(answerText || ""));
      } else {
        const helper = document.createElement("textarea");
        helper.value = String(answerText || "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        const copied = document.execCommand("copy");
        helper.remove();
        if (!copied) throw new Error("Copy unavailable");
      }
      copyButton.textContent = "✓";
      copyButton.title = "Copied";
      setTimeout(() => {
        copyButton.textContent = "▢";
        copyButton.title = "Copy response";
      }, 1400);
    } catch {
      copyButton.title = "Could not copy. Select the answer and copy it manually.";
    }
  });

  const upButton = makeAction("Helpful response", "＋", "Helpful", () => {
    downButton.classList.remove("selected");
    downButton.setAttribute("aria-pressed", "false");
    const selected = upButton.classList.toggle("selected");
    upButton.setAttribute("aria-pressed", String(selected));
    feedback.textContent = selected ? "Thanks for your feedback." : "";
  });

  const downButton = makeAction("Unhelpful response", "−", "Not helpful", () => {
    upButton.classList.remove("selected");
    upButton.setAttribute("aria-pressed", "false");
    const selected = downButton.classList.toggle("selected");
    downButton.setAttribute("aria-pressed", String(selected));
    feedback.textContent = selected ? "Thanks — we'll use this feedback to improve." : "";
  });

  const feedback = document.createElement("span");
  feedback.className = "message-feedback";
  toolbar.append(copyButton, makeAction("Regenerate response", "↻", "Regenerate response", regenerateLastResponse), upButton, downButton, feedback);
  const body = messageElement.querySelector(".message-body");
  if (body) body.appendChild(toolbar);
}

function regenerateLastResponse() {
  if (isSending || !Array.isArray(conversationHistory) || conversationHistory.length < 2) return;

  const lastAnswer = conversationHistory[conversationHistory.length - 1];
  const lastQuestion = conversationHistory[conversationHistory.length - 2];
  if (lastAnswer?.role !== "assistant" || lastQuestion?.role !== "user" || !lastQuestion.text) return;

  const prompt = lastQuestion.text;
  conversationHistory = conversationHistory.slice(0, -2);
  const visibleMessages = chatMessages?.querySelectorAll(".message");
  if (visibleMessages?.length >= 2) {
    visibleMessages[visibleMessages.length - 1].remove();
    visibleMessages[visibleMessages.length - 2].remove();
  }
  saveCurrentChat();
  sendMessage(prompt);
}

function addMessage(content, sender) {
  const message = createMessageElement(sender);

  if (sender === "assistant") {
    renderAssistantContent(message.content, content);
    addMessageActions(message.element, content);
  } else {
    message.content.textContent = content || "";
  }

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  chatMessages.appendChild(message.element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return message.element;
}

function showWelcome() {
  if (chatMessages) {
    chatMessages.querySelectorAll(".message")
      .forEach(message => message.remove());
  }

  if (welcomeScreen) welcomeScreen.classList.remove("hidden");
}

// =========================================
// ANIMATED THINKING INDICATOR
// =========================================

function showThinkingIndicator() {
  const message = createMessageElement("assistant", "thinking-message");

  message.content.innerHTML = `
    <div class="thinking-indicator">
      <span class="thinking-sparkle" aria-hidden="true">✦</span>
      <span class="thinking-label">Thinking</span>
      <span class="thinking-dots" aria-label="NEXAR AI is thinking">
        <i></i><i></i><i></i>
      </span>
    </div>
  `;

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  chatMessages.appendChild(message.element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return message.element;
}

// CHAT MANAGEMENT
function createNewChat() {
  currentChatId = null;
  conversationHistory = [];
  showWelcome();
}

function openChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  currentChatId = id;
  conversationHistory = Array.isArray(chat.messages)
    ? chat.messages
    : [];

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  chatMessages.querySelectorAll(".message")
    .forEach(message => message.remove());

  conversationHistory.forEach(item => {
    addMessage(
      item.text,
      item.role === "user" ? "user" : "assistant"
    );
  });
}

function renderHistory() {
  if (!historyList) return;

  historyList.innerHTML = "";
  const query = (document.getElementById("historySearch")?.value || "").trim().toLowerCase();

  chats.slice().reverse().forEach(chat => {
    const searchable = [
      chat.title || "",
      ...(Array.isArray(chat.messages) ? chat.messages.map(item => item.text || "") : [])
    ].join(" ").toLowerCase();

    if (query && !searchable.includes(query)) return;

    const button = document.createElement("button");
    button.className = "history-item";
    button.type = "button";
    button.textContent = chat.title || "New Chat";
    button.addEventListener("click", () => openChat(chat.id));
    historyList.appendChild(button);
  });

  if (!historyList.children.length && query) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "No conversations match \"" + query + "\".";
    historyList.appendChild(empty);
  }
}

function saveCurrentChat() {
  if (!conversationHistory.length) return;

  if (!currentChatId) currentChatId = Date.now().toString();

  let chat = chats.find(item => item.id === currentChatId);

  if (!chat) {
    const first = conversationHistory.find(
      item => item.role === "user"
    );

    chat = {
      id: currentChatId,
      title: first ? first.text.slice(0, 35) : "New Chat",
      messages: []
    };

    chats.push(chat);
  }

  chat.messages = [...conversationHistory];
  saveChats();
  renderHistory();
}

// CLEAR HISTORY
function clearChatHistory() {
  if (!confirm(
    "Delete all saved NEXAR AI conversations? This cannot be undone."
  )) return;

  chats = [];
  conversationHistory = [];
  currentChatId = null;

  localStorage.removeItem("nexar_chats");
  renderHistory();
  showWelcome();
}

const historyHeading = document.querySelector(".history-heading");

if (historyHeading && !$("clear-history")) {
  const clearButton = document.createElement("button");

  clearButton.id = "clear-history";
  clearButton.type = "button";
  clearButton.textContent = "Clear";
  clearButton.className = "history-clear-button";
  clearButton.title = "Clear all conversations";

  historyHeading.appendChild(clearButton);
}

$("clear-history")?.addEventListener("click", clearChatHistory);
$("new-chat")?.addEventListener("click", createNewChat);

// STREAM PROCESSOR — resilient Server-Sent Events parsing
function processStreamEvent(eventText) {
  let content = "";
  let finished = false;
  let error = "";

  const dataLines = eventText
    .split(/\r?\n/)
    .filter(line => line.startsWith("data:"))
    .map(line => line.slice(5).replace(/^ /, ""));

  if (!dataLines.length) return { content, finished, error };

  const payload = dataLines.join("\n").trim();
  if (payload === "[DONE]") return { content, finished: true, error };

  try {
    const chunk = JSON.parse(payload);
    if (chunk.error) {
      error = typeof chunk.error === "string"
        ? chunk.error
        : (chunk.error.message || "The AI stream returned an error.");
    }
    // Accept common OpenAI-compatible streaming and non-streaming chunk shapes.
    const delta = chunk.choices?.[0]?.delta?.content
      ?? chunk.choices?.[0]?.message?.content
      ?? chunk.output_text
      ?? chunk.response;
    if (typeof delta === "string") {
      content = delta;
    } else if (Array.isArray(delta)) {
      content = delta.map(part =>
        typeof part === "string" ? part : (typeof part?.text === "string" ? part.text : "")
      ).join("");
    }
    if (chunk.choices?.[0]?.finish_reason || chunk.done === true) finished = true;
  } catch {
    error = "NEXAR AI received an unreadable response from its AI service.";
  }

  return { content, finished, error };
}

// EMAIL DRAFTING — NEXAR BOT prepares drafts but never sends them automatically.
function getEmailDraftRequest(text) {
  const asksToWrite = /\b(write|draft|compose|create|prepare)\b/i.test(text);
  const mentionsEmail = /\b(email|e-mail)\b/i.test(text);
  if (!asksToWrite || !mentionsEmail) return null;
  // Stop at common email TLDs so a missing space before words like "with" cannot become part of the address.\n  const recipient = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.(?:co\.uk|co\.in|com|org|net|edu|gov|mil|int|in|uk|us|ca|au|de|fr|jp|io|ai|app|dev|tech|info|biz|me|xyz|online|site|store|cloud|gg|tv|news|email|pro|name|museum|travel)/i)?.[0] || "";
  return { recipient };
}

function parseEmailDraft(text) {
  const cleaned = String(text || "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try {
    const value = JSON.parse(cleaned);
    if (value && typeof value.subject === "string" && typeof value.body === "string") return value;
  } catch {}
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const value = JSON.parse(match[0]);
      if (value && typeof value.subject === "string" && typeof value.body === "string") return value;
    } catch {}
  }
  return null;
}

// NEXAR MEMORY 1.0 — optional, user-managed browser memory
const NEXAR_MEMORY_KEY = "nexar_memory_v1";
const NEXAR_MEMORY_ENABLED_KEY = "nexar_memory_enabled_v1";
function getNexarMemories() {
  try {
    const value = JSON.parse(localStorage.getItem(NEXAR_MEMORY_KEY) || "[]");
    return Array.isArray(value) ? value.filter(x => typeof x === "string").slice(0, 10) : [];
  } catch { return []; }
}
function getMemoryEnhancedPrompt(message) {
  if (localStorage.getItem(NEXAR_MEMORY_ENABLED_KEY) !== "true") return message;
  const memories = getNexarMemories();
  if (!memories.length) return message;
  return "User-approved saved memories (use only when relevant):\n" +
    memories.map((item, index) => (index + 1) + ". " + item).join("\n") +
    "\n\nCurrent user message: " + message;
}
function renderNexarMemoryList(list, status) {
  const memories = getNexarMemories();
  list.replaceChildren();
  if (!memories.length) {
    const empty = document.createElement("p");
    empty.textContent = "No memories saved yet.";
    list.appendChild(empty);
  }
  memories.forEach((memory, index) => {
    const row = document.createElement("div");
    row.className = "nexar-memory-item";
    const value = document.createElement("span");
    value.textContent = memory;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      const current = getNexarMemories();
      current.splice(index, 1);
      localStorage.setItem(NEXAR_MEMORY_KEY, JSON.stringify(current));
      renderNexarMemoryList(list, status);
    });
    row.append(value, remove);
    list.appendChild(row);
  });
  const count = document.getElementById("nexarMemoryCount");
  if (count) count.textContent = memories.length + "/10";
}
function openNexarMemory() {
  let modal = document.getElementById("nexarMemoryModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "nexarMemoryModal";
    modal.className = "nexar-memory-overlay";
    modal.innerHTML = "<section class='nexar-memory-card' role='dialog' aria-modal='true'><button type='button' id='nexarMemoryClose' class='nexar-memory-close'>×</button><div class='nexar-memory-mark'>∞</div><h2>NEXAR Memory</h2><p>Save useful details NEXAR BOT can use in future chats on this browser.</p><label class='nexar-memory-toggle'><input id='nexarMemoryEnabled' type='checkbox'> Enable memory</label><p class='nexar-memory-privacy'>Memory is off until enabled. Saved details stay in this browser. When enabled, relevant memories are included with your chat message for the AI to use. Never save passwords, private contact details or secrets.</p><label for='nexarMemoryInput'>Add a memory</label><textarea id='nexarMemoryInput' maxlength='180' rows='3' placeholder='Example: I prefer simple step-by-step explanations.'></textarea><button type='button' id='nexarMemoryAdd' class='nexar-memory-add'>Save memory</button><div class='nexar-memory-list-heading'>Saved memories <span id='nexarMemoryCount'></span></div><div id='nexarMemoryList' class='nexar-memory-list'></div><button type='button' id='nexarMemoryClear' class='nexar-memory-clear'>Clear all memories</button><p id='nexarMemoryStatus' aria-live='polite'></p></section>";
    document.body.appendChild(modal);
    const list = modal.querySelector("#nexarMemoryList");
    const status = modal.querySelector("#nexarMemoryStatus");
    modal.querySelector("#nexarMemoryClose").addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("open"); });
    modal.querySelector("#nexarMemoryEnabled").addEventListener("change", event => {
      localStorage.setItem(NEXAR_MEMORY_ENABLED_KEY, String(event.target.checked));
    });
    modal.querySelector("#nexarMemoryAdd").addEventListener("click", () => {
      const input = modal.querySelector("#nexarMemoryInput");
      const value = input.value.trim().replace(/\s+/g, " ");
      const items = getNexarMemories();
      if (!value) { status.textContent = "Type a memory first."; return; }
      if (items.length >= 10) { status.textContent = "Maximum 10 memories. Remove one first."; return; }
      if (items.some(item => item.toLowerCase() === value.toLowerCase())) { status.textContent = "That memory is already saved."; return; }
      items.push(value);
      localStorage.setItem(NEXAR_MEMORY_KEY, JSON.stringify(items));
      input.value = "";
      status.textContent = "Saved in this browser.";
      renderNexarMemoryList(list, status);
    });
    modal.querySelector("#nexarMemoryClear").addEventListener("click", () => {
      if (!confirm("Clear every NEXAR memory saved in this browser?")) return;
      localStorage.removeItem(NEXAR_MEMORY_KEY);
      status.textContent = "All memories cleared from this browser.";
      renderNexarMemoryList(list, status);
    });
    const style = document.createElement("style");
    style.textContent = ".nexar-memory-overlay{display:none;position:fixed;inset:0;z-index:5000;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.8)}.nexar-memory-overlay.open{display:flex}.nexar-memory-card{position:relative;width:min(520px,100%);max-height:90vh;overflow:auto;padding:26px;background:#111722;color:#f4f6fa;border:1px solid #343b48;border-radius:20px}.nexar-memory-close{position:absolute;right:14px;top:10px;background:transparent;color:white;border:0;font-size:28px}.nexar-memory-mark{color:#baff45;font-size:34px}.nexar-memory-card p{color:#aab3c2;font-size:13px;line-height:1.6}.nexar-memory-privacy{padding:10px;background:rgba(186,255,69,.07);border-radius:10px}.nexar-memory-toggle{display:flex;gap:10px;align-items:center;margin:16px 0}.nexar-memory-card label[for=nexarMemoryInput]{display:block;margin:14px 0 7px}.nexar-memory-card textarea{width:100%;padding:12px;background:#090d14;color:white;border:1px solid #343b48;border-radius:10px}.nexar-memory-add,.nexar-memory-clear{margin-top:10px;padding:10px 14px;border-radius:9px}.nexar-memory-add{background:#baff45;color:#10150a;border:0;font-weight:bold}.nexar-memory-clear{background:transparent;color:#ffaaaa;border:1px solid #744}.nexar-memory-list-heading{display:flex;justify-content:space-between;margin-top:20px;font-weight:bold}.nexar-memory-item{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #343b48;font-size:13px}.nexar-memory-item span{overflow-wrap:anywhere}.nexar-memory-item button{background:transparent;color:#ffaaaa;border:0}";
    document.head.appendChild(style);
  }
  const enabled = modal.querySelector("#nexarMemoryEnabled");
  enabled.checked = localStorage.getItem(NEXAR_MEMORY_ENABLED_KEY) === "true";
  renderNexarMemoryList(modal.querySelector("#nexarMemoryList"), modal.querySelector("#nexarMemoryStatus"));
  modal.classList.add("open");
}
function initNexarMemory() {
  const newChat = document.getElementById("newChatButton");
  if (!newChat || document.getElementById("nexarMemoryButton")) return;
  const button = document.createElement("button");
  button.id = "nexarMemoryButton";
  button.type = "button";
  button.className = "sidebar-link";
  button.textContent = "🧠 NEXAR Memory";
  button.addEventListener("click", openNexarMemory);
  newChat.insertAdjacentElement("afterend", button);
}
initNexarMemory();

// SEND MESSAGE
async function sendMessage(userText) {
  const typedText = (userText || "").trim();
  const fileNames = selectedFiles.map(file => file.name);

  const text = typedText || (
    fileNames.length
      ? "Please read and analyze the attached file(s)."
      : ""
  );

  if (!text || !chatInput || !chatMessages || isSending) return;

  const requestFiles = selectedFiles.slice();
  const emailDraftRequest = getEmailDraftRequest(text);
  const aiRequestMessage = emailDraftRequest
    ? "Create a complete email draft based on this user's request. If the user provided a subject, use that subject exactly (only trim surrounding spaces); do not replace it. If no subject was provided, create a clear, suitable subject. Write the email body to the specified recipient and match the requested tone and purpose. Return ONLY valid JSON with exactly two string fields: subject and body. Do not include markdown fences or extra text. Do not send the email. User request: " + text
    : text;
  const memoryEnhancedMessage = getMemoryEnhancedPrompt(aiRequestMessage);

  const visibleText = fileNames.length
    ? text + "\n\n📎 " + fileNames.join(", ")
    : text;

  isSending = true;

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  addMessage(visibleText, "user");

  chatInput.value = "";
  chatInput.disabled = true;

  const sendButton = $("send-button");
  if (sendButton) sendButton.disabled = true;

  const thinking = showThinkingIndicator();
  let output = null;
  let reply = "";

  const previousHistory = conversationHistory
    .slice(-16)
    .map(item => ({
      role: item.role === "assistant" ? "model" : "user",
      text: item.text
    }));

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: memoryEnhancedMessage,
        history: previousHistory,
        files: requestFiles.map(file => ({
          name: file.name,
          type: file.type,
          text: file.text
        })),
        webSearch: webSearchEnabled
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      throw new Error(
        errorData.error || "Server error: " + response.status
      );
    }

    if (!response.body) {
      throw new Error("Streaming is not supported by this response.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let finished = false;

    while (!finished) {
      const { value, done } = await reader.read();

      buffer += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true });

      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || "";

      for (const event of events) {
        const result = processStreamEvent(event);

        if (result.error) throw new Error(result.error);

        if (result.content) {
          reply += result.content;

          if (!output) {
            const message = createMessageElement("assistant");
            output = message.element;
            output._nexarContent = message.content;

            thinking.replaceWith(output);
          }

          renderAssistantContent(output._nexarContent, reply, true);
          chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        if (result.finished) {
          finished = true;
          break;
        }
      }

      if (done) break;
    }

    if (buffer.trim()) {
      const result = processStreamEvent(buffer);
      if (result.error) throw new Error(result.error);
      reply += result.content;

      if (result.content && !output) {
        const message = createMessageElement("assistant");
        output = message.element;
        output._nexarContent = message.content;

        thinking.replaceWith(output);
      }

      if (output && result.content) {
        renderAssistantContent(output._nexarContent, reply, true);
      }
    }

    if (!reply.trim()) {
      throw new Error("The AI returned an empty response.");
    }

    if (emailDraftRequest) {
      const draft = parseEmailDraft(reply);
      if (draft) {
        window.NEXARGmailPrefill?.({
          to: emailDraftRequest.recipient,
          subject: draft.subject.trim(),
          body: draft.body.trim()
        });
        reply = "I've written your email draft and placed it in the Gmail composer below. " +
          (emailDraftRequest.recipient
            ? "Recipient: " + emailDraftRequest.recipient + ". "
            : "Add the recipient's email address in the To field. ") +
          "Please review the subject and message carefully. It has NOT been sent.";
      } else {
        reply = "I couldn't format the email draft correctly this time. Please ask me to draft it again, or use the Gmail composer below.";
      }
    }

    if (!output) {
      const message = createMessageElement("assistant");
      output = message.element;
      output._nexarContent = message.content;

      thinking.replaceWith(output);
    }

    renderAssistantContent(output._nexarContent, reply, false);
    addMessageActions(output, reply);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    conversationHistory.push(
      { role: "user", text },
      { role: "assistant", text: reply }
    );

    conversationHistory = conversationHistory.slice(-20);
    selectedFiles = [];
    updateAttachmentStatus();
    saveCurrentChat();
    window.NEXARVoice?.handleReply(reply);

  } catch (error) {
    console.error("NEXAR AI error:", error);

    const visibleError = "NEXAR AI couldn't finish this response. " + (error?.message || "Please try again.");
    if (output?._nexarContent) {
      output._nexarContent.textContent = visibleError;
      output.classList.add("message-error");
    } else {
      thinking.classList.remove("thinking-message");
      const thinkingContent = thinking.querySelector(".message-content");
      if (thinkingContent) thinkingContent.textContent = visibleError;
    }

  } finally {
    isSending = false;

    chatInput.disabled = false;
    if (sendButton) sendButton.disabled = false;

    chatInput.focus();
  }
}

// CHAT FORM
chatForm?.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(chatInput.value);
});

// SUGGESTED PROMPTS
document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    const prompt = button.dataset.prompt;
    if (prompt) sendMessage(prompt);
  });
});

// FILE ATTACHMENTS
const fileInput = $("file-input");
const attachButton = $("attach-button");
const attachmentStatus = $("attachment-status");
const toolsButton = $("tools-button");
const toolsMenu = $("tools-menu");
const webSearchToggle = $("web-search-toggle");
const webSearchState = $("web-search-state");

function updateAttachmentStatus() {
  if (!attachmentStatus) return;

  if (!selectedFiles.length) {
    attachmentStatus.textContent = "";
    return;
  }

  attachmentStatus.textContent =
    "📎 " + selectedFiles.length + " file(s) ready";
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) {
    throw new Error("PDF reader could not load. Refresh the page and try again.");
  }

  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await window.pdfjsLib.getDocument({ data }).promise;
  const pages = [];

  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    pages.push(content.items.map(item => item.str).join(" "));
  }

  return pages.join("\n\n");
}

async function extractDocxText(file) {
  if (!window.mammoth) {
    throw new Error("DOCX reader could not load. Refresh the page and try again.");
  }

  const result = await window.mammoth.extractRawText({
    arrayBuffer: await file.arrayBuffer()
  });

  return result.value || "";
}

async function readAttachedFile(file) {
  const maxFileBytes = 5 * 1024 * 1024;

  if (file.size > maxFileBytes) {
    throw new Error(
      file.name + " is larger than 5 MB. Please choose a smaller file."
    );
  }

  const extension = file.name.split(".").pop().toLowerCase();
  let text;

  if (extension === "pdf") {
    text = await extractPdfText(file);
  } else if (extension === "docx") {
    text = await extractDocxText(file);
  } else if (
    ["txt", "md", "csv", "json", "html", "xml", "log"].includes(extension)
  ) {
    text = await file.text();
  } else {
    throw new Error("Unsupported file type: " + file.name);
  }

  if (!String(text).trim()) {
    throw new Error(
      "No readable text was found in " + file.name +
      ". Scanned PDFs and image-only files are not supported yet."
    );
  }

  return {
    name: file.name,
    type: file.type || extension,
    text: String(text).slice(0, 30000)
  };
}

attachButton?.addEventListener("click", () => fileInput?.click());

fileInput?.addEventListener("change", async () => {
  const incoming = Array.from(fileInput.files || []);
  if (!incoming.length) return;

  if (selectedFiles.length + incoming.length > 5) {
    alert("You can attach up to 5 files per message.");
    fileInput.value = "";
    return;
  }

  if (attachmentStatus) {
    attachmentStatus.textContent = "Reading files…";
  }

  try {
    for (const file of incoming) {
      const extracted = await readAttachedFile(file);
      selectedFiles.push(extracted);
    }

    updateAttachmentStatus();
  } catch (error) {
    alert(error.message || "Could not read that file.");
    updateAttachmentStatus();
  } finally {
    fileInput.value = "";
  }
});

// COMPOSER PLUS MENU
const moreActionsButton = document.getElementById("moreActionsButton");
const composerActionsMenu = document.getElementById("composerActionsMenu");

moreActionsButton?.addEventListener("click", event => {
  event.stopPropagation();
  if (!composerActionsMenu) return;
  const opening = composerActionsMenu.classList.contains("hidden");
  composerActionsMenu.classList.toggle("hidden", !opening);
  moreActionsButton.setAttribute("aria-expanded", String(opening));
  if (!opening) {
    toolsMenu?.classList.add("hidden");
    toolsButton?.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("click", event => {
  if (
    composerActionsMenu &&
    moreActionsButton &&
    !composerActionsMenu.contains(event.target) &&
    !moreActionsButton.contains(event.target)
  ) {
    composerActionsMenu.classList.add("hidden");
    moreActionsButton.setAttribute("aria-expanded", "false");
  }
});

[attachButton, document.getElementById("imageAttachButton"),
 document.getElementById("voiceInputButton"),
 document.getElementById("speakReplyButton"),
 document.getElementById("stopSpeakingButton")].forEach(button => {
  button?.addEventListener("click", () => {
    composerActionsMenu?.classList.add("hidden");
    moreActionsButton?.setAttribute("aria-expanded", "false");
  });
});

// TOOLS MENU
toolsButton?.addEventListener("click", () => {
  if (!toolsMenu) return;

  const opening = toolsMenu.classList.contains("hidden");
  toolsMenu.classList.toggle("hidden", !opening);
  toolsButton.setAttribute("aria-expanded", String(opening));
});

document.addEventListener("click", event => {
  if (
    toolsMenu &&
    toolsButton &&
    !toolsMenu.contains(event.target) &&
    !toolsButton.contains(event.target)
  ) {
    toolsMenu.classList.add("hidden");
    toolsButton.setAttribute("aria-expanded", "false");
  }
});

// WEB SEARCH TOGGLE
webSearchToggle?.addEventListener("click", () => {
  webSearchEnabled = !webSearchEnabled;

  webSearchToggle.setAttribute(
    "aria-pressed",
    String(webSearchEnabled)
  );

  webSearchToggle.classList.toggle("selected", webSearchEnabled);

  if (webSearchState) {
    webSearchState.textContent = webSearchEnabled ? "On" : "Off";
  }
});

// TOOL PROMPTS
document.querySelectorAll("[data-tool-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    const prompt = button.dataset.toolPrompt;

    if (prompt && chatInput) {
      chatInput.value = prompt;
      chatInput.focus();
    }

    toolsMenu?.classList.add("hidden");
    toolsButton?.setAttribute("aria-expanded", "false");
  });
});

// KEYBOARD SHORTCUT
chatInput?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm?.requestSubmit();
  }
});

// INITIAL SETUP
renderHistory();

if (chatMessages) showWelcome();

// Supabase restores authenticated sessions below.

// =========================================
// NEXAR CHAT LAYOUT SAFETY FIX
// Horizontal message layout + thinking dots
// =========================================

(() => {
  const style = document.createElement("style");
  style.id = "nexar-chat-layout-fix";

  style.textContent = `
    #chatMessages .message {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      gap: 13px;
      width: 100%;
      min-width: 0;
    }

    #chatMessages .message-avatar {
      flex: 0 0 32px;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    #chatMessages .message-body {
      flex: 1 1 auto;
      min-width: 0;
      width: 0;
      overflow-wrap: anywhere;
    }

    #chatMessages .message-content {
      min-width: 0;
      max-width: 100%;
      overflow-wrap: anywhere;
    }

    #chatMessages .message-content pre {
      max-width: 100%;
      overflow-x: auto;
    }

    #chatMessages .thinking-indicator {
      display: inline-flex;
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
      width: auto;
      white-space: nowrap;
    }

    #chatMessages .thinking-indicator .thinking-sparkle,
    #chatMessages .thinking-indicator .thinking-label {
      display: inline-block;
      flex: 0 0 auto;
      width: auto;
      height: auto;
      line-height: 1.4;
    }

    #chatMessages .thinking-indicator .thinking-dots {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 4px;
      width: auto;
      height: auto;
    }

    #chatMessages .thinking-indicator .thinking-dots i {
      display: block;
      flex: 0 0 5px;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--green, #baff45);
      animation: nexar-thinking-dot 1.2s infinite ease-in-out;
    }

    #chatMessages .thinking-indicator .thinking-dots i:nth-child(2) {
      animation-delay: .15s;
    }

    #chatMessages .thinking-indicator .thinking-dots i:nth-child(3) {
      animation-delay: .3s;
    }

    @keyframes nexar-thinking-dot {
      0%, 60%, 100% {
        opacity: .35;
        transform: translateY(0);
      }

      30% {
        opacity: 1;
        transform: translateY(-4px);
      }
    }
  `;

  document.head.appendChild(style);
})();

/* =========================================
   NEXAR AI — IMAGE STUDIO UPGRADE
   Image History + Regenerate + Download
   Cloudflare Workers AI — FLUX.1 schnell
========================================= */

(() => {
  const imageButton = document.getElementById("imageStudioButton");
  const workspace = document.querySelector(".workspace-main");
  const chatScroll = document.getElementById("chatScroll");
  const composer = document.querySelector(".composer-area");
  const agentPanel = document.getElementById("agentPanel");

  if (!imageButton || !workspace || !chatScroll || !composer) return;

  const DB_NAME = "NEXAR_Image_Studio";
  const STORE_NAME = "images";
  const MAX_HISTORY = 30;

  let db = null;
  let currentPrompt = "";

  // DATABASE
  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("Your browser does not support image storage."));
        return;
      }

      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = event => {
        const database = event.target.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, {
            keyPath: "id"
          });
        }
      };

      request.onsuccess = () => {
        db = request.result;
        resolve(db);
      };

      request.onerror = () => reject(request.error);
    });
  }

  function saveImage(record) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);

      store.put(record);

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function getImages() {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => {
        resolve(
          request.result.sort((a, b) => b.createdAt - a.createdAt)
        );
      };

      request.onerror = () => reject(request.error);
    });
  }

  function deleteImage(id) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).delete(id);

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function trimHistory() {
    const images = await getImages();

    if (images.length <= MAX_HISTORY) return;

    for (const image of images.slice(MAX_HISTORY)) {
      await deleteImage(image.id);
    }
  }

  // STYLES
  const imageCSS = document.createElement("style");

  imageCSS.textContent = `
    .nexar-image-studio {
      display: none;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 35px 22px;
      color: #f5f7fb;
    }

    .nexar-image-inner {
      width: 100%;
      max-width: 900px;
      margin: 0 auto;
    }

    .nexar-image-inner h1 {
      font-size: clamp(27px, 5vw, 42px);
      margin: 10px 0;
      font-weight: 800;
    }

    .nexar-image-inner p {
      color: #9aa5b4;
      line-height: 1.6;
    }

    .nexar-image-prompt {
      width: 100%;
      min-height: 125px;
      resize: vertical;
      padding: 17px;
      margin-top: 24px;
      color: white;
      background: #121824;
      border: 1px solid rgba(255,255,255,.13);
      border-radius: 14px;
      font: inherit;
      outline: none;
      box-sizing: border-box;
    }

    .nexar-image-prompt:focus {
      border-color: #baff45;
    }

    .nexar-image-generate {
      margin-top: 14px;
      padding: 13px 22px;
      border: 0;
      border-radius: 10px;
      color: #090b10;
      background: #baff45;
      font-weight: 800;
      cursor: pointer;
    }

    .nexar-image-generate:disabled {
      opacity: .55;
      cursor: wait;
    }

    .nexar-image-status {
      margin-top: 15px;
      color: #baff45;
      font-size: 13px;
    }

    .nexar-image-result {
      display: none;
      margin-top: 25px;
      padding: 12px;
      background: #121824;
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 16px;
    }

    .nexar-image-result img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 10px;
    }

    .nexar-image-download,
    .nexar-image-regenerate {
      display: inline-block;
      margin: 14px 8px 0 0;
      padding: 11px 18px;
      border: 0;
      border-radius: 9px;
      background: #baff45;
      color: #090b10;
      font-weight: 800;
      text-decoration: none;
      cursor: pointer;
    }

    .nexar-image-regenerate {
      background: #202b3b;
      color: white;
      border: 1px solid rgba(255,255,255,.15);
    }

    .nexar-image-examples {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 15px;
    }

    .nexar-image-examples button {
      padding: 9px 12px;
      color: #cbd3df;
      background: #151c28;
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 20px;
      cursor: pointer;
    }

    .nexar-history-section {
      margin-top: 45px;
      padding-top: 25px;
      border-top: 1px solid rgba(255,255,255,.1);
    }

    .nexar-history-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
    }

    .nexar-history-heading h2 {
      font-size: 22px;
      margin: 0;
    }

    .nexar-history-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 15px;
    }

    .nexar-history-card {
      overflow: hidden;
      background: #121824;
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 13px;
    }

    .nexar-history-card img {
      display: block;
      width: 100%;
      aspect-ratio: 1;
      object-fit: cover;
      cursor: pointer;
    }

    .nexar-history-info {
      padding: 10px;
    }

    .nexar-history-prompt {
      color: #b8c1ce;
      font-size: 12px;
      line-height: 1.5;
      height: 36px;
      overflow: hidden;
    }

    .nexar-history-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }

    .nexar-history-actions button,
    .nexar-history-actions a {
      flex: 1;
      text-align: center;
      padding: 7px;
      font-size: 11px;
      border: 1px solid rgba(255,255,255,.12);
      border-radius: 7px;
      background: #202b3b;
      color: white;
      text-decoration: none;
      cursor: pointer;
    }

    .nexar-history-empty {
      padding: 25px;
      color: #8994a4;
      text-align: center;
      background: #121824;
      border-radius: 12px;
    }

    .nexar-history-clear {
      background: transparent;
      border: 1px solid rgba(255,255,255,.15);
      color: #ff8c8c;
      padding: 8px 12px;
      border-radius: 8px;
      cursor: pointer;
    }

    @media(max-width:600px) {
      .nexar-image-studio {
        padding: 22px 14px;
      }

      .nexar-history-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `;

  document.head.appendChild(imageCSS);

  // PANEL
  const panel = document.createElement("section");
  panel.className = "nexar-image-studio";

  panel.innerHTML = `
    <div class="nexar-image-inner">

      <div style="color:#baff45;font-size:12px;font-weight:800;letter-spacing:2px">
        ✦ NEXAR CREATIVE STUDIO
      </div>

      <h1>Create anything.</h1>

      <p>
        Turn your imagination into AI-generated artwork,
        logos, gaming posters, thumbnails and wallpapers.
      </p>

      <textarea
        class="nexar-image-prompt"
        id="nexarImagePrompt"
        maxlength="2048"
        placeholder="Describe the image you want..."
      ></textarea>

      <div class="nexar-image-examples">
        <button type="button" data-example="A futuristic luxury sports car in a rainy neon city at night, cinematic photography">Luxury car</button>
        <button type="button" data-example="A premium futuristic technology company logo, infinity symbol, black background, neon green accents">AI logo</button>
        <button type="button" data-example="A dramatic street racing game thumbnail, rainy night, cinematic lights">Gaming thumbnail</button>
        <button type="button" data-example="A beautiful futuristic city at sunset, ultra detailed digital artwork">Wallpaper</button>
      </div>

      <button
        class="nexar-image-generate"
        id="nexarGenerateImage"
        type="button"
      >
        ✨ Generate image
      </button>

      <div
        class="nexar-image-status"
        id="nexarImageStatus"
        aria-live="polite"
      ></div>

      <div class="nexar-image-result" id="nexarImageResult">
        <img id="nexarGeneratedImage" alt="Your AI-generated image">

        <a
          class="nexar-image-download"
          id="nexarImageDownload"
          download="nexar-ai-image.jpg"
        >↓ Download image</a>

        <button
          class="nexar-image-regenerate"
          id="nexarRegenerateImage"
          type="button"
        >↻ Regenerate</button>
      </div>

      <section class="nexar-history-section">
        <div class="nexar-history-heading">
          <h2>🖼 Image History</h2>
          <button class="nexar-history-clear" id="nexarClearImages">
            Clear history
          </button>
        </div>

        <div class="nexar-history-grid" id="nexarHistoryGrid">
          <div class="nexar-history-empty">Loading image history...</div>
        </div>
      </section>

    </div>
  `;

  chatScroll.insertAdjacentElement("afterend", panel);

  const promptInput = panel.querySelector("#nexarImagePrompt");
  const generateButton = panel.querySelector("#nexarGenerateImage");
  const status = panel.querySelector("#nexarImageStatus");
  const result = panel.querySelector("#nexarImageResult");
  const preview = panel.querySelector("#nexarGeneratedImage");
  const download = panel.querySelector("#nexarImageDownload");
  const regenerateButton = panel.querySelector("#nexarRegenerateImage");
  const historyGrid = panel.querySelector("#nexarHistoryGrid");
  const clearHistoryButton = panel.querySelector("#nexarClearImages");

  // NAVIGATION
  function showImageStudio() {
    chatScroll.style.display = "none";
    composer.style.display = "none";

    if (agentPanel) agentPanel.style.display = "none";

    panel.style.display = "block";
    imageButton.classList.add("active");

    const title = document.getElementById("modeTitle");
    const subtitle = document.getElementById("modeSubtitle");
    const icon = document.getElementById("modeIcon");

    if (title) title.textContent = "Image Studio";
    if (subtitle) subtitle.textContent = "Create with AI";
    if (icon) icon.textContent = "▧";

    renderHistory();
  }

  function hideImageStudio() {
    panel.style.display = "none";
    chatScroll.style.display = "";
    composer.style.display = "";

    if (agentPanel) agentPanel.style.display = "";

    imageButton.classList.remove("active");
  }

  imageButton.addEventListener("click", showImageStudio);

  document.querySelectorAll(".sidebar-link").forEach(button => {
    if (button !== imageButton) {
      button.addEventListener("click", hideImageStudio);
    }
  });

  // EXAMPLE PROMPTS
  panel.querySelectorAll("[data-example]").forEach(button => {
    button.addEventListener("click", () => {
      promptInput.value = button.dataset.example;
      promptInput.focus();
    });
  });

  // SHOW IMAGE
  function displayImage(image, prompt) {
    currentPrompt = prompt;
    promptInput.value = prompt;

    preview.src = image;
    download.href = image;

    result.style.display = "block";
    result.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  // HISTORY GALLERY
  async function renderHistory() {
    if (!db) return;

    try {
      const images = await getImages();

      historyGrid.innerHTML = "";

      if (!images.length) {
        historyGrid.innerHTML = `
          <div class="nexar-history-empty">
            Your generated images will appear here.
          </div>
        `;
        return;
      }

      images.forEach(image => {
        const card = document.createElement("article");
        card.className = "nexar-history-card";

        const img = document.createElement("img");
        img.src = image.data;
        img.alt = "Generated NEXAR artwork";
        img.loading = "lazy";

        img.addEventListener("click", () => {
          displayImage(image.data, image.prompt);
          status.textContent = "✓ Previous image opened.";
        });

        const info = document.createElement("div");
        info.className = "nexar-history-info";

        const prompt = document.createElement("div");
        prompt.className = "nexar-history-prompt";
        prompt.textContent = image.prompt;

        const actions = document.createElement("div");
        actions.className = "nexar-history-actions";

        const view = document.createElement("button");
        view.textContent = "View";
        view.type = "button";

        view.addEventListener("click", () => {
          displayImage(image.data, image.prompt);
          status.textContent = "✓ Previous image opened.";
        });

        const regenerate = document.createElement("button");
        regenerate.textContent = "↻ Again";
        regenerate.type = "button";

        regenerate.addEventListener("click", () => {
          promptInput.value = image.prompt;
          currentPrompt = image.prompt;
          generateImage();
        });

        const save = document.createElement("a");
        save.textContent = "Download";
        save.href = image.data;
        save.download = "nexar-ai-image.jpg";

        actions.append(view, regenerate, save);
        info.append(prompt, actions);
        card.append(img, info);
        historyGrid.appendChild(card);
      });

    } catch (error) {
      console.error("NEXAR history error:", error);
      historyGrid.innerHTML = `
        <div class="nexar-history-empty">
          Could not load image history.
        </div>
      `;
    }
  }

  // IMAGE GENERATION
  async function generateImage() {
    const prompt = promptInput.value.trim();

    if (!prompt) {
      status.textContent = "Please describe the image first.";
      return;
    }

    generateButton.disabled = true;
    regenerateButton.disabled = true;

    generateButton.textContent = "⏳ Creating your image...";
    status.textContent =
      "NEXAR is creating your artwork. Please wait...";

    result.style.display = "none";

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action: "generate_image",
          prompt
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.image) {
        throw new Error(
          data.error || "Image generation failed."
        );
      }

      displayImage(data.image, prompt);

      // SAVE TO DATABASE
      try {
        await saveImage({
          id: Date.now().toString() + Math.random().toString(16).slice(2),
          prompt,
          data: data.image,
          createdAt: Date.now()
        });

        await trimHistory();
        await renderHistory();

        status.textContent = "✓ Image generated and saved to history!";

      } catch (storageError) {
        console.error("Image storage error:", storageError);
        status.textContent =
          "✓ Image generated! But browser storage failed: " +
          storageError.message;
      }

    } catch (error) {
      console.error("NEXAR Image Studio:", error);
      status.textContent =
        "Could not generate image: " + error.message;

    } finally {
      generateButton.disabled = false;
      regenerateButton.disabled = false;
      generateButton.textContent = "✨ Generate image";
    }
  }

  generateButton.addEventListener("click", generateImage);

  regenerateButton.addEventListener("click", () => {
    if (currentPrompt) {
      promptInput.value = currentPrompt;
    }

    generateImage();
  });

  // CLEAR IMAGE HISTORY
  clearHistoryButton.addEventListener("click", async () => {
    if (!confirm("Delete all saved generated images?")) return;

    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).clear();

      transaction.oncomplete = () => {
        renderHistory();
        status.textContent = "Image history cleared.";
      };

      transaction.onerror = () => {
        status.textContent = "Could not clear image history.";
      };

    } catch (error) {
      status.textContent = "Storage error: " + error.message;
    }
  });

  // START DATABASE
  openDatabase()
    .then(() => renderHistory())
    .catch(error => {
      console.error("NEXAR image database:", error);
      historyGrid.innerHTML = `
        <div class="nexar-history-empty">
          Image history storage is unavailable in this browser.
        </div>
      `;
    });

})();

/* =========================================
   NEXAR AI — VOICE CONVERSATIONS
   Free browser speech recognition + speech
========================================= */

(() => {
  const micButton = document.getElementById("voiceInputButton");
  const speakButton = document.getElementById("speakReplyButton");
  const stopButton = document.getElementById("stopSpeakingButton");
  const messageInput = document.getElementById("messageInput");
  const chatMessages = document.getElementById("chatMessages");
  const chatForm = document.getElementById("chatForm");

  if (!micButton || !speakButton || !stopButton ||
      !messageInput || !chatMessages || !chatForm) {
    console.warn("NEXAR Voice: Required HTML elements not found.");
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  let recognition = null;
  let isListening = false;
  let voiceConversationActive = false;
  let waitingForReply = false;
  let restartAfterSpeech = false;

  function setVoiceButtonState() {
    if (voiceConversationActive) {
      micButton.textContent = isListening ? "🔴" : "🎙";
      micButton.title = isListening
        ? "Listening — click to end voice conversation"
        : "Voice conversation is active — click to stop";
      micButton.setAttribute("aria-label", micButton.title);
      micButton.classList.add("voice-active");
    } else {
      micButton.textContent = "🎙";
      micButton.title = "Start voice conversation";
      micButton.setAttribute("aria-label", micButton.title);
      micButton.classList.remove("voice-active");
    }
  }

  function speakText(text, resumeListening = false) {
    if (!("speechSynthesis" in window)) {
      if (resumeListening) startListening();
      return;
    }

    const cleanText = String(text || "")
      .replace(/```[\s\S]*?```/g, " Code block omitted. ")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[#*_~`]/g, " ")
      .replace(/<[^>]*>/g, " ")
      .trim();

    if (!cleanText) {
      if (resumeListening) startListening();
      return;
    }

    speechSynthesis.cancel();

    // Choose the most natural English voice available in this browser.
    // Voice options come from Chrome / the operating system; no paid API is used.
    const availableVoices = speechSynthesis.getVoices();
    const englishVoices = availableVoices.filter(voice =>
      /^en(-|_)/i.test(voice.lang || "")
    );
    const preferredVoice = englishVoices
      .map(voice => {
        const name = (voice.name || "").toLowerCase();
        const lang = (voice.lang || "").toLowerCase();
        let score = 0;
        if (lang === "en-in" || lang === "en_in") score += 30;
        else if (lang.startsWith("en-gb") || lang.startsWith("en-us")) score += 18;
        if (/natural|neural|online|premium/.test(name)) score += 50;
        if (/google/.test(name)) score += 25;
        if (/microsoft/.test(name)) score += 20;
        if (/enhanced|premium/.test(name)) score += 20;
        if (/compact|basic/.test(name)) score -= 20;
        return { voice, score };
      })
      .sort((a, b) => b.score - a.score)[0]?.voice;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = preferredVoice?.lang || "en-IN";
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.rate = 0.96;
    utterance.pitch = 1.02;
    utterance.volume = 1;

    utterance.onend = () => {
      if (resumeListening && voiceConversationActive) startListening();
    };
    utterance.onerror = () => {
      if (resumeListening && voiceConversationActive) startListening();
    };

    speechSynthesis.speak(utterance);
  }

  function startListening() {
    if (!voiceConversationActive || !recognition || isListening || waitingForReply) return;
    try {
      recognition.start();
    } catch (error) {
      console.warn("NEXAR Voice could not restart listening:", error);
    }
  }

  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isListening = true;
      setVoiceButtonState();
    };

    recognition.onresult = event => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (!transcript || !voiceConversationActive) return;

      waitingForReply = true;
      messageInput.value = transcript;
      messageInput.focus();

      // Send the spoken message automatically, then speak the AI response.
      sendMessage(transcript);
    };

    recognition.onerror = event => {
      console.warn("NEXAR Voice input error:", event.error);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        voiceConversationActive = false;
        waitingForReply = false;
        alert("Please allow microphone access in Chrome to use voice conversations.");
      } else if (event.error === "no-speech" && voiceConversationActive) {
        // The recognition session will restart when it ends.
      }
      setVoiceButtonState();
    };

    recognition.onend = () => {
      isListening = false;
      setVoiceButtonState();
      if (voiceConversationActive && !waitingForReply) {
        window.setTimeout(startListening, 350);
      }
    };
  }

  micButton.addEventListener("click", () => {
    if (!SpeechRecognition) {
      alert("Voice conversations need speech recognition. Please use Google Chrome.");
      return;
    }

    if (voiceConversationActive) {
      voiceConversationActive = false;
      waitingForReply = false;
      restartAfterSpeech = false;
      recognition.stop();
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      setVoiceButtonState();
      return;
    }

    voiceConversationActive = true;
    waitingForReply = false;
    setVoiceButtonState();

    try {
      recognition.start();
    } catch (error) {
      voiceConversationActive = false;
      setVoiceButtonState();
      alert("Could not start the microphone. Check Chrome's microphone permission.");
      console.error(error);
    }
  });

  // Called by sendMessage after a complete assistant reply is received.
  window.NEXARVoice = {
    handleReply(reply) {
      if (!voiceConversationActive) return;
      waitingForReply = false;
      speakText(reply, true);
    },
    speakLatest() {
      const replies = chatMessages.querySelectorAll(".message.assistant");
      const latestReply = replies[replies.length - 1];
      if (!latestReply) {
        alert("NEXAR BOT has not replied yet.");
        return;
      }
      speakText(latestReply.innerText, false);
    },
    stop() {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      voiceConversationActive = false;
      waitingForReply = false;
      if (recognition && isListening) recognition.stop();
      setVoiceButtonState();
    }
  };

  speakButton.addEventListener("click", () => {
    window.NEXARVoice.speakLatest();
  });

  stopButton.addEventListener("click", () => {
    window.NEXARVoice.stop();
  });

  console.log("NEXAR Voice Conversations initialized.");
})();



/* =========================================
   NEXAR AI — MULTI-DASHBOARD INTEGRATION
   Dashboard navigation + free Text-to-Speech
========================================= */

(() => {
  const dashboardIds = {
    assistant: "chatDashboard",
    bot: "chatDashboard",
    agent: "chatDashboard",
    image: "chatDashboard",
    video: "videoDashboard",
    audio: "audioDashboard",
    music: "musicDashboard",
    "url-converter": "urlConverterDashboard",
    documents: "documentsDashboard",
    code: "codeDashboard",
    writing: "writingDashboard",
    translator: "translatorDashboard"
  };

  const dashboardTitles = {
    assistant: ["AI Assistant", "Your intelligent workspace", "∞"],
    bot: ["NEXAR BOT", "Your AI companion", "∞"],
    agent: ["Agent Mode", "Let NEXAR work through tasks", "✦"],
    image: ["Image Studio", "Create images with AI", "▧"],
    video: ["Video Studio", "AI video creation", "▶"],
    audio: ["Audio Studio", "Text-to-speech tools", "♫"],
    music: ["Music Studio", "Explore music creation", "♫"],
    "url-converter": ["URL Converter", "Convert direct media links to MP4 or MP3", "⇩"],
    documents: ["Document Studio", "Read and understand documents", "▤"],
    code: ["Code Studio", "Build and understand code", "</>"],
    writing: ["Writing Studio", "Create and improve writing", "✎"],
    translator: ["Translator", "Translate between languages", "文"]
  };

  const app = document.getElementById("appPage");
  const sidebar = document.getElementById("sidebar");

  const title = document.getElementById("modeTitle");
  const subtitle = document.getElementById("modeSubtitle");
  const icon = document.getElementById("modeIcon");

  if (!app) return;

  // Make the workspace visible after login.
  const originalShowDashboard = window.showDashboard;

  // Dashboard navigation.
  function openDashboard(mode, clickedButton) {
    const targetId = dashboardIds[mode];
    if (!targetId) return;

    const target = document.getElementById(targetId);
    if (!target) {
      console.warn("NEXAR dashboard not found:", targetId);
      return;
    }

    document.querySelectorAll(".dashboard-view").forEach(view => {
      view.classList.remove("active");
      view.classList.add("hidden");
    });

    target.classList.remove("hidden");
    target.classList.add("active");

    // The original Image Studio is injected into the chat workspace.
    const imagePanel = document.querySelector(".nexar-image-studio");
    const chatScroll = document.getElementById("chatScroll");
    const composer = document.querySelector(".composer-area");
    if (mode === "image") {
      if (imagePanel) imagePanel.style.display = "block";
      if (chatScroll) chatScroll.style.display = "none";
      if (composer) composer.style.display = "none";
    } else if (imagePanel) {
      imagePanel.style.display = "none";
      if (chatScroll) chatScroll.style.display = "";
      if (composer) composer.style.display = "";
    }

    document.querySelectorAll(
      "[data-dashboard-target], [data-mode]"
    ).forEach(button => {
      button.classList.remove("active");
    });

    if (clickedButton) {
      clickedButton.classList.add("active");
    }

    const botPermissionsPanel = document.getElementById("botPermissionsPanel");
    if (botPermissionsPanel) {
      botPermissionsPanel.classList.toggle("hidden", mode !== "bot");
    }

    const details = dashboardTitles[mode] || dashboardTitles.assistant;

    if (title) title.textContent = details[0];
    if (subtitle) subtitle.textContent = details[1];
    if (icon) icon.textContent = details[2];

    if (window.innerWidth <= 650) {
      sidebar?.classList.remove("open");
    }
  }

  // Connect dashboard sidebar buttons.
  document.querySelectorAll("[data-dashboard-target]").forEach(button => {
    button.addEventListener("click", () => {
      openDashboard(button.dataset.dashboardTarget, button);
    });
  });

  // Connect chat modes.
  document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
      const mode = button.dataset.mode;
      openDashboard(mode, button);
    });
  });

  // Workspace buttons.
  document.getElementById("workspaceHome")?.addEventListener("click", () => {
    openDashboard("assistant");
  });

  document.getElementById("homeLink")?.addEventListener("click", () => {
    openDashboard("assistant");
  });

  // Mobile sidebar controls.
  document.getElementById("openSidebar")?.addEventListener("click", () => {
    sidebar?.classList.add("open");
  });

  document.getElementById("closeSidebar")?.addEventListener("click", () => {
    sidebar?.classList.remove("open");
  });

  // New chat buttons.
  document.getElementById("newChatTopButton")?.addEventListener("click", () => {
    if (typeof createNewChat === "function") createNewChat();
    openDashboard("assistant");
  });

  // Make the image dashboard open the existing Image Studio.
  document.querySelectorAll("[data-open-image-studio]").forEach(button => {
    button.addEventListener("click", () => {
      document.getElementById("imageStudioButton")?.click();
    });
  });

  // =====================================
  // NEXAR TEXT-TO-MP3 — LOCAL KOKORO TTS
  // Runs inference in the browser; no paid API.
  // =====================================
  const speechText = document.getElementById("speechText");
  const speechVoice = document.getElementById("speechVoice");
  const generateSpeech = document.getElementById("generateSpeechButton");
  const stopSpeech = document.getElementById("stopSpeechButton");
  const speechResult = document.getElementById("speechResult");
  const speechAudioOutput = document.getElementById("speechAudioOutput");
  const speechCharCount = document.getElementById("speechCharCount");

  let nexarTTS = null;
  let speechStopped = false;
  let currentSpeechUrl = null;

  speechText?.addEventListener("input", () => {
    if (speechCharCount) speechCharCount.textContent = speechText.value.length + " / 1,800 characters";
  });

  function setSpeechStatus(message) {
    if (speechResult) speechResult.textContent = message;
  }

  function loadExternalScript(src, globalName) {
    return new Promise((resolve, reject) => {
      if (window[globalName]) return resolve(window[globalName]);
      const existing = document.querySelector('script[data-nexar-lib="' + globalName + '"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window[globalName]), {once:true});
        existing.addEventListener("error", () => reject(new Error("Could not load MP3 encoder.")), {once:true});
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.dataset.nexarLib = globalName;
      script.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error("MP3 encoder did not initialize."));
      script.onerror = () => reject(new Error("Could not download the MP3 encoder. Check your connection."));
      document.head.appendChild(script);
    });
  }

  async function getNexarTTS() {
    if (nexarTTS) return nexarTTS;
    setSpeechStatus("Loading the local speech engine for the first time…");
    const module = await import("https://esm.sh/kokoro-js@1.2.1?bundle");
    const KokoroTTS = module.KokoroTTS;
    if (!KokoroTTS) throw new Error("The speech engine could not be initialized.");
    nexarTTS = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8",
      device: "wasm"
    });
    return nexarTTS;
  }

  function encodeMp3(floatAudio, sampleRate, lamejs) {
    const encoder = new lamejs.Mp3Encoder(1, sampleRate, 128);
    const samples = new Int16Array(floatAudio.length);
    for (let i = 0; i < floatAudio.length; i++) {
      const sample = Math.max(-1, Math.min(1, floatAudio[i]));
      samples[i] = sample < 0 ? sample * 32768 : sample * 32767;
    }
    const chunks = [];
    for (let i = 0; i < samples.length; i += 1152) {
      const chunk = encoder.encodeBuffer(samples.subarray(i, i + 1152));
      if (chunk.length) chunks.push(new Uint8Array(chunk));
    }
    const last = encoder.flush();
    if (last.length) chunks.push(new Uint8Array(last));
    return new Blob(chunks, {type:"audio/mpeg"});
  }

  generateSpeech?.addEventListener("click", async () => {
    const text = (speechText?.value || "").trim();
    if (!text) return setSpeechStatus("Please enter some text first.");
    if (text.length > 1800) return setSpeechStatus("Please keep your text under 1,800 characters.");
    speechStopped = false;
    generateSpeech.disabled = true;
    if (speechAudioOutput) {
      speechAudioOutput.classList.add("hidden");
      speechAudioOutput.innerHTML = "";
    }
    if (currentSpeechUrl) {
      URL.revokeObjectURL(currentSpeechUrl);
      currentSpeechUrl = null;
    }

    try {
      const tts = await getNexarTTS();
      if (speechStopped) return;
      setSpeechStatus("Generating natural AI speech on your device…");
      const result = await tts.generate(text, {voice: speechVoice?.value || "af_heart"});
      if (speechStopped) return;
      if (!result?.audio || !result?.sampling_rate) throw new Error("The speech model returned no audio.");
      setSpeechStatus("Preparing your MP3 file…");
      const lamejs = await loadExternalScript("https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js", "lamejs");
      const mp3Blob = encodeMp3(result.audio, result.sampling_rate, lamejs);
      currentSpeechUrl = URL.createObjectURL(mp3Blob);

      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "metadata";
      audio.src = currentSpeechUrl;
      audio.style.width = "100%";
      const download = document.createElement("a");
      download.href = currentSpeechUrl;
      download.download = "nexar-ai-speech.mp3";
      download.className = "speech-download-button";
      download.textContent = "⬇ Download MP3";
      download.setAttribute("aria-label", "Download generated speech as an MP3 file");
      download.type = "application/octet-stream";
      if (speechAudioOutput) {
        speechAudioOutput.classList.remove("hidden");
        const caption = document.createElement("p");
        caption.className = "speech-output-caption";
        caption.textContent = "Your MP3 is ready. Use the green button to save it to your device.";
        speechAudioOutput.append(audio, download, caption);
      }
      setSpeechStatus("Your MP3 is ready. Listen below or download it.");
    } catch (error) {
      console.error("NEXAR Text-to-MP3 error:", error);
      setSpeechStatus("Could not create MP3: " + (error?.message || "Unknown error") + ". Please refresh and try again.");
    } finally {
      generateSpeech.disabled = false;
    }
  });

  stopSpeech?.addEventListener("click", () => {
    speechStopped = true;
    const player = speechAudioOutput?.querySelector("audio");
    if (player) player.pause();
    if (generateSpeech) generateSpeech.disabled = false;
    setSpeechStatus("Stopped. You can generate another MP3 whenever you're ready.");
  });

  // =====================================
  // VIDEO STUDIO — AGNES VIDEO 2.5 FLASH
  // =====================================

  const videoGenerateButton = document.getElementById("generateVideoButton");
  const videoPromptInput = document.getElementById("videoPrompt");
  const videoResultBox = document.getElementById("videoResult");
  const videoDurationInput = document.getElementById("videoDuration");
  const videoRatioInput = document.getElementById("videoRatio");
  const videoStyleInput = document.getElementById("videoStyle");

  const waitForVideoCheck = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

  function showVideoMessage(message) {
    if (!videoResultBox) return;
    videoResultBox.replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    videoResultBox.appendChild(paragraph);
  }

  async function checkGeneratedVideo(videoId) {
    const maxChecks = 60;

    for (let check = 0; check < maxChecks; check++) {
      await waitForVideoCheck(15000);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "check_video",
          videoId
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success !== true) {
        throw new Error(data.error || "Could not check video progress.");
      }

      const status = String(data.status || "processing").toLowerCase();
      const progress = Number(data.progress);
      const progressText = Number.isFinite(progress)
        ? ` (${Math.max(0, Math.min(100, progress))}% )`
        : "";

      if (status === "completed") {
        const videoUrl = String(data.videoUrl || "");

        if (!videoUrl || !/^https:\/\//i.test(videoUrl)) {
          throw new Error("WaveSpeed completed the video but did not return a secure video link.");
        }

        videoResultBox.replaceChildren();
        const message = document.createElement("p");
        message.textContent = "Your video is ready!";
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = videoUrl;
        video.style.width = "100%";
        video.style.maxWidth = "760px";
        video.style.borderRadius = "14px";
        videoResultBox.append(message, video);

        const link = document.createElement("a");
        link.href = videoUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open video in a new tab";
        link.style.display = "inline-block";
        link.style.marginTop = "12px";
        videoResultBox.appendChild(link);
        return;
      }

      if (["failed", "cancelled", "timeout", "deleted"].includes(status)) {
        throw new Error(data.error || `WaveSpeed video task ended with status: ${status}.`);
      }

      showVideoMessage(`Your video is processing${progressText}. This can take several minutes. Please keep this page open.`);
    }

    throw new Error("Video generation is taking longer than expected. Your task may still be processing; try again later.");
  }

  videoGenerateButton?.addEventListener("click", async () => {
    const prompt = videoPromptInput?.value.trim() || "";

    if (!prompt) {
      showVideoMessage("Please describe the video you want first.");
      videoPromptInput?.focus();
      return;
    }

    const seconds = String(videoDurationInput?.value || "5");
    const aspect_ratio = videoRatioInput?.value || "16:9";
    const style = videoStyleInput?.value || "cinematic";
    const styledPrompt = `${prompt}. Visual style: ${style}. Smooth natural motion, coherent scene, polished composition.`;

    videoGenerateButton.disabled = true;
    videoGenerateButton.textContent = "Submitting video…";
    showVideoMessage("Sending your request to WaveSpeedAI Wan 2.2. This request may use account credits.");

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_video",
          prompt: styledPrompt,
          duration: Number(seconds),
          size: aspect_ratio === "9:16" ? "480*832" : "832*480"
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success !== true || !data.videoId) {
        throw new Error(data.error || "Could not start video generation.");
      }

      showVideoMessage("Your request is accepted. Video generation is starting…");

      await checkGeneratedVideo(data.videoId);
    } catch (error) {
      showVideoMessage(error.message || "Something went wrong while creating the video.");
    } finally {
      videoGenerateButton.disabled = false;
      videoGenerateButton.textContent = "✦ Generate video";
    }
  });

  // The plus-menu shortcut opens the existing Video Studio dashboard.
  document.getElementById("createVideoButton")?.addEventListener("click", () => {
    document.getElementById("composerActionsMenu")?.classList.add("hidden");
    document.getElementById("moreActionsButton")?.setAttribute("aria-expanded", "false");
    document.querySelector('[data-dashboard-target="video"]')?.click();
  });

  // =====================================
  // LYRICS TO MUSIC — MUSICAPI FREE TRIAL
  // The API key stays in the Cloudflare Worker, never in this file.
  // =====================================
  (() => {
    const lyricsInput = document.getElementById("musicLyrics");
    const genreInput = document.getElementById("musicGenre");
    const languageInput = document.getElementById("musicLanguage");
    const moodInput = document.getElementById("musicMood");
    const vocalInput = document.getElementById("musicVocal");
    const generateButton = document.getElementById("generateMusicButton");
    const copyButton = document.getElementById("copyMusicBriefButton");
    const result = document.getElementById("musicResult");
    if (!lyricsInput || !generateButton || !copyButton || !result) return;
    const tags = () => [
      genreInput?.value || "Pop",
      languageInput?.value === "Keep the language of the supplied lyrics" ? "" : (languageInput?.value || "") + " lyrics",
      moodInput?.value || "Energetic and uplifting",
      vocalInput?.value || "Expressive lead vocals",
      "catchy melody, professional arrangement, clear studio-quality production"
    ].filter(Boolean).join(", ");
    function buildMusicBrief() {
      const lyrics = lyricsInput.value.trim();
      return lyrics ? "Style: " + tags() + "\n\nLyrics:\n" + lyrics : "";
    }
    copyButton.addEventListener("click", async () => {
      const brief = buildMusicBrief();
      if (!brief) { result.textContent = "Please add your lyrics first."; lyricsInput.focus(); return; }
      try {
        await navigator.clipboard.writeText(brief);
        result.textContent = "Your song lyrics and style brief have been copied.";
      } catch {
        result.textContent = "Clipboard access was blocked. Select and copy your lyrics manually.";
      }
    });
    async function pollSong(taskId) {
      for (let attempt = 0; attempt < 24; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 15000));
        const response = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "check_music", taskId })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "Could not check song status.");
        const audioUrls = Array.isArray(data.audioUrls) ? data.audioUrls : (data.audioUrl ? [data.audioUrl] : []);
        if (data.status === "succeeded" && audioUrls.length) {
          result.replaceChildren();
          const heading = document.createElement("p");
          heading.textContent = "Your songs are ready!";
          result.appendChild(heading);
          audioUrls.forEach((url, index) => {
            const wrapper = document.createElement("div");
            wrapper.className = "music-track-result";
            const label = document.createElement("p");
            label.textContent = "Version " + (index + 1);
            const audio = document.createElement("audio");
            audio.controls = true;
            audio.preload = "none";
            audio.src = url;
            audio.style.width = "100%";
            const link = document.createElement("a");
            link.href = url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Download version " + (index + 1);
            wrapper.append(label, audio, link);
            result.appendChild(wrapper);
          });
          return;
        }
        if (data.status === "failed") throw new Error(data.error || "Song generation failed. No successful track was returned.");
        result.textContent = "Creating your song… " + (data.status || "processing") + ". Checking again in 15 seconds.";
      }
      throw new Error("This song is taking longer than expected. The task may still be running; please try again later.");
    }
    generateButton.addEventListener("click", async () => {
      const lyrics = lyricsInput.value.trim();
      if (!lyrics) { result.textContent = "Please add your lyrics first."; lyricsInput.focus(); return; }
      if (lyrics.length > 5000) { result.textContent = "Lyrics must be 5,000 characters or fewer."; return; }
      const approved = window.confirm(
        "FREE TRIAL ONLY: MusicAPI charges 20 credits per generation request and usually returns two song versions. NEXAR allows only the available signup-trial allowance (up to 3 requests) and blocks balances above 75 credits. It will never buy credits or subscribe. Continue only with a parent or guardian's permission."
      );
      if (!approved) return;
      generateButton.disabled = true;
      generateButton.textContent = "♫ Checking trial…";
      result.textContent = "Checking your MusicAPI trial credits…";
      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "generate_music", lyrics, tags: tags() })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "MusicAPI could not accept the request.");
        result.textContent = "Request accepted using the free-trial allowance. Creating up to two versions…";
        await pollSong(data.taskId);
      } catch (error) {
        result.textContent = "Music error: " + (error.message || "Please try again.");
      } finally {
        generateButton.disabled = false;
        generateButton.textContent = "♫ Generate song";
      }
    });
  })();

  // =====================================
  // URL CONVERTER — browser-based MP4 / MP3
  // Supports direct CORS-enabled media URLs and local media files.
  // Browser memory and source-site permissions still apply.
  // =====================================

  (() => {
    const convertButton = document.getElementById("convertUrlButton");
    const urlInput = document.getElementById("videoUrlInput");
    const fileInput = document.getElementById("mediaFileInput");
    const fileNameLabel = document.getElementById("mediaFileName");
    const formatSelect = document.getElementById("videoFormat");
    const result = document.getElementById("urlConverterResult");
    if (!convertButton || !urlInput || !fileInput || !formatSelect || !result) return;

    let ffmpegInstance = null;
    let ffmpegLoadPromise = null;
    let activeObjectUrl = null;
    let activeProgressUpdate = null;

    const mimeExtensions = {
      "video/mp4":"mp4", "video/webm":"webm", "video/quicktime":"mov",
      "video/x-matroska":"mkv", "video/x-msvideo":"avi",
      "audio/mpeg":"mp3", "audio/mp3":"mp3", "audio/wav":"wav",
      "audio/x-wav":"wav", "audio/mp4":"m4a", "audio/aac":"aac",
      "audio/ogg":"ogg", "audio/flac":"flac"
    };
    const supportedExtensions = ["mp4","webm","mov","m4v","mp3","wav","m4a","aac","ogg","flac","mkv","avi"];

    function showConverterMessage(message) {
      result.replaceChildren();
      const paragraph = document.createElement("p");
      paragraph.textContent = message;
      result.appendChild(paragraph);
    }

    function safeInputUrl(value) {
      let url;
      try { url = new URL(value); }
      catch { throw new Error("Enter a valid direct media URL."); }
      if (!["https:","http:"].includes(url.protocol) || url.username || url.password) {
        throw new Error("Only public HTTP or HTTPS media links are supported.");
      }
      const host = url.hostname.toLowerCase();
      const privateHost =
        host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
        /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host) || host === "0.0.0.0" || host === "::1";
      if (privateHost) throw new Error("Local network addresses cannot be used.");
      return url;
    }

    function extensionFrom(name, mimeType) {
      const match = String(name || "").match(/\.([a-z0-9]{2,5})$/i);
      const ext = (match?.[1] || mimeExtensions[String(mimeType || "").split(";")[0].toLowerCase()] || "").toLowerCase();
      if (!supportedExtensions.includes(ext)) {
        throw new Error("Unsupported media type. Use MP4, WebM, MOV, MKV, AVI, MP3, WAV, M4A, AAC, OGG or FLAC media.");
      }
      return ext;
    }

    async function loadFfmpeg() {
      if (ffmpegInstance) return ffmpegInstance;
      if (ffmpegLoadPromise) return ffmpegLoadPromise;
      ffmpegLoadPromise = (async () => {
        showConverterMessage("Loading the free browser converter (about 31 MB). This happens only on the first conversion.");
        const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
          import("https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js"),
          import("https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js")
        ]);
        const ffmpeg = new FFmpeg();
        const coreBase = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";
        const ffmpegBase = "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm";
        await ffmpeg.load({
          classWorkerURL: await toBlobURL(ffmpegBase + "/worker.js", "text/javascript"),
          coreURL: await toBlobURL(coreBase + "/ffmpeg-core.js", "text/javascript"),
          wasmURL: await toBlobURL(coreBase + "/ffmpeg-core.wasm", "application/wasm")
        });
        ffmpeg.on("progress", ({ progress }) => {
          if (typeof activeProgressUpdate === "function" && Number.isFinite(progress)) {
            activeProgressUpdate(Math.max(0, Math.min(99, Math.round(progress * 100))));
          }
        });
        ffmpegInstance = ffmpeg;
        return ffmpeg;
      })();
      try { return await ffmpegLoadPromise; }
      catch (error) {
        ffmpegLoadPromise = null;
        throw new Error("The converter could not load. Check your connection and try again. " + (error?.message || ""));
      }
    }

    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (file) {
        urlInput.value = "";
        if (fileNameLabel) fileNameLabel.textContent = "Selected: " + file.name + " (" + (file.size / (1024 * 1024)).toFixed(1) + " MB)";
      } else if (fileNameLabel) {
        fileNameLabel.textContent = "No file selected. You can use a URL or a local file.";
      }
    });
    urlInput.addEventListener("input", () => {
      if (urlInput.value.trim() && fileInput.files?.length) {
        fileInput.value = "";
        if (fileNameLabel) fileNameLabel.textContent = "Using the URL above.";
      }
    });

    convertButton.addEventListener("click", async () => {
      const selectedFile = fileInput.files?.[0] || null;
      const urlValue = urlInput.value.trim();
      const outputFormat = formatSelect.value === "mp3" ? "mp3" : "mp4";
      if (!selectedFile && !urlValue) {
        showConverterMessage("Paste a direct media-file URL or choose a media file from your device.");
        urlInput.focus();
        return;
      }

      let mediaUrl = null;
      let inputExtension = "";
      let inputBytes;
      let sourceName = "";

      try {
        if (selectedFile) {
          sourceName = selectedFile.name;
          inputExtension = extensionFrom(selectedFile.name, selectedFile.type);
        } else {
          mediaUrl = safeInputUrl(urlValue);
        }
      } catch (error) {
        showConverterMessage(error.message);
        return;
      }

      convertButton.disabled = true;
      convertButton.textContent = "Preparing converter…";
      try {
        const ffmpegReady = loadFfmpeg();
        ffmpegReady.catch(() => {});

        if (selectedFile) {
          showConverterMessage("Reading " + selectedFile.name + " from your device…");
          inputBytes = new Uint8Array(await selectedFile.arrayBuffer());
        } else {
          showConverterMessage("Connecting to the media URL…");
          const response = await fetch(mediaUrl.href, { method: "GET", mode: "cors" });
          if (!response.ok) throw new Error("The media server returned HTTP " + response.status + ".");
          const contentType = (response.headers.get("content-type") || "").toLowerCase();
          if (contentType.includes("text/html")) throw new Error("That link opens a webpage, not a direct media-file URL.");
          if (!response.body) throw new Error("This browser could not read the media response.");

          const pathPart = mediaUrl.pathname.split("/").pop() || "";
          const urlExtension = (pathPart.match(/\.([a-z0-9]{2,5})$/i) || [])[1];
          inputExtension = extensionFrom(urlExtension ? "media." + urlExtension : "", contentType);
          sourceName = pathPart || "downloaded-media." + inputExtension;

          const reader = response.body.getReader();
          const chunks = [];
          let received = 0;
          const total = Number(response.headers.get("content-length") || 0);
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.byteLength;
            if (total > 0) {
              const percent = Math.min(99, Math.round(received / total * 100));
              showConverterMessage("Downloading media… " + percent + "% (" + (received / 1048576).toFixed(1) + " MB)");
            } else {
              showConverterMessage("Downloading media… " + (received / 1048576).toFixed(1) + " MB");
            }
          }
          if (!received) throw new Error("The media URL returned an empty file.");
          inputBytes = new Uint8Array(received);
          let offset = 0;
          for (const chunk of chunks) {
            inputBytes.set(chunk, offset);
            offset += chunk.byteLength;
          }
        }

        if (!inputBytes?.length) throw new Error("The selected media file is empty.");
        const inputName = "nexar_input." + inputExtension;
        const outputName = "nexar_converted." + outputFormat;
        const ffmpeg = await ffmpegReady;
        showConverterMessage("Preparing media (" + (inputBytes.byteLength / 1048576).toFixed(1) + " MB)…");
        await ffmpeg.writeFile(inputName, inputBytes);
        inputBytes = null;

        activeProgressUpdate = percent => showConverterMessage("Converting in your browser… " + percent + "%");
        showConverterMessage("Converting to " + outputFormat.toUpperCase() + "…");
        if (outputFormat === "mp3") {
          await ffmpeg.exec(["-i", inputName, "-vn", "-map", "0:a:0", "-c:a", "libmp3lame", "-b:a", "192k", outputName]);
        } else {
          await ffmpeg.exec(["-i", inputName, "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "27", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", outputName]);
        }

        const outputData = await ffmpeg.readFile(outputName);
        const outputBlob = new Blob([outputData], { type: outputFormat === "mp3" ? "audio/mpeg" : "video/mp4" });
        if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
        activeObjectUrl = URL.createObjectURL(outputBlob);

        result.replaceChildren();
        const done = document.createElement("p");
        done.textContent = "Conversion complete! Your " + outputFormat.toUpperCase() + " file is ready.";
        const download = document.createElement("a");
        download.href = activeObjectUrl;
        download.download = "nexar_" + (outputFormat === "mp3" ? "audio.mp3" : "video.mp4");
        download.textContent = "↓ Download " + download.download;
        download.className = "converter-download-link";
        result.append(done, download);
      } catch (error) {
        const message = error?.message || "Conversion failed.";
        const corsHint = /failed to fetch|networkerror|cors/i.test(message)
          ? " The source website may block browser access (CORS), or the link may not be a direct media file."
          : "";
        const memoryHint = /memory|allocation|out of bounds|abort/i.test(message)
          ? " This file may be too large for the memory available in your browser."
          : "";
        showConverterMessage(message + corsHint + memoryHint + " Try a direct media link or a smaller file you have permission to use.");
      } finally {
        activeProgressUpdate = null;
        convertButton.disabled = false;
        convertButton.textContent = "↓ Convert media";
      }
    });
  })();

  // =====================================
  // DOCUMENT STUDIO
  // =====================================

  (() => {
    const fileInput = document.getElementById("documentInput");
    const readButton = document.getElementById("readDocumentButton");
    const summarizeButton = document.getElementById("summarizeDocumentButton");
    const clearButton = document.getElementById("clearDocumentButton");
    const copyButton = document.getElementById("copyDocumentButton");
    const downloadButton = document.getElementById("downloadDocumentButton");
    const result = document.getElementById("documentResult");
    const fileName = document.getElementById("documentFileName");
    const selectedFile = document.getElementById("documentSelectedFile");
    const previewMeta = document.getElementById("documentPreviewMeta");
    const dropZone = document.getElementById("documentDropZone");
    let extractedDocument = null;

    function setStatus(message) {
      if (result) result.textContent = message;
    }
    function setDocumentReady(ready) {
      if (readButton) readButton.disabled = !ready;
      if (summarizeButton) summarizeButton.disabled = !ready;
      if (copyButton) copyButton.disabled = !ready || !extractedDocument;
      if (downloadButton) downloadButton.disabled = !ready || !extractedDocument;
    }
    function resetDocument() {
      extractedDocument = null;
      if (fileInput) fileInput.value = "";
      if (fileName) fileName.textContent = "No document selected";
      selectedFile?.classList.remove("is-ready");
      if (previewMeta) previewMeta.textContent = "Your extracted text will appear here.";
      setStatus("Upload a document, then select “Read document” to preview its contents here.");
      setDocumentReady(false);
    }

    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      extractedDocument = null;
      setDocumentReady(false);
      if (!file) {
        resetDocument();
        return;
      }
      if (fileName) fileName.textContent = file.name;
      selectedFile?.classList.add("is-ready");
      if (previewMeta) previewMeta.textContent = "File selected · ready to read";
      setStatus("File selected. Click “Read document” to extract its text.");
      if (readButton) readButton.disabled = false;
    });

    dropZone?.addEventListener("dragover", event => {
      event.preventDefault();
      dropZone.classList.add("is-dragover");
    });
    ["dragleave", "drop"].forEach(type => dropZone?.addEventListener(type, event => {
      event.preventDefault();
      dropZone.classList.remove("is-dragover");
    }));
    dropZone?.addEventListener("drop", event => {
      const file = event.dataTransfer?.files?.[0];
      if (!file || !fileInput) return;
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInput.files = transfer.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    readButton?.addEventListener("click", async () => {
      const file = fileInput?.files?.[0];
      if (!file) return setStatus("Choose a document first.");
      readButton.disabled = true;
      readButton.textContent = "Reading…";
      setStatus("Extracting text from " + file.name + "…");
      try {
        if (typeof readAttachedFile !== "function") throw new Error("The document reader is unavailable. Refresh and try again.");
        extractedDocument = await readAttachedFile(file);
        setStatus(extractedDocument.text);
        if (previewMeta) previewMeta.textContent = extractedDocument.name + " · " + extractedDocument.text.length.toLocaleString() + " characters";
        setDocumentReady(true);
      } catch (error) {
        extractedDocument = null;
        setStatus(error?.message || "Could not read this document.");
        if (previewMeta) previewMeta.textContent = "Could not read file";
        setDocumentReady(false);
      } finally {
        readButton.disabled = !fileInput?.files?.length;
        readButton.textContent = "▤ Read document";
      }
    });

    summarizeButton?.addEventListener("click", () => {
      if (!extractedDocument?.text) return setStatus("Read your document before summarizing it.");
      const messageInput = document.getElementById("messageInput");
      const chatForm = document.getElementById("chatForm");
      if (!messageInput || !chatForm) return setStatus("NEXAR AI chat is unavailable. Refresh and try again.");
      messageInput.value = "Summarize this document clearly. Include its purpose, main ideas, key facts, important dates or figures, and useful action points. Use headings and bullet points. If something is unclear, say so.\n\nDOCUMENT: " + extractedDocument.name + "\n\n" + extractedDocument.text.slice(0, 20000);
      openDashboard("assistant");
      chatForm.requestSubmit();
    });

    copyButton?.addEventListener("click", async () => {
      if (!extractedDocument?.text) return;
      try {
        await navigator.clipboard.writeText(extractedDocument.text);
        copyButton.textContent = "Copied!";
        setTimeout(() => { copyButton.textContent = "Copy text"; }, 1600);
      } catch {
        setStatus("Clipboard access was blocked by your browser. Select the preview text and copy it manually.");
      }
    });

    downloadButton?.addEventListener("click", () => {
      if (!extractedDocument?.text) return;
      const blob = new Blob([extractedDocument.text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = (extractedDocument.name.replace(/\.[^.]+$/, "") || "nexar-document") + "-extracted.txt";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });

    clearButton?.addEventListener("click", resetDocument);
    setDocumentReady(false);
  })();

  // =====================================
  // CODE STUDIO
  // =====================================

  (() => {
    const runButton = document.getElementById("generateCodeButton");
    const clearButton = document.getElementById("clearCodeButton");
    const taskSelect = document.getElementById("codeTask");
    const languageSelect = document.getElementById("codeLanguage");
    const taskInput = document.getElementById("codePrompt");
    const sourceInput = document.getElementById("codeSource");

    const taskInstructions = {
      generate: "Create complete, working code for the requested task. Explain how to use it and include any required file names.",
      debug: "Debug the supplied code. Identify the root cause, provide the corrected complete code where practical, and explain each important fix.",
      explain: "Explain the supplied code in beginner-friendly steps. Describe what each important part does and define unfamiliar terms.",
      review: "Review the supplied code for bugs, security concerns, accessibility, readability and maintainability. Prioritize findings and suggest improvements.",
      optimize: "Improve the supplied code for performance, clarity and maintainability without changing its intended behavior. Explain the improvements.",
      convert: "Convert the supplied code to the requested language. Preserve behavior and explain any important differences."
    };

    runButton?.addEventListener("click", () => {
      const task = taskSelect?.value || "generate";
      const language = languageSelect?.value || "JavaScript";
      const request = taskInput?.value.trim() || "";
      const source = sourceInput?.value.trim() || "";
      const messageInput = document.getElementById("messageInput");
      const chatForm = document.getElementById("chatForm");

      if (!request && !source) {
        taskInput?.focus();
        if (taskInput) taskInput.setCustomValidity("Describe your task or paste some code first.");
        taskInput?.reportValidity();
        taskInput?.addEventListener("input", () => taskInput.setCustomValidity(""), { once: true });
        return;
      }
      if (!messageInput || !chatForm) {
        alert("The NEXAR AI chat workspace is not available. Please refresh and try again.");
        return;
      }

      const instruction = taskInstructions[task] || taskInstructions.generate;
      messageInput.value =
        "You are NEXAR AI Code Assistant. Help with the following programming task.\n\n" +
        "TASK: " + task.toUpperCase() + "\n" +
        "LANGUAGE: " + language + "\n" +
        "INSTRUCTIONS: " + instruction + "\n\n" +
        (request ? "USER REQUEST:\n" + request + "\n\n" : "") +
        (source ? "SOURCE CODE:\n\n" + source + "\n\n" : "") +
        "Please format code in proper fenced code blocks, state any assumptions, and never claim code was executed or tested unless it actually was. Keep the explanation clear for a learner.";

      runButton.disabled = true;
      runButton.textContent = "Opening AI workspace…";
      openDashboard("assistant");
      chatForm.requestSubmit();
      window.setTimeout(() => {
        runButton.disabled = false;
        runButton.textContent = "✦ Run with NEXAR AI";
      }, 1200);
    });

    clearButton?.addEventListener("click", () => {
      if (taskInput) taskInput.value = "";
      if (sourceInput) sourceInput.value = "";
      if (taskSelect) taskSelect.value = "generate";
      if (languageSelect) languageSelect.value = "JavaScript";
      taskInput?.focus();
    });
  })();

  // =====================================
  // WRITING STUDIO
  // =====================================

  document.getElementById("generateWritingButton")?.addEventListener("click", () => {
    const prompt = document.getElementById("writingPrompt")?.value.trim();
    const style = document.getElementById("writingStyle")?.value || "clear";

    if (!prompt) {
      document.getElementById("writingResult").textContent =
        "Describe what you want to write.";
      return;
    }

    document.getElementById("messageInput").value =
      "Write this in a " + style + " style:\n\n" + prompt;

    openDashboard("assistant");
    document.getElementById("chatForm")?.requestSubmit();
  });

  // =====================================
  // TRANSLATOR
  // =====================================

  document.getElementById("translateButton")?.addEventListener("click", () => {
    const text = document.getElementById("translateInput")?.value.trim();
    const language = document.getElementById("translateLanguage")?.value;

    if (!text) {
      document.getElementById("translationResult").textContent =
        "Enter text to translate.";
      return;
    }

    document.getElementById("messageInput").value =
      "Translate the following text into " + language +
      ". Return only the translation:\n\n" + text;

    openDashboard("assistant");
    document.getElementById("chatForm")?.requestSubmit();
  });

  // =====================================
  // SEARCH HISTORY
  // =====================================

  document.getElementById("historySearch")?.addEventListener("input", () => {
    renderHistory();
  });

  // Initial dashboard.
  document.querySelectorAll(".dashboard-view").forEach(view => {
    view.classList.remove("active");
  });

  const initialDashboard = document.getElementById("chatDashboard");
  initialDashboard?.classList.remove("hidden");
  initialDashboard?.classList.add("active");

  // Authenticated workspace visibility is controlled by Supabase session restoration.

  console.log("NEXAR AI multi-dashboard integration loaded.");
})();


/* =========================================
   NEXAR AI — DEDICATED DICTATION BUTTON
   Dictates into the message box without auto-sending.
========================================= */
(() => {
  const button = document.getElementById("dictateButton");
  const input = document.getElementById("messageInput");
  if (!button || !input) return;

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;

  function setState(active) {
    listening = active;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", active ? "Stop dictation" : "Dictate message");
    button.title = active ? "Stop dictation" : "Dictate message";
    button.textContent = active ? "⏹" : "🎙";
  }

  if (!Recognition) {
    button.addEventListener("click", () => {
      alert("Dictation is not supported by this browser. Try Google Chrome.");
    });
    return;
  }

  recognition = new Recognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = "";

  recognition.onstart = () => {
    finalTranscript = "";
    setState(true);
  };

  recognition.onresult = event => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const phrase = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += phrase;
      else interim += phrase;
    }
    const existing = input.value.trim();
    const prefix = existing ? existing + " " : "";
    input.value = prefix + finalTranscript + interim;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  recognition.onerror = event => {
    console.warn("NEXAR dictation error:", event.error);
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      alert("Allow microphone access in your browser to use dictation.");
    }
    setState(false);
  };

  recognition.onend = () => setState(false);

  button.addEventListener("click", () => {
    if (listening) {
      recognition.stop();
      return;
    }
    try {
      recognition.start();
    } catch (error) {
      console.warn("NEXAR dictation could not start:", error);
      setState(false);
    }
  });

  console.log("NEXAR dictation control initialized.");
})();


/* =========================================
   NEXAR BOT — LOCAL PERMISSION CENTER
   Permission preferences only; no app access
   until a secure integration is connected.
========================================= */
(() => {
  const STORAGE_KEY = "nexar_bot_permissions_v1";
  const defaults = Object.freeze({
    read: true,
    search: true,
    create: true,
    edit: false,
    delete: false,
    send: false
  });
  const sensitive = new Set(["edit", "delete", "send"]);
  const labels = {
    read: "Read information",
    search: "Search information",
    create: "Create content",
    edit: "Edit information",
    delete: "Delete information",
    send: "Send emails or messages"
  };
  let permissions = { ...defaults };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") {
      Object.keys(defaults).forEach(key => {
        if (typeof saved[key] === "boolean") permissions[key] = saved[key];
      });
    }
  } catch (error) {
    console.warn("NEXAR BOT permissions could not be loaded:", error);
  }

  const controls = document.querySelectorAll("[data-bot-permission]");
  const status = document.getElementById("botPermissionStatus");
  const resetButton = document.getElementById("resetBotPermissions");

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(permissions));
      if (status) status.textContent = "Permissions saved on this browser.";
    } catch (error) {
      if (status) status.textContent = "Could not save settings in this browser.";
    }
  }

  function syncControls() {
    controls.forEach(control => {
      const action = control.dataset.botPermission;
      control.checked = Boolean(permissions[action]);
    });
  }

  controls.forEach(control => {
    control.addEventListener("change", () => {
      const action = control.dataset.botPermission;
      if (!Object.prototype.hasOwnProperty.call(defaults, action)) return;
      permissions[action] = control.checked;
      save();
    });
  });

  resetButton?.addEventListener("click", () => {
    permissions = { ...defaults };
    syncControls();
    save();
    if (status) status.textContent = "Default permissions restored.";
  });

  // Future integrations must call this before attempting an action.
  // Sensitive actions always need a fresh user confirmation.
  window.NEXARPermissions = Object.freeze({
    can(action) {
      return Object.prototype.hasOwnProperty.call(defaults, action) && permissions[action] === true;
    },
    getAll() {
      return { ...permissions };
    },
    async request(action, description = "") {
      if (!Object.prototype.hasOwnProperty.call(defaults, action)) {
        return { allowed: false, reason: "unknown_action" };
      }
      if (!permissions[action]) {
        return { allowed: false, reason: "permission_disabled" };
      }
      if (sensitive.has(action)) {
        const detail = String(description || labels[action]).slice(0, 240);
        const approved = window.confirm(
          "NEXAR BOT wants permission to " + labels[action].toLowerCase() +
          (detail ? ":\n\n" + detail : "") +
          "\n\nAllow this action?"
        );
        if (!approved) return { allowed: false, reason: "user_declined" };
      }
      return { allowed: true };
    }
  });

  syncControls();
})();

/* =========================================
   NEXAR BOT — GMAIL READ-ONLY CONNECTION
========================================= */
(() => {
  const API = API_URL.replace(/\/$/, "");
  const SESSION_KEY = "nexar_gmail_session_v1";
  const connectButton = document.getElementById("gmailConnectButton");
  const disconnectButton = document.getElementById("gmailDisconnectButton");
  const status = document.getElementById("gmailConnectStatus");
  const previewList = document.getElementById("gmailPreviewList");
  if (!connectButton || !status || !previewList) return;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.style.color = isError ? "#ff8b8b" : "";
  }

  function setConnectionUi(connected) {
    // Keep Disconnect visible even if connection status is still loading.
    if (disconnectButton) {
      disconnectButton.hidden = false;
      disconnectButton.style.display = "inline-flex";
    }
    connectButton.textContent = connected ? "Refresh inbox" : "Connect Gmail ↗";
  }

  async function gmailRequest(action, extra = {}) {
    const sessionToken = sessionStorage.getItem(SESSION_KEY);
    if (!sessionToken) throw new Error("Connect Gmail to continue.");
    const response = await fetch(API + "/gmail/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, sessionToken, ...extra })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || "Gmail request failed.");
    return result;
  }

  function renderMessages(messages) {
    previewList.replaceChildren();
    if (!messages.length) {
      const empty = document.createElement("p");
      empty.className = "gmail-connect-status";
      empty.textContent = "Your inbox preview is empty.";
      previewList.appendChild(empty);
      return;
    }
    messages.forEach(message => {
      const item = document.createElement("article");
      item.className = "gmail-preview-item";
      const pick = document.createElement("input");
      pick.type = "checkbox";
      pick.className = "gmail-message-select";
      pick.value = message.id;
      pick.setAttribute("aria-label", "Select email: " + (message.subject || "No subject"));
      const subject = document.createElement("strong");
      subject.textContent = message.subject || "(No subject)";
      const from = document.createElement("small");
      from.textContent = message.from || "Unknown sender";
      const snippet = document.createElement("span");
      snippet.textContent = message.snippet || "";
      item.append(pick, subject, from, snippet);
      previewList.appendChild(item);
    });
  }

  async function loadInbox() {
    connectButton.disabled = true;
    connectButton.textContent = "Loading inbox…";
    try {
      const result = await gmailRequest("messages");
      renderMessages(result.messages || []);
      setStatus("Gmail connected. Select messages to manage them, or compose an email below.");
      setConnectionUi(true);
    } catch (error) {
      setStatus(error.message || "Could not load Gmail.", true);
      setConnectionUi(false);
      if (/session expired|reconnect/i.test(error.message || "")) {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } finally {
      connectButton.disabled = false;
    }
  }

  async function checkConnection() {
    try {
      const result = await gmailRequest("status");
      setStatus("Connected as " + result.email + ".");
      setConnectionUi(true);
      await loadInbox();
    } catch {
      setConnectionUi(false);
      setStatus("Not connected. Read-only access is requested.");
    }
  }

  let gmailPopup = null;

  window.addEventListener("message", event => {
    if (event.origin !== new URL(API).origin || event.source !== gmailPopup) return;
    if (event.data?.type === "NEXAR_GMAIL_CONNECTED" &&
        typeof event.data.sessionToken === "string" &&
        event.data.sessionToken.length < 200) {
      sessionStorage.setItem(SESSION_KEY, event.data.sessionToken);
      gmailPopup?.close();
      setStatus("Google connected. Loading your inbox…");
      checkConnection();
    } else if (event.data?.type === "NEXAR_GMAIL_ERROR") {
      gmailPopup?.close();
      setStatus(event.data.message || "Gmail connection failed.", true);
    }
  });

  let disconnectArmed = false;
  disconnectButton?.addEventListener("click", () => {
    if (!disconnectArmed) {
      disconnectArmed = true;
      disconnectButton.textContent = "Confirm disconnect";
      disconnectButton.setAttribute("aria-label", "Confirm disconnect Gmail");
      setStatus("Tap “Confirm disconnect” to clear the Gmail session from this browser. No emails will be deleted.");
      return;
    }
    disconnectArmed = false;
    sessionStorage.removeItem(SESSION_KEY);
    previewList.replaceChildren();
    gmailPopup?.close();
    gmailPopup = null;
    disconnectButton.textContent = "Disconnect Gmail";
    disconnectButton.removeAttribute("aria-label");
    setConnectionUi(false);
    setStatus("Gmail disconnected from this browser. To revoke Google access completely, remove NEXAR AI from your Google Account third-party connections.");
  });

  connectButton.addEventListener("click", async () => {
    if (!sessionStorage.getItem(SESSION_KEY)) {
      gmailPopup = window.open(API + "/gmail/auth", "NEXAR_GMAIL_CONNECT", "popup=yes,width=520,height=720");
      if (!gmailPopup) {
        setStatus("Pop-up blocked. Allow pop-ups for NEXAR AI, then try again.", true);
      } else {
        setStatus("Complete Google sign-in in the secure pop-up window.");
      }
      return;
    }
    await loadInbox();
  });


  // Called by the chat assistant after it creates a structured email draft.
  window.NEXARGmailPrefill = ({to = "", subject = "", body = ""} = {}) => {
    const toInput = document.getElementById("gmailTo");
    const subjectInput = document.getElementById("gmailSubject");
    const bodyInput = document.getElementById("gmailBody");
    if (toInput) toInput.value = to;
    if (subjectInput) subjectInput.value = subject;
    if (bodyInput) bodyInput.value = body;
    setStatus("NEXAR BOT prepared your email draft. Review it below; nothing has been sent.");
    document.getElementById("gmailConnectTitle")?.scrollIntoView({behavior:"smooth", block:"start"});
  };

  const sendButton = document.getElementById("gmailSendButton");
  const trashButton = document.getElementById("gmailTrashButton");
  sendButton?.addEventListener("click", async () => {
    const to = document.getElementById("gmailTo")?.value.trim() || "";
    const subject = document.getElementById("gmailSubject")?.value.trim() || "";
    const message = document.getElementById("gmailBody")?.value.trim() || "";
    if (!to || !subject || !message) { setStatus("Fill in the recipient, subject and message first.", true); return; }
    if (!window.NEXARPermissions) { setStatus("NEXAR BOT permissions are unavailable.", true); return; }
    const permission = await window.NEXARPermissions.request("send", "Send this email to " + to + " with subject: " + subject);
    if (!permission.allowed) { setStatus("Email not sent. Enable Send permission if you want to continue.", true); return; }
    const approved = window.confirm("FINAL REVIEW\n\nTo: " + to + "\nSubject: " + subject + "\n\nMessage:\n" + message + "\n\nSend this email now?");
    if (!approved) { setStatus("Email was not sent."); return; }
    sendButton.disabled = true;
    try {
      const result = await gmailRequest("send", {to, subject, message, confirmed:true});
      setStatus(result.message || "Email sent.");
      document.getElementById("gmailBody").value = "";
    } catch (error) { setStatus(error.message || "Email could not be sent.", true); }
    finally { sendButton.disabled = false; }
  });

  trashButton?.addEventListener("click", async () => {
    const ids = [...previewList.querySelectorAll(".gmail-message-select:checked")].map(input => input.value);
    if (!ids.length || ids.length > 10) { setStatus("Select between 1 and 10 inbox emails first.", true); return; }
    if (!window.NEXARPermissions) { setStatus("NEXAR BOT permissions are unavailable.", true); return; }
    const permission = await window.NEXARPermissions.request("delete", "Move " + ids.length + " selected email(s) to Gmail Trash. This is not permanent deletion.");
    if (!permission.allowed) { setStatus("No emails were moved.", true); return; }
    const approved = window.confirm("Move " + ids.length + " selected email(s) to Trash? They will not be permanently deleted.");
    if (!approved) { setStatus("No emails were moved."); return; }
    trashButton.disabled = true;
    try {
      const result = await gmailRequest("trash", {ids, confirmed:true});
      setStatus(result.message || "Selected emails processed.");
      await loadInbox();
    } catch (error) { setStatus(error.message || "Could not move selected emails to Trash.", true); }
    finally { trashButton.disabled = false; }
  });

  if (sessionStorage.getItem(SESSION_KEY)) checkConnection();
})();
