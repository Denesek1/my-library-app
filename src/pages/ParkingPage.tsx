import { useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  avgWait,
  calculateFinance,
  createState,
  forceMode,
  newCar,
  occupancyPercent,
  tick,
  type Settings,
} from "../parkingSimulation";

const SETTINGS_KEY = "parking_settings_v1";

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function ParkingPage() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [state, setState] = useState(() => createState(settings));
  const [running, setRunning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setState((prev) => tick(prev, settings));
    }, 1000);
    return () => clearInterval(id);
  }, [running, settings]);

  useEffect(() => {
    if (state.finishedModel) setRunning(false);
  }, [state.finishedModel]);

  const finance = calculateFinance(state, settings);
  const load = occupancyPercent(state);

  const startNew = (s: Settings) => {
    setRunning(false);
    setSettings(s);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    setState(createState(s));
  };

  const reset = () => {
    setRunning(false);
    setState(createState(settings));
  };

  const togglePeak = () => {
    const next = { ...settings, peakEnabled: !settings.peakEnabled };
    startNew(next);
  };

  const currentOnParking = state.spots.filter((s) => s.car).length;

  return (
    <div style={{ padding: 24 }}>
      <div
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <b>Режим: {state.mode === "peak" ? "Час пик" : "Обычный"}</b>
        <span>осталось {state.modeLeft} сек</span>
        <span>
          интервал приезда: {state.mode === "peak" ? settings.peakInterval : settings.normalInterval} сек
        </span>
        <button
          onClick={() => setState((prev) => forceMode(prev, settings, "peak"))}
          disabled={state.mode === "peak" || state.finishedModel}
        >
          Включить час пик сейчас
        </button>
        <button
          onClick={() => setState((prev) => forceMode(prev, settings, "normal"))}
          disabled={state.mode === "normal" || state.finishedModel}
        >
          Вернуть обычный режим
        </button>
        <button onClick={togglePeak}>
          {settings.peakEnabled ? "Отключить часы пик" : "Включить часы пик"}
        </button>
        <button onClick={()=>setState(prev=>{
          
          const t=newCar(prev, settings)
          return {...prev,...t}})}>+ </button>
      </div>

      <h1>Парковка</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={() => setRunning(true)} disabled={running || state.finishedModel}>
          Старт
        </button>
        <button onClick={() => setRunning(false)} disabled={!running}>Пауза</button>
        <button onClick={reset}>Сброс</button>
        <button onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? "Скрыть настройки" : "Настройки"}
        </button>
      </div>

      {showSettings && <SettingsPanel initial={settings} onApply={startNew} />}

      <h2>Статистика</h2>
      <p>Время: {state.currentSecond} сек{settings.modelDuration > 0 ? ` / ${settings.modelDuration}` : ""}</p>
      <p>Принято на места: {state.served}</p>
      <p>Завершили стоянку: {state.finished}</p>
      <p>Отказы при въезде: {state.rejectedEntry}</p>
      <p>Ушли, не дождавшись: {state.leftAfterWait}</p>
      <p>Среднее ожидание из очереди: {avgWait(state).toFixed(2)} сек</p>
      <p>Максимальная длина очереди: {state.maxQueueLen}</p>
      <p>Загруженность: {load.toFixed(1)}%</p>
      <p>В очереди сейчас: {state.queue.length}</p>
      <p>На парковке сейчас: {currentOnParking}</p>

      {state.finishedModel && (
        <div style={{ marginTop: 12, padding: 8, background: "#fdecea" }}>
          <p><b>Моделирование завершено.</b></p>
          <p>Осталось в очереди к концу: {state.leftInQueueAtEnd}</p>
          <p>Осталось на парковке к концу: {state.leftOnParkingAtEnd}</p>
          <p>Не оплачено (накоплено на парковке): {state.accruedOnParking} ₽</p>
        </div>
      )}

      <h2>Финансы</h2>
      <p>Доход (завершённые стоянки): {finance.income} ₽</p>
      <p>Накоплено на парковке (не оплачено): <b>{finance.accruedOnParking} ₽</b></p>
      <p>Затраты: {finance.costs} ₽</p>
      <p>
        Прибыль:{" "}
        <b style={{ color: finance.profit >= 0 ? "green" : "red" }}>
          {finance.profit} ₽
        </b>
      </p>

      <h2>Места</h2>
      <table border={1} cellPadding={6} style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>Место</th>
            <th>Статус</th>
            <th>Осталось, сек</th>
            <th>Стоимость, ₽</th>
          </tr>
        </thead>
        <tbody>
          {state.spots.map((sp) => (
            <tr key={sp.id}>
              <td>#{sp.id}</td>
              <td style={{ color: sp.car ? "orange" : "green" }}>
                {sp.car ? "занято" : "свободно"}
              </td>
              <td>{sp.car ? sp.car.stayLeft : "—"}</td>
              <td>{sp.car ? sp.car.parkCost : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Очередь</h2>
      {state.queue.length === 0 ? (
        <p>Пусто</p>
      ) : (
        <table border={1} cellPadding={6} style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>Позиция</th>
              <th>Ждёт, сек</th>
              <th>Осталось ждать, сек</th>
            </tr>
          </thead>
          <tbody>
            {state.queue.map((c, i) => (
              <tr key={c.id}>
                <td>{i + 1}</td>
                <td>{c.waited}</td>
                <td>{Math.max(0, settings.maxWait - c.waited)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function SettingsPanel({
  initial,
  onApply,
}: {
  initial: Settings;
  onApply: (s: Settings) => void;
}) {
  const [draft, setDraft] = useState<Settings>(initial);

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const num = (key: keyof Settings, label: string, min = 0) => (
    <label style={{ display: "block", marginBottom: 6 }}>
      {label}:{" "}
      <input
        type="number"
        min={min}
        value={draft[key] as number}
        onChange={(e) => update(key, Number(e.target.value) as never)}
      />
    </label>
  );

  const error = (() => {
    if (draft.spotCount <= 0) return "Количество мест должно быть положительным";
    if (draft.minStay <= 0 || draft.maxStay <= 0) return "Время стоянки должно быть положительным";
    if (!Number.isInteger(draft.minStay) || !Number.isInteger(draft.maxStay))
      return "Время стоянки должно быть целым";
    if (draft.minStay > draft.maxStay) return "Мин. время стоянки не должно превышать макс.";
    if (draft.costNewSpot < 0) return "Стоимость создания места не может быть отрицательной";
    if (draft.costPerSpotPerSec < 0) return "Содержание места не может быть отрицательным";
    if (draft.ratePerSec < 0) return "Тариф за секунду не может быть отрицательным";
    if (draft.maxQueue < 0) return "Длина очереди не может быть отрицательной";
    if (draft.maxWait <= 0) return "Время ожидания должно быть положительным";
    if (draft.normalDuration <= 0 || draft.peakDuration <= 0)
      return "Длительности периодов должны быть положительными";
    if (draft.normalInterval <= 0 || draft.peakInterval <= 0)
      return "Интервалы приезда должны быть положительными";
    if (draft.modelDuration < 0) return "Длительность модели не может быть отрицательной";
    return null;
  })();

  return (
    <div style={{ border: "1px solid #ccc", padding: 12, marginBottom: 16 }}>
      <h3>Настройки</h3>

      {num("spotCount", "Количество мест", 1)}
      {num("minStay", "Мин. время стоянки (сек)", 1)}
      {num("maxStay", "Макс. время стоянки (сек)", 1)}
      {num("costNewSpot", "Стоимость создания места (₽)")}
      {num("costPerSpotPerSec", "Содержание места (₽/сек)")}
      {num("ratePerSec", "Тариф за секунду стоянки (₽)")}
      {num("maxQueue", "Макс. длина очереди (0 = без очереди)")}
      {num("maxWait", "Макс. ожидание в очереди (сек)", 1)}
      {num("normalDuration", "Длительность обычного режима (сек)", 1)}
      {num("normalInterval", "Интервал приезда обычный (сек)", 1)}
      {num("peakDuration", "Длительность часа пик (сек)", 1)}
      {num("peakInterval", "Интервал приезда в час пик (сек)", 1)}
      {num("modelDuration", "Длительность модели (0 = бесконечно)")}

      <label style={{ display: "block", marginBottom: 6 }}>
        <input
          type="checkbox"
          checked={draft.peakEnabled}
          onChange={(e) => update("peakEnabled", e.target.checked)}
        />{" "}
        Часы пик включены
      </label>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <div style={{ display: "flex", gap: 8 }}>
        <button disabled={!!error} onClick={() => onApply(draft)}>
          Применить и начать заново
        </button>
        <button onClick={() => setDraft(DEFAULT_SETTINGS)}>
          Сброс к исходным
        </button>
      </div>
    </div>
  );
}