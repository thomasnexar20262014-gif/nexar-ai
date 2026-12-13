
/* =========================================
   NEXAR AI — MAIN SCRIPT
   Animated thinking indicator + live responses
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

// AUTHENTICATION
function openAuth(mode = "login") {
  if (!authModal) return;

  authMode = mode;
  if (authError) authError.textContent = "";

  if ($("auth-title")) {
    $("auth-title").textContent =
      mode === "signup" ? "Create your account." : "Welcome back.";
  }

  if ($("auth-description")) {
    $("auth-description").textContent =
      mode === "signup"
        ? "Start your journey with NEXAR AI."
        : "Enter your details to continue.";
  }

  if ($("auth-submit")) {
    $("auth-submit").textContent =
      mode === "signup" ? "Create account →" : "Continue →";
  }

  if ($("name-label")) {
    $("name-label").style.display =
      mode === "signup" ? "block" : "none";
  }

  if (authName) {
    authName.style.display =
      mode === "signup" ? "block" : "none";
    authName.required = mode === "signup";
  }

  if ($("auth-switch")) {
    $("auth-switch").innerHTML =
      mode === "signup"
        ? 'Already have an account? <button type="button" data-open-auth="login">Log in</button>'
        : 'New here? <button type="button" data-open-auth="signup">Create an account</button>';
  }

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
  openAuth(button.getAttribute("data-open-auth") || "login");
});

$("close-auth")?.addEventListener("click", closeAuth);

document.querySelectorAll("[data-close-auth]").forEach(button => {
  button.addEventListener("click", closeAuth);
});

authModal?.addEventListener("click", event => {
  if (event.target === authModal) closeAuth();
});

authForm?.addEventListener("submit", event => {
  event.preventDefault();

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const name = authName.value.trim();

  if (!email || !password) {
    if (authError) {
      authError.textContent = "Please complete all required fields.";
    }
    return;
  }

  if (authMode === "signup" && !name) {
    if (authError) authError.textContent = "Please enter your name.";
    return;
  }

  const user = {
    name: authMode === "signup"
      ? name
      : (name || email.split("@")[0]),
    email
  };

  // Demo login only; this is not secure authentication.
  localStorage.setItem("nexar_demo_user", JSON.stringify(user));
  showDashboard(user);
});

function showDashboard(user) {
  if (landingPage) landingPage.style.display = "none";

  closeAuth();

  if (appPage) {
    appPage.style.display = "";
    appPage.classList.remove("hidden");
  }

  if ($("user-name")) {
    $("user-name").textContent = user.name || "NEXAR User";
  }

  if ($("user-email")) {
    $("user-email").textContent = user.email || "Welcome";
  }

  const initial = (user.name || "N").charAt(0).toUpperCase();

  if ($("user-avatar")) $("user-avatar").textContent = initial;
  if ($("topbar-avatar")) $("topbar-avatar").textContent = initial;

  createNewChat();
  renderHistory();
}

function logout() {
  if (!confirm("Are you sure you want to log out?")) return;

  localStorage.removeItem("nexar_demo_user");
  conversationHistory = [];
  currentChatId = null;

  if (appPage) {
    appPage.classList.add("hidden");
    appPage.style.display = "none";
  }

  if (landingPage) landingPage.style.display = "";
  closeAuth();
}

$("logout-button")?.addEventListener("click", logout);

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

// MESSAGES
function addMessage(content, sender) {
  const element = document.createElement("div");
  element.className = "message " + sender;

  if (sender === "assistant") {
    renderAssistantContent(element, content);
  } else {
    element.textContent = content || "";
  }

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  chatMessages.appendChild(element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return element;
}

function showWelcome() {
  if (chatMessages) {
    chatMessages.querySelectorAll(".message")
      .forEach(message => message.remove());
  }

  if (welcomeScreen) welcomeScreen.classList.remove("hidden");
}

// ANIMATED THINKING INDICATOR
function showThinkingIndicator() {
  const element = document.createElement("div");

  element.className = "message assistant thinking-message";

  element.innerHTML = `
    <div class="thinking-indicator">
      <span class="thinking-sparkle">✦</span>
      <span class="thinking-label">Thinking</span>
      <span class="thinking-dots" aria-label="NEXAR AI is thinking">
        <i></i><i></i><i></i>
      </span>
    </div>
  `;

  if (welcomeScreen) welcomeScreen.classList.add("hidden");

  chatMessages.appendChild(element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return element;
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

  chats.slice().reverse().forEach(chat => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.type = "button";
    button.textContent = chat.title || "New Chat";

    button.addEventListener("click", () => openChat(chat.id));
    historyList.appendChild(button);
  });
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

// STREAM PROCESSOR
function processStreamEvent(eventText) {
  const lines = eventText.split(/\r?\n/);

  let content = "";
  let finished = false;

  for (const line of lines) {
    if (!line.startsWith("data:")) continue;

    const payload = line.slice(5).trim();

    if (payload === "[DONE]") {
      finished = true;
      continue;
    }

    try {
      const chunk = JSON.parse(payload);
      const text = chunk.choices?.[0]?.delta?.content;

      if (typeof text === "string") content += text;
    } catch {
      // Ignore incomplete or invalid SSE events.
    }
  }

  return { content, finished };
}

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
        message: text,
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
    let reply = "";
    let finished = false;
    let output = null;

    while (!finished) {
      const { value, done } = await reader.read();

      buffer += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true });

      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || "";

      for (const event of events) {
        const result = processStreamEvent(event);

        if (result.content) {
          reply += result.content;

          if (!output) {
            output = document.createElement("div");
            output.className = "message assistant";

            thinking.replaceWith(output);
          }

          renderAssistantContent(output, reply, true);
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
      reply += result.content;

      if (result.content && !output) {
        output = document.createElement("div");
        output.className = "message assistant";
        thinking.replaceWith(output);
      }

      if (output && result.content) {
        renderAssistantContent(output, reply, true);
      }
    }

    if (!reply.trim()) {
      throw new Error("The AI returned an empty response.");
    }

    if (!output) {
      output = document.createElement("div");
      output.className = "message assistant";
      thinking.replaceWith(output);
    }

    renderAssistantContent(output, reply, false);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    conversationHistory.push(
      { role: "user", text },
      { role: "assistant", text: reply }
    );

    conversationHistory = conversationHistory.slice(-20);
    selectedFiles = [];
    updateAttachmentStatus();
    saveCurrentChat();

  } catch (error) {
    console.error("NEXAR AI error:", error);

    thinking.classList.remove("thinking-message");
    thinking.textContent =
      "Sorry! I couldn't connect to NEXAR AI. " + error.message;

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

try {
  const savedUser = JSON.parse(
    localStorage.getItem("nexar_demo_user") || "null"
  );

  if (savedUser) showDashboard(savedUser);
} catch {
  localStorage.removeItem("nexar_demo_user");
}
