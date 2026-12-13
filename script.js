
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

/* =========================================
   NEXAR AI — IMAGE STUDIO
   Cloudflare Workers AI — FLUX.1 schnell
========================================= */

(() => {
  const imageButton = document.getElementById("imageStudioButton");
  const workspace = document.querySelector(".workspace-main");
  const chatScroll = document.getElementById("chatScroll");
  const composer = document.querySelector(".composer-area");
  const agentPanel = document.getElementById("agentPanel");

  if (!imageButton || !workspace || !chatScroll || !composer) return;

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
      max-width: 760px;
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
    .nexar-image-download {
      display: inline-block;
      margin-top: 14px;
      padding: 11px 18px;
      border-radius: 9px;
      background: #baff45;
      color: #090b10;
      font-weight: 800;
      text-decoration: none;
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
    @media(max-width:600px) {
      .nexar-image-studio { padding: 22px 14px; }
    }
  `;
  document.head.appendChild(imageCSS);

  const panel = document.createElement("section");
  panel.className = "nexar-image-studio";
  panel.innerHTML = `
    <div class="nexar-image-inner">
      <div style="color:#baff45;font-size:12px;font-weight:800;letter-spacing:2px">
        ✦ NEXAR CREATIVE STUDIO
      </div>
      <h1>Create anything.</h1>
      <p>Turn your imagination into AI-generated artwork, logos,
      gaming posters, thumbnails and wallpapers.</p>

      <textarea class="nexar-image-prompt"
        id="nexarImagePrompt"
        maxlength="2048"
        placeholder="Describe the image you want..."></textarea>

      <div class="nexar-image-examples">
        <button type="button" data-example="A futuristic luxury sports car in a rainy neon city at night, cinematic photography">Luxury car</button>
        <button type="button" data-example="A premium futuristic technology company logo, infinity symbol, black background, neon green accents">AI logo</button>
        <button type="button" data-example="A dramatic Need for Speed inspired street racing game thumbnail, rainy night, cinematic lights">Gaming thumbnail</button>
        <button type="button" data-example="A beautiful futuristic city at sunset, ultra detailed digital artwork">Wallpaper</button>
      </div>

      <button class="nexar-image-generate" id="nexarGenerateImage" type="button">
        ✨ Generate image
      </button>

      <div class="nexar-image-status" id="nexarImageStatus" aria-live="polite"></div>

      <div class="nexar-image-result" id="nexarImageResult">
        <img id="nexarGeneratedImage" alt="Your AI-generated image">
        <a class="nexar-image-download" id="nexarImageDownload"
          download="nexar-ai-image.jpg">↓ Download image</a>
      </div>
    </div>
  `;

  chatScroll.insertAdjacentElement("afterend", panel);

  const promptInput = panel.querySelector("#nexarImagePrompt");
  const generateButton = panel.querySelector("#nexarGenerateImage");
  const status = panel.querySelector("#nexarImageStatus");
  const result = panel.querySelector("#nexarImageResult");
  const preview = panel.querySelector("#nexarGeneratedImage");
  const download = panel.querySelector("#nexarImageDownload");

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

  panel.querySelectorAll("[data-example]").forEach(button => {
    button.addEventListener("click", () => {
      promptInput.value = button.dataset.example;
      promptInput.focus();
    });
  });

  generateButton.addEventListener("click", async () => {
    const prompt = promptInput.value.trim();

    if (!prompt) {
      status.textContent = "Please describe the image first.";
      return;
    }

    generateButton.disabled = true;
    generateButton.textContent = "⏳ Creating your image...";
    status.textContent = "NEXAR is creating your artwork. This may take a little while.";
    result.style.display = "none";

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_image",
          prompt
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.image) {
        throw new Error(data.error || "Image generation failed.");
      }

      preview.src = data.image;
      download.href = data.image;
      result.style.display = "block";
      status.textContent = "✓ Your image is ready!";
      result.scrollIntoView({ behavior: "smooth", block: "start" });

    } catch (error) {
      console.error("NEXAR Image Studio:", error);
      status.textContent = "Could not generate image: " + error.message;
    } finally {
      generateButton.disabled = false;
      generateButton.textContent = "✨ Generate image";
    }
  });
})();
