
/* =========================================
   NEXAR AI — MAIN SCRIPT
   Chat, streaming, file uploads and tools
   ========================================= */

const API_URL = "https://nexar-ai-backend.thomasnexar2026-2014.workers.dev/";

const $ = id => document.getElementById(id);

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
    const saved = JSON.parse(localStorage.getItem("nexar_chats") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveChats() {
  localStorage.setItem("nexar_chats", JSON.stringify(chats));
}

// AUTHENTICATION — DEMO ONLY
function openAuth(mode = "login") {
  if (!authModal) return;

  authMode = mode;
  if (authError) authError.textContent = "";

  $("auth-title").textContent =
    mode === "signup" ? "Create your account." : "Welcome back.";

  $("auth-description").textContent =
    mode === "signup"
      ? "Start your journey with NEXAR AI."
      : "Enter your details to continue.";

  $("auth-submit").textContent =
    mode === "signup" ? "Create account →" : "Continue →";

  $("name-label").style.display = mode === "signup" ? "block" : "none";
  authName.style.display = mode === "signup" ? "block" : "none";
  authName.required = mode === "signup";

  $("auth-switch").innerHTML =
    mode === "signup"
      ? 'Already have an account? <button type="button" data-open-auth="login">Log in</button>'
      : 'New here? <button type="button" data-open-auth="signup">Create an account</button>';

  authModal.classList.remove("hidden");
}

function closeAuth() {
  authModal?.classList.add("hidden");
  if (authError) authError.textContent = "";
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-open-auth]");
  if (!button) return;

  event.preventDefault();
  openAuth(button.dataset.openAuth || "login");
});

$("close-auth")?.addEventListener("click", closeAuth);

authModal?.addEventListener("click", event => {
  if (event.target === authModal) closeAuth();
});

authForm?.addEventListener("submit", event => {
  event.preventDefault();

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const name = authName.value.trim();

  if (!email || !password) {
    authError.textContent = "Please complete all required fields.";
    return;
  }

  if (authMode === "signup" && !name) {
    authError.textContent = "Please enter your name.";
    return;
  }

  const user = {
    name: authMode === "signup" ? name : (name || email.split("@")[0]),
    email
  };

  // Demo login only. This is not secure account authentication.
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

  $("user-name").textContent = user.name || "NEXAR User";
  $("user-email").textContent = user.email || "Welcome";

  const initial = (user.name || "N").charAt(0).toUpperCase();

  $("user-avatar").textContent = initial;
  $("topbar-avatar").textContent = initial;

  createNewChat();
  renderHistory();
}

function logout() {
  if (!confirm("Are you sure you want to log out?")) return;

  localStorage.removeItem("nexar_demo_user");
  conversationHistory = [];
  currentChatId = null;

  appPage.classList.add("hidden");
  appPage.style.display = "none";
  landingPage.style.display = "";

  closeAuth();
}

$("logout-button")?.addEventListener("click", logout);

// MARKDOWN FORMATTING
function renderAssistantContent(element, content, isStreaming = false) {
  if (!element) return;

  const text = String(content || "");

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
        setTimeout(() => button.textContent = "Copy", 1500);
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

  welcomeScreen?.classList.add("hidden");
  chatMessages.appendChild(element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return element;
}

function showWelcome() {
  chatMessages?.querySelectorAll(".message").forEach(message => message.remove());
  welcomeScreen?.classList.remove("hidden");
}

// THINKING INDICATOR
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

  welcomeScreen?.classList.add("hidden");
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
  conversationHistory = Array.isArray(chat.messages) ? chat.messages : [];

  welcomeScreen?.classList.add("hidden");

  chatMessages.querySelectorAll(".message").forEach(message => message.remove());

  conversationHistory.forEach(item => {
    addMessage(item.text, item.role === "user" ? "user" : "assistant");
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
    const first = conversationHistory.find(item => item.role === "user");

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
  if (!confirm("Delete all saved NEXAR AI conversations? This cannot be undone.")) {
    return;
  }

  chats = [];
  conversationHistory = [];
  currentChatId = null;

  localStorage.removeItem("nexar_chats");
  renderHistory();
  showWelcome();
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
      // Ignore incomplete SSE events.
    }
  }

  return { content, finished };
}

// SEND MESSAGE
async function sendMessage(userText) {
  const typedText = (userText || "").trim();
  const fileNames = selectedFiles.map(file => file.name);

  const text = typedText ||
    (fileNames.length ? "Please read and analyze the attached file(s)." : "");

  if (!text || !chatInput || !chatMessages || isSending) return;

  const requestFiles = selectedFiles.slice();
  const visibleText = fileNames.length
    ? text + "\n\n📎 " + fileNames.join(", ")
    : text;

  isSending = true;

  welcomeScreen?.classList.add("hidden");
  addMessage(visibleText, "user");

  chatInput.value = "";
  chatInput.disabled = true;

  const sendButton = $("send-button");
  if (sendButton) sendButton.disabled = true;

  const thinking = showThinkingIndicator();

  const previousHistory = conversationHistory.slice(-16).map(item => ({
    role: item.role === "assistant" ? "assistant" : "user",
    text: item.text
  }));

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      throw new Error(errorData.error || "Server error: " + response.status);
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
    thinking.textContent = "Sorry! I couldn't connect to NEXAR AI. " + error.message;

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
    if (prompt) {
      chatInput.value = prompt;
      sendMessage(prompt);
    }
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

  attachmentStatus.textContent = selectedFiles.length
    ? "📎 " + selectedFiles.length + " file(s) ready"
    : "";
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
    throw new Error(file.name + " is larger than 5 MB. Choose a smaller file.");
  }

  const extension = file.name.split(".").pop().toLowerCase();
  let text;

  if (extension === "pdf") {
    text = await extractPdfText(file);
  } else if (extension === "docx") {
    text = await extractDocxText(file);
  } else if (["txt", "md", "csv", "json", "html", "xml", "log"].includes(extension)) {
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

  if (attachmentStatus) attachmentStatus.textContent = "Reading files…";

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

// WEB SEARCH SWITCH
webSearchToggle?.addEventListener("click", () => {
  webSearchEnabled = !webSearchEnabled;

  webSearchToggle.setAttribute("aria-pressed", String(webSearchEnabled));
  webSearchToggle.classList.toggle("selected", webSearchEnabled);

  if (webSearchState) {
    webSearchState.textContent = webSearchEnabled ? "On" : "Off";
  }
});

// WRITING / CODING / RESEARCH SHORTCUTS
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

// ENTER TO SEND, SHIFT + ENTER FOR NEW LINE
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
