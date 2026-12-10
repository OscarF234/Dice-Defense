const SUIT_COLOR = Object.freeze({ hearts: 0xe84b58, diamonds: 0xe84b58, clubs: 0x24283a, spades: 0x24283a });
const SUIT_GLYPH = Object.freeze({ hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663', spades: '\u2660' });

export function drawPokerChip(g, x, y, radius, color = 0xe4444e, rotation = 0) {
    g.fillStyle(0x100d16, .36).fillCircle(x + 2, y + 4, radius + 1);
    g.fillStyle(0x6e1728, .95).fillCircle(x, y, radius);
    g.fillStyle(color, 1).fillCircle(x, y, radius * .88);
    g.lineStyle(Math.max(2, radius * .11), 0xffe6b5, .95).strokeCircle(x, y, radius * .68);
    g.lineStyle(Math.max(1.5, radius * .055), 0x8f2031, .9).strokeCircle(x, y, radius * .52);
    g.fillStyle(0xffe9c4, .95).fillCircle(x, y, radius * .33);
    g.fillStyle(0xd63243, 1).fillCircle(x, y, radius * .23);
    for (let i = 0; i < 8; i++) {
        const a = rotation + i * Math.PI / 4, r = radius * .77;
        const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r;
        g.fillStyle(0xfff5da, .98).fillRoundedRect(sx - radius * .075, sy - radius * .12,
            radius * .15, radius * .24, radius * .06);
    }
}

export function drawSuit(g, suit, x, y, size, color = SUIT_COLOR[suit] ?? 0x292b39) {
    g.fillStyle(color, 1);
    if (suit === 'diamonds') {
        g.fillPoints([{ x, y: y - size }, { x: x + size * .72, y }, { x, y: y + size }, { x: x - size * .72, y }], true);
    } else if (suit === 'hearts') {
        g.fillCircle(x - size * .32, y - size * .18, size * .47);
        g.fillCircle(x + size * .32, y - size * .18, size * .47);
        g.fillTriangle(x - size * .74, y, x + size * .74, y, x, y + size);
    } else if (suit === 'clubs') {
        g.fillCircle(x, y - size * .36, size * .42);
        g.fillCircle(x - size * .37, y + size * .12, size * .42);
        g.fillCircle(x + size * .37, y + size * .12, size * .42);
        g.fillTriangle(x - size * .3, y + size * .15, x + size * .3, y + size * .15, x, y + size);
    } else {
        g.fillCircle(x - size * .3, y - size * .18, size * .43);
        g.fillCircle(x + size * .3, y - size * .18, size * .43);
        g.fillTriangle(x - size * .72, y, x + size * .72, y, x, y + size * .65);
        g.fillTriangle(x - size * .3, y + size * .48, x + size * .3, y + size * .48, x, y + size);
    }
}

export function drawPlayingCard(g, x, y, scale, rank = '7', suit = 'spades', face = false) {
    const w = 36 * scale, h = 49 * scale, color = SUIT_COLOR[suit] ?? SUIT_COLOR.spades;
    g.fillStyle(0x080a12, .4).fillRoundedRect(x - w / 2 + 2, y - h / 2 + 3, w, h, 4 * scale);
    g.fillStyle(0xfff8e9, .98).fillRoundedRect(x - w / 2, y - h / 2, w, h, 4 * scale);
    g.lineStyle(2 * scale, color, .98).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4 * scale);
    drawSuit(g, suit, x - w * .29, y - h * .31, 4.2 * scale, color);
    drawSuit(g, suit, x + w * .29, y + h * .31, 4.2 * scale, color);
    if (face) {
        // A crown silhouette makes this read as a face card at battlefield size.
        g.fillStyle(color, .95).fillPoints([
            { x: x - 10 * scale, y: y + 9 * scale }, { x: x - 8 * scale, y: y - 7 * scale },
            { x: x - 3 * scale, y: y - 1 * scale }, { x, y: y - 10 * scale },
            { x: x + 3 * scale, y: y - 1 * scale }, { x: x + 8 * scale, y: y - 7 * scale },
            { x: x + 10 * scale, y: y + 9 * scale }
        ], true);
        g.fillStyle(0xffd66e, .98).fillRoundedRect(x - 10 * scale, y + 10 * scale, 20 * scale, 3 * scale, 1.5 * scale);
        g.lineStyle(2.4 * scale, color, .98);
        if (rank === 'J') {
            g.lineBetween(x - 4 * scale, y - 8 * scale, x + 5 * scale, y - 8 * scale)
                .lineBetween(x + 1 * scale, y - 8 * scale, x + 1 * scale, y + 4 * scale)
                .lineBetween(x + 1 * scale, y + 4 * scale, x - 3 * scale, y + 6 * scale);
        } else if (rank === 'Q') {
            g.strokeCircle(x, y - 1 * scale, 5 * scale)
                .lineBetween(x + 3 * scale, y + 3 * scale, x + 7 * scale, y + 7 * scale);
        } else {
            g.lineBetween(x - 4 * scale, y - 8 * scale, x - 4 * scale, y + 7 * scale)
                .lineBetween(x - 4 * scale, y, x + 5 * scale, y - 8 * scale)
                .lineBetween(x - 1 * scale, y - 2 * scale, x + 6 * scale, y + 7 * scale);
        }
        drawSuit(g, suit, x, y + 1 * scale, 5.5 * scale, color);
    } else {
        const count = Math.max(2, Math.min(10, Number(rank) || 7));
        for (let i = 0; i < count; i++) {
            const col = i % 2, row = Math.floor(i / 2), rows = Math.ceil(count / 2);
            const px = x + (col ? 6 : -6) * scale;
            const py = y + (row - (rows - 1) / 2) * Math.min(6, 22 / rows) * scale;
            drawSuit(g, suit, px, py, 2.6 * scale, color);
        }
    }
}
