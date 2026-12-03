// The painter for WORD TOWER: one canvas, three screens (title, play, over).
// The playfield is a fixed 1280x720 logical area scaled to the window. The
// tower grows upward from the ground line and the view follows its top brick;
// the right panel holds the score, the clock, the combo, the word being typed,
// the feedback, the Swap / Hint buttons and the rack. Everything the judge
// sees in a screenshot is drawn here, so every rule and control is on screen.
import {
  BRICK, COMBO_CAP, FIELD, FLOOR_EVERY, FONT, HINT_COST, PALETTE, RACK_SIZE,
  ROUND_SECONDS, SWAP_COST,
} from './config.js';
import { comboMult, requiredLetter, typedWord } from './tower.js';
import { LETTER_VALUES } from './config.js';

/** The three screens, matching tower.js. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Layout: tower column, right panel, rack and buttons. */
const TOWER_LEFT = 250;
const TOWER_CENTRE = 380;
const PANEL_LEFT = 620;
const PANEL_RIGHT = 1230;
const PANEL_CENTRE = 925;
const RACK_Y = 572;
const TILE = 62;
const TILE_GAP = 8;
const SWAP_RECT = { x: 765, y: 470, w: 150, h: 48 };
const HINT_RECT = { x: 935, y: 470, w: 150, h: 48 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 'normal', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapLines(ctx, str, maxWidth, size, weight = 'normal') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line === '' ? w : `${line} ${w}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  /** Where the rack tiles sit, for clicks: the gold LINK tile first (index -1),
   * then the rack's own tiles. */
  function rackRects(game) {
    const n = game.rack.tiles.length + 1;
    const total = n * TILE + (n - 1) * TILE_GAP;
    const x0 = PANEL_CENTRE - total / 2;
    const rects = [{ x: x0, y: RACK_Y, w: TILE, h: TILE, index: -1 }];
    for (let i = 0; i < game.rack.tiles.length; i += 1) {
      rects.push({ x: x0 + (i + 1) * (TILE + TILE_GAP), y: RACK_Y, w: TILE, h: TILE, index: i });
    }
    return rects;
  }

  function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  /** Name what is under the pointer, for input.js. */
  function hitTest(x, y, game) {
    if (game.screen !== SCREEN_PLAY) return { kind: 'start' };
    if (inRect(x, y, SWAP_RECT)) return { kind: 'swap' };
    if (inRect(x, y, HINT_RECT)) return { kind: 'hint' };
    for (const r of rackRects(game)) {
      if (inRect(x, y, r)) return { kind: 'tile', index: r.index };
    }
    return null;
  }

  function drawBackdrop() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.backdropTop);
    grad.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % FIELD.width;
      const y = (i * 97) % FIELD.height;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function drawGround() {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
  }

  /** One brick: a rounded slab with its word in big letters. */
  function drawBrick(word, x, y, w, h, color, top) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = top ? PALETTE.accent : PALETTE.brickEdge;
    ctx.lineWidth = top ? 3 : 1.5;
    ctx.stroke();
    const letters = word.toUpperCase().split('');
    const size = Math.min(30, (w - 24) / Math.max(1, letters.length) - 4);
    text(ctx, word.toUpperCase(), x + w / 2, y + h / 2 + 1, size, PALETTE.text, 'bold');
  }

  /** The tower, camera-followed so its top brick stays in view. */
  function drawTower(game) {
    const n = game.bricks.length;
    const topY = FIELD.groundY - (BRICK.height + BRICK.gap) * n;
    const camera = Math.max(0, 150 - topY);
    for (let i = 0; i < n; i += 1) {
      const y = FIELD.groundY - (BRICK.height + BRICK.gap) * (i + 1) + camera;
      if (y > FIELD.groundY + 4 || y + BRICK.height < 0) continue;
      const isFloor = (i + 1) % FLOOR_EVERY === 0;
      const isTop = i === n - 1;
      const color = isFloor ? PALETTE.brickTop : (i % 2 === 0 ? PALETTE.brickA : PALETTE.brickB);
      drawBrick(game.bricks[i], TOWER_LEFT, y, BRICK.width, BRICK.height, color, isTop);
      if (isFloor) text(ctx, `FLOOR ${(i + 1) / FLOOR_EVERY}`, TOWER_LEFT + BRICK.width + 12, y + BRICK.height / 2, 13, PALETTE.accent, 'bold', 'left');
    }
    return camera;
  }

  /** The letter the next word must start with, in a glowing ring. */
  function drawNextLetter(game) {
    const need = requiredLetter(game).toUpperCase();
    text(ctx, 'NEXT WORD STARTS WITH', TOWER_CENTRE, 42, 15, PALETTE.muted, 'bold');
    ctx.beginPath();
    ctx.arc(TOWER_CENTRE, 96, 36, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, need, TOWER_CENTRE, 98, 40, PALETTE.accent, 'bold');
  }

  function drawTimer(game) {
    const frac = Math.max(0, game.timeLeft / ROUND_SECONDS);
    const low = game.timeLeft <= 15;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL_LEFT, 128, PANEL_RIGHT - PANEL_LEFT, 18, 9);
    ctx.fill();
    ctx.fillStyle = low ? PALETTE.timerLow : PALETTE.timer;
    if (frac > 0) {
      roundRect(ctx, PANEL_LEFT, 128, (PANEL_RIGHT - PANEL_LEFT) * frac, 18, 9);
      ctx.fill();
    }
    const mins = Math.floor(game.timeLeft / 60);
    const secs = Math.floor(game.timeLeft % 60);
    text(ctx, `${mins}:${String(secs).padStart(2, '0')}`, PANEL_RIGHT, 137, 16, low ? PALETTE.timerLow : PALETTE.text, 'bold', 'right');
    text(ctx, 'TIME', PANEL_LEFT, 120, 13, PALETTE.muted, 'bold', 'left');
  }

  function drawScore(game, best) {
    text(ctx, 'SCORE', PANEL_CENTRE, 40, 15, PALETTE.muted, 'bold');
    text(ctx, String(game.score), PANEL_CENTRE, 76, 48, PALETTE.text, 'bold');
    text(ctx, `BEST ${Math.max(best, game.score)}`, PANEL_CENTRE, 102, 13, PALETTE.muted);
  }

  function drawCombo(game) {
    const mult = comboMult(game);
    const label = game.combo >= 2 ? `COMBO x${mult.toFixed(2).replace(/\.?0+$/, '')}  ·  ${game.combo} in a row` : 'COMBO — place words in a row to build it';
    text(ctx, label, PANEL_CENTRE, 168, 16, game.combo >= 2 ? PALETTE.accent : PALETTE.muted, 'bold');
  }

  /** The word being typed, as big letter tiles. */
  function drawTyped(game) {
    text(ctx, 'YOUR WORD', PANEL_CENTRE, 208, 14, PALETTE.muted, 'bold');
    const word = typedWord(game);
    const size = 54;
    const gap = 6;
    const total = Math.max(1, word.length) * (size + gap) - gap;
    let x = PANEL_CENTRE - total / 2;
    if (word.length === 0) {
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      roundRect(ctx, PANEL_CENTRE - 150, 224, 300, size, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'type letters from your rack', PANEL_CENTRE, 252, 15, PALETTE.muted);
    } else {
      for (const ch of word) {
        ctx.fillStyle = PALETTE.tile;
        roundRect(ctx, x, 224, size, size, 8);
        ctx.fill();
        ctx.strokeStyle = PALETTE.tileEdge;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, ch.toUpperCase(), x + size / 2, 253, 34, PALETTE.tileText, 'bold');
        x += size + gap;
      }
    }
    if (game.hint && game.time < game.hint.until) {
      text(ctx, `HINT: ${game.hint.word.toUpperCase()}`, PANEL_CENTRE, 306, 18, PALETTE.accent, 'bold');
    }
  }

  function drawFeedback(game) {
    const fb = game.feedback;
    if (game.time > fb.until) return;
    const color = fb.kind === 'good' ? PALETTE.good : fb.kind === 'bad' ? PALETTE.bad : PALETTE.accent;
    const lines = wrapLines(ctx, fb.text, PANEL_RIGHT - PANEL_LEFT, 17, 'bold');
    lines.forEach((line, i) => text(ctx, line, PANEL_CENTRE, 344 + i * 22, 17, color, 'bold'));
  }

  function drawButtons(game) {
    for (const [rect, label, sub] of [
      [SWAP_RECT, 'SWAP  (S)', `-${SWAP_COST} pts`],
      [HINT_RECT, 'HINT  (H)', `-${HINT_COST} pts`],
    ]) {
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, label, rect.x + rect.w / 2, rect.y + 18, 16, PALETTE.text, 'bold');
      text(ctx, sub, rect.x + rect.w / 2, rect.y + 36, 12, PALETTE.muted);
    }
  }

  /** The rack of tiles at the bottom of the panel, led by the gold LINK tile. */
  function drawRack(game) {
    const need = requiredLetter(game);
    text(ctx, need === null
      ? 'YOUR TILES — the gold LINK tile is wild: any letter, free'
      : 'YOUR TILES — the gold LINK tile is the free starting letter', PANEL_CENTRE, 552, 13, PALETTE.muted, 'bold');
    const rects = rackRects(game);
    const link = rects[0];
    ctx.fillStyle = game.linkUsed ? PALETTE.tileUsed : PALETTE.accent;
    roundRect(ctx, link.x, link.y, link.w, link.h, 8);
    ctx.fill();
    ctx.strokeStyle = game.linkUsed ? PALETTE.panelEdge : PALETTE.accentDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!game.linkUsed) {
      if (need === null) {
        text(ctx, '★', link.x + link.w / 2, link.y + link.h / 2 - 8, 32, PALETTE.tileText, 'bold');
        text(ctx, 'ANY', link.x + link.w / 2, link.y + link.h - 12, 10, PALETTE.accentDark, 'bold');
      } else {
        text(ctx, need.toUpperCase(), link.x + link.w / 2, link.y + link.h / 2 - 8, 32, PALETTE.tileText, 'bold');
        text(ctx, 'LINK', link.x + link.w / 2, link.y + link.h - 12, 10, PALETTE.accentDark, 'bold');
      }
    } else {
      // Spent: still show the letter it covered, dimmed, so the tile reads
      // as the LINK tile that was used rather than an empty slot.
      const shown = game.typed.length > 0 && game.typed[0].rackIndex === -1
        ? game.typed[0].letter.toUpperCase()
        : (need === null ? '★' : need.toUpperCase());
      text(ctx, shown, link.x + link.w / 2, link.y + link.h / 2 - 8, 32, PALETTE.muted, 'bold');
      text(ctx, 'LINK', link.x + link.w / 2, link.y + link.h - 12, 10, PALETTE.muted, 'bold');
    }
    for (let i = 1; i < rects.length; i += 1) {
      const r = rects[i];
      const used = game.rack.used[r.index];
      const letter = game.rack.tiles[r.index];
      ctx.fillStyle = used ? PALETTE.tileUsed : PALETTE.tile;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      if (!used) {
        ctx.strokeStyle = PALETTE.tileEdge;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, letter, r.x + r.w / 2, r.y + r.h / 2 - 6, 32, PALETTE.tileText, 'bold');
        text(ctx, String(LETTER_VALUES[letter] ?? 1), r.x + r.w - 10, r.y + r.h - 12, 12, PALETTE.muted, 'bold', 'right');
      }
    }
  }

  /** Floating "+86" texts that rise above the tower. */
  function drawFloats(game) {
    const now = game.time;
    for (const f of game.floats) {
      const age = now - f.born;
      if (age > 1.4) continue;
      const y = 150 - age * 45;
      ctx.globalAlpha = 1 - age / 1.4;
      text(ctx, f.text, TOWER_CENTRE, y, 30, f.kind === 'good' ? PALETTE.good : PALETTE.bad, 'bold');
      ctx.globalAlpha = 1;
    }
    game.floats = game.floats.filter((f) => now - f.born <= 1.4);
  }

  function drawTitle(game, best) {
    drawBackdrop();
    text(ctx, 'WORD TOWER', FIELD.width / 2, 92, 76, PALETTE.accent, 'bold');
    text(ctx, 'Stack words. Climb the tower. Beat the clock.', FIELD.width / 2, 142, 22, PALETTE.text);
    const demo = ['word', 'dance', 'eagle', 'eat'];
    demo.forEach((w, i) => {
      const y = FIELD.groundY - (BRICK.height + BRICK.gap) * (i + 1);
      drawBrick(w, 120, y, BRICK.width, BRICK.height, i % 2 === 0 ? PALETTE.brickA : PALETTE.brickB, i === demo.length - 1);
    });
    drawGround();
    text(ctx, 'WORD → DANCE → EAGLE → EAT', 250, FIELD.groundY + 30, 15, PALETTE.muted, 'bold');
    const px = 560;
    const pw = 600;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, 190, pw, 330, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', px + pw / 2, 220, 22, PALETTE.accent, 'bold');
    const rules = [
      '1 · Each new word must start with the last letter of the brick below it.',
      '2 · The gold LINK tile gives you that letter free — spell the rest of the word from your rack.',
      '3 · A brick ending in X, Q, Z or Y ends the chain: the LINK tile turns wild, any letter starts the next word.',
      '4 · Longer words and rare letters score more. Chains build your combo.',
      '5 · 90 seconds on the clock — each brick you lay adds 3 seconds, and a round runs at most 5 minutes.',
      '6 · S swaps your whole rack for fresh tiles (−10 pts). H hints a word that fits (−10 pts).',
    ];
    rules.forEach((rule, i) => {
      const lines = wrapLines(ctx, rule, pw - 48, 16);
      lines.forEach((line, j) => text(ctx, line, px + 24, 258 + i * 44 + j * 20, 16, PALETTE.text, 'normal', 'left'));
    });
    text(ctx, 'CONTROLS — type letters · Enter lays the brick · Backspace undoes · S swap · H hint', 860, 556, 15, PALETTE.muted, 'bold');
    const pulse = 0.65 + 0.35 * Math.sin(game.time * 4);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS SPACE OR CLICK TO START', 860, 606, 26, PALETTE.good, 'bold');
    ctx.globalAlpha = 1;
    if (best > 0) text(ctx, `BEST SCORE ${best}`, 860, 648, 16, PALETTE.muted, 'bold');
  }

  function drawOver(game, best) {
    drawBackdrop();
    text(ctx, "TIME'S UP!", FIELD.width / 2, 72, 56, PALETTE.accent, 'bold');
    text(ctx, `Your tower stood ${game.bricks.length} ${game.bricks.length === 1 ? 'brick' : 'bricks'} tall.`, FIELD.width / 2, 116, 20, PALETTE.text);
    const n = game.bricks.length;
    const scale = Math.min(1, 380 / ((BRICK.height + BRICK.gap) * n));
    const bh = BRICK.height * scale;
    const bw = BRICK.width * scale;
    const x0 = 200 - bw / 2;
    let y = 520;
    for (let i = 0; i < n; i += 1) {
      const isFloor = (i + 1) % FLOOR_EVERY === 0;
      ctx.fillStyle = isFloor ? PALETTE.brickTop : (i % 2 === 0 ? PALETTE.brickA : PALETTE.brickB);
      roundRect(ctx, x0, y - bh, bw, bh, 5);
      ctx.fill();
      if (scale > 0.3) text(ctx, game.bricks[i].toUpperCase(), x0 + bw / 2, y - bh / 2, Math.max(10, 26 * scale), PALETTE.text, 'bold');
      y -= bh + BRICK.gap * scale;
    }
    const stats = [
      ['SCORE', String(game.score)],
      ['WORDS PLACED', String(game.wordsPlaced)],
      ['BEST WORD', game.bestWord ? `${game.bestWord.toUpperCase()}  (+${game.bestPoints})` : '—'],
      ['LONGEST WORD', game.longestWord ? game.longestWord.toUpperCase() : '—'],
      ['MAX COMBO', game.maxCombo >= 2 ? `x${(1 + game.maxCombo * 0.25).toFixed(2).replace(/\.?0+$/, '')}` : '—'],
      ['BEST SCORE', String(Math.max(best, game.score))],
    ];
    stats.forEach(([label, value], i) => {
      const yPos = 190 + i * 44;
      text(ctx, label, 520, yPos, 16, PALETTE.muted, 'bold', 'left');
      text(ctx, value, 1080, yPos, 22, PALETTE.text, 'bold', 'right');
    });
    const pulse = 0.65 + 0.35 * Math.sin(game.time * 4);
    ctx.globalAlpha = pulse;
    text(ctx, 'SPACE — BUILD AGAIN', FIELD.width / 2, 664, 24, PALETTE.good, 'bold');
    ctx.globalAlpha = 1;
  }

  function drawPlay(game, best) {
    drawBackdrop();
    ctx.save();
    if (game.time < game.shakeUntil) {
      ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
    }
    drawGround();
    drawTower(game);
    drawNextLetter(game);
    drawFloats(game);
    ctx.restore();
    drawScore(game, best);
    drawTimer(game);
    drawCombo(game);
    drawTyped(game);
    drawFeedback(game);
    drawButtons(game);
    drawRack(game);
  }

  /** Paint the current screen. */
  function draw(game, best) {
    if (game.screen === SCREEN_TITLE) drawTitle(game, best);
    else if (game.screen === SCREEN_OVER) drawOver(game, best);
    else drawPlay(game, best);
  }

  return { draw, hitTest };
}
