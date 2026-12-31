"use strict";

const locationPicker = document.querySelector(".locations");
const celebration = document.querySelector(".celebration");
const scenePreference = "phao-hoa-2027-scene";

try {
  if (localStorage.getItem(scenePreference) === "hanoi") {
    document.querySelector("#scene-hanoi").checked = true;
  }
} catch {
  // The picker also works when browser storage is unavailable.
}

celebration.dataset.scene = locationPicker.querySelector(":checked").value;

locationPicker.addEventListener("change", ({ target }) => {
  celebration.dataset.scene = target.value;
  try {
    localStorage.setItem(scenePreference, target.value);
  } catch {
    // The selection still applies to this page.
  }
});
