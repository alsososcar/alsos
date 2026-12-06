import "./styles.css";

type Yeast = "fresh" | "dry";
type Hours = 8 | 24 | 48;
type NumericKey = "balls" | "weight" | "hydration" | "salt";
type State = Record<NumericKey, number> & { yeast: Yeast; hours: Hours };

const defaults: State = { balls: 4, weight: 250, hydration: 65, salt: 2.8, yeast: "fresh", hours: 24 };
const storageKey = "caos-pizza-state";
const yeastRates: Record<Hours, number> = { 8: 0.45, 24: 0.2, 48: 0.1 };
const limits: Record<NumericKey, { min: number; max: number; step: number }> = {
  balls: { min: 1, max: 50, step: 1 },
  weight: { min: 150, max: 500, step: 5 },
  hydration: { min: 55, max: 80, step: 1 },
  salt: { min: 1.5, max: 4, step: 0.1 },
};
const methods: Record<Hours, (balls: number) => string> = {
  8: (balls) => `Del deigen i ${balls} boller og la dem heve tildekket i romtemperatur i 8 timer.`,
  24: (balls) => `Del deigen i ${balls} boller. Sett kjølig i 20 timer, og ta ut og temperer 4 timer før utbaking.`,
  48: (balls) => `La deigen kaldheve samlet i 44 timer, form ${balls} boller og temperer 4 timer før utbaking.`,
};
let state = readState();

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
    <header><div class="flag"><i></i><i></i><i></i></div><div class="header-inner"><div class="brand"><span class="logo">🍕</span><div><h1>Caos pizzakalkulator</h1><p>Italiensk pizzadeig med bakerprosent</p></div></div><button type="button" id="reset">Nullstill</button></div></header>
  <main><section class="card settings"><div class="section-title"><h2>1. Tilpass deigen</h2><span>Tipo 00-standard</span></div>
    ${control("balls", "Antall deigemner", 1, 50, 1, "stk", true)}
    ${control("weight", "Vekt per deigemne", 150, 500, 5, "g")}
    ${control("hydration", "Hydrering", 55, 80, 1, "%")}
    ${control("salt", "Salt", 1.5, 4, 0.1, "%")}
    <div class="split"><fieldset><legend>Gjærtype</legend><div class="segmented"><button type="button" data-yeast="fresh">Fersk gjær</button><button type="button" data-yeast="dry">Tørrgjær</button></div></fieldset><fieldset><legend>Total hevetid</legend><div class="segmented times"><button type="button" data-hours="8">8t</button><button type="button" data-hours="24">24t</button><button type="button" data-hours="48">48t</button></div></fieldset></div>
  </section><section class="recipe"><div class="recipe-head"><div><h2>2. Din oppskrift</h2><p id="summary"></p></div><button id="copy">Kopier</button></div><div id="results"></div><div class="method"><b>Fremgangsmåte</b><p id="method"></p></div></section></main><div id="toast">Oppskrift kopiert</div>`;

function control(key: "balls" | "weight" | "hydration" | "salt", label: string, min: number, max: number, step: number, unit: string, buttons = false) {
  return `<label class="control"><span>${label}</span><div class="number">${buttons ? '<button data-step="-1">−</button>' : ""}<input data-key="${key}" type="number" min="${min}" max="${max}" step="${step}" inputmode="decimal"><em>${unit}</em>${buttons ? '<button data-step="1">+</button>' : ""}</div><input data-range="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
}

function normalizeNumber(value: unknown, key: NumericKey): number {
  const { min, max, step } = limits[key];
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return defaults[key];
  const stepped = min + Math.round((parsed - min) / step) * step;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(4))));
}

function readState(): State {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Partial<State> | null;
    if (!stored || typeof stored !== "object") return { ...defaults };
    return {
      balls: normalizeNumber(stored.balls, "balls"),
      weight: normalizeNumber(stored.weight, "weight"),
      hydration: normalizeNumber(stored.hydration, "hydration"),
      salt: normalizeNumber(stored.salt, "salt"),
      yeast: stored.yeast === "dry" ? "dry" : "fresh",
      hours: stored.hours === 8 || stored.hours === 48 ? stored.hours : 24,
    };
  } catch {
    return { ...defaults };
  }
}

function qs(selector: string) { return document.querySelector<HTMLElement>(selector)!; }

function render() {
  const baseYeast = yeastRates[state.hours];
  const yeastRate = state.yeast === "dry" ? baseYeast * 0.35 : baseYeast;
  const flour = (state.balls * state.weight) / (1 + (state.hydration + state.salt + yeastRate) / 100);
  const water = flour * state.hydration / 100;
  const salt = flour * state.salt / 100;
  const yeast = flour * yeastRate / 100;

  qs("#summary").textContent = `${state.balls} ${state.balls === 1 ? "deigemne" : "deigemner"} à ${state.weight}g • ${state.hours}t heving`;
  qs("#results").innerHTML = [["Hvetemel (Tipo 00)", `${Math.round(flour)} g`, "100% bakerprosent"], ["Kaldt vann", `${Math.round(water)} g`, `${state.hydration}% hydrering`], ["Havsalt", `${salt.toFixed(1)} g`, `${state.salt.toFixed(1)}% av melvekt`], [state.yeast === "fresh" ? "Fersk gjær" : "Tørrgjær", `${yeast < 1 ? yeast.toFixed(2) : yeast.toFixed(1)} g`, `${yeastRate.toFixed(2)}% • ${state.hours}t heving`]].map(([name, value, note]) => `<div class="ingredient"><div><b>${name}</b><small>${note}</small></div><strong>${value}</strong></div>`).join("");
  qs("#method").textContent = methods[state.hours](state.balls);
  document.querySelectorAll<HTMLInputElement>("[data-key], [data-range]").forEach((input) => { const key = (input.dataset.key ?? input.dataset.range) as keyof State; input.value = String(state[key]); });
  document.querySelectorAll<HTMLButtonElement>("[data-yeast]").forEach((button) => button.classList.toggle("active", button.dataset.yeast === state.yeast));
  document.querySelectorAll<HTMLButtonElement>("[data-hours]").forEach((button) => button.classList.toggle("active", Number(button.dataset.hours) === state.hours));
  localStorage.setItem(storageKey, JSON.stringify(state));
}

document.addEventListener("input", (event) => {
  const input = event.target as HTMLInputElement;
  const key = (input.dataset.key ?? input.dataset.range) as NumericKey | undefined;
  const value = Number(input.value);
  if (!key || !(key in limits) || !Number.isFinite(value)) return;
  state[key] = normalizeNumber(value, key);
  render();
});

document.addEventListener("click", async (event) => {
  const element = event.target as HTMLElement;
  if (element.dataset.step) state.balls = Math.min(50, Math.max(1, state.balls + Number(element.dataset.step)));
  if (element.dataset.yeast) state.yeast = element.dataset.yeast as Yeast;
  if (element.dataset.hours) state.hours = Number(element.dataset.hours) as Hours;
  if (element.id === "reset") state = { ...defaults };
  if (element.id === "copy") {
    try {
      await navigator.clipboard?.writeText(`${qs("#summary").textContent}\n${qs("#results").textContent}\n\nFremgangsmåte: ${qs("#method").textContent}`);
      qs("#toast").classList.add("show");
      setTimeout(() => qs("#toast").classList.remove("show"), 1800);
    } catch {
      // Clipboard access can be unavailable outside a secure browser context.
    }
  }
  render();
});

render();
