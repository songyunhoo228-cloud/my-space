
const folderItems = document.querySelectorAll(".folder-item");
const pageTitle = document.getElementById("pageTitle");
const contentArea = document.getElementById("contentArea");
const addButton = document.getElementById("addButton");
// Supabase 연결 설정
const SUPABASE_URL = "https://zulbbhonhuqhyxntsfge.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7JlW92Na43Peg67tVM2ZFw_pkilTfn2";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
const sections = {
  tasks: {
    title: "해야 할 일",
    description: "오늘 해야 할 일을 정리해 보세요.",
    icon: "📋"
  },
  ideas: {
    title: "하고 싶은 일",
    description: "언젠가 하고 싶은 일과 아이디어를 정리해 보세요.",
    icon: "💡"
  },
  accounts: {
    title: "계정 기록",
    description: "사용 중인 웹사이트와 앱의 계정을 관리해 보세요.",
    icon: "👤"
  },
  passwords: {
    title: "아이디·비밀번호",
    description: "로그인 정보를 안전하게 보관하는 공간입니다.",
    icon: "🔐"
  }
};

let currentSection = "tasks";
let taskFilter = "all";
let taskSort = "date";
// 할 일 데이터 불러오기
let tasks = JSON.parse(localStorage.getItem("mySpaceTasks") || "[]");
// 하고 싶은 일 데이터
let ideas = JSON.parse(localStorage.getItem("mySpaceIdeas") || "[]");
let accounts = JSON.parse(localStorage.getItem("mySpaceAccounts") || "[]");

// 계정 기록 저장
function saveAccounts() {
  localStorage.setItem("mySpaceAccounts", JSON.stringify(accounts));
  syncToCloud();
}

let ideaFilter = "전체";

let ideaCategories = JSON.parse(
  localStorage.getItem("mySpaceIdeaCategories") ||
  '["일반","공부","취미","개발"]'
);

// 하고 싶은 일 카테고리 저장
function saveIdeaCategories() {
  localStorage.setItem(
    "mySpaceIdeaCategories",
    JSON.stringify(ideaCategories)
  );
  syncToCloud();
}

// 하고 싶은 일 저장
function saveIdeas() {
  localStorage.setItem("mySpaceIdeas", JSON.stringify(ideas));
  syncToCloud();
}

// 해야 할 일 저장
function saveTasks() {
  localStorage.setItem("mySpaceTasks", JSON.stringify(tasks));
  syncToCloud();
}

// 로그인한 사용자의 데이터를 Supabase에 저장
async function syncToCloud() {
  const { data: userData, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !userData.user) return;

  const cloudData = {
    tasks,
    ideas,
    ideaCategories,
    accounts
  };

  const { error } = await supabaseClient
    .from("myspace_data")
    .upsert(
      {
        user_id: userData.user.id,
        data: cloudData,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id" }
    );

  if (error) {
    console.error("온라인 저장 실패:", error.message);
  }
}

// HTML에 안전하게 표시하기 위한 함수
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// 메뉴 변경
function changeSection(section) {
  const data = sections[section];
  if (!data) return;

  currentSection = section;

  folderItems.forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.section === section
    );
  });

  pageTitle.textContent = data.title;
  addButton.style.display = "block";

  if (section === "tasks") {
    renderTasks();
  } else if (section === "ideas") {
    renderIdeas();
  } else if (section === "accounts") {
    renderAccounts();
  } else if (section === "passwords") {
    renderPasswordVault();
  } else {
    contentArea.innerHTML = `
      <div class="section-welcome">
        <div class="section-icon">${data.icon}</div>
        <h2>${data.title}</h2>
        <p>${data.description}</p>
      </div>
    `;
  }
}

// 할 일 화면 표시

function renderTasks() {
  let filteredTasks = tasks
    .map((task, index) => ({ ...task, originalIndex: index }));

  if (taskFilter === "active") {
    filteredTasks = filteredTasks.filter(task => !task.done);
  } else if (taskFilter === "completed") {
    filteredTasks = filteredTasks.filter(task => task.done);
  }

  if (taskSort === "date") {
  filteredTasks.sort((a, b) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });
} else if (taskSort === "new") {
  filteredTasks.sort((a, b) =>
    (b.createdAt || 0) - (a.createdAt || 0)
  );
}

  contentArea.innerHTML = `
    <div class="task-form">
      <input type="text" id="taskInput" placeholder="새로운 할 일을 입력하세요" maxlength="100">
      <input type="date" id="taskDate">

<select id="taskPriority">
  <option value="보통">보통</option>
  <option value="높음">높음</option>
  <option value="낮음">낮음</option>
</select>

<button id="taskAddButton">추가</button>
    </div>

    <div class="task-controls">
      <div class="task-filters">
        <button class="${taskFilter === "all" ? "selected" : ""}" data-filter="all">전체</button>
        <button class="${taskFilter === "active" ? "selected" : ""}" data-filter="active">진행 중</button>
        <button class="${taskFilter === "completed" ? "selected" : ""}" data-filter="completed">완료</button>
      </div>

      <select id="taskSort">
        <option value="date" ${taskSort === "date" ? "selected" : ""}>마감일 빠른 순</option>
        <option value="new" ${taskSort === "new" ? "selected" : ""}>최근 등록 순</option>
      </select>
    </div>

    <div class="task-summary">
      전체 ${tasks.length}개 · 완료 ${tasks.filter(task => task.done).length}개
    </div>

    <div class="task-list">
      ${
        filteredTasks.length === 0
          ? '<p class="empty-text">표시할 할 일이 없습니다.</p>'
          : filteredTasks.map(task => `
            <div class="task-item ${task.done ? "completed" : ""}">
              <input type="checkbox" class="task-check" data-index="${task.originalIndex}" ${task.done ? "checked" : ""}>

                            <div class="task-info">
                <span class="task-name">${escapeHTML(task.name)}</span>

                <span class="task-date">
  ${task.date ? "마감일: " + escapeHTML(task.date) : "마감일 없음"}
  ${task.date && task.date < new Date().getFullYear() + "-" +
    String(new Date().getMonth() + 1).padStart(2, "0") + "-" +
    String(new Date().getDate()).padStart(2, "0") && !task.done
    ? " · 마감일 지남" : ""}
</span>
<span class="task-priority priority-${task.priority || "보통"}">
  중요도: ${task.priority || "보통"}
</span>
              </div>

              <button class="task-edit" data-index="${task.originalIndex}">수정</button>
              <button class="task-delete" data-index="${task.originalIndex}">삭제</button>
            </div>
          `).join("")
      }
    </div>
  `;

  document.getElementById("taskAddButton").addEventListener("click", addTask);

  document.getElementById("taskInput").addEventListener("keydown", event => {
    if (event.key === "Enter") addTask();
  });

  document.querySelectorAll(".task-filters button").forEach(button => {
    button.addEventListener("click", () => {
      taskFilter = button.dataset.filter;
      renderTasks();
    });
  });

  document.getElementById("taskSort").addEventListener("change", event => {
    taskSort = event.target.value;

    if (taskSort === "new") {
      // 최근 등록 순은 원래 등록 순서를 유지
    }

    renderTasks();
  });

  document.querySelectorAll(".task-check").forEach(input => {
    input.addEventListener("change", () => {
      tasks[Number(input.dataset.index)].done = input.checked;
      saveTasks();
      renderTasks();
    });
  });

  document.querySelectorAll(".task-delete").forEach(button => {
    button.addEventListener("click", () => {
      tasks.splice(Number(button.dataset.index), 1);
      saveTasks();
      renderTasks();
    });
  });

  document.querySelectorAll(".task-edit").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const task = tasks[index];

      const newName = prompt("할 일 내용을 수정하세요.", task.name);

      if (newName === null) return;

      if (!newName.trim()) {
        alert("내용을 입력해 주세요.");
        return;
      }

      const newDate = prompt(
        "마감 날짜를 입력하세요. (YYYY-MM-DD, 비우면 마감일 없음)",
        task.date || ""
      );

      if (newDate === null) return;

      if (newDate && !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
        alert("날짜 형식을 확인해 주세요.");
        return;
      }

      task.name = newName.trim();
      task.date = newDate;
      saveTasks();
      renderTasks();
    });
  });
}


// 할 일 추가
function addTask() {
  const input = document.getElementById("taskInput");
  const dateInput = document.getElementById("taskDate");
  const priorityInput = document.getElementById("taskPriority");

  const name = input.value.trim();

  if (!name) {
    alert("할 일의 내용을 입력해 주세요.");
    input.focus();
    return;
  }

  tasks.push({
    name: name,
    date: dateInput.value,
    priority: priorityInput.value,
    createdAt: Date.now(),
    done: false
  });

  saveTasks();
  renderTasks();
}

// 상단 새 항목 버튼
addButton.addEventListener("click", () => {
  if (currentSection === "tasks") {
    document.getElementById("taskInput")?.focus();
  } else if (currentSection === "ideas") {
    document.getElementById("ideaTitle")?.focus();
  } else if (currentSection === "accounts") {
    document.getElementById("accountService")?.focus();
  } else {
    alert("이 메뉴는 다음 단계에서 구현할 예정입니다.");
  }
});

// 왼쪽 메뉴 클릭
folderItems.forEach(item => {
  item.addEventListener("click", () => {
    changeSection(item.dataset.section);
  });
});

// 첫 화면
changeSection("tasks");


// 하고 싶은 일 화면 표시
function renderIdeas() {
 const filteredIdeas = ideaFilter === "전체"
  ? ideas
  : ideas.filter(idea => idea.category === ideaFilter);
    contentArea.innerHTML = `
    <div class="idea-form">
      <input
        type="text"
        id="ideaTitle"
        placeholder="하고 싶은 일의 제목"
        maxlength="100"
      >

      <textarea
        id="ideaMemo"
        placeholder="상세 내용이나 계획을 적어 보세요."
        rows="3"
        maxlength="1000"
      ></textarea>

      <div class="idea-form-bottom">
        <div class="idea-category-manager">
          <div class="idea-category-add">
            <input
              type="text"
              id="newIdeaCategory"
              placeholder="새 카테고리 이름"
              maxlength="30"
            >
            <button type="button" id="addIdeaCategoryButton">
              추가
            </button>
          </div>

          <div class="idea-category-list">
            ${ideaCategories.map(category => `
              <span class="idea-category-tag">
                ${escapeHTML(category)}
                <button
                  type="button"
                  class="delete-idea-category"
                  data-category="${escapeHTML(category)}"
                >×</button>
              </span>
            `).join("")}
          </div>
        </div>

        <select id="ideaCategory">
          ${ideaCategories.map(category => `
            <option value="${escapeHTML(category)}">
              ${escapeHTML(category)}
            </option>
          `).join("")}
        </select>

        <select id="ideaPriority">
          <option value="보통">보통</option>
          <option value="높음">높음</option>
          <option value="낮음">낮음</option>
        </select>

        <button id="ideaAddButton">추가하기</button>
      </div>
    </div>

    <div class="idea-summary">
      전체 ${ideas.length}개 · 완료 ${ideas.filter(idea => idea.done).length}개
    </div>
<div class="idea-filter">
  <select id="ideaFilter">
    <option value="전체">전체 카테고리</option>
    ${ideaCategories.map(category => `
      <option value="${escapeHTML(category)}"
        ${ideaFilter === category ? "selected" : ""}>
        ${escapeHTML(category)}
      </option>
    `).join("")}
  </select>
</div>
    <div class="idea-list">
      ${
        filteredIdeas.length === 0
          ? '<p class="empty-text">아직 등록된 아이디어가 없습니다.</p>'
          : filteredIdeas.map(idea => `
            <div class="idea-item ${idea.done ? "completed" : ""}">
              <div class="idea-item-top">
                <input
                  type="checkbox"
                  class="idea-check"
                  data-index="${ideas.indexOf(idea)}"
                  ${idea.done ? "checked" : ""}
                >

                <div class="idea-info">
                  <div class="idea-name">${escapeHTML(idea.title)}</div>
                  <div class="idea-meta">
                    ${escapeHTML(idea.category)} · 중요도 ${escapeHTML(idea.priority)}
                  </div>
                </div>

                <button class="idea-edit" data-index="${ideas.indexOf(idea)}">수정</button>
<button class="idea-delete" data-index="${ideas.indexOf(idea)}">삭제</button>
              </div>

              ${
                idea.memo
                  ? `<div class="idea-memo">${escapeHTML(idea.memo).replace(/\n/g, "<br>")}</div>`
                  : ""
              }
            </div>
          `).join("")
      }
    </div>
  `;
  // 카테고리 필터 변경
  document.getElementById("ideaFilter")
    .addEventListener("change", event => {
      ideaFilter = event.target.value;
      renderIdeas();
    });
  // 아이디어 추가
  document.getElementById("ideaAddButton")
    .addEventListener("click", addIdea);

  // 카테고리 추가
  document.getElementById("addIdeaCategoryButton")
    .addEventListener("click", () => {
      const input = document.getElementById("newIdeaCategory");
      const category = input.value.trim();

      if (!category) {
        alert("카테고리 이름을 입력해 주세요.");
        return;
      }

      if (ideaCategories.includes(category)) {
        alert("이미 등록된 카테고리입니다.");
        return;
      }

      ideaCategories.push(category);
      saveIdeaCategories();
      renderIdeas();

      document.getElementById("ideaCategory").value = category;
    });

  
// 카테고리 삭제
document.querySelectorAll(".delete-idea-category").forEach(button => {
  button.addEventListener("click", () => {
    const category = button.dataset.category;

    if (ideas.some(idea => idea.category === category)) {
      alert("이 카테고리를 사용하는 항목이 있어 삭제할 수 없습니다.");
      return;
    }

    if (!confirm(`'${category}' 카테고리를 삭제할까요?`)) {
      return;
    }

    ideaCategories = ideaCategories.filter(item => item !== category);

    // 삭제한 카테고리가 현재 필터라면 전체로 변경
    if (ideaFilter === category) {
      ideaFilter = "전체";
    }

    saveIdeaCategories();
    renderIdeas();
  });
});


  // 제목 입력
  document.getElementById("ideaTitle")
    .addEventListener("keydown", event => {
      if (event.key === "Enter") addIdea();
    });

  // 완료 체크
  document.querySelectorAll(".idea-check").forEach(input => {
    input.addEventListener("change", () => {
      ideas[Number(input.dataset.index)].done = input.checked;
      saveIdeas();
      renderIdeas();
    });
  });

  // 아이디어 삭제
  document.querySelectorAll(".idea-delete").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);

      if (confirm("이 항목을 삭제할까요?")) {
        ideas.splice(index, 1);
        saveIdeas();
        renderIdeas();
      }
    });
  });

  // 아이디어 수정
  document.querySelectorAll(".idea-edit").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const idea = ideas[index];

      const newTitle = prompt("제목 수정", idea.title);
      if (newTitle === null) return;

      if (!newTitle.trim()) {
        alert("제목을 입력해 주세요.");
        return;
      }

      const newMemo = prompt("상세 내용 수정", idea.memo || "");
      if (newMemo === null) return;

      const newCategory = prompt(
        "카테고리 입력",
        idea.category
      );
      if (newCategory === null) return;

      const newPriority = prompt(
        "중요도 입력 (높음, 보통, 낮음)",
        idea.priority
      );
      if (newPriority === null) return;

      if (!["높음", "보통", "낮음"].includes(newPriority)) {
        alert("중요도는 높음, 보통, 낮음 중에서 입력해 주세요.");
        return;
      }

      idea.title = newTitle.trim();
      idea.memo = newMemo;
      idea.category = newCategory.trim() || "일반";
      idea.priority = newPriority;

      saveIdeas();
      renderIdeas();
    });
  });
}


// 하고 싶은 일 추가
function addIdea() {
  const titleInput = document.getElementById("ideaTitle");
  const memoInput = document.getElementById("ideaMemo");
  const categoryInput = document.getElementById("ideaCategory");
  const priorityInput = document.getElementById("ideaPriority");

  const title = titleInput.value.trim();

  if (!title) {
    alert("제목을 입력해 주세요.");
    titleInput.focus();
    return;
  }

  ideas.push({
    title,
    memo: memoInput.value.trim(),
    category: categoryInput.value,
    priority: priorityInput.value,
    done: false,
    createdAt: Date.now()
  });

  saveIdeas();
  renderIdeas();
}

// 계정 기록 화면 표시
function renderAccounts() {
  contentArea.innerHTML = `
    <div class="account-form">
      <input id="accountService" type="text" placeholder="서비스 이름 (예: 네이버)">
      <input id="accountId" type="text" placeholder="아이디 또는 이메일">
      <textarea id="accountMemo" placeholder="메모 (선택 사항)"></textarea>
      <button id="accountAddButton" type="button">계정 기록 추가</button>
    </div>
<div class="account-search">
  <input id="accountSearch" type="search" placeholder="서비스 이름 검색">
</div>
    <div class="account-list">
      ${
        accounts.length === 0
          ? `<p class="account-empty">아직 기록한 계정이 없습니다.</p>`
          : accounts.map((account, index) => `
            <div class="account-item">
              <div class="account-info">
                <div class="account-service">${escapeHTML(account.service)}</div>
                <div class="account-id">${escapeHTML(account.accountId)}</div>
                ${
                  account.memo
                    ? `<div class="account-memo">${escapeHTML(account.memo).replace(/\n/g, "<br>")}</div>`
                    : ""
                }
              </div>
              <button class="account-edit" data-index="${index}">수정</button>
              <button class="account-delete" data-index="${index}">삭제</button>
            </div>
          `).join("")
      }
    </div>
    <p id="accountNoResults" class="search-no-results" style="display: none;">
  검색 결과가 없습니다.
</p>
  `;
     // 계정 기록 추가
  document.getElementById("accountAddButton").addEventListener("click", () => {
    const service = document.getElementById("accountService").value.trim();
    const accountId = document.getElementById("accountId").value.trim();
    const memo = document.getElementById("accountMemo").value.trim();

    if (!service || !accountId) {
      alert("서비스 이름과 아이디 또는 이메일을 입력해 주세요.");
      return;
    }

    accounts.push({ service, accountId, memo });
    saveAccounts();
    renderAccounts();
  });
  // 서비스 이름으로 계정 기록 검색
  document.getElementById("accountSearch").addEventListener("input", event => {
    const searchText = event.target.value.trim().toLowerCase();
    let visibleCount = 0;

    document.querySelectorAll(".account-item").forEach(item => {
      const serviceName = item.querySelector(".account-service").textContent.toLowerCase();
      const isMatch = serviceName.includes(searchText);

      item.style.display = isMatch ? "" : "none";
      if (isMatch) visibleCount++;
    });

    document.getElementById("accountNoResults").style.display =
      searchText && visibleCount === 0 ? "block" : "none";
  });

  // 계정 기록 수정
  document.querySelectorAll(".account-edit").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const account = accounts[index];
      if (!account) return;

      const service = prompt("서비스 이름", account.service);
      if (service === null) return;

      const accountId = prompt("아이디 또는 이메일", account.accountId);
      if (accountId === null) return;

      const memo = prompt("메모 (선택 사항)", account.memo);
      if (memo === null) return;

      if (!service.trim() || !accountId.trim()) {
        alert("서비스 이름과 아이디 또는 이메일은 비워둘 수 없습니다.");
        return;
      }

      accounts[index] = {
        service: service.trim(),
        accountId: accountId.trim(),
        memo: memo.trim()
      };

      saveAccounts();
      renderAccounts();
    });
  });

  // 계정 기록 삭제
  document.querySelectorAll(".account-delete").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      if (!accounts[index]) return;

      if (!confirm("이 계정 기록을 삭제할까요?")) return;

      accounts.splice(index, 1);
      saveAccounts();
      renderAccounts();
    });
  });
}
// 아이디·비밀번호 보관함의 암호화 준비
const PASSWORD_VAULT_KEY = "mySpaceEncryptedVault";

// 비밀번호를 이용해 암호화 키 만들기
async function createVaultKey(masterPassword, salt) {
  const encoder = new TextEncoder();

  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 250000,
      hash: "SHA-256"
    },
    passwordKey,
    {
      name: "AES-GCM",
      length: 256
    },
    false,
    ["encrypt", "decrypt"]
  );
}

// 보관함 데이터 암호화
async function encryptVaultData(masterPassword, data) {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await createVaultKey(masterPassword, salt);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(data))
  );

  return {
    salt: Array.from(salt),
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(encrypted))
  };
}

// 암호화된 보관함 데이터 복호화
async function decryptVaultData(masterPassword, encryptedData) {
  const salt = new Uint8Array(encryptedData.salt);
  const iv = new Uint8Array(encryptedData.iv);
  const data = new Uint8Array(encryptedData.data);
  const key = await createVaultKey(masterPassword, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );

  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(decrypted));
}
// 보관함 잠금 상태
let vaultMasterPassword = null;
let vaultItems = [];

// 아이디·비밀번호 보관함 화면
function renderPasswordVault() {
  const savedVault = localStorage.getItem(PASSWORD_VAULT_KEY);

    if (vaultMasterPassword) {
    contentArea.innerHTML = `
      <div class="vault-panel">
        <h2>보관함 잠금 해제됨</h2>
        <p>기록은 암호화되어 이 브라우저에 저장돼.</p>

        <form id="vaultItemForm" class="vault-form">
          <input id="vaultService" type="text" placeholder="서비스 이름" required>
          <input id="vaultAccountId" type="text" placeholder="아이디 또는 이메일" required>
          <input id="vaultItemPassword" type="password" placeholder="계정 비밀번호" required>
          <textarea id="vaultMemo" placeholder="메모 (선택 사항)"></textarea>
          <button type="submit">기록 추가</button>
        </form>
<div class="vault-search">
  <input id="vaultSearch" type="search" placeholder="서비스 이름 검색">
</div>
        <div class="vault-item-list">
          ${
            vaultItems.length === 0
              ? `<p>아직 저장된 기록이 없어.</p>`
              : vaultItems.map((item, index) => `
                <div class="vault-item">
                  <strong>${escapeHTML(item.service)}</strong>
                  <div>${escapeHTML(item.accountId)}</div>
                  <div class="vault-password-row">
  비밀번호:
  <input
    type="password"
    class="vault-password-input"
    value="${escapeHTML(item.password)}"
    readonly
  >
  <button type="button" class="vault-toggle">보기</button>
</div>
                  ${item.memo ? `<p>${escapeHTML(item.memo)}</p>` : ""}
                  <button type="button" class="vault-delete" data-index="${index}">삭제</button>
                <button type="button" class="vault-edit" data-index="${index}">수정</button>
                  </div>
              `).join("")
          }
        </div>

        <button id="vaultLockButton" type="button">보관함 잠그기</button>
        <p id="vaultItemMessage" role="status"></p>
      </div>
      <p id="vaultNoResults" class="search-no-results" style="display: none;">
  검색 결과가 없습니다.
</p>
    `;
        // 비밀번호 표시 및 숨기기
    document.querySelectorAll(".vault-toggle").forEach(button => {
      button.addEventListener("click", () => {
        const passwordInput = button
          .closest(".vault-password-row")
          .querySelector(".vault-password-input");

        const isHidden = passwordInput.type === "password";

        passwordInput.type = isHidden ? "text" : "password";
        button.textContent = isHidden ? "숨기기" : "보기";
      });
    });
           // 서비스 이름으로 보관함 기록 검색
    document.getElementById("vaultSearch").addEventListener("input", event => {
      const searchText = event.target.value.trim().toLowerCase();
      let visibleCount = 0;

      document.querySelectorAll(".vault-item").forEach(item => {
        const serviceName = item.querySelector("strong").textContent.toLowerCase();
        const isMatch = serviceName.includes(searchText);

        item.style.display = isMatch ? "" : "none";
        if (isMatch) visibleCount++;
      });

      document.getElementById("vaultNoResults").style.display =
        searchText && visibleCount === 0 ? "block" : "none";
    });
    // 기록 수정 및 암호화 저장
    document.querySelectorAll(".vault-edit").forEach(button => {
      button.addEventListener("click", async () => {
        const index = Number(button.dataset.index);
        const item = vaultItems[index];
        if (!item) return;

        const service = prompt("서비스 이름", item.service);
        if (service === null) return;

        const accountId = prompt("아이디 또는 이메일", item.accountId);
        if (accountId === null) return;

        const password = prompt("계정 비밀번호", item.password);
        if (password === null) return;

        const memo = prompt("메모 (선택 사항)", item.memo || "");
        if (memo === null) return;

        if (!service.trim() || !accountId.trim() || !password) {
          alert("서비스 이름, 아이디, 비밀번호는 비워둘 수 없어.");
          return;
        }

        const originalItem = { ...item };

        vaultItems[index] = {
          service: service.trim(),
          accountId: accountId.trim(),
          password,
          memo: memo.trim()
        };

        try {
          const encryptedData = await encryptVaultData(
            vaultMasterPassword,
            vaultItems
          );

          localStorage.setItem(
            PASSWORD_VAULT_KEY,
            JSON.stringify(encryptedData)
          );

          renderPasswordVault();
        } catch (error) {
          vaultItems[index] = originalItem;
          document.getElementById("vaultItemMessage").textContent =
            "수정한 기록을 저장하지 못했어. 다시 시도해 줘.";
        }
      });
    });
    // 기록 추가 및 암호화 저장
    document.getElementById("vaultItemForm").addEventListener("submit", async event => {
      event.preventDefault();

      const service = document.getElementById("vaultService").value.trim();
      const accountId = document.getElementById("vaultAccountId").value.trim();
      const password = document.getElementById("vaultItemPassword").value;
      const memo = document.getElementById("vaultMemo").value.trim();

      if (!service || !accountId || !password) {
        alert("서비스 이름, 아이디, 비밀번호를 입력해 줘.");
        return;
      }

      vaultItems.push({ service, accountId, password, memo });

      try {
        const encryptedData = await encryptVaultData(vaultMasterPassword, vaultItems);
        localStorage.setItem(PASSWORD_VAULT_KEY, JSON.stringify(encryptedData));
        renderPasswordVault();
      } catch (error) {
        vaultItems.pop();
        document.getElementById("vaultItemMessage").textContent =
          "저장에 실패했어. 다시 시도해 줘.";
      }
    });

    // 기록 삭제 및 암호화 저장
    document.querySelectorAll(".vault-delete").forEach(button => {
      button.addEventListener("click", async () => {
        const index = Number(button.dataset.index);

        if (!confirm("이 기록을 삭제할까?")) return;

        const deletedItem = vaultItems.splice(index, 1)[0];

        try {
          const encryptedData = await encryptVaultData(vaultMasterPassword, vaultItems);
          localStorage.setItem(PASSWORD_VAULT_KEY, JSON.stringify(encryptedData));
          renderPasswordVault();
        } catch (error) {
          vaultItems.splice(index, 0, deletedItem);
          document.getElementById("vaultItemMessage").textContent =
            "삭제 저장에 실패했어. 다시 시도해 줘.";
        }
      });
    });

    // 보관함 잠그기
    document.getElementById("vaultLockButton").addEventListener("click", () => {
      vaultMasterPassword = null;
      vaultItems = [];
      renderPasswordVault();
    });

    return;
  }

  contentArea.innerHTML = `
    <div class="vault-panel">
      <h2>${savedVault ? "보관함 잠금 해제" : "보관함 만들기"}</h2>
      <p>
        ${savedVault
          ? "보관함 비밀번호를 입력해 잠금을 해제해."
          : "보관함을 열 때 사용할 비밀번호를 설정해 줘. 잊어버리면 복구할 수 없어."}
      </p>

      <form id="vaultForm" class="vault-form">
        <input
          id="vaultMasterPassword"
          type="password"
          placeholder="보관함 비밀번호"
          autocomplete="new-password"
          required
        >

        ${savedVault ? "" : `
          <input
            id="vaultConfirmPassword"
            type="password"
            placeholder="비밀번호 확인"
            autocomplete="new-password"
            required
          >
        `}

        <button type="submit">
          ${savedVault ? "잠금 해제" : "보관함 만들기"}
        </button>
      </form>

      <p id="vaultMessage" role="status"></p>
    </div>
  `;

  document.getElementById("vaultForm").addEventListener("submit", async event => {
    event.preventDefault();

    const password = document.getElementById("vaultMasterPassword").value;
    const message = document.getElementById("vaultMessage");

    if (password.length < 8) {
      message.textContent = "비밀번호는 8자 이상으로 설정해 줘.";
      return;
    }

    try {
      if (savedVault) {
        const encryptedData = JSON.parse(savedVault);
        const decryptedItems = await decryptVaultData(password, encryptedData);

        vaultMasterPassword = password;
        vaultItems = decryptedItems;
      } else {
        const confirmation = document.getElementById("vaultConfirmPassword").value;

        if (password !== confirmation) {
          message.textContent = "비밀번호가 서로 일치하지 않아.";
          return;
        }

        const encryptedData = await encryptVaultData(password, []);
        localStorage.setItem(PASSWORD_VAULT_KEY, JSON.stringify(encryptedData));

        vaultMasterPassword = password;
        vaultItems = [];
      }

      renderPasswordVault();
    } catch (error) {
      message.textContent = savedVault
        ? "비밀번호가 틀렸거나 보관함 데이터를 읽을 수 없어."
        : "보관함을 만들지 못했어. 브라우저에서 다시 시도해 줘.";
    }
  });
}
// 백업·복원에 포함할 MY SPACE 저장 키
const MYSPACE_STORAGE_KEYS = [
  "mySpaceTasks",
  "mySpaceIdeas",
  "mySpaceIdeaCategories",
  "mySpaceAccounts",
  PASSWORD_VAULT_KEY
];

// 데이터 백업
document.getElementById("backupButton").addEventListener("click", () => {
  const backupData = {
    app: "MY SPACE",
    version: 1,
    createdAt: new Date().toISOString(),
    data: {}
  };

  MYSPACE_STORAGE_KEYS.forEach(key => {
    backupData.data[key] = localStorage.getItem(key);
  });

  const file = new Blob(
    [JSON.stringify(backupData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = `myspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();

  URL.revokeObjectURL(url);
});

// 백업 파일 불러오기
document.getElementById("restoreButton").addEventListener("click", () => {
  document.getElementById("restoreFile").click();
});

document.getElementById("restoreFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const backupData = JSON.parse(await file.text());

    if (
      backupData.app !== "MY SPACE" ||
      backupData.version !== 1 ||
      !backupData.data ||
      typeof backupData.data !== "object"
    ) {
      throw new Error("올바른 MY SPACE 백업 파일이 아니야.");
    }

    // 백업 파일의 데이터 형식 확인
    const arrayKeys = [
      "mySpaceTasks",
      "mySpaceIdeas",
      "mySpaceIdeaCategories",
      "mySpaceAccounts"
    ];

    for (const key of arrayKeys) {
      const value = backupData.data[key];

      if (value !== null && value !== undefined) {
        const parsed = JSON.parse(value);

        if (!Array.isArray(parsed)) {
          throw new Error("백업 파일의 데이터 형식이 올바르지 않아.");
        }
      }
    }

    const vaultData = backupData.data[PASSWORD_VAULT_KEY];

    if (vaultData !== null && vaultData !== undefined) {
      if (typeof vaultData !== "string") {
        throw new Error("비밀번호 보관함 데이터가 올바르지 않아.");
      }

      JSON.parse(vaultData);
    }

    const confirmed = confirm(
      "복원하면 현재 MY SPACE 기록이 백업 파일의 기록으로 바뀌어. 계속할까?"
    );

    if (!confirmed) return;

    // 현재 데이터를 임시 보관해 오류가 나면 되돌릴 수 있게 함
    const previousData = {};

    MYSPACE_STORAGE_KEYS.forEach(key => {
      previousData[key] = localStorage.getItem(key);
    });

    try {
      MYSPACE_STORAGE_KEYS.forEach(key => {
        const value = backupData.data[key];

        if (value === null || value === undefined) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, value);
        }
      });
    } catch (error) {
      MYSPACE_STORAGE_KEYS.forEach(key => {
        const value = previousData[key];

        if (value === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, value);
        }
      });

      throw error;
    }

    alert("백업 파일을 불러왔어. 페이지를 새로고침할게.");
    location.reload();
  } catch (error) {
    alert(error.message || "백업 파일을 불러오지 못했어.");
  } finally {
    event.target.value = "";
  }
});
// Supabase 로그인·회원가입

const authPanel = document.getElementById("authPanel");
const userPanel = document.getElementById("userPanel");
const userEmail = document.getElementById("userEmail");
const authMessage = document.getElementById("authMessage");
const authPassword = document.getElementById("authPassword");
const authEmail = document.getElementById("authEmail");
const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");
const logoutButton = document.getElementById("logoutButton");
const mainLayout = document.querySelector(".main-layout");
// 모바일 사이드바 열기/닫기
const sidebarToggle = document.getElementById("sidebarToggle");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

function closeSidebar() {
  mainLayout.classList.remove("sidebar-open");
  sidebarBackdrop.classList.remove("active");
  sidebarToggle.setAttribute("aria-expanded", "false");
}

sidebarToggle.addEventListener("click", () => {
  const isOpen = mainLayout.classList.toggle("sidebar-open");

  sidebarBackdrop.classList.toggle("active", isOpen);
  sidebarToggle.setAttribute("aria-expanded", String(isOpen));
});

sidebarBackdrop.addEventListener("click", closeSidebar);

// 모바일에서 메뉴를 선택하면 사이드바 닫기
document.querySelectorAll(".folder-item").forEach(item => {
  item.addEventListener("click", () => {
    if (window.matchMedia("(max-width: 700px)").matches) {
      closeSidebar();
    }
  });
});
function showAuthMessage(message) {
  authMessage.textContent = message;
}

function updateAuthUI(user) {
  const loggedIn = Boolean(user);

  authPanel.hidden = loggedIn;
  userPanel.hidden = !loggedIn;
  mainLayout.hidden = !loggedIn;

  userEmail.textContent = user ? user.email : "";
}

signupButton.addEventListener("click", async () => {
  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || !password) {
    showAuthMessage("이메일과 비밀번호를 입력해 주세요.");
    return;
  }

  showAuthMessage("회원가입을 처리하고 있어요...");

  const { error } = await supabaseClient.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: "https://songyunhoo228-cloud.github.io/my-space/"
  }
});

  if (error) {
    showAuthMessage(error.message);
    return;
  }

  showAuthMessage(
    "회원가입 요청이 완료됐어요. 이메일 확인 안내가 나오면 메일함을 확인해 주세요."
  );
});

loginButton.addEventListener("click", async () => {
  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || !password) {
    showAuthMessage("이메일과 비밀번호를 입력해 주세요.");
    return;
  }

  showAuthMessage("로그인 중...");

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showAuthMessage(error.message);
    return;
  }

  updateAuthUI(data.user);
  showAuthMessage("");
});

logoutButton.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showAuthMessage(error.message);
    return;
  }

  updateAuthUI(null);
  showAuthMessage("로그아웃했어요.");
});

// 새로고침해도 로그인 상태 확인
async function checkLoginStatus() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showAuthMessage(error.message);
    return;
  }

  updateAuthUI(data.session?.user ?? null);
}

checkLoginStatus();

supabaseClient.auth.onAuthStateChange((_event, session) => {
  const user = session?.user ?? null;
  updateAuthUI(user);

  if (user) {
    loadCloudData(user);
  }
});