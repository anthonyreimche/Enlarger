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
function b() {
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
function ee(e) {
	return e > 0 ? -v(h) / (2 * e) : -Infinity;
}
function x(e, t) {
	if (t < h) {
		let n = Math.max(t - h, ee(e.toe));
		return _(h) + v(h) * n + e.toe * n * n;
	}
	return t > g ? _(g) + v(g) * (t - g) : _(t);
}
function S(e, t) {
	return e.kind === "normal" ? l((t - e.mu) / e.sigma) : y(x(e, e.hSpeed + 2 * (t - e.mu)));
}
function C(e, t) {
	return e.kind === "normal" ? l(-(t - e.mu) / e.sigma) : y(-x(e, e.hSpeed + 2 * (t - e.mu)));
}
var te = (t, n) => o * (n - e * Math.log2(t));
function w(e, t, n, r) {
	if (t <= 0) return 1;
	let i = Number.isNaN(t) ? 1 : t, a = S(e.soft, te(i, n)), o = S(e.hard, te(i, r));
	return 1 - (1 - a) * (1 - o);
}
function ne() {
	let e = 50 / 100 / (u(r) - u(n)), a = te(i, 0), { hSpeed: o, toe: s } = b(), c = {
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
			w(c, .18, e, r) < .67 / 2 ? t = r : n = r;
		}
		return .5 * (t + n);
	}, d = -20, f = 20;
	for (let e = 0; e < 200; e++) {
		let e = .5 * (d + f);
		w(c, 1, e, l(e)) < .1 / 2 ? d = e : f = e;
	}
	return c.baseSoft = .5 * (d + f), c.baseHard = l(c.baseSoft), c;
}
var re = null;
function T() {
	return re ??= ne(), re;
}
function E(e) {
	let t = T().black, n = 10 ** (-2 * e);
	return Math.min(1, Math.max(0, (n - t) / (1 - t)));
}
var D = [
	160,
	130,
	110,
	90,
	70,
	60,
	50
];
function ie(t, i) {
	let s = T(), c = (e, n = t, r = i) => w(s, e, n, r), l = () => {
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
		eval: (e) => E(c(e)) ** (1 / a),
		linear: (e) => E(c(e)),
		density: (e) => 2 * c(e),
		white: () => E(0) ** (1 / a),
		isoRange: l,
		sceneRangeStops: () => l() / 100 / o / e,
		grade: () => {
			let e = l();
			if (e >= D[0]) return -1;
			if (e <= D[6]) return 5;
			for (let t = 0; t < 6; t++) {
				let [n, r] = [D[t], D[t + 1]];
				if (e <= n && e >= r) return t - 1 + (n - e) / (n - r);
			}
			return 5;
		}
	};
}
function ae(e, t) {
	let n = T();
	return ie(n.baseSoft + e, n.baseHard + t);
}
function oe(e) {
	if (e < -.75) return "00";
	let t = Math.round(Math.max(e, 0) * 2), n = Math.floor(t / 2);
	return t % 2 == 0 ? String(n) : n === 0 ? "½" : `${n}½`;
}
var se = 72, ce = /* @__PURE__ */ new Map();
function O(e) {
	let t = ce.get(e);
	return t === void 0 && (t = ae(-e / 24, e / 24).grade(), ce.set(e, t)), t;
}
function le(e) {
	let [t, n] = A(), r = t, i = n;
	for (; r < i;) {
		let t = Math.floor((r + i) / 2);
		O(t) < e ? r = t + 1 : i = t;
	}
	return r > t && e - O(r - 1) < O(r) - e ? r - 1 : r;
}
var k = null;
function A() {
	if (k) return k;
	let e = (e) => Math.round(ae(-e / 24, e / 24).isoRange()), t = -72;
	for (let n = 0; n >= -72; n--) if (e(n) >= 160) {
		t = n;
		break;
	}
	let n = se;
	for (let t = 0; t <= se; t++) if (e(t) <= 50) {
		n = t;
		break;
	}
	return k = [t, n], k;
}
var ue = /* @__PURE__ */ new Map();
function de(e) {
	let t = ue.get(e);
	if (t !== void 0) return t;
	let n = T(), r = e / 24, i = -16, a = 16;
	for (let e = 0; e < 80; e++) {
		let e = .5 * (i + a);
		w(n, .18, n.baseSoft - r + e, n.baseHard + r + e) < .67 / 2 ? i = e : a = e;
	}
	return t = .5 * (i + a), ue.set(e, t), t;
}
var j = (e) => Number.isFinite(e) ? e : 0;
function fe(e, t) {
	let [n, r] = A(), i = Math.round((j(t) - j(e)) * 12);
	return Math.min(r, Math.max(n, i));
}
function M(e, t) {
	let n = fe(e, t);
	return {
		contrast: n,
		time: (j(e) + j(t)) / 2 - de(n)
	};
}
function pe(e, t) {
	let n = t + de(e);
	return {
		soft: n - e / 24,
		hard: n + e / 24
	};
}
//#endregion
//#region src/taking.ts
var me = [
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
], he = [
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
], N = [
	.25,
	.5,
	.25
];
function ge(e, t) {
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
function _e(e) {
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
var ve = (e) => {
	let t = e[0] + e[1] + e[2];
	return [
		e[0] / t,
		e[1] / t,
		e[2] / t
	];
}, P = ge(me, he).map(ve);
function F(e, t) {
	return ve([
		e[0] * t[0],
		e[1] * t[1],
		e[2] * t[2]
	]);
}
var I = [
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
], ye = I[4].transmission, be = I[5].transmission, xe = I[6].transmission, L = [
	{ label: "Camera" },
	{ label: "Wratten" },
	{ label: "Channels" }
], Se = (e, t) => [
	e[0] * t[0][0] + e[1] * t[1][0] + e[2] * t[2][0],
	e[0] * t[0][1] + e[1] * t[1][1] + e[2] * t[2][1],
	e[0] * t[0][2] + e[1] * t[1][2] + e[2] * t[2][2]
];
function Ce(e) {
	return Se(F(N, (I[e] ?? I[0]).transmission), P);
}
function we(e) {
	return e === 1 ? [
		F(N, ye),
		F(N, be),
		F(N, xe)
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
	] : _e(P);
}
function Te(e) {
	return ge(we(e), P);
}
function Ee() {
	return Se(N, P);
}
//#endregion
//#region src/params.ts
var R = "enlarger", De = `${R}.panel`, z = {
	taking: `${R}.taking`,
	paper: `${R}.paper`
}, B = "paperTable", V = {
	off: 0,
	mono: 1,
	plate: 2
}, H = [
	"Off",
	"Monochrome",
	"Plate"
], U = [
	{
		param: "mode",
		stage: "paper",
		key: "mode",
		type: "int",
		def: V.off,
		min: 0,
		max: 2,
		label: "Print",
		names: H
	},
	{
		param: "monoFilter",
		stage: "taking",
		key: "monoFilter",
		type: "int",
		def: 0,
		min: 0,
		max: I.length - 1,
		label: "Filter",
		names: I.map((e) => e.label)
	},
	{
		param: "plateFilters",
		stage: "taking",
		key: "plateFilters",
		type: "int",
		def: 0,
		min: 0,
		max: L.length - 1,
		label: "Taking filters",
		names: L.map((e) => e.label)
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
], Oe = {
	mode: V.off,
	monoFilter: 0,
	plateFilters: 0,
	red: 0,
	blue: 0,
	soft: 0,
	hard: 0
}, ke = (e) => `${z[e.stage]}.${e.key}`;
function W() {
	return [`${z.taking}.mode`, `${z.paper}.mode`];
}
var Ae = (e) => typeof e == "number" && Number.isFinite(e);
function je(e, t) {
	let n = e.type === "int" ? Math.round(t) : t;
	return Math.min(e.max, Math.max(e.min, n));
}
function Me(e) {
	let t = { ...Oe };
	for (let n of U) {
		let r = n.param === "mode" ? [e[W()[1]], e[W()[0]]].find(Ae) : e[ke(n)];
		Ae(r) && (t[n.param] = je(n, r));
	}
	return t;
}
function Ne(e) {
	let t = {};
	for (let n of U) if (n.param === "mode") for (let n of W()) t[n] = e.mode;
	else t[ke(n)] = e[n.param];
	return t;
}
function Pe() {
	return Ne(Oe);
}
//#endregion
//#region src/runtime.ts
var G = null;
function Fe(e) {
	G = e;
}
function K() {
	if (!G) throw Error("[enlarger] api() called before activate()");
	return G;
}
function q(e, t, ...n) {
	return K().react.createElement(e, t, ...n);
}
//#endregion
//#region src/Panel.ts
var J = .05, Y = [
	{
		value: "off",
		mode: V.off,
		label: H[V.off],
		title: "Leave the photo as it is"
	},
	{
		value: "mono",
		mode: V.mono,
		label: H[V.mono],
		title: "Print the photo on black-and-white paper, through a contrast filter"
	},
	{
		value: "plate",
		mode: V.plate,
		label: H[V.plate],
		title: "Print three plates, taken through red, green and blue, as one colour print"
	}
], Ie = [
	"The plates take the photo's own colours: a typical camera's colour matrix (a fixed one, not your camera's), undone",
	"Red 25, green 58 and blue 47 glass in front of a typical camera's channels: the softer palette of the early three-colour process",
	"Each plate takes one of a typical camera's channels as it recorded them, without its colour matrix: calmer colour"
], Le = "The paper's contrast, from grade 00 (softest) to 5 (hardest), made from a soft and a hard exposure. Mid-grey stays where it is.", Re = "Printing time in stops: more time prints darker. A stop of time moves the print about 1.7 stops of the scene.", ze = "A coloured filter over the lens when the negative was taken: it lightens its own colour and darkens the opposite", Be = "Light through the red plate, in stops: more prints redder, less prints more cyan", Ve = "Light through the blue plate, in stops: more prints bluer, less prints more yellow", X = (e) => Number((Math.round(e / J) * J).toFixed(2));
function He() {
	let { Slider: e } = K().components, { Select: t, SegmentedControl: n, Section: r, Stack: i } = K().ui, a = K().develop.useParamScope(), o = K().i18n.useT(), s = Me(a.getParams()), c = () => Me(a.getParams()), l = (e) => a.setParams(Ne(e)), u = (e, t) => a.commit(`Enlarger ${e}`, { detail: t }), d = q(n, {
		key: "print",
		value: Y.find((e) => e.mode === s.mode)?.value ?? "off",
		size: "sm",
		options: Y.map(({ value: e, label: t, title: n }) => ({
			value: e,
			label: o(t),
			title: o(n)
		})),
		onChange: (e) => {
			let t = Y.find((t) => t.value === e);
			t && t.mode !== c().mode && (l({
				...c(),
				mode: t.mode
			}), u("print", t.label));
		}
	}), f = { padding: 12 }, p = M(s.soft, s.hard), [m, h] = A(), g = (e) => Math.round(e * 10) / 10, _ = (e, t) => l({
		...c(),
		...pe(e, t)
	}), v = q(e, {
		key: "grade",
		label: o("Grade"),
		value: g(O(p.contrast)),
		min: Math.ceil(O(m) * 10) / 10,
		max: Math.floor(O(h) * 10) / 10,
		step: .1,
		defaultValue: g(O(0)),
		title: o(Le),
		onChange: (e) => {
			let t = c();
			_(le(e), M(t.soft, t.hard).time);
		},
		onCommit: () => u("grade", `Grade ${oe(O(M(c().soft, c().hard).contrast))}`)
	}), y = q(e, {
		key: "time",
		label: o("Exposure time"),
		value: X(Math.min(3, Math.max(-3, p.time))),
		min: -3,
		max: 3,
		step: J,
		defaultValue: 0,
		title: o(Re),
		onChange: (e) => {
			let t = c();
			_(M(t.soft, t.hard).contrast, e);
		},
		onCommit: () => {
			let e = X(M(c().soft, c().hard).time);
			u("exposure time", `Exposure time ${e > 0 ? "+" : ""}${e}`);
		}
	}), b = (t, n, r) => q(e, {
		key: t,
		label: o(n),
		value: X(s[t]),
		min: -2,
		max: 2,
		step: J,
		defaultValue: 0,
		title: o(r),
		onChange: (e) => l({
			...c(),
			[t]: e
		}),
		onCommit: () => u(`${n.toLowerCase()} lamp`)
	}), ee = q(t, {
		key: "filter",
		value: String(s.monoFilter),
		ariaLabel: o("Taking filter"),
		title: o(ze),
		options: I.map((e, t) => ({
			value: String(t),
			label: o(e.label)
		})),
		onChange: (e) => {
			let t = Number(e);
			t !== c().monoFilter && (l({
				...c(),
				monoFilter: t
			}), u("taking filter", I[t]?.label ?? e));
		}
	}), x = q(n, {
		key: "plates",
		value: String(s.plateFilters),
		size: "sm",
		options: L.map((e, t) => ({
			value: String(t),
			label: o(e.label),
			title: o(Ie[t])
		})),
		onChange: (e) => {
			let t = Number(e);
			t !== c().plateFilters && (l({
				...c(),
				plateFilters: t
			}), u("taking filters", L[t]?.label ?? e));
		}
	}), S = s.mode === V.plate, C = s.mode !== V.off;
	return q(i, {
		gap: 6,
		style: f
	}, d, q(r, {
		key: "paper",
		title: o("Paper"),
		enabled: C
	}, q(i, { gap: 2 }, v, y)), S ? q(r, {
		key: "taking",
		title: o("Taking filters"),
		enabled: C
	}, x) : q(r, {
		key: "taking",
		title: o("Taking filter"),
		enabled: C
	}, ee), S ? q(r, {
		key: "lamps",
		title: o("Lamps"),
		enabled: C
	}, q(i, { gap: 2 }, b("red", "Red", Be), b("blue", "Blue", Ve))) : null);
}
//#endregion
//#region src/table.ts
var Z = {
	width: 2048,
	height: 2,
	from: -4,
	to: 12
}, Ue = (Z.width - 1) / (Z.to - Z.from);
function We() {
	let e = T(), t = new Float32Array(Z.width * Z.height);
	for (let n = 0; n < Z.width; n++) {
		let r = o * (Z.from + n / Ue);
		t[n] = Math.min(30, -Math.log2(C(e.soft, r))), t[Z.width + n] = Math.min(30, -Math.log2(C(e.hard, r)));
	}
	return {
		data: t,
		width: Z.width,
		height: Z.height,
		format: "r16f",
		version: 1
	};
}
//#endregion
//#region src/glsl.ts
function Q(e) {
	let t = String(e);
	return /[.e]/.test(t) ? t : `${t}.0`;
}
var $ = (e) => `vec3(${e.map(Q).join(", ")})`;
function Ge() {
	return `vec3 enMono(int id) {
${I.slice(1).map((e, t) => `  if (id == ${t + 1}) return ${$(Ce(t + 1))};`).join("\n")}
  return ${$(Ce(0))};
}`;
}
function Ke() {
	let e = (e) => {
		let [t, n, r] = Te(e);
		return `vec3(dot(${$(t)}, x), dot(${$(n)}, x), dot(${$(r)}, x))`;
	};
	return `vec3 enPlate(int id, vec3 x) {
${L.slice(1).map((t, n) => `  if (id == ${n + 1}) return ${e(n + 1)};`).join("\n")}
  return ${e(0)};
}`;
}
var qe = [
	Ge(),
	Ke(),
	"vec3 enSettle(vec3 p, float lum) {\n  if (!(lum > 0.0)) return any(lessThan(p, vec3(0.0))) ? vec3(min(lum, 0.0)) : p;\n  float t = 1.0;\n  for (int i = 0; i < 3; i++) {\n    if (p[i] < 0.0) t = min(t, lum / (lum - p[i]));\n  }\n  return t < 1.0 ? vec3(lum) + t * (p - vec3(lum)) : p;\n}"
].join("\n\n"), Je = `if (mode == 1) {
  lin = vec3(dot(enMono(monoFilter), lin));
} else if (mode == 2) {
  vec3 enTaken = enSettle(enPlate(plateFilters, lin), dot(${$(Ee())}, lin));
  lin = enTaken * vec3(exp2(red), 1.0, exp2(blue));
}`, Ye = Z.width, Xe = `float enLeft(int row, float stops) {
  float x = clamp((stops - ${Q(Z.from)}) * ${Q(Ue)}, 0.0, ${Q(Ye - 1)});
  highp int i = int(min(floor(x), ${Q(Ye - 2)}));
  float t = x - float(i);
  float a = texelFetch(${B}, ivec2(i, row), 0).r;
  float b = texelFetch(${B}, ivec2(i + 1, row), 0).r;
  return mix(a, b, t);
}`, Ze = () => T().black, Qe = [Xe, `float enPrint(float l, float ts, float th) {
  if (l <= 0.0) return 0.0;
  float v = isnan(l) ? 1.0 : l;
  float scene = ${Q(-e)} * log2(v);
  float left = exp2(-(enLeft(0, ts + scene) + enLeft(1, th + scene)));
  float r = exp2(${Q(-2 * Math.log2(10))} * (1.0 - left));
  return clamp((r - ${Q(Ze())}) / ${Q(1 - Ze())}, 0.0, 1.0);
}`].join("\n\n"), $e = `if (mode > 0 && textureSize(${B}, 0).x == ${Ye}) {
#if SL_PROCESS_VERSION >= 2
  lin *= slShoulderGain;
#endif
  float enTs = ${Q(T().baseSoft)} + soft;
  float enTh = ${Q(T().baseHard)} + hard;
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
	let t = U.filter((t) => t.stage === e).map(et), n = U.find((e) => e.param === "mode");
	return e === "taking" && n ? [et(n), ...t] : t;
}
function nt() {
	return {
		id: z.taking,
		name: "Enlarger taking filters",
		phase: "scene-linear",
		priority: 950,
		glsl: Je,
		helpers: qe,
		uniforms: tt("taking"),
		presetScope: "global",
		dormantWhen: { mode: V.off }
	};
}
function rt() {
	return {
		id: z.paper,
		name: "Enlarger paper",
		phase: "tone-map",
		priority: 900,
		glsl: $e,
		helpers: Qe,
		uniforms: tt("paper"),
		textures: [{
			key: B,
			kind: "lut",
			format: "r16f",
			width: Z.width,
			height: Z.height
		}],
		presetScope: "global",
		dormantWhen: { mode: V.off }
	};
}
function it() {
	return [nt(), rt()];
}
//#endregion
//#region src/index.ts
function at() {
	let e = K().stores.useDevelopStore.getState();
	e.setDynParams(Pe()), e.commitEdit("Enlarger reset", { detail: "All settings" });
}
function ot(e) {
	Fe(e);
	for (let t of it()) e.registerProcessingStage(t);
	e.setStageTexture(z.paper, B, We()), e.registerPanel({
		id: De,
		title: "Enlarger",
		component: He,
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
		let e = K();
		for (let t of Object.values(z)) e.unregisterProcessingStage(t);
	} catch {}
}
//#endregion
export { ot as activate, st as deactivate };

//# sourceMappingURL=index.js.map