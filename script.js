const assignmentForm = document.getElementById("assignmentForm");
const assignmentInput = document.getElementById("assignmentInput");
const assignmentList = document.getElementById("assignmentList");
const emptyMessage = document.getElementById("emptyMessage");
const allDoneMessage = document.getElementById("allDoneMessage");
const progressCount = document.getElementById("progressCount");
const selectedAssignment = document.getElementById("selectedAssignment");

let assignments = [];
let selectedAssignmentId = null;

try {
  const savedAssignments = JSON.parse(localStorage.getItem("studyBuddyAssignments") || "[]");
  const savedSelectedAssignmentId = localStorage.getItem("studyBuddySelectedAssignment");
  if (Array.isArray(savedAssignments)) {
    assignments = savedAssignments.filter(
      (assignment) =>
        assignment &&
        typeof assignment.id === "string" &&
        typeof assignment.name === "string" &&
        typeof assignment.done === "boolean"
    );
  }
  if (
    typeof savedSelectedAssignmentId === "string" &&
    assignments.some((assignment) => assignment.id === savedSelectedAssignmentId && !assignment.done)
  ) {
    selectedAssignmentId = savedSelectedAssignmentId;
  }
} catch (error) {
  localStorage.removeItem("studyBuddyAssignments");
}

function saveAssignments() {
  try {
    localStorage.setItem("studyBuddyAssignments", JSON.stringify(assignments));
    if (selectedAssignmentId) {
      localStorage.setItem("studyBuddySelectedAssignment", selectedAssignmentId);
    } else {
      localStorage.removeItem("studyBuddySelectedAssignment");
    }
  } catch (error) {
    // The assignment list can still work if device storage is unavailable.
  }
}

function renderAssignments() {
  assignmentList.innerHTML = "";

  assignments.forEach((assignment) => {
    const item = document.createElement("li");
    item.className = `assignment-item${assignment.done ? " done" : ""}`;
    const isSelected = assignment.id === selectedAssignmentId && !assignment.done;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "assignment-check";
    checkbox.checked = assignment.done;
    checkbox.setAttribute("aria-label", `Mark ${assignment.name} complete`);
    checkbox.addEventListener("change", () => {
      assignment.done = checkbox.checked;
      if (assignment.done && selectedAssignmentId === assignment.id) {
        selectedAssignmentId = null;
      }
      saveAssignments();
      renderAssignments();
    });

    const name = document.createElement("span");
    name.className = "assignment-name";
    name.textContent = assignment.name;

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "assignment-select";
    selectButton.textContent = isSelected ? "Selected" : "Study";
    selectButton.disabled = assignment.done;
    selectButton.setAttribute("aria-label", `Study ${assignment.name}`);
    selectButton.setAttribute("aria-pressed", String(isSelected));
    selectButton.addEventListener("click", () => {
      selectedAssignmentId = assignment.id;
      saveAssignments();
      renderAssignments();
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", `Delete ${assignment.name}`);
    deleteButton.addEventListener("click", () => {
      assignments = assignments.filter((entry) => entry.id !== assignment.id);
      if (selectedAssignmentId === assignment.id) selectedAssignmentId = null;
      saveAssignments();
      renderAssignments();
    });

    item.append(checkbox, name, selectButton, deleteButton);
    assignmentList.appendChild(item);
  });

  const selected = assignments.find(
    (assignment) => assignment.id === selectedAssignmentId && !assignment.done
  );
  selectedAssignment.textContent = selected
    ? `Working on: ${selected.name}`
    : "Choose an assignment above to focus on.";

  const completed = assignments.filter((assignment) => assignment.done).length;
  progressCount.textContent = `${completed}/${assignments.length}`;
  emptyMessage.hidden = assignments.length !== 0;

  const allDone = assignments.length > 0 && completed === assignments.length;
  allDoneMessage.hidden = !allDone;
}

assignmentForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = assignmentInput.value.trim();

  if (!name) return;

  assignments.push({
    id: Date.now().toString(),
    name,
    done: false
  });

  assignmentInput.value = "";
  saveAssignments();
  renderAssignments();
  assignmentInput.focus();
});

let finishSoundContext = null;
let finishSoundUnavailable = false;

function prepareFinishSound() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;

  if (!AudioContextType) {
    finishSoundUnavailable = true;
    return;
  }

  try {
    if (!finishSoundContext) finishSoundContext = new AudioContextType();
    finishSoundUnavailable = false;

    if (finishSoundContext.state === "suspended") {
      finishSoundContext.resume().catch((error) => {
        finishSoundUnavailable = true;
        console.error("Could not enable the timer finish sound.", error);
      });
    }
  } catch (error) {
    finishSoundUnavailable = true;
    console.error("Could not prepare the timer finish sound.", error);
  }
}

function playFinishSound(status) {
  if (!finishSoundContext || finishSoundUnavailable) {
    status.textContent += " Sound is unavailable in this browser.";
    return;
  }

  function playBuzzer() {
    const startTime = finishSoundContext.currentTime;

    [0, 0.45, 0.9].forEach((delay) => {
      const oscillator = finishSoundContext.createOscillator();
      const volume = finishSoundContext.createGain();
      const toneStart = startTime + delay;

      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(110, toneStart);
      volume.gain.setValueAtTime(0.0001, toneStart);
      volume.gain.exponentialRampToValueAtTime(0.12, toneStart + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, toneStart + 0.3);
      oscillator.connect(volume);
      volume.connect(finishSoundContext.destination);
      oscillator.start(toneStart);
      oscillator.stop(toneStart + 0.3);
    });
  }

  if (finishSoundContext.state === "suspended") {
    finishSoundContext.resume().then(playBuzzer).catch((error) => {
      finishSoundUnavailable = true;
      status.textContent += " Sound could not play.";
      console.error("Could not play the timer finish sound.", error);
    });
    return;
  }

  try {
    playBuzzer();
  } catch (error) {
    status.textContent += " Sound could not play.";
    console.error("Could not play the timer finish sound.", error);
  }
}

function createTimer(
  minutesInputId,
  displayId,
  statusId,
  startId,
  resetId,
  readyText,
  finishedText,
  hoursInputId = null,
  onStarted = null,
  onFinished = null,
  onReset = null,
  progressId = null,
  onTick = null,
  fixedSeconds = null
) {
  const minutesInput = document.getElementById(minutesInputId);
  const hoursInput = hoursInputId ? document.getElementById(hoursInputId) : null;
  const display = document.getElementById(displayId);
  const status = document.getElementById(statusId);
  const startButton = document.getElementById(startId);
  const resetButton = document.getElementById(resetId);
  const progress = progressId ? document.getElementById(progressId) : null;

  let remainingSeconds = getTotalSeconds();
  let durationSeconds = remainingSeconds;
  let intervalId = null;

  function getTotalSeconds() {
    if (fixedSeconds !== null) {
      return typeof fixedSeconds === "function" ? fixedSeconds() : fixedSeconds;
    }
    const minutes = Number(minutesInput.value) || 0;
    const hours = hoursInput ? (Number(hoursInput.value) || 0) : 0;
    return (hours * 60 + minutes) * 60;
  }

  function formatTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hoursInput) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function updateDisplay() {
    display.textContent = formatTime(remainingSeconds);
    if (progress) {
      const progressValue = durationSeconds > 0 ? (remainingSeconds / durationSeconds) * 100 : 0;
      progress.value = String(progressValue);
    }
  }

  function stopTimer() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function resetTimer() {
    stopTimer();
    remainingSeconds = getTotalSeconds();
    durationSeconds = remainingSeconds;
    startButton.textContent = startButton.dataset.startText;
    status.textContent = readyText;
    updateDisplay();
    if (onReset) onReset();
  }

  startButton.dataset.startText = startButton.textContent;

  if (minutesInput) minutesInput.addEventListener("change", () => {
    const maximum = Number(minutesInput.max);
    const minimum = Number(minutesInput.min);
    let minutes = Number(minutesInput.value);

    if (!Number.isFinite(minutes) || minutes < minimum) minutes = minimum;
    if (minutes > maximum) minutes = maximum;

    minutesInput.value = String(minutes);
    resetTimer();
  });

  if (hoursInput) {
    hoursInput.addEventListener("change", () => {
      const maximum = Number(hoursInput.max);
      const minimum = Number(hoursInput.min);
      let hours = Number(hoursInput.value);

      if (!Number.isFinite(hours) || hours < minimum) hours = minimum;
      if (hours > maximum) hours = maximum;

      hoursInput.value = String(hours);
      resetTimer();
    });
  }

  startButton.addEventListener("click", () => {
    if (intervalId !== null) {
      stopTimer();
      startButton.textContent = startButton.dataset.startText;
      status.textContent = "Timer paused";
      return;
    }

    if (remainingSeconds === 0) {
      remainingSeconds = getTotalSeconds();
    }

    if (remainingSeconds === 0) {
      status.textContent = "Set at least 1 minute";
      return;
    }

    prepareFinishSound();
    if (onStarted && onStarted() === false) return;
    status.textContent = "Timer running";
    startButton.textContent = "Pause";

    intervalId = window.setInterval(() => {
      remainingSeconds -= 1;
      updateDisplay();
      if (onTick) onTick();

      if (remainingSeconds <= 0) {
        stopTimer();
        remainingSeconds = 0;
        updateDisplay();
        startButton.textContent = startButton.dataset.startText;
        status.textContent = finishedText;
        playFinishSound(status);
        if (onFinished) onFinished();
      }
    }, 1000);
  });

  resetButton.addEventListener("click", resetTimer);
  resetTimer();
  return { reset: resetTimer };
}

const breakPanel = document.getElementById("breakPanel");
const breakLockIcon = document.getElementById("breakLockIcon");
const breakCornerLockIcon = document.getElementById("breakCornerLockIcon");
const breakStart = document.getElementById("breakStart");
const breakReset = document.getElementById("breakReset");
const breakStatus = document.getElementById("breakStatus");
const gameLink = document.getElementById("gameLink");
const studyStatus = document.getElementById("studyStatus");
let breakLocked = true;
let breakTimer;
let breakBonusSeconds = 0;

function enterStudyFullscreen() {
  if (document.fullscreenElement) return;

  if (!document.documentElement.requestFullscreen) {
    studyStatus.textContent += " Full screen is unavailable in this browser.";
    return;
  }

  document.documentElement.requestFullscreen().catch((error) => {
    studyStatus.textContent += " Could not enter full screen.";
    console.error("Could not enter full screen for study time.", error);
  });
}

function exitStudyFullscreen() {
  if (
    document.fullscreenElement !== document.documentElement ||
    !document.exitFullscreen
  ) {
    return;
  }

  document.exitFullscreen().catch((error) => {
    studyStatus.textContent += " Could not exit full screen.";
    console.error("Could not exit full screen after study time.", error);
  });
}

function setGameLinkEnabled(enabled) {
  gameLink.setAttribute("aria-disabled", String(!enabled));
  gameLink.tabIndex = enabled ? 0 : -1;
}

gameLink.addEventListener("click", (event) => {
  if (gameLink.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
  }
});

function setBreakLocked(locked, resetTimer = true, lockedStatus = null) {
  breakLocked = locked;
  if (locked && resetTimer) breakTimer.reset();
  breakPanel.classList.toggle("is-locked", locked);
  [breakLockIcon, breakCornerLockIcon].forEach((icon) => {
    icon.hidden = !locked;
  });
  breakStart.disabled = locked;
  breakReset.disabled = locked;
  breakStatus.textContent = locked
    ? (lockedStatus || "Locked until study time is completed")
    : "Ready for a break";
}

function getStudyMinutes() {
  const hours = Number(document.getElementById("studyHours").value) || 0;
  const minutes = Number(document.getElementById("studyMinutes").value) || 0;
  return (hours * 60) + minutes;
}

breakTimer = createTimer(
  null,
  "breakDisplay",
  "breakStatus",
  "breakStart",
  "breakReset",
  "Ready for a break",
  "Time is up! Your break is finished.",
  null,
  null,
  () => {
    breakBonusSeconds = 0;
    garden.extraBreakSeconds = 0;
    saveGarden();
    setBreakLocked(true, false, "Break finished. Study for another minute to unlock it.");
  },
  () => {
    if (breakLocked) breakStatus.textContent = "Locked until study time is completed";
  },
  "breakProgress",
  null,
  () => 300 + breakBonusSeconds
);

breakReset.addEventListener("click", () => {
  breakBonusSeconds = 0;
  if (typeof garden !== "undefined") {
    garden.extraBreakSeconds = 0;
    saveGarden();
  }
  breakTimer.reset();
});

const gardenStorageKey = "studyBuddyAppleGarden";
const appleBreakBonusSeconds = 15;
const appleTree = document.getElementById("appleTree");
const appleCount = document.getElementById("appleCount");
const growthStatus = document.getElementById("growthStatus");
const collectAppleButton = document.getElementById("collectApple");
const useOneAppleButton = document.getElementById("useOneApple");
const useAllApplesButton = document.getElementById("useAllApples");
const plantTreeButton = document.getElementById("plantTree");
const plantedTrees = document.getElementById("plantedTrees");

let garden = {
  lifetimeStudyMinutes: 0,
  onTreeApples: 0,
  savedApples: 0,
  usedApples: 0,
  extraBreakSeconds: 0,
  plantedTrees: 0
};

try {
  const savedGarden = JSON.parse(localStorage.getItem(gardenStorageKey) || "null");
  if (savedGarden && typeof savedGarden === "object") {
    garden.lifetimeStudyMinutes = Math.max(0, Number(savedGarden.lifetimeStudyMinutes) || 0);
    garden.onTreeApples = Math.max(0, Math.min(10, Number(savedGarden.onTreeApples) || 0));
    garden.savedApples = Math.max(0, Number(savedGarden.savedApples) || 0);
    garden.usedApples = Math.max(0, Number(savedGarden.usedApples) || 0);
    garden.extraBreakSeconds = 0;
    breakBonusSeconds = 0;
    garden.plantedTrees = Math.max(0, Number(savedGarden.plantedTrees) || 0);
  }
} catch (error) {
  localStorage.removeItem(gardenStorageKey);
}

try {
  const savedGarden = JSON.parse(localStorage.getItem(gardenStorageKey) || "null");
  if (savedGarden && typeof savedGarden === "object") {
    savedGarden.extraBreakSeconds = 0;
    localStorage.setItem(gardenStorageKey, JSON.stringify(savedGarden));
  }
} catch (error) {
  // The bonus reset can still work if device storage is unavailable.
}

function saveGarden() {
  try {
    localStorage.setItem(gardenStorageKey, JSON.stringify(garden));
  } catch (error) {
    // The garden can still work if device storage is unavailable.
  }
}

function getRipeAppleCount() {
  return garden.onTreeApples;
}

function updateGarden() {
  const treeStage = 4;
  const ripeApples = getRipeAppleCount();

  appleTree.className = `tree stage-${treeStage}`;
  appleTree.setAttribute(
    "aria-label",
    treeStage === 4 ? "Mature apple tree" : `Apple tree at growth stage ${treeStage}`
  );
  appleCount.textContent = `Saved apples: ${garden.savedApples}`;

  appleTree.querySelectorAll(".apple").forEach((apple) => apple.remove());
  const applePositions = [
    [32, 72], [74, 48], [112, 62], [154, 46], [196, 72],
    [48, 112], [94, 98], [142, 108], [188, 118], [128, 42]
  ];
  for (let index = 0; index < ripeApples; index += 1) {
    const apple = document.createElement("span");
    apple.className = "apple";
    apple.style.left = `${applePositions[index][0]}px`;
    apple.style.top = `${applePositions[index][1]}px`;
    appleTree.appendChild(apple);
  }

  if (treeStage < 4) {
    const stageProgress = garden.lifetimeStudyMinutes % 5;
    growthStatus.textContent = `${stageProgress}/5 minutes until the tree grows.`;
  } else {
    growthStatus.textContent = `${ripeApples}/10 apples on the tree. One grows every 30 seconds of study.`;
  }

  collectAppleButton.disabled = ripeApples < 1;
  useOneAppleButton.disabled = garden.savedApples < 1;
  useAllApplesButton.disabled = garden.savedApples < 1;
  plantTreeButton.disabled = garden.savedApples < 10;

  plantedTrees.innerHTML = "";
  for (let index = 0; index < garden.plantedTrees; index += 1) {
    const tree = document.createElement("div");
    tree.className = "planted-tree-stage-1";
    tree.setAttribute("aria-label", "Planted bonus tree at stage 1");
    tree.innerHTML = '<div class="planted-tree-crown"></div><div class="planted-tree-trunk"></div>';
    plantedTrees.appendChild(tree);
  }
}

function addStudyMinutesToGarden(minutes) {
  garden.lifetimeStudyMinutes += minutes;
  saveGarden();
  updateGarden();
}

function updateBreakBonus(extraSeconds) {
  garden.extraBreakSeconds = Math.min(2400, garden.extraBreakSeconds + extraSeconds);
  breakBonusSeconds = garden.extraBreakSeconds;
  breakTimer.reset();
  if (breakLocked) {
    setBreakLocked(true, false, "Locked until study time is completed");
  } else {
    breakStatus.textContent = "Ready for a break";
  }
  saveGarden();
}

collectAppleButton.addEventListener("click", () => {
  if (getRipeAppleCount() < 1) return;
  garden.onTreeApples -= 1;
  garden.savedApples += 1;
  saveGarden();
  updateGarden();
});

useOneAppleButton.addEventListener("click", () => {
  if (garden.savedApples < 1) return;
  garden.savedApples -= 1;
  garden.usedApples += 1;
  updateBreakBonus(appleBreakBonusSeconds);
  updateGarden();
});

plantTreeButton.addEventListener("click", () => {
  if (garden.savedApples < 10) return;
  garden.savedApples -= 10;
  garden.usedApples += 10;
  garden.plantedTrees += 1;
  saveGarden();
  updateGarden();
});

useAllApplesButton.addEventListener("click", () => {
  if (garden.savedApples < 1) return;
  const appleTotal = garden.savedApples;
  garden.savedApples = 0;
  garden.usedApples += appleTotal;
  updateBreakBonus(appleTotal * appleBreakBonusSeconds);
  updateGarden();
});

updateGarden();

let studyTickSeconds = 0;

createTimer(
  "studyMinutes",
  "studyDisplay",
  "studyStatus",
  "studyStart",
  "studyReset",
  "Ready to study",
  "Time is up! Study time is finished.",
  "studyHours",
  () => {
    if (getStudyMinutes() < 1) {
      studyStatus.textContent = "Set at least 1 minute";
      return false;
    }

    if (getStudyMinutes() > 179) {
      studyStatus.textContent = "Study time can be up to 2 hours 59 minutes";
      return false;
    }

    enterStudyFullscreen();
    setBreakLocked(true, true, "Locked until study time is completed");
    setGameLinkEnabled(false);
  },
  () => {
    studyTickSeconds = 0;
    exitStudyFullscreen();
    if (getStudyMinutes() >= 1) {
      setBreakLocked(false);
      setGameLinkEnabled(true);
    } else {
      setBreakLocked(true, true, "Locked — study for at least 1 minute.");
      setGameLinkEnabled(false);
    }
  },
  () => {
    studyTickSeconds = 0;
    setBreakLocked(true);
    setGameLinkEnabled(false);
  },
  "studyProgress",
  () => {
    studyTickSeconds += 1;
    if (studyTickSeconds >= 30) {
      studyTickSeconds = 0;
      if (garden.onTreeApples < 10) {
        garden.onTreeApples += 1;
        saveGarden();
        updateGarden();
      }
    }
  }
);

renderAssignments();

const welcomeGuide = document.getElementById("welcomeGuide");
const guideClose = document.getElementById("guideClose");

if (localStorage.getItem("studyBuddyGuideDismissed") === "true") {
  welcomeGuide.hidden = true;
}

guideClose.addEventListener("click", () => {
  welcomeGuide.hidden = true;
  try {
    localStorage.setItem("studyBuddyGuideDismissed", "true");
  } catch (error) {
    // The guide can still close if device storage is unavailable.
  }
});

const fullscreenButton = document.getElementById("fullscreenButton");

function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButton.textContent = isFullscreen ? "Exit full screen" : "Full screen";
  fullscreenButton.setAttribute(
    "aria-label",
    isFullscreen ? "Exit full screen" : "Enter full screen"
  );
}

fullscreenButton.addEventListener("click", () => {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch((error) => {
      console.error("Could not exit full screen.", error);
    });
  } else if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch((error) => {
      fullscreenButton.textContent = "Full screen unavailable";
      console.error("Could not enter full screen.", error);
    });
  } else {
    fullscreenButton.textContent = "Full screen unavailable";
  }
});

document.addEventListener("fullscreenchange", updateFullscreenButton);
updateFullscreenButton();
