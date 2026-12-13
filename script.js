
/* =========================================
   NEXAR AI — MAIN SCRIPT
   Login fix + Chat + NEXAR BOT
========================================= */

const API_URL = "https://nexar-ai-backend.thomasnexar2026-2014.workers.dev/";

const CHAT_STORAGE = "nexar_chats";
const USER_STORAGE = "nexar_demo_user";

let currentUser = null;
let currentChatId = null;
let currentMode = "assistant";
let chats = [];
let isSending = false;
let webSearchEnabled = false;
let attachedFiles = [];
let authMode = "login";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const landingPage = $("#landingPage");
const appPage = $("#appPage");
const authModal = $("#authModal");
const authForm = $("#authForm");
const chatForm = $("#chatForm");
const chatMessages = $("#chatMessages");
const messageInput = $("#messageInput");
const historyList = $("#historyList");
const welcomeScreen = $("#welcomeScreen");
const sidebar = $("#sidebar");

/* =========================================
   SAFE EVENT LISTENERS
========================================= */

function on(selector, event, callback) {
  const element = $(selector);
  if (element) element.addEventListener(event, callback);
}

function onAll(selector, event, callback) {
  $$(selector).forEach(element => {
    element.addEventListener(event, callback);
  });
}

/* =========================================
   STORAGE
========================================= */

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function loadChats() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(CHAT_STORAGE) || "[]"
    );

    chats = Array.isArray(saved) ? saved : [];
  } catch {
    chats = [];
  }
}

function saveChats() {
  localStorage.setItem(
    CHAT_STORAGE,
    JSON.stringify(chats)
  );
}

/* =========================================
   MARKDOWN
========================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatMarkdown(value) {
  const text = String(value || "");

  if (window.marked && window.DOMPurify) {
    return DOMPurify.sanitize(
      marked.parse(text, {
        breaks: true,
        gfm: true
      })
    );
  }

  return escapeHTML(text).replace(/\n/g, "<br>");
}

/* =========================================
   AUTHENTICATION — FIXED
========================================= */

function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "login";

  const signup = authMode === "signup";

  const title = $("#authTitle");
  const description = $("#authDescription");
  const submit = $("#authSubmit");
  const name = $("#authName");
  const nameLabel = $("#authNameLabel");
  const switchText = $("#authSwitchText");
  const error = $("#authError");

  if (title) {
    title.textContent = signup
      ? "Create your account"
      : "Welcome back";
  }

  if (description) {
    description.textContent = signup
      ? "Join the NEXAR AI workspace."
      : "Log in to your NEXAR workspace.";
  }

  if (submit) {
    submit.textContent = signup
      ? "Create account"
      : "Log in";
  }

  if (name) {
    name.classList.toggle("hidden", !signup);
    name.required = signup;
  }

  if (nameLabel) {
    nameLabel.classList.toggle("hidden", !signup);
  }

  if (switchText) {
    switchText.innerHTML = signup
      ? 'Already have an account? <button type="button" id="switchAuthMode">Log in</button>'
      : 'Don\'t have an account? <button type="button" id="switchAuthMode">Sign up</button>';
  }

  if (error) error.textContent = "";
}

function openAuth(mode = "login") {
  if (!authModal) {
    console.error("NEXAR AI: #authModal was not found.");
    return;
  }

  setAuthMode(mode);
  authModal.classList.remove("hidden");
}

function closeAuth() {
  if (authModal) {
    authModal.classList.add("hidden");
  }

  const error = $("#authError");
  if (error) error.textContent = "";
}

/* IMPORTANT:
   Event delegation keeps Login/Sign Up working
   even after the switch button is recreated.
*/

document.addEventListener("click", event => {
  const target = event.target;

  if (!(target instanceof Element)) return;

  const authButton = target.closest("[data-open-auth]");

  if (authButton) {
    event.preventDefault();

    openAuth(
      authButton.getAttribute("data-open-auth") || "login"
    );

    return;
  }

  if (target.closest("#switchAuthMode")) {
    event.preventDefault();

    setAuthMode(
      authMode === "login" ? "signup" : "login"
    );

    return;
  }

  if (target.closest("[data-close-auth]")) {
    closeAuth();
  }

  if (target.closest("#closeAuth")) {
    closeAuth();
  }
});

if (authModal) {
  authModal.addEventListener("click", event => {
    if (event.target === authModal) closeAuth();
  });
}

/* =========================================
   DASHBOARD
========================================= */

function showLanding() {
  if (landingPage) {
    landingPage.classList.remove("hidden");
    landingPage.style.display = "";
  }

  if (appPage) {
    appPage.classList.add("hidden");
    appPage.style.display = "none";
  }

  document.body.style.overflow = "";
}

function showDashboard() {
  currentUser = JSON.parse(
    localStorage.getItem(USER_STORAGE) || "null"
  );

  if (!currentUser) {
    showLanding();
    openAuth("login");
    return;
  }

  if (landingPage) {
    landingPage.classList.add("hidden");
    landingPage.style.display = "none";
  }

  if (appPage) {
    appPage.classList.remove("hidden");
    appPage.style.display = "";
  }

  const name = $("#userName");
  const email = $("#userEmail");
  const avatar = $("#userAvatar");

  if (name) name.textContent = currentUser.name || "NEXAR User";
  if (email) email.textContent = currentUser.email || "";
  if (avatar) {
    avatar.textContent =
      (currentUser.name || "N").charAt(0).toUpperCase();
  }

  renderHistory();

  if (!currentChatId || !getCurrentChat()) {
    createNewChat();
  }
}

function logout() {
  localStorage.removeItem(USER_STORAGE);

  currentUser = null;
  currentChatId = null;
  attachedFiles = [];

  closeAuth();
  showLanding();
}

/* =========================================
   AUTH FORM SUBMISSION
========================================= */

if (authForm) {
  authForm.addEventListener("submit", event => {
    event.preventDefault();

    const name = ($("#authName")?.value || "").trim();
    const email = ($("#authEmail")?.value || "").trim();
    const password = $("#authPassword")?.value || "";
    const error = $("#authError");

    if (error) error.textContent = "";

    if (!email || !password) {
      if (error) {
        error.textContent = "Please enter your email and password.";
      }
      return;
    }

    if (password.length < 6) {
      if (error) {
        error.textContent = "Password must be at least 6 characters.";
      }
      return;
    }

    if (authMode === "signup" && !name) {
      if (error) error.textContent = "Please enter your name.";
      return;
    }

    const user = {
      name: authMode === "signup"
        ? name
        : email.split("@")[0],
      email
    };

    // Demo login only. Not secure production authentication.
    localStorage.setItem(
      USER_STORAGE,
      JSON.stringify(user)
    );

    currentUser = user;

    closeAuth();
    showDashboard();
  });
}

/* =========================================
   CHAT MANAGEMENT
========================================= */

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function createNewChat() {
  currentChatId = null;

  if (chatMessages) chatMessages.innerHTML = "";

  if (welcomeScreen) {
    welcomeScreen.classList.remove("hidden");
  }

  if (messageInput) {
    messageInput.value = "";
    messageInput.focus();
  }

  attachedFiles = [];
  updateAttachmentStatus();
  renderHistory();
}

function addMessage(role, content, save = true) {
  const chat = getCurrentChat();
  if (!chat) return;

  const message = {
    role,
    content,
    timestamp: Date.now()
  };

  chat.messages.push(message);
  chat.updatedAt = Date.now();

  if (save) {
    saveChats();
    renderHistory();
  }

  renderMessage(message);
  return message;
}

function renderMessage(message) {
  if (!chatMessages) return;

  const isUser = message.role === "user";
  const isBot = currentMode === "bot" && !isUser;

  const wrapper = document.createElement("div");
  wrapper.className =
    `message ${isUser ? "user" : "assistant"}${isBot ? " bot" : ""}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = isUser
    ? (currentUser?.name || "Y").charAt(0).toUpperCase()
    : "∞";

  const body = document.createElement("div");
  body.className = "message-body";

  const name = document.createElement("span");
  name.className = "message-name";
  name.textContent = isUser
    ? "YOU"
    : (isBot ? "NEXAR BOT" : "NEXAR AI");

  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML = formatMarkdown(message.content);

  body.append(name, content);

  if (!isUser) {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "Copy response";

    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        copy.textContent = "Copied!";
      } catch {
        copy.textContent = "Copy unavailable";
      }

      setTimeout(() => {
        copy.textContent = "Copy response";
      }, 1500);
    });

    actions.append(copy);
    body.append(actions);
  }

  wrapper.append(avatar, body);
  chatMessages.append(wrapper);

  if (window.hljs) {
    wrapper.querySelectorAll("pre code").forEach(block => {
      hljs.highlightElement(block);
    });
  }

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function renderHistory() {
  if (!historyList) return;

  const search =
    ($("#historySearch")?.value || "").toLowerCase();

  historyList.innerHTML = "";

  const visibleChats = [...chats]
    .filter(chat =>
      (chat.title || "New conversation")
        .toLowerCase()
        .includes(search)
    )
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  visibleChats.forEach(chat => {
    const button = document.createElement("button");

    button.className = "history-item";
    button.textContent = chat.title || "New conversation";

    if (chat.id === currentChatId) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => openChat(chat.id));
    historyList.append(button);
  });

  if (!visibleChats.length) {
    const empty = document.createElement("p");
    empty.textContent = "No conversations yet.";
    empty.style.cssText =
      "color:#687384;font-size:10px;padding:12px;";
    historyList.append(empty);
  }
}

function openChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  currentChatId = id;
  currentMode = chat.mode || "assistant";

  if (chatMessages) chatMessages.innerHTML = "";

  if (welcomeScreen) {
    welcomeScreen.classList.add("hidden");
  }

  chat.messages.forEach(message => renderMessage(message));

  updateModeUI();
  renderHistory();

  if (sidebar) sidebar.classList.remove("sidebar-open");
}

function clearHistory() {
  if (!confirm("Clear all saved conversations? This cannot be undone.")) {
    return;
  }

  chats = [];
  currentChatId = null;

  saveChats();
  createNewChat();
}

/* =========================================
   MODES
========================================= */

function setMode(mode) {
  currentMode = mode || "assistant";

  const chat = getCurrentChat();

  if (chat && chat.messages.length === 0) {
    chat.mode = currentMode;
    saveChats();
  }

  updateModeUI();
}

function updateModeUI() {
  const bot = currentMode === "bot";

  if (appPage) {
    appPage.classList.toggle("bot-mode", bot);
  }

  const modeIcon = $("#modeIcon");
  const modeTitle = $("#modeTitle");
  const modeSubtitle = $("#modeSubtitle");
  const welcomeSymbol = $("#welcomeSymbol");
  const welcomeEyebrow = $("#welcomeEyebrow");
  const welcomeTitle = $("#welcomeTitle");
  const welcomeDescription = $("#welcomeDescription");

  if (modeIcon) modeIcon.textContent = bot ? "∞" : "◈";
  if (modeTitle) modeTitle.textContent = bot ? "NEXAR BOT" : "NEXAR AI";

  if (modeSubtitle) {
    modeSubtitle.textContent = bot
      ? "Bold ideas. Straight answers. A little attitude."
      : "Intelligence without limits";
  }

  if (welcomeSymbol) welcomeSymbol.textContent = "∞";

  if (welcomeEyebrow) {
    welcomeEyebrow.textContent =
      bot ? "NEXAR BOT IS READY" : "WELCOME TO NEXAR";
  }

  if (welcomeTitle) {
    welcomeTitle.innerHTML = bot
      ? 'Got a challenge?<br><span class="gradient-text">Bring it on.</span>'
      : 'What are we<br><span class="gradient-text">thinking today?</span>';
  }

  if (welcomeDescription) {
    welcomeDescription.textContent = bot
      ? "No boring answers. Ask something interesting and let's get into it."
      : "Ask a question, explore an idea or start building something amazing.";
  }

  if (messageInput) {
    messageInput.placeholder = bot
      ? "Challenge NEXAR BOT..."
      : "Message NEXAR AI...";
  }

  $$(".sidebar-link[data-mode]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.mode === currentMode
    );
  });
}

/* =========================================
   THINKING INDICATOR
========================================= */

function showThinking() {
  if (!chatMessages) return;

  const wrapper = document.createElement("div");
  wrapper.className = "message thinking-message";
  wrapper.id = "thinkingMessage";

  wrapper.innerHTML = `
    <div class="message-avatar">∞</div>
    <div class="message-body">
      <span class="message-name">
        ${currentMode === "bot" ? "NEXAR BOT" : "NEXAR AI"}
      </span>
      <div class="thinking-indicator">
        Thinking <span></span><span></span><span></span>
      </div>
    </div>
  `;

  chatMessages.append(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeThinking() {
  $("#thinkingMessage")?.remove();
}

/* =========================================
   FILE ATTACHMENTS
========================================= */

function updateAttachmentStatus() {
  const status = $("#attachmentStatus");
  if (!status) return;

  if (!attachedFiles.length) {
    status.classList.add("hidden");
    status.textContent = "";
    return;
  }

  status.classList.remove("hidden");

  status.textContent =
    "Attached: " +
    attachedFiles.map(file => file.name).join(", ");
}

async function readFile(file) {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error(`${file.name} is larger than 5 MB.`);
  }

  const extension = file.name.split(".").pop().toLowerCase();

  if (["txt", "md", "csv", "json", "html", "xml", "log"].includes(extension)) {
    return await file.text();
  }

  if (extension === "pdf") {
    if (!window.pdfjsLib) {
      throw new Error("PDF reader unavailable.");
    }

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;

    let result = "";

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      result +=
        content.items.map(item => item.str).join(" ") + "\n";
    }

    return result;
  }

  if (extension === "docx") {
    if (!window.mammoth) {
      throw new Error("DOCX reader unavailable.");
    }

    const data = await file.arrayBuffer();
    const result = await mammoth.extractRawText({
      arrayBuffer: data
    });

    return result.value;
  }

  throw new Error(`Unsupported file: ${file.name}`);
}

async function attachSelectedFiles(files) {
  for (const file of [...files]) {
    if (attachedFiles.length >= 5) {
      alert("You can attach up to 5 files.");
      break;
    }

    try {
      const text = await readFile(file);

      attachedFiles.push({
        name: file.name,
        type: file.type || file.name.split(".").pop(),
        text: text.slice(0, 30000)
      });
    } catch (error) {
      alert(error.message);
    }
  }

  updateAttachmentStatus();

  const input = $("#fileInput");
  if (input) input.value = "";
}

/* =========================================
   WEB SEARCH + TOOLS
========================================= */

function setWebSearch(enabled) {
  webSearchEnabled = enabled;

  const state = $("#webSearchState");
  const button = $("#webSearchButton");

  if (state) state.textContent = enabled ? "ON" : "OFF";
  if (button) {
    button.style.color = enabled ? "var(--green)" : "";
  }
}

function applyTool(tool) {
  const prompts = {
    writing:
      "Act as a professional writing assistant. Help me write clearly and creatively. ",
    coding:
      "Act as an expert coding assistant. Explain code clearly and provide working examples. ",
    research:
      "Act as a careful research assistant. Explain the topic with useful details and distinguish facts from uncertainty. "
  };

  if (prompts[tool] && messageInput) {
    messageInput.value =
      prompts[tool] + messageInput.value;

    messageInput.focus();
  }

  $("#toolsMenu")?.classList.add("hidden");
}

function buildSystemInstruction() {
  if (currentMode === "bot") {
    return `You are NEXAR BOT, an original AI assistant inside NEXAR AI.

PERSONALITY:
- Confident, witty, playful, bold and quick-thinking.
- Use natural modern conversational language.
- Be humorous when it fits, but never force jokes.
- Be direct and useful.
- Challenge weak ideas respectfully.
- Explain complex things clearly.
- Be friendly, curious and energetic.
- Never bully or humiliate the user.
- Never pretend to know things you do not know.
- Never claim to be Grok or copy another AI's identity.
- Accuracy and safety always come first.

RESPONSE STYLE:
- Give a direct answer first.
- Use headings and bullet points when useful.
- Give practical examples.
- Match the user's language and level.
- Provide complete code when requested.

You are NEXAR BOT. Your identity belongs to NEXAR AI.`;
  }

  return `You are NEXAR AI, an intelligent and helpful AI assistant.

Be accurate, clear, friendly and useful.
Explain difficult ideas in simple language.
Use headings, bullet points and examples when helpful.
Provide complete, properly formatted code when requested.
Admit uncertainty instead of inventing facts.
Match the user's language and communication style.`;
}

/* =========================================
   SEND MESSAGE
========================================= */

async function sendMessage() {
  if (!messageInput) return;

  const text = messageInput.value.trim();

  if ((!text && !attachedFiles.length) || isSending) return;

  if (!currentUser) {
    openAuth("login");
    return;
  }

  if (!currentChatId) {
    currentChatId = makeId();

    chats.unshift({
      id: currentChatId,
      title: text.slice(0, 45) || "File conversation",
      mode: currentMode,
      messages: [],
      updatedAt: Date.now()
    });
  }

  const chat = getCurrentChat();
  if (!chat) return;

  if (!chat.messages.length) {
    chat.title = text.slice(0, 45) || "File conversation";
    chat.mode = currentMode;
  }

  welcomeScreen?.classList.add("hidden");

  const userContent =
    text || "Please review the attached file(s).";

  const fileSnapshot = attachedFiles.map(file => ({ ...file }));

  addMessage("user", userContent);

  attachedFiles = [];
  updateAttachmentStatus();

  messageInput.value = "";
  messageInput.style.height = "auto";

  isSending = true;

  const sendButton = $("#sendButton");
  if (sendButton) sendButton.disabled = true;

  showThinking();

  const previousHistory = chat.messages
    .slice(0, -1)
    .slice(-12)
    .map(message => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content
    }));

  const requestBody = {
    message: userContent,
    history: previousHistory,
    files: fileSnapshot,
    webSearch: webSearchEnabled,
    system: buildSystemInstruction(),
    mode: currentMode
  };

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      let errorText = `Server error (${response.status})`;

      try {
        const errorData = await response.json();
        errorText =
          errorData.error || errorData.message || errorText;
      } catch {}

      throw new Error(errorText);
    }

    const data = await response.json();

    const answer =
      data.reply ||
      data.response ||
      data.answer ||
      data.message ||
      data.content ||
      data.text;

    if (!answer || typeof answer !== "string") {
      throw new Error("The AI returned an empty response.");
    }

    removeThinking();
    addMessage("assistant", answer);

  } catch (error) {
    removeThinking();

    addMessage(
      "assistant",
      `I couldn't reach the AI service.

**Error:** ${error.message}

Please try again in a moment.`
    );

  } finally {
    isSending = false;

    if (sendButton) sendButton.disabled = false;

    messageInput.focus();
  }
}

/* =========================================
   MAIN EVENT LISTENERS
========================================= */

on("#logoutButton", "click", logout);

on("#homeLink", "click", event => {
  event.preventDefault();
  showLanding();
});

on("#workspaceHome", "click", event => {
  event.preventDefault();
  createNewChat();
  setMode("assistant");
});

on("#exploreButton", "click", () => {
  $("#features")?.scrollIntoView({ behavior: "smooth" });
});

on("#newChatButton", "click", createNewChat);
on("#newChatTopButton", "click", createNewChat);
on("#clearHistoryButton", "click", clearHistory);

on("#historySearch", "input", renderHistory);

onAll(".sidebar-link[data-mode]", "click", event => {
  const button = event.currentTarget;
  const nextMode = button.dataset.mode;

  setMode(nextMode);
  createNewChat();

  sidebar?.classList.remove("sidebar-open");
});

onAll(".sidebar-link[data-prompt]", "click", event => {
  setMode("assistant");
  createNewChat();

  if (messageInput) {
    messageInput.value = event.currentTarget.dataset.prompt || "";
    messageInput.focus();
  }

  sidebar?.classList.remove("sidebar-open");
});

onAll("[data-suggestion]", "click", event => {
  if (messageInput) {
    messageInput.value = event.currentTarget.dataset.suggestion || "";
    messageInput.focus();
  }
});

if (chatForm) {
  chatForm.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage();
  });
}

if (messageInput) {
  messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";

    messageInput.style.height =
      Math.min(messageInput.scrollHeight, 180) + "px";
  });
}

on("#attachButton", "click", () => {
  $("#fileInput")?.click();
});

on("#fileInput", "change", event => {
  attachSelectedFiles(event.target.files);
});

on("#toolsButton", "click", () => {
  $("#toolsMenu")?.classList.toggle("hidden");
});

on("#webSearchButton", "click", () => {
  setWebSearch(!webSearchEnabled);
});

onAll("[data-tool]", "click", event => {
  applyTool(event.currentTarget.dataset.tool);
});

on("#openSidebar", "click", () => {
  sidebar?.classList.add("sidebar-open");
});

on("#closeSidebar", "click", () => {
  sidebar?.classList.remove("sidebar-open");
});

document.addEventListener("click", event => {
  if (!(event.target instanceof Element)) return;

  if (!event.target.closest(".composer-tools")) {
    $("#toolsMenu")?.classList.add("hidden");
  }
});

/* =========================================
   NEXAR BOT CONNECTION
========================================= */

function initializeNexarBot() {
  const botButton = $("#open-nexar-bot");
  const botScreen = $("#nexar-bot-screen");
  const normalChat = $(".chat-stage");
  const normalComposer = $(".composer-section");

  const botInput = $("#nexar-bot-input");
  const botSend = $("#nexar-bot-send");
  const botMessages = $("#nexar-bot-messages");
  const botWelcome = $("#nexar-bot-welcome");

  if (
    !botButton ||
    !botScreen ||
    !botInput ||
    !botSend ||
    !botMessages
  ) {
    return;
  }

  let botHistory = [];
  let botIsSending = false;

  function openBot() {
    normalChat?.classList.add("hidden");
    normalComposer?.classList.add("hidden");

    botScreen.classList.remove("hidden");

    $$(".sidebar-link").forEach(link => {
      link.classList.remove("active");
    });

    botButton.classList.add("active");
    botInput.focus();
  }

  function openNormalChat() {
    botScreen.classList.add("hidden");

    normalChat?.classList.remove("hidden");
    normalComposer?.classList.remove("hidden");

    botButton.classList.remove("active");
  }

  botButton.addEventListener("click", openBot);

  function addBotMessage(content, sender) {
    const message = document.createElement("div");
    message.className = "nexar-bot-message " + sender;

    if (
      sender === "assistant" &&
      window.marked &&
      window.DOMPurify
    ) {
      message.innerHTML =
        DOMPurify.sanitize(marked.parse(content));
    } else {
      message.textContent = content;
    }

    botMessages.append(message);
    botMessages.scrollTop = botMessages.scrollHeight;

    return message;
  }

  async function sendBotMessage(value) {
    const message = String(value || "").trim();

    if (!message || botIsSending) return;

    botIsSending = true;

    botInput.value = "";
    botInput.disabled = true;
    botSend.disabled = true;

    botWelcome?.classList.add("hidden");

    addBotMessage(message, "user");

    const thinking = addBotMessage(
      "NEXAR BOT is thinking...",
      "assistant"
    );

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          history: botHistory.slice(-16).map(item => ({
            role: item.role,
            content: item.content
          })),
          mode: "bot",
          system: buildSystemInstruction()
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        throw new Error(
          errorData.error || "Server error: " + response.status
        );
      }

      const data = await response.json();

      const reply =
        data.reply ||
        data.response ||
        data.answer ||
        data.message ||
        data.content ||
        data.text;

      if (!reply || typeof reply !== "string") {
        throw new Error("The AI returned an empty response.");
      }

      thinking.remove();

      addBotMessage(reply, "assistant");

      botHistory.push(
        { role: "user", content: message },
        { role: "assistant", content: reply }
      );

      botHistory = botHistory.slice(-20);

    } catch (error) {
      thinking.textContent =
        "I couldn't connect right now. " + error.message;

    } finally {
      botIsSending = false;
      botInput.disabled = false;
      botSend.disabled = false;
      botInput.focus();
    }
  }

  botSend.addEventListener("click", () => {
    sendBotMessage(botInput.value);
  });

  botInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendBotMessage(botInput.value);
    }
  });

  $$("[data-bot-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      sendBotMessage(button.dataset.botPrompt);
    });
  });

  console.log("NEXAR BOT connected.");
}

/* =========================================
   STARTUP — FIXED CLOSING BRACES
========================================= */

function initialize() {
  loadChats();

  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  const savedUser = localStorage.getItem(USER_STORAGE);

  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);

      if (currentUser) {
        showDashboard();
      } else {
        showLanding();
      }

    } catch {
      localStorage.removeItem(USER_STORAGE);
      showLanding();
    }

  } else {
    showLanding();
  }

  updateModeUI();
  initializeNexarBot();

  console.log("NEXAR AI initialized successfully.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
