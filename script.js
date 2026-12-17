const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

for (const button of document.querySelectorAll("[data-carousel]")) {
  button.addEventListener("click", () => {
    const track = document.getElementById(button.dataset.carousel);
    const card = track.firstElementChild;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({
      left: (card.getBoundingClientRect().width + gap) * Number(button.dataset.direction),
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  });
}

const scenarios = {
  presentation: [
    "Bonjour ! Je m’appelle Camille. Et vous, comment vous appelez-vous ?",
    "Enchantée ! Vous habitez dans quelle ville ?",
    "Qu’est-ce que vous aimez faire pendant votre temps libre ?",
    "Une dernière question : pourquoi est-ce que vous apprenez le français ?",
    "Merci pour la conversation ! À bientôt.",
  ],
  cafe: [
    "Bonjour, bienvenue ! Qu’est-ce que vous prenez ?",
    "Vous souhaitez aussi quelque chose à manger ?",
    "Très bien. C’est pour ici ou à emporter ?",
    "Ça fait huit euros. Vous payez par carte ou en espèces ?",
    "Merci et bonne journée !",
  ],
  gare: [
    "Bonjour ! Je peux vous aider ? Où allez-vous ?",
    "Pour quelle date voulez-vous un billet ?",
    "Vous préférez voyager le matin ou l’après-midi ?",
    "Vous voulez un aller simple ou un aller-retour ?",
    "Voici votre billet. Le train part de la voie deux. Bon voyage !",
  ],
};

const topic = document.querySelector("#chat-topic");
const chatLog = document.querySelector("#chat-log");
const chatInput = document.querySelector("#chat-input");
let turn = 0;

function addChatMessage(message, isUser = false) {
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  if (isUser) paragraph.className = "chat-user";
  chatLog.append(paragraph);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function resetChat() {
  turn = 0;
  chatLog.replaceChildren();
  chatInput.value = "";
  addChatMessage(scenarios[topic.value][0]);
}

topic.addEventListener("change", resetChat);
document.querySelector("#chat-reset").addEventListener("click", () => {
  resetChat();
  chatInput.focus();
});
document.querySelector("#chat-form").addEventListener("submit", event => {
  event.preventDefault();
  const reply = chatInput.value.trim();
  if (!reply) return;

  const lines = scenarios[topic.value];
  addChatMessage(reply, true);
  chatInput.value = "";

  if (turn < lines.length - 1 && /^(bonjour|salut|bonsoir|coucou|oi|ol[áa]|hello)[!?.\s]*$/i.test(reply)) {
    addChatMessage("Bonjour ! " + lines[turn].split(/[!.] /).at(-1));
  } else if (turn < lines.length - 1) {
    turn += 1;
    addChatMessage(lines[turn]);
  } else {
    addChatMessage("Vous pouvez recommencer ou choisir une autre situation pour continuer.");
  }
});
resetChat();

const interest = document.querySelector("#interest-form");
interest.querySelector('button[type="submit"]').disabled = false;
const notice = document.querySelector("#interest-error");
const planNotice = document.querySelector("#selected-plan");
const preview = document.querySelector("#message-preview");
const messageField = document.querySelector("#message-text");
const copyStatus = document.querySelector("#copy-status");
let selectedPlan = null;

function clearPlan() {
  selectedPlan = null;
  planNotice.hidden = true;
}

for (const link of document.querySelectorAll("[data-plan]")) {
  link.addEventListener("click", () => {
    const option = document.querySelector("#interest-" + link.dataset.mode);
    option.checked = true;
    selectedPlan = { name: link.dataset.plan, option };
    planNotice.textContent = "Plano escolhido: " + selectedPlan.name;
    planNotice.hidden = false;
    preview.hidden = true;
  });
}

interest.addEventListener("input", () => {
  notice.hidden = true;
  preview.hidden = true;
  if (selectedPlan && !selectedPlan.option.checked) clearPlan();
});

interest.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(interest);
  const field = name => String(data.get(name) || "").trim();
  const phone = field("whatsapp");
  const instagram = field("instagram");
  const modalities = data.getAll("modalidade");
  const name = field("nome");
  const city = field("cidade");
  const goal = field("objetivo");
  let error = "";

  if (!(name && city && goal)) {
    error = "Preencha o nome, a cidade e o país e conte seu objetivo.";
  } else if (phone && phone.replace(/\D/g, "").length < 8) {
    error = "Revise o número de WhatsApp com DDD.";
  } else if (!(phone || instagram)) {
    error = "Informe seu WhatsApp ou Instagram para receber um retorno.";
  } else if (modalities.length === 0) {
    error = "Escolha pelo menos uma modalidade de aula.";
  }

  notice.textContent = error;
  notice.hidden = !error;
  if (error) return;

  const lines = [
    "Oi, Ísis! Tenho interesse nas suas aulas de francês.",
    "",
    "Nome: " + name,
    "Cidade e país: " + city,
    "Meu objetivo: " + goal,
    "Experiência com francês: " + field("experiencia"),
    "Tenho interesse em: " + modalities.join("; "),
  ];
  if (phone) lines.push("WhatsApp: " + phone);
  if (instagram) lines.push("Instagram: " + instagram);
  if (selectedPlan) lines.push("Plano: " + selectedPlan.name);
  messageField.value = lines.join("\n");
  copyStatus.textContent = "Copie a mensagem e cole na conversa para enviar.";
  preview.hidden = false;
  messageField.focus({ preventScroll: true });
  preview.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "nearest" });
});

document.querySelector("#copy-message").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(messageField.value);
    copyStatus.textContent = "Mensagem copiada. Abra a conversa e cole o texto para enviar.";
  } catch {
    messageField.focus();
    messageField.select();
    copyStatus.textContent = "A mensagem está selecionada. Use a opção de copiar do seu dispositivo.";
  }
});
