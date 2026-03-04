"use strict";

/**
 * game.js — Повна логіка гри "Математичний Сапер"
 * Включає: генерацію поля, розкриття клітинок, прапорці через математичні задачі,
 * таймер (requestAnimationFrame), систему життів, підрахунок балів, збереження рекордів.
 */

const MathMinesweeper = (() => {

  // ===== СТАН ГРИ =====
  let state = {
    board: [],          // 2D масив клітинок
    rows: 8,
    cols: 8,
    mines: 10,
    difficulty: 'easy',
    gameStarted: false,
    gameOver: false,
    paused: false,
    flagsPlaced: 0,
    cellsRevealed: 0,
    totalSafeCells: 0,
    startTime: 0,
    elapsedTime: 0,
    lives: 3,
    maxLives: 3,
    score: 0,
    mathErrors: 0,
    mathCorrect: 0,
    animationFrameId: null,
    firstClick: true,
    currentMathCell: null,
    currentMathAnswer: null,
    longPressTimer: null
  };

  // Налаштування складності
  const difficulties = {
    easy:   { rows: 8,  cols: 8,  mines: 10, mathLevel: 1, label: 'Легка (8×8, 10 мін)' },
    medium: { rows: 16, cols: 16, mines: 40, mathLevel: 2, label: 'Середня (16×16, 40 мін)' },
    hard:   { rows: 16, cols: 30, mines: 99, mathLevel: 3, label: 'Важка (16×30, 99 мін)' }
  };

  // Кеш DOM-елементів
  let el = {};

  // ===== ІНІЦІАЛІЗАЦІЯ DOM =====
  function cacheDom() {
    el = {
      board:            document.getElementById('game-board'),
      boardWrapper:     document.getElementById('board-wrapper'),
      timer:            document.getElementById('timer-value'),
      minesCounter:     document.getElementById('mines-value'),
      livesContainer:   document.getElementById('lives-display'),
      scoreDisplay:     document.getElementById('score-value'),
      pauseBtn:         document.getElementById('pause-btn'),
      restartBtn:       document.getElementById('restart-btn'),
      difficultyBtns:   document.querySelectorAll('.difficulty-btn'),
      instructionModal: document.getElementById('instruction-modal'),
      mathModal:        document.getElementById('math-modal'),
      resultModal:      document.getElementById('result-modal'),
      pauseOverlay:     document.getElementById('pause-overlay'),
      mathQuestion:     document.getElementById('math-question'),
      mathInput:        document.getElementById('math-input'),
      mathSubmit:       document.getElementById('math-submit'),
      mathFeedback:     document.getElementById('math-feedback'),
      startGameBtn:     document.getElementById('start-game-btn'),
      resultTitle:      document.getElementById('result-title'),
      resultEmoji:      document.getElementById('result-emoji'),
      resultStars:      document.getElementById('result-stars'),
      resultStats:      document.getElementById('result-stats'),
      resultRestartBtn: document.getElementById('result-restart-btn'),
      resultNewGameBtn: document.getElementById('result-newgame-btn'),
      leaderboardBody:  document.getElementById('leaderboard-body'),
      difficultyInfo:   document.getElementById('difficulty-info'),
      clearRecordsBtn:  document.getElementById('clear-records-btn')
    };
  }

  // ===== ДОПОМІЖНІ ФУНКЦІЇ =====

  /** Випадкове ціле число від min до max включно */
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /** Ітерація по сусідніх клітинках */
  function forEachNeighbor(r, c, callback) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
          callback(nr, nc);
        }
      }
    }
  }

  /** Форматування часу */
  function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /** Отримати DOM-елемент клітинки */
  function getCellElement(r, c) {
    return el.board.querySelector(`[data-row="${r}"][data-col="${c}"]`);
  }

  // ===== ГЕНЕРАЦІЯ МАТЕМАТИЧНИХ ЗАДАЧ =====
  function generateMathProblem(level) {
    const problems = [];

    // Рівень 1: Базова арифметика
    if (level >= 1) {
      const a = randInt(3, 25);
      const b = randInt(3, 25);
      problems.push({ q: `${a} + ${b} = ?`, a: a + b });

      const c = randInt(10, 50);
      const d = randInt(2, c - 1);
      problems.push({ q: `${c} − ${d} = ?`, a: c - d });

      const e = randInt(2, 12);
      const f = randInt(2, 12);
      problems.push({ q: `${e} × ${f} = ?`, a: e * f });

      const divisor = randInt(2, 10);
      const quotient = randInt(2, 10);
      problems.push({ q: `${divisor * quotient} ÷ ${divisor} = ?`, a: quotient });
    }

    // Рівень 2: Відсотки та рівняння
    if (level >= 2) {
      const percent = [10, 15, 20, 25, 50, 75][randInt(0, 5)];
      const base = [100, 200, 400, 500, 800][randInt(0, 4)];
      problems.push({ q: `${percent}% від ${base} = ?`, a: (percent / 100) * base });

      const x = randInt(2, 15);
      const coef = randInt(2, 9);
      problems.push({ q: `${coef}x = ${coef * x}, x = ?`, a: x });

      const a2 = randInt(2, 10);
      const b2 = randInt(1, 10);
      const sum = a2 + b2;
      problems.push({ q: `x + ${b2} = ${sum}, x = ?`, a: a2 });

      // Дроби
      const num = randInt(1, 5);
      const den = [2, 4, 5, 10][randInt(0, 3)];
      const whole = den * randInt(2, 6);
      problems.push({ q: `${num}/${den} від ${whole} = ?`, a: (num / den) * whole });
    }

    // Рівень 3: Степені, корені, порядок дій
    if (level >= 3) {
      const base3 = randInt(2, 12);
      problems.push({ q: `${base3}² = ?`, a: base3 * base3 });

      const sqrtVals = [4, 9, 16, 25, 36, 49, 64, 81, 100];
      const sqrtVal = sqrtVals[randInt(0, sqrtVals.length - 1)];
      problems.push({ q: `√${sqrtVal} = ?`, a: Math.sqrt(sqrtVal) });

      const a3 = randInt(5, 20);
      const b3 = randInt(2, 8);
      const c3 = randInt(2, 5);
      problems.push({ q: `${a3} + ${b3} × ${c3} = ?`, a: a3 + b3 * c3 });

      const a4 = randInt(2, 5);
      const b4 = randInt(2, 5);
      problems.push({ q: `${a4}³ = ?`, a: a4 * a4 * a4 });

      const a5 = randInt(10, 30);
      const b5 = randInt(2, 5);
      const c5 = randInt(1, 10);
      problems.push({ q: `(${a5} − ${c5}) ÷ ${b5} = ?`, a: (a5 - c5) / b5 });
    }

    return problems[randInt(0, problems.length - 1)];
  }

  // ===== ІНІЦІАЛІЗАЦІЯ ПОЛЯ =====
  function initBoard() {
    state.board = [];
    for (let r = 0; r < state.rows; r++) {
      state.board[r] = [];
      for (let c = 0; c < state.cols; c++) {
        state.board[r][c] = {
          mine: false,
          revealed: false,
          flagged: false,
          adjacentMines: 0
        };
      }
    }
  }

  /** Розміщення мін (уникаючи зони першого кліку) */
  function placeMines(excludeRow, excludeCol) {
    let placed = 0;
    while (placed < state.mines) {
      const r = randInt(0, state.rows - 1);
      const c = randInt(0, state.cols - 1);
      // Не ставимо міни в радіусі 1 клітинки від першого кліку
      if (!state.board[r][c].mine &&
          !(Math.abs(r - excludeRow) <= 1 && Math.abs(c - excludeCol) <= 1)) {
        state.board[r][c].mine = true;
        placed++;
      }
    }
    calculateAdjacent();
  }

  /** Підрахунок сусідніх мін для кожної клітинки */
  function calculateAdjacent() {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.board[r][c].mine) continue;
        let count = 0;
        forEachNeighbor(r, c, (nr, nc) => {
          if (state.board[nr][nc].mine) count++;
        });
        state.board[r][c].adjacentMines = count;
      }
    }
  }

  // ===== РЕНДЕРИНГ ПОЛЯ =====
  function renderBoard() {
    el.board.innerHTML = '';
    el.board.style.gridTemplateColumns = `repeat(${state.cols}, var(--cell-size))`;

    // Автоматичне визначення розміру клітинки
    const wrapperWidth = el.boardWrapper.clientWidth - 20;
    const maxCellSize = Math.min(Math.floor(wrapperWidth / state.cols), 40);
    const cellSize = Math.max(maxCellSize, 24); // мінімум 24px
    el.board.style.setProperty('--cell-size', cellSize + 'px');

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cellEl = document.createElement('div');
        cellEl.className = 'cell';
        cellEl.dataset.row = r;
        cellEl.dataset.col = c;

        // Індикатор довгого натискання (для мобільних)
        const indicator = document.createElement('div');
        indicator.className = 'long-press-indicator';
        cellEl.appendChild(indicator);

        // Ліва кнопка миші — розкрити клітинку
        cellEl.addEventListener('click', (e) => {
          e.preventDefault();
          handleLeftClick(r, c);
        });

        // Права кнопка миші — поставити прапорець
        cellEl.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          handleRightClick(r, c);
        });

        // Мобільний: довге натискання = прапорець
        let longPressTimeout;
        cellEl.addEventListener('touchstart', (e) => {
          cellEl.classList.add('long-pressing');
          longPressTimeout = setTimeout(() => {
            e.preventDefault();
            cellEl.classList.remove('long-pressing');
            handleRightClick(r, c);
          }, 500);
        }, { passive: true });

        cellEl.addEventListener('touchend', () => {
          cellEl.classList.remove('long-pressing');
          clearTimeout(longPressTimeout);
        });

        cellEl.addEventListener('touchmove', () => {
          cellEl.classList.remove('long-pressing');
          clearTimeout(longPressTimeout);
        });

        el.board.appendChild(cellEl);
      }
    }
  }

  // ===== ОБРОБКА КЛІКІВ =====

  /** Лівий клік — розкриття клітинки */
  function handleLeftClick(r, c) {
    if (state.gameOver || state.paused) return;
    const cell = state.board[r][c];
    if (cell.flagged || cell.revealed) return;

    // Перший клік — розміщуємо міни
    if (state.firstClick) {
      state.firstClick = false;
      placeMines(r, c);
      state.totalSafeCells = state.rows * state.cols - state.mines;
      startTimer();
    }

    // Наступили на міну
    if (cell.mine) {
      explodeMine(r, c);
      gameOver(false);
      return;
    }

    revealCell(r, c);
    updateScore();
    checkWin();
  }

  /** Правий клік / довге натискання — прапорець через математику */
  function handleRightClick(r, c) {
    if (state.gameOver || state.paused) return;
    if (state.firstClick) return; // Не можна ставити прапорець до першого кліку
    const cell = state.board[r][c];
    if (cell.revealed) return;

    // Якщо прапорець вже стоїть — просто знімаємо
    if (cell.flagged) {
      cell.flagged = false;
      state.flagsPlaced--;
      updateCellDisplay(r, c);
      updateMinesCounter();
      return;
    }

    // Показуємо математичну задачу для встановлення прапорця
    showMathModal(r, c);
  }

  // ===== РОЗКРИТТЯ КЛІТИНКИ =====
  function revealCell(r, c) {
    const cell = state.board[r][c];
    if (cell.revealed || cell.flagged || cell.mine) return;

    cell.revealed = true;
    state.cellsRevealed++;
    state.score += 10;
    updateCellDisplay(r, c);

    // Flood fill — якщо навколо немає мін, розкриваємо сусідів
    if (cell.adjacentMines === 0) {
      forEachNeighbor(r, c, (nr, nc) => {
        revealCell(nr, nc);
      });
    }
  }

  /** Оновити візуальне відображення клітинки */
  function updateCellDisplay(r, c) {
    const cell = state.board[r][c];
    const cellEl = getCellElement(r, c);
    if (!cellEl) return;

    // Скидаємо класи (залишаємо тільки base)
    cellEl.className = 'cell';

    // Видаляємо старий контент (крім індикатора)
    const indicator = cellEl.querySelector('.long-press-indicator');
    cellEl.textContent = '';
    if (indicator) cellEl.appendChild(indicator);

    if (cell.flagged) {
      cellEl.classList.add('flagged');
      const flag = document.createTextNode('🚩');
      cellEl.insertBefore(flag, indicator);

    } else if (cell.revealed) {
      cellEl.classList.add('revealed');

      if (cell.mine) {
        cellEl.classList.add('mine');
        const bomb = document.createTextNode('💣');
        cellEl.insertBefore(bomb, indicator);
      } else if (cell.adjacentMines > 0) {
        cellEl.classList.add('number-' + cell.adjacentMines);
        const num = document.createTextNode(cell.adjacentMines);
        cellEl.insertBefore(num, indicator);
      }
    }
  }

  /** Вибух міни */
  function explodeMine(r, c) {
    const cell = state.board[r][c];
    cell.revealed = true;
    const cellEl = getCellElement(r, c);
    if (cellEl) {
      const indicator = cellEl.querySelector('.long-press-indicator');
      cellEl.className = 'cell revealed mine exploded';
      cellEl.textContent = '💥';
      if (indicator) cellEl.appendChild(indicator);
    }
  }

  /** Показати всі міни (при програші) */
  function revealAllMines() {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.board[r][c];
        if (cell.mine && !cell.flagged) {
          cell.revealed = true;
          updateCellDisplay(r, c);
        }
        // Позначаємо невірні прапорці
        if (!cell.mine && cell.flagged) {
          const cellEl = getCellElement(r, c);
          if (cellEl) {
            cellEl.classList.add('wrong-flag');
            const indicator = cellEl.querySelector('.long-press-indicator');
            cellEl.textContent = '❌';
            if (indicator) cellEl.appendChild(indicator);
          }
        }
      }
    }
  }

  // ===== МАТЕМАТИЧНЕ МОДАЛЬНЕ ВІКНО =====
  function showMathModal(r, c) {
    const level = difficulties[state.difficulty].mathLevel;
    const problem = generateMathProblem(level);

    state.currentMathCell = { r, c };
    state.currentMathAnswer = problem.a;

    el.mathQuestion.textContent = problem.q;
    el.mathInput.value = '';
    el.mathFeedback.textContent = '';
    el.mathFeedback.className = 'math-feedback';
    el.mathModal.classList.add('active');

    // Фокус на поле вводу з невеликою затримкою (для мобільних)
    setTimeout(() => el.mathInput.focus(), 100);
  }

  /** Перевірка відповіді */
  function submitMathAnswer() {
    const userAnswer = parseFloat(el.mathInput.value.replace(',', '.'));

    if (isNaN(userAnswer) || el.mathInput.value.trim() === '') {
      el.mathFeedback.textContent = '⚠️ Введіть числову відповідь!';
      el.mathFeedback.className = 'math-feedback error';
      el.mathInput.focus();
      return;
    }

    const { r, c } = state.currentMathCell;

    // Перевіряємо з невеликою похибкою для дробових відповідей
    if (Math.abs(userAnswer - state.currentMathAnswer) < 0.01) {
      // ✅ ПРАВИЛЬНО
      el.mathFeedback.textContent = '✅ Правильно! Прапорець встановлено!';
      el.mathFeedback.className = 'math-feedback success';
      state.mathCorrect++;
      state.score += 50;

      setTimeout(() => {
        state.board[r][c].flagged = true;
        state.flagsPlaced++;
        updateCellDisplay(r, c);
        updateMinesCounter();
        updateScore();
        closeMathModal();
        checkWin();
      }, 700);

    } else {
      // ❌ НЕПРАВИЛЬНО
      el.mathFeedback.textContent = `❌ Неправильно! Відповідь: ${state.currentMathAnswer}`;
      el.mathFeedback.className = 'math-feedback error';
      state.mathErrors++;
      state.lives--;
      state.score = Math.max(0, state.score - 25);
      updateLives();
      updateScore();

      // Перевіряємо чи є ще життя
      if (state.lives <= 0) {
        setTimeout(() => {
          closeMathModal();
          gameOver(false);
        }, 1000);
        return;
      }

      setTimeout(() => {
        closeMathModal();
      }, 1500);
    }
  }

  function closeMathModal() {
    el.mathModal.classList.remove('active');
    state.currentMathCell = null;
    state.currentMathAnswer = null;
  }

  // ===== ТАЙМЕР (requestAnimationFrame) =====
  function startTimer() {
    state.gameStarted = true;
    state.startTime = performance.now();

    function tick(timestamp) {
      if (state.gameOver) return;

      if (!state.paused) {
        state.elapsedTime = timestamp - state.startTime;
        const seconds = Math.floor(state.elapsedTime / 1000);
        el.timer.textContent = formatTime(seconds);
      } else {
        // Компенсуємо час паузи
        state.startTime = timestamp - state.elapsedTime;
      }

      state.animationFrameId = requestAnimationFrame(tick);
    }

    state.animationFrameId = requestAnimationFrame(tick);
  }

  function stopTimer() {
    if (state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
  }

  // ===== ОНОВЛЕННЯ UI =====
  function updateMinesCounter() {
    el.minesCounter.textContent = state.mines - state.flagsPlaced;
  }

  function updateLives() {
    const hearts = el.livesContainer.querySelectorAll('.heart');
    hearts.forEach((h, i) => {
      if (i >= state.lives) {
        h.classList.add('lost');
        h.textContent = '🖤';
      }
    });
  }

  function updateScore() {
    el.scoreDisplay.textContent = state.score;
  }

  function renderLives() {
    el.livesContainer.innerHTML = Array.from({ length: state.maxLives }, (_, i) =>
      `<span class="heart">${i < state.lives ? '❤️' : '🖤'}</span>`
    ).join('');
  }

  // ===== ПЕРЕВІРКА ПЕРЕМОГИ =====
  function checkWin() {
    // Перемога: всі безпечні клітинки розкриті
    if (state.cellsRevealed === state.totalSafeCells) {
      gameOver(true);
    }
  }

  // ===== КІНЕЦЬ ГРИ =====
  function gameOver(won) {
    state.gameOver = true;
    stopTimer();

    if (!won) {
      revealAllMines();
      el.board.classList.add('game-over');
    } else {
      // Авто-прапорці на решту мін
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          if (state.board[r][c].mine && !state.board[r][c].flagged) {
            state.board[r][c].flagged = true;
            state.flagsPlaced++;
            updateCellDisplay(r, c);
          }
        }
      }
      updateMinesCounter();

      // Бонусні бали
      const timeBonus = Math.max(0, 500 - Math.floor(state.elapsedTime / 1000)) * 2;
      const livesBonus = state.lives * 100;
      state.score += timeBonus + livesBonus;
      updateScore();

      el.board.classList.add('game-won');
    }

    // Показуємо результат з невеликою затримкою
    setTimeout(() => showResults(won), won ? 500 : 1200);
  }

  // ===== ЗІРКИ =====
  function calculateStars() {
    const timeSeconds = Math.floor(state.elapsedTime / 1000);
    const diffMultiplier = { easy: 1, medium: 1.5, hard: 2 }[state.difficulty];
    const timeLimit3 = 60 * diffMultiplier;
    const timeLimit2 = 180 * diffMultiplier;

    if (state.lives === state.maxLives && timeSeconds < timeLimit3 && state.mathErrors === 0) return 3;
    if (state.lives >= 2 && timeSeconds < timeLimit2) return 2;
    return 1;
  }

  // ===== РЕЗУЛЬТАТИ =====
  function showResults(won) {
    const stars = won ? calculateStars() : 0;
    const timeSeconds = Math.floor(state.elapsedTime / 1000);

    // Зберігаємо рекорд
    if (won) {
      saveScore(state.score, timeSeconds, stars);
    }

    // Заповнюємо модальне вікно
    el.resultEmoji.textContent = won ? '🎉' : '💥';
    el.resultTitle.textContent = won ? 'Перемога!' : 'Гру завершено!';
    el.resultTitle.className = `result-title ${won ? 'win' : 'lose'}`;

    // Зірки
    el.resultStars.innerHTML = Array.from({ length: 3 }, (_, i) =>
      `<span class="star ${i < stars ? 'earned' : ''}">${i < stars ? '⭐' : '☆'}</span>`
    ).join('');

    // Статистика
    const diffLabel = { easy: 'Легка', medium: 'Середня', hard: 'Важка' }[state.difficulty];
    el.resultStats.innerHTML = `
      <div class="stat-item"><span>Рахунок</span><strong>${state.score}</strong></div>
      <div class="stat-item"><span>Час</span><strong>${formatTime(timeSeconds)}</strong></div>
      <div class="stat-item"><span>Мат. помилки</span><strong>${state.mathErrors}</strong></div>
      <div class="stat-item"><span>Правильних</span><strong>${state.mathCorrect}</strong></div>
      <div class="stat-item"><span>Залишилось ❤️</span><strong>${Math.max(0, state.lives)}/${state.maxLives}</strong></div>
      <div class="stat-item"><span>Складність</span><strong>${diffLabel}</strong></div>
    `;

    el.resultModal.classList.add('active');
    renderLeaderboard();
  }

  // ===== ТАБЛИЦЯ РЕКОРДІВ (localStorage) =====
  function saveScore(score, time, stars) {
    const records = JSON.parse(localStorage.getItem('mathSweeper_records') || '[]');
    records.push({
      score,
      time,
      stars,
      difficulty: state.difficulty,
      date: new Date().toLocaleDateString('uk-UA')
    });
    // Сортуємо за рахунком і залишаємо top 10
    records.sort((a, b) => b.score - a.score);
    localStorage.setItem('mathSweeper_records', JSON.stringify(records.slice(0, 10)));
  }

  function renderLeaderboard() {
    const records = JSON.parse(localStorage.getItem('mathSweeper_records') || '[]');
    if (!el.leaderboardBody) return;

    if (records.length === 0) {
      el.leaderboardBody.innerHTML = '<tr><td colspan="5" class="empty">Ще немає записів. Зіграйте першу гру!</td></tr>';
      return;
    }

    el.leaderboardBody.innerHTML = records.map((r, i) => {
      const diffIcon = { easy: '🟢', medium: '🟡', hard: '🔴' }[r.difficulty] || '⚪';
      return `
        <tr>
          <td>${i === 0 ? '🏆' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
          <td>${r.score}</td>
          <td>${formatTime(r.time)}</td>
          <td>${'⭐'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</td>
          <td>${diffIcon} ${r.date}</td>
        </tr>
      `;
    }).join('');
  }

  function clearRecords() {
    if (confirm('Очистити всі рекорди?')) {
      localStorage.removeItem('mathSweeper_records');
      renderLeaderboard();
    }
  }

  // ===== ПАУЗА =====
  function togglePause() {
    if (state.gameOver || !state.gameStarted) return;
    state.paused = !state.paused;

    el.pauseBtn.innerHTML = state.paused ? '▶️ Далі' : '⏸️ Пауза';
    el.board.classList.toggle('paused', state.paused);
    el.pauseOverlay.classList.toggle('active', state.paused);
  }

  // ===== ВИБІР СКЛАДНОСТІ =====
  function setDifficulty(diff) {
    state.difficulty = diff;
    const settings = difficulties[diff];
    state.rows = settings.rows;
    state.cols = settings.cols;
    state.mines = settings.mines;

    el.difficultyBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.difficulty === diff);
    });

    if (el.difficultyInfo) {
      el.difficultyInfo.textContent = settings.label;
    }
  }

  // ===== СТАРТ НОВОЇ ГРИ =====
  function startGame() {
    stopTimer();

    // Скидаємо стан
    Object.assign(state, {
      gameStarted: false,
      gameOver: false,
      paused: false,
      flagsPlaced: 0,
      cellsRevealed: 0,
      totalSafeCells: 0,
      startTime: 0,
      elapsedTime: 0,
      lives: 3,
      maxLives: 3,
      score: 0,
      mathErrors: 0,
      mathCorrect: 0,
      firstClick: true,
      currentMathCell: null,
      currentMathAnswer: null
    });

    // Оновлюємо параметри складності
    const settings = difficulties[state.difficulty];
    state.rows = settings.rows;
    state.cols = settings.cols;
    state.mines = settings.mines;

    // Скидаємо UI
    el.timer.textContent = '00:00';
    el.pauseBtn.innerHTML = '⏸️ Пауза';
    el.board.className = 'game-board';

    // Ініціалізуємо
    initBoard();
    renderBoard();
    updateMinesCounter();
    updateScore();
    renderLives();

    // Закриваємо модальні вікна
    el.instructionModal.classList.remove('active');
    el.resultModal.classList.remove('active');
    el.pauseOverlay.classList.remove('active');
  }

  // ===== ПРИВ'ЯЗКА ПОДІЙ =====
  function bindEvents() {
    // Кнопка старту
    el.startGameBtn.addEventListener('click', startGame);

    // Пауза
    el.pauseBtn.addEventListener('click', togglePause);

    // Рестарт (відкрити інструкцію)
    el.restartBtn.addEventListener('click', () => {
      stopTimer();
      state.gameOver = true;
      el.board.innerHTML = '';
      el.instructionModal.classList.add('active');
      el.resultModal.classList.remove('active');
      el.pauseOverlay.classList.remove('active');
    });

    // Вибір складності
    el.difficultyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        setDifficulty(btn.dataset.difficulty);
      });
    });

    // Математична відповідь
    el.mathSubmit.addEventListener('click', submitMathAnswer);
    el.mathInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitMathAnswer();
    });

    // Закрити мат. модалку по Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (el.mathModal.classList.contains('active')) {
          closeMathModal();
        }
        if (state.paused) {
          togglePause();
        }
      }
      // Гарячі клавіші
      if (e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
        if (!el.mathModal.classList.contains('active') && !el.resultModal.classList.contains('active')) {
          togglePause();
        }
      }
    });

    // Результати — рестарт
    el.resultRestartBtn.addEventListener('click', () => {
      el.resultModal.classList.remove('active');
      startGame();
    });

    // Результати — нова гра
    el.resultNewGameBtn.addEventListener('click', () => {
      el.resultModal.classList.remove('active');
      el.instructionModal.classList.add('active');
    });

    // Очистити рекорди
    if (el.clearRecordsBtn) {
      el.clearRecordsBtn.addEventListener('click', clearRecords);
    }

    // Клік по паузі — зняти паузу
    el.pauseOverlay.addEventListener('click', togglePause);
  }

  // ===== ГОЛОВНА ІНІЦІАЛІЗАЦІЯ =====
  function init() {
    cacheDom();
    bindEvents();
    setDifficulty('easy');
    renderLeaderboard();
    el.instructionModal.classList.add('active');
  }

  return { init };
})();

// Запуск після завантаження DOM
document.addEventListener('DOMContentLoaded', () => {
  MathMinesweeper.init();
});
