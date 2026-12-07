var e = .6, t = .6, n = .04 / 2, r = .9, i = .18, a = 2.2, o = Math.LOG10E * Math.LN2, s = Math.sqrt(Math.PI);
function c(e) {
	if (e < 0) return 2 - c(-e);
	if (e < 2) {
		let t = e * e, n = e, r = e;
		for (let e = 0; e < 200 && n > 1e-17 * r; e++) n *= 2 * t / (2 * e + 3), r += n;
		return 1 - 2 / s * Math.exp(-t) * r;
	}
	let t = e;
	for (let n = 80; n >= 1; n--) t = e + n / 2 / t;
	return Math.exp(-e * e) / (s * t);
}
function l(e) {
	return .5 * c(-e / Math.SQRT2);
}
function u(e) {
	let t = -12, n = 12;
	for (let r = 0; r < 200; r++) {
		let r = .5 * (t + n);
		l(r) < e ? t = r : n = r;
	}
	return .5 * (t + n);
}
var d = -.05416490427546971, f = 1.1447781589403825, p = .04294224462390111, m = .1770836763782222, h = -.8533834586466166, g = 2.048872180451122, _ = (e) => d + f * e + p * e * e + m * e * e * e, v = (e) => f + 2 * p * e + 3 * m * e * e, y = (e) => 1 / (1 + Math.exp(-Math.min(40, Math.max(-40, e))));
function ee() {
	let e = (e) => {
		let t = h, n = g;
		for (let r = 0; r < 80; r++) {
			let r = .5 * (t + n);
			y(_(r)) < e ? t = r : n = r;
		}
		return .5 * (t + n);
	}, i = e(t / 2), a = e(r) - 3.2 - h;
	return {
		hSpeed: i,
		toe: (Math.log(n / .98) - _(h) - v(h) * a) / (a * a)
	};
}
function te(e) {
	return e > 0 ? -v(h) / (2 * e) : -Infinity;
}
function b(e, t) {
	if (t < h) {
		let n = Math.max(t - h, te(e.toe));
		return _(h) + v(h) * n + e.toe * n * n;
	}
	return t > g ? _(g) + v(g) * (t - g) : _(t);
}
function x(e, t) {
	return e.kind === "normal" ? l((t - e.mu) / e.sigma) : y(b(e, e.hSpeed + 2 * (t - e.mu)));
}
function ne(e, t) {
	return e.kind === "normal" ? l(-(t - e.mu) / e.sigma) : y(-b(e, e.hSpeed + 2 * (t - e.mu)));
}
var S = (t, n) => o * (n - e * Math.log2(t));
function C(e, t, n, r) {
	if (t <= 0) return 1;
	let i = Number.isNaN(t) ? 1 : t, a = x(e.soft, S(i, n)), o = x(e.hard, S(i, r));
	return 1 - (1 - a) * (1 - o);
}
function re() {
	let e = 50 / 100 / (u(r) - u(n)), a = S(i, 0), { hSpeed: o, toe: s } = ee(), c = {
		soft: {
			kind: "soft",
			mu: a,
			hSpeed: o,
			toe: s
		},
		hard: {
			kind: "normal",
			mu: a - u(t / 2) * e,
			sigma: e
		},
		baseSoft: 0,
		baseHard: 0,
		black: 10 ** -2
	}, l = (e) => {
		let t = -20, n = 20;
		for (let r = 0; r < 200; r++) {
			let r = .5 * (t + n);
			C(c, .18, e, r) < .67 / 2 ? t = r : n = r;
		}
		return .5 * (t + n);
	}, d = -20, f = 20;
	for (let e = 0; e < 200; e++) {
		let e = .5 * (d + f);
		C(c, 1, e, l(e)) < .1 / 2 ? d = e : f = e;
	}
	return c.baseSoft = .5 * (d + f), c.baseHard = l(c.baseSoft), c;
}
var ie = null;
function w() {
	return ie ??= re(), ie;
}
function T(e) {
	let t = w().black, n = 10 ** (-2 * e);
	return Math.min(1, Math.max(0, (n - t) / (1 - t)));
}
var E = [
	160,
	130,
	110,
	90,
	70,
	60,
	50
];
function ae(t, i) {
	let s = w(), c = (e, n = t, r = i) => C(s, e, n, r), l = () => {
		let e = (e) => {
			let n = -30, r = 30;
			for (let a = 0; a < 100; a++) {
				let a = .5 * (n + r);
				c(.18, t + a, i + a) < e ? n = a : r = a;
			}
			return .5 * (n + r);
		};
		return (e(r) - e(n)) * o * 100;
	};
	return {
		soft: t,
		hard: i,
		eval: (e) => T(c(e)) ** (1 / a),
		linear: (e) => T(c(e)),
		density: (e) => 2 * c(e),
		white: () => T(0) ** (1 / a),
		isoRange: l,
		sceneRangeStops: () => l() / 100 / o / e,
		grade: () => {
			let e = l();
			if (e >= E[0]) return -1;
			if (e <= E[6]) return 5;
			for (let t = 0; t < 6; t++) {
				let [n, r] = [E[t], E[t + 1]];
				if (e <= n && e >= r) return t - 1 + (n - e) / (n - r);
			}
			return 5;
		}
	};
}
function oe(e, t) {
	let n = w();
	return ae(n.baseSoft + e, n.baseHard + t);
}
function se(e) {
	if (e < -.75) return "00";
	let t = Math.round(Math.max(e, 0) * 2), n = Math.floor(t / 2);
	return t % 2 == 0 ? String(n) : n === 0 ? "½" : `${n}½`;
}
var ce = 72, le = /* @__PURE__ */ new Map();
function D(e) {
	let t = le.get(e);
	return t === void 0 && (t = oe(-e / 24, e / 24).grade(), le.set(e, t)), t;
}
function ue(e) {
	let [t, n] = k(), r = t, i = n;
	for (; r < i;) {
		let t = Math.floor((r + i) / 2);
		D(t) < e ? r = t + 1 : i = t;
	}
	return r > t && e - D(r - 1) < D(r) - e ? r - 1 : r;
}
var O = null;
function k() {
	if (O) return O;
	let e = (e) => Math.round(oe(-e / 24, e / 24).isoRange()), t = -72;
	for (let n = 0; n >= -72; n--) if (e(n) >= 160) {
		t = n;
		break;
	}
	let n = ce;
	for (let t = 0; t <= ce; t++) if (e(t) <= 50) {
		n = t;
		break;
	}
	return O = [t, n], O;
}
var de = /* @__PURE__ */ new Map();
function fe(e) {
	let t = de.get(e);
	if (t !== void 0) return t;
	let n = w(), r = e / 24, i = -16, a = 16;
	for (let e = 0; e < 80; e++) {
		let e = .5 * (i + a);
		C(n, .18, n.baseSoft - r + e, n.baseHard + r + e) < .67 / 2 ? i = e : a = e;
	}
	return t = .5 * (i + a), de.set(e, t), t;
}
var A = (e) => Number.isFinite(e) ? e : 0;
function pe(e, t) {
	let [n, r] = k(), i = Math.round((A(t) - A(e)) * 12);
	return Math.min(r, Math.max(n, i));
}
function j(e, t) {
	let n = pe(e, t);
	return {
		contrast: n,
		time: (A(e) + A(t)) / 2 - fe(n)
	};
}
function me(e, t) {
	let n = t + fe(e);
	return {
		soft: n - e / 24,
		hard: n + e / 24
	};
}
//#endregion
//#region src/taking.ts
var he = [
	[
		1.1607,
		-.4491,
		-.0977
	],
	[
		-.4522,
		1.246,
		.2304
	],
	[
		-.0458,
		.1519,
		.7616
	]
], ge = [
	[
		.4124564,
		.3575761,
		.1804375
	],
	[
		.2126729,
		.7151522,
		.072175
	],
	[
		.0193339,
		.119192,
		.9503041
	]
], M = [
	.25,
	.5,
	.25
];
function _e(e, t) {
	let n = (n, r) => e[n][0] * t[0][r] + e[n][1] * t[1][r] + e[n][2] * t[2][r];
	return [
		0,
		1,
		2
	].map((e) => [
		n(e, 0),
		n(e, 1),
		n(e, 2)
	]);
}
function ve(e) {
	let t = e[0][0] * (e[1][1] * e[2][2] - e[1][2] * e[2][1]) - e[0][1] * (e[1][0] * e[2][2] - e[1][2] * e[2][0]) + e[0][2] * (e[1][0] * e[2][1] - e[1][1] * e[2][0]), n = (e, n, r, i) => (e * i - n * r) / t;
	return [
		[
			n(e[1][1], e[1][2], e[2][1], e[2][2]),
			n(e[0][2], e[0][1], e[2][2], e[2][1]),
			n(e[0][1], e[0][2], e[1][1], e[1][2])
		],
		[
			n(e[1][2], e[1][0], e[2][2], e[2][0]),
			n(e[0][0], e[0][2], e[2][0], e[2][2]),
			n(e[0][2], e[0][0], e[1][2], e[1][0])
		],
		[
			n(e[1][0], e[1][1], e[2][0], e[2][1]),
			n(e[0][1], e[0][0], e[2][1], e[2][0]),
			n(e[0][0], e[0][1], e[1][0], e[1][1])
		]
	];
}
var ye = (e) => {
	let t = e[0] + e[1] + e[2];
	return [
		e[0] / t,
		e[1] / t,
		e[2] / t
	];
}, N = _e(he, ge).map(ye);
function P(e, t) {
	return ye([
		e[0] * t[0],
		e[1] * t[1],
		e[2] * t[2]
	]);
}
var F = [
	{
		label: "None",
		transmission: [
			1,
			1,
			1
		]
	},
	{
		label: "Yellow (#8)",
		transmission: [
			1,
			.9,
			.1
		]
	},
	{
		label: "Yellow-green (#11)",
		transmission: [
			.55,
			1,
			.25
		]
	},
	{
		label: "Orange (#16)",
		transmission: [
			1,
			.5,
			.02
		]
	},
	{
		label: "Red (#25)",
		transmission: [
			1,
			.08,
			0
		]
	},
	{
		label: "Green (#58)",
		transmission: [
			.1,
			1,
			.1
		]
	},
	{
		label: "Blue (#47)",
		transmission: [
			.03,
			.25,
			1
		]
	}
], be = F[4].transmission, xe = F[5].transmission, Se = F[6].transmission, I = [
	{ label: "Camera" },
	{ label: "Wratten" },
	{ label: "Channels" }
], Ce = (e, t) => [
	e[0] * t[0][0] + e[1] * t[1][0] + e[2] * t[2][0],
	e[0] * t[0][1] + e[1] * t[1][1] + e[2] * t[2][1],
	e[0] * t[0][2] + e[1] * t[1][2] + e[2] * t[2][2]
];
function we(e) {
	return Ce(P(M, (F[e] ?? F[0]).transmission), N);
}
function Te(e) {
	return e === 1 ? [
		P(M, be),
		P(M, xe),
		P(M, Se)
	] : e === 2 ? [
		[
			1,
			0,
			0
		],
		[
			0,
			1,
			0
		],
		[
			0,
			0,
			1
		]
	] : ve(N);
}
function Ee(e) {
	return _e(Te(e), N);
}
function De() {
	return Ce(M, N);
}
//#endregion
//#region src/params.ts
var L = "enlarger", Oe = `${L}.panel`, R = {
	taking: `${L}.taking`,
	paper: `${L}.paper`
}, z = "paperTable", B = {
	off: 0,
	mono: 1,
	plate: 2
}, V = [
	"Off",
	"Monochrome",
	"Plate"
], H = [
	{
		param: "mode",
		stage: "paper",
		key: "mode",
		type: "int",
		def: B.off,
		min: 0,
		max: 2,
		label: "Print",
		names: V
	},
	{
		param: "monoFilter",
		stage: "taking",
		key: "monoFilter",
		type: "int",
		def: 0,
		min: 0,
		max: F.length - 1,
		label: "Filter",
		names: F.map((e) => e.label)
	},
	{
		param: "plateFilters",
		stage: "taking",
		key: "plateFilters",
		type: "int",
		def: 0,
		min: 0,
		max: I.length - 1,
		label: "Taking filters",
		names: I.map((e) => e.label)
	},
	{
		param: "red",
		stage: "taking",
		key: "red",
		type: "float",
		def: 0,
		min: -2,
		max: 2,
		label: "Red lamp"
	},
	{
		param: "blue",
		stage: "taking",
		key: "blue",
		type: "float",
		def: 0,
		min: -2,
		max: 2,
		label: "Blue lamp"
	},
	{
		param: "soft",
		stage: "paper",
		key: "soft",
		type: "float",
		def: 0,
		min: -8,
		max: 8,
		label: "Soft exposure"
	},
	{
		param: "hard",
		stage: "paper",
		key: "hard",
		type: "float",
		def: 0,
		min: -8,
		max: 8,
		label: "Hard exposure"
	}
], ke = {
	mode: B.off,
	monoFilter: 0,
	plateFilters: 0,
	red: 0,
	blue: 0,
	soft: 0,
	hard: 0
}, Ae = (e) => `${R[e.stage]}.${e.key}`;
function U() {
	return [`${R.taking}.mode`, `${R.paper}.mode`];
}
var je = (e) => typeof e == "number" && Number.isFinite(e);
function Me(e, t) {
	let n = e.type === "int" ? Math.round(t) : t;
	return Math.min(e.max, Math.max(e.min, n));
}
function Ne(e) {
	let t = { ...ke };
	for (let n of H) {
		let r = n.param === "mode" ? [e[U()[1]], e[U()[0]]].find(je) : e[Ae(n)];
		je(r) && (t[n.param] = Me(n, r));
	}
	return t;
}
function Pe(e) {
	let t = {};
	for (let n of H) if (n.param === "mode") for (let n of U()) t[n] = e.mode;
	else t[Ae(n)] = e[n.param];
	return t;
}
function Fe() {
	return Pe(ke);
}
//#endregion
//#region src/runtime.ts
var W = null;
function Ie(e) {
	W = e;
}
function G() {
	if (!W) throw Error("[enlarger] api() called before activate()");
	return W;
}
function K(e, t, ...n) {
	return G().react.createElement(e, t, ...n);
}
//#endregion
//#region src/Panel.ts
var q = .05, J = [
	{
		value: "off",
		mode: B.off,
		label: V[B.off],
		title: "Leave the photo as it is"
	},
	{
		value: "mono",
		mode: B.mono,
		label: V[B.mono],
		title: "Print the photo on black-and-white paper, through a contrast filter"
	},
	{
		value: "plate",
		mode: B.plate,
		label: V[B.plate],
		title: "Print three plates, taken through red, green and blue, as one colour print"
	}
], Le = [
	"The plates take the photo's own colours: a typical camera's colour matrix (a fixed one, not your camera's), undone",
	"Red 25, green 58 and blue 47 glass in front of a typical camera's channels: the softer palette of the early three-colour process",
	"Each plate takes one of a typical camera's channels as it recorded them, without its colour matrix: calmer colour"
], Re = "The paper's contrast, from grade 00 (softest) to 5 (hardest), made from a soft and a hard exposure. Mid-grey stays where it is.", ze = "Printing time in stops: more time prints darker. A stop of time moves the print about 1.7 stops of the scene.", Be = "A coloured filter over the lens when the negative was taken: it lightens its own colour and darkens the opposite", Ve = "Light through the red plate, in stops: more prints redder, less prints more cyan", He = "Light through the blue plate, in stops: more prints bluer, less prints more yellow", Y = (e) => Number((Math.round(e / q) * q).toFixed(2));
function Ue() {
	let { Slider: e } = G().components, { Select: t, SegmentedControl: n, Section: r, Stack: i } = G().ui, a = G().develop.useParamScope(), o = Ne(a.getParams()), s = () => Ne(a.getParams()), c = (e) => a.setParams(Pe(e)), l = (e, t) => a.commit(`Enlarger ${e}`, { detail: t }), u = K(n, {
		key: "print",
		value: J.find((e) => e.mode === o.mode)?.value ?? "off",
		size: "sm",
		options: J.map(({ value: e, label: t, title: n }) => ({
			value: e,
			label: t,
			title: n
		})),
		onChange: (e) => {
			let t = J.find((t) => t.value === e);
			t && t.mode !== s().mode && (c({
				...s(),
				mode: t.mode
			}), l("print", t.label));
		}
	}), d = { padding: 12 }, f = j(o.soft, o.hard), [p, m] = k(), h = (e) => Math.round(e * 10) / 10, g = (e, t) => c({
		...s(),
		...me(e, t)
	}), _ = K(e, {
		key: "grade",
		label: "Grade",
		value: h(D(f.contrast)),
		min: Math.ceil(D(p) * 10) / 10,
		max: Math.floor(D(m) * 10) / 10,
		step: .1,
		defaultValue: h(D(0)),
		title: Re,
		onChange: (e) => {
			let t = s();
			g(ue(e), j(t.soft, t.hard).time);
		},
		onCommit: () => l("grade", `Grade ${se(D(j(s().soft, s().hard).contrast))}`)
	}), v = K(e, {
		key: "time",
		label: "Exposure time",
		value: Y(Math.min(3, Math.max(-3, f.time))),
		min: -3,
		max: 3,
		step: q,
		defaultValue: 0,
		title: ze,
		onChange: (e) => {
			let t = s();
			g(j(t.soft, t.hard).contrast, e);
		},
		onCommit: () => {
			let e = Y(j(s().soft, s().hard).time);
			l("exposure time", `Exposure time ${e > 0 ? "+" : ""}${e}`);
		}
	}), y = (t, n, r) => K(e, {
		key: t,
		label: n,
		value: Y(o[t]),
		min: -2,
		max: 2,
		step: q,
		defaultValue: 0,
		title: r,
		onChange: (e) => c({
			...s(),
			[t]: e
		}),
		onCommit: () => l(`${n.toLowerCase()} lamp`)
	}), ee = K(t, {
		key: "filter",
		value: String(o.monoFilter),
		ariaLabel: "Taking filter",
		title: Be,
		options: F.map((e, t) => ({
			value: String(t),
			label: e.label
		})),
		onChange: (e) => {
			let t = Number(e);
			t !== s().monoFilter && (c({
				...s(),
				monoFilter: t
			}), l("taking filter", F[t]?.label ?? e));
		}
	}), te = K(n, {
		key: "plates",
		value: String(o.plateFilters),
		size: "sm",
		options: I.map((e, t) => ({
			value: String(t),
			label: e.label,
			title: Le[t]
		})),
		onChange: (e) => {
			let t = Number(e);
			t !== s().plateFilters && (c({
				...s(),
				plateFilters: t
			}), l("taking filters", I[t]?.label ?? e));
		}
	}), b = o.mode === B.plate, x = o.mode !== B.off;
	return K(i, {
		gap: 6,
		style: d
	}, u, K(r, {
		key: "paper",
		title: "Paper",
		enabled: x
	}, K(i, { gap: 2 }, _, v)), b ? K(r, {
		key: "taking",
		title: "Taking filters",
		enabled: x
	}, te) : K(r, {
		key: "taking",
		title: "Taking filter",
		enabled: x
	}, ee), b ? K(r, {
		key: "lamps",
		title: "Lamps",
		enabled: x
	}, K(i, { gap: 2 }, y("red", "Red", Ve), y("blue", "Blue", He))) : null);
}
//#endregion
//#region src/table.ts
var X = {
	width: 2048,
	height: 2,
	from: -4,
	to: 12
}, We = (X.width - 1) / (X.to - X.from);
function Ge() {
	let e = w(), t = new Float32Array(X.width * X.height);
	for (let n = 0; n < X.width; n++) {
		let r = o * (X.from + n / We);
		t[n] = Math.min(30, -Math.log2(ne(e.soft, r))), t[X.width + n] = Math.min(30, -Math.log2(ne(e.hard, r)));
	}
	return {
		data: t,
		width: X.width,
		height: X.height,
		format: "r16f",
		version: 1
	};
}
//#endregion
//#region src/glsl.ts
function Z(e) {
	let t = String(e);
	return /[.e]/.test(t) ? t : `${t}.0`;
}
var Q = (e) => `vec3(${e.map(Z).join(", ")})`;
function Ke() {
	return `vec3 enMono(int id) {
${F.slice(1).map((e, t) => `  if (id == ${t + 1}) return ${Q(we(t + 1))};`).join("\n")}
  return ${Q(we(0))};
}`;
}
function qe() {
	let e = (e) => {
		let [t, n, r] = Ee(e);
		return `vec3(dot(${Q(t)}, x), dot(${Q(n)}, x), dot(${Q(r)}, x))`;
	};
	return `vec3 enPlate(int id, vec3 x) {
${I.slice(1).map((t, n) => `  if (id == ${n + 1}) return ${e(n + 1)};`).join("\n")}
  return ${e(0)};
}`;
}
var Je = [
	Ke(),
	qe(),
	"vec3 enSettle(vec3 p, float lum) {\n  if (!(lum > 0.0)) return any(lessThan(p, vec3(0.0))) ? vec3(min(lum, 0.0)) : p;\n  float t = 1.0;\n  for (int i = 0; i < 3; i++) {\n    if (p[i] < 0.0) t = min(t, lum / (lum - p[i]));\n  }\n  return t < 1.0 ? vec3(lum) + t * (p - vec3(lum)) : p;\n}"
].join("\n\n"), Ye = `if (mode == 1) {
  lin = vec3(dot(enMono(monoFilter), lin));
} else if (mode == 2) {
  vec3 enTaken = enSettle(enPlate(plateFilters, lin), dot(${Q(De())}, lin));
  lin = enTaken * vec3(exp2(red), 1.0, exp2(blue));
}`, $ = X.width, Xe = `float enLeft(int row, float stops) {
  float x = clamp((stops - ${Z(X.from)}) * ${Z(We)}, 0.0, ${Z($ - 1)});
  highp int i = int(min(floor(x), ${Z($ - 2)}));
  float t = x - float(i);
  float a = texelFetch(${z}, ivec2(i, row), 0).r;
  float b = texelFetch(${z}, ivec2(i + 1, row), 0).r;
  return mix(a, b, t);
}`, Ze = () => w().black, Qe = [Xe, `float enPrint(float l, float ts, float th) {
  if (l <= 0.0) return 0.0;
  float v = isnan(l) ? 1.0 : l;
  float scene = ${Z(-e)} * log2(v);
  float left = exp2(-(enLeft(0, ts + scene) + enLeft(1, th + scene)));
  float r = exp2(${Z(-2 * Math.log2(10))} * (1.0 - left));
  return clamp((r - ${Z(Ze())}) / ${Z(1 - Ze())}, 0.0, 1.0);
}`].join("\n\n"), $e = `if (mode > 0 && textureSize(${z}, 0).x == ${$}) {
#if SL_PROCESS_VERSION >= 2
  lin *= slShoulderGain;
#endif
  float enTs = ${Z(w().baseSoft)} + soft;
  float enTh = ${Z(w().baseHard)} + hard;
  if (mode == 1) {
    lin = vec3(enPrint(lin.g, enTs, enTh));
  } else {
    lin = vec3(enPrint(lin.r, enTs, enTh), enPrint(lin.g, enTs, enTh), enPrint(lin.b, enTs, enTh));
  }
}`, et = (e) => ({
	key: e.key,
	glslType: e.type,
	default: e.def,
	range: {
		min: e.min,
		max: e.max,
		...e.type === "int" ? { step: 1 } : {}
	},
	label: e.label,
	...e.names ? { display: { options: [...e.names] } } : {}
});
function tt(e) {
	let t = H.filter((t) => t.stage === e).map(et), n = H.find((e) => e.param === "mode");
	return e === "taking" && n ? [et(n), ...t] : t;
}
function nt() {
	return {
		id: R.taking,
		name: "Enlarger taking filters",
		phase: "scene-linear",
		priority: 950,
		glsl: Ye,
		helpers: Je,
		uniforms: tt("taking"),
		presetScope: "global",
		dormantWhen: { mode: B.off }
	};
}
function rt() {
	return {
		id: R.paper,
		name: "Enlarger paper",
		phase: "tone-map",
		priority: 900,
		glsl: $e,
		helpers: Qe,
		uniforms: tt("paper"),
		textures: [{
			key: z,
			kind: "lut",
			format: "r16f",
			width: X.width,
			height: X.height
		}],
		presetScope: "global",
		dormantWhen: { mode: B.off }
	};
}
function it() {
	return [nt(), rt()];
}
//#endregion
//#region src/index.ts
function at() {
	let e = G().stores.useDevelopStore.getState();
	e.setDynParams(Fe()), e.commitEdit("Enlarger reset", { detail: "All settings" });
}
function ot(e) {
	Ie(e);
	for (let t of it()) e.registerProcessingStage(t);
	e.setStageTexture(R.paper, z, Ge()), e.registerPanel({
		id: Oe,
		title: "Enlarger",
		component: Ue,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 13,
			width: 280
		},
		modules: ["develop"],
		onReset: at
	});
}
function st() {
	try {
		let e = G();
		for (let t of Object.values(R)) e.unregisterProcessingStage(t);
	} catch {}
}
//#endregion
export { ot as activate, st as deactivate };

//# sourceMappingURL=index.js.map