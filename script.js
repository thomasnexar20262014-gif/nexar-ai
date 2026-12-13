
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

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function loadChats() {
  try {
    chats = JSON.parse(localStorage.getItem(CHAT_STORAGE) || "[]");
    if (!Array.isArray(chats)) chats = [];
  } catch {
    chats = [];
  }
}

function saveChats() {
  localStorage.setItem(CHAT_STORAGE, JSON.stringify(chats));
}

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
  const safeText = String(value || "");

  if (window.marked && window.DOMPurify) {
    return DOMPurify.sanitize(marked.parse(safeText, {
      breaks: true,
      gfm: true
    }));
  }

  return escapeHTML(safeText).replace(/\n/g, "<br>");
}

/* AUTHENTICATION */

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";

  $("#authTitle").textContent =
    signup ? "Create your account" : "Welcome back";

  $("#authDescription").textContent =
    signup
      ? "Join the NEXAR AI workspace."
      : "Log in to your NEXAR workspace.";

  $("#authSubmit").textContent =
    signup ? "Create account" : "Log in";

  $("#authName").classList.toggle("hidden", !signup);
  $("#authNameLabel").classList.toggle("hidden", !signup);
  $("#authName").required = signup;

  $("#authSwitchText").innerHTML = signup
    ? 'Already have an account? <button type="button" id="switchAuthMode">Log in</button>'
    : 'Don\'t have an account? <button type="button" id="switchAuthMode">Sign up</button>';

  $("#authError").textContent = "";
}

function openAuth(mode = "login") {
  setAuthMode(mode);
  authModal.classList.remove("hidden");
}

function closeAuth() {
  authModal.classList.add("hidden");
}

function showLanding() {
  landingPage.classList.remove("hidden");
  appPage.classList.add("hidden");
  authModal.classList.add("hidden");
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

  landingPage.classList.add("hidden");
  appPage.classList.remove("hidden");

  $("#userName").textContent =
    currentUser.name || "NEXAR User";

  $("#userEmail").textContent =
    currentUser.email || "";

  $("#userAvatar").textContent =
    (currentUser.name || "N").charAt(0).toUpperCase();

  renderHistory();
  createNewChat();
}

function logout() {
  localStorage.removeItem(USER_STORAGE);
  currentUser = null;
  currentChatId = null;
  showLanding();
}

function handleAuthSubmit(event) {
  event.preventDefault();

  const name = $("#authName").value.trim();
  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const error = $("#authError");

  error.textContent = "";

  if (!email || !password) {
    error.textContent = "Please enter your email and password.";
    return;
  }

  if (password.length < 6) {
    error.textContent = "Password must be at least 6 characters.";
    return;
  }

  if (authMode === "signup" && !name) {
    error.textContent = "Please enter your name.";
    return;
  }

  // Demo-only login. Not secure production authentication.
  const user = {
    name: authMode === "signup"
      ? name
      : email.split("@")[0],
    email
  };

  localStorage.setItem(USER_STORAGE, JSON.stringify(user));
  currentUser = user;

  closeAuth();
  showDashboard();
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function createNewChat() {
  currentChatId = null;
  chatMessages.innerHTML = "";
  welcomeScreen.classList.remove("hidden");
  messageInput.value = "";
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

  if (save) {
    chat.updatedAt = Date.now();
    saveChats();
    renderHistory();
  }

  renderMessage(message);
  return message;
}

function renderMessage(message) {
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
    : isBot ? "NEXAR BOT" : "NEXAR AI";

  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML = formatMarkdown(message.content);

  body.append(name, content);

  if (!isUser) {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copy = document.createElement("button");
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
  const search = ($("#historySearch")?.value || "").toLowerCase();

  historyList.innerHTML = "";

  const visibleChats = [...chats]
    .filter(chat =>
      (chat.title || "New conversation")
        .toLowerCase()
        .includes(search)
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);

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
    historyList.append(empty);
  }
}

function openChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  currentChatId = id;
  currentMode = chat.mode || "assistant";

  chatMessages.innerHTML = "";
  welcomeScreen.classList.add("hidden");

  chat.messages.forEach(renderMessage);

  updateModeUI();
  renderHistory();
  sidebar.classList.remove("sidebar-open");
}

function clearHistory() {
  if (!confirm("Clear all saved conversations?")) return;

  chats = [];
  currentChatId = null;
  saveChats();
  createNewChat();
}

function setMode(mode) {
  currentMode = mode === "bot" ? "bot" : "assistant";

  const chat = getCurrentChat();

  if (chat && chat.messages.length === 0) {
    chat.mode = currentMode;
    saveChats();
  }

  updateModeUI();
}

function updateModeUI() {
  const bot = currentMode === "bot";

  appPage.classList.toggle("bot-mode", bot);

  $("#modeIcon").textContent = bot ? "∞" : "◈";
  $("#modeTitle").textContent = bot ? "NEXAR BOT" : "NEXAR AI";

  $("#modeSubtitle").textContent = bot
    ? "Bold ideas. Straight answers. A little attitude."
    : "Intelligence without limits";

  $("#welcomeSymbol").textContent = "∞";

  $("#welcomeEyebrow").textContent =
    bot ? "NEXAR BOT IS READY" : "WELCOME TO NEXAR";

  $("#welcomeTitle").innerHTML = bot
    ? 'Got a challenge?<br><span class="gradient-text">Bring it on.</span>'
    : 'What are we<br><span class="gradient-text">thinking today?</span>';

  $("#welcomeDescription").textContent = bot
    ? "No boring answers. Ask something interesting."
    : "Ask a question, explore an idea or build something amazing.";

  messageInput.placeholder =
    bot ? "Challenge NEXAR BOT..." : "Message NEXAR AI...";

  $$(".sidebar-link[data-mode]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.mode === currentMode
    );
  });
}

function showThinking() {
  const wrapper = document.createElement("div");
  wrapper.className = "message thinking-message";
  wrapper.id = "thinkingMessage";

  wrapper.innerHTML = `
    <div class="message-avatar">∞</div>
    <div class="message-body">
      <span class="message-name">NEXAR AI</span>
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

function updateAttachmentStatus() {
  const status = $("#attachmentStatus");

  if (!attachedFiles.length) {
    status.classList.add("hidden");
    status.textContent = "";
    return;
  }

  status.classList.remove("hidden");
  status.textContent =
    "Attached: " + attachedFiles.map(file => file.name).join(", ");
}

async function readFile(file) {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error(`${file.name} is larger than 5 MB.`);
  }

  const extension = file.name.split(".").pop().toLowerCase();

  if (["txt", "md", "csv", "json", "html", "xml", "log"].includes(extension)) {
    return await file.text();
  }

  if (extension === "pdf" && window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const pdf = await pdfjsLib.getDocument({
      data: await file.arrayBuffer()
    }).promise;

    let result = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      result += content.items.map(item => item.str).join(" ") + "\n";
    }

    return result;
  }

  if (extension === "docx" && window.mammoth) {
    const result = await mammoth.extractRawText({
      arrayBuffer: await file.arrayBuffer()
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
  $("#fileInput").value = "";
}

function setWebSearch(enabled) {
  webSearchEnabled = enabled;

  $("#webSearchState").textContent = enabled ? "ON" : "OFF";
  $("#webSearchButton").style.color =
    enabled ? "var(--green)" : "";
}

function buildSystemInstruction() {
  if (currentMode === "bot") {
    return `You are NEXAR BOT, an original AI assistant inside NEXAR AI.

PERSONALITY:
- Confident, witty, playful and bold.
- Use natural modern conversational language.
- Be humorous when it fits.
- Be direct and useful.
- Challenge weak ideas respectfully.
- Never pretend to know things you do not know.
- Never claim to be Grok.
- Be accurate and safe.

RESPONSE STYLE:
- Answer directly.
- Use headings and bullet points when helpful.
- Give practical steps and examples.
- Provide complete code when requested.

Your identity is NEXAR BOT.`;
  }

  return `You are NEXAR AI, an intelligent and helpful AI assistant.

Be accurate, clear, friendly and useful.
Explain difficult ideas simply.
Use headings, bullets and examples when helpful.
Provide complete code when requested.
Admit uncertainty instead of inventing facts.`;
}

async function sendMessage() {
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

  welcomeScreen.classList.add("hidden");

  const fileSnapshot = attachedFiles.map(file => ({ ...file }));

  addMessage("user", text || "Please review the attached files.");

  attachedFiles = [];
  updateAttachmentStatus();

  messageInput.value = "";
  messageInput.style.height = "auto";

  isSending = true;
  $("#sendButton").disabled = true;
  showThinking();

  const previousHistory = chat.messages
    .slice(0, -1)
    .slice(-12)
    .map(message => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content
    }));

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text || "Please review the attached files.",
        history: previousHistory,
        files: fileSnapshot,
        webSearch: webSearchEnabled,
        system: buildSystemInstruction(),
        mode: currentMode
      })
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || data.message || `Server error (${response.status})`);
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
      `I couldn't reach the AI service.\n\n**Error:** ${error.message}\n\nPlease try again.`
    );
  } finally {
    isSending = false;
    $("#sendButton").disabled = false;
    messageInput.focus();
  }
}

/* EVENT LISTENERS */

/* Login and signup buttons */
document.addEventListener("click", event => {
  const openButton = event.target.closest("[data-open-auth]");

  if (openButton) {
    openAuth(openButton.dataset.openAuth);
    return;
  }

  const closeButton = event.target.closest("[data-close-auth]");

  if (closeButton) {
    closeAuth();
    return;
  }

  const switchButton = event.target.closest("#switchAuthMode");

  if (switchButton) {
    setAuthMode(authMode === "login" ? "signup" : "login");
  }
});

/* Login form */
authForm.addEventListener("submit", handleAuthSubmit);

/* Logout */
$("#logoutButton").addEventListener("click", logout);

/* Landing page home */
$("#homeLink").addEventListener("click", event => {
  event.preventDefault();
  showLanding();
});

/* Workspace home */
$("#workspaceHome").addEventListener("click", event => {
  event.preventDefault();
  createNewChat();
  setMode("assistant");
});

/* Explore features */
$("#exploreButton").addEventListener("click", () => {
  $("#features").scrollIntoView({ behavior: "smooth" });
});

/* New chat */
$("#newChatButton").addEventListener("click", createNewChat);
$("#newChatTopButton").addEventListener("click", createNewChat);

/* History */
$("#clearHistoryButton").addEventListener("click", clearHistory);
$("#historySearch").addEventListener("input", renderHistory);

/* Sidebar modes */
$$(".sidebar-link[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    const mode = button.dataset.mode;

    setMode(mode);
    createNewChat();

    sidebar.classList.remove("sidebar-open");
  });
});

/* Sidebar prompts */
$$(".sidebar-link[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    setMode("assistant");
    createNewChat();

    messageInput.value = button.dataset.prompt;
    messageInput.focus();

    sidebar.classList.remove("sidebar-open");
  });
});

/* Suggestions */
$$("[data-suggestion]").forEach(button => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.suggestion;
    messageInput.focus();
  });
});

/* Chat form */
chatForm.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage();
});

/* Enter to send */
messageInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

/* Auto resize */
messageInput.addEventListener("input", () => {
  messageInput.style.height = "auto";
  messageInput.style.height =
    Math.min(messageInput.scrollHeight, 180) + "px";
});

/* File uploads */
$("#attachButton").addEventListener("click", () => {
  $("#fileInput").click();
});

$("#fileInput").addEventListener("change", event => {
  attachSelectedFiles(event.target.files);
});

/* Image upload selection */
$("#imageAttachButton").addEventListener("click", () => {
  $("#imageInput").click();
});

/* Tools menu */
$("#toolsButton").addEventListener("click", () => {
  $("#toolsMenu").classList.toggle("hidden");
});

$("#webSearchButton").addEventListener("click", () => {
  setWebSearch(!webSearchEnabled);
});

$$("[data-tool]").forEach(button => {
  button.addEventListener("click", () => {
    const prompts = {
      writing: "Act as a professional writing assistant. ",
      coding: "Act as an expert coding assistant. ",
      research: "Act as a careful research assistant. "
    };

    const prompt = prompts[button.dataset.tool];

    if (prompt) {
      messageInput.value = prompt + messageInput.value;
      messageInput.focus();
    }

    $("#toolsMenu").classList.add("hidden");
  });
});

/* Mobile sidebar */
$("#openSidebar").addEventListener("click", () => {
  sidebar.classList.add("sidebar-open");
});

$("#closeSidebar").addEventListener("click", () => {
  sidebar.classList.remove("sidebar-open");
});

/* Close tools menu */
document.addEventListener("click", event => {
  if (!event.target.closest(".composer-tools")) {
    $("#toolsMenu").classList.add("hidden");
  }
});

/* Voice input */
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;

  $("#voiceInputButton").addEventListener("click", () => {
    recognition.start();
  });

  recognition.onresult = event => {
    messageInput.value +=
      event.results[0][0].transcript + " ";
    messageInput.focus();
  };

  recognition.onerror = () => {
    console.warn("Voice recognition could not start.");
  };
} else {
  $("#voiceInputButton").addEventListener("click", () => {
    alert("Voice input is not supported in this browser.");
  });
}

/* Read latest AI reply aloud */
$("#speakReplyButton").addEventListener("click", () => {
  const messages = chatMessages.querySelectorAll(
    ".message.assistant .message-content"
  );

  if (!messages.length || !("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(
    messages[messages.length - 1].innerText
  );

  utterance.lang = "en-IN";
  speechSynthesis.speak(utterance);
});

$("#stopSpeakingButton").addEventListener("click", () => {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }
});

/* STARTUP */
function initialize() {
  loadChats();

  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  try {
    const savedUser = JSON.parse(
      localStorage.getItem(USER_STORAGE) || "null"
    );

    if (savedUser) {
      currentUser = savedUser;
      showDashboard();
    } else {
      showLanding();
    }
  } catch {
    localStorage.removeItem(USER_STORAGE);
    showLanding();
  }

  updateModeUI();

  console.log("NEXAR AI initialized successfully.");
}

initialize();
