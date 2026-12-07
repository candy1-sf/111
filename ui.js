/* 扫雷界面：Win98 外观、鼠标/触屏交互、首击彩蛋、音效与对话框。 */
(function () {
  'use strict';

  var MG = window.MineGame;
  var LEVELS = MG.LEVELS;
  var normalizeCustom = MG.normalizeCustom;

  /* ---------- DOM ---------- */
  var els = {
    win: document.getElementById('win'),
    desktop: document.querySelector('.desktop'),
    field: document.getElementById('field'),
    ledTimer: document.getElementById('led-timer'),
    ledMines: document.getElementById('led-mines'),
    smiley: document.getElementById('smiley'),
    menuBar: document.getElementById('menu-bar'),
    menuDrop: document.getElementById('menu-drop'),
    dialogLayer: document.getElementById('dialog-layer'),
    fxLayer: document.getElementById('fx-layer'),
    titleIcon: document.getElementById('title-icon')
  };

  /* ---------- 状态 ---------- */
  var cfg = { rows: 9, cols: 9, mines: 10, level: 'beginner' };
  var lastCustom = null;
  var game = null;
  var cellEls = [];
  var timerId = null;
  var elapsed = 0;
  var questionMarks = false;
  var colorNumbers = true;
  var soundOn = true;
  var prankArmed = true;          /* 每次页面加载后埋伏一次，炸过即解除 */
  var fxOpen = false;

  var leftDown = false;
  var rightDown = false;
  var pressCell = null;
  var chordCell = null;
  var previewCells = [];
  var touchState = null;
  var lastTap = { idx: -1, t: 0 };

  /* ---------- 图形素材（全部 SVG 手绘） ---------- */
  var ICON_MINE =
    '<svg viewBox="0 0 16 16" class="ic">' +
      '<g stroke="#000" stroke-width="1.6" stroke-linecap="round">' +
        '<path d="M8 1.6 V14.4 M1.6 8 H14.4 M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/>' +
      '</g>' +
      '<circle cx="8" cy="8" r="4.3" fill="#000"/>' +
      '<circle cx="6.5" cy="6.4" r="1.1" fill="#fff"/>' +
    '</svg>';

  var ICON_FLAG =
    '<svg viewBox="0 0 16 16" class="ic">' +
      '<path d="M7.2 2.2 V12.2" stroke="#000" stroke-width="1.6"/>' +
      '<path d="M7.2 2.4 L12.8 4.6 L7.2 6.8 Z" fill="#ff0000"/>' +
      '<path d="M4.4 12.7 H10" stroke="#000" stroke-width="2.2"/>' +
      '<path d="M4.4 12.7 H10" stroke="#b0b0b0" stroke-width="0.9"/>' +
    '</svg>';

  var ICON_WRONG =
    '<svg viewBox="0 0 16 16" class="ic">' +
      '<g stroke="#000" stroke-width="1.6" stroke-linecap="round">' +
        '<path d="M8 1.6 V14.4 M1.6 8 H14.4 M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/>' +
      '</g>' +
      '<circle cx="8" cy="8" r="4.3" fill="#000"/>' +
      '<path d="M2.2 2.2 L13.8 13.8 M13.8 2.2 L2.2 13.8" stroke="#ff0000" stroke-width="2.2" stroke-linecap="round"/>' +
    '</svg>';

  var NUM_COLORS = {
    1: '#0000ff', 2: '#008000', 3: '#ff0000', 4: '#000080',
    5: '#800000', 6: '#008080', 7: '#000000', 8: '#808080'
  };

  function faceSvg(kind) {
    var eyes;
    var mouth;
    if (kind === 'dead') {
      eyes = '<path d="M6.2 7.6 L9.8 11.2 M9.8 7.6 L6.2 11.2" stroke="#000" stroke-width="1.4" fill="none"/>' +
             '<path d="M14.2 7.6 L17.8 11.2 M17.8 7.6 L14.2 11.2" stroke="#000" stroke-width="1.4" fill="none"/>';
      mouth = '<path d="M7.2 16.6 Q12 13.4 16.8 16.6" stroke="#000" stroke-width="1.4" fill="none"/>';
    } else if (kind === 'surprised') {
      eyes = '<circle cx="8" cy="9" r="1.5" fill="#000"/><circle cx="16" cy="9" r="1.5" fill="#000"/>';
      mouth = '<circle cx="12" cy="15.4" r="2.1" fill="none" stroke="#000" stroke-width="1.4"/>';
    } else if (kind === 'cool') {
      eyes = '<path d="M4.4 7.8 L10.2 7.8 L10.2 10.3 Q7.1 11.5 4.4 10 Z" fill="#000"/>' +
             '<path d="M13.8 7.8 L19.6 7.8 L19.6 10 Q16.9 11.5 13.8 10.3 Z" fill="#000"/>' +
             '<path d="M10.2 8.5 H13.8" stroke="#000" stroke-width="1.6"/>';
      mouth = '<path d="M7.5 13.8 Q12 17.6 16.5 13.8" stroke="#000" stroke-width="1.4" fill="none"/>';
    } else {
      eyes = '<circle cx="8" cy="9" r="1.5" fill="#000"/><circle cx="16" cy="9" r="1.5" fill="#000"/>';
      mouth = '<path d="M7.5 13.6 Q12 17.4 16.5 13.6" stroke="#000" stroke-width="1.4" fill="none"/>';
    }
    return '<svg viewBox="0 0 24 24" class="face-svg">' +
      '<circle cx="12" cy="12" r="11" fill="#ffdf00" stroke="#000" stroke-width="1"/>' +
      eyes + mouth + '</svg>';
  }

  /* ---------- 七段数码管 ---------- */
  var SEGMENTS = {
    a: '3,0 8,0 9,1 8,2 3,2 2,1',
    b: '11,3 11,8 10,9 9,8 9,3 10,2',
    c: '11,10 11,15 10,16 9,15 9,10 10,9',
    d: '3,17 8,17 9,18 8,19 3,19 2,18',
    e: '0,10 1,9 2,10 2,15 1,16 0,15',
    f: '0,3 1,2 2,3 2,8 1,9 0,8',
    g: '3,9 8,9 9,10 8,11 3,11 2,10'
  };

  var DIGIT_SEGS = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
    '-': 'g'
  };

  function segSvg(ch) {
    var segs = DIGIT_SEGS[ch] || '';
    var polys = '';
    for (var i = 0; i < segs.length; i++) {
      polys += '<polygon points="' + SEGMENTS[segs[i]] + '" fill="#ff2b2b"/>';
    }
    return '<svg class="seg" viewBox="0 0 11 19" aria-hidden="true">' + polys + '</svg>';
  }

  function renderLed(el, value) {
    var text;
    if (value < 0) {
      text = '-' + String(Math.abs(Math.max(value, -99))).padStart(2, '0');
    } else {
      text = String(Math.min(value, 999)).padStart(3, '0');
    }
    var html = '';
    for (var i = 0; i < text.length; i++) html += segSvg(text.charAt(i));
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  /* ---------- 渲染 ---------- */
  function numberHtml(i) {
    var a = game.adj[i];
    return a > 0 ? '<span class="num">' + a + '</span>' : '';
  }

  function numberColor(i) {
    if (!colorNumbers) return '';
    var a = game.adj[i];
    return a > 0 ? NUM_COLORS[a] : '';
  }

  function renderCell(i) {
    var el = cellEls[i];
    if (!el) return;
    var lost = game.status === 'lost';
    var won = game.status === 'won';
    var rev = !!game.revealed[i];
    var mk = game.mark[i];
    var classes = ['cell'];
    var html = '';
    var color = '';

    if (lost) {
      if (i === game.explodedIndex) {
        classes.push('revealed', 'exploded');
        html = ICON_MINE;
      } else if (game.mines[i]) {
        if (mk === 1) {
          html = ICON_FLAG;
        } else {
          classes.push('revealed');
          html = ICON_MINE;
        }
      } else if (mk === 1) {
        classes.push('revealed');
        html = ICON_WRONG;
      } else if (rev) {
        classes.push('revealed');
        html = numberHtml(i);
        color = numberColor(i);
      }
    } else if (won) {
      if (game.mines[i]) {
        html = ICON_FLAG;
      } else if (rev) {
        classes.push('revealed');
        html = numberHtml(i);
        color = numberColor(i);
      }
    } else {
      if (rev) {
        classes.push('revealed');
        html = numberHtml(i);
        color = numberColor(i);
      } else if (mk === 1) {
        html = ICON_FLAG;
      } else if (mk === 2) {
        html = '<span class="q">?</span>';
      }
    }

    el.className = classes.join(' ');
    el.innerHTML = html;
    el.style.color = color;
  }

  function renderAll() {
    for (var i = 0; i < cellEls.length; i++) renderCell(i);
  }

  function updateLeds() {
    renderLed(els.ledMines, game.remainingMines());
    renderLed(els.ledTimer, elapsed);
  }

  function setFace(kind) {
    els.smiley.innerHTML = faceSvg(kind);
  }

  /* ---------- 建盘 ---------- */
  function buildField() {
    els.field.innerHTML = '';
    els.field.style.gridTemplateColumns = 'repeat(' + game.cols + ', 16px)';
    els.field.style.gridAutoRows = '16px';
    cellEls = new Array(game.rows * game.cols);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < cellEls.length; i++) {
      var d = document.createElement('div');
      d.className = 'cell';
      d.dataset.idx = String(i);
      cellEls[i] = d;
      frag.appendChild(d);
    }
    els.field.appendChild(frag);
    renderAll();
  }

  function fitScale() {
    els.win.style.transform = 'none';
    var w = els.win.offsetWidth;
    var h = els.win.offsetHeight;
    if (!w || !h) return;
    var scale = Math.min(1, (window.innerWidth - 12) / w, (window.innerHeight - 12) / h);
    els.win.style.transform = scale < 0.999 ? 'scale(' + scale + ')' : 'none';
  }

  /* ---------- 计时 ---------- */
  function startTimer() {
    if (timerId) return;
    timerId = setInterval(function () {
      if (elapsed < 999) elapsed++;
      renderLed(els.ledTimer, elapsed);
    }, 1000);
  }

  function stopTimer(reset) {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (reset) {
      elapsed = 0;
      renderLed(els.ledTimer, 0);
    }
  }

  /* ---------- 成绩 ---------- */
  var SCORES_KEY = 'ms_scores_v1';

  function loadScores() {
    try {
      return JSON.parse(localStorage.getItem(SCORES_KEY)) || {};
    } catch (err) {
      return {};
    }
  }

  function saveScores(scores) {
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
    } catch (err) { /* 忽略无存储环境 */ }
  }

  function recordBest() {
    if (!LEVELS[cfg.level]) return;
    var scores = loadScores();
    if (!scores[cfg.level] || elapsed < scores[cfg.level]) {
      scores[cfg.level] = elapsed;
      saveScores(scores);
    }
  }

  /* ---------- 游戏动作 ---------- */
  function interactive() {
    return game.status === 'ready' || game.status === 'playing';
  }

  function newGame() {
    closeDialog();
    stopTimer(true);
    chordPreviewOff();
    pressCell = null;
    chordCell = null;
    leftDown = false;
    rightDown = false;
    touchState = null;
    lastTap = { idx: -1, t: 0 };
    renderLed(els.ledTimer, 0);
    game = new MG.Game({
      rows: cfg.rows,
      cols: cfg.cols,
      mines: cfg.mines,
      firstClickMine: prankArmed
    });
    buildField();
    setFace('normal');
    updateLeds();
    fitScale();
  }

  function afterAction(res) {
    if (res.exploded) {
      stopTimer(false);
      setFace('dead');
      renderAll();
      updateLeds();
      if (game.firstClickMine) prankArmed = false;
      setTimeout(showFx, 260);
      return;
    }
    if (game.status === 'won') {
      stopTimer(false);
      setFace('cool');
      recordBest();
    }
    renderAll();
    updateLeds();
  }

  function doReveal(r, c) {
    if (!interactive()) return;
    var idx = r * game.cols + c;
    if (game.mark[idx] === 1 || game.revealed[idx]) return;
    var wasStarted = game.started;
    var res = game.reveal(r, c);
    if (!res.changed) return;
    if (game.started && !wasStarted && game.status === 'playing') startTimer();
    afterAction(res);
  }

  function doChord(r, c) {
    var res = game.chord(r, c);
    if (res.flash && res.flash.length) flashCells(res.flash);
    if (res.changed) afterAction(res);
  }

  function handleMark(r, c) {
    if (!interactive()) return;
    var idx = r * game.cols + c;
    if (game.revealed[idx]) return;
    if (game.cycleMark(r, c, questionMarks)) {
      renderCell(idx);
      updateLeds();
    }
  }

  function flashCells(list) {
    var copy = list.slice();
    for (var i = 0; i < copy.length; i++) {
      if (cellEls[copy[i]]) cellEls[copy[i]].classList.add('pressed');
    }
    setTimeout(function () {
      for (var j = 0; j < copy.length; j++) {
        if (cellEls[copy[j]]) cellEls[copy[j]].classList.remove('pressed');
      }
    }, 150);
  }

  function isChordable(cell) {
    if (!cell || game.status !== 'playing') return false;
    return !!game.revealed[cell.idx] && game.adj[cell.idx] > 0;
  }

  function chordPreviewOn(cell) {
    chordPreviewOff();
    game.forEachNeighbor(cell.idx, function (j) {
      if (!game.revealed[j] && game.mark[j] !== 1 && cellEls[j]) {
        cellEls[j].classList.add('pressed');
        previewCells.push(j);
      }
    });
  }

  function chordPreviewOff() {
    for (var i = 0; i < previewCells.length; i++) {
      if (cellEls[previewCells[i]]) cellEls[previewCells[i]].classList.remove('pressed');
    }
    previewCells = [];
  }

  function setPressVisual(cell, on) {
    if (!cell) return;
    var el = cellEls[cell.idx];
    if (!el) return;
    if (on && game.revealed[cell.idx]) return;
    el.classList.toggle('pressed', !!on);
  }

  function cellFrom(el) {
    if (!el || typeof el.closest !== 'function') return null;
    var cell = el.closest('.cell');
    if (!cell || cell.dataset.idx === undefined) return null;
    var idx = Number(cell.dataset.idx);
    if (isNaN(idx)) return null;
    return { idx: idx, r: Math.floor(idx / game.cols), c: idx % game.cols };
  }

  function armChord(cell) {
    chordCell = cell;
    pressCell = null;
    chordPreviewOn(cell);
    setFace('surprised');
  }

  function finishChord() {
    var cc = chordCell;
    chordCell = null;
    chordPreviewOff();
    setFace('normal');
    if (cc) doChord(cc.r, cc.c);
  }

  /* ---------- 鼠标 ---------- */
  function onMouseDown(e) {
    if (!interactive()) return;
    var cell = cellFrom(e.target);
    if (!cell) return;
    if (e.button === 1) {
      e.preventDefault();
      doChord(cell.r, cell.c);
      return;
    }
    if (e.button === 2) {
      e.preventDefault();
      rightDown = true;
      if (leftDown && isChordable(cell)) armChord(cell);
      else handleMark(cell.r, cell.c);
      return;
    }
    if (e.button === 0) {
      leftDown = true;
      if (rightDown && isChordable(cell)) {
        armChord(cell);
        return;
      }
      if (!game.revealed[cell.idx]) {
        pressCell = cell;
        setPressVisual(cell, true);
      }
      setFace('surprised');
    }
  }

  function onMouseUp(e) {
    if (e.button === 2) {
      rightDown = false;
      if (chordCell) finishChord();
      return;
    }
    if (e.button !== 0) return;
    leftDown = false;
    if (chordCell) {
      finishChord();
      return;
    }
    var cell = pressCell;
    pressCell = null;
    setFace('normal');
    if (!cell) return;
    setPressVisual(cell, false);
    var over = cellFrom(e.target);
    if (over && over.idx === cell.idx) doReveal(cell.r, cell.c);
  }

  function onTouchStart(e) {
    if (!interactive() || e.touches.length !== 1) return;
    var cell = cellFrom(e.target);
    if (!cell) return;
    var t = e.touches[0];
    touchState = { cell: cell, x: t.clientX, y: t.clientY, long: false, timer: null };
    setFace('surprised');
    if (!game.revealed[cell.idx]) setPressVisual(cell, true);
    touchState.timer = setTimeout(function () {
      if (!touchState || touchState.long) return;
      touchState.long = true;
      setPressVisual(touchState.cell, false);
      handleMark(touchState.cell.r, touchState.cell.c);
      if (navigator.vibrate) {
        try { navigator.vibrate(15); } catch (err) { /* 忽略 */ }
      }
    }, 350);
  }

  function onTouchMove(e) {
    if (!touchState) return;
    var t = e.touches[0];
    if (Math.abs(t.clientX - touchState.x) > 10 || Math.abs(t.clientY - touchState.y) > 10) {
      clearTimeout(touchState.timer);
      setPressVisual(touchState.cell, false);
      setFace('normal');
      touchState = null;
    }
  }

  function onTouchEnd(e) {
    if (!touchState) return;
    clearTimeout(touchState.timer);
    var ts = touchState;
    touchState = null;
    setPressVisual(ts.cell, false);
    setFace('normal');
    e.preventDefault();
    if (ts.long) return;
    var now = Date.now();
    var idx = ts.cell.idx;
    if (game.revealed[idx] && game.adj[idx] > 0) {
      if (lastTap.idx === idx && now - lastTap.t < 320) {
        lastTap = { idx: -1, t: 0 };
        doChord(ts.cell.r, ts.cell.c);
      } else {
        lastTap = { idx: idx, t: now };
      }
    } else {
      lastTap = { idx: -1, t: 0 };
      doReveal(ts.cell.r, ts.cell.c);
    }
  }

  function onTouchCancel() {
    if (touchState) {
      clearTimeout(touchState.timer);
      setPressVisual(touchState.cell, false);
    }
    touchState = null;
    setFace('normal');
  }

  function initPointer() {
    els.field.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    els.field.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    els.field.addEventListener('dblclick', function (e) {
      var cell = cellFrom(e.target);
      if (cell && isChordable(cell)) doChord(cell.r, cell.c);
    });
    els.field.addEventListener('touchstart', onTouchStart, { passive: true });
    els.field.addEventListener('touchmove', onTouchMove, { passive: true });
    els.field.addEventListener('touchend', onTouchEnd, { passive: false });
    els.field.addEventListener('touchcancel', onTouchCancel);
  }

  /* ---------- 菜单 ---------- */
  var MENUS = {
    game: [
      { id: 'new', label: '开局(N)' },
      { sep: true },
      { id: 'beginner', label: '初级(B)', check: 'level:beginner' },
      { id: 'intermediate', label: '中级(I)', check: 'level:intermediate' },
      { id: 'expert', label: '高级(E)', check: 'level:expert' },
      { id: 'custom', label: '自定义(C)…', check: 'level:custom' },
      { sep: true },
      { id: 'marks', label: '标记(?)', check: 'questionMarks' },
      { id: 'colors', label: '颜色(C)', check: 'colorNumbers' },
      { id: 'sound', label: '声音(S)', check: 'soundOn' },
      { sep: true },
      { id: 'scores', label: '扫雷英雄榜(T)…' },
      { sep: true },
      { id: 'exit', label: '退出(X)' }
    ],
    help: [
      { id: 'about', label: '关于扫雷(A)…' }
    ]
  };

  var openMenu = null;

  function isChecked(spec) {
    if (spec === 'questionMarks') return questionMarks;
    if (spec === 'colorNumbers') return colorNumbers;
    if (spec === 'soundOn') return soundOn;
    if (spec.indexOf('level:') === 0) return cfg.level === spec.slice(6);
    return false;
  }

  function setOpenTitle(name) {
    var titles = els.menuBar.querySelectorAll('.menu-title');
    for (var i = 0; i < titles.length; i++) {
      titles[i].classList.toggle('open', titles[i].dataset.menu === name);
    }
  }

  function openMenuAt(name) {
    var items = MENUS[name];
    if (!items) return;
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.sep) {
        html += '<div class="menu-sep"></div>';
        continue;
      }
      var checked = it.check ? isChecked(it.check) : false;
      html += '<div class="menu-entry" data-action="' + it.id + '">' +
        '<span class="menu-check">' + (checked ? '✓' : '') + '</span>' +
        '<span class="menu-label">' + it.label + '</span></div>';
    }
    els.menuDrop.innerHTML = html;
    var title = els.menuBar.querySelector('.menu-title[data-menu="' + name + '"]');
    els.menuDrop.style.left = title.offsetLeft + 'px';
    els.menuDrop.style.top = (title.offsetTop + title.offsetHeight) + 'px';
    els.menuDrop.classList.add('open');
    setOpenTitle(name);
    openMenu = name;
  }

  function closeMenu() {
    openMenu = null;
    els.menuDrop.classList.remove('open');
    setOpenTitle(null);
  }

  function doMenuAction(action) {
    switch (action) {
      case 'new': newGame(); break;
      case 'beginner': setLevel('beginner'); break;
      case 'intermediate': setLevel('intermediate'); break;
      case 'expert': setLevel('expert'); break;
      case 'custom': openCustomDialog(); break;
      case 'marks': questionMarks = !questionMarks; break;
      case 'colors': colorNumbers = !colorNumbers; renderAll(); break;
      case 'sound': soundOn = !soundOn; break;
      case 'scores': openScoresDialog(); break;
      case 'about': openAboutDialog(); break;
      default: break;
    }
  }

  function setLevel(key) {
    var L = LEVELS[key];
    cfg = { rows: L.rows, cols: L.cols, mines: L.mines, level: key };
    newGame();
  }

  function initMenus() {
    els.menuBar.addEventListener('click', function (e) {
      var title = e.target.closest ? e.target.closest('.menu-title') : null;
      if (title) {
        var name = title.dataset.menu;
        if (openMenu === name) closeMenu();
        else openMenuAt(name);
        return;
      }
      var entry = e.target.closest ? e.target.closest('.menu-entry') : null;
      if (entry) {
        closeMenu();
        doMenuAction(entry.dataset.action);
      }
    });
    els.menuBar.addEventListener('mouseover', function (e) {
      if (!openMenu) return;
      var title = e.target.closest ? e.target.closest('.menu-title') : null;
      if (title && title.dataset.menu !== openMenu) openMenuAt(title.dataset.menu);
    });
    document.addEventListener('click', function (e) {
      if (openMenu && !(e.target.closest && e.target.closest('#menu-bar'))) closeMenu();
    });
  }

  /* ---------- 对话框 ---------- */
  function showDialog(innerHtml, onReady) {
    els.dialogLayer.innerHTML = '<div class="dlg">' + innerHtml + '</div>';
    els.dialogLayer.classList.add('open');
    var title = els.dialogLayer.querySelector('.dlg-title');
    if (title) {
      var x = document.createElement('button');
      x.className = 'dlg-x';
      x.type = 'button';
      x.setAttribute('aria-label', '关闭');
      x.innerHTML = '✕';
      x.addEventListener('click', closeDialog);
      title.appendChild(x);
    }
    if (onReady) onReady(els.dialogLayer.querySelector('.dlg'));
  }

  function closeDialog() {
    els.dialogLayer.classList.remove('open');
    els.dialogLayer.innerHTML = '';
  }

  function openCustomDialog() {
    var d = lastCustom || cfg;
    var html =
      '<div class="dlg-title">自定义雷区</div>' +
      '<div class="dlg-body">' +
        '<div class="dlg-row"><label for="d-rows">高度：</label><input id="d-rows" type="number" min="9" max="24" value="' + d.rows + '"></div>' +
        '<div class="dlg-row"><label for="d-cols">宽度：</label><input id="d-cols" type="number" min="9" max="30" value="' + d.cols + '"></div>' +
        '<div class="dlg-row"><label for="d-mines">雷数：</label><input id="d-mines" type="number" min="10" value="' + d.mines + '"></div>' +
        '<div class="dlg-hint">高度 9–24，宽度 9–30，雷数 10–（格子数−9）</div>' +
      '</div>' +
      '<div class="dlg-buttons"><button class="win-btn" data-dlg="ok">确定</button><button class="win-btn" data-dlg="cancel">取消</button></div>';
    showDialog(html, function (dlg) {
      dlg.querySelector('[data-dlg="cancel"]').addEventListener('click', closeDialog);
      dlg.querySelector('[data-dlg="ok"]').addEventListener('click', function () {
        var nc = normalizeCustom(
          dlg.querySelector('#d-rows').value,
          dlg.querySelector('#d-cols').value,
          dlg.querySelector('#d-mines').value
        );
        lastCustom = nc;
        closeDialog();
        cfg = { rows: nc.rows, cols: nc.cols, mines: nc.mines, level: 'custom' };
        newGame();
      });
    });
  }

  function openScoresDialog() {
    var scores = loadScores();
    function row(key, label) {
      var t = scores[key];
      return '<div class="score-row"><span>' + label + '</span><span class="score-time">' +
        (t ? t + ' 秒' : '——') + '</span></div>';
    }
    var html =
      '<div class="dlg-title">扫雷英雄榜</div>' +
      '<div class="dlg-body">' +
        row('beginner', '初级') +
        row('intermediate', '中级') +
        row('expert', '高级') +
        '<div class="dlg-hint">仅记录标准难度的最快完成时间。</div>' +
      '</div>' +
      '<div class="dlg-buttons"><button class="win-btn" data-dlg="clear">清除记录</button><button class="win-btn" data-dlg="ok">确定</button></div>';
    showDialog(html, function (dlg) {
      dlg.querySelector('[data-dlg="ok"]').addEventListener('click', closeDialog);
      dlg.querySelector('[data-dlg="clear"]').addEventListener('click', function () {
        saveScores({});
        openScoresDialog();
      });
    });
  }

  function openAboutDialog() {
    var html =
      '<div class="dlg-title">关于扫雷</div>' +
      '<div class="dlg-body">' +
        '<div class="about-icon">' + ICON_MINE + '</div>' +
        '<div class="about-title">扫雷</div>' +
        '<div class="about-sub">版本 1.0 · 经典排雷小游戏</div>' +
      '</div>' +
      '<div class="dlg-buttons"><button class="win-btn" data-dlg="ok">确定</button></div>';
    showDialog(html, function (dlg) {
      dlg.querySelector('[data-dlg="ok"]').addEventListener('click', closeDialog);
    });
  }

  /* ---------- 音效 ---------- */
  var audioCtx = null;

  function playBoom() {
    if (!soundOn) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      var ctx = audioCtx;
      var now = ctx.currentTime;
      var sr = ctx.sampleRate;
      var dur = 0.7;
      var buffer = ctx.createBuffer(1, Math.floor(sr * dur), sr);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < data.length; i++) {
        var t = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3);
      }
      var noise = ctx.createBufferSource();
      noise.buffer = buffer;
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1500, now);
      lp.frequency.exponentialRampToValueAtTime(90, now + 0.55);
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0.6, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);

      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.5);
      var og = ctx.createGain();
      og.gain.setValueAtTime(0.85, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.65);
    } catch (err) { /* 无音频环境时静默 */ }
  }

  /* ---------- 彩蛋特效 ---------- */
  var FX_TEXT = String.fromCharCode(0x624e, 0x5564);

  var BEER_SVG =
    '<svg viewBox="0 0 120 130" aria-hidden="true">' +
      '<g transform="rotate(-6 60 70)">' +
        '<path d="M25 38 L95 38 L88 112 L32 112 Z" fill="#f5b83d" stroke="#4a2c00" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M25 38 L95 38 L93.4 56 L26.6 56 Z" fill="#fff8e7" stroke="#4a2c00" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M25 38 Q20 18 40 18 Q44 6 60 8 Q76 4 80 18 Q100 18 95 38 Z" fill="#ffffff" stroke="#4a2c00" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M95 52 Q114 52 114 72 Q114 92 93 92" fill="none" stroke="#4a2c00" stroke-width="9" stroke-linecap="round"/>' +
        '<circle cx="48" cy="76" r="4" fill="#fff" opacity="0.5"/>' +
        '<circle cx="70" cy="92" r="3" fill="#fff" opacity="0.5"/>' +
        '<circle cx="60" cy="64" r="2.5" fill="#fff" opacity="0.5"/>' +
      '</g>' +
    '</svg>';

  function showFx() {
    els.fxLayer.innerHTML = '<div class="fx-inner">' +
      '<div class="fx-mug">' + BEER_SVG + '</div>' +
      '<div class="fx-msg">' + FX_TEXT + '</div>' +
      '</div>';
    els.fxLayer.classList.add('open');
    fxOpen = true;
    els.desktop.classList.add('shake');
    playBoom();
  }

  function dismissFx() {
    if (!fxOpen) return;
    fxOpen = false;
    els.fxLayer.classList.remove('open');
    els.fxLayer.innerHTML = '';
    els.desktop.classList.remove('shake');
  }

  /* ---------- 键盘 ---------- */
  function onKey(e) {
    if (e.key === 'F2') {
      e.preventDefault();
      newGame();
    } else if (e.key === 'Escape') {
      if (fxOpen) dismissFx();
      closeMenu();
      closeDialog();
    }
  }

  /* ---------- 启动 ---------- */
  function boot() {
    els.titleIcon.innerHTML = ICON_MINE;
    els.smiley.addEventListener('click', function () { newGame(); });
    els.fxLayer.addEventListener('click', dismissFx);
    els.fxLayer.addEventListener('touchstart', function (e) {
      e.preventDefault();
      dismissFx();
    }, { passive: false });
    initMenus();
    initPointer();
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', fitScale);
    newGame();
  }

  boot();
})();
