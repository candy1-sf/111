/* 扫雷核心逻辑。浏览器：window.MineGame；Node：module.exports。零依赖。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MineGame = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LEVELS = {
    beginner:     { rows: 9,  cols: 9,  mines: 10, label: '初级' },
    intermediate: { rows: 16, cols: 16, mines: 40, label: '中级' },
    expert:       { rows: 16, cols: 30, mines: 99, label: '高级' }
  };

  var LIMITS = { minRows: 9, maxRows: 24, minCols: 9, maxCols: 30, minMines: 10 };

  var MARK = { NONE: 0, FLAG: 1, QUESTION: 2 };
  var STATUS = { READY: 'ready', PLAYING: 'playing', WON: 'won', LOST: 'lost' };

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function maxMinesFor(rows, cols) {
    return Math.max(LIMITS.minMines, rows * cols - 9);
  }

  function normalizeCustom(rows, cols, mines) {
    var r = Math.round(Number(rows));
    var c = Math.round(Number(cols));
    var m = Math.round(Number(mines));
    if (!isFinite(r)) r = LIMITS.minRows;
    if (!isFinite(c)) c = LIMITS.minCols;
    if (!isFinite(m)) m = LIMITS.minMines;
    r = clamp(r, LIMITS.minRows, LIMITS.maxRows);
    c = clamp(c, LIMITS.minCols, LIMITS.maxCols);
    m = clamp(m, LIMITS.minMines, maxMinesFor(r, c));
    return { rows: r, cols: c, mines: m };
  }

  function Game(opts) {
    opts = opts || {};
    this.rows = opts.rows | 0;
    this.cols = opts.cols | 0;
    this.mineCount = opts.mines | 0;
    this.rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    this.firstClickMine = !!opts.firstClickMine;
    this.presetMines = opts.presetMines || null;

    var n = this.rows * this.cols;
    this.mines = new Uint8Array(n);
    this.adj = new Uint8Array(n);
    this.revealed = new Uint8Array(n);
    this.mark = new Uint8Array(n);

    this.status = STATUS.READY;
    this.minesPlaced = false;
    this.flagCount = 0;
    this.revealedCount = 0;
    this.explodedIndex = -1;
    this.started = false;

    if (this.presetMines) {
      for (var i = 0; i < this.presetMines.length; i++) this.mines[this.presetMines[i]] = 1;
      this.minesPlaced = true;
      this.computeAdj();
    }
  }

  Game.prototype.index = function (r, c) {
    return r * this.cols + c;
  };

  Game.prototype.forEachNeighbor = function (idx, fn) {
    var rows = this.rows;
    var cols = this.cols;
    var r = Math.floor(idx / cols);
    var c = idx % cols;
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var rr = r + dr;
        var cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
        fn(rr * cols + cc);
      }
    }
  };

  Game.prototype.computeAdj = function () {
    var self = this;
    var n = this.rows * this.cols;
    for (var i = 0; i < n; i++) {
      if (this.mines[i]) {
        this.adj[i] = 0;
        continue;
      }
      var count = 0;
      this.forEachNeighbor(i, function (j) {
        if (self.mines[j]) count++;
      });
      this.adj[i] = count;
    }
  };

  /* 首击后布雷：常规模式避开首击格周围 3x3；prank 模式把雷放在首击格上。 */
  Game.prototype.placeMines = function (firstIndex, asPrank) {
    var n = this.rows * this.cols;
    var forbidden = new Uint8Array(n);
    var forced = asPrank ? firstIndex : -1;
    if (!asPrank) {
      forbidden[firstIndex] = 1;
      if (n - 9 >= this.mineCount) {
        this.forEachNeighbor(firstIndex, function (j) {
          forbidden[j] = 1;
        });
      }
    }
    var candidates = [];
    for (var i = 0; i < n; i++) {
      if (!forbidden[i] && i !== forced) candidates.push(i);
    }
    var need = this.mineCount - (asPrank ? 1 : 0);
    if (need > candidates.length) need = candidates.length;
    for (var k = 0; k < need; k++) {
      var pick = k + Math.floor(this.rng() * (candidates.length - k));
      var tmp = candidates[k];
      candidates[k] = candidates[pick];
      candidates[pick] = tmp;
      this.mines[candidates[k]] = 1;
    }
    if (asPrank) this.mines[firstIndex] = 1;
    this.computeAdj();
    this.minesPlaced = true;
  };

  Game.prototype.remainingMines = function () {
    return this.mineCount - this.flagCount;
  };

  /* 右键循环：旗 →（可选）问号 → 空。 */
  Game.prototype.cycleMark = function (r, c, allowQuestion) {
    if (this.status === STATUS.WON || this.status === STATUS.LOST) return false;
    var idx = this.index(r, c);
    if (this.revealed[idx]) return false;
    var m = this.mark[idx];
    if (m === MARK.NONE) {
      this.mark[idx] = MARK.FLAG;
      this.flagCount++;
    } else if (m === MARK.FLAG) {
      this.flagCount--;
      this.mark[idx] = allowQuestion ? MARK.QUESTION : MARK.NONE;
    } else {
      this.mark[idx] = MARK.NONE;
    }
    return true;
  };

  Game.prototype.floodReveal = function (start) {
    var stack = [start];
    while (stack.length) {
      var idx = stack.pop();
      if (this.revealed[idx] || this.mines[idx]) continue;
      if (this.mark[idx] === MARK.FLAG) continue;
      this.mark[idx] = MARK.NONE;
      this.revealed[idx] = 1;
      this.revealedCount++;
      if (this.adj[idx] === 0) {
        var self = this;
        this.forEachNeighbor(idx, function (j) {
          if (!self.revealed[j] && !self.mines[j] && self.mark[j] !== MARK.FLAG) stack.push(j);
        });
      }
    }
  };

  Game.prototype.checkWin = function () {
    if (this.status === STATUS.PLAYING &&
        this.revealedCount === this.rows * this.cols - this.mineCount) {
      this.status = STATUS.WON;
      this.autoFlagMines();
    }
  };

  Game.prototype.autoFlagMines = function () {
    var n = this.rows * this.cols;
    for (var i = 0; i < n; i++) {
      if (this.mines[i] && this.mark[i] !== MARK.FLAG) {
        this.mark[i] = MARK.FLAG;
        this.flagCount++;
      }
    }
  };

  Game.prototype.reveal = function (r, c) {
    if (this.status === STATUS.WON || this.status === STATUS.LOST) return { changed: false };
    var idx = this.index(r, c);
    if (this.mark[idx] === MARK.FLAG || this.revealed[idx]) return { changed: false };
    if (!this.minesPlaced) this.placeMines(idx, this.firstClickMine);
    this.started = true;
    if (this.status === STATUS.READY) this.status = STATUS.PLAYING;
    if (this.mines[idx]) {
      this.explodedIndex = idx;
      this.status = STATUS.LOST;
      return { changed: true, exploded: true };
    }
    this.floodReveal(idx);
    this.checkWin();
    return { changed: true, exploded: false };
  };

  /* 和弦：已翻开的数字周围旗数等于数字时，翻开其余未插旗的邻居。 */
  Game.prototype.chord = function (r, c) {
    if (this.status !== STATUS.PLAYING) return { changed: false };
    var idx = this.index(r, c);
    if (!this.revealed[idx] || this.adj[idx] === 0) return { changed: false };
    var self = this;
    var flags = 0;
    var hidden = [];
    this.forEachNeighbor(idx, function (j) {
      if (self.mark[j] === MARK.FLAG) flags++;
      else if (!self.revealed[j]) hidden.push(j);
    });
    if (flags !== this.adj[idx]) return { changed: false, flash: hidden };
    for (var i = 0; i < hidden.length; i++) {
      if (this.mines[hidden[i]]) {
        this.explodedIndex = hidden[i];
        this.status = STATUS.LOST;
        return { changed: true, exploded: true };
      }
    }
    for (var k = 0; k < hidden.length; k++) this.floodReveal(hidden[k]);
    this.checkWin();
    return { changed: true, exploded: false };
  };

  return {
    Game: Game,
    LEVELS: LEVELS,
    LIMITS: LIMITS,
    MARK: MARK,
    STATUS: STATUS,
    maxMinesFor: maxMinesFor,
    normalizeCustom: normalizeCustom
  };
});
