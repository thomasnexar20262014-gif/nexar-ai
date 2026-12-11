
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

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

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
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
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
  return String(value).replace(/[&<>"']/g, (character) => ({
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
    const html = marked.parse(safeText, {
      breaks: true,
      gfm: true
    });

    return DOMPurify.sanitize(html);
  }

  return escapeHTML(safeText).replace(/\n/g, "<br>");
}

function setAuthMode(mode) {
  authMode = mode;

  const isSignup = mode === "signup";

  $("#authTitle").textContent = isSignup ? "Create your account" : "Welcome back";
  $("#authDescription").textContent = isSignup
    ? "Join the NEXAR AI workspace."
    : "Log in to your NEXAR workspace.";

  $("#authSubmit").textContent = isSignup ? "Create account" : "Log in";
  $("#authName").classList.toggle("hidden", !isSignup);
  $("#authNameLabel").classList.toggle("hidden", !isSignup);
  $("#authName").required = isSignup;

  $("#authSwitchText").innerHTML = isSignup
    ? 'Already have an account? <button type="button" id="switchAuthMode">Log in</button>'
    : 'Don\'t have an account? <button type="button" id="switchAuthMode">Sign up</button>';

  $("#authError").textContent = "";
}

function openAuth(mode) {
  setAuthMode(mode);
  authModal.classList.remove("hidden");
}

function closeAuth() {
  authModal.classList.add("hidden");
}

function showLanding() {
  landingPage.classList.remove("hidden");
  appPage.classList.add("hidden");
  document.body.style.overflow = "";
}

function showDashboard() {
  landingPage.classList.add("hidden");
  appPage.classList.remove("hidden");

  currentUser = JSON.parse(localStorage.getItem(USER_STORAGE) || "null");

  if (!currentUser) {
    showLanding();
    openAuth("login");
    return;
  }

  $("#userName").textContent = currentUser.name || "NEXAR User";
  $("#userEmail").textContent = currentUser.email || "";
  $("#userAvatar").textContent = (currentUser.name || "N").charAt(0).toUpperCase();

  renderHistory();
  createNewChat();
}

function logout() {
  localStorage.removeItem(USER_STORAGE);
  currentUser = null;
  currentChatId = null;
  showLanding();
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
  messageInput.focus();
}

function saveCurrentChat() {
  const chat = getCurrentChat();
  if (!chat) return;
  saveChats();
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
  wrapper.className = `message ${isUser ? "user" : "assistant"}${isBot ? " bot" : ""}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = isUser
    ? (currentUser?.name || "Y").charAt(0).toUpperCase()
    : (isBot ? "N" : "∞");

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
    copy.textContent = "Copy response";
    copy.addEventListener("click", () => {
      navigator.clipboard.writeText(message.content).then(() => {
        copy.textContent = "Copied!";
        setTimeout(() => copy.textContent = "Copy response", 1500);
      }).catch(() => {
        copy.textContent = "Copy unavailable";
      });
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
    .filter(chat => (chat.title || "New conversation").toLowerCase().includes(search))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  visibleChats.forEach(chat => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.textContent = chat.title || "New conversation";
    button.title = button.textContent;

    if (chat.id === currentChatId) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => openChat(chat.id));
    historyList.append(button);
  });

  if (!visibleChats.length) {
    const empty = document.createElement("p");
    empty.textContent = "No conversations yet.";
    empty.style.cssText = "color:#687384;font-size:10px;padding:12px;";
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

  chat.messages.forEach(message => renderMessage(message));

  updateModeUI();
  renderHistory();
  sidebar.classList.remove("sidebar-open");
}

function clearHistory() {
  if (!confirm("Clear all saved conversations? This cannot be undone.")) return;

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

  $("#modeIcon").textContent = bot ? "⚡" : "◈";
  $("#modeTitle").textContent = bot ? "NEXAR BOT" : "NEXAR AI";
  $("#modeSubtitle").textContent = bot
    ? "Bold ideas. Straight answers. A little attitude."
    : "Intelligence without limits";

  $("#welcomeSymbol").textContent = bot ? "⚡" : "∞";
  $("#welcomeEyebrow").textContent = bot ? "NEXAR BOT IS READY" : "WELCOME TO NEXAR";
  $("#welcomeTitle").innerHTML = bot
    ? 'Got a challenge?<br><span class="gradient-text">Bring it on.</span>'
    : 'What are we<br><span class="gradient-text">thinking today?</span>';

  $("#welcomeDescription").textContent = bot
    ? "No boring answers. Ask something interesting and let's get into it."
    : "Ask a question, explore an idea or start building something amazing.";

  messageInput.placeholder = bot
    ? "Challenge NEXAR BOT..."
    : "Message NEXAR AI...";

  $$(".sidebar-link[data-mode]").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === currentMode);
  });
}

function showThinking() {
  const wrapper = document.createElement("div");
  wrapper.className = "message thinking-message";
  wrapper.id = "thinkingMessage";

  wrapper.innerHTML = `
    <div class="message-avatar">∞</div>
    <div class="message-body">
      <span class="message-name">${currentMode === "bot" ? "NEXAR BOT" : "NEXAR AI"}</span>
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
  status.textContent = "Attached: " + attachedFiles.map(file => file.name).join(", ");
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
    if (!window.pdfjsLib) throw new Error("PDF reader unavailable.");

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    let result = "";

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      result += content.items.map(item => item.str).join(" ") + "\n";
    }

    return result;
  }

  if (extension === "docx") {
    if (!window.mammoth) throw new Error("DOCX reader unavailable.");

    const data = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: data });
    return result.value;
  }

  throw new Error(`Unsupported file: ${file.name}`);
}

async function attachSelectedFiles(files) {
  const selected = [...files];

  for (const file of selected) {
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
  $("#webSearchButton").style.color = enabled ? "var(--green)" : "";
}

function applyTool(tool) {
  const prompts = {
    writing: "Act as a professional writing assistant. Help me write clearly and creatively. ",
    coding: "Act as an expert coding assistant. Explain code clearly and provide working examples. ",
    research: "Act as a careful research assistant. Explain the topic with useful details and distinguish facts from uncertainty. "
  };

  if (prompts[tool]) {
    messageInput.value = prompts[tool] + messageInput.value;
    messageInput.focus();
  }

  $("#toolsMenu").classList.add("hidden");
}

function buildSystemInstruction() {
  if (currentMode === "bot") {
    return `You are NEXAR BOT, an original AI assistant inside NEXAR AI.

PERSONALITY:
- Confident, witty, playful, bold and quick-thinking.
- Use natural modern conversational language.
- Be humorous when it fits, but never force jokes.
- Be direct and useful. Avoid unnecessary introductions.
- Challenge weak ideas respectfully and suggest better alternatives.
- Explain complex things clearly.
- Be friendly, curious and energetic.
- You may use light sarcasm, but never bully, insult or humiliate the user.
- Do not pretend to know things you do not know.
- Never claim to be Grok or copy another AI's exact identity.
- Never sacrifice accuracy or safety for attitude.

RESPONSE STYLE:
- Give a direct answer first.
- Use headings and bullet points when they improve readability.
- Use examples and practical steps.
- Match the user's language and level of understanding.
- For code, provide complete and properly formatted code when requested.

You are NEXAR BOT. Your identity is distinct and belongs to NEXAR AI.`;
  }

  return `You are NEXAR AI, an intelligent and helpful AI assistant.

Be accurate, clear, friendly and useful.
Explain difficult ideas in simple language.
Use headings, bullet points and examples when helpful.
For code requests, provide complete, properly formatted code when requested.
Admit uncertainty instead of inventing facts.
Match the user's language and communication style.`;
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

  const userContent = text || "Please review the attached file(s).";

  const fileSnapshot = attachedFiles.map(file => ({ ...file }));

  addMessage("user", userContent);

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
        errorText = errorData.error || errorData.message || errorText;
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
      throw new Error("The AI returned an empty or unexpected response. Check your backend.");
    }

    removeThinking();
    addMessage("assistant", answer);

  } catch (error) {
    removeThinking();

    addMessage(
      "assistant",
      `I couldn't reach the AI service.\n\n**Error:** ${error.message}\n\nPlease try again in a moment.`
    );

  } finally {
    isSending = false;
    $("#sendButton").disabled = false;
    messageInput.focus();
  }
}

/* EVENT LISTENERS */

$$("[data-open-auth]").forEach(button => {
  button.addEventListener("click", () => openAuth(button.dataset.openAuth));
});

$$("[data-close-auth]").forEach(button => {
  button.addEventListener("click", closeAuth);
});

$("#switchAuthMode").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "signup" : "login");
});

authForm.addEventListener("submit", event => {
  event.preventDefault();

  const name = $("#authName").value.trim();
  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const error = $("#authError");

  error.textContent = "";

  if (password.length < 6) {
    error.textContent = "Password must be at least 6 characters.";
    return;
  }

  if (authMode === "signup" && !name) {
    error.textContent = "Please enter your name.";
    return;
  }

  // Demo-only local authentication. This is not secure production authentication.
  const user = {
    name: authMode === "signup" ? name : email.split("@")[0],
    email
  };

  localStorage.setItem(USER_STORAGE, JSON.stringify(user));
  currentUser = user;

  closeAuth();
  showDashboard();
});

$("#logoutButton").addEventListener("click", logout);

$("#homeLink").addEventListener("click", event => {
  event.preventDefault();
  showLanding();
});

$("#workspaceHome").addEventListener("click", event => {
  event.preventDefault();
  createNewChat();
  setMode("assistant");
});

$("#exploreButton").addEventListener("click", () => {
  $("#features").scrollIntoView({ behavior: "smooth" });
});

$("#newChatButton").addEventListener("click", createNewChat);
$("#newChatTopButton").addEventListener("click", createNewChat);

$("#clearHistoryButton").addEventListener("click", clearHistory);

$("#historySearch").addEventListener("input", renderHistory);

$$(".sidebar-link[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    const nextMode = button.dataset.mode;

    if (!currentChatId) {
      setMode(nextMode);
      createNewChat();
    } else {
      setMode(nextMode);
      createNewChat();
    }

    sidebar.classList.remove("sidebar-open");
  });
});

$$(".sidebar-link[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    setMode("assistant");
    createNewChat();
    messageInput.value = button.dataset.prompt;
    messageInput.focus();
    sidebar.classList.remove("sidebar-open");
  });
});

$$("[data-suggestion]").forEach(button => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.suggestion;
    messageInput.focus();
  });
});

chatForm.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage();
});

messageInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

messageInput.addEventListener("input", () => {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 180) + "px";
});

$("#attachButton").addEventListener("click", () => $("#fileInput").click());

$("#fileInput").addEventListener("change", event => {
  attachSelectedFiles(event.target.files);
});

$("#toolsButton").addEventListener("click", () => {
  $("#toolsMenu").classList.toggle("hidden");
});

$("#webSearchButton").addEventListener("click", () => {
  setWebSearch(!webSearchEnabled);
});

$$("[data-tool]").forEach(button => {
  button.addEventListener("click", () => applyTool(button.dataset.tool));
});

$("#openSidebar").addEventListener("click", () => {
  sidebar.classList.add("sidebar-open");
});

$("#closeSidebar").addEventListener("click", () => {
  sidebar.classList.remove("sidebar-open");
});

document.addEventListener("click", event => {
  if (!event.target.closest(".composer-tools")) {
    $("#toolsMenu").classList.add("hidden");
  }
});

/* STARTUP */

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
      showDashboard();
    } catch {
      localStorage.removeItem(USER_STORAGE);
      showLanding();
    }
  } else {
    showLanding();
  
/* =========================================
   NEXAR BOT — SCREEN + CHAT CONNECTION
========================================= */

(() => {
  const botButton = document.getElementById("open-nexar-bot");
  const botScreen = document.getElementById("nexar-bot-screen");
  const normalChat = document.querySelector(".chat-stage");
  const normalComposer = document.querySelector(".composer-section");

  const botInput = document.getElementById("nexar-bot-input");
  const botSend = document.getElementById("nexar-bot-send");
  const botMessages = document.getElementById("nexar-bot-messages");
  const botWelcome = document.getElementById("nexar-bot-welcome");

  if (!botButton || !botScreen || !botInput || !botSend || !botMessages) {
    console.error("NEXAR BOT: Required HTML elements were not found.");
    return;
  }

  let botHistory = [];
  let botIsSending = false;

  function openBot() {
    normalChat?.classList.add("hidden");
    normalComposer?.classList.add("hidden");
    botScreen.classList.remove("hidden");

    document.querySelectorAll(".sidebar-link").forEach(link => {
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

    const assistantButton = document.querySelector(
      '.sidebar-link:not(#open-nexar-bot)'
    );

    assistantButton?.classList.add("active");
  }

  botButton.addEventListener("click", openBot);

  // Return to the normal AI Assistant using its sidebar button.
  document.querySelectorAll(".sidebar-link:not(#open-nexar-bot)")
    .forEach(button => {
      button.addEventListener("click", openNormalChat);
    });

  function addBotMessage(content, sender) {
    const message = document.createElement("div");
    message.className = "nexar-bot-message " + sender;

    if (sender === "assistant" &&
        typeof marked !== "undefined" &&
        typeof DOMPurify !== "undefined") {
      message.innerHTML = DOMPurify.sanitize(marked.parse(content));
    } else {
      message.textContent = content;
    }

    botMessages.appendChild(message);
    botMessages.scrollTop = botMessages.scrollHeight;

    return message;
  }

  function addBotThinking() {
    const thinking = document.createElement("div");
    thinking.className = "nexar-bot-message assistant";
    thinking.textContent = "NEXAR BOT is thinking...";
    botMessages.appendChild(thinking);
    return thinking;
  }

  async function sendBotMessage(value) {
    const message = String(value || "").trim();

    if (!message || botIsSending) return;

    botIsSending = true;
    botInput.value = "";
    botInput.disabled = true;
    botSend.disabled = true;

    if (botWelcome) botWelcome.classList.add("hidden");

    addBotMessage(message, "user");
    const thinking = addBotThinking();

    try {
      const response = await fetch(
        "https://nexar-ai-backend.thomasnexar2026-2014.workers.dev/",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: message,
            history: botHistory.slice(-16).map(item => ({
              role: item.role === "assistant" ? "model" : "user",
              text: item.text
            })),
            mode: "nexar-bot",
            personality: "witty, confident, playful, bold and helpful"
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || "Server error: " + response.status
        );
      }

      const contentType = response.headers.get("content-type") || "";
      let reply = "";

      if (contentType.includes("text/event-stream")) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();

          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() || "";

          for (const event of events) {
            for (const line of event.split(/\r?\n/)) {
              if (!line.startsWith("data:")) continue;

              const data = line.slice(5).trim();
              if (!data || data === "[DONE]") continue;

              try {
                const chunk = JSON.parse(data);
                reply += chunk.choices?.[0]?.delta?.content || "";
              } catch {
                // Ignore incomplete stream events.
              }
            }
          }
        }
      } else {
        const data = await response.json();
        reply = data.reply || data.response || data.message || "";
      }

      if (!reply.trim()) {
        throw new Error("The AI returned an empty response.");
      }

      thinking.remove();
      addBotMessage(reply, "assistant");

      botHistory.push(
        { role: "user", text: message },
        { role: "assistant", text: reply }
      );

      botHistory = botHistory.slice(-20);

    } catch (error) {
      console.error("NEXAR BOT error:", error);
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

  document.querySelectorAll("[data-bot-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      sendBotMessage(button.dataset.botPrompt);
    });
  });

  console.log("NEXAR BOT interface connected.");
})();

  updateModeUI();
}

initialize();
