/* =========================================================
   1. 初始座位資料陣列 (可直接在此修改 6x6 座號或姓名，上方為 Stage)
   ========================================================= */
const INITIAL_SEATS = [
    ["24", "15", "18", "12", "33", "14"],
    ["1",  "21", "10", "34", "20", "4"],
    ["22", "9",  "13", "28", "36", "31"],
    ["17", "25", "30", "2",  "16", "32"],
    ["6",  "11", "23", "5",  "35", "27"],
    ["3",  "29", "7",  "19", "26", "8"]
];

const GRID_SIZE = 6;
const TILE_STEP_PX = 83;   // 70px 格子 + 13px 間距 = 83px
const STOP_THRESHOLD = 20; // 停止標準：少於 20 人鄰居重複

// 特殊角色對應設定 (照片或純 CSS 魔術方塊)
const SPECIAL_CONFIG = {
    "表哥": { type: "photo", photo: "23.jpg", themeClass: "theme-rainbow" },
    "蔣近平": { type: "photo", photo: "17.jpg", themeClass: "theme-red-blue" },
    "草哥": { type: "rubiks", themeClass: "theme-grass-green" }
};

/**
 * 特定座號別名轉換：30 -> "草哥"，23 -> "表哥"，17 -> "蔣近平"
 */
function formatSeatAlias(value) {
    const text = String(value).trim();
    if (text === "30") return "草哥";
    if (text === "23") return "表哥";
    if (text === "17") return "蔣近平";
    return text;
}

/* =========================================================
   2. 核心演算法區：輸入當前 6x6 陣列 -> 輸出演算過程與最終陣列
   ========================================================= */

/**
 * 取得座標 (r, c) 在 6x6 矩陣中的九宮格周圍名單 (最多 8 人)
 */
function getNeighborhood(matrix, r, c) {
    const neighbors = new Set();
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                neighbors.add(matrix[nr][nc]);
            }
        }
    }
    return neighbors;
}

/**
 * 根據原本座位陣列，為每位同學建立黑名單 Map<唯一識別鍵, Set<鄰居識別鍵>>
 */
function buildBlacklist(previousMatrix) {
    const blacklist = new Map();
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const studentKey = previousMatrix[r][c].id;
            const neighborObjs = getNeighborhood(previousMatrix, r, c);
            const neighborIds = new Set();
            neighborObjs.forEach(item => neighborIds.add(item.id));
            blacklist.set(studentKey, neighborIds);
        }
    }
    return blacklist;
}

/**
 * 計算候選座位矩陣中，共有多少位同學與原本的九宮格鄰居重複
 */
function countRepeatedNeighbors(candidateMatrix, blacklist) {
    let repeatedStudentCount = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const student = candidateMatrix[r][c];
            const oldNeighbors = blacklist.get(student.id);
            const currentNeighbors = getNeighborhood(candidateMatrix, r, c);

            let hasOverlap = false;
            for (const neighbor of currentNeighbors) {
                if (oldNeighbors && oldNeighbors.has(neighbor.id)) {
                    hasOverlap = true;
                    break;
                }
            }
            if (hasOverlap) {
                repeatedStudentCount++;
            }
        }
    }
    return repeatedStudentCount;
}

/**
 * Fisher-Yates 洗牌演算法
 */
function shufflePool(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * 將長度 36 的一維陣列轉換為 6x6 二維陣列
 */
function toMatrix6x6(flatList) {
    const matrix = [];
    for (let r = 0; r < GRID_SIZE; r++) {
        matrix.push(flatList.slice(r * GRID_SIZE, (r + 1) * GRID_SIZE));
    }
    return matrix;
}

/**
 * 主演算函式：
 * 輸入：當前 6x6 座位陣列 (previousMatrix)
 * 輸出：{ finalMatrix: 最終合法 6x6 陣列, historySteps: 每次洗牌的 6x6 過程紀錄 }
 */
function runSeatArrangementAlgorithm(previousMatrix) {
    const blacklist = buildBlacklist(previousMatrix);
    const flatStudents = previousMatrix.flat();
    const historySteps = [];

    let currentPool = [...flatStudents];
    let candidateMatrix = null;

    // 無上限重刷，直到「鄰居重複人數 < 20」為止
    while (true) {
        currentPool = shufflePool(currentPool);
        candidateMatrix = toMatrix6x6(currentPool);
        historySteps.push(candidateMatrix);

        const repeatedCount = countRepeatedNeighbors(candidateMatrix, blacklist);
        if (repeatedCount < STOP_THRESHOLD) {
            break;
        }
    }

    return {
        finalMatrix: candidateMatrix,
        historySteps: historySteps
    };
}

/* =========================================================
   3. 畫面渲染、上卷軸狀態與動畫控制
   ========================================================= */
const prevGridEl = document.getElementById("previous-grid");
const newGridEl = document.getElementById("new-grid");
const statusRollerEl = document.getElementById("status-roller");
const generateBtn = document.getElementById("generate-btn");

let tileElementsMap = new Map(); // id -> DOM 元素
let isAnimating = false;
let unifiedHopIntervalId = null;

/**
 * 停止並清除三個特殊按鈕的統一輪跳計時器
 */
function stopUnifiedSpecialHop() {
    if (unifiedHopIntervalId !== null) {
        clearInterval(unifiedHopIntervalId);
        unifiedHopIntervalId = null;
    }
    tileElementsMap.forEach(tile => {
        tile.classList.remove("is-hopping");
    });
}

/**
 * 啟動統一時鐘：每隔 1 秒輪流讓其中一個特殊按鈕跳動一次
 */
function startUnifiedSpecialHop(orderedSpecialTiles) {
    stopUnifiedSpecialHop();
    if (!orderedSpecialTiles || orderedSpecialTiles.length === 0) return;

    let turnIndex = 0;

    unifiedHopIntervalId = setInterval(() => {
        // 先確保其他按鈕都處於靜止狀態
        orderedSpecialTiles.forEach(t => t.classList.remove("is-hopping"));

        const currentTile = orderedSpecialTiles[turnIndex];
        turnIndex = (turnIndex + 1) % orderedSpecialTiles.length;

        // 若滑鼠正懸停在該按鈕上，避免與放大預覽衝突
        if (currentTile && !currentTile.matches(":hover")) {
            void currentTile.offsetWidth;
            currentTile.classList.add("is-hopping");
            setTimeout(() => {
                currentTile.classList.remove("is-hopping");
            }, 600);
        }
    }, 1000);
}

/**
 * 初始化左側輸入格與右側對應移動卡片
 */
function initGrids() {
    prevGridEl.innerHTML = "";
    newGridEl.innerHTML = "";
    tileElementsMap.clear();

    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const index = r * GRID_SIZE + c;
            const initialLabel = formatSeatAlias(INITIAL_SEATS[r][c] ?? (index + 1));

            // 建立左側可編輯格子
            const input = document.createElement("input");
            input.type = "text";
            input.className = "prev-input";
            input.value = initialLabel;
            input.dataset.slotId = `slot_${index}`;

            // 輸入完成（離開焦點或按下 Enter）時自動轉換別名
            input.addEventListener("blur", () => {
                input.value = formatSeatAlias(input.value);
            });
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    input.blur();
                }
            });

            prevGridEl.appendChild(input);

            // 建立右側對應的可位移格子
            const tile = createNewTile(`slot_${index}`, initialLabel, r, c);
            newGridEl.appendChild(tile);
            tileElementsMap.set(`slot_${index}`, tile);
        }
    }
}

function createNewTile(id, label, r, c) {
    const tile = document.createElement("div");
    tile.className = "new-tile";
    tile.style.transform = `translate3d(${c * TILE_STEP_PX}px, ${r * TILE_STEP_PX}px, 0)`;

    const inner = document.createElement("div");
    inner.className = "tile-inner";
    inner.textContent = formatSeatAlias(label);

    tile.appendChild(inner);
    return tile;
}

/**
 * 讀取左側當前輸入的 6x6 陣列 (同步轉換別名並保留唯一槽位 ID)
 */
function readCurrentPreviousMatrix() {
    const inputs = prevGridEl.querySelectorAll(".prev-input");
    const matrix = [];

    for (let r = 0; r < GRID_SIZE; r++) {
        const row = [];
        for (let c = 0; c < GRID_SIZE; c++) {
            const idx = r * GRID_SIZE + c;
            const id = inputs[idx].dataset.slotId;
            const rawLabel = inputs[idx].value.trim() || String(idx + 1);
            const label = formatSeatAlias(rawLabel);
            inputs[idx].value = label;
            row.push({ id, label });
        }
        matrix.push(row);
    }
    return matrix;
}

/**
 * 上卷軸切換 New Arrangement 下方狀態字樣
 */
function rollStatusText(text, stateClass = "") {
    const currentActive = statusRollerEl.querySelector(".status-item.is-active");
    if (currentActive) {
        currentActive.classList.remove("is-active");
        currentActive.classList.add("is-exiting");
        setTimeout(() => currentActive.remove(), 320);
    }

    const nextItem = document.createElement("span");
    nextItem.className = `status-item ${stateClass}`.trim();
    nextItem.textContent = text;
    statusRollerEl.appendChild(nextItem);

    // 觸發重繪以啟動上卷軸過渡
    void nextItem.offsetWidth;
    nextItem.classList.add("is-active");
}

/**
 * 建立純 CSS 魔術方塊與 "我草哥\n沒圖" HTML 結構
 */
function buildRubiksHTML() {
    return `
        <span class="special-text">草哥</span>
        <div class="special-rubiks" aria-label="我草哥 沒圖">
            <div class="rubiks-cube">
                <div class="cube-face face-top">
                    <i class="c-w"></i><i class="c-y"></i><i class="c-w"></i>
                    <i class="c-y"></i><i class="c-w"></i><i class="c-g"></i>
                    <i class="c-w"></i><i class="c-y"></i><i class="c-w"></i>
                </div>
                <div class="cube-face face-left">
                    <i class="c-r"></i><i class="c-o"></i><i class="c-r"></i>
                    <i class="c-o"></i><i class="c-r"></i><i class="c-y"></i>
                    <i class="c-r"></i><i class="c-r"></i><i class="c-o"></i>
                </div>
                <div class="cube-face face-right">
                    <i class="c-b"></i><i class="c-g"></i><i class="c-b"></i>
                    <i class="c-g"></i><i class="c-b"></i><i class="c-w"></i>
                    <i class="c-b"></i><i class="c-g"></i><i class="c-g"></i>
                </div>
            </div>
            <span class="rubiks-caption">我草哥<br>沒圖</span>
        </div>
    `;
}

/**
 * 將某一步的 6x6 矩陣套用至右側卡片位置 (觸發 0.1s 線性移動)
 * 若為最後一步，回傳按格位順序排列的特殊按鈕陣列
 */
function applyMatrixPositions(matrix, isFinalStep = false) {
    const orderedSpecialTiles = [];

    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const student = matrix[r][c];
            const tile = tileElementsMap.get(student.id);
            if (!tile) continue;

            const displayLabel = formatSeatAlias(student.label);
            const inner = tile.querySelector(".tile-inner");
            tile.style.transform = `translate3d(${c * TILE_STEP_PX}px, ${r * TILE_STEP_PX}px, 0)`;

            if (isFinalStep) {
                tile.classList.add("is-final");
                tile.style.setProperty("--wave-delay", `${(r + c) * 70}ms`);

                // 最終結果中，為 "表哥"、"蔣近平" 與 "草哥" 套用各自跑馬燈主題與替換結構
                const config = SPECIAL_CONFIG[displayLabel];
                if (config) {
                    tile.classList.remove("theme-rainbow", "theme-red-blue", "theme-grass-green", "is-hopping");
                    tile.classList.add("is-special", config.themeClass);
                    inner.classList.remove("img-missing");
                    inner.setAttribute("role", "button");
                    inner.setAttribute("tabindex", "0");

                    if (config.type === "rubiks") {
                        inner.innerHTML = buildRubiksHTML();
                    } else {
                        inner.innerHTML = `
                            <span class="special-text">${displayLabel}</span>
                            <img class="special-photo" src="${config.photo}" alt="${displayLabel}" onerror="this.style.display='none'; this.parentElement.classList.add('img-missing');">
                        `;
                    }
                    orderedSpecialTiles.push(tile);
                } else {
                    tile.classList.remove("is-special", "theme-rainbow", "theme-red-blue", "theme-grass-green", "is-hopping");
                    inner.classList.remove("img-missing");
                    inner.removeAttribute("role");
                    inner.removeAttribute("tabindex");
                    inner.textContent = displayLabel;
                }
            } else {
                tile.classList.remove("is-final", "wave-animate", "is-special", "theme-rainbow", "theme-red-blue", "theme-grass-green", "is-hopping");
                inner.classList.remove("img-missing");
                inner.removeAttribute("role");
                inner.removeAttribute("tabindex");
                inner.textContent = displayLabel;
            }
        }
    }

    return orderedSpecialTiles;
}

/**
 * 觸發左上角至右下角「加粗 + 彩虹波浪」擴散動畫，並在完成前施放全頁面煙火
 */
function triggerCompletionWaveAndFireworks() {
    tileElementsMap.forEach(tile => {
        tile.classList.remove("wave-animate");
        void tile.offsetWidth;
        tile.classList.add("wave-animate");
    });

    // 波浪抵達右下角完成前啟動全頁面煙火慶祝
    setTimeout(() => {
        launchCelebrationFireworks();
    }, 620);
}

/* =========================================================
   4. 全頁面慶祝煙火特效 (<canvas>)
   ========================================================= */
function launchCelebrationFireworks() {
    const canvas = document.getElementById("fireworks-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    const colors = ["#FFD700", "#FF595E", "#FFCA3A", "#8AC926", "#1982C4", "#C77DFF", "#FF9F1C"];
    let isLoopActive = false;

    function ensureAnimationLoop() {
        if (!isLoopActive) {
            isLoopActive = true;
            requestAnimationFrame(animate);
        }
    }

    function spawnBurst(x, y) {
        const count = 60;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
            const speed = 3 + Math.random() * 6.5;
            particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                alpha: 1,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: 3.5 + Math.random() * 3
            });
        }
        ensureAnimationLoop();
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.09; // 微重力
            p.vx *= 0.99;
            p.alpha -= 0.014;

            if (p.alpha <= 0) {
                particles.splice(i, 1);
                continue;
            }

            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (particles.length > 0) {
            requestAnimationFrame(animate);
        } else {
            isLoopActive = false;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    // 涵蓋整個網頁畫面的多個煙火綻放座標
    const burstPoints = [
        { rx: 0.18, ry: 0.25, delay: 0 },
        { rx: 0.82, ry: 0.22, delay: 110 },
        { rx: 0.50, ry: 0.18, delay: 220 },
        { rx: 0.28, ry: 0.62, delay: 330 },
        { rx: 0.74, ry: 0.65, delay: 440 },
        { rx: 0.14, ry: 0.48, delay: 550 },
        { rx: 0.86, ry: 0.46, delay: 660 },
        { rx: 0.50, ry: 0.50, delay: 770 }
    ];

    burstPoints.forEach(pt => {
        const trigger = () => {
            const jitterX = (Math.random() - 0.5) * canvas.width * 0.08;
            const jitterY = (Math.random() - 0.5) * canvas.height * 0.08;
            spawnBurst(canvas.width * pt.rx + jitterX, canvas.height * pt.ry + jitterY);
        };
        if (pt.delay === 0) {
            trigger();
        } else {
            setTimeout(trigger, pt.delay);
        }
    });
}

/* =========================================================
   5. 按鈕事件綁定與動畫排程
   ========================================================= */
generateBtn.addEventListener("pointerdown", () => {
    generateBtn.classList.add("is-pressed");
});

window.addEventListener("pointerup", () => {
    generateBtn.classList.remove("is-pressed");
});

generateBtn.addEventListener("click", () => {
    if (isAnimating) return;
    isAnimating = true;
    generateBtn.disabled = true;

    // 開始新一輪排列前，先停止先前的輪跳計時器
    stopUnifiedSpecialHop();

    // 1. 讀取當前左側座位並同步右側卡片標籤
    const previousMatrix = readCurrentPreviousMatrix();
    previousMatrix.flat().forEach(student => {
        const tile = tileElementsMap.get(student.id);
        if (tile) {
            const inner = tile.querySelector(".tile-inner");
            tile.classList.remove("is-final", "wave-animate", "is-special", "theme-rainbow", "theme-red-blue", "theme-grass-green", "is-hopping");
            inner.classList.remove("img-missing");
            inner.textContent = formatSeatAlias(student.label);
        }
    });

    // 2. 狀態文字上卷軸切換為閃爍灰色 "Generating"
    rollStatusText("Generating", "state-generating");

    // 3. 執行演算法取得所有洗牌步驟與最終陣列
    const { finalMatrix, historySteps } = runSeatArrangementAlgorithm(previousMatrix);

    // 4. 依序以 0.1 秒線性動畫播放每次換位
    const stepIntervalMs = 100;
    historySteps.forEach((stepMatrix, idx) => {
        setTimeout(() => {
            const isLast = idx === historySteps.length - 1;
            const orderedSpecialTiles = applyMatrixPositions(stepMatrix, isLast);

            if (isLast) {
                // 5. 狀態文字上卷軸切換為彩色 "Done!"，並啟動波浪與全頁面煙火
                rollStatusText("Done!", "state-done");
                triggerCompletionWaveAndFireworks();

                setTimeout(() => {
                    // 波浪結束後清除進場波浪 class，正式啟動統一 1 秒輪跳時鐘
                    orderedSpecialTiles.forEach(t => t.classList.remove("wave-animate"));
                    startUnifiedSpecialHop(orderedSpecialTiles);

                    isAnimating = false;
                    generateBtn.disabled = false;
                }, 1350);
            }
        }, idx * stepIntervalMs);
    });
});

// 啟動初始化
initGrids();