"use strict";

const music = document.querySelector("#music");
const musicToggle = document.querySelector("#music-toggle");
const musicStatus = document.querySelector("#music-status");

function updateMusicToggle() {
  const playing = !music.paused && !music.ended && !music.error;
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.title = playing ? "Tắt nhạc nền" : "Bật nhạc nền";
}

musicToggle.addEventListener("click", async () => {
  if (!music.paused) {
    music.pause();
    return;
  }

  musicStatus.textContent = "";
  try {
    await music.play();
  } catch (error) {
    if (error.name !== "AbortError") {
      musicStatus.textContent = "Không thể phát nhạc nền.";
    }
    updateMusicToggle();
  }
});

for (const event of ["play", "pause", "ended", "error"]) {
  music.addEventListener(event, updateMusicToggle);
}
