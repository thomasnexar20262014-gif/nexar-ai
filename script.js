
/* =========================================
   NEXAR AI — MULTI-DASHBOARD INTEGRATION
   Dashboard navigation + free Text-to-Speech
========================================= */

(() => {
  const dashboardIds = {
    assistant: "chatDashboard",
    bot: "chatDashboard",
    agent: "chatDashboard",
    image: "imageDashboard",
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
    "url-converter": ["URL to MP4", "Work with permitted media links", "↗"],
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
    });

    target.classList.add("active");

    document.querySelectorAll(
      "[data-dashboard-target], [data-mode]"
    ).forEach(button => {
      button.classList.remove("active");
    });

    if (clickedButton) {
      clickedButton.classList.add("active");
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
  // FREE TEXT-TO-SPEECH
  // Uses speech synthesis built into browser
  // =====================================

  const speechText = document.getElementById("speechText");
  const speechVoice = document.getElementById("speechVoice");
  const speechRate = document.getElementById("speechRate");
  const generateSpeech = document.getElementById("generateSpeechButton");
  const stopSpeech = document.getElementById("stopSpeechButton");
  const speechResult = document.getElementById("speechResult");

  const speechSupported = "speechSynthesis" in window;

  function loadSpeechVoices() {
    if (!speechVoice || !speechSupported) return;

    const voices = speechSynthesis.getVoices();
    const previous = speechVoice.value;

    speechVoice.innerHTML = "";

    if (!voices.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Default browser voice";
      speechVoice.appendChild(option);
      return;
    }

    voices.forEach((voice, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent =
        voice.name + " (" + voice.lang + ")";
      speechVoice.appendChild(option);
    });

    if (previous && speechVoice.querySelector(
      `option[value="${previous}"]`
    )) {
      speechVoice.value = previous;
    }
  }

  if (speechSupported) {
    loadSpeechVoices();
    speechSynthesis.onvoiceschanged = loadSpeechVoices;
  }

  generateSpeech?.addEventListener("click", () => {
    if (!speechSupported) {
      if (speechResult) {
        speechResult.textContent =
          "Your browser does not support text-to-speech. Try Chrome.";
      }
      return;
    }

    const text = speechText?.value.trim();

    if (!text) {
      speechResult.textContent = "Enter some text first.";
      return;
    }

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();

    if (speechVoice?.value !== "") {
      const selected = voices[Number(speechVoice.value)];
      if (selected) utterance.voice = selected;
    }

    utterance.rate = Number(speechRate?.value || 1);

    utterance.onstart = () => {
      speechResult.textContent = "Speaking your text...";
      generateSpeech.disabled = true;
    };

    utterance.onend = () => {
      speechResult.textContent = "Finished speaking.";
      generateSpeech.disabled = false;
    };

    utterance.onerror = event => {
      speechResult.textContent =
        "Speech error: " + event.error;
      generateSpeech.disabled = false;
    };

    speechSynthesis.speak(utterance);
  });

  stopSpeech?.addEventListener("click", () => {
    if (speechSupported) speechSynthesis.cancel();

    if (speechResult) {
      speechResult.textContent = "Speech stopped.";
    }

    if (generateSpeech) generateSpeech.disabled = false;
  });

  // =====================================
  // VIDEO STUDIO — honest availability
  // =====================================

  document.getElementById("generateVideoButton")?.addEventListener("click", () => {
    const result = document.getElementById("videoResult");

    if (result) {
      result.textContent =
        "The Video Studio dashboard is ready. Video generation still needs a compatible video-generation service. No paid API has been connected.";
    }
  });

  // =====================================
  // MUSIC STUDIO — honest availability
  // =====================================

  document.getElementById("generateMusicButton")?.addEventListener("click", () => {
    const result = document.getElementById("musicResult");

    if (result) {
      result.textContent =
        "The Music Studio dashboard is ready. A music-generation service has not been connected yet.";
    }
  });

  // =====================================
  // URL TO MP4 — safe download guidance
  // =====================================

  document.getElementById("convertUrlButton")?.addEventListener("click", () => {
    const input = document.getElementById("videoUrlInput");
    const result = document.getElementById("urlConverterResult");

    if (!input || !result) return;

    const value = input.value.trim();

    if (!value) {
      result.textContent = "Please enter a media URL.";
      return;
    }

    let url;

    try {
      url = new URL(value);
    } catch {
      result.textContent = "Please enter a valid URL.";
      return;
    }

    if (!["https:", "http:"].includes(url.protocol)) {
      result.textContent = "Only HTTP and HTTPS links are supported.";
      return;
    }

    result.textContent =
      "This tool does not download or convert videos from arbitrary websites. Use a direct media-file link only when the owner permits downloading. A conversion service has not been connected yet.";
  });

  // =====================================
  // DOCUMENT STUDIO
  // =====================================

  document.getElementById("readDocumentButton")?.addEventListener("click", () => {
    const input = document.getElementById("documentInput");
    const result = document.getElementById("documentResult");

    if (!input || !result) return;

    const text = input.value.trim();

    result.textContent = text
      ? text
      : "Paste document text above to read it here.";
  });

  document.getElementById("summarizeDocumentButton")?.addEventListener("click", () => {
    const input = document.getElementById("documentInput");
    const text = input?.value.trim();

    if (!text) {
      document.getElementById("documentResult").textContent =
        "Paste document text first.";
      return;
    }

    if (typeof sendMessage === "function") {
      document.getElementById("messageInput").value =
        "Summarize this document clearly. Include its main ideas and important points:\n\n" +
        text.slice(0, 20000);

      openDashboard("assistant");
      document.getElementById("chatForm")?.requestSubmit();
    }
  });

  // =====================================
  // CODE STUDIO
  // =====================================

  document.getElementById("generateCodeButton")?.addEventListener("click", () => {
    const prompt = document.getElementById("codePrompt")?.value.trim();
    const language = document.getElementById("codeLanguage")?.value || "any language";

    if (!prompt) {
      document.getElementById("codeResult").textContent =
        "Describe the code you want to create.";
      return;
    }

    document.getElementById("messageInput").value =
      "Help me with " + language + " code:\n\n" + prompt;

    openDashboard("assistant");
    document.getElementById("chatForm")?.requestSubmit();
  });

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

  document.getElementById("historySearch")?.addEventListener("input", event => {
    const query = event.target.value.toLowerCase();

    document.querySelectorAll("#historyList button").forEach(button => {
      button.style.display =
        button.textContent.toLowerCase().includes(query) ? "" : "none";
    });
  });

  // Initial dashboard.
  document.querySelectorAll(".dashboard-view").forEach(view => {
    view.classList.remove("active");
  });

  const initialDashboard = document.getElementById("chatDashboard");
  initialDashboard?.classList.add("active");

  // Ensure dashboard is visible if a saved user is logged in.
  try {
    const savedUser = JSON.parse(
      localStorage.getItem("nexar_demo_user") || "null"
    );

    if (savedUser) {
      app.classList.add("active");
      app.style.display = "flex";
    }
  } catch {
    // Existing login setup handles invalid saved data.
  }

  console.log("NEXAR AI multi-dashboard integration loaded.");
})();
