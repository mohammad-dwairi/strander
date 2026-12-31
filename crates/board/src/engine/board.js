(function() {
	var widthOfSign = (sign) => {
		if (/[iljtfr.,:;'|!()[\] ]/.test(sign)) return 4.3;
		if (/[mwMW@%]/.test(sign)) return 11.5;
		if (/[A-Z]/.test(sign)) return 9.1;
		return sign > "⺀" ? 13 : 7.5;
	};
	var exactWidth = (text) => {
		let width = 0;
		for (const sign of text) width += widthOfSign(sign);
		return width;
	};
	/**
	* About how wide a text is drawn. It is reckoned and not measured, so that a diagram gets the same layout wherever it is
	* made.
	*/
	var widthOf = (text) => Math.ceil(exactWidth(text));
	/** The lines of a text that are at most so wide, as it wraps between words. Each sign is looked at once, because a word can be long. */
	var linesIn = (text, most) => {
		const lines = [];
		for (const paragraph of text.split("\n")) {
			let line = "";
			let width = 0;
			const add = (part, wide) => {
				line += part;
				width += wide;
			};
			const end = () => {
				lines.push(line);
				line = "";
				width = 0;
			};
			const isTooWide = (more) => Math.ceil(width + more) > most;
			for (const word of paragraph.split(" ")) {
				const wide = exactWidth(word);
				const blank = widthOfSign(" ");
				if (line && isTooWide(blank + wide)) end();
				else if (line) add(" ", blank);
				if (!isTooWide(wide)) {
					add(word, wide);
					continue;
				}
				for (const sign of word) {
					if (line && isTooWide(widthOfSign(sign))) end();
					add(sign, widthOfSign(sign));
				}
			}
			end();
		}
		return lines;
	};
	/** The size of a text whose lines are at most so wide. */
	var wrapped = (text, most) => {
		const lines = linesIn(text, most);
		return {
			width: Math.max(...lines.map(widthOf)),
			height: lines.length * 19
		};
	};
	// src/components/diagram-text/sequence/measures.ts
	/** How far a message to oneself goes out, and down. */
	var LOOP$1 = {
		x: 34,
		y: 22
	};
	/** The width of the widest of some lines. */
	var widest = (lines) => Math.max(0, ...lines.map(widthOf));
	// src/components/diagram-text/sequence/columns.ts
	var headOf = ({ name, isActor }) => {
		const lines = linesIn(name, 160);
		return {
			lines,
			isActor,
			width: Math.max(96, widest(lines) + 32),
			height: lines.length * 19 + (isActor ? 46 : 18)
		};
	};
	var spansOf$1 = (steps, at) => steps.flatMap((step) => {
		if (step.is !== "message" && step.is !== "note") return [];
		const [from, to] = [at.get(step.from), at.get(step.to)];
		const width = widest(linesIn(step.text, 260));
		return [{
			step,
			from: Math.min(from, to),
			to: Math.max(from, to),
			width
		}];
	});
	/** The room between two neighbours, and beside the first and the last one. */
	var roomOf = (widths) => {
		const gaps = widths.slice(1).map((width, index) => (width + widths[index]) / 2 + 28);
		const room = {
			gaps,
			before: widths[0] / 2,
			after: widths.at(-1) / 2
		};
		/** Makes the room between two of them as wide as something there. */
		const need = (from, to, width) => {
			const missing = (width - gaps.slice(from, to).reduce((sum, gap) => sum + gap, 0)) / (to - from);
			if (missing > 0) for (let index = from; index < to; index++) gaps[index] += missing;
		};
		const beside = (index, side, width) => {
			if (side === "right" && index < gaps.length) need(index, index + 1, width);
			else if (side === "left" && index > 0) need(index - 1, index, width);
			else if (side === "right") room.after = Math.max(room.after, width);
			else room.before = Math.max(room.before, width);
		};
		return {
			room,
			need,
			beside
		};
	};
	/** Gives everybody who takes part a place, from left to right, with room for what is between them. */
	var columnsOf = (participants, steps, edge) => {
		const at = new Map([...participants.keys()].map((id, index) => [id, index]));
		const heads = [...participants.values()].map(headOf);
		const { room, need, beside } = roomOf(heads.map(({ width }) => width));
		for (const { step, from, to, width } of spansOf$1(steps, at).toSorted((a, b) => a.to - a.from - (b.to - b.from))) if (step.is === "message") {
			if (from === to) beside(from, "right", LOOP$1.x + width + 24);
			else need(from, to, width + 36);
		} else if (step.place !== "over") beside(from, step.place, width + 24 + 24);
		else if (from === to) {
			beside(from, "left", width / 2 + 12 + 16);
			beside(from, "right", width / 2 + 12 + 16);
		} else need(from, to, width);
		const xs = [edge + room.before];
		for (const gap of room.gaps) xs.push(xs.at(-1) + gap);
		return {
			participants: heads.map((head, index) => ({
				...head,
				x: xs[index]
			})),
			xOf: (id) => xs[at.get(id)],
			first: xs[0],
			right: xs.at(-1) + room.after
		};
	};
	// src/components/diagram-text/source.ts
	/** Why a text is no diagram, and the line of it that says so. */
	var DiagramError = class extends Error {
		line;
		reason;
		constructor(line, reason) {
			super(`Line ${line}: ${reason}`);
			this.line = line;
			this.reason = reason;
		}
	};
	var entities = {
		quot: "\"",
		amp: "&",
		lt: "<",
		gt: ">",
		nbsp: " "
	};
	/** The words of a label, without its quotes and with the signs that Mermaid writes as codes. */
	var wordsOf = (label) => {
		return label.trim().replace(/^"([^]*)"$/, "$1").replace(/^`([^]*)`$/, "$1").replace(/<br\s*\/?>|\\n/gi, "\n").replace(/[#&](\w{1,8});/g, (code, name) => {
			const number = /^\d+$/.test(name) ? Number(name) : void 0;
			if (number !== void 0) return number >= 32 && number < 55296 && !(number >= 127 && number < 160) ? String.fromCodePoint(number) : code;
			return entities[name] ?? code;
		}).replace(/[^\P{Cc}\n]/gu, " ").trim();
	};
	var MOST_LINE = 2e3;
	/** The text within a block of code, when the whole text is one, and else the text itself. */
	var withoutFence = (text) => /^\s*(`{3,}|~{3,})\s*(?:mermaid)?\s*\n([^]*?)\n?\1\s*$/.exec(text)?.[2] ?? text;
	/** The lines that say something, without comments and settings. Several blanks say no more than one, and some patterns take long over many. */
	var linesOf$1 = (text) => {
		const lines = text.split("\n").map((line, index) => ({
			number: index + 1,
			text: line.trim().replace(/\s+/g, " ")
		}));
		const first = lines.findIndex(({ text }) => text);
		const end = lines[first]?.text === "---" ? lines.findIndex(({ text }, index) => index > first && text === "---") : -1;
		return lines.slice(end + 1).filter(({ text }) => text && !text.startsWith("%%"));
	};
	/** The lines of a whole diagram. A text that is too long for one throws a `DiagramError`. */
	var sourceLines = (text) => {
		if (text.length > 1e5) throw new DiagramError(1, "this text is too long for one diagram.");
		const lines = linesOf$1(withoutFence(text.replace(/\r\n?/g, "\n")));
		const long = lines.find(({ text }) => text.length > MOST_LINE);
		if (long) throw new DiagramError(long.number, "this line is too long.");
		return lines;
	};
	var headerOf = (text) => linesOf$1(withoutFence(text.slice(0, 5e3)))[0]?.text ?? "";
	/** Whether a text begins as a sequence diagram, which is drawn whole in a card. */
	var isSequence = (text) => headerOf(text) === "sequenceDiagram";
	/** How each diagram begins that is made of shapes and of lines between them. */
	var graphs = {
		flowchart: /^(flowchart|graph)(-elk)?(\s|;|$)/,
		classes: /^classDiagram(-v2)?$/,
		entities: /^erDiagram$/,
		states: /^stateDiagram(-v2)?$/
	};
	// src/components/diagram-text/sequence/read-sequence.ts
	/** The most messages and other steps that are drawn. */
	var MOST_STEPS = 500;
	var MOST_PARTICIPANTS = 50;
	var arrows = {
		"->>": {
			isDashed: false,
			head: "arrow"
		},
		"-->>": {
			isDashed: true,
			head: "arrow"
		},
		"->": {
			isDashed: false,
			head: "none"
		},
		"-->": {
			isDashed: true,
			head: "none"
		},
		"-)": {
			isDashed: false,
			head: "open"
		},
		"--)": {
			isDashed: true,
			head: "open"
		},
		"-x": {
			isDashed: false,
			head: "cross"
		},
		"--x": {
			isDashed: true,
			head: "cross"
		}
	};
	var message = /^([^:]+?)\s*(<<)?(--?>>|--?>|--?\)|--?x)\s*([+-])?\s*([^:]+?)\s*(?::\s*(.*))?$/;
	var read = (text) => {
		const [header, ...lines] = sourceLines(text);
		if (header?.text !== "sequenceDiagram") throw new DiagramError(1, "a sequence begins with “sequenceDiagram”.");
		const participants = /* @__PURE__ */ new Map();
		const steps = [];
		/** What each `end` closes: a frame, or a box around participants, which is not drawn. */
		const open = [];
		let isNumbered = false;
		let count = 0;
		const who = (id, line) => {
			const name = id.trim();
			if (!participants.has(name)) {
				if (participants.size >= MOST_PARTICIPANTS) throw new DiagramError(line, `there are more than ${MOST_PARTICIPANTS} participants.`);
				participants.set(name, {
					name,
					isActor: false
				});
			}
			return name;
		};
		const readIgnored = ({ text }) => /^(title|acc\w+|links?|properties|destroy)\b/.test(text);
		const readNumbering = ({ text }) => {
			const isNumbering = /^autonumber\b/.test(text);
			isNumbered ||= isNumbering;
			return isNumbering;
		};
		const readParticipant = ({ number, text }) => {
			const [, kind, id, name] = /^(?:create\s+)?(participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/.exec(text) ?? [];
			if (!kind) return false;
			who(id, number);
			participants.set(id.trim(), {
				name: wordsOf(name ?? id),
				isActor: kind === "actor"
			});
			return true;
		};
		const readBox = ({ text }) => {
			const isBox = /^box\b/.test(text);
			if (isBox) open.push("box");
			return isBox;
		};
		const readFrame = ({ text }) => {
			const [, frame, label] = /^(loop|alt|opt|par|critical|break|rect)\b\s*(.*)$/.exec(text) ?? [];
			if (!frame) return false;
			if (frame === "rect") open.push("box");
			else {
				open.push("frame");
				steps.push({
					is: "open",
					kind: frame,
					text: wordsOf(label)
				});
			}
			return true;
		};
		const readElse = ({ text }) => {
			const [, other] = /^(?:else|and|option)\b\s*(.*)$/.exec(text) ?? [];
			if (other === void 0) return false;
			steps.push({
				is: "else",
				text: wordsOf(other)
			});
			return true;
		};
		const readEnd = ({ number, text }) => {
			if (text !== "end") return false;
			const closed = open.pop();
			if (!closed) throw new DiagramError(number, "“end” closes nothing.");
			if (closed === "frame") steps.push({ is: "close" });
			return true;
		};
		const readActivation = ({ number, text }) => {
			const [, change, active] = /^(activate|deactivate)\s+(.+)$/.exec(text) ?? [];
			if (!change) return false;
			steps.push({
				is: change,
				who: who(active, number)
			});
			return true;
		};
		const readNote = ({ number, text }) => {
			const [, place, about, until, words] = /^note\s+(over|left of|right of)\s+([^:,]+)(?:,\s*([^:]+))?:\s*(.*)$/i.exec(text) ?? [];
			if (!place) return false;
			steps.push({
				is: "note",
				place: place.toLowerCase().split(" ")[0],
				from: who(about, number),
				to: who(until ?? about, number),
				text: wordsOf(words)
			});
			return true;
		};
		const readMessage = ({ number, text }) => {
			const [, from, back, arrow, sign, to, says] = message.exec(text) ?? [];
			if (!arrow) return false;
			count++;
			const sent = wordsOf(says ?? "");
			const own = {
				from: who(from, number),
				to: who(to, number)
			};
			steps.push({
				is: "message",
				...own,
				...arrows[arrow],
				isTwoWay: back !== void 0,
				text: isNumbered ? `${count}. ${sent}` : sent
			});
			if (sign === "+") steps.push({
				is: "activate",
				who: own.to
			});
			if (sign === "-") steps.push({
				is: "deactivate",
				who: own.from
			});
			return true;
		};
		const readers = [
			readIgnored,
			readNumbering,
			readParticipant,
			readBox,
			readFrame,
			readElse,
			readEnd,
			readActivation,
			readNote,
			readMessage
		];
		for (const line of lines) {
			if (steps.length > MOST_STEPS) throw new DiagramError(line.number, `there are more than ${MOST_STEPS} steps.`);
			if (!readers.some((readLine) => readLine(line))) throw new DiagramError(line.number, `“${line.text.slice(0, 40)}” is no message and no note.`);
		}
		if (open.length > 0) throw new DiagramError(lines.at(-1)?.number ?? 1, `“end” is missing ${open.length === 1 ? "once" : `${open.length} times`}.`);
		if (participants.size === 0) throw new DiagramError(1, "there is nothing in this diagram.");
		return {
			participants,
			steps
		};
	};
	// src/components/diagram-text/sequence/rows.ts
	/** Gives everything that happens a place, one after another downwards. */
	var rowsOf$1 = (steps, { xOf, first, depth, top }) => {
		let y = top;
		const active = [];
		const busy = /* @__PURE__ */ new Map();
		const messages = [];
		const notes = [];
		const frames = [];
		const open = [];
		/** Every frame that is open goes around what is drawn in it. */
		const reach = (from, to) => {
			for (const frame of open) {
				frame.from = Math.min(frame.from, from);
				frame.to = Math.max(frame.to, to);
			}
		};
		const addMessage = ({ text, isDashed, head, isTwoWay, ...ends }) => {
			const lines = text ? linesIn(text, 260) : [];
			const from = xOf(ends.from);
			const to = xOf(ends.to);
			const isLoop = from === to;
			y += lines.length * 19 + 6;
			messages.push({
				from,
				to,
				y,
				isLoop,
				lines,
				isDashed,
				head,
				isTwoWay
			});
			if (isLoop) reach(from - 20, from + LOOP$1.x + widest(lines) + 20);
			else reach(Math.min(from, to) - 20, Math.max(from, to) + 20);
			y += isLoop ? LOOP$1.y + 12 : 14;
		};
		const addNote = ({ text, place, ...step }) => {
			const lines = linesIn(text, 260);
			const ends = [xOf(step.from), xOf(step.to)];
			const [from, to] = [Math.min(...ends), Math.max(...ends)];
			const own = widest(lines) + 24;
			const width = place === "over" && from !== to ? Math.max(own, to - from + 40) : own;
			const x = {
				left: from - 14 - width,
				right: from + 14,
				over: (from + to - width) / 2
			}[place];
			const height = lines.length * 19 + 14;
			notes.push({
				x,
				y: y + 4,
				width,
				height,
				lines
			});
			reach(x - 10, x + width + 10);
			y += height + 16;
		};
		const closeFrame = () => {
			const { kind, text, parts, level, from, to, y: start } = open.pop();
			const isEmpty = from > to;
			const inner = 10 * (depth - level - 1);
			const x = (isEmpty ? first - 20 : from) - inner;
			const end = (isEmpty ? first + 60 : to) + inner;
			const words = [widthOf(kind) + widthOf(text) + 50, ...parts.map(({ text }) => widthOf(text) + 40)];
			const width = Math.max(end - x, ...words);
			frames.push({
				kind,
				text,
				parts,
				x,
				y: start,
				width,
				height: y + 2 - start
			});
			reach(x, x + width);
			y += 14;
		};
		const activate = (who) => {
			const own = busy.get(who) ?? [];
			own.push({
				x: xOf(who) + own.length * 5,
				from: y - 14
			});
			busy.set(who, own);
		};
		const deactivate = (who) => {
			const last = busy.get(who)?.pop();
			if (last) active.push({
				...last,
				to: Math.max(y - 14, last.from + 8)
			});
		};
		for (const step of steps) switch (step.is) {
			case "message":
				addMessage(step);
				break;
			case "note":
				addNote(step);
				break;
			case "open":
				open.push({
					kind: step.kind,
					text: step.text,
					y: y + 4,
					level: open.length,
					parts: [],
					from: 1e400,
					to: -1e400
				});
				y += 34;
				break;
			case "else":
				open.at(-1)?.parts.push({
					y: y + 6,
					text: step.text
				});
				y += 32;
				break;
			case "close":
				closeFrame();
				break;
			case "activate":
				activate(step.who);
				break;
			case "deactivate": deactivate(step.who);
		}
		active.push(...[...busy.values()].flat().map((one) => ({
			...one,
			to: y
		})));
		return {
			active,
			messages,
			notes,
			frames,
			bottom: y
		};
	};
	// src/components/diagram-text/sequence/draw-sequence.ts
	/** How many frames are in each other at most. */
	var depthOf = (steps) => steps.reduce((most, step) => {
		const now = most.now + Number(step.is === "open") - Number(step.is === "close");
		return {
			now,
			most: Math.max(most.most, now)
		};
	}, {
		now: 0,
		most: 0
	}).most;
	/** Reads a sequence and gives everything in it its place: who takes part from left to right, and what happens downwards. */
	var drawSequence = (text) => {
		const { participants, steps } = read(text);
		const depth = depthOf(steps);
		const edge = depth * 10 + (depth > 0 ? 16 : 1);
		const columns = columnsOf(participants, steps, edge);
		const head = Math.max(...columns.participants.map(({ height }) => height)) + 1;
		const { active, frames, messages, notes, bottom } = rowsOf$1(steps, {
			...columns,
			depth,
			top: head + 14
		});
		const ends = [
			columns.right + edge,
			...frames.map(({ x, width }) => x + width + 2),
			...notes.map(({ x, width }) => x + width + 2),
			...messages.map(({ from, isLoop, lines }) => isLoop ? from + LOOP$1.x + widest(lines) + 12 : 0)
		];
		return {
			width: Math.ceil(Math.max(...ends)),
			height: Math.ceil(bottom + 14),
			head,
			participants: columns.participants,
			active: active.toSorted((a, b) => a.x - b.x),
			frames: frames.toReversed(),
			messages,
			notes
		};
	};
	// src/records/canvas/changes/change-error.ts
	/** Why a canvas cannot be changed so, in words for whoever asked. */
	var ChangeError = class extends Error {};
	var toGrid = (value) => Math.round(value / 20) * 20;
	var middleOf = ({ x, y, width, height }) => ({
		x: x + width / 2,
		y: y + height / 2
	});
	/** The smallest box around all of them, or nothing around none. */
	var boundsOf = (boxes) => {
		if (boxes.length === 0) return;
		const x = Math.min(...boxes.map((box) => box.x));
		const y = Math.min(...boxes.map((box) => box.y));
		const right = Math.max(...boxes.map((box) => box.x + box.width));
		const bottom = Math.max(...boxes.map((box) => box.y + box.height));
		return {
			x,
			y,
			width: right - x,
			height: bottom - y
		};
	};
	/** The box between two corners, whichever these are. */
	var boxBetween = (one, other) => ({
		x: Math.min(one.x, other.x),
		y: Math.min(one.y, other.y),
		width: Math.abs(one.x - other.x),
		height: Math.abs(one.y - other.y)
	});
	var isWithin = (inner, outer) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
	var doTouch = (one, other) => one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;
	// src/records/canvas/geometry/sides.ts
	var sides = [
		"top",
		"right",
		"bottom",
		"left"
	];
	/** Where a line meets the side of a box: in its middle, or so far to the right of it or below it. */
	var pointOn = ({ x, y, width, height }, side, shift = 0) => {
		switch (side) {
			case "top": return {
				x: x + width / 2 + shift,
				y
			};
			case "right": return {
				x: x + width,
				y: y + height / 2 + shift
			};
			case "bottom": return {
				x: x + width / 2 + shift,
				y: y + height
			};
			case "left": return {
				x,
				y: y + height / 2 + shift
			};
		}
	};
	var distance = (one, other) => Math.hypot(one.x - other.x, one.y - other.y);
	/** The two sides that a line between two boxes is shortest on. */
	var nearestSides = (from, to) => {
		const pairs = sides.flatMap((one) => sides.map((other) => [one, other]));
		const length = ([one, other]) => distance(pointOn(from, one), pointOn(to, other));
		const [one, other] = pairs.reduce((best, pair) => length(pair) < length(best) ? pair : best);
		return [one, other];
	};
	// src/records/canvas/geometry/curve.ts
	var away = {
		top: {
			x: 0,
			y: -1
		},
		right: {
			x: 1,
			y: 0
		},
		bottom: {
			x: 0,
			y: 1
		},
		left: {
			x: -1,
			y: 0
		}
	};
	/** How far a line keeps from its node, so that what is drawn at its end just meets the side. */
	var gaps = {
		arrow: 7,
		triangle: 14,
		diamond: 18,
		hollowDiamond: 18
	};
	/** A point that is so far out of a side, and so far along it. */
	var outOf = ({ point, side }, by, across = 0) => ({
		x: point.x + away[side].x * by + away[side].y * across,
		y: point.y + away[side].y * by + away[side].x * across
	});
	var halfway = (one, other) => ({
		x: (one.x + other.x) / 2,
		y: (one.y + other.y) / 2
	});
	var at$1 = ({ x, y }) => `${x},${y}`;
	/** How far the two feet of a line are apart that leads back to the side it leaves. */
	var LOOP = 28;
	/** The two ends of a line between two boxes. */
	var endsOf = ({ fromSide, fromEnd, toSide, toEnd, fromNode, toNode }, fromBox, toBox, shift = {
		from: 0,
		to: 0
	}) => {
		const from = {
			point: pointOn(fromBox, fromSide, shift.from),
			side: fromSide,
			end: fromEnd
		};
		const to = {
			point: pointOn(toBox, toSide, shift.to),
			side: toSide,
			end: toEnd
		};
		if (fromNode !== toNode || fromSide !== toSide) return {
			from,
			to
		};
		return {
			from: {
				...from,
				point: outOf(from, 0, -14)
			},
			to: {
				...to,
				point: outOf(to, 0, LOOP / 2)
			}
		};
	};
	/** A line that leaves one side and reaches the other straight, and bends softly between them and at each of its bends. */
	var curveBetween = (from, to, bends = []) => {
		const a = outOf(from, gaps[from.end] ?? 0);
		const d = outOf(to, gaps[to.end] ?? 0);
		if (bends.length > 0) {
			const isAlong = from.side === to.side;
			const isUpright = away[from.side].x === 0 !== isAlong;
			const points = [
				a,
				...bends,
				d
			];
			const path = points.slice(1).map((next, index) => {
				const last = points[index];
				const { x, y } = halfway(last, next);
				const reach = Math.max(24, .7 * (isUpright ? Math.abs(next.x - last.x) : Math.abs(next.y - last.y)));
				const one = isAlong && index === 0 ? outOf({
					...from,
					point: a
				}, reach) : isUpright ? {
					x: last.x,
					y
				} : {
					x,
					y: last.y
				};
				const other = isAlong && index === bends.length ? outOf({
					...to,
					point: d
				}, reach) : isUpright ? {
					x: next.x,
					y
				} : {
					x,
					y: next.y
				};
				return ` C${at$1(one)} ${at$1(other)} ${at$1(next)}`;
			});
			const half = (bends.length - 1) / 2;
			return {
				path: `M${at$1(a)}${path.join("")}`,
				middle: halfway(bends[Math.floor(half)], bends[Math.ceil(half)])
			};
		}
		const far = distance(from.point, to.point);
		const isLoop = from.side === to.side && far <= LOOP;
		const most = from.side === to.side ? 48 : 160;
		const reach = isLoop ? 56 : Math.min(most, Math.max(24, far / 2));
		const b = outOf(from, reach);
		const c = outOf(to, reach);
		return {
			path: `M${at$1(a)} C${at$1(b)} ${at$1(c)} ${at$1(d)}`,
			middle: {
				x: (a.x + 3 * b.x + 3 * c.x + d.x) / 8,
				y: (a.y + 3 * b.y + 3 * c.y + d.y) / 8
			}
		};
	};
	// src/records/canvas/shapes/shapes.ts
	/** The parts of a flowchart, which can take the place of each other. */
	var flowShapes = [
		{
			id: "process",
			name: "Step"
		},
		{
			id: "terminal",
			name: "Start or end"
		},
		{
			id: "decision",
			name: "Decision"
		},
		{
			id: "data",
			name: "Input or output"
		},
		{
			id: "database",
			name: "Database"
		},
		{
			id: "circle",
			name: "Connector"
		},
		{
			id: "note",
			name: "Note"
		}
	];
	/** The parts of the diagrams of UML. */
	var umlShapes = [
		{
			id: "class",
			name: "Class"
		},
		{
			id: "component",
			name: "Component"
		},
		{
			id: "actor",
			name: "Actor"
		},
		{
			id: "useCase",
			name: "Use case"
		},
		{
			id: "state",
			name: "State"
		},
		{
			id: "start",
			name: "Start"
		},
		{
			id: "end",
			name: "End"
		},
		{
			id: "fork",
			name: "Fork or join"
		}
	];
	var table$1 = {
		id: "entity",
		name: "Table"
	};
	new Map([
		...flowShapes,
		...umlShapes,
		table$1
	].map(({ id, name }) => [id, name]));
	/** Whether a shape has rows below its name. */
	var hasRows = (shape) => shape === "class" || shape === "entity";
	// src/records/canvas/shapes/fitted.ts
	/** The room that a shape needs around its name: what is left at its sides, and above and below. */
	var margins = {
		terminal: [28, 12],
		data: [36, 14],
		database: [20, 22],
		component: [26, 16],
		note: [18, 14],
		state: [22, 12]
	};
	/** The most that it takes of either. */
	var LARGEST = 2e4;
	/** Even sizes, so that the middle of each side is on a whole number. */
	var even = (value) => Math.ceil(value / 2) * 2;
	var size = (width, height) => ({
		width: even(width),
		height: even(height)
	});
	/** The size that a shape needs to show all that is written on it. */
	var fitted = ({ shape, name, stereotype, fields, methods }) => {
		if (shape === "start" || shape === "end") return size(28, 28);
		if (shape === "fork") return size(120, 20);
		if (hasRows(shape)) {
			const rows = [...fields, ...methods];
			const widest = Math.max(widthOf(name) * 1.08, stereotype ? widthOf(`«${stereotype}»`) : 0, ...rows.map(widthOf));
			const part = (count) => count > 0 ? count * 19 + 15 : 0;
			const head = (stereotype ? 2 : 1) * 19 + 17;
			return size(Math.min(520, Math.max(150, widest + 30)), Math.max(60, head + part(fields.length) + part(methods.length)));
		}
		const text = wrapped(name || " ", shape === "note" ? 220 : 190);
		if (shape === "actor") return size(Math.max(60, text.width + 8), 64 + text.height);
		if (shape === "decision") return size(Math.max(120, text.width * 1.35 + text.height * 1.6), Math.max(72, text.height * 2 + text.width * .2));
		if (shape === "circle") {
			const across = Math.max(44, Math.hypot(text.width, text.height) + 14);
			return size(across, across);
		}
		if (shape === "useCase") return size(Math.max(120, text.width * 1.3 + 30), Math.max(56, text.height * 1.4 + 22));
		const [side, above] = margins[shape] ?? [20, 12];
		return size(Math.max(shape === "note" ? 80 : 100, text.width + 2 * side), Math.max(44, text.height + 2 * above));
	};
	var MOST_EDGES = 1e3;
	/** How far from the middle of the board anything can be. */
	var FARTHEST = 1e6;
	/** How much is written on a node. */
	var lengthOf = (node) => {
		switch (node.type) {
			case "text":
			case "page": return node.text.length;
			case "group": return node.label.length;
			case "item": return 0;
			case "shape": return [
				node.name,
				node.stereotype,
				...node.fields,
				...node.methods
			].join("").length;
		}
	};
	/** Every text of a canvas, to be counted against the most of it. */
	var textLength = ({ nodes, edges }) => nodes.reduce((sum, node) => sum + lengthOf(node), edges.reduce((sum, { label, fromLabel, toLabel }) => sum + label.length + fromLabel.length + toLabel.length, 0));
	var hasRoomFor = (canvas, some) => canvas.nodes.length + some.nodes.length <= 500 && canvas.edges.length + some.edges.length <= 1e3 && textLength(canvas) + textLength(some) <= 2e5;
	// src/records/canvas/state/new-node.ts
	var isGroup = (node) => node.type === "group";
	/** The size that a node has first, and the one that it keeps at least. */
	var firstSize = {
		text: {
			width: 260,
			height: 80
		},
		/** As high and wide as a sheet of A4. It gets higher with its text. */
		page: {
			width: 760,
			height: 1080
		},
		item: {
			width: 400,
			height: 400
		},
		group: {
			width: 400,
			height: 300
		}
	};
	var leastSize = ({ type }) => type === "shape" ? {
		x: 20,
		y: 20
	} : type === "page" ? {
		x: 320,
		y: 200
	} : {
		x: 80,
		y: 40
	};
	/** A shape without words. */
	var emptyShape = (shape) => ({
		type: "shape",
		shape,
		name: "",
		stereotype: "",
		fields: [],
		methods: []
	});
	var place = (value) => Math.round(Math.min(FARTHEST, Math.max(-FARTHEST, value)));
	var extent = (value) => Math.round(Math.min(LARGEST, Math.max(20, value)));
	/** A node with another place or size, as near to these as the core takes them. */
	var placed = (node, box = {}) => {
		const whole = {
			...node,
			...box
		};
		return {
			...whole,
			x: place(whole.x),
			y: place(whole.y),
			width: extent(whole.width),
			height: extent(whole.height)
		};
	};
	// src/records/canvas/state/change-nodes.ts
	/** The nodes that move together: the chosen ones, and what lies wholly in a chosen group. */
	var withContents = (nodes, ids) => {
		const groups = nodes.filter((node) => isGroup(node) && ids.has(node.id));
		const inside = nodes.filter((node) => groups.some((group) => group !== node && isWithin(node, group)));
		return /* @__PURE__ */ new Set([...ids, ...inside.map(({ id }) => id)]);
	};
	var change$1 = (canvas, id, to) => ({
		...canvas,
		nodes: canvas.nodes.map((node) => node.id === id ? to(node) : node)
	});
	var changeEdges = (canvas, ids, part) => ({
		...canvas,
		edges: canvas.edges.map((edge) => ids.has(edge.id) ? {
			...edge,
			...part
		} : edge)
	});
	/** Gives a node another place and size. */
	var putNode = (canvas, id, box) => change$1(canvas, id, (node) => placed(node, box));
	/** Makes a shape large enough for what is written on it. */
	var grown = (node) => {
		if (node.type !== "shape") return node;
		const least = fitted(node);
		const width = Math.max(node.width, least.width);
		const height = Math.max(node.height, least.height);
		return placed(node, {
			x: node.x - (width - node.width) / 2,
			width,
			height
		});
	};
	/** Puts nodes above all the others, in the order they have. */
	var toFront = (canvas, ids) => ({
		...canvas,
		nodes: [...canvas.nodes.filter(({ id }) => !ids.has(id)), ...canvas.nodes.filter(({ id }) => ids.has(id))]
	});
	/** Takes away nodes and lines, with every line that led to one of the nodes. */
	var remove = (canvas, ids) => ({
		...canvas,
		nodes: canvas.nodes.filter(({ id }) => !ids.has(id)),
		edges: canvas.edges.filter(({ id, fromNode, toNode }) => !ids.has(id) && !ids.has(fromNode) && !ids.has(toNode))
	});
	// src/records/canvas/state/move.ts
	var shifted = (bends, by) => bends.map(({ x, y }) => ({
		x: place(x + by.x),
		y: place(y + by.y)
	}));
	/** A line of which one end moves away is not led around other nodes any more: that way was for where it was. */
	var follow = (edge, ids, by) => {
		const ends = [edge.fromNode, edge.toNode].filter((id) => ids.has(id));
		if (edge.bends.length === 0 || ends.length === 0) return edge;
		return {
			...edge,
			bends: ends.length === 2 ? shifted(edge.bends, by) : []
		};
	};
	var move = (canvas, ids, by) => ({
		...canvas,
		edges: canvas.edges.map((edge) => follow(edge, ids, by)),
		nodes: canvas.nodes.map((node) => ids.has(node.id) ? placed(node, {
			x: node.x + by.x,
			y: node.y + by.y
		}) : node)
	});
	// src/records/canvas/state/connect.ts
	var lineBetween = (id, [fromNode, fromSide], [toNode, toSide]) => ({
		id,
		fromNode,
		fromSide,
		fromEnd: "none",
		toNode,
		toSide,
		toEnd: "arrow",
		colour: null,
		label: "",
		style: "solid",
		fromLabel: "",
		toLabel: "",
		bends: []
	});
	/** What a new line between two nodes says first: a reference between two tables, and an association between classes. */
	var usualEnds = (from, to) => {
		const are = (shape) => [from, to].every((node) => node?.type === "shape" && node.shape === shape);
		if (are("entity")) return {
			fromEnd: "one",
			toEnd: "zeroOrMore"
		};
		return {
			fromEnd: "none",
			toEnd: are("class") ? "open" : "arrow"
		};
	};
	/** A new line from a side of one node to a side of another, with the ends that are usual between these. */
	var newLine = (id, [from, fromSide], [to, toSide]) => ({
		...lineBetween(id, [from.id, fromSide], [to.id, toSide]),
		...usualEnds(from, to)
	});
	// src/records/canvas/state/free-spot.ts
	/** A free spot for a node near a point: another node that was added there before is never covered whole. */
	var freeSpot = (nodes, { x, y }) => {
		let spot = {
			x,
			y
		};
		while (nodes.some((node) => node.x === spot.x && node.y === spot.y)) spot = {
			x: spot.x + 40,
			y: spot.y + 40
		};
		return spot;
	};
	/**
	* Where a box covers nothing, as near to the middle of what is in sight as it can be. Where all of that is taken, it is
	* the middle. `lines` are boxes that it keeps off too.
	*/
	var openSpot = (nodes, { width, height }, seen, lines = []) => {
		const middle = {
			x: seen.x + (seen.width - width) / 2,
			y: seen.y + (seen.height - height) / 2
		};
		const isOpen = ({ x, y }) => {
			const box = {
				x: x - 20,
				y: y - 40,
				width: width + 40,
				height: height + 80
			};
			return nodes.every((node) => !doTouch(box, node) || isGroup(node) && isWithin(box, node)) && !lines.some((line) => doTouch(box, line));
		};
		const step = Math.max(40, Math.max(seen.width, seen.height) / 40);
		let best;
		for (let x = seen.x + 20; x + width < seen.x + seen.width; x += step) for (let y = seen.y + 40; y + height < seen.y + seen.height; y += step) {
			const spot = {
				x: toGrid(x),
				y: toGrid(y)
			};
			const far = Math.hypot(spot.x - middle.x, spot.y - middle.y);
			if ((!best || far < best.far) && isOpen(spot)) best = {
				spot,
				far
			};
		}
		const spot = {
			x: toGrid(middle.x),
			y: toGrid(middle.y)
		};
		return isOpen(spot) ? spot : best?.spot ?? freeSpot(nodes, spot);
	};
	// src/records/canvas/state/parts.ts
	var hasNode = ({ nodes }, id) => nodes.some((node) => node.id === id);
	/** Puts some of a canvas into another one, which has none of its ids. */
	var join = (canvas, some) => ({
		...canvas,
		nodes: [...canvas.nodes, ...some.nodes],
		edges: [...canvas.edges, ...some.edges]
	});
	/** The box of a group around some nodes, with a margin that keeps its name off them. */
	var around = (nodes) => {
		const bounds = boundsOf(nodes);
		const top = nodes.some((node) => node.type === "item") ? 40 : 20;
		return bounds && {
			x: bounds.x - 20,
			y: bounds.y - top,
			width: bounds.width + 40,
			height: bounds.height + top + 20
		};
	};
	// node_modules/.pnpm/@dagrejs+dagre@3.1.5/node_modules/@dagrejs/dagre/dist/dagre.esm.js
	var Ce = Object.defineProperty;
	var Mn = (e, n, t) => n in e ? Ce(e, n, {
		enumerable: !0,
		configurable: !0,
		writable: !0,
		value: t
	}) : e[n] = t;
	var Rn = (e, n) => {
		for (var t in n) Ce(e, t, {
			get: n[t],
			enumerable: !0
		});
	};
	var Te = (e, n, t) => Mn(e, typeof n != "symbol" ? n + "" : n, t);
	Rn({}, {
		Graph: () => C,
		alg: () => z
	});
	var In = Object.defineProperty, Re = (e, n) => {
		for (var t in n) In(e, t, {
			get: n[t],
			enumerable: !0
		});
	}, K = class {
		constructor(e) {
			this._isDirected = !0, this._isMultigraph = !1, this._isCompound = !1, this._nodes = Object.create(null), this._in = Object.create(null), this._preds = Object.create(null), this._out = Object.create(null), this._sucs = Object.create(null), this._edgeObjs = Object.create(null), this._edgeLabels = Object.create(null), this._nodeCount = 0, this._edgeCount = 0, this._defaultNodeLabelFn = () => {}, this._defaultEdgeLabelFn = () => {}, e && (this._isDirected = "directed" in e ? e.directed : !0, this._isMultigraph = "multigraph" in e ? e.multigraph : !1, this._isCompound = "compound" in e ? e.compound : !1), this._isCompound && (this._parent = Object.create(null), this._children = Object.create(null), this._children["\0"] = Object.create(null));
		}
		isDirected() {
			return this._isDirected;
		}
		isMultigraph() {
			return this._isMultigraph;
		}
		isCompound() {
			return this._isCompound;
		}
		setGraph(e) {
			return this._label = e, this;
		}
		graph() {
			return this._label;
		}
		setDefaultNodeLabel(e) {
			return typeof e != "function" ? this._defaultNodeLabelFn = () => e : this._defaultNodeLabelFn = e, this;
		}
		nodeCount() {
			return this._nodeCount;
		}
		nodes() {
			return Object.keys(this._nodes);
		}
		sources() {
			return this.nodes().filter((e) => this.inEdges(e).length === 0);
		}
		sinks() {
			return this.nodes().filter((e) => this.outEdges(e).length === 0);
		}
		setNodes(e, n) {
			let t = arguments.length > 1;
			return e.forEach((r) => {
				t ? this.setNode(r, n) : this.setNode(r);
			}), this;
		}
		setNode(e, n) {
			return e in this._nodes ? (arguments.length > 1 && (this._nodes[e] = n), this) : (this._nodes[e] = arguments.length > 1 ? n : this._defaultNodeLabelFn(e), this._isCompound && (this._parent[e] = "\0", this._children[e] = Object.create(null), this._children["\0"][e] = !0), this._in[e] = Object.create(null), this._preds[e] = Object.create(null), this._out[e] = Object.create(null), this._sucs[e] = Object.create(null), ++this._nodeCount, this);
		}
		node(e) {
			return this._nodes[e];
		}
		hasNode(e) {
			return e in this._nodes;
		}
		removeNode(e) {
			if (e in this._nodes) {
				let n = (t) => this.removeEdge(this._edgeObjs[t]);
				delete this._nodes[e], this._isCompound && (this._removeFromParentsChildList(e), delete this._parent[e], this.children(e).forEach((t) => {
					this.setParent(t);
				}), delete this._children[e]), Object.keys(this._in[e]).forEach(n), delete this._in[e], delete this._preds[e], Object.keys(this._out[e]).forEach(n), delete this._out[e], delete this._sucs[e], --this._nodeCount;
			}
			return this;
		}
		setParent(e, n) {
			if (!this._isCompound) throw new Error("Cannot set parent in a non-compound graph");
			if (e += "", n === void 0) n = "\0";
			else {
				n += "";
				for (let t = n; t !== void 0; t = this.parent(t)) if (t === e) throw new Error("Setting " + n + " as parent of " + e + " would create a cycle");
				this.setNode(n);
			}
			return this.setNode(e), this._removeFromParentsChildList(e), this._parent[e] = n, this._children[n][e] = !0, this;
		}
		parent(e) {
			if (this._isCompound) {
				let n = this._parent[e];
				if (n !== "\0") return n;
			}
		}
		children(e = "\0") {
			if (this._isCompound) {
				let n = this._children[e];
				if (n) return Object.keys(n);
			} else {
				if (e === "\0") return this.nodes();
				if (this.hasNode(e)) return [];
			}
			return [];
		}
		predecessors(e) {
			let n = this._preds[e];
			if (n) return Object.keys(n);
		}
		successors(e) {
			let n = this._sucs[e];
			if (n) return Object.keys(n);
		}
		neighbors(e) {
			let n = this.predecessors(e);
			if (n) {
				let t = new Set(n), r = this.successors(e);
				if (r) for (let o of r) t.add(o);
				return Array.from(t.values());
			}
		}
		isLeaf(e) {
			var n;
			let t;
			return this.isDirected() ? t = this.successors(e) : t = this.neighbors(e), ((n = t == null ? void 0 : t.length) != null ? n : 0) === 0;
		}
		filterNodes(e) {
			let n = new this.constructor({
				directed: this._isDirected,
				multigraph: this._isMultigraph,
				compound: this._isCompound
			});
			n.setGraph(this.graph()), Object.entries(this._nodes).forEach(([o, i]) => {
				e(o) && n.setNode(o, i);
			}), Object.values(this._edgeObjs).forEach((o) => {
				n.hasNode(o.v) && n.hasNode(o.w) && n.setEdge(o, this.edge(o));
			});
			let t = Object.create(null), r = (o) => {
				let i = this.parent(o);
				return i == null || n.hasNode(i) ? (t[o] = i, i) : i in t ? t[i] : r(i);
			};
			return this._isCompound && n.nodes().forEach((o) => n.setParent(o, r(o))), n;
		}
		setDefaultEdgeLabel(e) {
			return typeof e != "function" ? this._defaultEdgeLabelFn = () => e : this._defaultEdgeLabelFn = e, this;
		}
		edgeCount() {
			return this._edgeCount;
		}
		edges() {
			return Object.values(this._edgeObjs);
		}
		setPath(e, n) {
			if (e.length === 0) return this;
			let t = arguments.length > 1;
			return e.reduce((r, o) => (t ? this.setEdge(r, o, n) : this.setEdge(r, o), o)), this;
		}
		setEdge(e, n, t, r) {
			let o, i, s, a, d = !1;
			typeof e == "object" && e !== null && "v" in e ? (o = e.v, i = e.w, s = e.name, arguments.length === 2 && (a = n, d = !0)) : (o = e, i = n, s = r, arguments.length > 2 && (a = t, d = !0)), o = "" + o, i = "" + i, s !== void 0 && (s = "" + s);
			let l = X(this._isDirected, o, i, s);
			if (l in this._edgeLabels) return d && (this._edgeLabels[l] = a), this;
			if (s !== void 0 && !this._isMultigraph) throw new Error("Cannot set a named edge when isMultigraph = false");
			this.setNode(o), this.setNode(i), this._edgeLabels[l] = d ? a : this._defaultEdgeLabelFn(o, i, s);
			let u = Pn(this._isDirected, o, i, s);
			return o = u.v, i = u.w, Object.freeze(u), this._edgeObjs[l] = u, Se(this._preds[i], o), Se(this._sucs[o], i), this._in[i][l] = u, this._out[o][l] = u, this._edgeCount++, this;
		}
		edge(e, n, t) {
			let r = arguments.length === 1 ? re(this._isDirected, e) : X(this._isDirected, e, n, t);
			return this._edgeLabels[r];
		}
		edgeAsObj(e, n, t) {
			let r = arguments.length === 1 ? this.edge(e) : this.edge(e, n, t);
			return typeof r != "object" || r === null ? { label: r } : r;
		}
		hasEdge(e, n, t) {
			return (arguments.length === 1 ? re(this._isDirected, e) : X(this._isDirected, e, n, t)) in this._edgeLabels;
		}
		removeEdge(e, n, t) {
			let r = arguments.length === 1 ? re(this._isDirected, e) : X(this._isDirected, e, n, t), o = this._edgeObjs[r];
			if (o) {
				let i = o.v, s = o.w;
				delete this._edgeLabels[r], delete this._edgeObjs[r], Me(this._preds[s], i), Me(this._sucs[i], s), delete this._in[s][r], delete this._out[i][r], this._edgeCount--;
			}
			return this;
		}
		inEdges(e, n) {
			return this.isDirected() ? this.filterEdges(this._in[e], e, n) : this.nodeEdges(e, n);
		}
		outEdges(e, n) {
			return this.isDirected() ? this.filterEdges(this._out[e], e, n) : this.nodeEdges(e, n);
		}
		nodeEdges(e, n) {
			if (e in this._nodes) return this.filterEdges(Object.assign(Object.create(null), this._in[e], this._out[e]), e, n);
		}
		_removeFromParentsChildList(e) {
			delete this._children[this._parent[e]][e];
		}
		filterEdges(e, n, t) {
			if (!e) return;
			let r = Object.values(e);
			return t == null ? r : r.filter((o) => o.v === n && o.w === t || o.v === t && o.w === n);
		}
	};
	function Se(e, n) {
		e[n] ? e[n]++ : e[n] = 1;
	}
	function Me(e, n) {
		e[n] !== void 0 && !--e[n] && delete e[n];
	}
	function X(e, n, t, r) {
		let o = "" + n, i = "" + t;
		if (!e && o > i) {
			let s = o;
			o = i, i = s;
		}
		return o + "" + i + "" + (r === void 0 ? "\0" : r);
	}
	function Pn(e, n, t, r) {
		let o = "" + n, i = "" + t;
		if (!e && o > i) {
			let a = o;
			o = i, i = a;
		}
		let s = {
			v: o,
			w: i
		};
		return r != null && (s.name = r), s;
	}
	function re(e, n) {
		return X(e, n.v, n.w, n.name);
	}
	Re({}, {
		read: () => Yn,
		write: () => Dn
	});
	function Dn(e) {
		let n = {
			options: {
				directed: e.isDirected(),
				multigraph: e.isMultigraph(),
				compound: e.isCompound()
			},
			nodes: An(e),
			edges: Vn(e)
		}, t = e.graph();
		return t !== void 0 && (n.value = structuredClone(t)), n;
	}
	function An(e) {
		return e.nodes().map((n) => {
			let t = e.node(n), r = e.parent(n), o = { v: n };
			return t !== void 0 && (o.value = t), r !== void 0 && (o.parent = r), o;
		});
	}
	function Vn(e) {
		return e.edges().map((n) => {
			let t = e.edge(n), r = {
				v: n.v,
				w: n.w
			};
			return n.name !== void 0 && (r.name = n.name), t !== void 0 && (r.value = t), r;
		});
	}
	function Yn(e) {
		let n = new K(e.options);
		return e.value !== void 0 && n.setGraph(e.value), e.nodes.forEach((t) => {
			n.setNode(t.v, t.value), t.parent != null && n.setParent(t.v, t.parent);
		}), e.edges.forEach((t) => {
			n.setEdge({
				v: t.v,
				w: t.w,
				name: t.name
			}, t.value);
		}), n;
	}
	var z = {};
	Re(z, {
		CycleException: () => J,
		bellmanFord: () => Ie,
		components: () => Xn,
		dijkstra: () => U,
		dijkstraAll: () => qn,
		findCycles: () => Un,
		floydWarshall: () => Kn,
		isAcyclic: () => Zn,
		postorder: () => rt,
		preorder: () => ot,
		prim: () => it,
		shortestPaths: () => st,
		tarjan: () => Fe,
		topsort: () => Ae
	});
	var Wn = () => 1;
	function Ie(e, n, t, r) {
		return Bn(e, String(n), t || Wn, r || function(o) {
			var i;
			return (i = e.outEdges(o)) != null ? i : [];
		});
	}
	function Bn(e, n, t, r) {
		let o = Object.create(null), i, s = 0, a = e.nodes(), d = function(c, f) {
			let h = c.v === f ? c.w : c.v, p = o[f], g = o[h];
			if (!p || !g) return;
			let y = t(c);
			p.distance + y < g.distance && (o[h] = {
				distance: p.distance + y,
				predecessor: f
			}, i = !0);
		}, l = function() {
			a.forEach(function(c) {
				r(c).forEach(function(f) {
					d(f, c);
				});
			});
		};
		a.forEach(function(c) {
			o[c] = {
				distance: c === n ? 0 : Number.POSITIVE_INFINITY,
				predecessor: ""
			};
		});
		let u = a.length;
		for (let c = 1; c < u && (i = !1, s++, l(), !!i); c++);
		if (s === u - 1 && (i = !1, l(), i)) throw new Error("The graph contains a negative weight cycle");
		return o;
	}
	function Xn(e) {
		let n = /* @__PURE__ */ new Set(), t = [], r;
		function o(i) {
			var s, a;
			n.has(i) || (n.add(i), r.push(i), (s = e.successors(i)) == null || s.forEach(o), (a = e.predecessors(i)) == null || a.forEach(o));
		}
		return e.nodes().forEach(function(i) {
			r = [], o(i), r.length && t.push(r);
		}), t;
	}
	var Pe = class {
		constructor() {
			this._arr = [], this._keyIndices = /* @__PURE__ */ new Map();
		}
		size() {
			return this._arr.length;
		}
		keys() {
			return this._arr.map((e) => e.key);
		}
		has(e) {
			return this._keyIndices.has(String(e));
		}
		priority(e) {
			let n = this._keyIndices.get(String(e));
			if (n !== void 0) return this._arr[n].priority;
		}
		min() {
			if (this.size() === 0) throw new Error("Queue underflow");
			return this._arr[0].key;
		}
		add(e, n) {
			let t = this._keyIndices, r = String(e);
			if (!t.has(r)) {
				let o = this._arr, i = o.length;
				return t.set(r, i), o.push({
					key: r,
					priority: n
				}), this._decrease(i), !0;
			}
			return !1;
		}
		removeMin() {
			if (this.size() === 0) throw new Error("Queue underflow");
			this._swap(0, this._arr.length - 1);
			let e = this._arr.pop();
			return this._keyIndices.delete(e.key), this._heapify(0), e.key;
		}
		decrease(e, n) {
			let t = this._keyIndices.get(String(e));
			if (t === void 0) throw new Error(`Key not found: ${e}`);
			let r = this._arr[t].priority;
			if (n > r) throw new Error(`New priority is greater than current priority. Key: ${e} Old: ${r} New: ${n}`);
			this._arr[t].priority = n, this._decrease(t);
		}
		_heapify(e) {
			let n = this._arr, t = 2 * e, r = t + 1, o = e;
			t < n.length && (o = n[t].priority < n[o].priority ? t : o, r < n.length && (o = n[r].priority < n[o].priority ? r : o), o !== e && (this._swap(e, o), this._heapify(o)));
		}
		_decrease(e) {
			let n = this._arr, t = n[e].priority, r;
			for (; e !== 0 && (r = e >> 1, !(n[r].priority < t));) this._swap(e, r), e = r;
		}
		_swap(e, n) {
			let t = this._arr, r = this._keyIndices, o = t[e], i = t[n];
			t[e] = i, t[n] = o, r.set(i.key, e), r.set(o.key, n);
		}
	}, zn = () => 1;
	function U(e, n, t, r) {
		let o = function(i) {
			var s;
			return (s = e.outEdges(i)) != null ? s : [];
		};
		return Hn(e, String(n), t || zn, r || o);
	}
	function Hn(e, n, t, r) {
		let o = Object.create(null), i = new Pe(), s, a, d = function(l) {
			let u = l.v !== s ? l.v : l.w, c = o[u];
			if (!c) return;
			let f = t(l), h = a.distance + f;
			if (f < 0) throw new Error("dijkstra does not allow negative edge weights. Bad edge: " + l + " Weight: " + f);
			h < c.distance && (c.distance = h, c.predecessor = s, i.decrease(u, h));
		};
		for (e.nodes().forEach(function(l) {
			let u = l === n ? 0 : Number.POSITIVE_INFINITY;
			o[l] = {
				distance: u,
				predecessor: ""
			}, i.add(l, u);
		}); i.size() > 0;) {
			s = i.removeMin();
			let l = o[s];
			if (!l || l.distance === Number.POSITIVE_INFINITY) break;
			a = l, r(s).forEach(d);
		}
		return o;
	}
	function qn(e, n, t) {
		return e.nodes().reduce(function(r, o) {
			return r[o] = U(e, o, n, t), r;
		}, Object.create(null));
	}
	function Fe(e) {
		return De(e, (n, t) => {
			var r;
			(r = e.successors(t)) == null || r.forEach((o) => n(o));
		});
	}
	function $n(e) {
		return De(e, (n, t, r) => {
			var o;
			(o = e.nodeEdges(t)) == null || o.forEach((i) => {
				i !== r && n(i.v === t ? i.w : i.v, i);
			});
		});
	}
	function De(e, n) {
		let t = 0, r = [], o = /* @__PURE__ */ new Map(), i = [];
		function s(a, d) {
			let l = {
				onStack: !0,
				lowlink: t,
				index: t++
			};
			if (o.set(a, l), r.push(a), n((u, c) => {
				if (o.has(u)) {
					let f = o.get(u);
					f != null && f.onStack && (l.lowlink = Math.min(l.lowlink, f.index));
				} else {
					s(u, c);
					let f = o.get(u);
					f && (l.lowlink = Math.min(l.lowlink, f.lowlink));
				}
			}, a, d), l.lowlink === l.index) {
				let u = [], c;
				do {
					c = r.pop();
					let f = o.get(c);
					f && (f.onStack = !1), u.push(c);
				} while (a !== c);
				i.push(u);
			}
		}
		return e.nodes().forEach(function(a) {
			o.has(a) || s(a);
		}), i;
	}
	function Un(e) {
		let n;
		return e.isDirected() ? n = Fe(e) : n = $n(e), n.filter(function(t) {
			var r;
			let o = t[0];
			return o ? t.length > 1 || t.length === 1 && ((r = e.outEdges(o, o)) != null ? r : []).length > 0 : !1;
		});
	}
	var Jn = () => 1;
	function Kn(e, n, t) {
		return Qn(e, n || Jn, t || function(r) {
			var o;
			return (o = e.outEdges(r)) != null ? o : [];
		});
	}
	function Qn(e, n, t) {
		let r = Object.create(null), o = e.nodes();
		return o.forEach(function(i) {
			let s = Object.create(null);
			r[i] = s, s[i] = {
				distance: 0,
				predecessor: ""
			}, o.forEach(function(a) {
				i !== a && (s[a] = {
					distance: Number.POSITIVE_INFINITY,
					predecessor: ""
				});
			}), t(i).forEach(function(a) {
				let d = a.v === i ? a.w : a.v, l = n(a), u = s[d];
				(!u || l < u.distance) && (s[d] = {
					distance: l,
					predecessor: i
				});
			});
		}), o.forEach(function(i) {
			let s = r[i];
			s && o.forEach(function(a) {
				let d = r[a];
				d && o.forEach(function(l) {
					let u = d[i], c = s[l], f = d[l];
					if (u && c && f) {
						let h = u.distance + c.distance;
						h < f.distance && (f.distance = h, f.predecessor = c.predecessor);
					}
				});
			});
		}), r;
	}
	var J = class extends Error {
		constructor(e) {
			super(e), this.name = "CycleException";
		}
	};
	function Ae(e) {
		let n = /* @__PURE__ */ new Set(), t = /* @__PURE__ */ new Set(), r = [];
		function o(i) {
			var s;
			if (t.has(i)) throw new J();
			n.has(i) || (t.add(i), n.add(i), (s = e.predecessors(i)) == null || s.forEach(o), t.delete(i), r.push(i));
		}
		if (e.sinks().forEach(o), n.size !== e.nodeCount()) throw new J();
		return r;
	}
	function Zn(e) {
		if (e.isDirected()) {
			try {
				Ae(e);
			} catch (n) {
				if (n instanceof J) return !1;
				throw n;
			}
			return !0;
		}
		return et(e);
	}
	function et(e) {
		let n = /* @__PURE__ */ new Set();
		function t(r, o) {
			var i;
			n.add(r);
			for (let s of (i = e.nodeEdges(r)) != null ? i : []) {
				if (s === o) continue;
				let a = s.v === r ? s.w : s.v;
				if (n.has(a) || t(a, s)) return !0;
			}
			return !1;
		}
		for (let r of e.nodes()) if (!n.has(r) && t(r)) return !1;
		return !0;
	}
	function nt(e, n, t, r, o) {
		Array.isArray(n) || (n = [n]);
		let i = ((a) => {
			var d;
			return (d = e.isDirected() ? e.successors(a) : e.neighbors(a)) != null ? d : [];
		}), s = /* @__PURE__ */ new Set();
		return n.forEach(function(a) {
			if (!e.hasNode(a)) throw new Error("Graph does not have node: " + a);
			o = tt(a, t === "post", s, i, r, o);
		}), o;
	}
	function tt(e, n, t, r, o, i) {
		if (t.has(e)) return i;
		let s = [], a = (d) => {
			t.add(d), n || (i = o(i, d)), s.push({
				node: d,
				neighbors: r(d),
				next: 0
			});
		};
		for (a(e); s.length > 0;) {
			let d = s[s.length - 1];
			if (d.next < d.neighbors.length) {
				let l = d.neighbors[d.next++];
				t.has(l) || a(l);
			} else s.pop(), n && (i = o(i, d.node));
		}
		return i;
	}
	function Ve(e, n, t) {
		return nt(e, n, t, function(r, o) {
			return r.push(o), r;
		}, []);
	}
	function rt(e, n) {
		return Ve(e, n, "post");
	}
	function ot(e, n) {
		return Ve(e, n, "pre");
	}
	function it(e, n) {
		var t;
		let r = new K({ directed: !1 }), o = /* @__PURE__ */ new Map(), i = new Pe(), s;
		function a(u) {
			let c = u.v === s ? u.w : u.v, f = i.priority(c);
			if (f !== void 0) {
				let h = n(u);
				h < f && (o.set(c, s), i.decrease(c, h));
			}
		}
		if (e.nodeCount() === 0) return r;
		e.nodes().forEach(function(u) {
			i.add(u, Number.POSITIVE_INFINITY), r.setNode(u);
		});
		let d = e.nodes()[0];
		d !== void 0 && i.decrease(d, 0);
		let l = !1;
		for (; i.size() > 0;) {
			if (s = i.removeMin(), o.has(s)) r.setEdge(s, o.get(s));
			else {
				if (l) throw new Error("Input graph is not connected: " + e);
				l = !0;
			}
			(t = e.nodeEdges(s)) == null || t.forEach(a);
		}
		return r;
	}
	function st(e, n, t, r) {
		return at(e, n, t, r != null ? r : ((o) => {
			var i;
			return (i = e.outEdges(o)) != null ? i : [];
		}));
	}
	function at(e, n, t, r) {
		if (t === void 0) return U(e, n, t, r);
		let o = !1, i = e.nodes();
		for (let s = 0; s < i.length; s++) {
			let a = i[s];
			if (a === void 0) continue;
			let d = r(a);
			for (let l = 0; l < d.length; l++) {
				let u = d[l];
				u && t(u) < 0 && (o = !0);
			}
			if (o) return Ie(e, n, t, r);
		}
		return U(e, n, t, r);
	}
	var C = K;
	function I(e, n, t, r) {
		let o = r;
		for (; e.hasNode(o);) o = q(r);
		return t.dummy = n, e.setNode(o, t), o;
	}
	function Ye(e) {
		let n = new C().setGraph(e.graph());
		return e.nodes().forEach((t) => n.setNode(t, e.node(t))), e.edges().forEach((t) => {
			let r = n.edge(t.v, t.w) || {
				weight: 0,
				minlen: 1
			}, o = e.edge(t);
			n.setEdge(t.v, t.w, {
				weight: r.weight + o.weight,
				minlen: Math.max(r.minlen, o.minlen)
			});
		}), n;
	}
	function Q(e) {
		let n = new C({ multigraph: e.isMultigraph() }).setGraph(e.graph());
		return e.nodes().forEach((t) => {
			e.children(t).length || n.setNode(t, e.node(t));
		}), e.edges().forEach((t) => {
			n.setEdge(t, e.edge(t));
		}), n;
	}
	function ie(e, n) {
		let t = e.x, r = e.y, o = n.x - t, i = n.y - r, s = e.width / 2, a = e.height / 2;
		if (!o && !i) throw new Error("Not possible to find intersection inside of the rectangle");
		let d, l;
		return o === 0 || Math.abs(i) * s > Math.abs(o) * a ? (i < 0 && (a = -a), d = a * o / i, l = a) : (o < 0 && (s = -s), d = s, l = s * i / o), {
			x: t + d,
			y: r + l
		};
	}
	function P(e) {
		let n = D(ae(e) + 1).map(() => []);
		return e.nodes().forEach((t) => {
			let r = e.node(t), o = r.rank;
			o !== void 0 && (n[o] || (n[o] = []), n[o][r.order] = t);
		}), n;
	}
	function We(e) {
		let n = e.nodes().map((r) => {
			let o = e.node(r).rank;
			return o === void 0 ? Number.MAX_VALUE : o;
		}), t = R(Math.min, n);
		e.nodes().forEach((r) => {
			let o = e.node(r);
			Object.hasOwn(o, "rank") && (o.rank -= t);
		});
	}
	function Be(e) {
		let n = e.nodes().map((s) => e.node(s).rank).filter((s) => s !== void 0), t = R(Math.min, n), r = [];
		e.nodes().forEach((s) => {
			let a = e.node(s).rank - t;
			r[a] || (r[a] = []), r[a].push(s);
		});
		let o = 0, i = e.graph().nodeRankFactor;
		Array.from(r).forEach((s, a) => {
			s === void 0 && a % i !== 0 ? --o : s !== void 0 && o && s.forEach((d) => e.node(d).rank += o);
		});
	}
	function se(e, n, t, r) {
		let o = {
			width: 0,
			height: 0
		};
		return arguments.length >= 4 && (o.rank = t, o.order = r), I(e, "border", o, n);
	}
	function dt(e, n = Xe) {
		let t = [];
		for (let r = 0; r < e.length; r += n) {
			let o = e.slice(r, r + n);
			t.push(o);
		}
		return t;
	}
	var Xe = 65535;
	function R(e, n) {
		if (n.length > Xe) return e(...dt(n).map((r) => e(...r)));
		else return e(...n);
	}
	function ae(e) {
		let t = e.nodes().map((r) => {
			let o = e.node(r).rank;
			return o === void 0 ? Number.MIN_VALUE : o;
		});
		return R(Math.max, t);
	}
	function ze(e, n) {
		let t = {
			lhs: [],
			rhs: []
		};
		return e.forEach((r) => {
			n(r) ? t.lhs.push(r) : t.rhs.push(r);
		}), t;
	}
	function H(e, n) {
		return n();
	}
	var lt = 0;
	function q(e) {
		return e + ("" + ++lt);
	}
	function D(e, n, t = 1) {
		n ?? (n = e, e = 0);
		let r = (i) => i < n;
		t < 0 && (r = (i) => n < i);
		let o = [];
		for (let i = e; r(i); i += t) o.push(i);
		return o;
	}
	function W(e, n) {
		let t = {};
		for (let r of n) e[r] !== void 0 && (t[r] = e[r]);
		return t;
	}
	function B(e, n) {
		let t;
		return typeof n == "string" ? t = (r) => r[n] : t = n, Object.entries(e).reduce((r, [o, i]) => (r[o] = t(i, o), r), Object.create(null));
	}
	var V = "\0";
	function Z(e, n, t) {
		var l, u, c, f, h, p;
		if (!(e && n && t && n.dummy === "edge" && t.dummy === "edge" && n.edgeObj && t.edgeObj && Object.hasOwn(e, n.edgeObj.v) && e[n.edgeObj.v] && Object.hasOwn(e, t.edgeObj.v) && e[t.edgeObj.v] && Object.hasOwn(e, n.edgeObj.w) && e[n.edgeObj.w] && Object.hasOwn(e, t.edgeObj.w) && e[t.edgeObj.w])) return 0;
		let r = !0;
		n.edgeObj.w === t.edgeObj.w && (r = !1);
		let o = r ? ((u = (l = e[n.edgeObj.v]) == null ? void 0 : l.rank) != null ? u : NaN) + 1 : ((f = (c = e[n.edgeObj.w]) == null ? void 0 : c.rank) != null ? f : NaN) - 1, i = Object.entries(e).find((g) => {
			var y, L;
			return ((y = g[1].edgeObj) == null ? void 0 : y.v) === n.edgeObj.v && ((L = g[1].edgeObj) == null ? void 0 : L.w) === n.edgeObj.w && g[1].rank === o;
		}), s = Object.entries(e).find((g) => {
			var y, L;
			return ((y = g[1].edgeObj) == null ? void 0 : y.v) === t.edgeObj.v && ((L = g[1].edgeObj) == null ? void 0 : L.w) === t.edgeObj.w && g[1].rank === o;
		});
		if (!i || !s) return 0;
		let a = (h = i[1].order) != null ? h : NaN, d = (p = s[1].order) != null ? p : NaN;
		return isNaN(a - d) ? 0 : a - d;
	}
	var ue = class {
		constructor() {
			Te(this, "_sentinel");
			let n = {};
			n._next = n._prev = n, this._sentinel = n;
		}
		dequeue() {
			let n = this._sentinel, t = n._prev;
			if (t !== n) return He(t), t;
		}
		enqueue(n) {
			let t = this._sentinel;
			n._prev && n._next && He(n), n._next = t._next, t._next._prev = n, t._next = n, n._prev = t;
		}
		toString() {
			let n = [], t = this._sentinel, r = t._prev;
			for (; r !== t;) n.push(JSON.stringify(r, ut)), r = r._prev;
			return "[" + n.join(", ") + "]";
		}
	};
	function He(e) {
		e._prev._next = e._next, e._next._prev = e._prev, delete e._next, delete e._prev;
	}
	function ut(e, n) {
		if (e !== "_next" && e !== "_prev") return n;
	}
	var qe = ue;
	var ct = () => 1;
	function he(e, n) {
		if (e.nodeCount() <= 1) return [];
		let t = ht(e, n || ct);
		return ft(t.graph, t.buckets, t.zeroIdx).flatMap((o) => e.outEdges(o.v, o.w) || []);
	}
	function ft(e, n, t) {
		var a;
		let r = [], o = n[n.length - 1], i = n[0], s;
		for (; e.nodeCount();) {
			for (; s = i.dequeue();) ce(e, n, t, s);
			for (; s = o.dequeue();) ce(e, n, t, s);
			if (e.nodeCount()) {
				for (let d = n.length - 2; d > 0; --d) if (s = (a = n[d]) == null ? void 0 : a.dequeue(), s) {
					r = r.concat(ce(e, n, t, s, !0) || []);
					break;
				}
			}
		}
		return r;
	}
	function ce(e, n, t, r, o) {
		let i = [], s = o ? i : void 0;
		return (e.inEdges(r.v) || []).forEach((a) => {
			let d = e.edge(a), l = e.node(a.v);
			o && i.push({
				v: a.v,
				w: a.w
			}), l.out -= d, fe(n, t, l);
		}), (e.outEdges(r.v) || []).forEach((a) => {
			let d = e.edge(a), l = a.w, u = e.node(l);
			u.in -= d, fe(n, t, u);
		}), e.removeNode(r.v), s;
	}
	function ht(e, n) {
		let t = new C(), r = 0, o = 0;
		e.nodes().forEach((a) => {
			t.setNode(a, {
				v: a,
				in: 0,
				out: 0
			});
		}), e.edges().forEach((a) => {
			let d = t.edge(a.v, a.w) || 0, l = n(a), u = d + l;
			t.setEdge(a.v, a.w, u);
			let c = t.node(a.v), f = t.node(a.w);
			o = Math.max(o, c.out += l), r = Math.max(r, f.in += l);
		});
		let i = bt(o + r + 3).map(() => new qe()), s = r + 1;
		return t.nodes().forEach((a) => {
			fe(i, s, t.node(a));
		}), {
			graph: t,
			buckets: i,
			zeroIdx: s
		};
	}
	function fe(e, n, t) {
		var r, o, i;
		t.out ? t.in ? (i = e[t.out - t.in + n]) == null || i.enqueue(t) : (o = e[e.length - 1]) == null || o.enqueue(t) : (r = e[0]) == null || r.enqueue(t);
	}
	function bt(e) {
		let n = [];
		for (let t = 0; t < e; t++) n.push(t);
		return n;
	}
	function $e(e, n) {
		(e.graph().acyclicer === "greedy" ? he(e, r(e)) : gt(e, n != null ? n : null)).forEach((o) => {
			let i = e.edge(o);
			e.removeEdge(o), i.forwardName = o.name, i.reversed = !0, e.setEdge(o.w, o.v, i, q("rev"));
		});
		function r(o) {
			return (i) => o.edge(i).weight;
		}
	}
	function gt(e, n) {
		let t = [], r = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Set();
		function i(d) {
			o.has(d) || (o.add(d), r.add(d), e.outEdges(d).forEach((l) => {
				r.has(l.w) ? t.push(l) : i(l.w);
			}), r.delete(d));
		}
		function s(d) {
			var l;
			o.has(d) || (o.add(d), r.add(d), (l = e.outEdges(d)) == null || l.forEach((u) => {
				var c, f;
				r.has(u.w) || ((c = n.node(d)) == null ? void 0 : c.rank) > ((f = n.node(u.w)) == null ? void 0 : f.rank) && pt(e, u.w, u) ? t.push(u) : s(u.w);
			}), r.delete(d));
		}
		let a = i;
		return n && typeof n.node == "function" && (a = s), e.sources().forEach(a), e.nodes().forEach(a), t;
	}
	function Ue(e) {
		e.edges().forEach((n) => {
			let t = e.edge(n);
			if (t.reversed) {
				e.removeEdge(n);
				let r = t.forwardName;
				delete t.reversed, delete t.forwardName, e.setEdge(n.w, n.v, t, r);
			}
		});
	}
	function pt(e, n, t) {
		let r = /* @__PURE__ */ new Set();
		function o(i) {
			var s;
			if (e.sources().includes(i)) return !0;
			r.add(i);
			for (let a of (s = e.inEdges(i)) != null ? s : []) if (!(a.v === t.v && a.w === t.w) && !r.has(a.v) && o(a.v)) return !0;
			return !1;
		}
		return o(n);
	}
	function Je(e) {
		e.graph().dummyChains = [], e.edges().forEach((n) => Et(e, n));
	}
	function Et(e, n) {
		let t = n.v, r = e.node(t).rank, o = n.w, i = e.node(o).rank, s = n.name, a = e.edge(n), d = a.labelRank;
		if (i === r + 1) return;
		e.removeEdge(n);
		let l, u, c = 0;
		for (++r; r < i; ++c, ++r) a.points = [], u = {
			width: 0,
			height: 0,
			edgeLabel: a,
			edgeObj: n,
			rank: r
		}, l = I(e, "edge", u, "_d"), r === d && (u.width = a.width, u.height = a.height, u.dummy = "edge-label", u.labelpos = a.labelpos), e.setEdge(t, l, { weight: a.weight }, s), c === 0 && e.graph().dummyChains.push(l), t = l;
		e.setEdge(t, o, { weight: a.weight }, s);
	}
	function Ke(e) {
		e.graph().dummyChains.forEach((n) => {
			let t = e.node(n), r = t.edgeLabel, o;
			for (e.setEdge(t.edgeObj, r); t.dummy;) o = e.successors(n)[0], e.removeNode(n), r.points.push({
				x: t.x,
				y: t.y
			}), t.dummy === "edge-label" && (r.x = t.x, r.y = t.y, r.width = t.width, r.height = t.height), n = o, t = e.node(n);
		});
	}
	function $(e) {
		let n = /* @__PURE__ */ new Set();
		function t(r) {
			let o = e.node(r);
			if (n.has(r)) return o.rank;
			n.add(r);
			let i = e.outEdges(r), s = i ? i.map((d) => d == null ? Number.POSITIVE_INFINITY : t(d.w) - e.edge(d).minlen) : [], a = R(Math.min, s);
			return a === Number.POSITIVE_INFINITY && (a = 0), o.rank = a;
		}
		e.sources().forEach(t);
	}
	function A(e, n) {
		return e.node(n.w).rank - e.node(n.v).rank - e.edge(n).minlen;
	}
	var ee = yt;
	function yt(e) {
		let n = new C({ directed: !1 }), t = e.nodes();
		if (t.length === 0) throw new Error("Graph must have at least one node");
		let r = t[0], o = e.nodeCount();
		n.setNode(r, {});
		let i, s;
		for (; wt(n, e) < o && (i = Nt(n, e), !!i);) s = n.hasNode(i.v) ? A(e, i) : -A(e, i), Gt(n, e, s);
		return n;
	}
	function wt(e, n) {
		function t(r) {
			let o = n.nodeEdges(r);
			o && o.forEach((i) => {
				let s = i.v, a = r === s ? i.w : s;
				!e.hasNode(a) && !A(n, i) && (e.setNode(a, {}), e.setEdge(r, a, {}), t(a));
			});
		}
		return e.nodes().forEach(t), e.nodeCount();
	}
	function Nt(e, n) {
		return n.edges().reduce((r, o) => {
			let i = Number.POSITIVE_INFINITY;
			return e.hasNode(o.v) !== e.hasNode(o.w) && (i = A(n, o)), i < r[0] ? [i, o] : r;
		}, [Number.POSITIVE_INFINITY, null])[1];
	}
	function Gt(e, n, t) {
		e.nodes().forEach((r) => n.node(r).rank += t);
	}
	var { preorder: vt, postorder: kt } = z, Ze = Y;
	Y.initLowLimValues = ge;
	Y.initCutValues = be;
	Y.calcCutValue = en;
	Y.leaveEdge = tn;
	Y.enterEdge = rn;
	Y.exchangeEdges = on;
	function Y(e) {
		e = Ye(e), $(e);
		let n = ee(e);
		ge(n), be(n, e);
		let t, r;
		for (; t = tn(n);) r = rn(n, e, t), on(n, e, t, r);
	}
	function be(e, n) {
		let t = kt(e, e.nodes());
		t = t.slice(0, t.length - 1), t.forEach((r) => xt(e, n, r));
	}
	function xt(e, n, t) {
		let o = e.node(t).parent, i = e.edge(t, o);
		i.cutvalue = en(e, n, t);
	}
	function en(e, n, t) {
		let o = e.node(t).parent, i = !0, s = n.edge(t, o), a;
		s || (i = !1, s = n.edge(o, t)), a = s.weight;
		let d = n.inEdges(t) || [], l = n.outEdges(t) || [], u = d.length, c = u + l.length;
		for (let f = 0; f < c; f++) {
			let h = f < u ? d[f] : l[f - u], p = h.v === t;
			if (f >= u && h.w === t) continue;
			let g = p ? h.w : h.v;
			if (g !== o) {
				let y = p === i, L = n.edge(h).weight;
				a += y ? L : -L;
				let b = e.edge(t, g);
				if (b) {
					let E = b.cutvalue;
					a += y ? -E : E;
				}
			}
		}
		return a;
	}
	function ge(e, n) {
		arguments.length < 2 && (n = e.nodes()[0]), nn(e, /* @__PURE__ */ new Set(), 1, n);
	}
	function nn(e, n, t, r, o) {
		let i = t, s = e.node(r);
		n.add(r);
		let a = e.neighbors(r);
		return a && a.forEach((d) => {
			n.has(d) || (t = nn(e, n, t, d, r));
		}), s.low = i, s.lim = t++, o ? s.parent = o : delete s.parent, t;
	}
	function tn(e) {
		return e.edges().find((n) => e.edge(n).cutvalue < 0);
	}
	function rn(e, n, t) {
		let r = t.v, o = t.w;
		n.hasEdge(r, o) || (r = t.w, o = t.v);
		let i = e.node(r), s = e.node(o), a = i, d = !1;
		return i.lim > s.lim && (a = s, d = !0), n.edges().filter((u) => d === Qe(e, e.node(u.v), a) && d !== Qe(e, e.node(u.w), a)).reduce((u, c) => A(n, c) < A(n, u) ? c : u);
	}
	function on(e, n, t, r) {
		let o = t.v, i = t.w;
		e.removeEdge(o, i), e.setEdge(r.v, r.w, {}), ge(e), be(e, n), Ot(e, n);
	}
	function Ot(e, n) {
		let t = e.nodes().find((o) => !e.node(o).parent);
		if (!t) return;
		let r = vt(e, [t]);
		r = r.slice(1), r.forEach((o) => {
			let s = e.node(o).parent, a = n.edge(o, s), d = !1;
			a || (a = n.edge(s, o), d = !0), n.node(o).rank = n.node(s).rank + (d ? a.minlen : -a.minlen);
		});
	}
	function Qe(e, n, t) {
		return t.low <= n.lim && n.lim <= t.lim;
	}
	var an = _t;
	function _t(e) {
		let n = e.graph().ranker;
		if (typeof n == "function") return n(e);
		switch (n) {
			case "network-simplex":
				sn(e);
				break;
			case "tight-tree":
				Ct(e);
				break;
			case "longest-path":
				jt(e);
				break;
			case "none": break;
			default: sn(e);
		}
	}
	var jt = $;
	function Ct(e) {
		$(e), ee(e);
	}
	function sn(e) {
		Ze(e);
	}
	var dn = Tt;
	function Tt(e) {
		let n = Mt(e), t = e.graph();
		if (!Array.isArray(t.dummyChains)) return;
		t.dummyChains.forEach((o) => {
			let i = e.node(o), s = i.edgeObj, a = St(e, n, s.v, s.w), d = a.path, l = a.lca, u = 0, c = d[u], f = !0;
			for (; o !== s.w;) {
				if (i = e.node(o), f) {
					for (; (c = d[u]) !== l && e.node(c).maxRank < i.rank;) u++;
					c === l && (f = !1);
				}
				if (!f) {
					for (; u < d.length - 1 && e.node(d[u + 1]).minRank <= i.rank;) u++;
					c = d[u];
				}
				c !== void 0 && e.setParent(o, c), o = e.successors(o)[0];
			}
		});
	}
	function St(e, n, t, r) {
		let o = [], i = [], s = Math.min(n.get(t).low, n.get(r).low), a = Math.max(n.get(t).lim, n.get(r).lim), d;
		d = t;
		do
			d = e.parent(d), o.push(d);
		while (d && (n.get(d).low > s || a > n.get(d).lim));
		let l = d, u = r;
		for (; (u = e.parent(u)) !== l;) i.push(u);
		return {
			path: o.concat(i.reverse()),
			lca: l
		};
	}
	function Mt(e) {
		let n = /* @__PURE__ */ new Map(), t = 0;
		function r(o) {
			let i = t;
			e.children(o).forEach(r), n.set(o, {
				low: i,
				lim: t++
			});
		}
		return e.children(V).forEach(r), n;
	}
	function ln(e) {
		let n = I(e, "root", {}, "_root"), t = Rt(e), r = Array.from(t.values()), o = R(Math.max, r) - 1, i = 2 * o + 1;
		e.graph().nestingRoot = n, e.edges().forEach((a) => e.edge(a).minlen *= i);
		let s = It(e) + 1;
		e.children(V).forEach((a) => {
			un(e, n, i, s, o, t, a);
		}), e.graph().nodeRankFactor = i;
	}
	function un(e, n, t, r, o, i, s) {
		var c;
		let a = e.children(s);
		if (!a.length) {
			s !== n && e.setEdge(n, s, {
				weight: 0,
				minlen: t
			});
			return;
		}
		let d = se(e, "_bt"), l = se(e, "_bb"), u = e.node(s);
		e.setParent(d, s), u.borderTop = d, e.setParent(l, s), u.borderBottom = l, a.forEach((f) => {
			var b;
			un(e, n, t, r, o, i, f);
			let h = e.node(f), p = h.borderTop ? h.borderTop : f, g = h.borderBottom ? h.borderBottom : f, y = h.borderTop ? r : 2 * r, L = p !== g ? 1 : o - ((b = i.get(s)) != null ? b : 0) + 1;
			e.setEdge(d, p, {
				weight: y,
				minlen: L,
				nestingEdge: !0
			}), e.setEdge(g, l, {
				weight: y,
				minlen: L,
				nestingEdge: !0
			});
		}), e.parent(s) || e.setEdge(n, d, {
			weight: 0,
			minlen: o + ((c = i.get(s)) != null ? c : 0)
		});
	}
	function Rt(e) {
		let n = /* @__PURE__ */ new Map();
		function t(r, o) {
			let i = e.children(r);
			i && i.length && i.forEach((s) => t(s, o + 1)), n.set(r, o);
		}
		return e.children(V).forEach((r) => t(r, 1)), n;
	}
	function It(e) {
		return e.edges().reduce((n, t) => n + e.edge(t).weight, 0);
	}
	function cn(e) {
		let n = e.graph();
		e.removeNode(n.nestingRoot), delete n.nestingRoot, e.edges().forEach((t) => {
			e.edge(t).nestingEdge && e.removeEdge(t);
		});
	}
	var hn = Ft;
	function Ft(e) {
		function n(t) {
			let r = e.children(t), o = e.node(t);
			if (r.length && r.forEach(n), o && Object.hasOwn(o, "minRank")) {
				o.borderLeft = [], o.borderRight = [];
				for (let i = o.minRank, s = o.maxRank + 1; i < s; ++i) fn(e, "borderLeft", "_bl", t, o, i), fn(e, "borderRight", "_br", t, o, i);
			}
		}
		e.children(V).forEach(n);
	}
	function fn(e, n, t, r, o, i) {
		let s = {
			width: 0,
			height: 0,
			rank: i,
			borderType: n
		}, a = o[n][i - 1], d = I(e, "border", s, t);
		o[n][i] = d, e.setParent(d, r), a && e.setEdge(a, d, { weight: 1 });
	}
	function gn(e) {
		var t;
		let n = (t = e.graph().rankdir) == null ? void 0 : t.toLowerCase();
		(n === "lr" || n === "rl") && mn(e);
	}
	function pn(e) {
		var t;
		let n = (t = e.graph().rankdir) == null ? void 0 : t.toLowerCase();
		(n === "bt" || n === "rl") && Dt(e), (n === "lr" || n === "rl") && (At(e), mn(e));
	}
	function mn(e) {
		e.nodes().forEach((n) => bn(e.node(n))), e.edges().forEach((n) => bn(e.edge(n)));
	}
	function bn(e) {
		let n = e.width;
		e.width = e.height, e.height = n;
	}
	function Dt(e) {
		e.nodes().forEach((n) => pe(e.node(n))), e.edges().forEach((n) => {
			var r;
			let t = e.edge(n);
			(r = t.points) == null || r.forEach(pe), Object.hasOwn(t, "y") && pe(t);
		});
	}
	function pe(e) {
		e.y = -e.y;
	}
	function At(e) {
		e.nodes().forEach((n) => me(e.node(n))), e.edges().forEach((n) => {
			var r;
			let t = e.edge(n);
			(r = t.points) == null || r.forEach(me), Object.hasOwn(t, "x") && me(t);
		});
	}
	function me(e) {
		let n = e.x;
		e.x = e.y, e.y = n;
	}
	function Ee(e, n = null) {
		let t = /* @__PURE__ */ new Set(), r = e.nodes().filter((u) => !e.children(u).length), o = r.map((u) => e.node(u).rank), s = D(R(Math.max, o) + 1).map(() => []);
		function a(u) {
			if (t.has(u)) return;
			t.add(u);
			let c = e.node(u);
			s[c.rank].push(u);
			let f = e.successors(u);
			f && [...f].sort((p, g) => l(p, g)).forEach(a);
		}
		r.sort((u, c) => e.node(u).rank - e.node(c).rank).forEach(a);
		function l(u, c) {
			return Z(n, e.node(u), e.node(c));
		}
		return s;
	}
	function Le(e, n) {
		let t = 0;
		for (let r = 1; r < n.length; ++r) t += Yt(e, n[r - 1], n[r]);
		return t;
	}
	function Yt(e, n, t) {
		let r = /* @__PURE__ */ new Map();
		t.forEach((l, u) => r.set(l, u));
		let o = n.flatMap((l) => {
			let u = e.outEdges(l);
			return u ? u.map((c) => ({
				pos: r.get(c.w),
				weight: e.edge(c).weight
			})).sort((c, f) => c.pos - f.pos) : [];
		}), i = 1;
		for (; i < t.length;) i <<= 1;
		let s = 2 * i - 1;
		i -= 1;
		let a = new Array(s).fill(0), d = 0;
		return o.forEach((l) => {
			let u = l.pos + i;
			a[u] += l.weight;
			let c = 0;
			for (; u > 0;) u % 2 && (c += a[u + 1]), u = u - 1 >> 1, a[u] += l.weight;
			d += l.weight * c;
		}), d;
	}
	function ye(e, n = []) {
		return n.map((t) => {
			let r = e.inEdges(t);
			if (!r || !r.length) return { v: t };
			{
				let o = r.reduce((i, s) => {
					let a = e.edge(s), d = e.node(s.v);
					return {
						sum: i.sum + a.weight * d.order,
						weight: i.weight + a.weight
					};
				}, {
					sum: 0,
					weight: 0
				});
				return {
					v: t,
					barycenter: o.sum / o.weight,
					weight: o.weight
				};
			}
		});
	}
	function we(e, n) {
		let t = /* @__PURE__ */ new Map();
		e.forEach((o, i) => {
			let s = {
				indegree: 0,
				in: [],
				out: [],
				vs: [o.v],
				i
			};
			o.barycenter !== void 0 && (s.barycenter = o.barycenter, s.weight = o.weight), t.set(o.v, s);
		}), n.edges().forEach((o) => {
			let i = t.get(o.v), s = t.get(o.w);
			i !== void 0 && s !== void 0 && (s.indegree++, i.out.push(s));
		});
		return Wt(Array.from(t.values()).filter((o) => !o.indegree));
	}
	function Wt(e) {
		let n = [];
		function t(o) {
			return (i) => {
				i.merged || (i.barycenter === void 0 || o.barycenter === void 0 || i.barycenter >= o.barycenter) && Bt(o, i);
			};
		}
		function r(o) {
			return (i) => {
				i.in.push(o), --i.indegree === 0 && e.push(i);
			};
		}
		for (; e.length;) {
			let o = e.pop();
			n.push(o), o.in.reverse().forEach(t(o)), o.out.forEach(r(o));
		}
		return n.filter((o) => !o.merged).map((o) => W(o, [
			"vs",
			"i",
			"barycenter",
			"weight"
		]));
	}
	function Bt(e, n) {
		let t = 0, r = 0;
		e.weight && (t += e.barycenter * e.weight, r += e.weight), n.weight && (t += n.barycenter * n.weight, r += n.weight), e.vs = n.vs.concat(e.vs), e.barycenter = t / r, e.weight = r, e.i = Math.min(n.i, e.i), n.merged = !0;
	}
	function Ne(e, n, t, r, o) {
		let i = Object.create(null), s = null, a = null, d = o;
		typeof n == "boolean" ? (d = n, i = Object.create(null)) : n && (i = n, s = t != null ? t : null, a = r != null ? r : null);
		let l = ze(e, (L) => Object.hasOwn(L, "barycenter")), u = l.lhs, c = l.rhs.sort((L, b) => b.i - L.i), f = [], h = 0, p = 0, g = 0;
		u.sort(Xt(a, s, !!d));
		for (let [L, b] of Object.entries(i)) {
			let E = u.findIndex((m) => m.vs[0] === L);
			u.splice(E + 1, 0, b);
		}
		g = En(f, c, g), u.forEach((L) => {
			g += L.vs.length, f.push(L.vs), h += L.barycenter * L.weight, p += L.weight, g = En(f, c, g);
		});
		let y = { vs: f.flat(1) };
		return p && (y.barycenter = h / p, y.weight = p), y;
	}
	function En(e, n, t) {
		let r;
		for (; n.length && (r = n[n.length - 1]).i <= t;) n.pop(), e.push(r.vs), t++;
		return t;
	}
	function Xt(e, n, t) {
		return (r, o) => {
			if (r.barycenter < o.barycenter) return -1;
			if (r.barycenter > o.barycenter) return 1;
			if (e && (typeof r.vs[0] == "string" || typeof o.vs[0] == "string")) {
				let a = Z(n, e.node(r.vs[0]), e.node(o.vs[0]));
				if (a !== 0) return a;
			}
			return t ? o.i - r.i : r.i - o.i;
		};
	}
	function ne(e, n, t, r, o) {
		var y, L, b, E, m, N, _, j, k, T, M;
		let i = null, s = o;
		typeof r == "boolean" ? (s = r, i = null) : r !== void 0 && (i = r);
		let a = e.children(n), d = e.node(n), l = d ? d.borderLeft : void 0, u = d ? d.borderRight : void 0, c = /* @__PURE__ */ new Map();
		l && (a = a.filter((G) => G !== l && G !== u));
		let f = ye(e, a);
		f.forEach((G) => {
			if (e.children(G.v).length) {
				let x = ne(e, G.v, t, i, s);
				c.set(G.v, x), Object.hasOwn(x, "barycenter") && Ht(G, x);
			}
		});
		let h = we(f, t);
		zt(h, c);
		let p = Object.create(null);
		for (let G = 0; G < h.length; G++) for (let x = G + 1; x < h.length; x++) if (!(!h[G] || !h[x] || !((y = h[G]) != null && y.barycenter) || !((L = h[x]) != null && L.barycenter)) && ((b = h[G]) == null ? void 0 : b.barycenter) === h[x].barycenter) {
			let S = (m = (E = h[G]) == null ? void 0 : E.vs[0]) != null ? m : "", v = (_ = (N = h[x]) == null ? void 0 : N.vs[0]) != null ? _ : "", w = e.node(S), O = e.node(v);
			if (w.dummy === "edge" && O.dummy === "edge" && ((j = w.edgeObj) == null ? void 0 : j.v) === ((k = O.edgeObj) == null ? void 0 : k.v) && ((T = w.edgeObj) == null ? void 0 : T.w) === ((M = O.edgeObj) == null ? void 0 : M.w)) if (w.edgeLabel.reversed) {
				p[v] = h[G], h.splice(G, 1), G--;
				break;
			} else p[S] || (p[S] = h[x], h.splice(x, 1), x--);
		}
		let g = Ne(h, p, i, e, s);
		if (l && u) {
			g.vs = [
				l,
				g.vs,
				u
			].flat(1);
			let G = e.predecessors(l);
			if (G && G.length) {
				let x = e.node(G[0]), S = e.predecessors(u), v = e.node(S[0]);
				Object.hasOwn(g, "barycenter") || (g.barycenter = 0, g.weight = 0), g.barycenter = (g.barycenter * g.weight + x.order + v.order) / (g.weight + 2), g.weight += 2;
			}
		}
		return g;
	}
	function zt(e, n) {
		e.forEach((t) => {
			t.vs = t.vs.flatMap((r) => {
				let o = n.get(r);
				return o ? o.vs : r;
			});
		});
	}
	function Ht(e, n) {
		e.barycenter !== void 0 ? (e.barycenter = (e.barycenter * e.weight + n.barycenter * n.weight) / (e.weight + n.weight), e.weight += n.weight) : (e.barycenter = n.barycenter, e.weight = n.weight);
	}
	function Ge(e, n, t, r) {
		r || (r = e.nodes());
		let o = qt(e), i = new C({ compound: !0 }).setGraph({ root: o }).setDefaultNodeLabel((s) => e.node(s));
		return r.forEach((s) => {
			let a = e.node(s), d = e.parent(s);
			if (a.rank === n || a.minRank <= n && n <= a.maxRank) {
				i.setNode(s), i.setParent(s, d || o);
				let l = e[t](s);
				l && l.forEach((u) => {
					let c = u.v === s ? u.w : u.v, f = i.edge(c, s), h = f !== void 0 ? f.weight : 0;
					i.setEdge(c, s, { weight: e.edge(u).weight + h });
				}), Object.hasOwn(a, "minRank") && i.setNode(s, {
					borderLeft: a.borderLeft[n],
					borderRight: a.borderRight[n]
				});
			}
		}), i;
	}
	function qt(e) {
		let n;
		for (; e.hasNode(n = q("_root")););
		return n;
	}
	function ve(e, n, t) {
		let r = /* @__PURE__ */ new Map(), o;
		t.forEach((i) => {
			let s = e.parent(i), a, d;
			for (; s;) {
				if (a = e.parent(s), a ? (d = r.get(a), r.set(a, s)) : (d = o, o = s), d && d !== s) {
					n.setEdge(d, s);
					return;
				}
				s = a;
			}
		});
	}
	function te(e, n = {}, t = null) {
		if (typeof n.customOrder == "function") {
			n.customOrder(e, te);
			return;
		}
		let r = ae(e), o = Ln(e, D(1, r + 1), "inEdges"), i = Ln(e, D(r, -1, -1), "outEdges"), s = Ee(e, t);
		if (yn(e, s), n.disableOptimalOrderHeuristic) return;
		let a = Number.POSITIVE_INFINITY, d, l = n.constraints || [];
		for (let u = 0, c = 0; c < 4; ++u, ++c) {
			$t(u % 2 ? o : i, u % 4 >= 2, l, t), s = P(e);
			let f = Le(e, s);
			f < a ? (c = 0, d = Object.assign({}, s), a = f) : f === a && (d = structuredClone(s));
		}
		yn(e, d);
	}
	function Ln(e, n, t) {
		let r = /* @__PURE__ */ new Map(), o = (i, s) => {
			r.has(i) || r.set(i, []), r.get(i).push(s);
		};
		for (let i of e.nodes()) {
			let s = e.node(i);
			if (typeof s.rank == "number" && o(s.rank, i), typeof s.minRank == "number" && typeof s.maxRank == "number") for (let a = s.minRank; a <= s.maxRank; a++) a !== s.rank && o(a, i);
		}
		return n.map(function(i) {
			return Ge(e, i, t, r.get(i) || []);
		});
	}
	function $t(e, n, t, r) {
		let o = new C();
		e.forEach(function(i) {
			t.forEach((d) => o.setEdge(d.left, d.right));
			let a = ne(i, i.graph().root, o, r, n);
			a.vs.forEach((d, l) => i.node(d).order = l), ve(i, o, a.vs);
		});
	}
	function yn(e, n) {
		Object.values(n).forEach((t) => t.forEach((r, o) => e.node(r).order = o));
	}
	function Ut(e, n) {
		let t = Object.create(null);
		function r(o, i) {
			let s = 0, a = 0, d = o.length, l = i[i.length - 1];
			return i.forEach((u, c) => {
				let f = Kt(e, u), h = f ? e.node(f).order : d;
				(f || u === l) && (i.slice(a, c + 1).forEach((p) => {
					let g = e.predecessors(p);
					g && g.forEach((y) => {
						let L = e.node(y), b = L.order;
						(b < s || h < b) && !(L.dummy && e.node(p).dummy) && Nn(t, y, p);
					});
				}), a = c + 1, s = h);
			}), i;
		}
		return n.length && n.reduce(r), t;
	}
	function Jt(e, n) {
		let t = Object.create(null);
		function r(a) {
			var d;
			return ((d = e.node(a)) == null ? void 0 : d.dummy) === "border";
		}
		if (!e.nodes().some(r)) return t;
		function i(a, d, l, u, c) {
			D(d, l).forEach((f) => {
				let h = a[f];
				if (h !== void 0 && e.node(h).dummy) {
					let p = e.predecessors(h);
					p && p.forEach((g) => {
						if (g === void 0) return;
						let y = e.node(g);
						y.dummy && (y.order < u || y.order > c) && Nn(t, g, h);
					});
				}
			});
		}
		function s(a, d) {
			let l = -1, u = -1, c = 0;
			return d.forEach((f, h) => {
				if (r(f)) {
					let p = e.predecessors(f);
					if (p && p.length) {
						let g = p[0];
						if (g === void 0) return;
						u = e.node(g).order, i(d, c, h, l, u), c = h, l = u;
					}
				}
				i(d, c, d.length, u, a.length);
			}), d;
		}
		return n.length && n.reduce(s), t;
	}
	function Kt(e, n) {
		if (e.node(n).dummy) {
			let t = e.predecessors(n);
			if (t) return t.find((r) => e.node(r).dummy);
		}
	}
	function Nn(e, n, t) {
		if (n > t) {
			let o = n;
			n = t, t = o;
		}
		let r = Object.hasOwn(e, n) ? e[n] : void 0;
		r || (r = Object.create(null), Object.defineProperty(e, n, {
			value: r,
			writable: !0,
			enumerable: !0,
			configurable: !0
		})), r[t] = !0;
	}
	function Qt(e, n, t) {
		if (n > t) {
			let o = n;
			n = t, t = o;
		}
		let r = Object.hasOwn(e, n) ? e[n] : void 0;
		return r !== void 0 && Object.hasOwn(r, t);
	}
	function Zt(e, n, t, r, o) {
		let i = Object.create(null), s = Object.create(null), a = /* @__PURE__ */ new Map();
		return n.forEach((d) => {
			d.forEach((l, u) => {
				i[l] = l, s[l] = l, a.set(l, u);
			});
		}), n.forEach((d) => {
			let l = -1, u = -1, c = !1, f = d, h = d.findIndex((p) => (o == null ? void 0 : o.includes(p)) || wn(p, e, o));
			h > 0 && (f = [
				d[h],
				...d.slice(0, h),
				...d.slice(h + 1)
			], c = !0), f.forEach((p) => {
				let g = r(p);
				if (g && g.length) {
					o != null && o.includes(p) && (g = g.filter((b) => wn(b, e, o)));
					let y = g.sort((b, E) => {
						let m = a.get(b), N = a.get(E);
						return (m !== void 0 ? m : 0) - (N !== void 0 ? N : 0);
					}), L = (y.length - 1) / 2;
					for (let b = Math.floor(L), E = Math.ceil(L); b <= E; ++b) {
						let m = y[b];
						if (m === void 0) continue;
						let N = a.get(m);
						if (N !== void 0 && s[p] === p && l < N && N !== u && !Qt(t, p, m)) {
							let _ = i[m];
							_ !== void 0 && (s[m] = p, s[p] = i[p] = _, l = N, c && (l = -1, u = N, c = !1));
						}
					}
				}
			});
		}), {
			root: i,
			align: s
		};
	}
	function er(e, n, t, r, o = !1) {
		let i = Object.create(null), s = nr(e, n, t, o), a = o ? "borderLeft" : "borderRight";
		function d(h, p) {
			let g = s.nodes().slice(), y = /* @__PURE__ */ new Set(), L = g.pop();
			for (; L;) {
				if (y.has(L)) h(L);
				else {
					y.add(L), g.push(L);
					for (let b of p(L)) g.push(b);
				}
				L = g.pop();
			}
		}
		function l(h) {
			let p = s.inEdges(h);
			p ? i[h] = p.reduce((g, y) => {
				var E;
				let L = (E = i[y.v]) != null ? E : 0, b = s.edge(y);
				return Math.max(g, L + (b !== void 0 ? b : 0));
			}, 0) : i[h] = 0;
		}
		function u(h) {
			let p = s.outEdges(h), g = Number.POSITIVE_INFINITY;
			p && (g = p.reduce((L, b) => {
				let E = i[b.w], m = s.edge(b);
				return Math.min(L, (E !== void 0 ? E : 0) - (m !== void 0 ? m : 0));
			}, Number.POSITIVE_INFINITY));
			let y = e.node(h);
			g !== Number.POSITIVE_INFINITY && y.borderType !== a && (i[h] = Math.max(i[h] !== void 0 ? i[h] : 0, g));
		}
		function c(h) {
			return s.predecessors(h) || [];
		}
		function f(h) {
			return s.successors(h) || [];
		}
		return d(l, c), d(u, f), Object.keys(r).forEach((h) => {
			var g;
			let p = Object.hasOwn(t, h) ? t[h] : void 0;
			p !== void 0 && (i[h] = (g = i[p]) != null ? g : 0);
		}), i;
	}
	function nr(e, n, t, r) {
		let o = new C(), i = e.graph(), s = ir(i.nodesep, i.edgesep, r);
		return n.forEach((a) => {
			let d;
			a.forEach((l) => {
				let u = Object.hasOwn(t, l) ? t[l] : void 0;
				if (u !== void 0) {
					if (o.setNode(u), d !== void 0) {
						let c = Object.hasOwn(t, d) ? t[d] : void 0;
						if (c !== void 0) {
							let f = o.edge(c, u);
							o.setEdge(c, u, Math.max(s(e, l, d), f || 0));
						}
					}
					d = l;
				}
			});
		}), o;
	}
	function tr(e, n) {
		return Object.values(n).reduce((t, r) => {
			let o = Number.NEGATIVE_INFINITY, i = Number.POSITIVE_INFINITY;
			Object.entries(r).forEach(([a, d]) => {
				let l = sr(e, a) / 2;
				o = Math.max(d + l, o), i = Math.min(d - l, i);
			});
			let s = o - i;
			return s < t[0] && (t = [s, r]), t;
		}, [Number.POSITIVE_INFINITY, null])[1];
	}
	function rr(e, n) {
		let t = Object.values(n), r = R(Math.min, t), o = R(Math.max, t);
		["u", "d"].forEach((i) => {
			["l", "r"].forEach((s) => {
				let a = i + s, d = e[a];
				if (!d || d === n) return;
				let l = Object.values(d), u = r - R(Math.min, l);
				s !== "l" && (u = o - R(Math.max, l)), u && (e[a] = B(d, (c) => c + u));
			});
		});
	}
	function or(e, n = void 0) {
		let t = e.ul;
		return t ? B(t, (r, o) => {
			var s, a;
			if (n) {
				let l = e[n.toLowerCase()];
				if (l && Object.hasOwn(l, o) && l[o] !== void 0) return l[o];
			}
			let i = Object.values(e).map((d) => {
				let l = Object.hasOwn(d, o) ? d[o] : void 0;
				return l !== void 0 ? l : 0;
			}).sort((d, l) => d - l);
			return (((s = i[1]) != null ? s : 0) + ((a = i[2]) != null ? a : 0)) / 2;
		}) : Object.create(null);
	}
	function Gn(e, n) {
		let t = P(e), r = Object.assign(Ut(e, t), Jt(e, t)), o = {}, i;
		["u", "d"].forEach((a) => {
			i = a === "u" ? t : Object.values(t).reverse(), ["l", "r"].forEach((d) => {
				d === "r" && (i = i.map((f) => Object.values(f).reverse()));
				let u = Zt(e, i, r, (f) => (a === "u" ? e.predecessors(f) : e.successors(f)) || [], n), c = er(e, i, u.root, u.align, d === "r");
				d === "r" && (c = B(c, (f) => -f)), o[a + d] = c;
			});
		});
		return rr(o, tr(e, o)), or(o, e.graph().align);
	}
	function ir(e, n, t) {
		return (r, o, i) => {
			let s = r.node(o), a = r.node(i), d = 0, l;
			if (d += s.width / 2, Object.hasOwn(s, "labelpos")) switch (s.labelpos.toLowerCase()) {
				case "l":
					l = -s.width / 2;
					break;
				case "r": l = s.width / 2;
			}
			if (l && (d += t ? l : -l), l = void 0, d += (s.dummy ? n : e) / 2, d += (a.dummy ? n : e) / 2, d += a.width / 2, Object.hasOwn(a, "labelpos")) switch (a.labelpos.toLowerCase()) {
				case "l":
					l = a.width / 2;
					break;
				case "r": l = -a.width / 2;
			}
			return l && (d += t ? l : -l), d;
		};
	}
	function sr(e, n) {
		return e.node(n).width;
	}
	function wn(e, n, t) {
		var s;
		if (!t) return !1;
		let r = (s = n.node(e)) == null ? void 0 : s.edgeObj;
		if (!r || n.node(e).edgeLabel.reversed) return !1;
		let o = t.indexOf(r == null ? void 0 : r.v), i = t.indexOf(r == null ? void 0 : r.w);
		return o !== -1 && i !== -1 && o === (i + 1) % t.length || o === (i - 1) % t.length;
	}
	function vn(e, n) {
		e = Q(e), ar(e), Object.entries(Gn(e, n)).forEach(([t, r]) => e.node(t).x = r);
	}
	function ar(e) {
		let n = P(e), t = e.graph(), r = t.ranksep, o = t.rankalign, i = 0;
		n.forEach((s) => {
			let a = s.reduce((d, l) => {
				var c;
				let u = (c = e.node(l).height) != null ? c : 0;
				return d > u ? d : u;
			}, 0);
			s.forEach((d) => {
				let l = e.node(d);
				o === "top" ? l.y = i + l.height / 2 : o === "bottom" ? l.y = i + a - l.height / 2 : l.y = i + a / 2;
			}), i += a + r;
		});
	}
	var kn = /* @__PURE__ */ new WeakMap();
	function Oe(e, n = {}) {
		return Sn(e, H, n), e;
	}
	function xn(e, n, t) {
		let r = n;
		for (; r !== void 0;) {
			let o = e.parent(r);
			if (o === t) return r;
			r = o;
		}
	}
	function Sn(e, n, t) {
		var L;
		let r = e.nodes().filter((b) => e.children(b).length), o = /* @__PURE__ */ new Map();
		r.forEach((b) => {
			let E = e.node(b);
			if (E && E.rankdir) {
				let m = new C({
					multigraph: !0,
					compound: !0
				});
				m.setGraph({ rankdir: E.rankdir });
				let N = e.children(b);
				N.forEach((v) => {
					let w = { ...e.node(v) };
					m.setNode(v, w);
					let O = e.parent(v);
					O && O !== b && N.includes(O) && m.setParent(v, O);
				});
				let _ = /* @__PURE__ */ new Set();
				e.edges().forEach((v) => {
					let w = xn(e, v.v, b), O = xn(e, v.w, b);
					if (w === v.v && O === v.w) m.setEdge(v, { ...e.edge(v) });
					else if (w && O && w !== O) {
						let je = `${w}\0${O}`;
						_.has(je) || (_.add(je), m.setEdge(w, O, { ...e.edge(v) }));
					}
				}), Sn(m, n, t);
				let j = Tn(m);
				_n(j, n, t, null), jn(m, j);
				let k = 1 / 0, T = 1 / 0, M = -1 / 0, G = -1 / 0;
				m.nodes().forEach((v) => {
					if (v === b) return;
					let w = m.node(v);
					w && typeof w.x == "number" && typeof w.y == "number" && typeof w.width == "number" && typeof w.height == "number" && (k = Math.min(k, w.x - w.width / 2), M = Math.max(M, w.x + w.width / 2), T = Math.min(T, w.y - w.height / 2), G = Math.max(G, w.y + w.height / 2));
				}), (!isFinite(k) || !isFinite(T) || !isFinite(M) || !isFinite(G)) && (k = T = 0, M = G = 0);
				let x = M - k, S = G - T;
				o.set(b, {
					minX: k,
					minY: T,
					maxX: M,
					maxY: G,
					width: x,
					height: S,
					offsetX: k,
					offsetY: T
				}), E._dagreClusterSubgraph = m;
			}
		});
		let i = [], s = (b) => {
			let E = [], m = (e.children(b) || []).filter((N) => N !== b);
			for (; m.length > 0;) {
				let N = m.shift();
				E.push(N), (e.children(N) || []).filter((_) => _ !== N).forEach((_) => m.push(_));
			}
			return E;
		}, a = /* @__PURE__ */ new Map();
		r.forEach((b) => {
			let E = e.node(b);
			E && E.rankdir && o.has(b) && a.set(b, (e.children(b) || []).filter((m) => m !== b));
		});
		let d = new Set([...a.values()].flat()), l = /* @__PURE__ */ new Map();
		a.forEach((b, E) => {
			d.has(E) || l.set(E, s(E));
		});
		let u = new Set([...l.values()].flat()), c = (b) => {
			for (let [E, m] of l) if (m.includes(b)) return E;
			return b;
		}, f = [];
		e.edges().forEach((b) => {
			(u.has(b.v) || u.has(b.w)) && f.push({
				edge: b,
				label: e.edge(b)
			});
		});
		let h = /* @__PURE__ */ new Map();
		u.forEach((b) => {
			let E = e.parent(b);
			h.set(b, typeof E == "string" ? E : void 0);
		}), l.forEach((b, E) => {
			let m = e.node(E), N = [];
			b.forEach((k) => {
				let T = e.node(k);
				T && (N.push({
					id: k,
					node: T,
					parent: h.get(k)
				}), e.removeNode(k));
			});
			let _ = f.filter(({ edge: k }) => b.includes(k.v) || b.includes(k.w)), j = o.get(E);
			m && (i.push({
				clusterId: E,
				subgraph: m._dagreClusterSubgraph,
				bounds: j,
				children: b,
				removedNodes: N,
				removedEdges: _
			}), m.width = j.width, m.height = j.height);
		});
		let p = /* @__PURE__ */ new Set();
		f.forEach(({ edge: b, label: E }) => {
			let m = c(b.v), N = c(b.w);
			if (m !== N && e.hasNode(m) && e.hasNode(N)) {
				let _ = `${m}\0${N}`;
				!p.has(_) && !e.hasEdge(m, N) && (p.add(_), e.setEdge(m, N, {
					...E,
					width: 0,
					height: 0
				}));
			}
		});
		let g = Tn(e), y = _n(g, n, t, (L = kn.get(e)) != null ? L : null);
		kn.set(e, y), jn(e, g), p.forEach((b) => {
			let E = b.indexOf("\0"), m = b.slice(0, E), N = b.slice(E + 1);
			e.hasEdge(m, N) && e.removeEdge(m, N);
		}), i.forEach(({ clusterId: b, subgraph: E, bounds: m, removedNodes: N, removedEdges: _ }) => {
			var x, S;
			let j = e.node(b), k = (x = j == null ? void 0 : j.x) != null ? x : 0, T = (S = j == null ? void 0 : j.y) != null ? S : 0, M = (m.minX + m.maxX) / 2, G = (m.minY + m.maxY) / 2;
			N.forEach(({ id: v, node: w, parent: O }) => {
				e.setNode(v, w), O !== void 0 && e.setParent(v, O);
			}), _.forEach(({ edge: v, label: w }) => {
				e.setEdge(v, w);
			}), E.nodes().forEach((v) => {
				if (v === b) return;
				let w = E.node(v), O = e.node(v);
				O && w && typeof w.x == "number" && typeof w.y == "number" && (O.x = k + (w.x - M), O.y = T + (w.y - G));
			}), On(e, E, k - M, T - G), delete j._dagreClusterSubgraph;
		}), r.forEach((b) => {
			var N, _;
			let E = e.node(b), m = o.get(b);
			if (E && E.rankdir && E._dagreClusterSubgraph && m) {
				let j = E._dagreClusterSubgraph, k = (N = E.x) != null ? N : 0, T = (_ = E.y) != null ? _ : 0, M = (m.minX + m.maxX) / 2, G = (m.minY + m.maxY) / 2;
				j.nodes().forEach((x) => {
					if (x === b) return;
					let S = j.node(x), v = e.node(x);
					if (v && S && typeof S.x == "number" && typeof S.y == "number") {
						let w = S.x - M, O = S.y - G;
						v.x = k + w, v.y = T + O;
					}
				}), On(e, j, k - M, T - G), delete E._dagreClusterSubgraph;
			}
		});
	}
	function On(e, n, t, r) {
		n.edges().forEach((o) => {
			if (!e.hasEdge(o)) return;
			let i = n.edge(o), s = e.edge(o);
			s.points = i.points.map((a) => ({
				x: a.x + t,
				y: a.y + r
			})), Object.hasOwn(i, "x") && (s.x = i.x + t, s.y = i.y + r);
		});
	}
	function _n(e, n, t, r = null) {
		var d, l;
		let o = (t == null ? void 0 : t.useDynamic) !== !1, i = o && (d = r == null ? void 0 : r.graph) != null ? d : null, s = o && (l = r == null ? void 0 : r.rawNodes) != null ? l : null;
		n("    makeSpaceForEdgeLabels", () => gr(e)), n("    removeSelfEdges", () => vr(e)), n("    acyclic", () => $e(e, i)), n("    nestingGraph.run", () => ln(e)), n("    rank", () => an(Q(e))), n("    injectEdgeLabelProxies", () => pr(e)), n("    removeEmptyRanks", () => Be(e)), n("    nestingGraph.cleanup", () => cn(e)), n("    normalizeRanks", () => We(e)), n("    assignRankMinMax", () => mr(e)), n("    removeEdgeLabelProxies", () => Er(e)), n("    normalize.run", () => Je(e)), n("    parentDummyChains", () => dn(e)), n("    addBorderSegments", () => hn(e)), n("    order", () => te(e, t, s)), n("    insertSelfEdges", () => kr(e)), n("    adjustCoordinateSystem", () => gn(e)), n("    position", () => vn(e, t.corePath)), n("    positionSelfEdges", () => xr(e));
		let a = Object.assign(Object.create(null), JSON.parse(JSON.stringify(e._nodes)));
		return n("    removeBorderNodes", () => Gr(e)), n("    normalize.undo", () => Ke(e)), n("    fixupEdgeLabelCoords", () => wr(e)), n("    undoCoordinateSystem", () => pn(e)), n("    translateGraph", () => Lr(e)), n("    assignNodeIntersects", () => yr(e)), n("    reversePoints", () => Nr(e)), n("    acyclic.undo", () => Ue(e)), {
			graph: e,
			rawNodes: a
		};
	}
	function jn(e, n) {
		e.nodes().forEach((t) => {
			let r = e.node(t), o = n.node(t);
			r && (r.x = o.x, r.y = o.y, r.order = o.order, r.rank = o.rank, n.children(t).length && (r.width = o.width, r.height = o.height));
		}), e.edges().forEach((t) => {
			let r = e.edge(t), o = n.edge(t);
			r.points = o.points, Object.hasOwn(o, "x") && (r.x = o.x, r.y = o.y);
		}), e.graph().width = n.graph().width, e.graph().height = n.graph().height;
	}
	var dr = [
		"nodesep",
		"edgesep",
		"ranksep",
		"marginx",
		"marginy"
	], lr = {
		ranksep: 50,
		edgesep: 20,
		nodesep: 50,
		rankdir: "TB",
		rankalign: "center"
	}, ur = [
		"acyclicer",
		"ranker",
		"rankdir",
		"align",
		"rankalign"
	], cr = [
		"width",
		"height",
		"rank"
	], Cn = {
		width: 0,
		height: 0
	}, fr = [
		"minlen",
		"weight",
		"width",
		"height",
		"labeloffset"
	], hr = {
		minlen: 1,
		weight: 1,
		width: 0,
		height: 0,
		labeloffset: 10,
		labelpos: "r"
	}, br = ["labelpos"];
	function Tn(e) {
		let n = new C({
			multigraph: !0,
			compound: !0
		}), t = xe(e.graph());
		return n.setGraph(Object.assign({}, lr, ke(t, dr), W(t, ur))), e.nodes().forEach((r) => {
			let i = ke(xe(e.node(r)), cr);
			Object.keys(Cn).forEach((a) => {
				i[a] === void 0 && (i[a] = Cn[a]);
			}), n.setNode(r, i);
			let s = e.parent(r);
			s !== void 0 && n.setParent(r, s);
		}), e.edges().forEach((r) => {
			let o = xe(e.edge(r));
			n.setEdge(r, Object.assign({}, hr, ke(o, fr), W(o, br)));
		}), n;
	}
	function gr(e) {
		let n = e.graph();
		n.ranksep /= 2, e.edges().forEach((t) => {
			var o;
			let r = e.edge(t);
			r.minlen *= 2, ((o = r.labelpos) != null ? o : "r").toLowerCase() !== "c" && (n.rankdir === "TB" || n.rankdir === "BT" ? r.width += r.labeloffset : r.height += r.labeloffset);
		});
	}
	function pr(e) {
		e.edges().forEach((n) => {
			let t = e.edge(n);
			if (t.width && t.height) {
				let r = e.node(n.v);
				I(e, "edge-proxy", {
					rank: (e.node(n.w).rank - r.rank) / 2 + r.rank,
					e: n
				}, "_ep");
			}
		});
	}
	function mr(e) {
		let n = 0;
		e.nodes().forEach((t) => {
			let r = e.node(t);
			r.borderTop && (r.minRank = e.node(r.borderTop).rank, r.maxRank = e.node(r.borderBottom).rank, n = Math.max(n, r.maxRank));
		}), e.graph().maxRank = n;
	}
	function Er(e) {
		e.nodes().forEach((n) => {
			let t = e.node(n);
			if (t.dummy === "edge-proxy") {
				let r = t;
				e.edge(r.e).labelRank = t.rank, e.removeNode(n);
			}
		});
	}
	function Lr(e) {
		let n = Number.POSITIVE_INFINITY, t = 0, r = Number.POSITIVE_INFINITY, o = 0, i = e.graph(), s = i.marginx || 0, a = i.marginy || 0;
		function d(l) {
			let u = l.x, c = l.y, f = l.width, h = l.height;
			n = Math.min(n, u - f / 2), t = Math.max(t, u + f / 2), r = Math.min(r, c - h / 2), o = Math.max(o, c + h / 2);
		}
		e.nodes().forEach((l) => d(e.node(l))), e.edges().forEach((l) => {
			let u = e.edge(l);
			Object.hasOwn(u, "x") && d(u);
		}), n -= s, r -= a, e.nodes().forEach((l) => {
			let u = e.node(l);
			u.x -= n, u.y -= r;
		}), e.edges().forEach((l) => {
			let u = e.edge(l);
			u.points.forEach((c) => {
				c.x -= n, c.y -= r;
			}), Object.hasOwn(u, "x") && (u.x -= n), Object.hasOwn(u, "y") && (u.y -= r);
		}), i.width = t - n + s, i.height = o - r + a;
	}
	function yr(e) {
		e.edges().forEach((n) => {
			if (n.v === n.w) return;
			let t = e.edge(n), r = e.node(n.v), o = e.node(n.w), i, s;
			t.points ? (i = t.points[0], s = t.points[t.points.length - 1]) : (t.points = [], i = o, s = r), t.points.unshift(ie(r, i)), t.points.push(ie(o, s));
		});
	}
	function wr(e) {
		e.edges().forEach((n) => {
			let t = e.edge(n);
			if (Object.hasOwn(t, "x")) switch ((t.labelpos === "l" || t.labelpos === "r") && (t.width -= t.labeloffset), t.labelpos) {
				case "l":
					t.x -= t.width / 2 + t.labeloffset;
					break;
				case "r": t.x += t.width / 2 + t.labeloffset;
			}
		});
	}
	function Nr(e) {
		e.edges().forEach((n) => {
			let t = e.edge(n);
			t.reversed && t.points.reverse();
		});
	}
	function Gr(e) {
		e.nodes().forEach((n) => {
			if (e.children(n).length) {
				let t = e.node(n), r = e.node(t.borderTop), o = e.node(t.borderBottom), i = e.node(t.borderLeft[t.borderLeft.length - 1]), s = e.node(t.borderRight[t.borderRight.length - 1]);
				t.width = Math.abs(s.x - i.x), t.height = Math.abs(o.y - r.y), t.x = i.x + t.width / 2, t.y = r.y + t.height / 2;
			}
		}), e.nodes().forEach((n) => {
			e.node(n).dummy === "border" && e.removeNode(n);
		});
	}
	function vr(e) {
		e.edges().forEach((n) => {
			if (n.v === n.w) {
				let t = e.node(n.v);
				t.selfEdges || (t.selfEdges = []), t.selfEdges.push({
					e: n,
					label: e.edge(n)
				}), e.removeEdge(n);
			}
		});
	}
	function kr(e) {
		P(e).forEach((t) => {
			let r = 0;
			t.forEach((o, i) => {
				let s = e.node(o);
				typeof s.rank != "number" && (s.rank = 0), s.order = i + r, (s.selfEdges || []).forEach((a) => {
					I(e, "selfedge", {
						width: a.label.width,
						height: a.label.height,
						rank: s.rank,
						order: i + ++r,
						e: a.e,
						edgeLabel: a.label
					}, "_se"), (!Array.isArray(a.label.points) || a.label.points.length !== 7) && (a.label.points = [
						{
							x: 0,
							y: -10
						},
						{
							x: 0,
							y: -10
						},
						{
							x: 0,
							y: 0
						},
						{
							x: 0,
							y: 10
						},
						{
							x: 0,
							y: 10
						},
						{
							x: 0,
							y: 0
						},
						{
							x: 0,
							y: 0
						}
					]);
				}), delete s.selfEdges;
			});
		});
	}
	function xr(e) {
		e.nodes().forEach((n) => {
			let t = e.node(n), r = (o) => typeof o == "number" && isFinite(o);
			if (t.dummy === "selfedge") {
				let o = t, i = e.node(o.e.v), s = r(i == null ? void 0 : i.x) ? i.x : 0, a = r(i == null ? void 0 : i.y) ? i.y : 0, d = r(i == null ? void 0 : i.width) ? i.width : 0, l = r(i == null ? void 0 : i.height) ? i.height : 0, u = r(t.x) ? t.x : s, c = r(t.y) ? t.y : a, f = d / 2, h = l / 2;
				o.edgeLabel.points = [
					{
						x: u + f,
						y: c - h
					},
					{
						x: u + f,
						y: c - h
					},
					{
						x: u,
						y: c
					},
					{
						x: u - f,
						y: c + h
					},
					{
						x: u - f,
						y: c + h
					},
					{
						x: u,
						y: c
					},
					{
						x: u,
						y: c
					}
				], o.edgeLabel.x = u, o.edgeLabel.y = c, e.setEdge(o.e, o.edgeLabel), e.removeNode(n);
			} else t && Array.isArray(t.selfEdges) && t.selfEdges.forEach((o) => {
				if (!Array.isArray(o.label.points) || o.label.points.length !== 7) {
					let i = r(t.x) ? t.x : 0, s = r(t.y) ? t.y : 0, a = r(t.width) ? t.width : 0, d = r(t.height) ? t.height : 0, l = a / 2, u = d / 2;
					o.label.points = [
						{
							x: i + l,
							y: s - u
						},
						{
							x: i + l,
							y: s - u
						},
						{
							x: i,
							y: s
						},
						{
							x: i - l,
							y: s + u
						},
						{
							x: i - l,
							y: s + u
						},
						{
							x: i,
							y: s
						},
						{
							x: i,
							y: s
						}
					];
				}
			});
		});
	}
	function ke(e, n) {
		return B(W(e, n), Number);
	}
	function xe(e) {
		let n = Object.create(null);
		return e && Object.entries(e).forEach(([t, r]) => {
			typeof t == "string" && (t = t.toLowerCase()), n[t] = r;
		}), n;
	}
	/*! For license information please see dagre.esm.js.LEGAL.txt */
	// src/records/canvas/layout/direction.ts
	/** The side that a line leaves on its way, and the one it arrives at. */
	var flow = {
		TB: ["bottom", "top"],
		BT: ["top", "bottom"],
		LR: ["right", "left"],
		RL: ["left", "right"]
	};
	/** The way that most of the lines go already. */
	var directionOf = (edges) => {
		return Object.keys(flow).map((direction) => {
			const [out, into] = flow[direction];
			return {
				direction,
				count: edges.filter(({ fromSide, toSide }) => fromSide === out && toSide === into).length
			};
		}).reduce((most, one) => one.count > most.count ? one : most).direction;
	};
	// src/records/canvas/layout/parts.ts
	/** The innermost group that each node lies in. */
	var parentsOf = (nodes) => {
		const groups = nodes.filter(isGroup).toSorted((a, b) => a.width * a.height - b.width * b.height);
		return new Map(nodes.map((node) => [node.id, groups.find((group) => group !== node && isWithin(node, group) && (!isGroup(node) || node.width * node.height < group.width * group.height))?.id]));
	};
	/** Parts the nodes into those that lines or groups hold together. */
	var partsOf = (nodes, edges, parents) => {
		const head = new Map(nodes.map(({ id }) => [id, id]));
		const find = (id) => {
			let top = id;
			while (head.get(top) !== top) top = head.get(top);
			head.set(id, top);
			return top;
		};
		for (const { fromNode, toNode } of edges) head.set(find(fromNode), find(toNode));
		for (const [id, parent] of parents) if (parent) head.set(find(id), find(parent));
		const parts = /* @__PURE__ */ new Map();
		for (const node of nodes) {
			const top = find(node.id);
			parts.set(top, [...parts.get(top) ?? [], node]);
		}
		return parts;
	};
	/** About how many rows each line goes down, which is what makes a layout take long. */
	var spansOf = (nodes, edges) => {
		const rows = new Map(nodes.map(({ id }) => [id, 0]));
		const waiting = new Map(nodes.map(({ id }) => [id, 0]));
		const out = new Map(nodes.map(({ id }) => [id, []]));
		for (const { fromNode, toNode } of edges) {
			if (fromNode === toNode) continue;
			out.get(fromNode).push(toNode);
			waiting.set(toNode, waiting.get(toNode) + 1);
		}
		while (waiting.size > 0) {
			let next = waiting.keys().next().value;
			for (const [id, count] of waiting) if (count === 0) {
				next = id;
				break;
			}
			waiting.delete(next);
			for (const to of out.get(next)) {
				const count = waiting.get(to);
				if (count === void 0) continue;
				waiting.set(to, count - 1);
				rows.set(to, Math.max(rows.get(to), rows.get(next) + 1));
			}
		}
		return new Map(edges.map((edge) => [edge, Math.abs(rows.get(edge.toNode) - rows.get(edge.fromNode))]));
	};
	/** The most rows that all lines of one part may cross. What people draw has some hundreds. */
	var MOST_ROWS_CROSSED = 3e3;
	/** The lines that the layout sees to, the short ones first, so that no text can hold the window. The others go straight. */
	var withinReason = (nodes, edges) => {
		const spans = spansOf(nodes, edges);
		let left = MOST_ROWS_CROSSED;
		return new Set(edges.toSorted((a, b) => spans.get(a) - spans.get(b)).filter((edge) => (left -= spans.get(edge)) >= 0));
	};
	// src/records/canvas/layout/arrange-part.ts
	/** The most bends that the core takes for one line. */
	var MOST_BENDS = 20;
	/** The room in a group around what is in it. */
	var MARGIN = 28;
	/** Lays out nodes that hang together, from the corner of the board. */
	var arrangePart = (nodes, edges, parents, direction) => {
		const graph = new C({
			compound: true,
			multigraph: true
		});
		const hasEnds = edges.some(({ fromLabel, toLabel }) => fromLabel || toLabel);
		graph.setGraph({
			rankdir: direction,
			nodesep: 44,
			edgesep: 24,
			ranksep: hasEnds ? 84 : 64
		});
		const full = new Set(parents.values());
		const boxes = new Map(nodes.map((node) => [node.id, node]));
		for (const { id, width, height } of nodes) graph.setNode(id, full.has(id) ? {} : {
			width,
			height
		});
		for (const { id } of nodes) {
			const parent = parents.get(id);
			if (parent) graph.setParent(id, parent);
		}
		const standIn = (id, end) => {
			if (!full.has(id)) return id;
			const inside = nodes.filter((node) => parents.get(node.id) === id);
			const ids = new Set(inside.map((node) => node.id));
			const own = edges.filter(({ fromNode, toNode }) => ids.has(fromNode) && ids.has(toNode));
			const at = inside.filter((node) => own.every((edge) => edge[end] !== node.id || edge.fromNode === edge.toNode));
			const best = at.length > 0 ? at : inside;
			return standIn(best[Math.floor(best.length / 2)].id, end);
		};
		const isUnder = (id, group) => {
			const parent = parents.get(id);
			return parent !== void 0 && (parent === group || isUnder(parent, group));
		};
		/** Not from a group to what is in it, or to itself. */
		const isLed = ({ fromNode, toNode }) => !isUnder(fromNode, toNode) && !isUnder(toNode, fromNode) && !(fromNode === toNode && full.has(fromNode));
		const near = withinReason(nodes, edges);
		const led = new Set(edges.filter((edge) => near.has(edge) && isLed(edge)));
		for (const { id, fromNode, toNode, label } of led) {
			const words = wrapped(label, 200);
			graph.setEdge(standIn(fromNode, "fromNode"), standIn(toNode, "toNode"), label ? {
				width: words.width + 24,
				height: words.height + 10,
				labelpos: "c"
			} : {
				width: 0,
				height: 0
			}, id);
		}
		Oe(graph);
		const placed = /* @__PURE__ */ new Map();
		const put = (id) => {
			const before = placed.get(id);
			if (before) return before;
			const node = boxes.get(id);
			const { x, y } = graph.node(id);
			let box = {
				x: x - node.width / 2,
				y: y - node.height / 2,
				width: node.width,
				height: node.height
			};
			if (full.has(id)) {
				const inside = nodes.filter((node) => parents.get(node.id) === id);
				const all = boundsOf(inside.map((node) => put(node.id)));
				const above = inside.some((node) => isGroup(node)) ? 56 : MARGIN;
				box = {
					x: all.x - MARGIN,
					y: all.y - above,
					width: all.width + 56,
					height: all.height + above + MARGIN
				};
			}
			placed.set(id, box);
			return box;
		};
		for (const { id } of nodes) put(id);
		const [out, into] = flow[direction];
		const isUpright = out === "bottom" || out === "top";
		const isForward = (from, to) => {
			const middle = (box) => isUpright ? box.y + box.height / 2 : box.x + box.width / 2;
			const by = middle(to) - middle(from);
			return direction === "TB" || direction === "LR" ? by >= 0 : by <= 0;
		};
		const leaves = [...placed].filter(([id]) => !full.has(id)).map(([, box]) => box);
		return {
			placed,
			edges: edges.map((edge) => {
				const { id, fromNode, toNode } = edge;
				const from = placed.get(fromNode);
				const to = placed.get(toNode);
				if (fromNode === toNode) {
					const side = isUpright ? "right" : "bottom";
					return {
						...edge,
						fromSide: side,
						toSide: side,
						bends: []
					};
				}
				const isBack = !isForward(from, to);
				const [fromSide, toSide] = isBack ? [into, out] : [out, into];
				const next = {
					...edge,
					fromSide,
					toSide,
					bends: []
				};
				if (!led.has(edge) || full.has(fromNode) || full.has(toNode)) return next;
				const bends = bendsOf(graph.edge(standIn(fromNode, "fromNode"), standIn(toNode, "toNode"), id), leaves, isUpright, edge.label);
				if (!isBack) return {
					...next,
					bends
				};
				const across = (point) => isUpright ? point.x : point.y;
				const [before, after] = isUpright ? ["left", "right"] : ["top", "bottom"];
				const mean = [from, to].map(middleOf).map(across);
				const isAfter = bends.every((bend) => 2 * across(bend) > mean[0] + mean[1]);
				const side = isAfter ? after : before;
				if (!bends.every((bend) => [from, to].every((box) => {
					const edge = across(pointOn(box, side));
					return isAfter ? across(bend) > edge + 8 : across(bend) < edge - 8;
				}))) return {
					...next,
					bends
				};
				return {
					...next,
					fromSide: side,
					toSide: side,
					bends
				};
			})
		};
	};
	/**
	* Where a line bends on its way. Beside the nodes that it passes it has two bends, before and after them, and goes
	* straight between these. Its label is on the one in the middle.
	*/
	var bendsOf = ({ x, y, points }, nodes, isUpright, label) => {
		const near = (one, other) => Math.abs(one - other) < 1;
		const bends = points.slice(1, -1).flatMap((point) => {
			if (label && near(point.x, x) && near(point.y, y)) return [point];
			const row = nodes.filter((node) => isUpright ? near(node.y + node.height / 2, point.y) : near(node.x + node.width / 2, point.x));
			if (row.length === 0) return [];
			const half = Math.max(...row.map((node) => isUpright ? node.height : node.width)) / 2;
			const by = (isUpright ? points[0].y > points.at(-1).y : points[0].x > points.at(-1).x) ? -half : half;
			return isUpright ? [{
				x: point.x,
				y: point.y - by
			}, {
				x: point.x,
				y: point.y + by
			}] : [{
				x: point.x - by,
				y: point.y
			}, {
				x: point.x + by,
				y: point.y
			}];
		});
		const over = Math.max(0, Math.ceil((bends.length - MOST_BENDS) / 2));
		return bends.slice(over, bends.length - over).map(({ x, y }) => ({
			x: Math.round(x),
			y: Math.round(y)
		}));
	};
	// src/records/canvas/layout/layout.ts
	/** Puts parts beside and below each other, in rows of about the form of a screen. */
	var pack = (boxes) => {
		const gap = 80;
		const area = boxes.reduce((sum, { width, height }) => sum + (width + gap) * (height + gap), 0);
		const most = Math.max(...boxes.map(({ width }) => width), Math.sqrt(area) * 1.5);
		let x = 0;
		let y = 0;
		let high = 0;
		return boxes.map(({ width, height }) => {
			if (x > 0 && x + width > most) {
				x = 0;
				y += high + gap;
				high = 0;
			}
			const spot = {
				x,
				y
			};
			x += width + gap;
			high = Math.max(high, height);
			return spot;
		});
	};
	/** Lays out whole nodes and the lines between them, each part that hangs together by itself. */
	var arrangeAll = ({ nodes, edges }, parents, direction) => {
		const sorted = [...partsOf(nodes, edges, parents).values()].map((nodes) => {
			const ids = new Set(nodes.map(({ id }) => id));
			const part = arrangePart(nodes, edges.filter(({ fromNode }) => ids.has(fromNode)), parents, direction);
			return {
				...part,
				box: boundsOf([...part.placed.values()])
			};
		}).toSorted((a, b) => Number(b.placed.size > 1) - Number(a.placed.size > 1));
		const spots = pack(sorted.map(({ box }) => box));
		const places = /* @__PURE__ */ new Map();
		const lines = /* @__PURE__ */ new Map();
		sorted.forEach(({ placed: own, edges, box }, index) => {
			const by = {
				x: spots[index].x - box.x,
				y: spots[index].y - box.y
			};
			for (const [id, at] of own) places.set(id, {
				...at,
				x: at.x + by.x,
				y: at.y + by.y
			});
			for (const edge of edges) lines.set(edge.id, {
				...edge,
				bends: edge.bends.map(({ x, y }) => ({
					x: Math.round(x + by.x),
					y: Math.round(y + by.y)
				}))
			});
		});
		return {
			nodes: nodes.map((node) => placed(node, places.get(node.id))),
			edges: edges.map((edge) => lines.get(edge.id))
		};
	};
	/** Lays out a diagram that has no places yet. `parents` has the group of each node that is in one. */
	var laidOut = (diagram, parents, direction) => arrangeAll(diagram, parents, direction);
	/** The nodes that a layout of the chosen ones arranges: those with what is in them, or all when none is chosen. */
	var arranged = ({ nodes }, ids) => ids.size > 0 ? withContents(nodes, ids) : new Set(nodes.map(({ id }) => id));
	/** Arranges the chosen nodes anew, or all of them, where they are now. The way of their lines stays. */
	var tidied = (canvas, ids) => {
		const all = arranged(canvas, ids);
		const some = {
			nodes: canvas.nodes.filter(({ id }) => all.has(id)),
			edges: canvas.edges.filter(({ fromNode, toNode }) => all.has(fromNode) && all.has(toNode))
		};
		if (some.nodes.length < 2) return canvas;
		const next = arrangeAll({
			nodes: some.nodes.toSorted((a, b) => a.y - b.y || a.x - b.x),
			edges: some.edges
		}, parentsOf(some.nodes), directionOf(some.edges));
		const before = boundsOf(some.nodes);
		const after = boundsOf(next.nodes);
		const inside = move(next, all, {
			x: before.x - after.x,
			y: before.y - after.y
		});
		const nodes = new Map(inside.nodes.map((node) => [node.id, node]));
		const edges = new Map(inside.edges.map((edge) => [edge.id, edge]));
		return {
			...canvas,
			nodes: canvas.nodes.map((node) => nodes.get(node.id) ?? node),
			edges: canvas.edges.map((edge) => {
				const own = edges.get(edge.id);
				if (own) return own;
				return all.has(edge.fromNode) || all.has(edge.toNode) ? {
					...edge,
					bends: []
				} : edge;
			})
		};
	};
	// src/records/canvas/changes/part-kinds.ts
	var colourOf = (color) => color === "none" ? null : color;
	var ends$2 = {
		none: "none",
		arrow: "arrow",
		open: "open",
		triangle: "triangle",
		diamond: "diamond",
		hollow_diamond: "hollowDiamond",
		one: "one",
		zero_or_one: "zeroOrOne",
		one_or_more: "oneOrMore",
		zero_or_more: "zeroOrMore"
	};
	/** Whether a part is no shape of a diagram. */
	var isPlain = (kind) => [
		"card",
		"page",
		"item",
		"group"
	].includes(kind);
	var shapeOf = (kind) => kind === "table" ? "entity" : kind === "use_case" ? "useCase" : kind;
	/** What only some shapes have, or why this one has it not. */
	var rowsOf = (shape, { stereotype, fields, methods }) => {
		if (fields && !hasRows(shape)) throw new ChangeError("Only a class and a table have `fields`.");
		if (methods && shape !== "class") throw new ChangeError("Only a class has `methods`.");
		if (stereotype && shape !== "class") throw new ChangeError("Only a class has a `stereotype`.");
		return {
			...stereotype != null && { stereotype },
			...fields && { fields },
			...methods && { methods }
		};
	};
	/** Refuses the rows of a class or a table for any other part. */
	var refuseRows = ({ fields, methods, stereotype }) => {
		if (fields || methods || stereotype) throw new ChangeError("Only a class and a table have rows.");
	};
	// src/records/canvas/changes/added/line-words.ts
	/** What is said of a line, as the canvas keeps it. */
	var lineWords = (line) => ({
		...line.label != null && { label: line.label },
		...line.from_label != null && { fromLabel: line.from_label },
		...line.to_label != null && { toLabel: line.to_label },
		...line.from_end && { fromEnd: ends$2[line.from_end] },
		...line.to_end && { toEnd: ends$2[line.to_end] },
		...line.dashed != null && { style: line.dashed ? "dashed" : "solid" },
		...line.color && { colour: colourOf(line.color) }
	});
	// src/records/canvas/changes/new-node.ts
	/** The size of a card that shows its text whole, unless it is long: then it scrolls, as one of the person does. */
	var cardSize = (text) => {
		const width = text.length > 160 ? 380 : firstSize.text.width;
		const { height } = wrapped(text, width - 44);
		const high = Math.ceil((height * 1.25 + 32) / 20) * 20;
		return {
			width,
			height: Math.min(600, Math.max(80, high))
		};
	};
	/** Refuses what only a part of another kind has. */
	var refuseOfOthers = ({ kind, around, paper, item }) => {
		if (around && kind !== "group") throw new ChangeError("Only a group is drawn `around` others.");
		if (paper && kind !== "page") throw new ChangeError("Only a page has `paper`.");
		if (item && kind !== "item") throw new ChangeError("Only a part of the kind “item” shows an `item`.");
	};
	/** A part that is new on a canvas, at no place yet. */
	var nodeOf = (part, id) => {
		const { kind, text } = part;
		const base = {
			id,
			x: 0,
			y: 0,
			colour: colourOf(part.color ?? "none")
		};
		const words = text ?? "";
		refuseOfOthers(part);
		if (!isPlain(kind)) {
			const shape = shapeOf(kind);
			const own = {
				...emptyShape(shape),
				name: words,
				...rowsOf(shape, part)
			};
			return {
				...base,
				...own,
				...fitted(own)
			};
		}
		refuseRows(part);
		switch (kind) {
			case "card": return {
				type: "text",
				...base,
				...cardSize(words),
				text: words
			};
			case "page": return {
				type: "page",
				...base,
				...firstSize.page,
				paper: part.paper ?? "dark",
				text: words
			};
			case "group": return {
				type: "group",
				...base,
				...firstSize.group,
				label: words
			};
			case "item":
				if (!part.item) throw new ChangeError("A part of the kind “item” names its `item`.");
				return {
					type: "item",
					...base,
					...firstSize.item,
					itemId: part.item
				};
		}
	};
	// src/records/canvas/changes/added/plan.ts
	/** Finds out what new parts belong to, by the keys that they were named with, and refuses what makes no sense. */
	var planOf = (canvas, parts, newId) => {
		const there = new Map(canvas.nodes.map((node) => [node.id, node]));
		const keys = /* @__PURE__ */ new Map();
		for (const { key } of parts) {
			if (keys.has(key) || there.has(key)) throw new ChangeError(`Two parts have the key “${key}”.`);
			keys.set(key, newId());
		}
		const idOf = (name) => {
			const id = keys.get(name) ?? (there.has(name) ? name : void 0);
			if (!id) throw new ChangeError(`“${name}” is neither the key of a new part nor the id of one on this canvas.`);
			return id;
		};
		const nodes = new Map(parts.map((part) => {
			const id = keys.get(part.key);
			return [id, nodeOf(part, id)];
		}));
		const nodeAt = (id) => nodes.get(id) ?? there.get(id);
		const parents = /* @__PURE__ */ new Map();
		/** The groups that are drawn around what is there, once that has its place. */
		const frames = /* @__PURE__ */ new Map();
		for (const { key, group, around } of parts) {
			const id = keys.get(key);
			if (around?.length) {
				const other = around.find((name) => !there.has(name));
				if (other !== void 0) throw new ChangeError(`“${other}” is no part of this canvas. What is new goes into a group by its \`group\`.`);
				frames.set(id, around);
			}
			if (group == null) continue;
			const parent = idOf(group);
			if (nodeAt(parent)?.type !== "group") throw new ChangeError(`“${group}” is no group.`);
			parents.set(id, parent);
		}
		for (const id of parents.keys()) {
			let parent = parents.get(id);
			for (let deep = 0; parent; parent = parents.get(parent)) if (parent === id || ++deep > parts.length) throw new ChangeError("A group cannot be in itself.");
		}
		/** What goes into a frame comes to stand beside what it is around. */
		const besideOf = (id) => {
			const parent = parents.get(id);
			if (!parent) return;
			return frames.has(parent) ? frames.get(parent)[0] : besideOf(parent);
		};
		/** The group on the canvas that something goes into, however deep it is in new ones. */
		const goalOf = (id) => {
			const parent = parents.get(id);
			return parent && there.has(parent) ? parent : parent && goalOf(parent);
		};
		/** How many groups something is in. */
		const depthOf = (id) => {
			const parent = parents.get(id);
			return parent ? 1 + depthOf(parent) : 0;
		};
		return {
			there,
			nodes,
			idOf,
			nodeAt,
			parents,
			frames,
			besideOf,
			goalOf,
			depthOf
		};
	};
	// src/records/canvas/changes/added/put.ts
	/** Where the lines run, as boxes, one from each point of a line to its next. */
	var linesOf = ({ nodes, edges }) => {
		const boxes = new Map(nodes.map((node) => [node.id, node]));
		return edges.flatMap((edge) => {
			const { from, to } = endsOf(edge, boxes.get(edge.fromNode), boxes.get(edge.toNode));
			const between = edge.bends.length ? edge.bends : [curveBetween(from, to).middle];
			const points = [
				from.point,
				...between,
				to.point
			];
			return points.slice(1).map((point, at) => boxBetween(points[at], point));
		});
	};
	/** Where new things go: beside what they are joined to when there is room, and else below everything. */
	var spotFor = (canvas, box, beside) => {
		const { nodes } = canvas;
		const all = boundsOf(nodes);
		if (!all) return {
			x: 0,
			y: 0
		};
		if (beside) {
			const far = {
				x: box.width + 240,
				y: box.height + 240
			};
			const spot = openSpot(nodes, box, {
				x: beside.x - far.x,
				y: beside.y - far.y,
				width: beside.width + 2 * far.x,
				height: beside.height + 2 * far.y
			}, linesOf(canvas));
			const put = {
				...box,
				...spot
			};
			if (!nodes.some((node) => doTouch(put, node) && node.type !== "group")) return spot;
		}
		return {
			x: toGrid(all.x),
			y: toGrid(all.y + all.height) + 80
		};
	};
	/** Puts new things where there is room for them, beside what they are joined to if they can be. */
	var put = (canvas, some, beside) => {
		if (some.nodes.length === 0) return canvas;
		if (!hasRoomFor(canvas, some)) throw new ChangeError("This canvas has no room for all of it. A canvas holds 500 parts, 1000 lines and 200000 characters.");
		const box = boundsOf(some.nodes);
		const spot = spotFor(canvas, box, beside);
		return join(canvas, move(some, new Set(some.nodes.map(({ id }) => id)), {
			x: Math.round(spot.x - box.x),
			y: Math.round(spot.y - box.y)
		}));
	};
	/** Puts new things into a group that is there, below what is in it, and makes it and those around it large enough. */
	var putInto = (canvas, some, groupId) => {
		const group = canvas.nodes.find(({ id }) => id === groupId);
		const inside = canvas.nodes.filter((node) => node !== group && isWithin(node, group));
		const box = boundsOf(some.nodes);
		const below = boundsOf(inside);
		const spot = {
			x: group.x + 40,
			y: (below ? below.y + below.height : group.y + 20) + 20
		};
		const moved = move(some, new Set(some.nodes.map(({ id }) => id)), {
			x: Math.round(spot.x - box.x),
			y: Math.round(spot.y - box.y)
		});
		const outer = canvas.nodes.filter((node) => node.type === "group" && node !== group && isWithin(group, node));
		const to = {
			...box,
			...spot
		};
		const nodes = [group, ...outer].reduce((nodes, { id }) => nodes.map((node) => node.id === id ? placed(node, {
			width: Math.max(node.width, to.x + to.width + 40 - node.x),
			height: Math.max(node.height, to.y + to.height + 40 - node.y)
		}) : node), canvas.nodes);
		return join({
			...canvas,
			nodes: [...nodes]
		}, moved);
	};
	// src/records/canvas/changes/added/added.ts
	var edgeOf = (line, { idOf, nodeAt }, newId) => {
		const [from, to] = [nodeAt(idOf(line.from)), nodeAt(idOf(line.to))];
		return {
			...newLine(newId(), [from, "bottom"], [to, "top"]),
			...lineWords(line)
		};
	};
	/** The new parts by the place that they go to: into a group that is there, or beside everything. */
	var blocksOf = ({ nodes, frames, goalOf }) => {
		const blocks = /* @__PURE__ */ new Map();
		for (const node of nodes.values()) {
			if (frames.has(node.id)) continue;
			const at = goalOf(node.id);
			blocks.set(at, [...blocks.get(at) ?? [], node]);
		}
		return blocks;
	};
	/** Lays out what goes to one place by itself, and puts it there. */
	var withBlock = (canvas, own, group, edges, { there, parents, besideOf }) => {
		const ids = new Set(own.map(({ id }) => id));
		const between = edges.filter(({ fromNode, toNode }) => ids.has(fromNode) && ids.has(toNode));
		const inner = new Map(own.map(({ id }) => {
			const parent = parents.get(id);
			return [id, parent && ids.has(parent) ? parent : void 0];
		}));
		const some = laidOut({
			nodes: own,
			edges: between
		}, inner, "TB");
		if (group) {
			if (!hasRoomFor(canvas, some)) throw new ChangeError("This canvas has no room for all of it.");
			return putInto(canvas, some, group);
		}
		const beside = [...edges.flatMap(({ fromNode, toNode }) => ids.has(fromNode) !== ids.has(toNode) ? [ids.has(fromNode) ? toNode : fromNode] : []), ...own.map(({ id }) => besideOf(id))].find((id) => id && there.has(id));
		return put(canvas, some, beside ? there.get(beside) : void 0);
	};
	/** Draws the new groups around what they are for. */
	var withFrames = (canvas, { frames, nodes, parents, depthOf }) => [...frames].toSorted(([a], [b]) => depthOf(b) - depthOf(a)).reduce((next, [id, own]) => {
		const inside = next.nodes.filter((node) => own.includes(node.id) || parents.get(node.id) === id);
		return {
			...next,
			nodes: [placed(nodes.get(id), around(inside)), ...next.nodes]
		};
	}, canvas);
	/** Draws the new lines that are not there yet, from the sides that are nearest to each other. */
	var withLines = (canvas, edges) => {
		const known = new Set(canvas.edges.map((edge) => edge.id));
		const boxes = new Map(canvas.nodes.map((node) => [node.id, node]));
		const others = edges.flatMap((edge) => {
			if (known.has(edge.id)) return [];
			const [from, to] = [boxes.get(edge.fromNode), boxes.get(edge.toNode)];
			const [fromSide, toSide] = from === to ? ["right", "right"] : nearestSides(from, to);
			return [{
				...edge,
				fromSide,
				toSide
			}];
		});
		return {
			...canvas,
			edges: [...canvas.edges, ...others]
		};
	};
	/** Puts new parts and lines onto a canvas. */
	var added = (canvas, parts, lines, newId) => {
		const plan = planOf(canvas, parts, newId);
		const edges = lines.map((line) => edgeOf(line, plan, newId));
		return withLines(withFrames([...blocksOf(plan)].reduce((next, [group, own]) => withBlock(next, own, group, edges, plan), canvas), plan), edges);
	};
	// \0uuid
	var v7 = () => globalThis.newId();
	// src/records/canvas/mermaid/diagram.ts
	/** So many groups can be within each other. The layout takes seconds over a hundred. */
	var MOST_DEPTH = 20;
	var onCanvas = {
		parts: 500,
		lines: MOST_EDGES,
		place: "a canvas"
	};
	/** Collects what a text says of a diagram, by the names that it uses, and makes a canvas of it. */
	var DiagramBuilder = class {
		most;
		direction = "TB";
		#parts = /* @__PURE__ */ new Map();
		#groups = /* @__PURE__ */ new Map();
		#relations = [];
		constructor(most) {
			this.most = most;
		}
		has(id) {
			return this.#parts.has(id) || this.#groups.has(id);
		}
		/** Adds a part, or says more of one that is there. */
		part(id, more = {}, line = 1) {
			const before = this.#parts.get(id);
			if (!before) this.#needRoom(line);
			const part = {
				...emptyShape("process"),
				name: id,
				...before,
				...more
			};
			this.#parts.set(id, {
				...part,
				name: part.name.slice(0, 500),
				stereotype: part.stereotype.slice(0, 80),
				group: before?.group ?? more.group
			});
		}
		row(id, kind, row, line) {
			const rows = this.#parts.get(id)[kind];
			if (rows.length >= 50) throw new DiagramError(line, `“${id}” has more than 50 rows.`);
			this.part(id, { [kind]: [...rows, row.slice(0, 200)] });
		}
		group(id, name, line, parent) {
			if (!this.#groups.has(id)) this.#needRoom(line);
			let depth = 1;
			for (let around = parent; around; around = this.#groups.get(around)?.parent) {
				if (around === id) throw new DiagramError(line, `“${name.slice(0, 40)}” cannot be within itself.`);
				if (++depth > MOST_DEPTH) throw new DiagramError(line, `there are more than ${MOST_DEPTH} groups within each other.`);
			}
			this.#groups.set(id, {
				name: name.slice(0, 200),
				parent
			});
		}
		relate(relation, line) {
			if (this.#relations.length >= this.most.lines) throw new DiagramError(line, `${this.most.place} has room for ${this.most.lines} lines at most.`);
			this.#relations.push(relation);
		}
		#needRoom(line) {
			if (this.#parts.size + this.#groups.size >= this.most.parts) throw new DiagramError(line, `${this.most.place} has room for ${this.most.parts} parts at most.`);
		}
		/** The diagram on a board, laid out, with its upper left corner anywhere. */
		build() {
			const parts = [...this.#parts].filter(([id]) => !this.#groups.has(id));
			if (parts.length === 0) throw new DiagramError(1, "there is nothing in this diagram.");
			const ids = new Map([...this.#groups.keys(), ...parts.map(([id]) => id)].map((id) => [id, v7()]));
			const parents = /* @__PURE__ */ new Map();
			const nodes = [];
			const full = /* @__PURE__ */ new Set();
			for (const [, { group }] of parts) for (let around = group; around && !full.has(around); around = this.#groups.get(around)?.parent) full.add(around);
			for (const [id, { name, parent }] of this.#groups) {
				if (!full.has(id)) {
					ids.delete(id);
					continue;
				}
				const own = ids.get(id);
				parents.set(own, parent && ids.get(parent));
				nodes.push({
					type: "group",
					id: own,
					x: 0,
					y: 0,
					...firstSize.group,
					colour: null,
					label: name
				});
			}
			for (const [id, part] of parts) {
				const { shape, name, stereotype, fields, methods, group } = part;
				const own = ids.get(id);
				parents.set(own, group && ids.get(group));
				const words = {
					shape,
					name,
					stereotype,
					fields: [...fields],
					methods: [...methods]
				};
				nodes.push({
					type: "shape",
					id: own,
					x: 0,
					y: 0,
					...fitted(words),
					colour: null,
					...words
				});
			}
			return laidOut({
				nodes,
				edges: this.#relations.flatMap((relation) => {
					const from = ids.get(relation.from);
					const to = ids.get(relation.to);
					if (!from || !to) return [];
					return [{
						...lineBetween(v7(), [from, "bottom"], [to, "top"]),
						fromEnd: relation.fromEnd ?? "none",
						toEnd: relation.toEnd ?? "none",
						style: relation.style ?? "solid",
						label: (relation.label ?? "").slice(0, 200),
						fromLabel: (relation.fromLabel ?? "").slice(0, 50),
						toLabel: (relation.toLabel ?? "").slice(0, 50)
					}];
				})
			}, parents, this.direction);
		}
	};
	/** Gives each line to the first reader that knows it, and says of one that none knows what it is not. */
	var readLines = (lines, readers, isNot) => {
		for (const line of lines) if (!readers.some((read) => read(line))) throw new DiagramError(line.number, `“${line.text.slice(0, 40)}” is ${isNot}`);
	};
	/** The direction that a word of Mermaid says. */
	var directionFrom = (word) => {
		if (word === "TD") return "TB";
		return [
			"TB",
			"BT",
			"LR",
			"RL"
		].find((one) => one === word);
	};
	// src/records/canvas/mermaid/classes.ts
	var NAME$2 = "(`[^`]+`|[\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*(?:~[^\\s]+~)?)";
	var relation$1 = new RegExp(`^${NAME$2}\\s*(?:"([^"]*)"\\s*)?(<\\||[*<]|o(?=[-.])|\\(\\))?(--|\\.\\.)(\\|>|[*>]|o(?=[\\s"])|\\(\\))?\\s*(?:"([^"]*)"\\s*)?${NAME$2}\\s*(?::\\s*(.*))?$`, "u");
	var declaration = new RegExp(`^class\\s+${NAME$2}\\s*(?:\\[(.*?)\\])?\\s*(?::::[\\w-]+)?\\s*(?:<<([^>]+)>>)?\\s*(\\{)?\\s*(\\})?$`, "u");
	var member = new RegExp(`^${NAME$2}\\s*:\\s*(.+)$`, "u");
	var ends$1 = {
		"<|": "triangle",
		"|>": "triangle",
		"*": "diamond",
		o: "hollowDiamond",
		"<": "open",
		">": "open"
	};
	var endOf = (sign) => sign && ends$1[sign] || "none";
	/** `List~String~` is `List<String>`. */
	var generic = (text) => text.replace(/~([^~]*)~/g, "<$1>");
	var plain = (name) => name.replaceAll("`", "");
	var readClasses = (_header, lines, most) => {
		const diagram = new DiagramBuilder(most);
		/** What is open: the rows of a class, or a namespace. */
		let open;
		let space;
		let notes = 0;
		const named = (name, line) => {
			const id = plain(name);
			if (!diagram.has(id)) diagram.part(id, {
				shape: "class",
				name: generic(id),
				group: space
			}, line);
			else if (space) diagram.part(id, { group: space }, line);
			return id;
		};
		const add = (id, text, line) => {
			const [, stereotype] = /^<<\s*(.+?)\s*>>$/.exec(text) ?? [];
			if (stereotype) return diagram.part(id, { stereotype });
			const row = generic(wordsOf(text)).replace(/[$*]$/, "");
			if (row) diagram.row(id, row.includes("(") ? "methods" : "fields", row, line);
		};
		const readWithinClass = ({ number, text }) => {
			if (!open) return false;
			if (text === "}") open = void 0;
			else add(open.id, text, number);
			return true;
		};
		const readEndOfSpace = ({ text }) => {
			const isEnd = text === "}" && space !== void 0;
			if (isEnd) space = void 0;
			return isEnd;
		};
		const readIgnored = ({ text }) => /^(style|classDef|cssClass|click|link|callback|acc\w+)\b/.test(text);
		const readDirection = ({ text }) => {
			const [, way] = /^direction\s+(\w+)$/.exec(text) ?? [];
			if (way) diagram.direction = directionFrom(way) ?? diagram.direction;
			return way !== void 0;
		};
		const readSpace = ({ number, text }) => {
			const [, within] = /^namespace\s+(\S+)\s*\{$/.exec(text) ?? [];
			if (!within) return false;
			space = `namespace ${within}`;
			diagram.group(space, within, number);
			return true;
		};
		const readNote = ({ number, text }) => {
			const [, noted, words] = /^note\s+(?:for\s+(\S+)\s+)?(".*")$/.exec(text) ?? [];
			if (!words) return false;
			const id = `note ${++notes}`;
			diagram.part(id, {
				shape: "note",
				name: wordsOf(words)
			}, number);
			if (noted) diagram.relate({
				from: id,
				to: named(noted, number),
				style: "dashed"
			}, number);
			return true;
		};
		const readDeclared = ({ number, text }) => {
			const declared = declaration.exec(text);
			if (!declared) return false;
			const [, name, label, stereotype, opens, closes] = declared;
			const id = named(name, number);
			if (label) diagram.part(id, { name: wordsOf(label) });
			if (stereotype) diagram.part(id, { stereotype: stereotype.trim() });
			if (opens && !closes) open = {
				id,
				line: number
			};
			return true;
		};
		const readStereotype = ({ number, text }) => {
			const [, stereotype, of] = /^<<(.+?)>>\s*(\S+)$/.exec(text) ?? [];
			if (!stereotype) return false;
			diagram.part(named(of, number), { stereotype: stereotype.trim() });
			return true;
		};
		const readRelation = ({ number, text }) => {
			const related = relation$1.exec(text);
			if (!related) return false;
			const [, from, fromLabel, left, line, right, toLabel, to, label] = related;
			diagram.relate({
				from: named(from, number),
				to: named(to, number),
				fromEnd: endOf(left),
				toEnd: endOf(right),
				style: line === ".." ? "dashed" : "solid",
				label: wordsOf(label ?? ""),
				fromLabel,
				toLabel
			}, number);
			return true;
		};
		const readMember = ({ number, text }) => {
			const [, owner, row] = member.exec(text) ?? [];
			if (!owner) return false;
			add(named(owner, number), row, number);
			return true;
		};
		readLines(lines, [
			readWithinClass,
			readEndOfSpace,
			readIgnored,
			readDirection,
			readSpace,
			readNote,
			readDeclared,
			readStereotype,
			readRelation,
			readMember
		], "no class, no row of one and no relation.");
		if (open) throw new DiagramError(open.line, `the class “${open.id}” has no “}”.`);
		return diagram.build();
	};
	// src/records/canvas/mermaid/entities.ts
	var NAME$1 = "(\"[^\"]+\"|[\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*)";
	var relation = new RegExp(`^${NAME$1}\\s*(\\|o|\\|\\||\\}o|\\}\\|)(--|\\.\\.)(o\\||\\|\\||o\\{|\\|\\{)\\s*${NAME$1}\\s*(?::\\s*(.*))?$`, "u");
	var table = new RegExp(`^${NAME$1}\\s*(?:\\[(.*?)\\])?\\s*(\\{)?\\s*(\\})?$`, "u");
	var ends = {
		"||": "one",
		"|o": "zeroOrOne",
		"o|": "zeroOrOne",
		"}|": "oneOrMore",
		"|{": "oneOrMore",
		"}o": "zeroOrMore",
		"o{": "zeroOrMore"
	};
	var readEntities = (_header, lines, most) => {
		const diagram = new DiagramBuilder(most);
		let open;
		const named = (name, line) => {
			const id = wordsOf(name);
			if (!diagram.has(id)) diagram.part(id, { shape: "entity" }, line);
			return id;
		};
		const readWithinTable = ({ number, text }) => {
			if (!open) return false;
			if (text === "}") {
				open = void 0;
				return true;
			}
			const [, type, name, keys] = /^(\S+)\s+(\S+)\s*((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*)?\s*(?:"[^"]*")?$/.exec(text) ?? [];
			if (!type) throw new DiagramError(number, `“${text.slice(0, 40)}” is no column: write its type, then its name.`);
			const row = `${name}: ${type}${keys ? `  ${keys.replace(/\s*,\s*/g, ", ")}` : ""}`;
			diagram.row(open.id, "fields", row, number);
			return true;
		};
		const readIgnored = ({ text }) => /^(style|classDef|class|acc\w+)\b/.test(text);
		const readDirection = ({ text }) => {
			const [, way] = /^direction\s+(\w+)$/.exec(text) ?? [];
			if (way) diagram.direction = directionFrom(way) ?? diagram.direction;
			return way !== void 0;
		};
		const readRelation = ({ number, text }) => {
			const related = relation.exec(text);
			if (!related) return false;
			const [, from, left, line, right, to, label] = related;
			diagram.relate({
				from: named(from, number),
				to: named(to, number),
				fromEnd: ends[left],
				toEnd: ends[right],
				style: line === ".." ? "dashed" : "solid",
				label: wordsOf(label ?? "")
			}, number);
			return true;
		};
		const readTable = ({ number, text }) => {
			const [, name, alias, opens, closes] = table.exec(text) ?? [];
			if (!name) return false;
			const id = named(name, number);
			if (alias) diagram.part(id, { name: wordsOf(alias) });
			if (opens && !closes) open = {
				id,
				line: number
			};
			return true;
		};
		readLines(lines, [
			readWithinTable,
			readIgnored,
			readDirection,
			readRelation,
			readTable
		], "no table and no relation.");
		if (open) throw new DiagramError(open.line, `the table “${open.id}” has no “}”.`);
		return diagram.build();
	};
	// src/records/canvas/mermaid/flowchart/shapes.ts
	/** The brackets around the words of a part, the longest first, and the shape that they mean. */
	var brackets = [
		[
			"(((",
			")))",
			"circle"
		],
		[
			"((",
			"))",
			"circle"
		],
		[
			"([",
			"])",
			"terminal"
		],
		[
			"[(",
			")]",
			"database"
		],
		[
			"[[",
			"]]",
			"process"
		],
		[
			"[/",
			"/]",
			"data"
		],
		[
			"[/",
			"\\]",
			"data"
		],
		[
			"[\\",
			"\\]",
			"data"
		],
		[
			"[\\",
			"/]",
			"data"
		],
		[
			"{{",
			"}}",
			"process"
		],
		[
			"(",
			")",
			"process"
		],
		[
			"[",
			"]",
			"process"
		],
		[
			"{",
			"}",
			"decision"
		],
		[
			">",
			"]",
			"process"
		]
	];
	/** The names of shapes that Mermaid has beside the brackets. */
	var named = {
		cyl: "database",
		cylinder: "database",
		database: "database",
		db: "database",
		diam: "decision",
		diamond: "decision",
		decision: "decision",
		question: "decision",
		stadium: "terminal",
		terminal: "terminal",
		pill: "terminal",
		"lean-r": "data",
		"lean-l": "data",
		"in-out": "data",
		"out-in": "data",
		circle: "circle",
		circ: "circle",
		"sm-circ": "start",
		start: "start",
		"fr-circ": "end",
		"framed-circle": "end",
		stop: "end",
		fork: "fork",
		join: "fork",
		comment: "note",
		doc: "note",
		document: "note"
	};
	// src/records/canvas/mermaid/flowchart/statement.ts
	var idAtStart = /^[\p{L}\p{N}_]+(?:[-.](?![-.])[\p{L}\p{N}_]+)*/u;
	/** A line whose words, if it has any, stand after it between bars. */
	var closedLink = /^([<xo])?(~{3,}|-{2,}[->]|-{2,}[xo](?=\s)|={2,}[=>]|={2,}[xo](?=\s)|-\.+-(?:>|[xo](?=\s))?)/;
	/** A line that is open for its words, and what closes it after them. */
	var openLink = /^([<xo])?(--|==|-\.)([^|]+?)(-{2,}[->xo]?|={2,}[=>xo]?|\.+-[>xo]?)(?=[\s\p{L}\p{N}_|]|$)/u;
	/** Reads the parts and the lines of a statement from its left to its right. */
	var Statement = class {
		#rest;
		#line;
		#diagram;
		#group;
		constructor({ text, number }, diagram, group) {
			this.#rest = text;
			this.#line = number;
			this.#diagram = diagram;
			this.#group = group;
		}
		read() {
			let from = this.#parts();
			while (this.#rest) {
				const link = this.#link();
				const to = this.#parts();
				if (link) for (const one of from) for (const other of to) this.#diagram.relate({
					from: one,
					to: other,
					...link
				}, this.#line);
				from = to;
			}
		}
		#take(length) {
			const taken = this.#rest.slice(0, length);
			this.#rest = this.#rest.slice(length).trimStart();
			return taken;
		}
		#fail(reason) {
			throw new DiagramError(this.#line, reason);
		}
		/** One part, or more of them with `&` between. */
		#parts() {
			const ids = [this.#part()];
			while (this.#rest.startsWith("&")) {
				this.#take(1);
				ids.push(this.#part());
			}
			return ids;
		}
		#part() {
			const [id] = idAtStart.exec(this.#rest) ?? [];
			if (!id) this.#fail(this.#rest ? `there should be the name of a part before “${this.#rest.slice(0, 30)}”.` : "a line leads to nothing.");
			this.#rest = this.#rest.slice(id.length);
			const more = this.#shape();
			this.#rest = this.#rest.replace(/^:::[\w-]+/, "").trimStart();
			this.#diagram.part(id, {
				...more,
				group: this.#group
			}, this.#line);
			return id;
		}
		#shape() {
			if (this.#rest.startsWith("@{")) {
				const end = this.#rest.indexOf("}");
				if (end < 0) this.#fail("a “}” is missing.");
				const inner = this.#take(end + 1).slice(2, -1);
				const value = (key) => new RegExp(`\\b${key}:\\s*("[^"]*"|[^,]+)`).exec(inner)?.[1];
				const shape = value("shape")?.replaceAll("\"", "").trim();
				const label = value("label");
				return {
					...shape && { shape: named[shape] ?? "process" },
					...label && { name: wordsOf(label) }
				};
			}
			const opening = brackets.filter(([open]) => this.#rest.startsWith(open));
			if (opening.length === 0) return {};
			const found = opening.flatMap(([open, close, shape]) => {
				const inner = this.#rest.slice(open.length);
				const quoted = /^\s*"[^"]*"\s*/.exec(inner)?.[0].length ?? 0;
				const end = inner.indexOf(close, quoted);
				return end < 0 ? [] : [{
					shape,
					inner: inner.slice(0, end),
					length: open.length + end + close.length
				}];
			});
			const [open] = opening[0];
			const same = found.filter((_, index) => opening[index]?.[0] === open);
			const [best] = (same.length > 0 ? same : found).toSorted((a, b) => a.length - b.length);
			if (!best) this.#fail(`“${this.#rest.slice(0, 30)}” is not closed.`);
			this.#rest = this.#rest.slice(best.length);
			return {
				shape: best.shape,
				name: wordsOf(best.inner)
			};
		}
		/** The line to the next part, or null for one that is there for the layout alone. */
		#link() {
			const closed = closedLink.exec(this.#rest);
			const open = closed ? null : openLink.exec(this.#rest);
			const match = closed ?? open;
			if (!match) return this.#fail(`“${this.#rest.slice(0, 30)}” is no line to a part.`);
			this.#take(match[0].length);
			const [, start, first] = match;
			let label = open ? wordsOf(open[3]) : "";
			if (this.#rest.startsWith("|")) {
				const end = this.#rest.indexOf("|", 1);
				if (end < 0) this.#fail("a “|” is missing after the words of a line.");
				label = wordsOf(this.#take(end + 1).slice(1, -1));
			}
			if (first.startsWith("~")) return null;
			const last = open ? open[4] : first;
			const end = (has) => has ? "arrow" : "none";
			return {
				fromEnd: end(start === "<"),
				toEnd: end(last.endsWith(">")),
				style: first.startsWith("-.") ? "dashed" : "solid",
				label
			};
		}
	};
	// src/records/canvas/mermaid/flowchart/flowchart.ts
	/** What says how something looks or acts and not what it is. A diagram of Strander has one look, and nothing in it acts. */
	var ignored = /^(style|classDef|class|click|linkStyle|accTitle|accDescr|direction)\b/;
	/** Splits a line at each `;` that is not in quotes. */
	var statementsOf = (text) => text.match(/(?:"[^"]*"|[^;"]|")+/g)?.map((part) => part.trim()) ?? [];
	var readFlowchart = (header, lines, most) => {
		const diagram = new DiagramBuilder(most);
		diagram.direction = directionFrom(header.split(/\s+/)[1] ?? "") ?? "TB";
		const open = [];
		const openGroup = (head, number) => {
			const [, id, title] = /^([^\s["]+)\s*\[([^]*)\]$/.exec(head) ?? [];
			const own = id ?? (wordsOf(head) || `subgraph ${number}`);
			diagram.group(own, wordsOf(title ?? head), number, open.at(-1));
			open.push(own);
		};
		const closeGroup = (number) => {
			if (!open.pop()) throw new DiagramError(number, "“end” closes no subgraph.");
		};
		const read = ({ number, text }) => {
			if (!text || ignored.test(text)) return;
			if (/^end$/i.test(text)) return closeGroup(number);
			const [, head] = /^subgraph\b\s*(.*)$/.exec(text) ?? [];
			if (head === void 0) new Statement({
				number,
				text
			}, diagram, open.at(-1)).read();
			else openGroup(head, number);
		};
		for (const { number, text: whole } of lines) statementsOf(whole).forEach((text) => read({
			number,
			text
		}));
		if (open.length > 0) throw new DiagramError(lines.at(-1)?.number ?? 1, `the subgraph “${open.at(-1)}” has no “end”.`);
		return diagram.build();
	};
	// src/records/canvas/mermaid/states.ts
	var NAME = "([\\p{L}\\p{N}_]+(?:-(?!-)[\\p{L}\\p{N}_]+)*)";
	var change = new RegExp(`^(?:\\[\\*\\]|${NAME})(?::::\\w+)?\\s*-->\\s*(?:\\[\\*\\]|${NAME})(?::::\\w+)?\\s*(?::\\s*(.*))?$`, "u");
	var kinds$1 = {
		choice: "decision",
		fork: "fork",
		join: "fork"
	};
	var readStates = (_header, lines, most) => {
		const diagram = new DiagramBuilder(most);
		const open = [];
		let note;
		let notes = 0;
		const named = (id, line) => {
			const group = open.at(-1);
			if (!diagram.has(id)) diagram.part(id, {
				shape: "state",
				group
			}, line);
			return id;
		};
		/** The dot where the states of what is open begin or end. */
		const dot = (shape, line) => {
			const group = open.at(-1);
			const id = `${shape} of ${group ?? ""}`;
			diagram.part(id, {
				shape,
				name: "",
				group
			}, line);
			return id;
		};
		const addNote = (about, words, line) => {
			const id = `note ${++notes}`;
			diagram.part(id, {
				shape: "note",
				name: wordsOf(words),
				group: open.at(-1)
			}, line);
			diagram.relate({
				from: id,
				to: named(about, line),
				style: "dashed"
			}, line);
		};
		const readWithinNote = ({ number, text }) => {
			if (!note) return false;
			if (/^end note$/.test(text)) {
				addNote(note.id, note.words.join("\n"), number);
				note = void 0;
			} else note.words.push(text);
			return true;
		};
		const readIgnored = ({ text }) => text === "--" || /^(classDef|class|style|hide|scale|acc\w+)\b/.test(text);
		const readClosing = ({ number, text }) => {
			if (text !== "}") return false;
			if (!open.pop()) throw new DiagramError(number, "“}” closes no state.");
			return true;
		};
		const readDirection = ({ text }) => {
			const [, way] = /^direction\s+(\w+)$/.exec(text) ?? [];
			if (way && open.length === 0) diagram.direction = directionFrom(way) ?? diagram.direction;
			return way !== void 0;
		};
		const readNote = ({ number, text }) => {
			const [, about, words] = /^note\s+(?:left|right)\s+of\s+(\S+)\s*(?::\s*(.*))?$/.exec(text) ?? [];
			if (!about) return false;
			if (words) addNote(about, words, number);
			else note = {
				id: about,
				line: number,
				words: []
			};
			return true;
		};
		const readChange = ({ number, text }) => {
			const changed = change.exec(text);
			if (!changed) return false;
			const [, from, to, label] = changed;
			diagram.relate({
				from: from ? named(from, number) : dot("start", number),
				to: to ? named(to, number) : dot("end", number),
				toEnd: "arrow",
				label: wordsOf(label ?? "")
			}, number);
			return true;
		};
		const readDeclared = ({ number, text }) => {
			const [, title, alias, kind, opens] = /^state\s+(?:("[^"]*")\s+as\s+)?([^\s{<]+)\s*(?:<<(\w+)>>)?\s*(\{)?$/.exec(text) ?? [];
			if (!alias) return false;
			if (opens) {
				diagram.group(alias, title ? wordsOf(title) : alias, number, open.at(-1));
				open.push(alias);
				return true;
			}
			named(alias, number);
			if (title) diagram.part(alias, { name: wordsOf(title) });
			if (kind) diagram.part(alias, {
				shape: kinds$1[kind] ?? "state",
				name: ""
			});
			return true;
		};
		const readState = ({ number, text }) => {
			const [, id, description] = new RegExp(`^${NAME}(?:\\s*:\\s*(.+))?$`, "u").exec(text) ?? [];
			if (!id) return false;
			named(id, number);
			if (description) diagram.part(id, { name: wordsOf(description) });
			return true;
		};
		readLines(lines, [
			readWithinNote,
			readIgnored,
			readClosing,
			readDirection,
			readNote,
			readChange,
			readDeclared,
			readState
		], "no state and no change of one.");
		if (note) throw new DiagramError(note.line, "a note has no “end note”.");
		if (open.length > 0) throw new DiagramError(lines.at(-1)?.number ?? 1, `the state “${open.at(-1)}” has no “}”.`);
		return diagram.build();
	};
	// src/records/canvas/mermaid/read.ts
	var kinds = [
		[graphs.flowchart, readFlowchart],
		[graphs.classes, readClasses],
		[graphs.entities, readEntities],
		[graphs.states, readStates]
	];
	/** Reads a diagram that is written as Mermaid, and lays it out. A text that is none throws a `DiagramError`. */
	var readDiagram = (text, most = onCanvas) => {
		const [header, ...lines] = sourceLines(text);
		const [, read] = kinds.find(([kind]) => header && kind.test(header.text)) ?? [];
		if (!read) throw new DiagramError(header?.number ?? 1, "a diagram begins with “flowchart”, “classDiagram”, “erDiagram”, “stateDiagram-v2” or “sequenceDiagram”.");
		const [head, ...rest] = header.text.split(";");
		const same = rest.join(";").trim();
		return read(head.trim(), same ? [{
			number: header.number,
			text: same
		}, ...lines] : lines, most);
	};
	// src/records/canvas/mermaid/sequence-card.ts
	/** The room that a card has around its text. */
	var AROUND = {
		x: 36,
		y: 28
	};
	var up = (value) => Math.ceil(value / 20) * 20;
	/** The text of a card that shows a sequence diagram, and the size that shows it whole. */
	var sequenceCard = (text) => {
		const { width, height } = drawSequence(text);
		return {
			text: `\`\`\`mermaid\n${withoutFence(text).trim()}\n\`\`\``,
			width: up(width + AROUND.x),
			height: up(height + AROUND.y)
		};
	};
	// src/records/canvas/changes/added/drawn.ts
	/** Puts a diagram that was written as a text onto the canvas. */
	var drawn = (canvas, text, newId) => {
		if (!isSequence(text)) return put(canvas, readDiagram(text));
		return put(canvas, {
			nodes: [{
				type: "text",
				...sequenceCard(text),
				id: newId(),
				x: 0,
				y: 0,
				colour: null
			}],
			edges: []
		});
	};
	// src/records/canvas/changes/changed-node.ts
	var changedShape = (node, to) => {
		const { kind, text } = to;
		if (kind && isPlain(kind)) throw new ChangeError("A shape can only become another shape.");
		const shape = kind ? shapeOf(kind) : node.shape;
		const isRowed = hasRows(shape);
		return grown({
			...node,
			shape,
			...text != null && { name: text },
			...!isRowed && { fields: [] },
			...shape !== "class" && {
				methods: [],
				stereotype: ""
			},
			...rowsOf(shape, to)
		});
	};
	/** A part with other words, another colour or another kind. */
	var changedNode = (node, to) => {
		const { text, color } = to;
		const next = {
			...node,
			...color && { colour: colourOf(color) }
		};
		if (to.paper) {
			if (next.type !== "page") throw new ChangeError("Only a page has `paper`.");
			next.paper = to.paper;
		}
		if (next.type === "shape") return changedShape(next, to);
		if (to.kind) throw new ChangeError("Only a shape can become another one.");
		refuseRows(to);
		if (text == null) return next;
		switch (next.type) {
			case "group": return {
				...next,
				label: text
			};
			case "item": throw new ChangeError("This part shows an item, whose text is changed there.");
			default: return {
				...next,
				text
			};
		}
	};
	// src/records/canvas/changes/placed-as.ts
	/** Gives a part the place and the size that were asked for, as a drag of a person does. What is not asked for stays. */
	var placedAs = (canvas, to) => {
		const node = canvas.nodes.find(({ id }) => id === to.id);
		const ids = /* @__PURE__ */ new Set([to.id]);
		let next = canvas;
		if (to.x != null || to.y != null) next = move(next, withContents(next.nodes, ids), {
			x: to.x == null ? 0 : toGrid(to.x) - node.x,
			y: to.y == null ? 0 : toGrid(to.y) - node.y
		});
		if (to.width != null || to.height != null) {
			const least = leastSize(node);
			next = putNode(next, to.id, {
				width: to.width == null ? node.width : Math.max(least.x, toGrid(to.width)),
				height: to.height == null ? node.height : Math.max(least.y, toGrid(to.height))
			});
		}
		return to.to_front ? toFront(next, ids) : next;
	};
	// src/records/canvas/changes/changes.ts
	/**
	* Makes all of these changes to a canvas, for somebody who does not see it: they say what is on it and what belongs
	* together, and this gives everything its size and its place. What is there and is not named stays as it is.
	*/
	var changed = (canvas, changes, newId) => {
		const parts = new Set(canvas.nodes.map(({ id }) => id));
		const lines = new Set(canvas.edges.map(({ id }) => id));
		for (const id of changes.remove) if (!parts.has(id) && !lines.has(id)) throw new ChangeError(`Nothing on this canvas has the id “${id}”.`);
		let next = remove(canvas, new Set(changes.remove));
		for (const to of changes.change_parts) {
			if (!hasNode(next, to.id)) throw new ChangeError(`No part of this canvas has the id “${to.id}”.`);
			next = placedAs(change$1(next, to.id, (node) => changedNode(node, to)), to);
		}
		for (const to of changes.change_lines) {
			if (!next.edges.some(({ id }) => id === to.id)) throw new ChangeError(`No line of this canvas has the id “${to.id}”.`);
			next = changeEdges(next, /* @__PURE__ */ new Set([to.id]), lineWords(to));
		}
		next = added(next, changes.add_parts, changes.add_lines, newId);
		if (changes.diagram != null) next = drawn(next, changes.diagram, newId);
		if (changes.background) next = {
			...next,
			background: changes.background
		};
		return changes.tidy ? tidied(next, /* @__PURE__ */ new Set()) : next;
	};
	// src/records/canvas/for-core.ts
	/**
	* What the core runs of the page, in an engine that knows the language and nothing else: see `crates/board`. `pnpm board`
	* writes it there with all that it needs.
	*/
	var core = globalThis;
	/** The layout copies its own plain values with it, and the engine has none. */
	var copy = (value) => Array.isArray(value) ? value.map(copy) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([name, value]) => [name, copy(value)])) : value;
	core.structuredClone = copy;
	core.changeCanvas = (canvas, changes) => {
		try {
			const next = changed(JSON.parse(canvas), JSON.parse(changes), core.newId);
			return JSON.stringify({ canvas: next });
		} catch (error) {
			if (error instanceof ChangeError || error instanceof DiagramError) return JSON.stringify({ refused: error.message });
			throw error;
		}
	};
})();
