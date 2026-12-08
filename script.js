const assignmentForm = document.getElementById("assignmentForm");
const assignmentInput = document.getElementById("assignmentInput");
const assignmentList = document.getElementById("assignmentList");
const emptyMessage = document.getElementById("emptyMessage");
const allDoneMessage = document.getElementById("allDoneMessage");
const progressCount = document.getElementById("progressCount");

let assignments = [];

try {
  const savedAssignments = JSON.parse(localStorage.getItem("studyBuddyAssignments") || "[]");
  if (Array.isArray(savedAssignments)) {
    assignments = savedAssignments.filter(
      (assignment) =>
        assignment &&
        typeof assignment.id === "string" &&
        typeof assignment.name === "string" &&
        typeof assignment.done === "boolean"
    );
  }
} catch (error) {
  localStorage.removeItem("studyBuddyAssignments");
}

function saveAssignments() {
  try {
    localStorage.setItem("studyBuddyAssignments", JSON.stringify(assignments));
  } catch (error) {
    // The assignment list can still work if device storage is unavailable.
  }
}

function renderAssignments() {
  assignmentList.innerHTML = "";

  assignments.forEach((assignment) => {
    const item = document.createElement("li");
    item.className = `assignment-item${assignment.done ? " done" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "assignment-check";
    checkbox.checked = assignment.done;
    checkbox.setAttribute("aria-label", `Mark ${assignment.name} complete`);
    checkbox.addEventListener("change", () => {
      assignment.done = checkbox.checked;
      saveAssignments();
      renderAssignments();
    });

    const name = document.createElement("span");
    name.className = "assignment-name";
    name.textContent = assignment.name;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", `Delete ${assignment.name}`);
    deleteButton.addEventListener("click", () => {
      assignments = assignments.filter((entry) => entry.id !== assignment.id);
      saveAssignments();
      renderAssignments();
    });

    item.append(checkbox, name, deleteButton);
    assignmentList.appendChild(item);
  });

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

function createTimer(minutesInputId, displayId, statusId, startId, resetId, readyText, finishedText) {
  const minutesInput = document.getElementById(minutesInputId);
  const display = document.getElementById(displayId);
  const status = document.getElementById(statusId);
  const startButton = document.getElementById(startId);
  const resetButton = document.getElementById(resetId);

  let remainingSeconds = Number(minutesInput.value) * 60;
  let intervalId = null;

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function updateDisplay() {
    display.textContent = formatTime(remainingSeconds);
  }

  function stopTimer() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function resetTimer() {
    stopTimer();
    remainingSeconds = Math.max(1, Number(minutesInput.value) || 1) * 60;
    startButton.textContent = startButton.dataset.startText;
    status.textContent = readyText;
    updateDisplay();
  }

  startButton.dataset.startText = startButton.textContent;

  minutesInput.addEventListener("change", () => {
    const maximum = Number(minutesInput.max);
    const minimum = Number(minutesInput.min);
    let minutes = Number(minutesInput.value);

    if (!Number.isFinite(minutes) || minutes < minimum) minutes = minimum;
    if (minutes > maximum) minutes = maximum;

    minutesInput.value = String(minutes);
    resetTimer();
  });

  startButton.addEventListener("click", () => {
    if (intervalId !== null) {
      stopTimer();
      startButton.textContent = startButton.dataset.startText;
      status.textContent = "Timer paused";
      return;
    }

    if (remainingSeconds === 0) {
      remainingSeconds = Math.max(1, Number(minutesInput.value) || 1) * 60;
    }

    status.textContent = "Timer running";
    startButton.textContent = "Pause";

    intervalId = window.setInterval(() => {
      remainingSeconds -= 1;
      updateDisplay();

      if (remainingSeconds <= 0) {
        stopTimer();
        remainingSeconds = 0;
        updateDisplay();
        startButton.textContent = startButton.dataset.startText;
        status.textContent = finishedText;
      }
    }, 1000);
  });

  resetButton.addEventListener("click", resetTimer);
  resetTimer();
}

createTimer(
  "breakMinutes",
  "breakDisplay",
  "breakStatus",
  "breakStart",
  "breakReset",
  "Ready for a break",
  "Time is up! Your break is finished."
);

createTimer(
  "restMinutes",
  "restDisplay",
  "restStatus",
  "restStart",
  "restReset",
  "Ready to rest",
  "Time is up! Rest time is finished."
);

renderAssignments();
