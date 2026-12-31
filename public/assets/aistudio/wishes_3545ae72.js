"use strict";

const wishEditor = document.querySelector("#wish-editor");
const welcome = document.querySelector("#greeting");
const wishForm = document.querySelector("#wish-form");
const recipient = document.querySelector("#recipient");
const wishTone = document.querySelector("#wish-tone");
const wishInput = document.querySelector("#wish-input");
const suggestionButton = document.querySelector("#suggest-wish");
const suggestionStatus = document.querySelector("#suggestion-status");
const suggestionList = document.querySelector("#wish-suggestions");
const shareStatus = document.querySelector("#share-status");
const shareLink = document.querySelector("#share-link");
const shareLinkBox = document.querySelector("#share-link-box");
const wishReveal = document.querySelector("#wish-reveal");
const incoming = document.querySelector("#incoming-card");

const wishTemplates = {
  warm: [
    "Chúc 2027 có thật nhiều bình an, đủ niềm vui để mỉm cười và đủ thời gian cho những người mình thương.",
    "Mong năm mới đem đến những buổi sáng nhẹ lòng, những bữa cơm đông đủ và thật nhiều điều đáng nhớ.",
    "Chúc năm 2027 mỗi ngày đều có một niềm vui nhỏ, và những ước mong lớn dần thành hiện thực.",
  ],
  playful: [
    "Chúc 2027 đầy tiếng cười, đầy món ngon, đầy pin và luôn đầy lịch hẹn với những người đáng yêu!",
    "Năm mới chúc may mắn đến nhanh như pháo hoa, còn chuyện buồn bay xa trước khi kịp đếm tới ba!",
    "Chúc 2027 ví đầy, tim vui, ngủ ngon và mở mắt ra là có thêm lý do để ăn mừng!",
  ],
  formal: [
    "Kính chúc năm 2027 dồi dào sức khỏe, gia đình bình an và mọi dự định đều thuận lợi.",
    "Nhân dịp năm mới, xin gửi lời chúc an khang, hạnh phúc và nhiều thành tựu trong năm 2027.",
    "Chúc một năm 2027 bình an, vững bước trên mỗi hành trình và trọn vẹn trong từng khoảnh khắc sum vầy.",
  ],
};

function readWish() {
  const message = wishInput.value.trim();
  wishInput.setCustomValidity(message ? "" : "Hãy viết hoặc chọn một lời chúc.");
  if (!wishForm.reportValidity()) return null;

  return {
    message,
    to: recipient.value.trim(),
    tone: wishTone.value,
    scene: document.querySelector(".locations input:checked").value,
  };
}

function showWish(wish) {
  welcome.hidden = true;
  wishReveal.hidden = false;
  document.querySelector("#wish-to").textContent = wish.to ? "Gửi " + wish.to : "";
  document.querySelector("#wish-text").textContent = wish.message;
  document.querySelector("#wish-title").focus();
  document.dispatchEvent(new CustomEvent("wish:launch", { detail: wish.tone }));
}

function clearShare() {
  shareStatus.textContent = "";
  shareLinkBox.hidden = true;
}

function readSharedWish() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const message = (params.get("wish") || "").trim();
  const to = (params.get("to") || "").trim();
  const tone = params.get("tone");
  const sceneName = params.get("scene");

  if (!message || message.length > 180 || to.length > 42) return null;

  return {
    message, to,
    tone: Object.hasOwn(wishTemplates, tone) ? tone : "warm",
    scene: sceneName === "hanoi" ? "hanoi" : "saigon",
  };
}

function prepareSharedWish() {
  const wish = readSharedWish();
  if (!wish) {
    incoming.close();
    return;
  }

  document.querySelector("#incoming-to").textContent = wish.to ? "Dành cho " + wish.to : "";
  if (!incoming.open) incoming.showModal();
}

document.querySelector("#write-wish").addEventListener("click", () => wishEditor.showModal());

document.querySelector("#close-wish").addEventListener("click", () => {
  wishReveal.hidden = true;
  welcome.hidden = false;
  document.querySelector("#write-wish").focus();
});

wishForm.addEventListener("input", () => {
  wishInput.setCustomValidity("");
  clearShare();
});

wishForm.addEventListener("submit", event => {
  event.preventDefault();
  const wish = readWish();
  if (!wish) return;
  wishEditor.close();
  showWish(wish);
});

suggestionButton.addEventListener("click", async () => {
  const to = recipient.value.trim();
  const tone = wishTone.value;
  suggestionButton.disabled = true;
  suggestionList.replaceChildren();
  suggestionStatus.textContent = "Đang chuẩn bị lời chúc…";

  let suggestions = wishTemplates[tone].map(message => to ? "Gửi " + to + ", " + message : message);
  let usedAI = false;
  try {
    if (location.protocol !== "file:") {
      const response = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, tone }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.ok) {
        const result = await response.json();
        if (Array.isArray(result.suggestions) && result.suggestions.length) {
          suggestions = result.suggestions;
          usedAI = true;
        }
      }
    }
  } catch {
    // The site can still offer the local examples if the API is unavailable.
  } finally {
    suggestionButton.disabled = false;
  }

  if (recipient.value.trim() !== to || wishTone.value !== tone) {
    suggestionStatus.textContent = "Thông tin đã đổi. Hãy tạo lại gợi ý.";
    return;
  }

  for (const message of suggestions) {
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = message;
    option.addEventListener("click", () => {
      wishInput.value = message.slice(0, wishInput.maxLength);
      wishInput.setCustomValidity("");
      clearShare();
      wishInput.focus();
    });
    suggestionList.append(option);
  }

  suggestionStatus.textContent = usedAI ? "Chọn một gợi ý để chỉnh sửa." : "Gợi ý mẫu. Bạn có thể chọn rồi chỉnh sửa.";
});

document.querySelector("#share-wish").addEventListener("click", async () => {
  const wish = readWish();
  if (!wish) return;
  const link = new URL(location.href);
  link.hash = new URLSearchParams({
    wish: wish.message,
    to: wish.to,
    tone: wish.tone,
    scene: wish.scene,
  }).toString();

  shareLink.value = link.href;
  shareLinkBox.hidden = false;
  try {
    await navigator.clipboard.writeText(link.href);
    shareStatus.textContent = "Đã sao chép liên kết thiệp.";
  } catch {
    shareStatus.textContent = "Sao chép liên kết bên dưới để gửi thiệp.";
    shareLink.focus();
    shareLink.select();
  }
});

document.querySelector("#open-card").addEventListener("click", () => {
  const wish = readSharedWish();
  if (!wish) return;
  const radio = document.querySelector("#scene-" + wish.scene);
  radio.checked = true;
  document.querySelector(".celebration").dataset.scene = wish.scene;
  incoming.close();
  showWish(wish);
});

window.addEventListener("hashchange", prepareSharedWish);
prepareSharedWish();
